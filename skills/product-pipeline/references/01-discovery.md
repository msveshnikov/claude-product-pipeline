# Discovery: from an idea to one page

Goal: decide within half an hour what to build first. A product fails more often because nobody needs it than because of code, so spend the questions here.

## Talk

Let them tell the idea in their own words, then ask only what is still open, at most four questions at a time, each with your suggested answer:

1. **Who** has this problem so often that they would pay? One concrete person, not "everybody".
2. **What do they do today** instead? A spreadsheet, a paper, a rival, nothing? That is the real competitor.
3. **The magic moment**: what happens in the first minute that makes them say "oh, nice"? Photo in, result out. One sentence.
4. **Money**: who pays, how much, how often? Default: seven days of everything without a card, then a small free part or a subscription.
5. **Where**: countries and languages. This decides payments, law and texts.

No idea yet? Ask about their job and what they do by hand every week, and offer three ideas from it.

## Check outside

Search the web: three to five rivals with prices, what people complain about in store reviews, whether people search for it. Tell the person honestly when the market is full, when the law
is heavy (health, money, children, transport of people, medicine) or when a platform forbids it. Offer a narrower angle rather than a refusal.

## One page

Write `docs/product.md` in the project (after scaffolding) and show the text to the person:

- Name, one sentence, for whom
- The magic moment and the path to it: which screens, at most five
- **Version 1**: three to five things it does. **Not now**: everything else, so that nothing is lost
- What is stored about people, and why
- Free and paid: limits, prices, trial
- Languages, countries
- What we count to know that it works: signed up, reached the magic moment, came back after a week, paid
- The costs of one active user per month (AI calls × price, storage). If AI costs more than a quarter of the price, change the limits now

Judge version 1 like this: can a stranger reach the magic moment in under a minute, and can it be built today? If not, cut.

## Name and domain

Offer five names: short, easy to say in the languages of the market, at most 30 characters (limit of Google Play), not a known brand. Check each: is the domain free (`whois`, or the registrar's search page), is there
an app with that name in Google Play, is it a registered mark in search results. The person picks and buys the domain; any registrar works.

The package name (`com.company.product`) is for ever once published. Use the reversed domain: `tidy.app` → `app.tidy.android`.

**Done when** the person said yes to the page and the name.
