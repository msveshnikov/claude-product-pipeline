import express from 'express';
import Stripe from 'stripe';
import { FREE_LIMIT, FULL_LIMIT, TRIAL_DAYS, accessOf, isPremium } from './access.js';
import { signedIn, str } from './auth.js';
import { APP, SITE } from './config.js';
import { AppError, route } from './errors.js';
import { User } from './models.js';
import { PLAY_PRODUCT, checkPurchase, isPlayConfigured } from './play.js';

const stripe = process.env.STRIPE_KEY ? new Stripe(process.env.STRIPE_KEY) : null;

// Prices are found by lookup key, so several products can share one Stripe account and nothing is hard-coded.
const LOOKUP = { monthly: `${APP.slug}_monthly`, yearly: `${APP.slug}_yearly` };
const OURS = Object.values(LOOKUP);

let cache = { until: 0, prices: null };
/** { monthly, yearly } from Stripe, or null: then the site hides payments. */
const loadPrices = async () => {
    if (!stripe) return null;
    if (cache.until > Date.now()) return cache.prices;
    try {
        const { data } = await stripe.prices.list({ lookup_keys: OURS, active: true });
        const find = (plan) => data.find((price) => price.lookup_key === LOOKUP[plan]);
        const prices = { monthly: find('monthly'), yearly: find('yearly') };
        if (!prices.monthly || !prices.yearly) throw new Error('prices not found, run setup-stripe');
        cache = { until: Date.now() + 3600000, prices };
    } catch (error) {
        console.error('Stripe error:', error.message);
        cache = { until: Date.now() + 60000, prices: null };
    }
    return cache.prices;
};

const isOurs = (subscription) => subscription.items.data.some(({ price }) => OURS.includes(price.lookup_key));
const idOf = (value) => (typeof value === 'string' ? value : value?.id);

/** Copies the state of a subscription to its owner. */
const applySubscription = async (subscription) => {
    if (!isOurs(subscription)) return null;
    const customer = idOf(subscription.customer);
    const userId = str(subscription.metadata?.userId);
    const user = await User.findOne(/^[a-f\d]{24}$/.test(userId) ? { _id: userId } : { 'stripe.customer': customer });
    if (!user) return null; // The account was deleted
    const alive = ['active', 'trialing', 'past_due'].includes(subscription.status);
    // The end of an old subscription must not switch off a newer one.
    if (!alive && user.stripe?.subscription && user.stripe.subscription !== subscription.id) return user;
    user.stripe = { customer, subscription: subscription.id, status: subscription.status };
    return user.save();
};

export const cancelStripe = async (user) => {
    const { subscription, status } = user.stripe || {};
    if (!stripe || !subscription || ['canceled', 'incomplete_expired'].includes(status)) return;
    try {
        await stripe.subscriptions.cancel(subscription);
    } catch (error) {
        if (error.code !== 'resource_missing') throw error;
    }
};

/** Must see the raw body, so it is registered before express.json(). */
export const stripeWebhook = (app) =>
    app.post('/api/stripe-webhook', express.raw({ type: 'application/json' }), async (req, res) => {
        let event;
        try {
            event = await stripe.webhooks.constructEventAsync(req.body, req.headers['stripe-signature'], process.env.STRIPE_WH_SECRET);
        } catch {
            return res.status(400).send('Bad signature');
        }
        try {
            if (event.type.startsWith('customer.subscription.') && isOurs(event.data.object)) {
                // Events may come late or out of order, so the current state is asked for.
                await applySubscription(await stripe.subscriptions.retrieve(event.data.object.id));
            }
            res.json({ received: true });
        } catch (error) {
            console.error('Stripe webhook error:', error);
            res.sendStatus(500); // Stripe will send it again
        }
    });

export default (app) => {
    app.get('/api/billing/plans', route(async (req, res) => {
        const prices = await loadPrices();
        const plain = ({ unit_amount, currency }) => ({ amount: unit_amount / 100, currency });
        res.json({
            trialDays: TRIAL_DAYS,
            fullLimit: FULL_LIMIT,
            freeLimit: FREE_LIMIT,
            web: prices && { monthly: plain(prices.monthly), yearly: plain(prices.yearly) },
            play: isPlayConfigured ? { product: PLAY_PRODUCT } : null
        });
    }));

    app.post('/api/billing/checkout', signedIn, route(async (req, res) => {
        const prices = await loadPrices();
        const price = Object.hasOwn(LOOKUP, str(req.body.plan)) && prices?.[req.body.plan];
        if (!price) throw new AppError(503, 'PAYMENTS_OFF');
        const { user } = req;
        if (isPremium(user)) throw new AppError(409, 'ALREADY_PREMIUM');
        const checkout = await stripe.checkout.sessions.create({
            mode: 'subscription',
            line_items: [{ price: price.id, quantity: 1 }],
            client_reference_id: user.id,
            ...(user.stripe?.customer ? { customer: user.stripe.customer } : { customer_email: user.email }),
            subscription_data: { metadata: { userId: user.id, app: APP.slug } },
            success_url: `${SITE}/premium?session={CHECKOUT_SESSION_ID}`,
            cancel_url: `${SITE}/premium`
        });
        res.json({ url: checkout.url });
    }));

    // Back from the payment page: do not make the user wait for the webhook.
    app.post('/api/billing/confirm', signedIn, route(async (req, res) => {
        if (!stripe) throw new AppError(503, 'PAYMENTS_OFF');
        const checkout = await stripe.checkout.sessions.retrieve(str(req.body.session), { expand: ['subscription'] });
        if (checkout.client_reference_id !== req.user.id || !checkout.subscription) throw new AppError(404, 'NOT_PAID');
        const user = await applySubscription(checkout.subscription);
        res.json({ access: accessOf(user || req.user) });
    }));

    // Cancel, change the card, download invoices.
    app.post('/api/billing/portal', signedIn, route(async (req, res) => {
        if (!stripe || !req.user.stripe?.customer) throw new AppError(404, 'NOT_PAID');
        const portal = await stripe.billingPortal.sessions.create({
            customer: req.user.stripe.customer,
            configuration: process.env.STRIPE_PORTAL || undefined,
            return_url: `${SITE}/premium`
        });
        res.json({ url: portal.url });
    }));

    app.post('/api/billing/google', signedIn, route(async (req, res) => {
        const token = str(req.body.token, 2000);
        if (!token || !isPlayConfigured) throw new AppError(503, 'PAYMENTS_OFF');
        const { until, owner } = await checkPurchase(token);
        if (!(until > new Date())) throw new AppError(402, 'NOT_PAID');
        // One subscription serves one account, unless the account it was bought for is gone.
        const others = [{ 'play.token': token }];
        if (/^[a-f\d]{24}$/.test(owner || '')) others.push({ _id: owner });
        if (await User.exists({ $and: [{ _id: { $ne: req.user._id } }, { $or: others }] })) throw new AppError(409, 'OTHER_ACCOUNT');
        req.user.play = { token, until };
        await req.user.save();
        res.json({ access: accessOf(req.user) });
    }));
};
