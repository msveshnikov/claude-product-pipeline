// One source of texts and colours for the site and the Android app: bun shared/build.mjs
// strings.json -> android ui/Strings.kt (the site reads the JSON itself); tokens.json -> src/tokens.css and android ui/Tokens.kt
// "bun shared/build.mjs check" changes nothing and fails when something is out of date, missing or hard to read.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const HERE = import.meta.dirname;
const UI = join(HERE, '../android/app/src/main/java/__PACKAGE_PATH__/ui');
const { languages, strings, errors } = JSON.parse(readFileSync(join(HERE, 'strings.json'), 'utf8'));
const tokens = JSON.parse(readFileSync(join(HERE, 'tokens.json'), 'utf8'));
const check = process.argv[2] === 'check';
const problems = [];

const codes = Object.keys(languages);
for (const [key, texts] of Object.entries(strings)) {
    const holes = (text) => (text.match(/\{\w+\}/g) || []).sort().join();
    codes.forEach((code, i) => {
        if (!texts[i]) problems.push(`strings.json: "${key}" has no text in ${code}`);
        else if (holes(texts[i]) !== holes(texts[0])) problems.push(`strings.json: "${key}" in ${code} has other {placeholders} than in ${codes[0]}`);
    });
}
for (const [code, key] of Object.entries(errors)) if (!strings[key]) problems.push(`strings.json: error ${code} points to a missing text "${key}"`);

// WCAG contrast of the pairs that carry text
const light = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
for (const [mode, t] of Object.entries(tokens)) {
    for (const [front, back] of [['text', 'background'], ['text', 'card'], ['text', 'sunken'], ['muted', 'background'], ['muted', 'card'], ['onPrimary', 'primary'], ['onPrimarySoft', 'primarySoft'], ['danger', 'card'], ['primary', 'card']]) {
        const ratio = contrast(t[front], t[back]);
        if (ratio < 4.5) problems.push(`tokens.json: ${mode} "${front}" on "${back}" has contrast ${ratio.toFixed(1)}, needs 4.5`);
    }
}

const write = (path, text) => {
    let old = '';
    try {
        old = readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
    } catch {}
    if (old === text) return;
    if (check) return problems.push(`${path} is out of date: run bun shared/build.mjs`);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
    console.log('written', path);
};

const css = (t) => Object.entries(t).map(([name, value]) => `    --${name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}: ${value};`).join('\n');
write(join(HERE, '../src/tokens.css'), `/* Generated from shared/tokens.json by shared/build.mjs */
:root {
    color-scheme: light dark;
${css(tokens.light)}
}
@media (prefers-color-scheme: dark) {
    :root {
${css(tokens.dark).replace(/^/gm, '    ')}
    }
}
`);

const kotlin = (text) => JSON.stringify(text).replaceAll('$', '\\$');
write(join(UI, 'Strings.kt'), `// Generated from shared/strings.json by shared/build.mjs
package __PACKAGE__.ui

import androidx.compose.runtime.staticCompositionLocalOf

val LANGUAGES = linkedMapOf(${codes.map((code) => `${kotlin(code)} to ${kotlin(languages[code])}`).join(', ')})

class Strings(val language: String) {
    private val index = LANGUAGES.keys.indexOf(language).coerceAtLeast(0)
    private fun s(vararg texts: String) = texts[index]

${Object.entries(strings).map(([key, texts]) => `    val ${key} = s(${texts.map(kotlin).join(', ')})`).join('\n')}

    /** The text for an error code of the server. */
    fun error(code: String?) = when (code) {
${Object.entries(errors).map(([code, key]) => `        ${kotlin(code)} -> ${key}`).join('\n')}
        else -> errFailed
    }
}

/** "Left: {n}".fill("n" to 3) */
fun String.fill(vararg values: Pair<String, Any>) = values.fold(this) { text, (name, value) -> text.replace("{$name}", value.toString()) }

val LocalStrings = staticCompositionLocalOf { Strings("en") }
`);

const colors = (t) => Object.entries(t).map(([name, value]) => `${name} = Color(0xFF${value.slice(1).toUpperCase()})`).join(', ');
write(join(UI, 'Tokens.kt'), `// Generated from shared/tokens.json by shared/build.mjs
package __PACKAGE__.ui

import androidx.compose.ui.graphics.Color

class Tokens(
${Object.keys(tokens.light).map((name) => `    val ${name}: Color,`).join('\n')}
)

val LightTokens = Tokens(${colors(tokens.light)})
val DarkTokens = Tokens(${colors(tokens.dark)})
`);

if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
}
console.log('shared: ok');
