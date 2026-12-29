import './style.css';
import { getAllBooks, saveBookMeta, saveBookPages, getBookPageBlob, deleteBook } from './lib/db.js';
import { importComicFiles } from './lib/importer.js';
import { detectSpeechBubbles } from './lib/bubbleDetector.js';
import { detectPanels } from './lib/panelDetector.js';
import { DEMO_BOOKS } from './lib/demoBooks.js';

// ==================== INLINE CRISP SVG ICONS ====================
const ICONS = {
  logo: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
  upload: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  folder: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`,
  back: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`,
  next: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`,
  bubble: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
  panel: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="16" width="8" height="5" rx="1.5"/></svg>`,
  grid: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>`,
  settings: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`,
  bookmark: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`,
  bookmarkFill: `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`,
  fullscreen: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`,
  trash: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`,
  close: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  eye: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
  dir: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
};

// ==================== APP STATE ====================
const state = {
  view: 'library', // 'library' | 'reader'
  filter: 'all', // 'all' | 'imported' | 'samples'
  books: [],
  activeBook: null,
  pageIndex: 0,
  pageUrlsCache: new Map(), // key: `${bookId}:${idx}` -> objectURL or static URL

  // Reading preferences
  layoutMode: 'single', // 'single' | 'double' | 'scroll'
  fitMode: 'height', // 'height' | 'width'
  direction: 'ltr', // 'ltr' | 'rtl'
  bgTheme: 'dark', // 'dark' | 'warm' | 'paper'
  brightness: 100,
  contrast: 100,
  sepia: 0,
  bubbleScale: 2.1,
  showGuides: false,

  // Feature modes
  bubbleZoomMode: false, // Google Play Books-style speech bubble stepping mode
  bubbleZoomOpen: false, // Whether the popped-out bubble is currently expanded
  bubbleExtraZoom: false, // Double-tap extra zoom toggle like Play Books
  activeBubbleIdx: -1,
  customLoupeBox: null, // Manual double-click loupe target { x, y, w, h }
  detectedBubbles: [],

  panelMode: false, // Panel-to-panel guided reading mode
  activePanelIdx: 0,
  detectedPanels: [],

  // UI Chrome
  hudVisible: true,
  drawer: null, // null | 'settings' | 'thumbs'
  isImporting: false,
  importText: '',
  importProgress: 0,
  toast: null,
};

let toastTimer = null;
let hudAutoHideTimer = null;
let touchStartX = 0;
let touchStartY = 0;

const appEl = document.getElementById('app');

// ==================== HELPERS ====================
function escapeHtml(str = '') {
  return String(str).replace(/[&<>"']/g, (m) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[m]));
}

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function showToast(message, isError = false) {
  clearTimeout(toastTimer);
  state.toast = { message, isError };
  renderToast();
  toastTimer = setTimeout(() => {
    state.toast = null;
    renderToast();
  }, 3200);
}

function renderToast() {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  if (!state.toast) return;
  const el = document.createElement('div');
  el.className = `toast ${state.toast.isError ? 'error' : ''}`;
  el.textContent = state.toast.message;
  document.body.appendChild(el);
}

function resetHudTimer() {
  clearTimeout(hudAutoHideTimer);
  if (!state.hudVisible) return;
  if (state.drawer || state.bubbleZoomOpen) return;
  hudAutoHideTimer = setTimeout(() => {
    if (state.view === 'reader' && !state.drawer && !state.bubbleZoomOpen) {
      state.hudVisible = false;
      const rv = document.querySelector('.reader-view');
      if (rv) rv.classList.add('hud-hidden');
    }
  }, 4200);
}

async function getPageUrl(book, idx) {
  if (idx < 0 || idx >= book.pageCount) return null;
  if (book.isDemo) return book.pageUrls[idx];
  const key = `${book.id}:${idx}`;
  if (state.pageUrlsCache.has(key)) return state.pageUrlsCache.get(key);
  const blob = await getBookPageBlob(book.id, idx);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  state.pageUrlsCache.set(key, url);
  return url;
}

function clearBookUrls(bookId) {
  for (const [k, url] of state.pageUrlsCache.entries()) {
    if (k.startsWith(`${bookId}:`)) {
      URL.revokeObjectURL(url);
      state.pageUrlsCache.delete(k);
    }
  }
}

async function loadLibrary() {
  let saved = [];
  try {
    saved = await getAllBooks();
  } catch (err) {
    console.warn('IndexedDB unavailable:', err);
  }
  // Merge saved demo progress if present
  const savedMap = new Map(saved.map((b) => [b.id, b]));
  const demos = DEMO_BOOKS.map((d) => {
    const s = savedMap.get(d.id);
    return s ? { ...d, currentPage: s.currentPage, direction: s.direction || d.direction, bookmarks: s.bookmarks || [], lastReadAt: s.lastReadAt } : d;
  });
  const imported = saved.filter((b) => !b.isDemo);
  state.books = [...imported, ...demos].sort((a, b) => (b.lastReadAt || 0) - (a.lastReadAt || 0));
}

async function persistActiveBook() {
  if (!state.activeBook) return;
  state.activeBook.currentPage = state.pageIndex;
  state.activeBook.direction = state.direction;
  state.activeBook.lastReadAt = Date.now();
  try {
    await saveBookMeta({
      id: state.activeBook.id,
      title: state.activeBook.title,
      fileName: state.activeBook.fileName,
      format: state.activeBook.format,
      pageCount: state.activeBook.pageCount,
      currentPage: state.activeBook.currentPage,
      direction: state.activeBook.direction,
      sizeBytes: state.activeBook.sizeBytes,
      coverDataUrl: state.activeBook.coverDataUrl,
      bookmarks: state.activeBook.bookmarks || [],
      addedAt: state.activeBook.addedAt,
      lastReadAt: state.activeBook.lastReadAt,
      isDemo: !!state.activeBook.isDemo,
    });
  } catch {
    // ignore storage errors silently
  }
}

// ==================== IMPORT HANDLER ====================
async function handleFilesImport(fileList) {
  if (!fileList || fileList.length === 0 || state.isImporting) return;
  state.isImporting = true;
  state.importText = 'Scanning files...';
  state.importProgress = 0.08;
  renderImportModal();

  try {
    const imported = await importComicFiles(fileList, (msg, ratio = 0.2) => {
      state.importText = msg;
      state.importProgress = Math.max(0.05, Math.min(1, ratio));
      renderImportModal();
    });

    for (const item of imported) {
      await saveBookMeta(item.bookMeta);
      await saveBookPages(item.bookMeta.id, item.pageBlobs);
    }

    await loadLibrary();
    showToast(`Imported ${imported.length} comic${imported.length > 1 ? 's' : ''} successfully!`);
    if (state.view === 'library') renderLibrary();

    // If user imported a single comic, open it immediately for instant delight
    if (imported.length === 1) {
      const opened = state.books.find((b) => b.id === imported[0].bookMeta.id);
      if (opened) openBook(opened);
    }
  } catch (err) {
    console.error('Import error:', err);
    showToast(err.message || 'Failed to import comic file.', true);
  } finally {
    state.isImporting = false;
    renderImportModal();
  }
}

function renderImportModal() {
  const existing = document.querySelector('.import-modal');
  if (existing) existing.remove();
  if (!state.isImporting) return;
  const el = document.createElement('div');
  el.className = 'import-modal';
  el.innerHTML = `
    <div class="import-card">
      <h3>Importing Comic</h3>
      <p>${escapeHtml(state.importText)}</p>
      <div class="progress-bar-bg">
        <div class="progress-bar-fill" style="width:${Math.round(state.importProgress * 100)}%"></div>
      </div>
    </div>
  `;
  document.body.appendChild(el);
}

// ==================== LIBRARY VIEW ====================
function renderLibrary() {
  state.view = 'library';
  document.body.style.overflow = '';

  const filtered = state.books.filter((b) => {
    if (state.filter === 'imported') return !b.isDemo;
    if (state.filter === 'samples') return !!b.isDemo;
    return true;
  });

  appEl.innerHTML = `
    <div class="library-view">
      <header class="lib-header">
        <div class="brand">
          <div class="brand-mark">${ICONS.logo}</div>
          <div>
            <div class="brand-title">Koma</div>
            <div class="brand-sub">Comic & Manga Reader</div>
          </div>
        </div>
        <div class="lib-actions">
          <button class="btn btn-secondary" id="btn-import-folder" title="Import a folder of comic images">
            ${ICONS.folder}<span>Folder</span>
          </button>
          <button class="btn btn-primary" id="btn-import-file">
            ${ICONS.upload}<span>Import Comic</span>
          </button>
        </div>
      </header>

      <main class="lib-main">
        <section class="lib-hero">
          <div class="lib-hero-text">
            <h1>Read every bubble.<br/>Glide through every panel.</h1>
            <p>Import your downloaded comics & manga for local reading with Google Play Books–style Speech Bubble Zoom and smart Panel-to-Panel guided view.</p>
          </div>
          <div class="format-row" aria-label="Supported formats">
            ${['.CBR', '.CBZ', '.ZIP', '.PDF', '.JPG', '.PNG', '.WEBP'].map((f) => `<span class="format-chip">${f}</span>`).join('')}
          </div>
        </section>

        <section class="dropzone" id="dropzone" tabindex="0" role="button" aria-label="Drop or click to import comic files">
          <div class="dropzone-left">
            <div class="dropzone-icon">${ICONS.upload}</div>
            <div>
              <div class="dropzone-title">Drop your downloaded comics here</div>
              <div class="dropzone-desc">Supports .cbr, .cbz, .zip, .pdf, and multi-image .jpg / .png / .webp — stored privately on your device</div>
            </div>
          </div>
          <span class="btn btn-secondary" style="pointer-events:none">Browse Files</span>
        </section>

        <div class="shelf-toolbar">
          <div class="shelf-heading">Your Shelf (${filtered.length})</div>
          <div class="filter-tabs" role="tablist">
            <button class="filter-tab ${state.filter === 'all' ? 'active' : ''}" data-filter="all">All</button>
            <button class="filter-tab ${state.filter === 'imported' ? 'active' : ''}" data-filter="imported">Imported</button>
            <button class="filter-tab ${state.filter === 'samples' ? 'active' : ''}" data-filter="samples">Samples</button>
          </div>
        </div>

        <section class="books-grid" id="books-grid">
          ${filtered.map((b) => {
            const pct = b.pageCount > 1 ? Math.round(((b.currentPage || 0) / (b.pageCount - 1)) * 100) : 100;
            return `
              <article class="book-card" data-book-id="${escapeHtml(b.id)}" tabindex="0" role="button" aria-label="Open ${escapeHtml(b.title)}">
                <div class="book-cover-wrap">
                  <img src="${b.coverDataUrl || ''}" alt="${escapeHtml(b.title)} cover" loading="lazy" />
                  <span class="book-format-badge">${escapeHtml(b.format)}</span>
                  ${!b.isDemo ? `<button class="book-delete-btn" data-delete-id="${escapeHtml(b.id)}" title="Remove from library" aria-label="Delete ${escapeHtml(b.title)}">${ICONS.trash}</button>` : ''}
                  ${pct > 0 ? `<div class="book-progress-track"><div class="book-progress-fill" style="width:${pct}%"></div></div>` : ''}
                </div>
                <div class="book-meta">
                  <div class="book-title">${escapeHtml(b.title)}</div>
                  <div class="book-sub">
                    <span>${b.pageCount} page${b.pageCount > 1 ? 's' : ''}</span>
                    <span>${b.tag ? escapeHtml(b.tag) : b.direction === 'rtl' ? 'RTL' : formatBytes(b.sizeBytes)}</span>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </section>

        ${filtered.length === 0 ? `<p style="color:var(--text-muted);text-align:center;padding:48px 0">No imported comics yet. Drop a .cbr, .cbz, .zip, .pdf, or .jpg above to get started.</p>` : ''}
      </main>
    </div>

    <input type="file" id="file-input" class="hidden" multiple accept=".cbz,.cbr,.zip,.rar,.pdf,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp" />
    <input type="file" id="folder-input" class="hidden" webkitdirectory directory multiple />
    <div class="drag-overlay" id="drag-overlay">
      <div class="drag-overlay-card">
        <div class="dropzone-icon" style="margin:0 auto">${ICONS.upload}</div>
        <h2>Drop to import</h2>
        <p>.cbr, .cbz, .zip, .pdf, .jpg, .png, .webp</p>
      </div>
    </div>
  `;

  const fileInput = document.getElementById('file-input');
  const folderInput = document.getElementById('folder-input');

  document.getElementById('btn-import-file').addEventListener('click', () => fileInput.click());
  document.getElementById('btn-import-folder').addEventListener('click', () => folderInput.click());

  const dropzone = document.getElementById('dropzone');
  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
  });

  fileInput.addEventListener('change', (e) => {
    handleFilesImport(e.target.files);
    e.target.value = '';
  });
  folderInput.addEventListener('change', (e) => {
    handleFilesImport(e.target.files);
    e.target.value = '';
  });

  document.querySelectorAll('.filter-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filter = btn.dataset.filter;
      renderLibrary();
    });
  });

  document.querySelectorAll('.book-card').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.book-delete-btn')) return;
      const book = state.books.find((b) => b.id === card.dataset.bookId);
      if (book) openBook(book);
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const book = state.books.find((b) => b.id === card.dataset.bookId);
        if (book) openBook(book);
      }
    });
  });

  document.querySelectorAll('.book-delete-btn').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.dataset.deleteId;
      await deleteBook(id);
      clearBookUrls(id);
      await loadLibrary();
      showToast('Comic removed from shelf');
      renderLibrary();
    });
  });

  wireGlobalDragDrop(dropzone);
}

function wireGlobalDragDrop(dropzone) {
  let dragDepth = 0;
  const overlay = document.getElementById('drag-overlay');

  const onDragEnter = (e) => {
    e.preventDefault();
    dragDepth++;
    if (overlay && state.view === 'library') overlay.classList.add('visible');
    if (dropzone) dropzone.classList.add('is-dragover');
  };
  const onDragLeave = (e) => {
    e.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      if (overlay) overlay.classList.remove('visible');
      if (dropzone) dropzone.classList.remove('is-dragover');
    }
  };
  const onDragOver = (e) => e.preventDefault();
  const onDrop = (e) => {
    e.preventDefault();
    dragDepth = 0;
    if (overlay) overlay.classList.remove('visible');
    if (dropzone) dropzone.classList.remove('is-dragover');
    if (e.dataTransfer?.files?.length) handleFilesImport(e.dataTransfer.files);
  };

  window.ondragenter = onDragEnter;
  window.ondragleave = onDragLeave;
  window.ondragover = onDragOver;
  window.ondrop = onDrop;
}

// ==================== READER VIEW ====================
function openBook(book) {
  state.activeBook = book;
  state.view = 'reader';
  // For demo books, open directly to page 1 (interior comic page with panels & bubbles) if at cover? No, keep natural last page or 0.
  state.pageIndex = Math.max(0, Math.min(book.pageCount - 1, book.currentPage || 0));
  state.direction = book.direction || 'ltr';
  state.bubbleZoomOpen = false;
  state.bubbleZoomMode = false;
  state.activeBubbleIdx = -1;
  state.customLoupeBox = null;
  state.panelMode = false;
  state.activePanelIdx = 0;
  state.detectedBubbles = [];
  state.detectedPanels = [];
  state.hudVisible = true;
  state.drawer = null;
  document.body.style.overflow = 'hidden';

  renderReaderShell();
  loadCurrentPage();
  resetHudTimer();
}

function closeReader() {
  clearTimeout(hudAutoHideTimer);
  persistActiveBook();
  state.activeBook = null;
  state.drawer = null;
  state.bubbleZoomOpen = false;
  state.panelMode = false;
  loadLibrary().then(() => renderLibrary());
}

function renderReaderShell() {
  const b = state.activeBook;
  if (!b) return;
  const isBookmarked = (b.bookmarks || []).includes(state.pageIndex);

  appEl.innerHTML = `
    <div class="reader-view bg-${state.bgTheme} ${state.hudVisible ? '' : 'hud-hidden'}" id="reader-view">
      <header class="reader-hud-top">
        <div class="hud-group">
          <button class="hud-btn icon-only" id="btn-back" title="Back to library (Esc)" aria-label="Back to library">${ICONS.back}</button>
          <div class="hud-title-block">
            <span class="hud-book-title">${escapeHtml(b.title)}</span>
            <span class="hud-status-line" id="hud-status-line">Page ${state.pageIndex + 1} / ${b.pageCount}</span>
          </div>
        </div>

        <div class="hud-group">
          <button class="hud-btn ${state.bubbleZoomMode ? 'active' : ''}" id="btn-bubble-mode" title="Speech Bubble Zoom (B)">
            ${ICONS.bubble}<span class="label-text">Bubble Zoom</span>
          </button>
          <button class="hud-btn ${state.panelMode ? 'active' : ''}" id="btn-panel-mode" title="Panel-to-Panel Reading (P)">
            ${ICONS.panel}<span class="label-text">Panels</span>
          </button>
          <button class="hud-btn" id="btn-direction" title="Toggle Reading Direction (M)">
            ${ICONS.dir}<span class="label-text" id="dir-label">${state.direction === 'rtl' ? 'RTL' : 'LTR'}</span>
          </button>
          <button class="hud-btn icon-only ${state.showGuides ? 'active' : ''}" id="btn-guides" title="Show detected bubble & panel guides (O)" aria-label="Toggle guides">
            ${ICONS.eye}
          </button>
          <button class="hud-btn icon-only ${isBookmarked ? 'active' : ''}" id="btn-bookmark" title="Bookmark page" aria-label="Bookmark page">
            ${isBookmarked ? ICONS.bookmarkFill : ICONS.bookmark}
          </button>
          <button class="hud-btn icon-only ${state.drawer === 'thumbs' ? 'active' : ''}" id="btn-thumbs" title="Pages grid (G)" aria-label="Page thumbnails">
            ${ICONS.grid}
          </button>
          <button class="hud-btn icon-only ${state.drawer === 'settings' ? 'active' : ''}" id="btn-settings" title="Reader settings" aria-label="Settings">
            ${ICONS.settings}
          </button>
          <button class="hud-btn icon-only" id="btn-fullscreen" title="Fullscreen (F)" aria-label="Fullscreen">
            ${ICONS.fullscreen}
          </button>
        </div>
      </header>

      <main class="reader-stage mode-${state.layoutMode} fit-${state.fitMode} ${state.showGuides ? 'show-guides' : ''}" id="reader-stage">
        <div class="page-viewport" id="page-viewport">
          <div class="page-transform-layer" id="page-transform-layer"></div>
        </div>
      </main>

      <button class="edge-nav prev" id="edge-prev" aria-label="Previous">${ICONS.back}</button>
      <button class="edge-nav next" id="edge-next" aria-label="Next">${ICONS.next}</button>

      <!-- Google Play Books-style Bubble Zoom Loupe -->
      <div class="bubble-zoom-backdrop" id="bubble-backdrop"></div>
      <div class="bubble-zoom-card" id="bubble-zoom-card" role="dialog" aria-label="Speech Bubble Zoom">
        <canvas class="bubble-zoom-canvas" id="bubble-zoom-canvas"></canvas>
      </div>
      <div class="bubble-zoom-badge hidden" id="bubble-zoom-badge">
        <button class="bubble-badge-btn" id="bubble-prev-btn" aria-label="Previous bubble">${ICONS.back}</button>
        <span id="bubble-counter">Bubble <span class="mono">1 / 4</span></span>
        <button class="bubble-badge-btn" id="bubble-next-btn" aria-label="Next bubble">${ICONS.next}</button>
        <button class="bubble-badge-btn" id="bubble-close-btn" aria-label="Close bubble zoom">${ICONS.close}</button>
      </div>

      <footer class="reader-hud-bottom">
        <div class="scrubber-row">
          <span class="scrubber-label" id="scrubber-left">${state.pageIndex + 1} / ${b.pageCount}</span>
          <input type="range" class="scrubber-slider" id="page-scrubber" min="0" max="${Math.max(0, b.pageCount - 1)}" value="${state.pageIndex}" aria-label="Page slider" />
          <span class="scrubber-label">${b.format}</span>
        </div>
        <div class="hint-row">
          <span><kbd class="kbd">B</kbd> Bubble Zoom</span>
          <span><kbd class="kbd">P</kbd> Panel Mode</span>
          <span><kbd class="kbd">←</kbd> <kbd class="kbd">→</kbd> Step</span>
          <span><kbd class="kbd">M</kbd> Manga RTL/LTR</span>
          <span>Double-click anywhere to magnify</span>
        </div>
      </footer>

      <div id="drawer-mount"></div>
    </div>
  `;

  // Wire HUD buttons
  document.getElementById('btn-back').addEventListener('click', closeReader);
  document.getElementById('btn-bubble-mode').addEventListener('click', toggleBubbleZoomMode);
  document.getElementById('btn-panel-mode').addEventListener('click', togglePanelMode);
  document.getElementById('btn-direction').addEventListener('click', toggleDirection);
  document.getElementById('btn-guides').addEventListener('click', () => {
    state.showGuides = !state.showGuides;
    document.getElementById('btn-guides').classList.toggle('active', state.showGuides);
    document.getElementById('reader-stage').classList.toggle('show-guides', state.showGuides);
    renderOverlays();
  });
  document.getElementById('btn-bookmark').addEventListener('click', toggleBookmark);
  document.getElementById('btn-thumbs').addEventListener('click', () => toggleDrawer('thumbs'));
  document.getElementById('btn-settings').addEventListener('click', () => toggleDrawer('settings'));
  document.getElementById('btn-fullscreen').addEventListener('click', toggleFullscreen);

  document.getElementById('edge-prev').addEventListener('click', () => stepBackward());
  document.getElementById('edge-next').addEventListener('click', () => stepForward());

  document.getElementById('bubble-backdrop').addEventListener('click', closeBubbleLoupe);
  document.getElementById('bubble-prev-btn').addEventListener('click', () => stepBubble(-1));
  document.getElementById('bubble-next-btn').addEventListener('click', () => stepBubble(1));
  document.getElementById('bubble-close-btn').addEventListener('click', closeBubbleLoupe);

  document.getElementById('page-scrubber').addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    if (!Number.isNaN(val) && val !== state.pageIndex) {
      goToPage(val);
    }
  });

  // Tap zones + double click custom loupe
  const stage = document.getElementById('reader-stage');
  stage.addEventListener('click', (e) => {
    if (e.target.closest('.bubble-hotspot')) return;
    if (state.layoutMode === 'scroll') {
      toggleHud();
      return;
    }
    const rect = stage.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < 0.24) {
      state.direction === 'rtl' ? stepForward() : stepBackward();
    } else if (relX > 0.76) {
      state.direction === 'rtl' ? stepBackward() : stepForward();
    } else {
      toggleHud();
    }
  });

  stage.addEventListener('dblclick', (e) => {
    const img = document.getElementById('active-page-img');
    if (!img || state.layoutMode === 'scroll') return;
    const rect = img.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return;
    const cx = (e.clientX - rect.left) / rect.width;
    const cy = (e.clientY - rect.top) / rect.height;
    const w = 0.26;
    const h = 0.16;
    state.customLoupeBox = {
      x: Math.max(0, Math.min(1 - w, cx - w / 2)),
      y: Math.max(0, Math.min(1 - h, cy - h / 2)),
      w,
      h,
      cx,
      cy,
    };
    state.bubbleZoomOpen = true;
    state.activeBubbleIdx = -1;
    renderBubbleLoupe();
  });

  // Touch swipe navigation (horizontal page turn + Play Books vertical swipe up/down for Bubble Zoom)
  stage.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (state.bubbleZoomOpen && !state.customLoupeBox && Math.abs(dy) > 48 && Math.abs(dx) < 60) {
      dy < 0 ? stepBubble(1) : stepBubble(-1);
      return;
    }
    if (Math.abs(dx) > 54 && Math.abs(dy) < 60 && state.layoutMode !== 'scroll') {
      if (dx < 0) state.direction === 'rtl' ? stepBackward() : stepForward();
      else state.direction === 'rtl' ? stepForward() : stepBackward();
    }
  }, { passive: true });

  // Clicking popped-out bubble advances to next bubble; double-click toggles extra zoom (Google Play Books style!)
  const bubbleCardEl = document.getElementById('bubble-zoom-card');
  let bubbleTapTimer = null;
  bubbleCardEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (state.customLoupeBox) {
      closeBubbleLoupe();
      return;
    }
    if (bubbleTapTimer) {
      clearTimeout(bubbleTapTimer);
      bubbleTapTimer = null;
      state.bubbleExtraZoom = !state.bubbleExtraZoom;
      renderBubbleLoupe();
      return;
    }
    bubbleTapTimer = setTimeout(() => {
      bubbleTapTimer = null;
      stepBubble(1);
    }, 210);
  });

  // Reveal HUD on mouse move near top/bottom edges
  const rv = document.getElementById('reader-view');
  rv.addEventListener('mousemove', () => {
    if (!state.hudVisible) {
      state.hudVisible = true;
      rv.classList.remove('hud-hidden');
    }
    resetHudTimer();
  });
}

function toggleHud() {
  state.hudVisible = !state.hudVisible;
  const rv = document.getElementById('reader-view');
  if (rv) rv.classList.toggle('hud-hidden', !state.hudVisible);
  resetHudTimer();
}

function applyImageFilters() {
  const f = `brightness(${state.brightness}%) contrast(${state.contrast}%) sepia(${state.sepia}%)`;
  document.querySelectorAll('.page-frame img, .scroll-stack img').forEach((img) => {
    img.style.filter = f;
  });
}

async function loadCurrentPage() {
  const b = state.activeBook;
  if (!b) return;

  const stage = document.getElementById('reader-stage');
  const layer = document.getElementById('page-transform-layer');
  if (!stage || !layer) return;

  stage.className = `reader-stage mode-${state.layoutMode} fit-${state.fitMode} ${state.showGuides ? 'show-guides' : ''}`;
  updateHudStatus();
  persistActiveBook();

  // Scroll / Webtoon continuous mode
  if (state.layoutMode === 'scroll') {
    state.bubbleZoomOpen = false;
    state.panelMode = false;
    renderBubbleLoupe();
    layer.style.transform = '';
    layer.innerHTML = `<div class="scroll-stack" id="scroll-stack"></div>`;
    const stack = document.getElementById('scroll-stack');
    for (let i = 0; i < b.pageCount; i++) {
      const url = await getPageUrl(b, i);
      if (!url || state.layoutMode !== 'scroll' || state.view !== 'reader') return;
      const img = document.createElement('img');
      img.src = url;
      img.alt = `Page ${i + 1}`;
      img.loading = i < 3 ? 'eager' : 'lazy';
      stack.appendChild(img);
    }
    applyImageFilters();
    return;
  }

  // Double page spread
  if (state.layoutMode === 'double' && !state.panelMode) {
    const indices = [state.pageIndex];
    if (state.pageIndex + 1 < b.pageCount && state.pageIndex > 0) {
      indices.push(state.pageIndex + 1);
    }
    if (state.direction === 'rtl') indices.reverse();

    const urls = await Promise.all(indices.map((i) => getPageUrl(b, i)));
    if (state.view !== 'reader') return;

    layer.style.transform = 'none';
    layer.innerHTML = urls
      .map((u, idx) => `<div class="page-frame"><img src="${u}" alt="Page ${indices[idx] + 1}" /></div>`)
      .join('');
    applyImageFilters();
    state.detectedBubbles = [];
    state.detectedPanels = [];
    renderBubbleLoupe();
    return;
  }

  // Single page (supports Bubble Zoom + Panel-to-Panel!)
  const url = await getPageUrl(b, state.pageIndex);
  if (!url || state.view !== 'reader') return;

  layer.style.transition = 'none';
  layer.style.transform = 'translate3d(0px, 0px, 0px) scale(1)';
  layer.innerHTML = `
    <div class="page-frame" id="active-page-frame">
      <img id="active-page-img" src="${url}" alt="Page ${state.pageIndex + 1}" />
      <div class="overlay-layer" id="overlay-layer"></div>
    </div>
  `;
  applyImageFilters();

  const img = document.getElementById('active-page-img');
  if (img.complete && img.naturalWidth > 0) {
    onActiveImageReady(img);
  } else {
    img.addEventListener('load', () => onActiveImageReady(img), { once: true });
  }
}

function onActiveImageReady(img) {
  if (state.view !== 'reader' || !img) return;
  state.detectedBubbles = detectSpeechBubbles(img, { direction: state.direction });
  state.detectedPanels = detectPanels(img, { direction: state.direction });
  renderOverlays();
  updateHudStatus();

  // If panel mode is active, glide to active panel
  if (state.panelMode) {
    state.activePanelIdx = Math.max(0, Math.min(state.detectedPanels.length - 1, state.activePanelIdx));
    requestAnimationFrame(() => applyPanelTransform());
  }

  // If bubble zoom mode is active, pop out the first bubble automatically
  if (state.bubbleZoomMode) {
    if (state.detectedBubbles.length > 0) {
      state.activeBubbleIdx = Math.max(0, Math.min(state.detectedBubbles.length - 1, state.activeBubbleIdx < 0 ? 0 : state.activeBubbleIdx));
      state.bubbleZoomOpen = true;
      state.customLoupeBox = null;
      renderBubbleLoupe();
    } else {
      state.bubbleZoomOpen = false;
      renderBubbleLoupe();
    }
  }
}

function renderOverlays() {
  const overlay = document.getElementById('overlay-layer');
  if (!overlay) return;

  let html = '';

  // Panel guide boxes (when guides toggled or panel mode active with guides)
  if (state.showGuides) {
    state.detectedPanels.forEach((p, idx) => {
      const active = state.panelMode && idx === state.activePanelIdx;
      html += `
        <div class="panel-guide-box ${active ? 'active' : ''}"
          style="left:${(p.x * 100).toFixed(2)}%;top:${(p.y * 100).toFixed(2)}%;width:${(p.w * 100).toFixed(2)}%;height:${(p.h * 100).toFixed(2)}%">
          <span class="guide-index" style="background:hsl(195,80%,58%)">P${idx + 1}</span>
        </div>
      `;
    });
  }

  // Speech bubble clickable hotspots (always active for click-to-zoom!)
  state.detectedBubbles.forEach((b, idx) => {
    const active = state.bubbleZoomOpen && !state.customLoupeBox && idx === state.activeBubbleIdx;
    html += `
      <div class="bubble-hotspot ${active ? 'active' : ''}"
        data-bubble-idx="${idx}"
        title="Click to zoom speech bubble ${idx + 1}"
        style="left:${(b.x * 100).toFixed(2)}%;top:${(b.y * 100).toFixed(2)}%;width:${(b.w * 100).toFixed(2)}%;height:${(b.h * 100).toFixed(2)}%">
        ${state.showGuides ? `<span class="guide-index">B${idx + 1}</span>` : ''}
      </div>
    `;
  });

  overlay.innerHTML = html;

  overlay.querySelectorAll('.bubble-hotspot').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = parseInt(el.dataset.bubbleIdx, 10);
      state.customLoupeBox = null;
      state.activeBubbleIdx = idx;
      state.bubbleZoomOpen = true;
      renderOverlays();
      renderBubbleLoupe();
    });
  });
}

// ==================== GOOGLE PLAY BOOKS–STYLE IN-PLACE BUBBLE ZOOM ====================
function toggleBubbleZoomMode() {
  if (state.layoutMode === 'scroll') {
    state.layoutMode = 'single';
    loadCurrentPage();
  }
  state.bubbleZoomMode = !state.bubbleZoomMode;
  state.bubbleExtraZoom = false;
  document.getElementById('btn-bubble-mode')?.classList.toggle('active', state.bubbleZoomMode);

  if (state.bubbleZoomMode) {
    state.panelMode = false;
    document.getElementById('btn-panel-mode')?.classList.remove('active');
    resetPanelTransform();

    if (state.detectedBubbles.length > 0) {
      state.activeBubbleIdx = 0;
      state.customLoupeBox = null;
      state.bubbleZoomOpen = true;
      // Gently hide top/bottom chrome so the full comic page breathes like Play Books
      state.hudVisible = false;
      document.getElementById('reader-view')?.classList.add('hud-hidden');
      renderBubbleLoupe();
      renderOverlays();
      showToast(`Bubble Zoom ON — ${state.detectedBubbles.length} bubbles & captions`);
    } else {
      showToast('No speech bubbles auto-detected on this page. Double-click anywhere to magnify.');
    }
  } else {
    closeBubbleLoupe();
  }
  updateHudStatus();
}

function closeBubbleLoupe() {
  state.bubbleZoomOpen = false;
  state.bubbleExtraZoom = false;
  state.customLoupeBox = null;
  renderBubbleLoupe();
  renderOverlays();
}

function stepBubble(delta) {
  const count = state.detectedBubbles.length;
  if (count === 0) {
    delta > 0 ? goToPage(state.pageIndex + 1) : goToPage(state.pageIndex - 1);
    return;
  }
  const next = state.activeBubbleIdx + delta;
  if (next >= count) {
    if (state.pageIndex < state.activeBook.pageCount - 1) {
      state.activeBubbleIdx = 0;
      state.bubbleExtraZoom = false;
      goToPage(state.pageIndex + 1);
    } else {
      closeBubbleLoupe();
      showToast('End of comic');
    }
    return;
  }
  if (next < 0) {
    if (state.pageIndex > 0) {
      state.activeBubbleIdx = 0;
      state.bubbleExtraZoom = false;
      goToPage(state.pageIndex - 1);
    }
    return;
  }
  state.customLoupeBox = null;
  state.bubbleExtraZoom = false;
  state.activeBubbleIdx = next;
  state.bubbleZoomOpen = true;
  renderOverlays();
  renderBubbleLoupe();
}

function renderBubbleLoupe() {
  const backdrop = document.getElementById('bubble-backdrop');
  const card = document.getElementById('bubble-zoom-card');
  const canvas = document.getElementById('bubble-zoom-canvas');
  const badge = document.getElementById('bubble-zoom-badge');
  const counter = document.getElementById('bubble-counter');
  const img = document.getElementById('active-page-img');

  if (!backdrop || !card || !canvas || !badge) return;

  const box = state.customLoupeBox || (state.activeBubbleIdx >= 0 ? state.detectedBubbles[state.activeBubbleIdx] : null);
  if (!state.bubbleZoomOpen || !box || !img || !img.naturalWidth) {
    backdrop.classList.remove('open');
    card.classList.remove('open', 'is-manual');
    badge.classList.add('hidden');
    return;
  }

  const isManual = !!state.customLoupeBox;
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;

  const sx = Math.max(0, box.x * natW);
  const sy = Math.max(0, box.y * natH);
  const sw = Math.min(natW - sx, box.w * natW);
  const sh = Math.min(natH - sy, box.h * natH);

  // Scale bubble cleanly right OUT of its actual position on the full comic page
  const imgRect = img.getBoundingClientRect();
  const baseDispW = box.w * imgRect.width;
  const zoomFactor = state.bubbleScale + (state.bubbleExtraZoom ? 0.55 : 0);

  const maxCardW = Math.min(window.innerWidth * 0.86, 540);
  const maxCardH = Math.min(window.innerHeight * 0.62, 420);
  const minCardW = Math.min(window.innerWidth * 0.62, 230);

  let targetW = Math.max(minCardW, baseDispW * zoomFactor);
  let targetH = targetW * (sh / Math.max(sw, 1));
  if (targetW > maxCardW) {
    targetW = maxCardW;
    targetH = targetW * (sh / Math.max(sw, 1));
  }
  if (targetH > maxCardH) {
    targetH = maxCardH;
    targetW = targetH * (sw / Math.max(sh, 1));
  }

  // Anchor directly over the bubble's real coordinates on the page, softly clamped inside screen
  const rawCenterX = imgRect.left + (box.x + box.w / 2) * imgRect.width;
  const rawCenterY = imgRect.top + (box.y + box.h / 2) * imgRect.height;
  const marginX = targetW / 2 + 14;
  const marginTop = targetH / 2 + 18;
  const marginBottom = targetH / 2 + 24;

  const clampedX = Math.max(marginX, Math.min(window.innerWidth - marginX, rawCenterX));
  const clampedY = Math.max(marginTop, Math.min(window.innerHeight - marginBottom, rawCenterY));

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(targetW * dpr);
  canvas.height = Math.round(targetH * dpr);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Draw crisp zoomed comic bubble region
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  // Apply REAL comic bubble silhouette mask so NO surrounding artwork / red canyon leaks!
  if (!isManual && box.maskCanvas) {
    ctx.globalCompositeOperation = 'destination-in';
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(box.maskCanvas, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-over';
  }

  card.classList.toggle('is-manual', isManual);
  card.style.width = `${Math.round(targetW)}px`;
  card.style.height = `${Math.round(targetH)}px`;
  card.style.left = `${Math.round(clampedX)}px`;
  card.style.top = `${Math.round(clampedY)}px`;

  backdrop.classList.add('open');
  card.classList.add('open');
  badge.classList.remove('hidden');

  if (isManual) {
    counter.innerHTML = `<span class="mono">${zoomFactor.toFixed(1)}×</span>`;
  } else {
    counter.innerHTML = `<span class="mono">${state.activeBubbleIdx + 1} / ${state.detectedBubbles.length}</span>`;
  }
}

// ==================== PANEL-TO-PANEL GUIDED READING ====================
function togglePanelMode() {
  if (state.layoutMode === 'scroll') {
    state.layoutMode = 'single';
    loadCurrentPage();
  }
  state.panelMode = !state.panelMode;
  document.getElementById('btn-panel-mode')?.classList.toggle('active', state.panelMode);

  if (state.panelMode) {
    state.bubbleZoomOpen = false;
    state.bubbleZoomMode = false;
    document.getElementById('btn-bubble-mode')?.classList.remove('active');
    renderBubbleLoupe();
    state.activePanelIdx = 0;
    applyPanelTransform();
    showToast(`Panel-to-Panel ON — ${state.detectedPanels.length} panels detected`);
  } else {
    resetPanelTransform();
  }
  renderOverlays();
  updateHudStatus();
}

function resetPanelTransform() {
  const layer = document.getElementById('page-transform-layer');
  if (!layer) return;
  layer.style.transition = 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)';
  layer.style.transform = 'translate3d(0px, 0px, 0px) scale(1)';
}

function applyPanelTransform() {
  const layer = document.getElementById('page-transform-layer');
  const vp = document.getElementById('page-viewport');
  const img = document.getElementById('active-page-img');
  if (!layer || !vp || !img || !state.panelMode) return;

  const panel = state.detectedPanels[state.activePanelIdx];
  if (!panel) return;

  const vpW = vp.clientWidth;
  const vpH = vp.clientHeight;
  const imgW = img.clientWidth;
  const imgH = img.clientHeight;
  if (!imgW || !imgH) return;

  const panelW = panel.w * imgW;
  const panelH = panel.h * imgH;
  const padFactor = 0.88;
  const scale = Math.min(3.0, Math.max(1.0, Math.min((vpW * padFactor) / panelW, (vpH * padFactor) / panelH)));

  // Since page-transform-layer is centered in flex container with origin (0,0),
  // compute target panel center relative to layer's unscaled top-left corner.
  const offsetX = img.offsetLeft;
  const offsetY = img.offsetTop;
  const panelCenterX = offsetX + (panel.x + panel.w / 2) * imgW;
  const panelCenterY = offsetY + (panel.y + panel.h / 2) * imgH;

  const layerRectW = layer.clientWidth;
  const layerRectH = layer.clientHeight;
  const vpCenterX = vpW / 2;
  const vpCenterY = vpH / 2;
  const layerBaseLeft = (vpW - layerRectW) / 2;
  const layerBaseTop = (vpH - layerRectH) / 2;

  const tx = vpCenterX - layerBaseLeft - panelCenterX * scale;
  const ty = vpCenterY - layerBaseTop - panelCenterY * scale;

  layer.style.transition = 'transform 0.54s cubic-bezier(0.22, 1, 0.36, 1)';
  layer.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0px) scale(${scale.toFixed(3)})`;
  updateHudStatus();
  renderOverlays();
}

function stepPanel(delta) {
  const count = state.detectedPanels.length;
  const next = state.activePanelIdx + delta;
  if (next >= count) {
    if (state.pageIndex < state.activeBook.pageCount - 1) {
      state.activePanelIdx = 0;
      goToPage(state.pageIndex + 1);
    } else {
      showToast('Finished comic!');
    }
    return;
  }
  if (next < 0) {
    if (state.pageIndex > 0) {
      state.activePanelIdx = 0;
      goToPage(state.pageIndex - 1);
    }
    return;
  }
  state.activePanelIdx = next;
  applyPanelTransform();
}

// ==================== NAVIGATION & CONTROLS ====================
function stepForward() {
  if (state.bubbleZoomOpen && !state.customLoupeBox) {
    stepBubble(1);
    return;
  }
  if (state.panelMode) {
    stepPanel(1);
    return;
  }
  const inc = state.layoutMode === 'double' && state.pageIndex > 0 ? 2 : 1;
  goToPage(state.pageIndex + inc);
}

function stepBackward() {
  if (state.bubbleZoomOpen && !state.customLoupeBox) {
    stepBubble(-1);
    return;
  }
  if (state.panelMode) {
    stepPanel(-1);
    return;
  }
  const dec = state.layoutMode === 'double' && state.pageIndex > 1 ? 2 : 1;
  goToPage(state.pageIndex - dec);
}

function goToPage(idx) {
  const b = state.activeBook;
  if (!b) return;
  const clamped = Math.max(0, Math.min(b.pageCount - 1, idx));
  if (clamped === state.pageIndex && state.layoutMode !== 'scroll') return;
  state.pageIndex = clamped;
  state.activeBubbleIdx = state.bubbleZoomMode ? 0 : -1;
  state.customLoupeBox = null;
  if (!state.bubbleZoomMode) state.bubbleZoomOpen = false;
  if (!state.panelMode) state.activePanelIdx = 0;

  const scrubber = document.getElementById('page-scrubber');
  if (scrubber) scrubber.value = String(clamped);

  loadCurrentPage();
}

function toggleDirection() {
  state.direction = state.direction === 'ltr' ? 'rtl' : 'ltr';
  const lbl = document.getElementById('dir-label');
  if (lbl) lbl.textContent = state.direction === 'rtl' ? 'RTL' : 'LTR';
  const img = document.getElementById('active-page-img');
  if (img && img.naturalWidth) {
    state.detectedBubbles = detectSpeechBubbles(img, { direction: state.direction });
    state.detectedPanels = detectPanels(img, { direction: state.direction });
    state.activePanelIdx = 0;
    if (state.bubbleZoomOpen) state.activeBubbleIdx = 0;
    renderOverlays();
    if (state.panelMode) applyPanelTransform();
    if (state.bubbleZoomOpen) renderBubbleLoupe();
  }
  persistActiveBook();
  showToast(state.direction === 'rtl' ? 'Manga mode (Right-to-Left)' : 'Comic mode (Left-to-Right)');
}

function toggleBookmark() {
  const b = state.activeBook;
  if (!b) return;
  const list = new Set(b.bookmarks || []);
  if (list.has(state.pageIndex)) {
    list.delete(state.pageIndex);
    showToast('Bookmark removed');
  } else {
    list.add(state.pageIndex);
    showToast(`Bookmarked page ${state.pageIndex + 1}`);
  }
  b.bookmarks = [...list].sort((a, b) => a - b);
  const btn = document.getElementById('btn-bookmark');
  if (btn) {
    const on = list.has(state.pageIndex);
    btn.classList.toggle('active', on);
    btn.innerHTML = on ? ICONS.bookmarkFill : ICONS.bookmark;
  }
  persistActiveBook();
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

function updateHudStatus() {
  const b = state.activeBook;
  if (!b) return;
  const statusEl = document.getElementById('hud-status-line');
  const scrubLeft = document.getElementById('scrubber-left');
  if (scrubLeft) scrubLeft.textContent = `${state.pageIndex + 1} / ${b.pageCount}`;

  if (statusEl) {
    const parts = [`Page ${state.pageIndex + 1} / ${b.pageCount}`];
    if (state.panelMode && state.detectedPanels.length > 0) {
      parts.push(`Panel ${state.activePanelIdx + 1}/${state.detectedPanels.length}`);
    } else if (state.detectedBubbles.length > 0) {
      parts.push(`${state.detectedBubbles.length} bubbles`);
    }
    statusEl.textContent = parts.join(' · ');
  }
}

// ==================== DRAWERS (SETTINGS & THUMBNAILS) ====================
function toggleDrawer(kind) {
  state.drawer = state.drawer === kind ? null : kind;
  document.getElementById('btn-thumbs')?.classList.toggle('active', state.drawer === 'thumbs');
  document.getElementById('btn-settings')?.classList.toggle('active', state.drawer === 'settings');
  renderDrawer();
}

async function renderDrawer() {
  const mount = document.getElementById('drawer-mount');
  if (!mount) return;
  if (!state.drawer) {
    mount.innerHTML = '';
    return;
  }

  if (state.drawer === 'settings') {
    mount.innerHTML = `
      <aside class="side-drawer" aria-label="Reader settings">
        <div class="drawer-header">
          <span>Reader Settings</span>
          <button class="btn-icon" id="drawer-close">${ICONS.close}</button>
        </div>
        <div class="drawer-body">
          <div class="setting-block">
            <div class="setting-label"><span>Page Layout</span></div>
            <div class="segmented">
              <button class="seg-btn ${state.layoutMode === 'single' ? 'active' : ''}" data-layout="single">Single</button>
              <button class="seg-btn ${state.layoutMode === 'double' ? 'active' : ''}" data-layout="double">Spread</button>
              <button class="seg-btn ${state.layoutMode === 'scroll' ? 'active' : ''}" data-layout="scroll">Scroll</button>
            </div>
          </div>

          <div class="setting-block">
            <div class="setting-label"><span>Reading Direction</span></div>
            <div class="segmented">
              <button class="seg-btn ${state.direction === 'ltr' ? 'active' : ''}" data-dir="ltr">Comic (LTR)</button>
              <button class="seg-btn ${state.direction === 'rtl' ? 'active' : ''}" data-dir="rtl">Manga (RTL)</button>
            </div>
          </div>

          <div class="setting-block">
            <div class="setting-label"><span>Background</span></div>
            <div class="segmented">
              <button class="seg-btn ${state.bgTheme === 'dark' ? 'active' : ''}" data-bg="dark">Dark</button>
              <button class="seg-btn ${state.bgTheme === 'warm' ? 'active' : ''}" data-bg="warm">Warm</button>
              <button class="seg-btn ${state.bgTheme === 'paper' ? 'active' : ''}" data-bg="paper">Paper</button>
            </div>
          </div>

          <div class="setting-block">
            <div class="setting-label"><span>Bubble Zoom Scale</span><span id="val-bscale">${state.bubbleScale.toFixed(1)}×</span></div>
            <input type="range" class="scrubber-slider" id="rng-bscale" min="1.4" max="3.2" step="0.1" value="${state.bubbleScale}" />
          </div>

          <div class="setting-block">
            <div class="setting-label"><span>Brightness</span><span id="val-bright">${state.brightness}%</span></div>
            <input type="range" class="scrubber-slider" id="rng-bright" min="60" max="135" step="5" value="${state.brightness}" />
          </div>

          <div class="setting-block">
            <div class="setting-label"><span>Contrast</span><span id="val-contrast">${state.contrast}%</span></div>
            <input type="range" class="scrubber-slider" id="rng-contrast" min="80" max="140" step="5" value="${state.contrast}" />
          </div>

          <div class="setting-block">
            <div class="setting-label"><span>Warm Tint (Sepia)</span><span id="val-sepia">${state.sepia}%</span></div>
            <input type="range" class="scrubber-slider" id="rng-sepia" min="0" max="45" step="5" value="${state.sepia}" />
          </div>

          <div class="toggle-row">
            <span>Show Bubble & Panel Guides</span>
            <button class="switch ${state.showGuides ? 'on' : ''}" id="sw-guides" aria-label="Toggle guides"></button>
          </div>
        </div>
      </aside>
    `;

    document.getElementById('drawer-close').addEventListener('click', () => toggleDrawer(null));
    mount.querySelectorAll('[data-layout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.layoutMode = btn.dataset.layout;
        loadCurrentPage();
        renderDrawer();
      });
    });
    mount.querySelectorAll('[data-dir]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.direction !== btn.dataset.dir) toggleDirection();
        renderDrawer();
      });
    });
    mount.querySelectorAll('[data-bg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.bgTheme = btn.dataset.bg;
        const rv = document.getElementById('reader-view');
        if (rv) rv.className = `reader-view bg-${state.bgTheme} ${state.hudVisible ? '' : 'hud-hidden'}`;
        renderDrawer();
      });
    });
    document.getElementById('rng-bscale').addEventListener('input', (e) => {
      state.bubbleScale = parseFloat(e.target.value);
      document.getElementById('val-bscale').textContent = `${state.bubbleScale.toFixed(1)}×`;
      if (state.bubbleZoomOpen) renderBubbleLoupe();
    });
    document.getElementById('rng-bright').addEventListener('input', (e) => {
      state.brightness = parseInt(e.target.value, 10);
      document.getElementById('val-bright').textContent = `${state.brightness}%`;
      applyImageFilters();
    });
    document.getElementById('rng-contrast').addEventListener('input', (e) => {
      state.contrast = parseInt(e.target.value, 10);
      document.getElementById('val-contrast').textContent = `${state.contrast}%`;
      applyImageFilters();
    });
    document.getElementById('rng-sepia').addEventListener('input', (e) => {
      state.sepia = parseInt(e.target.value, 10);
      document.getElementById('val-sepia').textContent = `${state.sepia}%`;
      applyImageFilters();
    });
    document.getElementById('sw-guides').addEventListener('click', (e) => {
      state.showGuides = !state.showGuides;
      e.currentTarget.classList.toggle('on', state.showGuides);
      document.getElementById('btn-guides')?.classList.toggle('active', state.showGuides);
      document.getElementById('reader-stage')?.classList.toggle('show-guides', state.showGuides);
      renderOverlays();
    });
    return;
  }

  // Thumbnails drawer
  const b = state.activeBook;
  mount.innerHTML = `
    <aside class="side-drawer" aria-label="Page thumbnails">
      <div class="drawer-header">
        <span>Pages (${b.pageCount})</span>
        <button class="btn-icon" id="drawer-close">${ICONS.close}</button>
      </div>
      <div class="drawer-body">
        <div class="thumbs-grid" id="thumbs-grid"></div>
      </div>
    </aside>
  `;
  document.getElementById('drawer-close').addEventListener('click', () => toggleDrawer(null));
  const grid = document.getElementById('thumbs-grid');
  for (let i = 0; i < b.pageCount; i++) {
    const url = await getPageUrl(b, i);
    if (!url || state.drawer !== 'thumbs') return;
    const item = document.createElement('button');
    item.className = `thumb-item ${i === state.pageIndex ? 'active' : ''}`;
    item.innerHTML = `<img src="${url}" alt="Page ${i + 1}" loading="lazy" /><span class="thumb-num">${i + 1}</span>`;
    item.addEventListener('click', () => {
      goToPage(i);
      toggleDrawer(null);
    });
    grid.appendChild(item);
  }
}

// ==================== KEYBOARD SHORTCUTS ====================
window.addEventListener('keydown', (e) => {
  if (state.view !== 'reader') return;
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;

  if (e.key === 'ArrowRight' || e.key === ' ') {
    e.preventDefault();
    state.direction === 'rtl' && !state.bubbleZoomOpen && !state.panelMode ? stepBackward() : stepForward();
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    state.direction === 'rtl' && !state.bubbleZoomOpen && !state.panelMode ? stepForward() : stepBackward();
  } else if (e.key.toLowerCase() === 'b') {
    toggleBubbleZoomMode();
  } else if (e.key.toLowerCase() === 'p') {
    togglePanelMode();
  } else if (e.key.toLowerCase() === 'm') {
    toggleDirection();
  } else if (e.key.toLowerCase() === 'o') {
    state.showGuides = !state.showGuides;
    document.getElementById('btn-guides')?.classList.toggle('active', state.showGuides);
    document.getElementById('reader-stage')?.classList.toggle('show-guides', state.showGuides);
    renderOverlays();
  } else if (e.key.toLowerCase() === 'g') {
    toggleDrawer('thumbs');
  } else if (e.key.toLowerCase() === 'f') {
    toggleFullscreen();
  } else if (e.key === 'Escape') {
    if (state.bubbleZoomOpen) closeBubbleLoupe();
    else if (state.drawer) toggleDrawer(null);
    else if (state.panelMode) togglePanelMode();
    else closeReader();
  }
});

window.addEventListener('resize', () => {
  if (state.view !== 'reader') return;
  if (state.panelMode) applyPanelTransform();
  if (state.bubbleZoomOpen) renderBubbleLoupe();
});

// ==================== INIT ====================
(async function init() {
  await loadLibrary();
  renderLibrary();
})();
