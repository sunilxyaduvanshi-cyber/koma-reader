/**
 * Play Books–style On-device Speech Bubble & Caption Detector.
 *
 * Improvements over v1:
 *  1. Supports white, cream, warm-aged, pale-yellow narration boxes & JPEG-noisy manga scans.
 *  2. Captures small captions ("THE SUN GATE.", "WAIT!") and wide/tall bubbles.
 *  3. Computes an actual **filled silhouette mask** (holes filled so lettering is preserved,
 *     surrounding artwork outside the ink border is masked out!) so popped-out bubbles
 *     float in their REAL comic balloon shape with a true drop-shadow — NOT a boxy rectangle.
 *  4. Respects reading order ('ltr' for comics, 'rtl' for manga).
 */

const ANALYSIS_WIDTH = 440;

function getLuminance(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function sortReadingOrder(boxes, direction = 'ltr') {
  if (boxes.length <= 1) return boxes;
  const rows = [];
  const sortedByY = [...boxes].sort((a, b) => a.cy - b.cy);

  for (const box of sortedByY) {
    let placed = false;
    for (const row of rows) {
      const avgY = row.reduce((s, b) => s + b.cy, 0) / row.length;
      const avgH = row.reduce((s, b) => s + b.h, 0) / row.length;
      if (Math.abs(box.cy - avgY) < Math.max(0.085, avgH * 0.7)) {
        row.push(box);
        placed = true;
        break;
      }
    }
    if (!placed) rows.push([box]);
  }

  rows.sort((ra, rb) => {
    const ya = ra.reduce((s, b) => s + b.cy, 0) / ra.length;
    const yb = rb.reduce((s, b) => s + b.cy, 0) / rb.length;
    return ya - yb;
  });

  const out = [];
  for (const row of rows) {
    row.sort((a, b) => (direction === 'rtl' ? b.cx - a.cx : a.cx - b.cx));
    out.push(...row);
  }
  return out;
}

/**
 * Given a connected component pixel list on the analysis grid, build a clean
 * tight bounding mask canvas (with interior text holes filled + slight dilation
 * to include the crisp black ink outline).
 */
function buildFilledMask(compPixels, minX, minY, bw, bh, gridW, pad) {
  const mw = bw + pad * 2;
  const mh = bh + pad * 2;
  const mask = new Uint8Array(mw * mh);

  // Stamp component pixels
  for (let i = 0; i < compPixels.length; i++) {
    const idx = compPixels[i];
    const x = (idx % gridW) - minX + pad;
    const y = ((idx - (idx % gridW)) / gridW) - minY + pad;
    mask[y * mw + x] = 1;
  }

  // Flood-fill EXTERIOR from border so every interior hole (letters, punctuation) becomes 1
  const ext = new Uint8Array(mw * mh);
  const q = new Int32Array(mw * mh);
  let head = 0;
  let tail = 0;

  const pushExt = (p) => {
    if (mask[p] === 0 && ext[p] === 0) {
      ext[p] = 1;
      q[tail++] = p;
    }
  };

  for (let x = 0; x < mw; x++) {
    pushExt(x);
    pushExt((mh - 1) * mw + x);
  }
  for (let y = 0; y < mh; y++) {
    pushExt(y * mw);
    pushExt(y * mw + (mw - 1));
  }

  while (head < tail) {
    const cur = q[head++];
    const x = cur % mw;
    const y = (cur - x) / mw;
    if (x > 0) pushExt(cur - 1);
    if (x < mw - 1) pushExt(cur + 1);
    if (y > 0) pushExt(cur - mw);
    if (y < mh - 1) pushExt(cur + mw);
  }

  // Interior = everything not reachable from exterior
  const filled = new Uint8Array(mw * mh);
  for (let i = 0; i < mw * mh; i++) {
    filled[i] = ext[i] === 0 ? 1 : 0;
  }

  // Dilate by 2px (8-neighbor approx via 2 passes of 4-neighbor) to keep the crisp black ink border
  let src = filled;
  for (let pass = 0; pass < 2; pass++) {
    const dst = new Uint8Array(src);
    for (let y = 1; y < mh - 1; y++) {
      const row = y * mw;
      for (let x = 1; x < mw - 1; x++) {
        const p = row + x;
        if (src[p] === 0 && (src[p - 1] || src[p + 1] || src[p - mw] || src[p + mw])) {
          dst[p] = 1;
        }
      }
    }
    src = dst;
  }

  // Draw to offscreen alpha mask canvas for smooth antialiased masking
  const c = document.createElement('canvas');
  c.width = mw;
  c.height = mh;
  const ctx = c.getContext('2d');
  const imgData = ctx.createImageData(mw, mh);
  const d = imgData.data;
  for (let i = 0; i < mw * mh; i++) {
    const o = i * 4;
    if (src[i]) {
      d[o] = 255;
      d[o + 1] = 255;
      d[o + 2] = 255;
      d[o + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return c;
}

/**
 * Detect speech bubbles and rectangular narration captions on an HTMLImageElement.
 */
export function detectSpeechBubbles(img, { direction = 'ltr' } = {}) {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (!natW || !natH) return [];

  const scale = ANALYSIS_WIDTH / natW;
  const w = Math.max(80, Math.round(natW * scale));
  const h = Math.max(100, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h).data;
  const total = w * h;
  const lum = new Float32Array(total);
  const sat = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const r = imgData[o];
    const g = imgData[o + 1];
    const b = imgData[o + 2];
    lum[i] = getLuminance(r, g, b);
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    sat[i] = maxC === 0 ? 0 : (maxC - minC) / maxC;
  }

  // Broad bright-low-sat mask: catches white, cream, aged paper, pale-yellow narration boxes
  const isBright = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const l = lum[i];
    const s = sat[i];
    if ((l >= 205 && s <= 0.24) || (l >= 218 && s <= 0.36)) {
      isBright[i] = 1;
    }
  }

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const candidates = [];
  const minArea = total * 0.0026;
  const maxArea = total * 0.2;

  for (let idx = 0; idx < total; idx++) {
    if (!isBright[idx] || visited[idx]) continue;

    let head = 0;
    let tail = 0;
    queue[tail++] = idx;
    visited[idx] = 1;

    let minX = w;
    let maxX = 0;
    let minY = h;
    let maxY = 0;
    let area = 0;
    let touchesEdge = false;
    let edgeDarkHits = 0;
    let edgeTotal = 0;
    let edgeContrastSum = 0;

    while (head < tail) {
      const cur = queue[head++];
      const x = cur % w;
      const y = (cur - x) / w;
      area++;

      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (x <= 1 || y <= 1 || x >= w - 2 || y >= h - 2) touchesEdge = true;

      const curL = lum[cur];
      const nbs = [cur - 1, cur + 1, cur - w, cur + w];
      for (let k = 0; k < 4; k++) {
        const nb = nbs[k];
        if (nb < 0 || nb >= total) continue;
        const nx = nb % w;
        if (Math.abs(nx - x) > 1) continue;
        if (isBright[nb]) {
          if (!visited[nb]) {
            visited[nb] = 1;
            queue[tail++] = nb;
          }
        } else {
          edgeTotal++;
          const diff = curL - lum[nb];
          edgeContrastSum += diff;
          if (lum[nb] < 125) edgeDarkHits++;
        }
      }
    }

    if (touchesEdge || area < minArea || area > maxArea) continue;

    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    const boxArea = bw * bh;
    const aspect = bw / bh;
    const solidity = area / boxArea;
    const outlineRatio = edgeTotal > 0 ? edgeDarkHits / edgeTotal : 0;
    const avgContrast = edgeTotal > 0 ? edgeContrastSum / edgeTotal : 0;

    if (aspect < 0.28 || aspect > 5.8) continue;
    if (solidity < 0.36 || solidity > 0.995) continue;
    if (outlineRatio < 0.18 && avgContrast < 42) continue;

    // Check interior dark text strokes (letters inside bubble/caption)
    const padX = Math.max(2, Math.floor(bw * 0.08));
    const padY = Math.max(2, Math.floor(bh * 0.08));
    let darkCount = 0;
    let brightCount = 0;
    let sampled = 0;
    for (let yy = minY + padY; yy <= maxY - padY; yy++) {
      const rowOff = yy * w;
      for (let xx = minX + padX; xx <= maxX - padX; xx++) {
        const l = lum[rowOff + xx];
        if (l < 110) darkCount++;
        else if (l > 195) brightCount++;
        sampled++;
      }
    }
    if (sampled === 0) continue;
    const textDensity = darkCount / sampled;
    const bgPurity = brightCount / sampled;

    // Catch both sparse short captions and dense dialogue bubbles
    if (textDensity < 0.02 || textDensity > 0.46) continue;
    if (bgPurity < 0.38) continue;

    // Filter out huge full-panel bright backgrounds (like sky/snow)
    const normW = bw / w;
    const normH = bh / h;
    if (normW > 0.72 || normH > 0.55) continue;

    // Count dark stroke transitions across middle horizontal rows (letters have many transitions!)
    let transitions = 0;
    const stepY = Math.max(1, Math.floor(bh / 8));
    for (let yy = minY + padY; yy <= maxY - padY; yy += stepY) {
      let prevDark = false;
      const rowOff = yy * w;
      for (let xx = minX + padX; xx <= maxX - padX; xx++) {
        const isD = lum[rowOff + xx] < 120;
        if (isD !== prevDark) {
          transitions++;
          prevDark = isD;
        }
      }
    }
    if (transitions < 6) continue;

    // Copy pixel indices slice for silhouette mask generation
    const compPixels = queue.slice(0, tail);
    const pad = 4;
    const maskCanvas = buildFilledMask(compPixels, minX, minY, bw, bh, w, pad);

    const mx0 = Math.max(0, minX - pad);
    const my0 = Math.max(0, minY - pad);
    const mx1 = Math.min(w, maxX + 1 + pad);
    const my1 = Math.min(h, maxY + 1 + pad);
    const nx = mx0 / w;
    const ny = my0 / h;
    const nw = (mx1 - mx0) / w;
    const nh = (my1 - my0) / h;

    const score =
      bgPurity * 0.32 +
      outlineRatio * 0.3 +
      Math.min(1, textDensity * 6) * 0.2 +
      Math.min(1, transitions / 40) * 0.18;

    candidates.push({
      x: nx,
      y: ny,
      w: nw,
      h: nh,
      cx: nx + nw / 2,
      cy: ny + nh / 2,
      isCaption: solidity > 0.86,
      maskCanvas,
      score,
    });
  }

  // Deduplicate overlapping regions (keep stronger score)
  candidates.sort((a, b) => b.score - a.score);
  const kept = [];
  for (const c of candidates) {
    const overlaps = kept.some((k) => {
      const ix = Math.max(0, Math.min(c.x + c.w, k.x + k.w) - Math.max(c.x, k.x));
      const iy = Math.max(0, Math.min(c.y + c.h, k.y + k.h) - Math.max(c.y, k.y));
      const inter = ix * iy;
      const minA = Math.min(c.w * c.h, k.w * k.h);
      return inter / Math.max(minA, 1e-6) > 0.45;
    });
    if (!overlaps) kept.push(c);
  }

  return sortReadingOrder(kept.slice(0, 18), direction);
}
