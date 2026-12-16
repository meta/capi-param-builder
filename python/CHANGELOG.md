# Change log

All notable changes to this project will be documented in this file.

## Unreleased

- Resolve ambiguous click-ID inputs the same way as Client JS, PHP and Node ([#45](https://github.com/facebook/capi-param-builder/issues/45)):
  - An empty `fbclid` (`?fbclid=`, `?fbclid=&fbclid=B`) is no longer turned into the malformed FBC `fb.<i>.<time>..<appendix>`. It counts as absent, so the referer's `fbclid` is used instead.
  - The first `_fbc` cookie in the Cookie header wins (it used to be the last).
  - `_fbc` / `_fbp` cookies must have the `fb.<digits>.<digits>.<payload>` structure.
  - For the referer, the first `fbclid` wins even when it is empty.
  - Multi-value query mappings passed to `process_request` give their first value: Django `QueryDict`, Werkzeug `MultiDict` and Starlette `QueryParams` (`getlist`), and aiohttp `MultiDictProxy` and WebOb `MultiDict` (`getall`). Any other `Mapping` is accepted, not only `dict`.
  - Click IDs longer than 500 UTF-16 code units (as Client JS counts them) are ignored.
  - An `fbclid` with a malformed percent-escape or invalid UTF-8 is ignored instead of being decoded leniently.
  - A malformed Referer header no longer raises `ValueError` from `urlparse`.
  - The example server uses `process_request_from_context`. `SimpleCookie` kept the last same-name cookie and dropped every cookie when one name was invalid.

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
