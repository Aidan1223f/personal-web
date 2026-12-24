import { ALBUMS, BOOKS, PHOTOS } from './content';

const loaded = (img: HTMLImageElement) =>
  img.complete || new Promise((resolve) => {
    img.addEventListener('load', resolve, { once: true });
    img.addEventListener('error', resolve, { once: true });
  });
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let quiet: Promise<unknown> | undefined;

/** Resolves once the first screen's pictures are in. Call it after the page has mounted. */
export function settled() {
  // One slow picture shouldn't hold everything else up for good.
  quiet ??= Promise.race([Promise.all([...document.images].map(loaded)), wait(4000)]).then(() => wait(100));
  return quiet;
}

// Held on to, so the browser doesn't drop them before they're shown.
const kept: HTMLImageElement[] = [];
let warming = false;

/** Fetches the art for the other screens ahead of time, so nothing animates in empty. */
export async function warmImages() {
  if (warming) return;
  warming = true;
  await settled();
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (connection?.saveData) return;
  // The headline type on the album covers.
  document.fonts.load('700 1em Advercase').catch(() => {});
  const sources = [...ALBUMS.map((a) => a.art), ...BOOKS.map((b) => b.src), '/new/me.webp', ...PHOTOS.map((p) => p.src)];
  for (const src of sources) {
    const img = new Image();
    img.fetchPriority = 'low';
    img.src = src;
    kept.push(img);
  }
}
