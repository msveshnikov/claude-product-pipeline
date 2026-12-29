// The vertical video, 1080x1920, 30 frames a second. Needs Chrome and ffmpeg.
//   bun promo/render.mjs preview            plays in the browser at http://localhost:4400
//   bun promo/render.mjs stills 0 3.4 9     single pictures in promo/out
//   bun promo/render.mjs sheet              one picture with a frame of every second: look at it before every full render
//   bun promo/render.mjs video              promo/out/story.mp4
// Another story, for example a translation: add --story story.ru.js
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { freemem } from 'node:os';
import { join } from 'node:path';
import { openChrome } from '../tools/chrome.mjs';
import { makeSound } from './sound.mjs';

const args = process.argv.slice(2);
const flag = args.indexOf('--story');
const file = flag >= 0 ? args.splice(flag, 2)[1] : 'story.js';
const [mode = 'sheet', ...times] = args;
const FPS = 30;
const HERE = import.meta.dirname;
const OUT = join(HERE, 'out');
mkdirSync(OUT, { recursive: true });
const story = (await import(join(HERE, file))).default;
const name = file.replace(/\.js$/, '');

const PLACES = { font: '../android/app/src/main/res/font', src: 'src', story: '.' };
const server = Bun.serve({
    port: mode === 'preview' ? 4400 : 0,
    hostname: '127.0.0.1',
    async fetch(request) {
        const path = decodeURIComponent(new URL(request.url).pathname);
        const [, place, rest] = /^\/(\w+)\/([\w.\-/ ]+)$/.exec(path) || [];
        const found = path === '/' ? 'index.html' : path === '/icon.svg' ? '../public/icon.svg' : PLACES[place] && !rest.includes('..') ? `${PLACES[place]}/${rest}` : null;
        const data = found && Bun.file(join(HERE, found));
        return data && (await data.exists()) ? new Response(data) : new Response('not found', { status: 404 });
    }
});
const address = `${server.url}?story=${file}`;
const ffmpeg = (...options) => {
    const { status, stderr } = spawnSync('ffmpeg', ['-y', '-v', 'error', ...options]);
    if (status !== 0) throw new Error(`ffmpeg: ${stderr}`);
};
const open = async () => {
    const chrome = await openChrome(1080, 1920);
    await chrome.go(`${address}&render`);
    for (let i = 0; i < 80 && !(await chrome.run('window.ready || false')); i++) await Bun.sleep(100);
    if (!(await chrome.run('window.ready || false'))) throw new Error('The page did not start: open the preview and look at its console');
    const problems = await chrome.run('window.problems');
    if (problems.length) throw new Error(problems.join('\n'));
    return { chrome, frame: async (t, format) => { await chrome.run(`new Promise((done) => { seek(${t}); requestAnimationFrame(() => done(1)); })`); return chrome.picture(format); } };
};

if (mode === 'preview') {
    console.log(address);
    await new Promise(() => {});
} else if (mode === 'stills' || mode === 'sheet') {
    const { chrome, frame } = await open();
    const moments = mode === 'stills' ? times.map(Number) : Array.from({ length: Math.ceil(story.length) }, (_, i) => i + 0.9).filter((t) => t < story.length);
    const pictures = [];
    for (const t of moments) {
        const path = join(OUT, mode === 'stills' ? `${name}-${t}.png` : `sheet-${String(pictures.length).padStart(3, '0')}.jpg`);
        writeFileSync(path, await frame(t, mode === 'stills' ? 'png' : 'jpeg'));
        pictures.push(path);
    }
    await chrome.close();
    if (mode === 'sheet') {
        ffmpeg('-i', join(OUT, 'sheet-%03d.jpg'), '-vf', `scale=216:-1,tile=10x${Math.ceil(moments.length / 10)}:padding=6`, '-frames:v', '1', join(OUT, `${name}-sheet.jpg`));
        pictures.forEach((path) => rmSync(path));
        console.log('written', join(OUT, `${name}-sheet.jpg`), '(10 seconds in a row)');
    } else console.log(pictures.join('\n'));
} else if (mode === 'video') {
    writeFileSync(join(OUT, `${name}.wav`), makeSound(story));
    const total = Math.round(story.length * FPS);
    const workers = freemem() > 3e9 ? 3 : freemem() > 1.2e9 ? 2 : 1;
    const parts = Array.from({ length: workers }, (_, i) => ({ path: join(OUT, `${name}-part${i}.mp4`), from: Math.round((total * i) / workers), to: Math.round((total * (i + 1)) / workers) }));
    let done = 0;
    await Promise.all(parts.map(async ({ path, from, to }) => {
        const { chrome, frame } = await open();
        const encoder = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', path], { stdio: ['pipe', 'inherit', 'inherit'] });
        const closed = new Promise((ok, fail) => encoder.on('close', (code) => (code ? fail(new Error(`ffmpeg ${code}`)) : ok())));
        for (let i = from; i < to; i++) {
            if (!encoder.stdin.write(await frame(i / FPS, 'jpeg'))) await new Promise((ok) => encoder.stdin.once('drain', ok));
            if (++done % 150 === 0) console.log(`${Math.round((100 * done) / total)}%`);
        }
        encoder.stdin.end();
        await closed;
        await chrome.close();
    }));
    const list = join(OUT, `${name}-parts.txt`);
    writeFileSync(list, parts.map(({ path }) => `file '${path.replaceAll('\\', '/')}'`).join('\n'));
    // -14 LUFS: the loudness the platforms bring everything to anyway.
    ffmpeg('-f', 'concat', '-safe', '0', '-i', list, '-i', join(OUT, `${name}.wav`), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', join(OUT, `${name}.mp4`));
    parts.forEach(({ path }) => rmSync(path));
    rmSync(list);
    console.log('written', join(OUT, `${name}.mp4`), `${(readFileSync(join(OUT, `${name}.mp4`)).length / 1e6).toFixed(1)} MB`);
} else throw new Error(`Unknown mode ${mode}`);
server.stop(true);
process.exit(0);
