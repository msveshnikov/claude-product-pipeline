import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, explain, languages, say, setLanguage, setUser, signOut, t, useApp } from '../api.js';

export default function Account() {
    const { user, language } = useApp();
    const [message, setMessage] = useState('');
    if (!user) return null;
    const { plan, trialDays } = user.access;
    const attempt = (request, done) => request.then(done, (error) => say(explain(error)));
    const save = async () => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(await api('GET', '/me/export'), null, 2)], { type: 'application/json' }));
        Object.assign(document.createElement('a'), { href: url, download: 'my-data.json' }).click();
        URL.revokeObjectURL(url);
    };
    return (
        <section className="narrow stack">
            <h1>{t('account')}</h1>
            <Link className="card plan" to="/premium">
                <span className="emoji">💎</span>
                <b>{plan === 'premium' ? t('planPremium') : plan === 'trial' ? t('trialLeft', { n: trialDays }) : t('planFree')}</b>
            </Link>
            <div className="card stack">
                <label>{t('email')}<input value={user.email} readOnly /></label>
                <label>{t('name')}
                    <input defaultValue={user.name} maxLength="80" onBlur={(event) => event.target.value !== user.name && attempt(api('PUT', '/me', { name: event.target.value }), setUser)} />
                </label>
                <label>{t('language')}
                    <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                        {Object.entries(languages).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                    </select>
                </label>
            </div>
            <form className="card stack" onSubmit={(event) => { event.preventDefault(); attempt(api('POST', '/feedback', { message }), () => { setMessage(''); say(t('feedbackSent')); }); }}>
                <label>{t('feedback')}<textarea rows="3" value={message} onChange={(event) => setMessage(event.target.value)} maxLength="5000" required /></label>
                <button className="button">{t('send')}</button>
            </form>
            <button className="link" onClick={() => attempt(save(), () => {})}>{t('exportData')}</button>
            <button className="link" onClick={signOut}>{t('signOut')}</button>
            <button className="link danger" onClick={() => confirm(t('deleteAccountText')) && attempt(api('DELETE', '/me'), signOut)}>{t('deleteAccount')}</button>
        </section>
    );
}
