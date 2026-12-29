/**
 * On-device Speech Bubble Detector for Comics & Manga.
 * Analyzes an image on an offscreen canvas to locate white/cream enclosed
 * speech bubbles (and caption boxes) containing dark lettering strokes.
 * Returns normalized bounding boxes { x, y, w, h, cx, cy, score } in [0..1]
 * sorted in reading order ('ltr' for comics, 'rtl' for manga).
 */

const ANALYSIS_WIDTH = 420;

function getLuminance(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * Sort detected boxes into comic (LTR) or manga (RTL) reading order
 * using row-band grouping so slightly staggered bubbles stay ordered.
 */
export function sortReadingOrder(boxes, direction = 'ltr') {
  if (boxes.length <= 1) return boxes;
  const rows = [];
  const sortedByY = [...boxes].sort((a, b) => a.cy - b.cy);

  for (const box of sortedByY) {
    let placed = false;
    for (const row of rows) {
      const avgY = row.reduce((s, b) => s + b.cy, 0) / row.length;
      const avgH = row.reduce((s, b) => s + b.h, 0) / row.length;
      // Same horizontal band if centers are within ~60% of row height
      if (Math.abs(box.cy - avgY) < Math.max(0.08, avgH * 0.65)) {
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
 * Detect speech bubbles on an HTMLImageElement.
 * Also supports optional precomputed override regions for guaranteed accuracy.
 */
export function detectSpeechBubbles(img, { direction = 'ltr', preset = null } = {}) {
  if (preset && preset.length > 0) {
    return sortReadingOrder(
      preset.map((b) => ({
        ...b,
        cx: b.x + b.w / 2,
        cy: b.y + b.h / 2,
        score: 1,
      })),
      direction
    );
  }

  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (!natW || !natH) return [];

  const scale = ANALYSIS_WIDTH / natW;
  const w = Math.max(60, Math.round(natW * scale));
  const h = Math.max(80, Math.round(natH * scale));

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

  // Binary mask of bright, low-saturation pixels (typical white/cream speech bubbles)
  const isBright = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    if (lum[i] >= 224 && sat[i] <= 0.16) isBright[i] = 1;
  }

  // Connected-component labeling via BFS
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const candidates = [];
  const minArea = total * 0.0045;
  const maxArea = total * 0.18;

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

      // 4-connected neighbors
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
          if (lum[nb] < 110) edgeDarkHits++;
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

    // Speech bubbles & caption boxes are reasonably compact & dark-outlined
    if (aspect < 0.35 || aspect > 4.2) continue;
    if (solidity < 0.42 || solidity > 0.99) continue;
    if (outlineRatio < 0.25) continue;

    // Check interior dark text stroke density (inside padded box)
    const padX = Math.max(2, Math.floor(bw * 0.1));
    const padY = Math.max(2, Math.floor(bh * 0.1));
    let darkCount = 0;
    let brightCount = 0;
    let sampled = 0;
    for (let yy = minY + padY; yy <= maxY - padY; yy++) {
      const rowOff = yy * w;
      for (let xx = minX + padX; xx <= maxX - padX; xx++) {
        const l = lum[rowOff + xx];
        if (l < 95) darkCount++;
        else if (l > 215) brightCount++;
        sampled++;
      }
    }
    if (sampled === 0) continue;
    const textDensity = darkCount / sampled;
    const bgPurity = brightCount / sampled;

    // Speech bubbles have bright backgrounds with ~2%–38% dark lettering
    if (textDensity < 0.025 || textDensity > 0.42) continue;
    if (bgPurity < 0.45) continue;

    // Trim slight margin and normalize to [0..1]
    const padOutX = Math.min(w * 0.015, bw * 0.08);
    const padOutY = Math.min(h * 0.015, bh * 0.08);
    const nx = Math.max(0, (minX - padOutX) / w);
    const ny = Math.max(0, (minY - padOutY) / h);
    const nw = Math.min(1 - nx, (bw + padOutX * 2) / w);
    const nh = Math.min(1 - ny, (bh + padOutY * 2) / h);

    // Filter out huge panel-like boxes
    if (nw > 0.72 || nh > 0.55) continue;

    const score = bgPurity * 0.4 + outlineRatio * 0.35 + Math.min(1, textDensity * 6) * 0.25;
    candidates.push({
      x: nx,
      y: ny,
      w: nw,
      h: nh,
      cx: nx + nw / 2,
      cy: ny + nh / 2,
      score,
    });
  }

  // Deduplicate overlapping bubbles (keep higher score)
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

  return sortReadingOrder(kept.slice(0, 14), direction);
}
