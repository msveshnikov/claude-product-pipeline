// Google Analytics 4, only when the server has GA_ID. Events: sign_up, login, first_item, begin_checkout, purchase, download_app.
export const startTracking = (id) => {
    // The address of the reset page holds a secret, and an opt-out is respected.
    if (!id || location.pathname.startsWith('/reset') || navigator.globalPrivacyControl) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
        window.dataLayer.push(arguments);
    };
    // Europe: nothing is stored without consent, GA counts visits without cookies.
    window.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
    window.gtag('js', new Date());
    window.gtag('config', id);
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
    document.head.append(script);
};
export const track = (event, params) => window.gtag?.('event', event, params);
