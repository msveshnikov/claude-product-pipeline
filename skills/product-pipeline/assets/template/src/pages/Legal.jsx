import { Link } from 'react-router-dom';

// A starting point, not legal advice. Fill in the owner and keep the lists true: Google Play compares them with the Data safety form.
const OWNER = '__OWNER__';
const CONTACT = '__CONTACT__';
const DATE = '__DATE__';

export const Privacy = () => (
    <article className="card text">
        <h1>Privacy policy of __APP_NAME__</h1>
        <p>This policy covers the website __DOMAIN__ and the Android app __APP_NAME__ (__PACKAGE__). Both are run by {OWNER}. Last changed: {DATE}.</p>
        <h2>What we store</h2>
        <ul>
            <li>Your email address, your name if you give it, and a protected form of your password. With Google sign-in we receive your name and address from Google and no password.</li>
            <li>What you write into the app.</li>
            <li>How many smart entries you made today, and when you last used the app.</li>
            <li>The state of your subscription. Card details stay with Stripe or Google Play; we never see them.</li>
            <li>Technical logs with IP addresses, kept for up to 30 days to find failures and stop abuse.</li>
        </ul>
        <h2>Who else sees data</h2>
        <ul>
            <li>The AI service that turns your text or photo into an entry receives that text or photo. We do not keep the photo.</li>
            <li>Stripe or Google Play for payments, our mail service for letters, our hosting company for storage.</li>
            <li>The website counts visits with Google Analytics without cookies. The app has no analytics.</li>
        </ul>
        <p>We do not sell data and show no advertising.</p>
        <h2>Your choices</h2>
        <p>In your account you can download everything we store about you, or delete the account. Deletion is immediate; backup copies disappear within 14 days. See <Link to="/delete-account">how to delete the account</Link>. For anything else write to {CONTACT}.</p>
        <p>Data travels over encrypted connections. The service is not meant for children under 13.</p>
    </article>
);

export const Terms = () => (
    <article className="card text">
        <h1>Terms of __APP_NAME__</h1>
        <p>__APP_NAME__ is run by {OWNER}. By using it you agree to these terms. Last changed: {DATE}.</p>
        <h2>The service</h2>
        <p>You own what you write. Entries made by AI can contain mistakes, so check what matters. Do not use the service for anything illegal, and do not try to break or overload it.</p>
        <h2>Subscriptions</h2>
        <p>A subscription renews automatically until you cancel it. You can cancel at any time in your account or in Google Play, and it stays active until the end of the paid period. Refunds follow the law of your country and the rules of the shop where you paid.</p>
        <h2>Limits</h2>
        <p>We do our best to keep the service running, but provide it as it is. Contact: {CONTACT}.</p>
    </article>
);

export const DeleteAccount = () => (
    <article className="card text">
        <h1>Delete your __APP_NAME__ account</h1>
        <ol>
            <li>Open __APP_NAME__ on your phone or at __DOMAIN__ and sign in.</li>
            <li>Open “Account” and choose “Delete account”.</li>
        </ol>
        <p>The account, all entries and messages to us are deleted at once, a Stripe subscription is cancelled, and backup copies disappear within 14 days. A Google Play subscription must be cancelled in Google Play. If you cannot sign in, write to {CONTACT} from the address of the account.</p>
    </article>
);
