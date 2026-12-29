// Writes dashboards/__SLUG__.json: bun ops/monitoring/dashboard.mjs. Add a panel here for every number the owner cares about.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PROM = { type: 'prometheus', uid: 'prometheus' };
const LOKI = { type: 'loki', uid: 'loki' };
const APP = 'app="__SLUG__"';
const HTTP = 'http_request_duration_seconds';
const panels = [];

const panel = (type, title, [x, y, w, h], targets, { source = PROM, unit = 'short', description = '', options = {}, ...defaults } = {}) =>
    panels.push({
        id: panels.length + 1, type, title, description, datasource: source, gridPos: { x, y, w, h }, options,
        targets: targets.map(([expr, legendFormat = ''], i) => ({ refId: 'ABCDEFGH'[i], datasource: source, expr, legendFormat, ...(type === 'stat' && { instant: true, range: false }) })),
        fieldConfig: { defaults: { unit, ...defaults }, overrides: [] }
    });
const steps = (...list) => ({ thresholds: { mode: 'absolute', steps: list.map(([color, value = null]) => ({ color, value })) } });
const stat = (title, x, expr, more = {}) =>
    panel('stat', title, [x, 0, 4, 4], [[expr]], { ...steps(['blue']), options: { colorMode: 'value', graphMode: 'none', reduceOptions: { calcs: ['lastNotNull'] } }, ...more });
const lines = (title, place, targets, { stack, ...more } = {}) =>
    panel('timeseries', title, place, targets, {
        min: 0,
        options: { legend: { displayMode: 'list', placement: 'bottom' }, tooltip: { mode: 'multi', sort: 'desc' } },
        custom: { lineWidth: 2, fillOpacity: stack ? 40 : 10, spanNulls: true, stacking: { mode: stack ? 'normal' : 'none' } },
        ...more
    });

stat('Running', 0, `up{${APP}}`, { ...steps(['red'], ['green', 1]), mappings: [{ type: 'value', options: { 0: { text: 'No' }, 1: { text: 'Yes' } } }] });
stat('Accounts', 4, `sum(app_users{${APP}})`);
stat('New in 7 days', 8, `app_new_users{${APP}, days="7"}`);
stat('Active in 7 days', 12, `app_active_users{${APP}, days="7"}`);
stat('Premium', 16, `app_users{${APP}, plan="premium"}`);
stat('Failed requests, 24 h', 20, `sum(increase(${HTTP}_count{${APP}, status_code=~"5.."}[24h])) or vector(0)`, steps(['green'], ['orange', 1], ['red', 10]));

lines('Accounts by plan', [0, 4, 12, 8], [[`app_users{${APP}}`, '{{plan}}']], { stack: true });
lines('Active people', [12, 4, 12, 8], [[`app_active_users{${APP}}`, '{{days}} days']]);
lines('Requests a minute', [0, 12, 12, 8], [[`sum by (status_code) (rate(${HTTP}_count{${APP}, path=~"/api/.*"}[5m])) * 60`, '{{status_code}}']]);
lines('Slowest addresses, p95', [12, 12, 12, 8], [[`topk(5, histogram_quantile(0.95, sum by (le, path) (rate(${HTTP}_bucket{${APP}, path=~"/api/.*"}[30m]))))`, '{{path}}']], { unit: 's' });
lines('AI calls an hour', [0, 20, 12, 8], [[`sum by (result) (increase(app_ai_calls_total{${APP}}[1h]))`, '{{result}}']]);
lines('Entries', [12, 20, 12, 8], [[`app_items{${APP}}`, 'entries']]);
lines('Server: used, %', [0, 28, 12, 8], [
    ['100 - 100 * avg(rate(node_cpu_seconds_total{mode="idle"}[5m]))', 'processor'],
    ['100 - 100 * node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes', 'memory'],
    ['100 - 100 * node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"}', 'disk']
], { unit: 'percent', max: 100 });
lines('Hours since the last backup', [12, 28, 12, 8], [[`(time() - app_backup_timestamp_seconds{${APP}}) / 3600`, 'hours']]);
const logs = { source: LOKI, options: { showTime: true, wrapLogMessage: true, sortOrder: 'Descending', enableLogDetails: true, dedupStrategy: 'none' } };
panel('logs', 'Errors', [0, 36, 12, 12], [['{project="__SLUG__", service="app"} |~ `(?i)error|failed`']], logs);
panel('logs', 'All logs', [12, 36, 12, 12], [['{project="__SLUG__", service="app"} |~ `(?i)$search`']], logs);

const dashboard = {
    uid: '__SLUG__', title: '__APP_NAME__', timezone: 'browser', schemaVersion: 41, refresh: '1m', time: { from: 'now-24h', to: 'now' }, panels,
    links: [{ title: '__DOMAIN__', type: 'link', url: 'https://__DOMAIN__', targetBlank: true }],
    templating: { list: [{ name: 'search', label: 'Search in the logs', type: 'textbox', query: '', current: { text: '', value: '' } }] }
};
mkdirSync(join(import.meta.dirname, 'dashboards'), { recursive: true });
writeFileSync(join(import.meta.dirname, 'dashboards/__SLUG__.json'), JSON.stringify(dashboard, null, 2) + '\n');
