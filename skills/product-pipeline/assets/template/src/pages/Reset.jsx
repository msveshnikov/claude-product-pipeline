import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, explain, say, signIn, t } from '../api.js';

export default function Reset() {
    const navigate = useNavigate();
    // After "#", so the secret never reaches a server log.
    const [token] = useState(() => location.hash.slice(1));
    const submit = async (event) => {
        event.preventDefault();
        try {
            signIn(await api('POST', '/auth/reset', { token, password: event.target.password.value }));
            navigate('/', { replace: true });
        } catch (error) {
            say(explain(error));
        }
    };
    return (
        <form className="card narrow" onSubmit={submit}>
            <h1>{t('newPassword')}</h1>
            <label>{t('newPassword')}<input name="password" type="password" autoComplete="new-password" minLength="8" required /></label>
            <button className="button">{t('save')}</button>
        </form>
    );
}
