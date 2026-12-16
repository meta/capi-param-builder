# Change log

All notable changes to this project will be documented in this file.

## Unreleased

- Resolve ambiguous click-ID inputs the same way as Client JS, PHP and Node ([#45](https://github.com/facebook/capi-param-builder/issues/45)):
  - An empty `fbclid` (`?fbclid=`, `?fbclid=&fbclid=B`, `?fbclid`) is no longer turned into the malformed FBC `fb.<i>.<time>..<appendix>`. It counts as absent, so the referer's `fbclid` is used instead.
  - The first `_fbc` cookie in the Cookie header wins (it used to be the last). A cookie value that does not decode to valid UTF-8 is kept raw, as Client JS reads it, instead of having its bytes replaced.
  - `_fbc` / `_fbp` cookies must have the `fb.<digits>.<digits>.<payload>` structure. Trailing dots are no longer dropped before the check.
  - Nested values (from Rack's `fbclid[0]=…`) passed to `process_request` are ignored. Any Hash-like container is still accepted, including Rails `ActionController::Parameters`.
  - Click IDs longer than 500 UTF-16 code units (as Client JS counts them) are ignored.
  - An `fbclid` with a malformed percent-escape or invalid UTF-8 is ignored. Before, the FBC could carry invalid UTF-8, which `JSON.generate` rejects.
  - A malformed Referer header no longer raises `URI::InvalidURIError`.
  - The example app uses `process_request_from_context`. Sinatra's `params` and `request.cookies` keep the last of repeated values.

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
