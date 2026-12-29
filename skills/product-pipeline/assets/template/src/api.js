import { useSyncExternalStore } from 'react';
import shared from '../shared/strings.json';

// A tiny store: who is signed in, the language, the public settings of the server.
const { languages, strings, errors } = shared;
const codes = Object.keys(languages);
const read = (key) => {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
};
const write = (key, value) => {
    try {
        if (value) localStorage.setItem(key, value);
        else localStorage.removeItem(key);
    } catch {
        // Private mode: the session lives until the tab is closed.
    }
};

let state = {
    token: read('token'),
    user: null,
    config: {},
    language: read('language') || codes.find((code) => navigator.language.startsWith(code)) || 'en',
    message: null
};
const listeners = new Set();
const set = (change) => {
    state = { ...state, ...change };
    document.documentElement.lang = state.language;
    listeners.forEach((listener) => listener());
};
export const useApp = () =>
    useSyncExternalStore((listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    }, () => state);

/** t('left', { n: 3 }) in the current language. */
export const t = (key, values = {}) =>
    (strings[key]?.[codes.indexOf(state.language)] || strings[key]?.[0] || key).replace(/\{(\w+)\}/g, (hole, name) => values[name] ?? hole);
export { languages };

let timer;
export const say = (message) => {
    clearTimeout(timer);
    set({ message });
    timer = setTimeout(() => set({ message: null }), 5000);
};
export const explain = (error) => t(errors[error.code] || 'errFailed', { full: state.plans?.fullLimit ?? '' });

export const api = async (method, path, body) => {
    let response;
    try {
        response = await fetch(`/api${path}`, {
            method,
            headers: { 'Content-Type': 'application/json', ...(state.token && { Authorization: `Bearer ${state.token}` }) },
            body: body && JSON.stringify(body)
        });
    } catch {
        throw Object.assign(new Error('offline'), { code: 'OFFLINE' });
    }
    const data = await response.json().catch(() => ({}));
    if (response.ok) return data;
    if (response.status === 401 && data.code === 'SIGNED_OUT' && state.token) signOut();
    throw Object.assign(new Error(data.error), { code: data.code, status: response.status });
};

export const signIn = ({ token, user }) => {
    write('token', token);
    write('language', user.language);
    set({ token, user, language: user.language });
};
export const signOut = () => {
    write('token', null);
    set({ token: null, user: null });
};
export const setUser = (user) => set({ user });
export const refresh = async () => setUser(await api('GET', '/me'));
export const setLanguage = (language) => {
    write('language', language);
    set({ language });
    if (state.token) api('PUT', '/me', { language }).then(setUser, () => {});
};

export const load = async () => {
    set({});
    const [config, plans] = await Promise.all([api('GET', '/config').catch(() => ({})), api('GET', '/billing/plans').catch(() => null)]);
    set({ config, plans });
    if (state.token) await refresh().catch((error) => say(explain(error)));
    return config;
};
