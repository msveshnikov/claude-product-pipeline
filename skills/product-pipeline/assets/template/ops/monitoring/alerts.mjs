// Writes grafana/provisioning/alerting/all.yml (JSON is valid YAML): bun ops/monitoring/alerts.mjs
// "$" is a plain "$": Grafana replaces $NAME in these files with environment variables.
// The rules cover every app on the server. Letters go to ALERT_EMAIL from /opt/apps/monitoring/grafana.env.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const rule = (uid, title, expr, limit, wait, summary, op = 'gt', noData = 'OK') => ({
    uid, title, condition: 'B', for: wait, noDataState: noData, execErrState: 'OK',
    annotations: { summary },
    data: [
        { refId: 'A', relativeTimeRange: { from: 600, to: 0 }, datasourceUid: 'prometheus', model: { refId: 'A', expr, instant: true } },
        { refId: 'B', datasourceUid: '__expr__', model: { refId: 'B', type: 'threshold', expression: 'A', conditions: [{ evaluator: { type: op, params: [limit] } }] } }
    ]
});
const file = {
    apiVersion: 1,
    contactPoints: [{ orgId: 1, name: 'owner', receivers: [{ uid: 'owner', type: 'email', settings: { addresses: '$ALERT_EMAIL' } }] }],
    policies: [{ orgId: 1, receiver: 'owner', group_by: ['alertname', 'app'], repeat_interval: '12h' }],
    groups: [{
        orgId: 1, name: 'server and apps', folder: 'Alerts', interval: '1m',
        rules: [
            rule('app-down', 'The app does not answer', 'up{job="apps"}', 1, '3m', '{{ $labels.app }} does not answer', 'lt'),
            rule('app-errors', 'Many errors', 'sum by (app) (increase(http_request_duration_seconds_count{status_code=~"5.."}[10m]))', 10, '2m', '{{ $labels.app }}: more than 10 failed requests in 10 minutes'),
            rule('ai-errors', 'The AI provider fails', 'sum by (app) (increase(app_ai_calls_total{result="failed"}[30m]))', 5, '5m', '{{ $labels.app }}: AI calls fail. Is the balance empty, is the key valid?'),
            rule('disk-full', 'The disk is almost full', '100 - 100 * node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"}', 85, '10m', 'The disk of the server is more than 85% full'),
            rule('memory-low', 'Little memory left', '100 * node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes', 7, '10m', 'Less than 7% of the memory is free', 'lt'),
            rule('backup-old', 'No fresh backup', 'time() - app_backup_timestamp_seconds', 172800, '10m', '{{ $labels.app }}: the last backup is older than two days')
        ]
    }]
};
mkdirSync(join(import.meta.dirname, 'grafana/provisioning/alerting'), { recursive: true });
writeFileSync(join(import.meta.dirname, 'grafana/provisioning/alerting/all.yml'), JSON.stringify(file, null, 2) + '\n');
