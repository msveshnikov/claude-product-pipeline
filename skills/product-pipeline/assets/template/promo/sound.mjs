// The sound of the video: voice phrases on the timeline, music that steps back under the voice, small effects on cuts and pops.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const RATE = 48000;
const SRC = join(import.meta.dirname, 'src');

const load = (file) => {
    const { stdout, status, stderr } = spawnSync('ffmpeg', ['-v', 'error', '-i', join(SRC, file), '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
    if (status !== 0) throw new Error(`${file}: ${stderr}`);
    return new Float32Array(stdout.buffer, stdout.byteOffset, stdout.length >> 2);
};
const seconds = (length, sample) => Float32Array.from({ length: Math.round(length * RATE) }, (_, i) => sample(i / RATE));
const wave = (f, x) => Math.sin(2 * Math.PI * f * x);
let seed = 1;
const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1; // The same noise in every run

const EFFECTS = {
    pop: () => seconds(0.13, (x) => wave(520 + 600 * x, x) * Math.exp(-x * 32) * 0.3),
    bell: () => seconds(0.9, (x) => (wave(1319, x) * Math.exp(-x * 6) * 0.6 + wave(1976, x) * Math.exp(-x * 8) * 0.4) * 0.16),
    click: () => seconds(0.04, (x) => noise() * Math.exp(-x * 170) * 0.12),
    whoosh: () => {
        let low = 0;
        return seconds(0.45, (x) => { const k = Math.sin((Math.PI * x) / 0.45) ** 2; low += (0.02 + 0.22 * k) * (noise() - low); return low * k * 0.5; });
    }
};

/** A simple track of our own, free of any rights: drums, bass and chords that follow the beat of the story. */
const beat = (length, bpm) => {
    const track = new Float32Array(Math.ceil(length * RATE));
    const add = (at, sound) => { const from = Math.round(at * RATE); for (let i = 0; i < sound.length && from + i < track.length; i++) track[from + i] += sound[i]; };
    const step = 60 / bpm;
    const kick = seconds(0.25, (x) => wave(48 + 70 * Math.exp(-x * 40), x) * Math.exp(-x * 14) * 0.7);
    const clap = seconds(0.16, (x) => noise() * Math.exp(-x * 30) * 0.18);
    const hat = seconds(0.05, (x) => noise() * Math.exp(-x * 90) * 0.08);
    const ROOTS = [57, 53, 60, 55]; // Am F C G
    const hz = (note) => 440 * 2 ** ((note - 69) / 12);
    for (let n = 0; n * step < length; n++) {
        const at = n * step;
        const root = ROOTS[Math.floor(n / 4) % 4];
        const third = root === 57 ? 3 : 4;
        if (n >= 4) add(at, kick);
        if (n >= 4 && n % 2) add(at, clap);
        add(at + step / 2, hat);
        if (n >= 4) add(at + step / 2, seconds(step * 0.45, (x) => wave(hz(root - 24), x) * Math.exp(-x * 5) * 0.35));
        for (const [i, shift] of [0, third, 7, 12].entries()) add(at + (i * step) / 4, seconds(step * 1.5, (x) => (wave(hz(root + shift), x) + 0.3 * wave(2 * hz(root + shift), x)) * Math.exp(-x * 7) * 0.13));
    }
    return track;
};

/** Returns the mix as a WAV file in a Buffer. */
export const makeSound = (story) => {
    const total = Math.ceil(story.length * RATE);
    const voice = new Float32Array(total);
    const effects = new Float32Array(total);
    const put = (track, at, sound) => { const from = Math.round(at * RATE); for (let i = 0; i < sound.length; i++) if (from + i >= 0 && from + i < total) track[from + i] += sound[i]; };

    let end = 0;
    for (const { at, file } of story.voice || []) {
        const phrase = load(file);
        const stop = at + phrase.length / RATE;
        console.log(`voice ${file}: ${at.toFixed(2)} - ${stop.toFixed(2)}`);
        if (at < end) throw new Error(`${file} starts before the previous phrase ends (${end.toFixed(2)})`);
        if (stop > story.length) throw new Error(`${file} ends after the video`);
        end = stop;
        put(voice, at, phrase);
    }
    story.scenes.forEach((scene, i) => {
        if (i) put(effects, scene.from - 0.12, EFFECTS.whoosh());
        if (scene.kind === 'list') scene.items.forEach((_, n) => put(effects, scene.from + 0.5 + n * 0.5, EFFECTS.pop()));
        if (scene.kind === 'phone' && scene.tap) put(effects, scene.from + 1.4, EFFECTS.pop());
        if (scene.kind === 'end') put(effects, scene.from + 0.8, EFFECTS.bell());
        if (scene.kind === 'type') {
            const typing = Math.min(3, ((story.scenes[i + 1]?.from ?? story.length) - scene.from) * 0.45);
            for (let x = 0; x < typing; x += 0.09) put(effects, scene.from + 0.6 + x, EFFECTS.click());
            put(effects, scene.from + 1 + typing, EFFECTS.bell());
        }
    });
    const music = story.music ? load(story.music) : beat(story.length, story.bpm);
    if (music.length < total - RATE) console.log('NOTE: the music is shorter than the video');

    const pcm = Buffer.alloc(44 + total * 2);
    let loud = 0;
    let level = 0.6;
    const mix = new Float32Array(total);
    let peak = 1;
    for (let i = 0; i < total; i++) {
        loud = Math.max(Math.abs(voice[i]), loud * 0.99985);
        level += ((loud > 0.012 ? 0.22 : 0.6) - level) * 0.00025; // Quick enough to clear the first word
        const fade = Math.min(1, (total - i) / (0.7 * RATE));
        mix[i] = (music[i] || 0) * level * fade + voice[i] * 1.1 + effects[i];
        peak = Math.max(peak, Math.abs(mix[i]));
    }
    pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + total * 2, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22);
    pcm.writeUInt32LE(RATE, 24); pcm.writeUInt32LE(RATE * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(total * 2, 40);
    for (let i = 0; i < total; i++) pcm.writeInt16LE(Math.round((mix[i] / peak) * 0.97 * 32767), 44 + i * 2);
    return pcm;
};
