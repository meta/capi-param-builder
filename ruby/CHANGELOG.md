# Change log

All notable changes to this project will be documented in this file.

## Unreleased

- Resolve ambiguous click-ID inputs the same way as Client JS, PHP and Node ([#45](https://github.com/facebook/capi-param-builder/issues/45)):
  - An empty `fbclid` (`?fbclid=`, `?fbclid=&fbclid=B`, `?fbclid`) is no longer turned into the malformed FBC `fb.<i>.<time>..<appendix>`. It counts as absent, so the referer's `fbclid` is used instead.
  - The first `_fbc` cookie in the Cookie header wins (it used to be the last). A cookie value that does not decode to valid UTF-8 is kept raw, as Client JS reads it, instead of having its bytes replaced.
  - `_fbc` / `_fbp` cookies must have the `fb.<digits>.<digits>.<payload>` structure. Trailing dots are no longer dropped before the check.
  - Nested values (from Rack's `fbclid[0]=…`) passed to `process_request` are ignored. Any Hash-like container is still accepted, including Rails `ActionController::Parameters`.
  - An `fbclid` with a malformed percent-escape or invalid UTF-8 is ignored. Before, the FBC could carry invalid UTF-8, which `JSON.generate` rejects.
  - A malformed Referer header no longer raises `URI::InvalidURIError`.
  - The example app uses `process_request_from_context`. Sinatra's `params` and `request.cookies` keep the last of repeated values.
- Apply the Meta Pixel's click-ID rules, which Client JS also follows ([#45](https://github.com/facebook/capi-param-builder/issues/45)):
  - A click ID counts only if it is made of letters, digits, `_`, `.`, `~` and `-`. Any other value is ignored, and the referer's `fbclid` is used instead.
  - Dots in a click ID are stored as `__DOT__`, as the Pixel stores them, so the Pixel and the SDK no longer see different click IDs in the same `_fbc`.
  - For a click ID longer than 500 characters, there is no FBC at all: `get_fbc` returns `nil`, even when an `_fbc` cookie exists, and no `_fbc` cookie is set.
- When the request carries several `_fbp` cookies, the first well-formed one is used ([#45](https://github.com/facebook/capi-param-builder/issues/45)). A malformed `_fbp` listed first (for example one with a 9-character appendix or an empty payload, written by another tool) made the SDK mint a new `_fbp` and set it on the site's domain, which replaced the valid browser ID; the malformed cookie stayed first, so this repeated on every request. A new `_fbp` is now minted only when none is well-formed. `_fbc` still uses the first cookie, as Client JS and the Meta Pixel do.
- Fixed request processing on Ruby 4.0, which removed `CGI.parse`: a request URL with a query string no longer drops the visitor's `_fbp` / `_fbc` cookies, and a referer with a query string (for example an `?fbclid=` landing page) no longer raises `NoMethodError`.
- The SDK no longer requires the `base64` gem, so it loads under Bundler on Ruby 3.4+ without adding `base64` to the Gemfile. Appendix values are unchanged.
- Invalid UTF-8 in the Host, Referer or request URI is replaced with U+FFFD, so the app's `JSON.generate` of the results no longer raises and loses the event. An `_fbc` / `_fbp` with invalid UTF-8 passed to `process_request` is ignored instead of raising `ArgumentError`.
- An absolute-form `REQUEST_URI` (`http://host/path?q`, as WEBrick sets it) no longer duplicates the scheme and host in the event source URL.
- A Host header that holds only a port (`:80`, `[]:443`) now uses subdomain index 0 and sets no cookie domain.
- `;` no longer separates query parameters, in the request URL or the Referer, as in Client JS and the other server SDKs: `?utm=1;fbclid=X` has no click ID. Ruby's `CGI.parse` split on `;` too.
- A Referer whose query string sits in a hash route (`https://x.com/#/p?fbclid=X`) now gives the click ID, as Client JS reads it.
- The referer's `fbclid` is the first one after any `?`, `#` or `&`, as Client JS reads it, so `https://x.com/?a=1?fbclid=X` (a malformed URL browsers do send) and `https://x.com/#fbclid=X` now give the click ID too. The scan is linear in the Referer's length.
- A Host with a trailing dot (`example.co.uk.`) is read without it, as the PHP SDK reads it, and so is a domain list entry. Before, `example.co.uk.` got the cookie domain `co.uk.`, which browsers reject, so a new `_fbp` was minted on every request, and a Host of `.` gave the malformed `fb.-1.…` `_fbp`.
- `get_fbc` and `get_fbp` return UTF-8, like the other returned values, when the `_fbc` / `_fbp` passed to `process_request` is a BINARY string. A non-ASCII value used to come back as ASCII-8BIT.

## v1.3.0
- Adding support for taking request context as input to the SDK.
- Adding support to get referrer url and event source url from the SDK.

## v1.1.1
- Improve the is_new flag with more breakdown on net new and modified new option.

## v1.1.0

### Improve
- Improve appendix information to include more details about SDK. Details include SDK version number, language token, is_new flag.

## v1.0.1

### Improve
- fbc_params_configs quality with duplication check and remove leading underscores.

## V1.0.0

### Add

- Initial supports `fbc` and `fbp` for Conversion API(CAPI) events.
