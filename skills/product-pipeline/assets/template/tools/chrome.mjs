// A headless Chrome over its debugging port, without any packages: pictures of pages for icons, the store and promo videos.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PLACES = [
    process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/opt/pw-browsers/chromium'
];

export const openChrome = async (width, height) => {
    const program = PLACES.find((path) => path && existsSync(path));
    if (!program) throw new Error('Chrome was not found: install it or set CHROME=/path/to/chrome');
    const profile = mkdtempSync(join(tmpdir(), 'chrome-'));
    const flags = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${width},${height}`, '--no-first-run', ...(process.env.CI ? ['--no-sandbox'] : []), 'about:blank'];
    const browser = spawn(program, flags, { stdio: ['ignore', 'ignore', 'pipe'] });
    process.on('exit', () => browser.kill()); // Also after an error: no forgotten browsers
    const address = await new Promise((done, fail) => {
        let text = '';
        browser.stderr.on('data', (data) => {
            text += data;
            const found = /ws:\/\/[^/]+/.exec(text);
            if (found) done(found[0].replace('ws', 'http'));
        });
        browser.on('exit', () => fail(new Error(`Chrome closed: ${text.slice(-300)}`)));
        setTimeout(() => fail(new Error('Chrome did not start')), 20000).unref();
    });
    const page = (await (await fetch(`${address}/json`)).json()).find(({ type }) => type === 'page');
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((done) => (socket.onopen = done));
    let last = 0;
    const waiting = new Map();
    const events = new Map();
    socket.onmessage = ({ data }) => {
        const message = JSON.parse(data);
        if (message.id) {
            const { done, fail } = waiting.get(message.id);
            waiting.delete(message.id);
            if (message.error) fail(new Error(message.error.message));
            else done(message.result);
        } else events.get(message.method)?.(message.params);
    };
    const send = (method, params = {}) => new Promise((done, fail) => {
        waiting.set(++last, { done, fail });
        socket.send(JSON.stringify({ id: last, method, params }));
    });
    await send('Page.enable');
    const size = (w, h, scale = 1) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
    await size(width, height);
    const run = async (expression) => {
        const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
        return result.value;
    };
    return {
        size,
        run,
        scheme: (value) => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] }),
        async go(url) {
            const loaded = new Promise((done) => events.set('Page.loadEventFired', done));
            await send('Page.navigate', { url });
            await loaded;
            await run('document.fonts.ready.then(() => Promise.all([...document.images].map((image) => image.decode().catch(() => {})))).then(() => 1)');
        },
        async picture(format = 'png', transparent = false) {
            if (transparent) await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
            const { data } = await send('Page.captureScreenshot', { format, ...(format === 'jpeg' && { quality: 95 }) });
            return Buffer.from(data, 'base64');
        },
        async save(path, transparent) {
            writeFileSync(path, await this.picture('png', transparent));
            console.log('written', path);
        },
        async close() {
            const gone = new Promise((done) => browser.once('exit', done));
            await send('Browser.close').catch(() => {});
            await gone;
            for (let i = 0; i < 10; i++) {
                try {
                    return rmSync(profile, { recursive: true, force: true });
                } catch {
                    await new Promise((done) => setTimeout(done, 300)); // Windows lets go of the files a moment later
                }
            }
        }
    };
};

/** Shows a piece of HTML. "base" is the address that relative pictures are taken from. */
export const html = (body, style = '') => `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box;margin:0}${style}</style>${body}`)}`;
