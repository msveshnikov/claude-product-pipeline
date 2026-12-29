import { useEffect } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { t, useApp } from './api.js';
import Account from './pages/Account.jsx';
import Auth from './pages/Auth.jsx';
import Home from './pages/Home.jsx';
import Landing from './pages/Landing.jsx';
import { DeleteAccount, Privacy, Terms } from './pages/Legal.jsx';
import Premium from './pages/Premium.jsx';
import Reset from './pages/Reset.jsx';

export default function App() {
    const { token, message } = useApp();
    const { pathname } = useLocation();
    useEffect(() => window.scrollTo(0, 0), [pathname]);
    const own = (page) => (token ? page : <Navigate to="/login" replace />);
    return (
        <>
            <header className="bar">
                <Link className="brand" to="/">
                    <img src="/icon.svg" alt="" width="36" height="36" /> __APP_NAME__
                </Link>
                <nav>
                    {token ? <Link to="/account">{t('account')}</Link> : <Link to="/login">{t('signIn')}</Link>}
                </nav>
            </header>
            <main>
                <Routes>
                    <Route path="/" element={token ? <Home /> : <Landing />} />
                    <Route path="/login" element={token ? <Navigate to="/" replace /> : <Auth key="in" />} />
                    <Route path="/signup" element={token ? <Navigate to="/" replace /> : <Auth key="up" create />} />
                    <Route path="/reset" element={<Reset />} />
                    <Route path="/account" element={own(<Account />)} />
                    <Route path="/premium" element={own(<Premium />)} />
                    <Route path="/privacy" element={<Privacy />} />
                    <Route path="/terms" element={<Terms />} />
                    <Route path="/delete-account" element={<DeleteAccount />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </main>
            <footer className="foot">
                <Link to="/privacy">{t('privacy')}</Link>
                <Link to="/terms">{t('terms')}</Link>
            </footer>
            <div className="toast" role="status" data-on={Boolean(message)}>{message}</div>
        </>
    );
}
