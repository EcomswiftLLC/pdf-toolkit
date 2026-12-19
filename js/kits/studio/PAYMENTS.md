# Design Studio payments (pay per export)

Designing is free. Every export needs a pass. Payment is Wix-native checkout on www.ecomswiftllc.com
(Wix Stores V3 + Wix Payments). No Stripe, no PayPal code, no secrets in this repo.

| SKU | Price (USD) | What it buys | Pass lifetime |
| --- | --- | --- | --- |
| `export` | 0.99 | one design (one project id), every format the tool offers | 24 hours |
| `logokit` | 3.99 | the logo kit for one logo (also covers `export` for that logo) | 7 days |

`logokit` is only sold for `free-logo-maker`. Tools: `free-logo-maker`, `free-flyer-maker`, `free-poster-maker`,
`meme-sticker-maker` (the editor's short names `logo`, `flyer`, `poster`, `sticker` are mapped by `gate.js`).

## Flow

1. Buyer presses Download. `startCheckout({sku, tool, projectId})` calls `GET /_functions/toolCheckout`.
2. The Wix backend writes a pending record, builds a Wix cart with ONE line item and returns the checkout URL
   plus a random token. `gate.js` saves `es-studio:pending` (design + token) and navigates to the checkout.
3. The buyer pays on the normal Wix checkout (card, Apple Pay, Google Pay, PayPal as the site offers).
4. Wix shows its Thank You page. Page code on that page (backend route `toolReturn`) sends a buyer who just paid for a
   design-studio order to `https://www.ecomswiftllc.com/online-tools/<tool>?tp=<token>`. Other orders are not touched.
5. On load `redeemReturn()` reads `?tp`, calls `GET /_functions/toolStatus?tp=<token>`, stores the pass
   (`es-studio:pass:<projectId>`), restores the saved design, removes `?tp` from the address bar and the editor
   starts the download. If the buyer lands on the tool page without `?tp` (back button, other tab) the pending token
   is checked instead, and the "Already paid? Restore" button calls the same function.

Why not a Wix redirect session: `postFlowUrl` / `thankYouPageUrl` only exist for Wix Headless (the API answers
"client Id does not seems to correspond to an headless oauth app"). Cart V2 has no post-payment callback, so the
Thank You page code is the verified way back (tested: paid order -> `/online-tools/free-logo-maker?tp=...`).

## Backend routes (Velo `backend/http-functions.js`, additive block, all names prefixed `tp`)

Source copy of the block: `studio-spec/tool-paywall-backend-block-2026-12-19.js` (not in this repo).
CORS: `Access-Control-Allow-Origin: https://www.ecomswiftllc.com`, `OPTIONS` answered, `Cache-Control: no-store`.
No emails, names or order ids are ever returned.

### `GET /_functions/toolCheckout?sku=export|logokit&tool=<slug>&pid=<projectId>`
- Strict input: `sku` in {export, logokit}; `tool` one of the four slugs; `pid` matches `^p_[a-z0-9]{6,24}$`;
  `logokit` only with `free-logo-maker`. Anything else: `400 {"error":"bad_request"}`.
- `200 {"url":"https://www.ecomswiftllc.com/checkout?checkoutId=<cartId>","token":"<guid>"}`.
- Failure while building the cart: `500 {"error":"checkout"}` (the half-made record is removed).

### `GET /_functions/toolStatus?tp=<token>`
- Missing/overlong `tp`: `400`. Not a GUID or not in the collection: `200 {"paid":false,"status":"unknown"}`.
- Not paid yet: `{"paid":false,"status":"pending"}`.
- Paid: `{"paid":true,"sku","tool","pid","paidAt","expires","claims"}` and `claims` goes up by one.
- More than 6 successful claims: `{"paid":false,"status":"exhausted"}` (unlocks nothing).
- Past `paidAt` + 24 h (export) or 7 d (logokit): `{"paid":false,"status":"expired"}`.
- "Paid" means the order behind the cart has `paymentStatus = PAID` and `status = APPROVED`. The order is found
  server-side by searching orders with `checkoutId = <cartId>` (Cart V2 sets the order's `checkoutId` to the cart id).
  The cart itself is not read, because an admin read of an open-access cart before the buyer opens it takes the
  cart over and the buyer would hit a login wall.

### `GET /_functions/toolReturn?orderId=<order guid>` (used only by the Thank You page code)
- `{}` unless the order is paid, was created in the last 2 hours and belongs to a ToolPasses record;
  then `{"go":"https://www.ecomswiftllc.com/online-tools/<tool>?tp=<token>"}`.

## CMS collection `ToolPasses` (Velo only: insert/update/remove/read = ADMIN, backend uses `suppressAuth`)

| Field | Meaning |
| --- | --- |
| `_id` | the pass token (random GUID) |
| `sku`, `tool`, `pid` | what was sold and for which design |
| `cartId` | Wix cart id = checkout id (links to the order's `checkoutId`) |
| `purchaseFlowId` | Wix purchase flow id (kept for support) |
| `orderId` | filled on the first successful status check |
| `createdAt`, `paidAt` | ISO dates; `paidAt` is the first time the server saw the order paid |
| `claims` | successful restores so far (limit 6) |
| `status` | `new` -> `pending` -> `paid` |

## What the buyer sees at checkout (verified live)
Line item `Logo export - Free Logo Maker download`, $0.99, lines "Includes: Every file format this tool offers for this
one design" and "Valid for: 24 hours, unlimited downloads of this design". Subtotal $0.99, tax $0.00, shipping none,
total $0.99. Other tools read `Flyer export - Free Flyer Maker download`, `Poster export - Free Poster Maker download`,
`Sticker export - Meme & Sticker Maker download`; the kit is `Logo Kit - Free Logo Maker brand package` at $3.99.
The order carries the note `Design Studio pass <first 8 characters of the token>`.

## Support: find a purchase
- Ask the buyer for the receipt email or order number. In the Wix dashboard open the order: the note shows
  `Design Studio pass xxxxxxxx`.
- Dashboard > CMS > `ToolPasses`: search the same 8 characters in `_id`. Check `status`, `paidAt`, `claims`, `orderId`.
- Buyer says "I paid but the download did not start": they open the tool page on the same device and press
  "Already paid? Restore". If the pass shows `claims = 6` (exhausted) or the device lost its record, set `claims`
  back to 0 in the CMS row (only if the order is really paid) and ask them to retry. If the 24 h / 7 d window has
  passed, edit `paidAt` to now only when we agreed to re-issue it.

## Refunds
Refund in the Wix dashboard (Orders > the order > Refund). **The pass is not revoked automatically**: a refund does
not change the `ToolPasses` row. Nothing re-checks `paymentStatus` once the pass is stored in the browser, and
`toolStatus` simply refuses new claims after a refund (`paymentStatus` becomes `FULLY_REFUNDED`, so it reads
"pending"). To cut access sooner set the row's `claims` to 6 (blocks restores) - an already stored browser pass
still works until it expires (at most 24 h, or 7 d for the kit).

## Known limits
- Passes live in the buyer's browser; exports are produced client side, so this is a payment gate for honest users,
  not DRM.
- Any 100% coupon the owner creates also unlocks a pass (the order is really paid at $0). Keep coupons limited.
- Anyone can call `toolCheckout`, which creates an unpaid cart and a `pending` row. Delete old `pending` rows
  occasionally. A cart that is never paid creates no order.
- The checkout shows the site's existing wording ("Your receipt and access are sent to this email", 10-day refund cover).
- Tests: `node --test studio-test/gate.test.mjs` (fake fetch, storage and location). Live backend was verified with
  $0 orders (100% temporary coupon, deleted after); a real card capture was not tested.
