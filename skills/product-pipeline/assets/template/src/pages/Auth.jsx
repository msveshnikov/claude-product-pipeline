import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, explain, say, signIn, t, useApp } from '../api.js';
import { track } from '../track.js';

/** The official Google button. It appears only when the server has GOOGLE_CLIENT_ID. */
function Google({ clientId, language }) {
    const place = useRef(null);
    useEffect(() => {
        const show = () => {
            window.google.accounts.id.initialize({
                client_id: clientId,
                callback: ({ credential }) =>
                    api('POST', '/auth/google', { credential, language }).then((session) => {
                        track('login', { method: 'google' });
                        signIn(session);
                    }, (error) => say(explain(error)))
            });
            if (place.current) window.google.accounts.id.renderButton(place.current, { theme: 'outline', size: 'large', shape: 'pill', width: 300, locale: language });
        };
        if (window.google?.accounts) return show();
        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.onload = show;
        document.head.append(script);
    }, [clientId, language]);
    return <div className="google" ref={place} />;
}

export default function Auth({ create }) {
    const { config, language } = useApp();
    const [busy, setBusy] = useState(false);
    const email = useRef(null);
    const submit = async (event) => {
        event.preventDefault();
        setBusy(true);
        try {
            const session = await api('POST', create ? '/auth/signup' : '/auth/login', { ...Object.fromEntries(new FormData(event.target)), language });
            track(create ? 'sign_up' : 'login', { method: 'email' });
            signIn(session);
        } catch (error) {
            say(explain(error));
            setBusy(false);
        }
    };
    const forgot = () => {
        if (!email.current.reportValidity()) return;
        api('POST', '/auth/forgot', { email: email.current.value }).then(() => say(t('resetSent')), (error) => say(explain(error)));
    };
    return (
        <form className="card narrow" onSubmit={submit}>
            <h1>{t(create ? 'signUp' : 'signIn')}</h1>
            {config.googleClientId && (
                <>
                    <Google clientId={config.googleClientId} language={language} />
                    <div className="or">{t('or')}</div>
                </>
            )}
            {create && <label>{t('name')}<input name="name" autoComplete="given-name" maxLength="80" /></label>}
            <label>{t('email')}<input ref={email} name="email" type="email" autoComplete="email" required /></label>
            <label>{t('password')}<input name="password" type="password" autoComplete={create ? 'new-password' : 'current-password'} minLength={create ? 8 : undefined} required /></label>
            <button className="button" disabled={busy}>{t(create ? 'signUp' : 'signIn')}</button>
            {!create && config.mail && <button type="button" className="link" onClick={forgot}>{t('forgot')}</button>}
            <Link to={create ? '/login' : '/signup'}>{t(create ? 'toSignIn' : 'toSignUp')}</Link>
        </form>
    );
}
