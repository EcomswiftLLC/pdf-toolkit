// Design Studio tool: Free Poster Maker (slug free-poster-maker). Shares its recipe with the flyer tool (printConfig in flyer.js):
// print guide tab, wall and desk mockups, and the paid export (print-ready PDF, PNG, JPG, SVG). Very large pages keep their PNG
// size within the browser's safe pixel cap, and the download dialog says so; the PDF and SVG stay vector at any size.
import { POSTER_TEMPLATES, POSTER_CATS } from './templates-poster.js';
import { POSTER_PAGES } from './pages-print.js';
import { printConfig } from './flyer.js';

export function posterConfig() {
  return printConfig({ kind: 'poster', title: 'Poster Maker', pages: POSTER_PAGES, defaultPage: '18x24', cats: POSTER_CATS, items: POSTER_TEMPLATES, defaultSize: 'd150', featured: 'riverlight-jazz' });
}
export const posterTool = { slug: 'free-poster-maker', config: posterConfig };
export default posterTool;
