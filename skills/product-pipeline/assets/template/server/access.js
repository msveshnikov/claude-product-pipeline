import { AppError, route } from './errors.js';
import { User } from './models.js';
import { refreshPlay } from './play.js';

// THE OFFER, all in one place: a full trial without a card, then a few smart requests a day or a subscription.
export const TRIAL_DAYS = 7;
export const FULL_LIMIT = 30;
export const FREE_LIMIT = 3;

const DAY = 86400000;
const today = () => new Date().toISOString().slice(0, 10);

const stripePaid = (user) => ['active', 'trialing', 'past_due'].includes(user.stripe?.status);
const playPaid = (user) => user.play?.until > new Date();
export const isPremium = (user) => stripePaid(user) || playPaid(user);

/** Brings the state up to date before accessOf. The trial starts at the first visit. */
export const prepareAccess = async (user) => {
    if (!user.trialEndsAt) {
        user.trialEndsAt = new Date(Date.now() + TRIAL_DAYS * DAY);
        await User.updateOne({ _id: user._id, trialEndsAt: null }, { $set: { trialEndsAt: user.trialEndsAt } });
    }
    await refreshPlay(user);
    return user;
};

export const accessOf = (user) => {
    const premium = isPremium(user);
    const trial = !premium && user.trialEndsAt > new Date();
    const limit = premium || trial ? FULL_LIMIT : FREE_LIMIT;
    const used = user.usage?.day === today() ? user.usage.count : 0;
    return {
        plan: premium ? 'premium' : trial ? 'trial' : 'free',
        limit,
        left: Math.max(0, limit - used),
        trialDays: trial ? Math.ceil((user.trialEndsAt - Date.now()) / DAY) : 0,
        // Where the subscription was bought: only that shop can change or cancel it.
        source: playPaid(user) ? 'google' : stripePaid(user) ? 'stripe' : null
    };
};

/** Middleware for expensive requests: takes one from the day's allowance, gives it back if we fail. */
export const takeQuota = route(async (req, res, next) => {
    const { _id } = req.user;
    const { plan, limit } = accessOf(await prepareAccess(req.user));
    const day = today();
    await User.updateOne({ _id, 'usage.day': { $ne: day } }, { $set: { usage: { day, count: 0 } } });
    // One atomic step: parallel requests cannot slip past the limit.
    const { modifiedCount } = await User.updateOne(
        { _id, 'usage.day': day, 'usage.count': { $lt: limit } },
        { $inc: { 'usage.count': 1 } }
    );
    if (!modifiedCount) throw new AppError(429, plan === 'free' ? 'FREE_LIMIT' : 'DAILY_LIMIT', 'Daily limit reached');
    res.on('finish', () => {
        if (res.statusCode < 500 && res.statusCode !== 400) return;
        User.updateOne({ _id, 'usage.day': day, 'usage.count': { $gt: 0 } }, { $inc: { 'usage.count': -1 } }).catch(console.error);
    });
    next();
});
