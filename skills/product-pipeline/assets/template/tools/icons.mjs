// public/icon.svg -> every size the browsers, Android and Google Play want: bun tools/icons.mjs
// In the SVG the picture has id="front" and the background id="back" (a rounded square of the full size).
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { html, openChrome } from './chrome.mjs';

const ROOT = join(import.meta.dirname, '..');
const RES = join(ROOT, 'android/app/src/main/res/drawable-nodpi');
const svg = readFileSync(join(ROOT, 'public/icon.svg'), 'utf8');
mkdirSync(RES, { recursive: true });
mkdirSync(join(ROOT, 'store/out'), { recursive: true });

const chrome = await openChrome(512, 512);
const draw = async (path, size, style, transparent) => {
    await chrome.size(size, size);
    await chrome.go(html(svg, `svg{display:block;width:100vw;height:100vh}${style}`));
    await chrome.save(path, transparent);
};
const SQUARE = '#back{rx:0}';
// Android and Chrome cut a circle or a drop out of the icon: only the inner two thirds are safe.
const SAFE = '#front{transform:scale(.7);transform-origin:50% 50%}';
await draw(join(ROOT, 'public/icon-192.png'), 192, '', true);
await draw(join(ROOT, 'public/icon-512.png'), 512, '', true);
await draw(join(ROOT, 'public/icon-maskable.png'), 512, SQUARE + SAFE);
await draw(join(ROOT, 'store/out/icon-512.png'), 512, SQUARE);
await draw(join(RES, 'icon_back.png'), 432, `${SQUARE}#front{display:none}`);
await draw(join(RES, 'icon_front.png'), 432, `#back{display:none}${SAFE}`, true);
await draw(join(RES, 'logo.png'), 384, '', true);
await chrome.close();
