# Change log

All notable changes to this project will be documented in this file.

## Unreleased

- Export `RequestContextAdaptor` from the package entry point, with its type in `index.d.ts`. `RequestContextAdaptor.extract(req)` returns the `PlainDataObject` that `processRequestFromContext` reads, so callers that need the request's cookies, such as the Business SDK, no longer require `src/utils/RequestContextAdaptor` by path.
- DOB normalization drops impossible calendar dates (for example `02-31-1999` or `02-29-2023`) instead of normalizing them; the day must exist in the given month and year.
- Resolve ambiguous click-ID inputs the same way as Client JS ([#45](https://github.com/meta/capi-param-builder/issues/45)):
  - `processRequestFromContext` reads the query from the raw request URL, so the first `fbclid` wins and `fbclid[0]=…` is ignored. Before, it used Express's `req.query`, which turned `?fbclid=A&fbclid=B` into the click ID `A,B` and `?fbclid[a]=B` into `[object Object]`. Without Express it used `URLSearchParams`, where the last `fbclid` won.
  - Only a non-empty string counts as a click ID, so arrays and objects passed to `processRequest` are ignored.
  - The first `_fbc` cookie in the Cookie header wins (it used to be the last). A cookie that fails to decode is kept raw instead of being dropped, so it still counts as the first.
  - The framework's `req.query` is still used when the request URL has no query string.
  - An `fbclid` with a malformed percent-escape or invalid UTF-8 is ignored. The referer is parsed the same way as the request URL.
  - A malformed Referer header no longer makes `processRequest` throw.
  - The example server uses `processRequestFromContext`.
- Accept `_fbc` and `_fbp` cookies whose appendix is any 8 characters, as Client JS, the other server SDKs and Meta's cookie parser do ([#45](https://github.com/meta/capi-param-builder/issues/45)). v1.3.2 rejected these cookies, so the server dropped click IDs the browser kept. `_fbi` appendix validation is unchanged.
- Apply the Meta Pixel's click-ID rules, which Client JS also follows ([#45](https://github.com/meta/capi-param-builder/issues/45)):
  - A click ID counts only if it is made of letters, digits, `_`, `.`, `~` and `-`. Any other value is ignored, and the referer's `fbclid` is used instead.
  - Dots in a click ID are stored as `__DOT__`, as the Pixel stores them, so the Pixel and the SDK no longer see different click IDs in the same `_fbc`.
  - For a click ID longer than 500 characters, there is no FBC at all: `getFbc()` returns `null`, even when an `_fbc` cookie exists, and no `_fbc` cookie is set.
- When the request carries several `_fbp` cookies, the first well-formed one is used ([#45](https://github.com/meta/capi-param-builder/issues/45)). A malformed `_fbp` listed first (for example one with a 9-character appendix or an empty payload, written by another tool) made the SDK mint a new `_fbp` and set it on the site's domain, which replaced the valid browser ID; the malformed cookie stayed first, so this repeated on every request. A new `_fbp` is now minted only when none is well-formed. `_fbc` still uses the first cookie, as Client JS and the Meta Pixel do. When the framework provides `req.cookies`, which keeps one value per name, a malformed `_fbp` there is replaced by the first well-formed `_fbp` in the Cookie header.
- When `req.cookies` is a cookie jar with a `get()` method (the `cookies` package, Koa's `ctx.cookies`), the Cookie header is parsed instead of minting a new `_fbp` on every request.
- A Referer whose query string sits in a hash route (`https://x.com/#/p?fbclid=X`) now gives the click ID, as Client JS reads it.
- The referer's `fbclid` is the first one after any `?`, `#` or `&`, as Client JS reads it, so `https://x.com/?a=1?fbclid=X` (a malformed URL browsers do send) and `https://x.com/#fbclid=X` now give the click ID too. The scan is linear in the Referer's length.
- `processRequestFromContext` reads a header held as an array, as hand-built or third-party request objects can hold it: the first `Referer`, `Host` and `X-Forwarded-For` value is used, and every `Cookie` value is read. Before, an array Referer lost its click ID and an array Cookie dropped every cookie.
- Without a domain list or resolver, a host directly under a listed country-code second-level suffix now resolves to the host itself: `example.co.uk` and `example.com.au` get the cookie domain `example.co.uk` / `example.com.au` instead of `co.uk` / `com.au`, which browsers reject. The suffix table is the PHP SDK's.
- A Host with a trailing dot (`example.co.uk.`) is read without it, as the PHP SDK reads it, and so is a domain list entry. Before, `example.co.uk.` got the cookie domain `co.uk.`, which browsers reject, so a new `_fbp` was minted on every request.

## v1.3.2

- Recover client IP addresses from `_fbi` cookies containing repeated appendix values.
- Reject malformed V2 appendices instead of treating arbitrary eight-character suffixes as valid.

## v1.3.1
- Adding support for taking request context as input to the SDK.
- Adding support to get referrer url and event source url from the SDK.

## v1.2.1
- Improve the is_new flag with more breakdown on net new and modified new option.

## v1.2.0

### Added
- Added support for client IPv6 address retrival and customer information parameters normalization and hashing.

## v1.1.0

### Improve
- Improve appendix with more details: adding current SDK version number, is_new and language token.
- Minor improvement on paramConfig

## v1.0.2

### Added
Add typescript support for NodeJS library.

## v1.0.1

### Fixed

- Language token duplication for NodeJS library and Python library.
- Timestamp format.

## v1.0.0

### Added

- Initial support for `fbc` and `fbp` for CAPI events.
