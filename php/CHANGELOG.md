# Change log

All notable changes to this project will be documented in this file.

## Unreleased

- A Cookie header that Swoole passes as an array (HTTP/2 can split it) is read in full: its values are joined with `; `. Before, every cookie was dropped and a new `_fbp` was minted on each request. A `QUERY_STRING` passed as an array uses its first value.
- `processRequest` called with an array Host, Referer or X-Forwarded-For uses its first value, or `null` when that is not a string, instead of throwing a `TypeError`.
- The referer's `fbclid` is read the way Client JS reads it: the first `fbclid` after any `?`, `#` or `&`. A hash-route Referer (`https://x.com/#/p?fbclid=X`) now gives the click ID, and a Referer that `parse_url()` rejects no longer loses it.

## v1.3.3

- DOB normalization drops impossible calendar dates (for example `02-31-1999` or `02-29-2023`) instead of normalizing them; the day must exist in the given month and year.
- Accept `_fbc` and `_fbp` cookies whose appendix is any 8 characters, as Client JS, the other server SDKs and Meta's cookie parser do ([#45](https://github.com/facebook/capi-param-builder/issues/45)). v1.3.2 rejected these cookies, so the server dropped click IDs the browser kept. `_fbi` appendix validation is unchanged.
- Ignore an `fbclid` value with a malformed percent-escape or invalid UTF-8, as Client JS does. Before, the FBC could carry bytes that `json_encode()` rejects. A cookie value that does not decode to valid UTF-8 is kept raw, as Client JS reads it, and an `_fbc` / `_fbp` that is not a valid UTF-8 string (for example from an already-decoded `$_COOKIE`) is rejected.
- Accept `fbclid=0`, which Client JS also accepts ([#45](https://github.com/facebook/capi-param-builder/issues/45)). The examples now call `processRequestFromContext`, because `$_GET` has already dropped all but the last repeated `fbclid`.
- Without a domain list or resolver, a host directly under a listed country-code second-level suffix now resolves to the host itself: `example.co.uk` and `example.com.au` get the cookie domain `example.co.uk` / `example.com.au` instead of `co.uk` / `com.au`, which browsers reject. Other hosts still resolve one level down, which can itself be a public suffix (`myblog.github.io` resolves to `github.io`); pass a domain list to avoid this.
- Resolve ambiguous click-ID inputs the same way as Client JS ([#45](https://github.com/facebook/capi-param-builder/issues/45)): the first `fbclid` query parameter and the first `_fbc` cookie win, array-style parameters such as `fbclid[0]` are ignored instead of becoming the string `Array`, and `_fbc` / `_fbp` cookies must have the `fb.<digits>.<digits>.<payload>` structure.
- Apply the Meta Pixel's click-ID rules, which Client JS also follows ([#45](https://github.com/facebook/capi-param-builder/issues/45)):
  - A click ID counts only if it is made of letters, digits, `_`, `.`, `~` and `-`. Any other value is ignored, and the referer's `fbclid` is used instead.
  - Dots in a click ID are stored as `__DOT__`, as the Pixel stores them, so the Pixel and the SDK no longer see different click IDs in the same `_fbc`.
  - For a click ID longer than 500 characters, there is no FBC at all: `getFbc()` returns `null`, even when an `_fbc` cookie exists, and no `_fbc` cookie is set.
- When the request carries several `_fbp` cookies, the first well-formed one is used ([#45](https://github.com/facebook/capi-param-builder/issues/45)). A malformed `_fbp` listed first (for example one with a 9-character appendix or an empty payload, written by another tool) made the SDK mint a new `_fbp` and set it on the site's domain, which replaced the valid browser ID; the malformed cookie stayed first, so this repeated on every request. A new `_fbp` is now minted only when none is well-formed. `_fbc` still uses the first cookie, as Client JS and the Meta Pixel do. `$_COOKIE` keeps only the first `_fbp`, so this needs the raw Cookie header, which `processRequestFromContext` reads.
- The SDK no longer needs the `ctype` extension, which `composer.json` does not require: on PHP builds without it (for example Alpine's `php83` without `php83-ctype`, or `php -n`), any request with an `_fbc` or `_fbp` cookie threw `Call to undefined function FacebookAds\ctype_digit()`.
- Invalid UTF-8 in the Host, Referer or request URI is replaced with U+FFFD in `getReferrerUrl()`, `getEventSourceUrl()` and the cookie domain, so `json_encode` of the results no longer fails.
- An IPv4-mapped request address (`::ffff:a.b.c.d`) is read as IPv4.
- A header the visitor sends twice and the server passes on as an array (Swoole, which Laravel Octane uses, does this for `Referer` and `X-Forwarded-For`) no longer makes `processRequestFromContext` throw a `TypeError`; its first value is used.

## v1.3.2

- Fixed PHP cookie domain resolution for apex and subdomain hosts under multi-label public suffixes (for example, `example.co.uk` and `www.example.co.uk`), so cookies are scoped to `example.co.uk` instead of the invalid public suffix `co.uk`.
- Recover client IP addresses from `_fbi` cookies containing repeated appendix values.
- Reject malformed V2 appendices instead of treating arbitrary eight-character suffixes as valid.
- Include all SDK classes in the Packagist-facing Composer autoloader.

## v1.3.1
- Adding support for taking request context as input to the SDK.
- Adding support to get referrer url and event source url from the SDK.

## v1.2.1
- Improve the is_new flag with more breakdown on net new and modified new option.

## v1.2.0
- Added support for client IPv6 address retrival and customer information parameters normalization and hashing.

## v1.1.0
- Improve appendix to include current SDK version, is_new flag.

## v1.0.2
- ParamsConfig optimization with duplication check and remove unused leading underscore.

## v1.0.1
- Bug fix: Add validation check for null queries in referrer URL.

## v1.0.0

- Initial supports `fbc` and `fbp` for Conversion API(CAPI) events.
