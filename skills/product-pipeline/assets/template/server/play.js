import { GoogleAuth } from 'google-auth-library';
import { APP } from './config.js';
import { User } from './models.js';

export const PLAY_PRODUCT = 'premium'; // base plans: monthly, yearly

// GOOGLE_PLAY_KEY: the JSON key of a service account that may read orders in Play Console, plain or in base64.
const credentials = (() => {
    const raw = process.env.GOOGLE_PLAY_KEY?.trim();
    if (!raw) return null;
    try {
        return JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString());
    } catch {
        console.error('GOOGLE_PLAY_KEY error: not a JSON key');
        return null;
    }
})();
export const isPlayConfigured = Boolean(credentials);

let auth;
const PAID = [
    'SUBSCRIPTION_STATE_ACTIVE',
    'SUBSCRIPTION_STATE_IN_GRACE_PERIOD',
    'SUBSCRIPTION_STATE_CANCELED' // "will not renew": the paid period still counts
];

/** Asks Google about a purchase. "until" is null when nothing is paid. */
export const checkPurchase = async (token) => {
    auth ??= new GoogleAuth({ credentials, scopes: ['https://www.googleapis.com/auth/androidpublisher'] });
    const client = await auth.getClient();
    const { data } = await client.request({
        url: `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${APP.androidPackage}/purchases/subscriptionsv2/tokens/${encodeURIComponent(token)}`,
        timeout: 15000
    });
    const line = data.lineItems?.find(({ productId }) => productId === PLAY_PRODUCT);
    return {
        until: line && PAID.includes(data.subscriptionState) ? new Date(line.expiryTime) : null,
        owner: data.externalAccountIdentifiers?.obfuscatedExternalAccountId
    };
};

const retryAt = new Map(); // user id -> time: an expired subscription is not asked about on every request

/** Google renews subscriptions without telling us, so a passed date is checked again. */
export const refreshPlay = async (user) => {
    if (!user.play?.token || user.play.until > new Date() || !isPlayConfigured) return;
    if (retryAt.get(user.id) > Date.now()) return;
    retryAt.set(user.id, Date.now() + 10 * 60000);
    try {
        const { until } = await checkPurchase(user.play.token);
        if (until > new Date()) {
            user.play.until = until;
            await User.updateOne({ _id: user._id }, { $set: { 'play.until': until } });
        }
    } catch (error) {
        console.error('Google Play error:', error.message);
    }
};
