/**
 * Built-in demo comics bundled in /public/samples so users can
 * immediately test Google Play Books-style Bubble Zoom and
 * Panel-to-Panel reading right after opening the app.
 */

export const DEMO_BOOKS = [
  {
    id: 'demo-solar-drift',
    title: 'Solar Drift #1',
    fileName: 'Solar_Drift_01.cbz',
    format: 'DEMO',
    pageCount: 2,
    currentPage: 1, // Open right on the interior comic page to showcase bubbles & panels? No, shelf shows cover, click opens page 0
    direction: 'ltr',
    sizeBytes: 2150000,
    coverDataUrl: './samples/solar_drift_cover.jpg',
    pageUrls: [
      './samples/solar_drift_cover.jpg',
      './samples/solar_drift_p1.jpg',
    ],
    bookmarks: [],
    addedAt: 1735400002000,
    lastReadAt: 1735400002000,
    isDemo: true,
    tag: 'Comic · LTR',
  },
  {
    id: 'demo-kurogane',
    title: 'Kurogane Vol. 1',
    fileName: 'Kurogane_Vol_01.cbz',
    format: 'DEMO',
    pageCount: 2,
    currentPage: 0,
    direction: 'rtl',
    sizeBytes: 2100000,
    coverDataUrl: './samples/kurogane_cover.jpg',
    pageUrls: [
      './samples/kurogane_cover.jpg',
      './samples/kurogane_p1.jpg',
    ],
    bookmarks: [],
    addedAt: 1735400001000,
    lastReadAt: 1735400001000,
    isDemo: true,
    tag: 'Manga · RTL',
  },
];
