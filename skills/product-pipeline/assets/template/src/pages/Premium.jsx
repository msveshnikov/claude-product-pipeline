import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, explain, refresh, say, t, useApp } from '../api.js';
import { track } from '../track.js';

export default function Premium() {
    const { user, plans, language } = useApp();
    const [plan, setPlan] = useState('yearly');
    const [params, setParams] = useSearchParams();
    const session = params.get('session');

    useEffect(() => {
        if (!session) return;
        api('POST', '/billing/confirm', { session }).then(() => { track('purchase', { transaction_id: session }); return refresh(); }, (error) => say(explain(error)));
        setParams({}, { replace: true });
    }, [session, setParams]);

    const go = (path, body) => api('POST', path, body).then(({ url }) => { location.href = url; }, (error) => say(explain(error)));
    const money = ({ amount, currency }, part = 1) => new Intl.NumberFormat(language, { style: 'currency', currency }).format(amount / part);
    if (!user || !plans) return null;
    const { plan: current, source, trialDays } = user.access;
    return (
        <section className="card narrow premium">
            <span className="emoji">💎</span>
            <h1>{t('premiumTitle')}</h1>
            <p>{t('premiumText', { full: plans.fullLimit, free: plans.freeLimit })}</p>
            {current === 'trial' && <p className="muted">{t('trialLeft', { n: trialDays })}</p>}
            {current === 'premium' ? (
                <>
                    <b>{t('planPremium')} ✓</b>
                    {source === 'stripe' && <button className="button" onClick={() => go('/billing/portal')}>{t('manage')}</button>}
                    {source === 'google' && <a className="button" href="https://play.google.com/store/account/subscriptions">{t('manage')}</a>}
                </>
            ) : plans.web ? (
                <>
                    <div className="plans" role="radiogroup">
                        {['yearly', 'monthly'].map((id) => (
                            <button key={id} role="radio" aria-checked={plan === id} onClick={() => setPlan(id)}>
                                <span>{t(id)}</span><b>{money(plans.web[id])}</b>
                                {id === 'yearly' && <small>{t('perMonth', { price: money(plans.web[id], 12) })}</small>}
                            </button>
                        ))}
                    </div>
                    <button className="button" onClick={() => { track('begin_checkout', { plan }); go('/billing/checkout', { plan }); }}>{t('subscribe')}</button>
                    <p className="muted">{t('renews')}</p>
                </>
            ) : <p className="muted">{t('noPayments')}</p>}
        </section>
    );
}
