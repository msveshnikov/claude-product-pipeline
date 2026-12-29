import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, explain, refresh, say, t, useApp } from '../api.js';
import { track } from '../track.js';

/** Phones take photos of 10 MB: 1600 px is enough to read a receipt. */
const shrink = async (file) => {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
};

function Editor({ item, close, saved, removed }) {
    const dialog = useRef(null);
    useEffect(() => dialog.current.showModal(), []);
    const run = (request, done) => request.then((answer) => { done(answer); close(); }, (error) => say(explain(error)));
    const submit = (event) => {
        event.preventDefault();
        run(api('PUT', `/items/${item.id}`, Object.fromEntries(new FormData(event.target))), saved);
    };
    return (
        <dialog className="card" ref={dialog} onClose={close}>
            <form onSubmit={submit}>
                <h2>{t('edit')}</h2>
                <label>{t('title')}<input name="title" defaultValue={item.title} maxLength="200" required /></label>
                <label>{t('note')}<textarea name="note" defaultValue={item.note} rows="5" maxLength="5000" /></label>
                <button className="button">{t('save')}</button>
                <button type="button" className="link danger" onClick={() => run(api('DELETE', `/items/${item.id}`), () => removed(item))}>{t('delete')}</button>
                <button type="button" className="link" onClick={close}>{t('cancel')}</button>
            </form>
        </dialog>
    );
}

export default function Home() {
    const { user, config } = useApp();
    const navigate = useNavigate();
    const [items, setItems] = useState(null);
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const [editing, setEditing] = useState(null);
    const file = useRef(null);

    useEffect(() => {
        const read = () => document.visibilityState === 'visible' && api('GET', '/items').then(setItems, (error) => say(explain(error)));
        read();
        document.addEventListener('visibilitychange', read); // Added on the phone meanwhile
        return () => document.removeEventListener('visibilitychange', read);
    }, []);

    const replace = (item) => setItems((list) => list.map((old) => (old.id === item.id ? item : old)));
    const add = async (image) => {
        const line = text.trim();
        if ((!line && !image) || busy) return;
        setBusy(true);
        try {
            const item = await (config.ai ? api('POST', '/items/smart', { text: line, image }) : api('POST', '/items', { title: line }));
            if (!items?.length) track('first_item');
            setItems((list) => [item, ...(list || [])]);
            setText('');
            refresh().catch(() => {});
        } catch (error) {
            say(explain(error)); // The text stays in the field
            if (error.code === 'FREE_LIMIT') navigate('/premium');
        } finally {
            setBusy(false);
        }
    };
    const toggle = (item) => {
        replace({ ...item, done: !item.done }); // At once, and back if the server disagrees
        api('PUT', `/items/${item.id}`, { done: !item.done }).catch((error) => { replace(item); say(explain(error)); });
    };

    return (
        <section className="list">
            <h1>{t('home')}</h1>
            {items?.length === 0 && !busy && (
                <div className="card empty"><span className="emoji">🌱</span><h2>{t('empty')}</h2><p>{t('emptyText')}</p></div>
            )}
            {busy && <div className="card item wait"><span className="emoji">✨</span><b>{t('thinking')}</b></div>}
            {items?.map((item) => (
                <article className="card item" key={item.id} data-done={item.done}>
                    <button className="emoji" onClick={() => toggle(item)} aria-pressed={item.done} aria-label={item.title}>{item.done ? '✅' : item.emoji}</button>
                    <button className="body" onClick={() => setEditing(item)}>
                        <b>{item.title}</b>
                        {item.note && <span>{item.note}</span>}
                        {item.tags.length > 0 && <small>{item.tags.map((tag) => `#${tag}`).join(' ')}</small>}
                    </button>
                </article>
            ))}
            <form className="composer" onSubmit={(event) => { event.preventDefault(); add(); }}>
                {config.ai && (
                    <>
                        <input type="file" accept="image/*" hidden ref={file} onChange={async (event) => {
                            const [photo] = event.target.files;
                            event.target.value = '';
                            if (photo) add(await shrink(photo).catch(() => null));
                        }} />
                        <button type="button" onClick={() => file.current.click()} aria-label={t('photo')}>📷</button>
                    </>
                )}
                <input value={text} onChange={(event) => setText(event.target.value)} placeholder={t('smartHint')} aria-label={t('smartHint')} maxLength="4000" />
                <button className="button" disabled={busy || !text.trim()}>{t('add')}</button>
            </form>
            {config.ai && user && <p className="muted">{t('left', { n: user.access.left })}</p>}
            {editing && <Editor item={editing} close={() => setEditing(null)} saved={replace} removed={({ id }) => setItems((list) => list.filter((item) => item.id !== id))} />}
        </section>
    );
}
