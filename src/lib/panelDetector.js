/**
 * On-device Panel Detector for Comics & Manga (Panel-to-Panel / Guided View).
 * Uses recursive XY-cut gutter splitting supporting BOTH white/cream gutters
 * (classic comics & manga) and dark/black gutters.
 * Returns normalized panel rectangles { x, y, w, h, cx, cy } in [0..1]
 * sorted in reading order ('ltr' or 'rtl').
 */

import { sortReadingOrder } from './bubbleDetector.js';

const ANALYSIS_WIDTH = 360;

function isGutterLine(lum, w, startX, endX, startY, endY, isRow, gutterIsLight) {
  const len = isRow ? endX - startX : endY - startY;
  if (len <= 0) return false;
  let matching = 0;

  if (isRow) {
    const rowOff = startY * w;
    for (let x = startX; x < endX; x++) {
      const l = lum[rowOff + x];
      if (gutterIsLight ? l >= 226 : l <= 32) matching++;
    }
  } else {
    for (let y = startY; y < endY; y++) {
      const l = lum[y * w + startX];
      if (gutterIsLight ? l >= 226 : l <= 32) matching++;
    }
  }
  return matching / len >= 0.945;
}

function findRuns(flags, minLen) {
  const runs = [];
  let start = -1;
  for (let i = 0; i < flags.length; i++) {
    if (flags[i] && start === -1) {
      start = i;
    } else if (!flags[i] && start !== -1) {
      if (i - start >= minLen) runs.push([start, i]);
      start = -1;
    }
  }
  if (start !== -1 && flags.length - start >= minLen) {
    runs.push([start, flags.length]);
  }
  return runs;
}

function trimBox(lum, w, h, box, gutterIsLight) {
  let { x0, y0, x1, y1 } = box;
  const minW = Math.round(w * 0.08);
  const minH = Math.round(h * 0.06);

  while (y0 < y1 - minH && isGutterLine(lum, w, x0, x1, y0, y0 + 1, true, gutterIsLight)) y0++;
  while (y1 > y0 + minH && isGutterLine(lum, w, x0, x1, y1 - 1, y1, true, gutterIsLight)) y1--;
  while (x0 < x1 - minW && isGutterLine(lum, w, x0, x0 + 1, y0, y1, false, gutterIsLight)) x0++;
  while (x1 > x0 + minW && isGutterLine(lum, w, x1 - 1, x1, y0, y1, false, gutterIsLight)) x1--;

  return { x0, y0, x1, y1 };
}

function xyCut(lum, w, h, box, gutterIsLight, depth = 0) {
  const trimmed = trimBox(lum, w, h, box, gutterIsLight);
  const bw = trimmed.x1 - trimmed.x0;
  const bh = trimmed.y1 - trimmed.y0;

  if (depth >= 4 || bw < w * 0.14 || bh < h * 0.1) {
    return [trimmed];
  }

  const minGutterH = Math.max(3, Math.round(h * 0.01));
  const minGutterW = Math.max(3, Math.round(w * 0.012));

  // Scan horizontal gutter lines inside box
  const rowFlags = new Uint8Array(bh);
  for (let dy = 0; dy < bh; dy++) {
    rowFlags[dy] = isGutterLine(
      lum,
      w,
      trimmed.x0,
      trimmed.x1,
      trimmed.y0 + dy,
      trimmed.y0 + dy + 1,
      true,
      gutterIsLight
    )
      ? 1
      : 0;
  }
  const hGutters = findRuns(rowFlags, minGutterH);

  // Split horizontally if gutters divide into >=2 valid bands
  if (hGutters.length > 0) {
    const parts = [];
    let cursor = trimmed.y0;
    for (const [gs, ge] of hGutters) {
      const splitY = trimmed.y0 + gs;
      if (splitY - cursor >= h * 0.1) {
        parts.push({ x0: trimmed.x0, y0: cursor, x1: trimmed.x1, y1: splitY });
      }
      cursor = trimmed.y0 + ge;
    }
    if (trimmed.y1 - cursor >= h * 0.1) {
      parts.push({ x0: trimmed.x0, y0: cursor, x1: trimmed.x1, y1: trimmed.y1 });
    }
    if (parts.length > 1) {
      return parts.flatMap((p) => xyCut(lum, w, h, p, gutterIsLight, depth + 1));
    }
  }

  // Scan vertical gutter lines inside box
  const colFlags = new Uint8Array(bw);
  for (let dx = 0; dx < bw; dx++) {
    colFlags[dx] = isGutterLine(
      lum,
      w,
      trimmed.x0 + dx,
      trimmed.x0 + dx + 1,
      trimmed.y0,
      trimmed.y1,
      false,
      gutterIsLight
    )
      ? 1
      : 0;
  }
  const vGutters = findRuns(colFlags, minGutterW);

  if (vGutters.length > 0) {
    const parts = [];
    let cursor = trimmed.x0;
    for (const [gs, ge] of vGutters) {
      const splitX = trimmed.x0 + gs;
      if (splitX - cursor >= w * 0.14) {
        parts.push({ x0: cursor, y0: trimmed.y0, x1: splitX, y1: trimmed.y1 });
      }
      cursor = trimmed.x0 + ge;
    }
    if (trimmed.x1 - cursor >= w * 0.14) {
      parts.push({ x0: cursor, y0: trimmed.y0, x1: trimmed.x1, y1: trimmed.y1 });
    }
    if (parts.length > 1) {
      return parts.flatMap((p) => xyCut(lum, w, h, p, gutterIsLight, depth + 1));
    }
  }

  return [trimmed];
}

function detectBackgroundIsLight(lum, w, h) {
  let light = 0;
  let total = 0;
  for (let x = 0; x < w; x++) {
    const top = lum[x];
    const bot = lum[(h - 1) * w + x];
    if (top > 180) light++;
    if (bot > 180) light++;
    total += 2;
  }
  for (let y = 0; y < h; y++) {
    const left = lum[y * w];
    const right = lum[y * w + (w - 1)];
    if (left > 180) light++;
    if (right > 180) light++;
    total += 2;
  }
  return light / Math.max(total, 1) >= 0.45;
}

/**
 * Detect rectangular comic/manga panels on an HTMLImageElement.
 */
export function detectPanels(img, { direction = 'ltr', preset = null } = {}) {
  if (preset && preset.length > 0) {
    return sortReadingOrder(
      preset.map((p) => ({
        ...p,
        cx: p.x + p.w / 2,
        cy: p.y + p.h / 2,
      })),
      direction
    );
  }

  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (!natW || !natH) return [{ x: 0, y: 0, w: 1, h: 1, cx: 0.5, cy: 0.5 }];

  const scale = ANALYSIS_WIDTH / natW;
  const w = Math.max(60, Math.round(natW * scale));
  const h = Math.max(80, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);

  const data = ctx.getImageData(0, 0, w, h).data;
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    lum[i] = 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
  }

  const gutterIsLight = detectBackgroundIsLight(lum, w, h);
  const raw = xyCut(lum, w, h, { x0: 0, y0: 0, x1: w, y1: h }, gutterIsLight, 0);

  const minPanelArea = w * h * 0.035;
  const normalized = raw
    .filter((b) => (b.x1 - b.x0) * (b.y1 - b.y0) >= minPanelArea)
    .map((b) => {
      const padX = Math.round(w * 0.008);
      const padY = Math.round(h * 0.008);
      const x0 = Math.max(0, b.x0 - padX);
      const y0 = Math.max(0, b.y0 - padY);
      const x1 = Math.min(w, b.x1 + padX);
      const y1 = Math.min(h, b.y1 + padY);
      const nx = x0 / w;
      const ny = y0 / h;
      const nw = (x1 - x0) / w;
      const nh = (y1 - y0) / h;
      return {
        x: nx,
        y: ny,
        w: nw,
        h: nh,
        cx: nx + nw / 2,
        cy: ny + nh / 2,
      };
    });

  if (normalized.length === 0) {
    return [{ x: 0, y: 0, w: 1, h: 1, cx: 0.5, cy: 0.5 }];
  }

  return sortReadingOrder(normalized, direction);
}
