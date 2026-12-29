import mongoose from 'mongoose';
import { Counter, Gauge, Histogram, collectDefaultMetrics, register } from 'prom-client';
import { Item, User } from './models.js';

// What the Grafana dashboard shows. Label values must come from a short fixed list, never from the outside.
collectDefaultMetrics();
const http = new Histogram({
    name: 'http_request_duration_seconds',
    help: 'Requests by route',
    labelNames: ['method', 'path', 'status_code'],
    buckets: [0.05, 0.1, 0.3, 1, 2, 5, 10, 20, 40, 80] // AI answers take seconds
});
export const aiCalls = new Counter({ name: 'app_ai_calls_total', help: 'Calls to the AI provider', labelNames: ['result'] });
for (const result of ['ok', 'failed']) aiCalls.inc({ result }, 0);

export const measure = (req, res, next) => {
    const end = http.startTimer();
    res.on('finish', () => {
        // The pattern of the route (/api/items/:id): ids and the addresses that bots try do not become new series.
        const path = req.path.startsWith('/api') ? (req.route?.path?.startsWith?.('/api') ? req.route.path : 'other') : 'site';
        end({ method: req.method, path, status_code: res.statusCode });
    });
    next();
};

/** For Prometheus inside the server only: whatever came through nginx is refused. */
export const metricsPage = async (req, res) => {
    if (req.headers['x-forwarded-for']) return res.sendStatus(404);
    res.type(register.contentType).send(await register.metrics());
};

const gauge = (name, help, labelNames, read) =>
    new Gauge({
        name,
        help,
        labelNames,
        async collect() {
            if (mongoose.connection.readyState !== 1) return; // Without a database the last value stays
            try {
                for (const [labels, value] of await read()) this.set(labels, value);
            } catch (error) {
                console.error('Metrics error:', error.message);
            }
        }
    });

const daysAgo = (days) => new Date(Date.now() - days * 86400000);
const paid = () => ({
    $or: [{ 'stripe.status': { $in: ['active', 'trialing', 'past_due'] } }, { 'play.until': { $gt: new Date() } }]
});
const perPeriod = (count) => () => Promise.all([1, 7, 30].map(async (days) => [{ days }, await count(daysAgo(days))]));

gauge('app_users', 'Accounts by plan', ['plan'], async () => {
    const [all, premium, trial] = await Promise.all([
        User.estimatedDocumentCount(),
        User.countDocuments(paid()),
        User.countDocuments({ trialEndsAt: { $gt: new Date() }, $nor: [paid()] })
    ]);
    return [[{ plan: 'premium' }, premium], [{ plan: 'trial' }, trial], [{ plan: 'free' }, Math.max(0, all - premium - trial)]];
});
gauge('app_new_users', 'Accounts created in the last days', ['days'], perPeriod((since) => User.countDocuments({ createdAt: { $gte: since } })));
gauge('app_active_users', 'People seen in the last days', ['days'], perPeriod((since) => User.countDocuments({ lastSeenAt: { $gte: since } })));
gauge('app_items', 'Entries in the database', [], async () => [[{}, await Item.estimatedDocumentCount()]]);
