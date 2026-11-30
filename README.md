# A Verse For You

Pay $1 to dedicate a Bible verse to someone. Site is the `gh-pages` branch (or the GitHub Pages artifact from `site/`). Data lives in `dedications.json` on `main`, written by `.github/workflows/sync.yml`.

Live: https://simpbros.github.io/a-verse-for-you/

## How a dedication gets on the wall
1. Buyer pays $1 (or more, via quantity) through the Stripe Payment Link and submits:
   - `honoree` — name, max 30 characters
   - `verseref` — a reference from the curated list in `verses.json`
   - `note` — optional, max 80 characters
2. Every 10 minutes the sync workflow lists paid Checkout Sessions for that Payment Link, runs each dedication through `moderation.py` (profanity, slurs, links/handles, impersonation, and hateful or mocking use of scripture; verse must be on the list), and commits `dedications.json` if anything changed.
3. The site reads `dedications.json` from raw.githubusercontent.com and refreshes every 2 minutes.
4. Failed dedications are held: only a count is public. The Actions log lists held session IDs and the reason. Look the payment up in Stripe, then edit `overrides.json`:
   `{"approve": {"cs_live_...": {"n": "Name", "v": "Psalm 23:1", "note": ""}}, "block": ["cs_live_..."]}`

## Setup (one time)
Do this on a **new, standalone Stripe account** named for A Verse For You. Do not use the Curbside or Replied Stripe accounts — those names would show on the buyer's card statement.

Until that account exists, `config.js` `paymentLink` stays empty and the button reads **Opens soon**.

- Product: "A Verse For You dedication", price `unit_amount` 100 usd, one-time.
- Payment Link: line item quantity 1, `adjustable_quantity` enabled, min 1, max 25.
- Custom fields:
  - key `honoree`, label "In honor of / for (max 30)", type text, min 1, max 30
  - key `verseref`, label "Verse (e.g. Psalm 23:1)", type text, min 3, max 40
  - key `note`, label "Optional note (max 80)", type text, optional, max 80
- After completion: redirect to `https://simpbros.github.io/a-verse-for-you/thanks.html`
- Custom submit text: "Novelty keepsake: $1 dedicates a Bible verse. Not a donation. Non-refundable."
- Terms of service required; Terms URL `https://simpbros.github.io/a-verse-for-you/terms.html` in the account public details.
- Statement descriptor: VERSE FOR YOU
- Repo secret `STRIPE_KEY`: a Stripe **restricted** key with only *Checkout Sessions: Read*.
- Repo variable `PAYMENT_LINK_ID`: the `plink_...` id.
- In `gh-pages` `config.js`, set `paymentLink` to the `https://buy.stripe.com/...` URL. Optional: set `contact` to the public email once you have one.

Fees are about 2.9% + 30¢ per checkout, so a single $1 nets about $0.67. Quantity helps the margin ($10 nets about $9.41).

Until the secret is set, the workflow exits without changes. GitHub pauses scheduled workflows after 60 days with no repo activity; any commit re-arms it.

Scripture on the site is from the Berean Standard Bible (BSB), public domain, bundled in `verses.json` / `verses.js`.
