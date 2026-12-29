import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import { accessOf, prepareAccess } from './access.js';
import { cancelStripe } from './billing.js';
import { JWT_SECRET, LANGUAGES, SITE } from './config.js';
import { AppError, route } from './errors.js';
import { isMailConfigured, sendMail } from './mail.js';
import { OWNED, User } from './models.js';

// Request fields go into Mongo filters, so they must be plain strings, not objects like { $ne: 1 }.
export const str = (value, max = 500) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const normalEmail = (value) => str(value, 200).toLowerCase();
const sha = (text) => crypto.createHash('sha256').update(text).digest('hex');
const language = (value) => (LANGUAGES.includes(value) ? value : 'en');

const SESSION_DAYS = 180;
const session = async (user) => ({
    token: jwt.sign({ id: user.id, v: user.tokenVersion }, JWT_SECRET, { expiresIn: `${SESSION_DAYS}d` }),
    user: await publicUser(user)
});

export const publicUser = async (user) => {
    await prepareAccess(user);
    return {
        id: user.id,
        email: user.email,
        name: user.name,
        emailVerified: user.emailVerified,
        language: user.language,
        hasPassword: Boolean(user.passwordHash),
        createdAt: user.createdAt,
        access: accessOf(user)
    };
};

/** Puts the account into req.user. A deleted account or a changed password ends every old session. */
export const signedIn = route(async (req, res, next) => {
    const token = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
    let claims;
    try {
        claims = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    } catch {
        throw new AppError(401, 'SIGNED_OUT');
    }
    const user = await User.findById(str(claims.id));
    if (!user || user.tokenVersion !== claims.v) throw new AppError(401, 'SIGNED_OUT');
    if (!(user.lastSeenAt > Date.now() - 3600000)) await User.updateOne({ _id: user._id }, { $set: { lastSeenAt: new Date() } });
    req.user = user;
    next();
});

const checkPassword = (password) => {
    if (typeof password !== 'string' || password.length < 8) throw new AppError(400, 'SHORT_PASSWORD');
    if (password.length > 200) throw new AppError(400, 'BAD_INPUT', 'Password is too long');
    return password;
};
const hash = (password) => Bun.password.hash(password);
// Compared when there is no such account, so that the answer takes the same time.
const NOBODY = hash(crypto.randomUUID());

let google;
/** Returns the verified payload. The same check serves the site and the Android app: both use the web client id. */
export const verifyGoogle = async (credential) => {
    const audience = process.env.GOOGLE_CLIENT_ID;
    if (!audience) throw new AppError(503, 'GOOGLE_OFF');
    google ??= new OAuth2Client();
    try {
        const payload = (await google.verifyIdToken({ idToken: str(credential, 5000), audience })).getPayload();
        if (!payload.email_verified) throw new Error('email is not verified');
        return payload;
    } catch (error) {
        throw new AppError(401, 'GOOGLE_FAILED', error.message);
    }
};

export default (app) => {
    app.post('/api/auth/signup', route(async (req, res) => {
        const email = normalEmail(req.body.email);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError(400, 'BAD_EMAIL');
        const passwordHash = await hash(checkPassword(req.body.password));
        const verify = crypto.randomBytes(32).toString('hex');
        let user;
        try {
            user = await User.create({ email, passwordHash, name: str(req.body.name, 80), language: language(req.body.language), verifyHash: sha(verify) });
        } catch (error) {
            if (error.code === 11000) throw new AppError(409, 'EMAIL_TAKEN');
            throw error;
        }
        // A mail failure must not fail the signup: the account already exists.
        sendMail(email, 'verify', user.language, `${SITE}/api/auth/verify?token=${verify}`).catch((error) => console.error('Mail error:', error.message));
        res.status(201).json(await session(user));
    }));

    app.post('/api/auth/login', route(async (req, res) => {
        const user = await User.findOne({ email: normalEmail(req.body.email) });
        const right = await Bun.password.verify(str(req.body.password, 200) ? req.body.password : ' ', user?.passwordHash || (await NOBODY));
        // One answer for "no such account" and "wrong password": nobody can find out who is registered.
        if (!right || !user?.passwordHash) throw new AppError(401, 'BAD_LOGIN');
        res.json(await session(user));
    }));

    app.post('/api/auth/google', route(async (req, res) => {
        const { email, name, given_name } = await verifyGoogle(req.body.credential);
        let user = await User.findOne({ email: normalEmail(email) });
        if (!user) {
            user = await User.create({ email, name: str(given_name || name, 80), emailVerified: true, language: language(req.body.language) });
        } else if (!user.emailVerified) {
            // Somebody registered this address with a password but never proved that it is theirs. Google just did.
            user.set({ emailVerified: true, passwordHash: undefined, verifyHash: undefined, tokenVersion: user.tokenVersion + 1 });
            await user.save();
        }
        res.json(await session(user));
    }));

    app.get('/api/auth/verify', route(async (req, res) => {
        const token = str(req.query.token);
        const { modifiedCount } = token
            ? await User.updateOne({ verifyHash: sha(token) }, { $set: { emailVerified: true }, $unset: { verifyHash: 1 } })
            : { modifiedCount: 0 };
        res.redirect(`${SITE}/?verified=${modifiedCount}`);
    }));

    app.post('/api/auth/forgot', route(async (req, res) => {
        if (!isMailConfigured) throw new AppError(503, 'MAIL_OFF');
        const user = await User.findOne({ email: normalEmail(req.body.email) });
        if (user) {
            const token = crypto.randomBytes(32).toString('hex');
            await User.updateOne({ _id: user._id }, { $set: { resetHash: sha(token), resetUntil: new Date(Date.now() + 3600000) } });
            sendMail(user.email, 'reset', user.language, `${SITE}/reset#${token}`).catch((error) => console.error('Mail error:', error.message));
        }
        res.json({ ok: true }); // The same answer for an unknown address
    }));

    app.post('/api/auth/reset', route(async (req, res) => {
        const token = str(req.body.token);
        const passwordHash = await hash(checkPassword(req.body.password));
        const user = token && (await User.findOneAndUpdate(
            { resetHash: sha(token), resetUntil: { $gt: new Date() } },
            { $set: { passwordHash, emailVerified: true }, $unset: { resetHash: 1, resetUntil: 1, verifyHash: 1 }, $inc: { tokenVersion: 1 } },
            { new: true }
        ));
        if (!user) throw new AppError(400, 'BAD_LINK');
        res.json(await session(user));
    }));

    app.get('/api/me', signedIn, route(async (req, res) => res.json(await publicUser(req.user))));

    // Only the fields that came are changed: clients differ in what they know about.
    app.put('/api/me', signedIn, route(async (req, res) => {
        if (req.body.name !== undefined) req.user.name = str(req.body.name, 80);
        if (LANGUAGES.includes(req.body.language)) req.user.language = req.body.language;
        await req.user.save();
        res.json(await publicUser(req.user));
    }));

    app.get('/api/me/export', signedIn, route(async (req, res) => {
        const data = { account: await publicUser(req.user) };
        for (const [name, Model] of Object.entries(OWNED)) data[name] = await Model.find({ userId: req.user._id }).lean();
        res.attachment('my-data.json').json(data);
    }));

    app.delete('/api/me', signedIn, route(async (req, res) => {
        await cancelStripe(req.user); // Nobody should keep paying for a deleted account
        await Promise.all(Object.values(OWNED).map((Model) => Model.deleteMany({ userId: req.user._id })));
        await req.user.deleteOne();
        res.json({ ok: true });
    }));
};
