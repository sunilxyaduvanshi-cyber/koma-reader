import JSZip from 'jszip';
import { createExtractorFromData } from 'node-unrar-js';
import unrarWasmUrl from 'node-unrar-js/esm/js/unrar.wasm?url';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const IMAGE_EXTS = /\.(jpe?g|png|webp|gif|avif|bmp)$/i;
const IGNORE_PATHS = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|desktop\.ini)/i;

const MIME_MAP = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  bmp: 'image/bmp',
};

function getMimeType(filename) {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  return MIME_MAP[ext] || 'image/jpeg';
}

function naturalSort(a, b) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

function cleanTitle(filename) {
  return filename
    .replace(/\.(cbz|cbr|zip|rar|pdf|jpe?g|png|webp|gif|avif|bmp)$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getFormatBadge(filename) {
  const ext = filename.split('.').pop()?.toUpperCase() || 'IMG';
  if (ext === 'JPEG') return 'JPG';
  return ext;
}

async function createCoverThumbnail(blob, maxWidth = 420) {
  try {
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(1, maxWidth / bitmap.width);
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    return canvas.toDataURL('image/jpeg', 0.84);
  } catch {
    return null;
  }
}

async function parseZipOrCbz(file, onProgress) {
  onProgress?.('Extracting archive...');
  const data = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(data);
  const imageNames = Object.keys(zip.files)
    .filter((name) => !zip.files[name].dir && !IGNORE_PATHS.test(name) && IMAGE_EXTS.test(name))
    .sort(naturalSort);

  if (imageNames.length === 0) {
    throw new Error('No supported comic images (.jpg, .png, .webp, .gif) found inside this archive.');
  }

  const blobs = [];
  for (let i = 0; i < imageNames.length; i++) {
    const name = imageNames[i];
    const u8 = await zip.files[name].async('uint8array');
    blobs.push(new Blob([u8], { type: getMimeType(name) }));
    onProgress?.(`Reading page ${i + 1} of ${imageNames.length}...`, (i + 1) / imageNames.length);
  }
  return blobs;
}

async function parseCbr(file, onProgress) {
  onProgress?.('Loading RAR extractor...');
  const [data, wasmRes] = await Promise.all([
    file.arrayBuffer(),
    fetch(unrarWasmUrl),
  ]);
  const wasmBinary = await wasmRes.arrayBuffer();

  const extractor = await createExtractorFromData({
    data,
    wasmBinary,
  });

  const list = extractor.getFileList();
  const fileHeaders = [...list.fileHeaders]
    .filter((h) => !h.flags.directory && !IGNORE_PATHS.test(h.name) && IMAGE_EXTS.test(h.name))
    .sort((a, b) => naturalSort(a.name, b.name));

  if (fileHeaders.length === 0) {
    throw new Error('No supported comic images found inside this .cbr archive.');
  }

  onProgress?.(`Extracting ${fileHeaders.length} pages...`, 0.25);
  const extracted = extractor.extract({
    files: fileHeaders.map((h) => h.name),
  });

  const map = new Map();
  for (const item of extracted.files) {
    if (item.extraction && item.fileHeader) {
      map.set(item.fileHeader.name, new Blob([item.extraction], { type: getMimeType(item.fileHeader.name) }));
    }
  }

  const blobs = [];
  for (let i = 0; i < fileHeaders.length; i++) {
    const b = map.get(fileHeaders[i].name);
    if (b) blobs.push(b);
    onProgress?.(`Preparing page ${i + 1} of ${fileHeaders.length}...`, 0.3 + 0.7 * ((i + 1) / fileHeaders.length));
  }

  if (blobs.length === 0) {
    throw new Error('Unable to extract pages from this .cbr file. It may be encrypted or corrupted.');
  }
  return blobs;
}

async function parsePdf(file, onProgress) {
  onProgress?.('Opening PDF comic...');
  const data = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  const total = pdf.numPages;

  if (total === 0) {
    throw new Error('This PDF contains no readable pages.');
  }

  const blobs = [];
  for (let i = 1; i <= total; i++) {
    const page = await pdf.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    // Target crisp ~1600px width for clear speech bubble zoom
    const targetScale = Math.min(2.6, Math.max(1.4, 1600 / Math.max(baseVp.width, 1)));
    const viewport = page.getViewport({ scale: targetScale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    blobs.push(blob);
    page.cleanup();
    onProgress?.(`Rendering PDF page ${i} of ${total}...`, i / total);
  }
  await pdf.destroy();
  return blobs;
}

/**
 * Imports one or more dropped/selected files and returns array of
 * { bookMeta, pageBlobs } ready to save into IndexedDB.
 */
export async function importComicFiles(fileList, onProgress) {
  const files = [...fileList].filter((f) => !IGNORE_PATHS.test(f.name));
  if (files.length === 0) return [];

  const archives = [];
  const images = [];

  for (const f of files) {
    const lower = f.name.toLowerCase();
    if (lower.endsWith('.cbz') || lower.endsWith('.zip')) {
      archives.push({ file: f, kind: 'cbz' });
    } else if (lower.endsWith('.cbr') || lower.endsWith('.rar')) {
      archives.push({ file: f, kind: 'cbr' });
    } else if (lower.endsWith('.pdf')) {
      archives.push({ file: f, kind: 'pdf' });
    } else if (IMAGE_EXTS.test(lower)) {
      images.push(f);
    }
  }

  const results = [];

  // Process archive / PDF files individually
  for (const item of archives) {
    const { file, kind } = item;
    let pageBlobs = [];
    if (kind === 'cbz') pageBlobs = await parseZipOrCbz(file, onProgress);
    else if (kind === 'cbr') pageBlobs = await parseCbr(file, onProgress);
    else if (kind === 'pdf') pageBlobs = await parsePdf(file, onProgress);

    onProgress?.('Generating cover thumbnail...', 0.98);
    const coverDataUrl = await createCoverThumbnail(pageBlobs[0]);
    const id = `comic-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    results.push({
      bookMeta: {
        id,
        title: cleanTitle(file.name) || 'Untitled Comic',
        fileName: file.name,
        format: getFormatBadge(file.name),
        pageCount: pageBlobs.length,
        currentPage: 0,
        direction: /manga|one piece|naruto|bleach|jujutsu|berserk|chainsaw|kurogane|vol\./i.test(file.name)
          ? 'rtl'
          : 'ltr',
        sizeBytes: file.size,
        coverDataUrl,
        bookmarks: [],
        addedAt: Date.now(),
        lastReadAt: Date.now(),
        isDemo: false,
      },
      pageBlobs,
    });
  }

  // Group standalone imported images (.jpg/.png/.webp/etc.) into one comic volume
  if (images.length > 0) {
    images.sort((a, b) => naturalSort(a.webkitRelativePath || a.name, b.webkitRelativePath || b.name));
    onProgress?.(`Importing ${images.length} image${images.length > 1 ? 's' : ''}...`, 0.5);
    const coverDataUrl = await createCoverThumbnail(images[0]);
    const totalSize = images.reduce((acc, f) => acc + f.size, 0);

    // Derive nice title from folder name if uploaded via directory picker, else first image
    const rel = images[0].webkitRelativePath;
    const folderName = rel ? rel.split('/')[0] : '';
    const title = folderName
      ? cleanTitle(folderName)
      : images.length === 1
        ? cleanTitle(images[0].name)
        : `${cleanTitle(images[0].name)} (+${images.length - 1})`;

    const id = `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    results.push({
      bookMeta: {
        id,
        title: title || 'Image Set',
        fileName: images[0].name,
        format: getFormatBadge(images[0].name),
        pageCount: images.length,
        currentPage: 0,
        direction: 'ltr',
        sizeBytes: totalSize,
        coverDataUrl,
        bookmarks: [],
        addedAt: Date.now(),
        lastReadAt: Date.now(),
        isDemo: false,
      },
      pageBlobs: images,
    });
  }

  if (results.length === 0) {
    throw new Error('Unsupported file format. Please import .cbr, .cbz, .zip, .pdf, .jpg, .png, or .webp files.');
  }

  return results;
}
