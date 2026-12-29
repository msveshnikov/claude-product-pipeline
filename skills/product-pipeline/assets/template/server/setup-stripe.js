// Connects Stripe: creates the product with its two prices, the webhook and the customer portal, and prints lines for .env.
// Runs on the server through setup-stripe.sh; the key is in the environment and nobody has to look at it.
//   bun server/setup-stripe.js 4.99 39.99 usd
import Stripe from 'stripe';
import { APP, SITE } from './config.js';

const [monthly, yearly, currency = 'usd'] = process.argv.slice(2);
const cents = (price) => Math.round(Number(price) * 100);
const stripe = new Stripe(process.env.STRIPE_KEY || 'missing');
const WEBHOOK = `${SITE}/api/stripe-webhook`;
const mine = ({ metadata }) => metadata?.app === APP.slug;

try {
    if (!(cents(monthly) > 0 && cents(yearly) > 0)) throw new Error('usage: setup-stripe.js <monthly price> <yearly price> <currency>');
    const { data: products } = await stripe.products.list({ active: true, limit: 100 });
    const product = products.find(mine) || (await stripe.products.create({ name: `${APP.name} Premium`, metadata: { app: APP.slug } }));

    for (const [plan, amount, interval] of [['monthly', cents(monthly), 'month'], ['yearly', cents(yearly), 'year']]) {
        const lookup_key = `${APP.slug}_${plan}`;
        const { data: [old] } = await stripe.prices.list({ lookup_keys: [lookup_key], active: true });
        if (old?.unit_amount === amount && old.currency === currency) continue;
        // A price cannot be edited: a new one takes over the lookup key, people who already pay keep theirs.
        await stripe.prices.create({ product: product.id, unit_amount: amount, currency, recurring: { interval }, lookup_key, transfer_lookup_key: true });
        console.error(`${lookup_key}: ${amount / 100} ${currency}`);
    }

    // The signing secret is shown only once, so our own old endpoint is replaced. Other projects keep theirs.
    const { data: hooks } = await stripe.webhookEndpoints.list({ limit: 100 });
    const hook = await stripe.webhookEndpoints.create({
        url: WEBHOOK,
        description: `${APP.name} subscriptions`,
        enabled_events: ['created', 'updated', 'deleted'].map((what) => `customer.subscription.${what}`)
    });
    for (const old of hooks.filter(({ url }) => url === WEBHOOK)) await stripe.webhookEndpoints.del(old.id);

    const settings = {
        business_profile: { privacy_policy_url: `${SITE}/privacy`, terms_of_service_url: `${SITE}/terms` },
        default_return_url: `${SITE}/premium`,
        features: {
            invoice_history: { enabled: true },
            payment_method_update: { enabled: true },
            subscription_cancel: { enabled: true, mode: 'at_period_end' }
        }
    };
    const { data: portals } = await stripe.billingPortal.configurations.list({ active: true, limit: 100 });
    const ours = portals.find(mine);
    const portal = ours
        ? await stripe.billingPortal.configurations.update(ours.id, settings)
        : await stripe.billingPortal.configurations.create({ ...settings, metadata: { app: APP.slug } });

    console.log(`STRIPE_WH_SECRET=${hook.secret}\nSTRIPE_PORTAL=${portal.id}`);
} catch (error) {
    // Stripe may quote a part of the key in its message.
    console.error(`Stripe: ${error.type ? error.code || error.type : error.message}`);
    process.exit(1);
}
