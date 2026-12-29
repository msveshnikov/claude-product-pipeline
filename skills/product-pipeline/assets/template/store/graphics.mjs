// All pictures for Google Play, the site and the promo video, out of the screens drawn by "cd android && ./gradlew :preview:shots":
//   bun store/graphics.mjs
// store/out: phone-<language>-<screen>.png (1080x1920), feature.png (1024x500), icon-512.png comes from tools/icons.mjs
// public: shot.png for the first page, og.png for links in messengers. promo/src: the screens for the video.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openChrome } from '../tools/chrome.mjs';
import tokens from '../shared/tokens.json';
import listing from './listing.json';

const ROOT = join(import.meta.dirname, '..');
const SHOTS = join(ROOT, 'android/shots');
const OUT = join(ROOT, 'store/out');
const SRC = join(ROOT, 'promo/src');
if (!existsSync(join(SHOTS, 'home.png'))) throw new Error('No screens in android/shots: run ./gradlew :preview:shots there first');
[OUT, SRC].forEach((path) => mkdirSync(path, { recursive: true }));

const { heroTop, heroMid, heroBottom } = tokens.light;
const escape = (text) => text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
let page = '';
// A tiny server: pages with local pictures, and the built site with an empty backend.
const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    async fetch(request) {
        const path = decodeURIComponent(new URL(request.url).pathname);
        if (path === '/page') return new Response(page, { headers: { 'Content-Type': 'text/html;charset=utf-8' } });
        if (path.startsWith('/api/')) return Response.json({});
        const [, kind, name] = /^\/(shots|font)\/([\w.-]+)$/.exec(path) || [];
        const file = kind === 'shots' ? join(SHOTS, name) : kind === 'font' ? join(ROOT, 'android/app/src/main/res/font', name) : join(ROOT, 'dist', path === '/' ? 'index.html' : path.replaceAll('..', ''));
        return (await Bun.file(file).exists()) ? new Response(Bun.file(file)) : new Response('', { status: 404 });
    }
});
const STYLE = `
@font-face { font-family: Display; src: url(/font/unbounded.ttf); font-weight: 200 900 }
@font-face { font-family: Body; src: url(/font/onest.ttf); font-weight: 100 900 }
* { box-sizing: border-box; margin: 0 }
body { width: 100vw; height: 100vh; overflow: hidden; position: relative; color: #fff; font-family: Body;
  background: radial-gradient(circle at 85% 95%, ${heroBottom}, transparent 60%), linear-gradient(150deg, ${heroTop}, ${heroMid}) }
h1 { font-family: Display; font-weight: 800; letter-spacing: -.02em; line-height: 1.14; text-wrap: balance }
.phone { position: absolute; background: #0d0820; border-style: solid; border-color: #0d0820; overflow: hidden; box-shadow: 0 40px 90px #0008 }
.phone img { display: block; width: 100% }`;
const chrome = await openChrome(1080, 1920);
const draw = async (width, height, body, path) => {
    page = `<!doctype html><style>${STYLE}</style>${body}`;
    await chrome.size(width, height);
    await chrome.go(`${server.url}page`);
    await chrome.save(path);
};
const icon = readFileSync(join(ROOT, 'public/icon.svg'), 'utf8');

for (const [locale, texts] of Object.entries(listing)) {
    const language = locale.slice(0, 2);
    for (const [screen, caption] of Object.entries(texts.captions)) {
        const own = `${screen}-${language}.png`;
        const shot = existsSync(join(SHOTS, own)) ? own : `${screen}.png`;
        if (!existsSync(join(SHOTS, shot))) continue;
        await draw(1080, 1920, `<h1 style="position:absolute;left:70px;right:70px;top:110px;font-size:76px;text-align:center">${escape(caption)}</h1>
            <div class="phone" style="left:150px;top:400px;width:780px;border-width:18px;border-radius:84px"><img src="/shots/${shot}"></div>`, join(OUT, `phone-${language}-${screen}.png`));
    }
}
const wide = (width, height, size) => `<div style="position:absolute;left:7%;top:0;bottom:0;width:50%;display:grid;align-content:center;gap:${size / 2}px">
    <div style="width:${size * 1.9}px">${icon.replace('<svg', '<svg width="100%"')}</div><h1 style="font-size:${size}px">${escape(listing['en-US'].title)}</h1>
    <p style="font-size:${size / 2}px;line-height:1.35">${escape(listing['en-US'].captions.home)}</p></div>
    <div class="phone" style="right:8%;top:${height * 0.1}px;width:${width * 0.27}px;border-width:9px;border-radius:38px;transform:rotate(4deg)"><img src="/shots/home.png"></div>`;
await draw(1024, 500, wide(1024, 500, 54), join(OUT, 'feature.png'));
await draw(1200, 630, wide(1200, 630, 64), join(ROOT, 'public/og.png'));

copyFileSync(join(SHOTS, 'home.png'), join(ROOT, 'public/shot.png'));
copyFileSync(join(SHOTS, 'home.png'), join(SRC, 'app-home.png'));
copyFileSync(join(SHOTS, 'dark.png'), join(SRC, 'app-dark.png'));
if (existsSync(join(ROOT, 'dist/index.html'))) {
    await chrome.size(1280, 860);
    await chrome.go(server.url.href);
    await Bun.sleep(800);
    await chrome.go(server.url.href); // Now the picture of the phone is there too
    await Bun.sleep(500);
    await chrome.save(join(SRC, 'web-home.png'));
} else console.log('NOTE: no dist, so no picture of the site: bun run build, then again');
await chrome.close();
server.stop(true);
