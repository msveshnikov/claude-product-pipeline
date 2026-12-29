import compression from 'compression';
import express from 'express';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { isAiConfigured } from './ai.js';
import auth, { signedIn, str } from './auth.js';
import billing, { stripeWebhook } from './billing.js';
import { APP, PRODUCTION, SITE, VERSION } from './config.js';
import { errorHandler, route } from './errors.js';
import items from './items.js';
import { isMailConfigured } from './mail.js';
import { measure, metricsPage } from './metrics.js';
import { Feedback } from './models.js';

const DIST = join(import.meta.dirname, '../dist');
const app = express();
app.set('trust proxy', 1); // nginx on the same machine
app.disable('x-powered-by');

const CSP = [
    "default-src 'self'",
    "script-src 'self' https://accounts.google.com https://www.googletagmanager.com",
    "style-src 'self' 'unsafe-inline' https://accounts.google.com",
    "img-src 'self' data: blob: https://www.googletagmanager.com https://*.google-analytics.com",
    "connect-src 'self' https://accounts.google.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
    'frame-src https://accounts.google.com',
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'"
].join('; ');
app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Content-Security-Policy': CSP });
    next();
});

app.get('/metrics', metricsPage);
app.use(measure);
// The deploy script waits for this: "ready" needs the database, "version" proves that the new image is running.
app.get('/api/health', (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ ready, version: VERSION });
});

if (PRODUCTION) {
    const limit = (max) => rateLimit({ windowMs: 15 * 60000, limit: max, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests', code: 'TOO_MANY' } });
    app.use('/api/auth/', limit(40));
    app.use('/api/', limit(900));
}
stripeWebhook(app);
app.use(express.json({ limit: '12mb' })); // photos come as base64
app.use(compression());

auth(app);
billing(app);
items(app);

/** What the clients need to know before anybody signs in. The Android app reads it too, so keys are set in one place only. */
app.get('/api/config', (req, res) => {
    const { GOOGLE_CLIENT_ID, GA_ID, PLAY_URL } = process.env;
    res.json({ googleClientId: GOOGLE_CLIENT_ID || null, gaId: GA_ID || null, playUrl: PLAY_URL || null, ai: isAiConfigured, mail: isMailConfigured });
});

app.post('/api/feedback', signedIn, route(async (req, res) => {
    await Feedback.create({ userId: req.user._id, message: str(req.body.message, 5000) });
    res.status(201).json({ ok: true });
}));

app.use('/api', (req, res) => res.status(404).json({ error: 'No such address', code: 'NOT_FOUND' }));

const PAGES = ['', 'privacy', 'terms', 'delete-account'];
app.get('/sitemap.xml', (req, res) => {
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${PAGES.map((page) => `<url><loc>${SITE}/${page}</loc></url>`).join('')}</urlset>`);
});
app.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nDisallow: /api/\nSitemap: ${SITE}/sitemap.xml\n`));
// Lets the Android app open links of the site and share saved passwords with it. Comma-separated SHA-256 fingerprints.
app.get('/.well-known/assetlinks.json', (req, res) => {
    const prints = (process.env.ANDROID_FINGERPRINTS || '').split(',').map((print) => print.trim()).filter(Boolean);
    res.json(prints.length ? [{
        relation: ['delegate_permission/common.handle_all_urls', 'delegate_permission/common.get_login_creds'],
        target: { namespace: 'android_app', package_name: APP.androidPackage, sha256_cert_fingerprints: prints }
    }] : []);
});

// Hashed assets never change; pages and the service worker must always be fresh, or a deploy is not seen for days.
app.use(express.static(DIST, {
    index: false,
    setHeaders: (res, path) =>
        res.setHeader('Cache-Control', /[\\/]assets[\\/]/.test(path) ? 'public, max-age=31536000, immutable' : /\.(html|js|webmanifest)$/.test(path) ? 'no-cache' : 'public, max-age=86400')
}));
app.get('*', (req, res) => {
    if (/\.\w+$/.test(req.path) || !existsSync(join(DIST, 'index.html'))) return res.sendStatus(404);
    res.set('Cache-Control', 'no-cache').sendFile(join(DIST, 'index.html'));
});
app.use(errorHandler);

const port = process.env.PORT || 3000;
const server = app.listen(port, () => console.log(`${APP.name} ${VERSION} is listening on ${port}`));

const connect = () => mongoose.connect(process.env.MONGODB_URI || `mongodb://127.0.0.1:27017/${APP.slug}`, { serverSelectionTimeoutMS: 5000 }).catch((error) => {
    console.error('MongoDB error:', error.message);
    setTimeout(connect, 3000);
});
connect();

// docker stop: finish the requests that are running.
process.on('SIGTERM', () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 8000).unref();
});
process.on('unhandledRejection', (error) => console.error('Unhandled error:', error));
