// The limits of Google Play, before the console complains: bun store/check.mjs
import listing from './listing.json';

const LIMITS = { title: 30, short: 80, full: 4000 };
let bad = 0;
for (const [language, texts] of Object.entries(listing)) {
    for (const [field, limit] of Object.entries(LIMITS)) {
        const length = [...(texts[field] || '')].length;
        const fits = length > 0 && length <= limit;
        if (!fits) bad++;
        console.log(`${fits ? 'ok ' : 'BAD'} ${language} ${field}: ${length} of ${limit}`);
    }
    // Rules of Google Play for names: no prices, ranks or calls to action.
    if (/#1|№ ?1|\bbest\b|\bfree\b|бесплатн|лучш|gratis/i.test(`${texts.title}`)) {
        bad++;
        console.log(`BAD ${language} title: no "free", "best" or "#1" in a name`);
    }
}
process.exit(bad ? 1 : 0);
