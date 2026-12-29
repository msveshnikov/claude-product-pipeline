# Growth: being found, and getting better

## Found by search

The template has titles, description, `og.png` for messengers, structured data, `sitemap.xml`, `robots.txt`. Your part:

- Title and description in `index.html`: what it is and for whom, in the words people search with.
- **Pages that answer real questions**: "how to …", comparisons, a free little tool or calculator without sign-up that solves one part of the problem. This brings people for years. They need real HTML in the first answer of the server, so render them to files at build time and add them to the sitemap (`PAGES` in `server/index.js`).
- Every language on its own address if search in that language matters.
- Fast first page: pictures as WebP, nothing heavy. Check with Lighthouse at phone size.

## The first hundred users

Free and honest, in this order:
1. Twenty people the person knows who have the problem. Watch five of them use it, silently. Fix what they stumble over.
2. The places where such people already talk: forums, groups, chats. Read the rules, help first, tell openly that it is your product.
3. Directories and launches: Product Hunt, Hacker News ("Show HN"), AlternativeTo, directories of the field, local ones. You prepare text and pictures, the person posts under their own name.
4. A video every week ([08](08-promo.md)).
5. The person's other sites and products: a small card with a link.

No bought reviews, no invented accounts, no mass messages. It is against the rules of every platform, often against the law, and it is found out.

## Letters

One after sign-up that helps to reach the magic moment, one before the trial ends. Marketing letters only to people who agreed, each with a way to unsubscribe.

## Money

Paid advertising only when the numbers hold: what a customer brings must be more than what winning one costs. Start with a small amount the person can afford to lose, set the limit in the console, measure sign-ups, not clicks.

Prices are a guess in the beginning. Change one thing at a time, keep the old price for those who already pay.

## Getting better

Once a week, half an hour with the person: numbers from Grafana and Analytics, messages from "Write to us" (collection `feedbacks`), store reviews, failures in the logs. Choose **one** thing that helps the weakest step, build it, release it, write it down in `docs/product.md`.

Things that usually help early: a shorter way to the magic moment, an example on the empty screen, a faster answer, clearer words. Things that usually do not: more settings.
