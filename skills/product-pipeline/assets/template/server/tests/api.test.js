// bun test: starts the server on its own port with an empty test database and a fake AI provider.
// Needs MongoDB: docker run -d -p 27017:27017 mongo:8.0, or MONGODB_TEST_URI.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import mongoose from 'mongoose';
import { join } from 'node:path';

const PORT = 3999;
const SITE = `http://127.0.0.1:${PORT}`;
const URI = process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/__SLUG___test';
let server, ai, aiAnswer, db;

const call = async (method, path, { token, body, headers } = {}) => {
    const response = await fetch(`${SITE}/api${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...headers },
        body: body && JSON.stringify(body)
    });
    return { status: response.status, data: await response.json().catch(() => null) };
};
let people = 0;
const signup = async () => {
    const email = `user${++people}@example.com`;
    const { data } = await call('POST', '/auth/signup', { body: { email, password: 'correct horse', name: 'Ann' } });
    return { ...data, email };
};

beforeAll(async () => {
    db = (await mongoose.connect(URI, { serverSelectionTimeoutMS: 5000 })).connection;
    if (!db.name.includes('test')) throw new Error(`Refusing to empty the database "${db.name}"`);
    await db.dropDatabase();
    ai = Bun.serve({
        port: 0,
        fetch: () => aiAnswer === 'down' ? new Response('no', { status: 500 }) : Response.json({ choices: [{ message: { content: JSON.stringify(aiAnswer) } }] })
    });
    server = Bun.spawn(['bun', join(import.meta.dir, '../index.js')], {
        env: { ...process.env, NODE_ENV: 'test', PORT, MONGODB_URI: URI, SITE_URL: SITE, AI_PROVIDER: 'openai', AI_KEY: 'x', AI_MODEL: 'fake', AI_URL: ai.url.href, STRIPE_KEY: 'sk_test_fake', STRIPE_WH_SECRET: 'whsec_fake', GOOGLE_CLIENT_ID: 'fake' },
        stdout: 'ignore',
        stderr: 'ignore'
    });
    for (let i = 0; i < 60; i++) {
        if ((await fetch(`${SITE}/api/health`).catch(() => null))?.ok) return;
        await Bun.sleep(250);
    }
    throw new Error('The server did not start');
});
afterAll(async () => {
    server?.kill();
    ai?.stop(true);
    await db?.dropDatabase();
    await mongoose.disconnect();
});

test('sign up, sign in, and one answer for every wrong login', async () => {
    const { token, user, email } = await signup();
    expect(user.access.plan).toBe('trial');
    expect(JSON.stringify(user)).not.toMatch(/hash/i);
    expect((await call('GET', '/me', { token })).data.email).toBe(email);
    expect((await call('POST', '/auth/login', { body: { email: email.toUpperCase(), password: 'correct horse' } })).status).toBe(200);
    const wrong = await call('POST', '/auth/login', { body: { email, password: 'wrong horse' } });
    const nobody = await call('POST', '/auth/login', { body: { email: 'nobody@example.com', password: 'wrong horse' } });
    expect(wrong).toEqual(nobody);
    expect(wrong.data.code).toBe('BAD_LOGIN');
    expect((await call('POST', '/auth/signup', { body: { email, password: 'correct horse' } })).data.code).toBe('EMAIL_TAKEN');
});

test('operators and forged tokens do not get in', async () => {
    await signup();
    expect((await call('POST', '/auth/login', { body: { email: { $ne: 1 }, password: { $ne: 1 } } })).status).toBe(401);
    expect((await call('POST', '/auth/reset', { body: { token: { $ne: 1 }, password: 'correct horse' } })).status).toBe(400);
    expect((await call('GET', '/me', { token: 'eyJhbGciOiJub25lIn0.eyJpZCI6IjEifQ.' })).status).toBe(401);
    expect((await call('POST', '/auth/google', { body: { credential: 'fake' } })).data.code).toBe('GOOGLE_FAILED');
});

test('people see and change only their own entries', async () => {
    const [ann, bob] = [await signup(), await signup()];
    const { status, data: item } = await call('POST', '/items', { token: ann.token, body: { title: 'Milk', userId: bob.user.id } });
    expect(status).toBe(201);
    expect((await call('GET', '/items', { token: ann.token })).data).toHaveLength(1);
    expect((await call('GET', '/items', { token: bob.token })).data).toHaveLength(0);
    expect((await call('PUT', `/items/${item.id}`, { token: bob.token, body: { title: 'Mine' } })).status).toBe(404);
    await call('DELETE', `/items/${item.id}`, { token: bob.token });
    expect((await call('PUT', `/items/${item.id}`, { token: ann.token, body: { done: true } })).data).toMatchObject({ title: 'Milk', done: true });
    expect((await call('PUT', '/items/nonsense', { token: ann.token, body: { done: true } })).status).toBe(404);
    expect((await call('POST', '/items', { token: ann.token, body: { title: ' ' } })).data.code).toBe('EMPTY');
    expect((await call('GET', '/items')).status).toBe(401);
});

test('smart entries take from the allowance, failures give it back', async () => {
    const { token } = await signup();
    const left = async () => (await call('GET', '/me', { token })).data.access.left;
    const full = await left();
    aiAnswer = { empty: false, title: 'Buy milk', note: '2 l', emoji: '🥛', tags: ['shop'] };
    expect((await call('POST', '/items/smart', { token, body: { text: 'milk two litres' } })).data).toMatchObject({ title: 'Buy milk', emoji: '🥛' });
    expect(await left()).toBe(full - 1);
    aiAnswer = 'down';
    expect((await call('POST', '/items/smart', { token, body: { text: 'milk' } })).data.code).toBe('AI_FAILED');
    await Bun.sleep(100);
    expect(await left()).toBe(full - 1);
});

test('the free limit holds against parallel requests', async () => {
    const { token, user } = await signup();
    aiAnswer = { empty: false, title: 'A', note: '', emoji: '✨', tags: [] };
    await db.collection('users').updateOne({ _id: new mongoose.Types.ObjectId(user.id) }, { $set: { trialEndsAt: new Date(0) } });
    const answers = await Promise.all(Array.from({ length: 10 }, () => call('POST', '/items/smart', { token, body: { text: 'a' } })));
    expect(answers.filter(({ status }) => status === 201)).toHaveLength(3);
    expect(answers.find(({ status }) => status === 429).data.code).toBe('FREE_LIMIT');
});

test('payments need a real signature and a real price', async () => {
    const { token } = await signup();
    const forged = await call('POST', '/stripe-webhook', { body: { type: 'customer.subscription.updated' }, headers: { 'stripe-signature': 't=1,v1=00' } });
    expect(forged.status).toBe(400);
    expect((await call('POST', '/billing/google', { token, body: { token: 'fake' } })).data.code).toBe('PAYMENTS_OFF');
});

test('deleting the account removes everything and ends the session', async () => {
    const { token, user } = await signup();
    await call('POST', '/items', { token, body: { title: 'Milk' } });
    expect((await call('GET', '/me/export', { token })).data.items).toHaveLength(1);
    expect((await call('DELETE', '/me', { token })).status).toBe(200);
    expect((await call('GET', '/me', { token })).status).toBe(401);
    expect(await db.collection('items').countDocuments({ userId: new mongoose.Types.ObjectId(user.id) })).toBe(0);
});

test('metrics are only for the inside', async () => {
    const page = await (await fetch(`${SITE}/metrics`)).text();
    expect(page).toContain('app_users{plan="trial"}');
    expect(page).toContain('path="/api/items/:id"');
    expect((await fetch(`${SITE}/metrics`, { headers: { 'X-Forwarded-For': '1.2.3.4' } })).status).toBe(404);
});
