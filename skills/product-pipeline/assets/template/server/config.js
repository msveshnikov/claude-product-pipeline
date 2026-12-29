// Everything that differs between products and environments. Bun reads .env by itself.
// A feature whose key is missing is simply off: the product must start and work without any keys.
const { env } = process;

export const APP = { name: '__APP_NAME__', slug: '__SLUG__', androidPackage: '__PACKAGE__' };
export const SITE = (env.SITE_URL || 'http://localhost:5173').replace(/\/$/, '');
export const PRODUCTION = env.NODE_ENV === 'production';
export const VERSION = env.APP_VERSION || 'dev';

if (PRODUCTION && !(env.JWT_SECRET?.length >= 32)) throw new Error('JWT_SECRET is missing or shorter than 32 characters');
export const JWT_SECRET = env.JWT_SECRET || 'only-for-local-development-0000000';

/** The languages of the product: the same list as in shared/strings.json. */
export const LANGUAGES = ['en', 'es', 'ru'];
