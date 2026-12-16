# CHANGELOG

All notable changes to this project will be documented in this file.

## Unreleased

- Resolve ambiguous click-ID inputs the same way as Client JS, PHP and Node ([#45](https://github.com/facebook/capi-param-builder/issues/45)):
  - A repeated referrer `fbclid` (`?fbclid=A&fbclid=B`) gives `A` instead of the concatenated click ID `AB`.
  - Referrers with characters `java.net.URI` rejects but browsers send unescaped (such as `|`, `^`, `{`) no longer lose their `fbclid`.
  - An empty page `fbclid` counts as absent, so the referrer's `fbclid` is used instead.
  - The first `_fbc` cookie wins, both in the Cookie header and in Servlet `getCookies()` (it used to be the last). A header cookie that fails to decode is kept raw instead of being dropped or getting replacement characters.
  - `_fbc` / `_fbp` cookies must have the `fb.<digits>.<digits>.<payload>` structure. `fb.1.123.abc.` (trailing dot) is now rejected instead of being treated as a cookie without an appendix.
  - An `fbclid` with a malformed percent-escape or invalid UTF-8 is ignored instead of being decoded with replacement characters.
  - The Spring Boot examples use `processRequestFromContext`. They copied cookies into a `HashMap`, where the last same-name cookie won.
- Apply the Meta Pixel's click-ID rules, which Client JS also follows ([#45](https://github.com/facebook/capi-param-builder/issues/45)):
  - A click ID counts only if it is made of letters, digits, `_`, `.`, `~` and `-`. Any other value is ignored, and the referrer's `fbclid` is used instead.
  - Dots in a click ID are stored as `__DOT__`, as the Pixel stores them, so the Pixel and the SDK no longer see different click IDs in the same `_fbc`.
  - For a click ID longer than 500 characters, there is no FBC at all: `getFbc()` returns `null`, even when an `_fbc` cookie exists, and no `_fbc` cookie is set.
- When the request carries several `_fbp` cookies, the first well-formed one is used ([#45](https://github.com/facebook/capi-param-builder/issues/45)). A malformed `_fbp` listed first (for example one with a 9-character appendix or an empty payload, written by another tool) made the SDK mint a new `_fbp` and set it on the site's domain, which replaced the valid browser ID; the malformed cookie stayed first, so this repeated on every request. A new `_fbp` is now minted only when none is well-formed. `_fbc` still uses the first cookie, as Client JS and the Meta Pixel do. This applies to the Cookie header, Servlet `getCookies()` and WebFlux `getCookies()`.
- `processRequestFromContext` now reads Host, Referer and other request values from non-public request wrappers that override public methods, such as Spring Security's firewalled requests (`StrictHttpFirewall` in Servlet apps, `StrictServerWebExchangeFirewall` in WebFlux). Before, those values were silently dropped, so `getEventSourceUrl()` and `getReferrerUrl()` returned `null` and cookies were set without a domain.
- An empty Host, or one that holds only a port, no longer writes a line to `System.err` on every request, and a port-only Host (`:80`) no longer throws `StringIndexOutOfBoundsException` from `processRequest`.
- A referrer whose query string sits in a hash route (`https://x.com/#/p?fbclid=X`) now gives the click ID, as Client JS reads it.
- The referrer's `fbclid` is the first one after any `?`, `#` or `&`, as Client JS reads it, so `https://x.com/?a=1?fbclid=X` (a malformed URL browsers do send) and `https://x.com/#fbclid=X` now give the click ID too. The scan is linear in the referrer's length.
- Without a domain list or resolver, a host directly under a listed country-code second-level suffix now resolves to the host itself: `example.co.uk` and `example.com.au` get the cookie domain `example.co.uk` / `example.com.au` instead of `co.uk` / `com.au`, which browsers reject. The suffix table is the PHP SDK's.
- A Host with a trailing dot (`example.co.uk.`) is read without it, as the PHP SDK reads it, and so is a domain list entry. Before, `example.co.uk.` got the cookie domain `co.uk.`, which browsers reject, so a new `_fbp` was minted on every request.

## v1.3.0
- Adding support for taking request context as input to the SDK.
- Adding support to get referrer url and event source url from the SDK.

## v1.1.1
- Improve the is_new flag with more breakdown on net new and modified new option.

## v1.1.0
- Improve existing appendix to include current version number, is_new flag, and langauge token.

## v1.0.3
- Improve paramConfigs quality by removing leading separator and add duplication check

## v1.0.2
- Modify existing APIs for source code to compatible with Java 8.

## v1.0.1
- Add explicit support for Java 8.

## v1.0.0

- Add support for new params: `fbp`, `fbc` for CAPI events.
