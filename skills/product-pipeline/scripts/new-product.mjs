// Makes a new product from the template:
//   bun new-product.mjs <empty folder> --name "Tidy" --domain tidy.example.com --package com.example.tidy --repo owner/tidy
//                       [--slug tidy] [--port 8100] [--owner "Name or company"] [--contact hello@tidy.example.com]
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const [folder, ...rest] = process.argv.slice(2);
const options = {};
for (let i = 0; i < rest.length; i += 2) options[rest[i].replace(/^--/, '')] = rest[i + 1];
const stop = (text) => {
    console.error(text);
    process.exit(1);
};
const { name, domain, package: id, repo } = options;
if (!folder || !name || !domain || !id || !repo) stop(readFileSync(import.meta.filename, 'utf8').split('\n').slice(0, 3).join('\n'));
const slug = options.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

if (!/^[a-z][a-z0-9-]{1,30}$/.test(slug)) stop(`Give a --slug of latin letters, digits and dashes (now "${slug}")`);
if (/["'`\\$<>{}&]/.test(name) || name.length > 30) stop('The name: at most 30 characters (the limit of Google Play), no quotes or brackets');
if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(domain)) stop('The domain without https:// and in lower case');
if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(id)) stop('The package looks like com.example.app');
if (id.split('.').some((part) => ['new', 'in', 'is', 'as', 'do', 'if', 'for', 'int', 'long', 'class', 'package', 'public', 'private', 'default', 'native', 'case', 'try', 'fun', 'val', 'var', 'object', 'when', 'this', 'true', 'false', 'null'].includes(part))) stop('A part of the package is a reserved word of Java or Kotlin');
if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) stop('The repository looks like owner/name');
const target = resolve(folder);
if (existsSync(target) && readdirSync(target).some((file) => file !== '.git')) stop(`${target} is not empty`);

const values = {
    APP_NAME: name,
    SLUG: slug,
    DOMAIN: domain,
    PACKAGE_PATH: id.replaceAll('.', '/'),
    PACKAGE: id,
    REPO: repo.toLowerCase(), // image names are lower case
    PORT: String(Number(options.port) || 8100),
    OWNER: options.owner || name,
    CONTACT: options.contact || `hello@${domain}`,
    DATE: new Date().toISOString().slice(0, 10)
};
const fill = (text) => text.replace(/__([A-Z]+(?:_[A-Z]+)*)__/g, (hole, key) => values[key] ?? hole);
const BINARY = /\.(png|ttf|jar|mp3|webp|ico)$/;
const walk = (from) => {
    for (const entry of readdirSync(from)) {
        const path = join(from, entry);
        if (['node_modules', 'dist', 'build', '.gradle', '.kotlin'].includes(entry)) continue;
        if (statSync(path).isDirectory()) {
            walk(path);
            continue;
        }
        const to = join(target, fill(path.slice(template.length + 1).replaceAll('\\', '/')));
        mkdirSync(dirname(to), { recursive: true });
        const data = readFileSync(path);
        writeFileSync(to, BINARY.test(entry) ? data : fill(data.toString('utf8').replaceAll('\r\n', '\n')), { mode: /\.sh$|gradlew$/.test(entry) ? 0o755 : 0o644 });
    }
};
const template = join(import.meta.dirname, '../assets/template');
walk(template);

const run = (...command) => {
    const { status } = spawnSync(command[0], command.slice(1), { cwd: target, stdio: 'inherit' });
    if (status) stop(`Failed: ${command.join(' ')}`);
};
run('bun', 'shared/build.mjs');
run('bun', 'ops/monitoring/dashboard.mjs');
run('bun', 'ops/monitoring/alerts.mjs');
if (!options.quick) run('bun', 'install');
if (spawnSync('bun', ['tools/icons.mjs'], { cwd: target, stdio: 'inherit' }).status) console.log('NOTE: the icons were not made (is Chrome installed?). Run "bun tools/icons.mjs" before building the app.');
if (!existsSync(join(target, '.git'))) run('git', 'init', '-q', '-b', 'main');
run('git', 'add', '--chmod=+x', ...['ops/setup.sh', 'ops/bootstrap.sh', 'ops/init-app.sh', 'ops/monitoring/setup.sh', 'ops/android-key.sh', 'android/gradlew', 'android/make-key.sh', ...readdirSync(join(target, 'ops/server')).filter((file) => file.endsWith('.sh')).map((file) => `ops/server/${file}`)].filter((file) => existsSync(join(target, file))));
console.log(`\n${name} is in ${target}. Start: bun run server, bun run dev`);
