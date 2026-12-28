// Microsoft's image server resizes and compresses on request: w (pixels) and q (JPEG quality).
// Without q a 360 px cover averages 59 KB; with q=60 it's 29 KB and looks the same on a card.
export function srcSet(url: string, widths: number[]) {
  return widths.map((w) => `${sized(url, w)} ${w}w`).join(", ");
}
export const sized = (url: string, w: number) => `${url}?w=${w}&q=60&format=jpg`;

export const POSTER_WIDTHS = [90, 180, 270, 360];
export const HERO_WIDTHS = [600, 900, 1200];

/** Hides an image that failed, so the browser's broken-image icon doesn't cover what's under it. */
export const hideBroken = (e: { currentTarget: HTMLImageElement }) => {
  e.currentTarget.style.visibility = "hidden";
};

/** How many covers fit in the first row: these load ahead of everything below them. */
export const firstRow = () => (window.matchMedia("(max-width: 640px)").matches ? 3 : 6);
