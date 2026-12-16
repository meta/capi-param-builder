# Change log

All notable changes to this project will be documented in this file.

## Unreleased

- Resolve ambiguous click-ID inputs the same way as Client JS, PHP and Node ([#45](https://github.com/facebook/capi-param-builder/issues/45)):
  - An empty `fbclid` (`?fbclid=`, `?fbclid=&fbclid=B`) is no longer turned into the malformed FBC `fb.<i>.<time>..<appendix>`. It counts as absent, so the referer's `fbclid` is used instead.
  - The first `_fbc` cookie in the Cookie header wins (it used to be the last).
  - `_fbc` / `_fbp` cookies must have the `fb.<digits>.<digits>.<payload>` structure.
  - For the referer, the first `fbclid` wins even when it is empty.
  - Multi-value query mappings passed to `process_request` give their first value: Django `QueryDict`, Werkzeug `MultiDict` and Starlette `QueryParams` (`getlist`), and aiohttp `MultiDictProxy` and WebOb `MultiDict` (`getall`). Any other `Mapping` is accepted, not only `dict`.
  - An `fbclid` with a malformed percent-escape or invalid UTF-8 is ignored instead of being decoded leniently.
  - A malformed Referer header no longer raises `ValueError` from `urlparse`.
  - The example server uses `process_request_from_context`. `SimpleCookie` kept the last same-name cookie and dropped every cookie when one name was invalid.
- Apply the Meta Pixel's click-ID rules, which Client JS also follows ([#45](https://github.com/facebook/capi-param-builder/issues/45)):
  - A click ID counts only if it is made of letters, digits, `_`, `.`, `~` and `-`. Any other value is ignored, and the referer's `fbclid` is used instead.
  - Dots in a click ID are stored as `__DOT__`, as the Pixel stores them, so the Pixel and the SDK no longer see different click IDs in the same `_fbc`.
  - For a click ID longer than 500 characters, there is no FBC at all: `get_fbc()` returns `None`, even when an `_fbc` cookie exists, and no `_fbc` cookie is set.
- When the request carries several `_fbp` cookies, the first well-formed one is used ([#45](https://github.com/facebook/capi-param-builder/issues/45)). A malformed `_fbp` listed first (for example one with a 9-character appendix or an empty payload, written by another tool) made the SDK mint a new `_fbp` and set it on the site's domain, which replaced the valid browser ID; the malformed cookie stayed first, so this repeated on every request. A new `_fbp` is now minted only when none is well-formed. `_fbc` still uses the first cookie, as Client JS and the Meta Pixel do.
- Without `REQUEST_URI`, the event source URL percent-encodes `SCRIPT_NAME` + `PATH_INFO` again (PEP 3333 latin-1 bytes), so non-ASCII paths are no longer garbled and an encoded `?` stays in the path.
- The referer's `fbclid` is read the way Client JS reads it: the first `fbclid` after any `?`, `#` or `&`. A hash-route Referer (`https://x.com/#/p?fbclid=X`) now gives the click ID.
- An `fbclid` holding a raw invalid UTF-8 byte in an ASGI `query_string` (`b"fbclid=a\xffb"`) is ignored, as in WSGI. Before, the byte was dropped and the click ID `ab` was used.
- Without a domain list or resolver, a host directly under a listed country-code second-level suffix now resolves to the host itself: `example.co.uk` and `example.com.au` get the cookie domain `example.co.uk` / `example.com.au` instead of `co.uk` / `com.au`, which browsers reject. The suffix table is the PHP SDK's.
- A Host with a trailing dot (`example.co.uk.`) is read without it, as the PHP SDK reads it, and so is a domain list entry. Before, `example.co.uk.` got the cookie domain `co.uk.`, which browsers reject, so a new `_fbp` was minted on every request.
- An IPv4 Host (`127.0.0.1:8080`) gets the cookie domain `127.0.0.1`, as in the other SDKs. Before, it got `[127.0.0.1]`, which browsers reject, so a new `_fbp` was minted on every request. IPv6 hosts are still bracketed once (`[::1]`).

## v1.3.2

- Added Python package license metadata and included the license in distribution archives.

## v1.3.0
- Adding support for taking request context as input to the SDK.
- Adding support to get referrer url and event source url from the SDK.

## v1.1.2
Improve the is_new flag with more breakdown on net new and modified new option.

## v1.1.1

Bug fix for the version number in appendix. After upload to pypi, the setup
version number can't be read from main module. Move it out to a separate file.

## v1.1.0

Improve appendix for metrics and analysis. Including current version number,
is_new flag and language token. Change is backward compatible with existing
language token appendix.

## v1.0.1

Minor improvements on paramConfig

## V1.0.0

- Initial supports `fbc` and `fbp` for Conversion API(CAPI) events.
