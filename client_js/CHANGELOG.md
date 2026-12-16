# Change log

All notable changes to this project will be documented in this file.

## Unreleased

- Fixed pages that load MooTools 1.2 (or the 1.2 compatibility layer of later builds) freezing at the first `processAndCollectAllParams` call. Async functions now compile to native generators instead of Babel's regenerator runtime, which resumed `finally` blocks through `Function.prototype.bind`.
- DOB normalization drops impossible calendar dates (for example `02-31-1999` or `02-29-2023`) instead of normalizing them; the day must exist in the given month and year.
- Apply the Meta Pixel's click-ID rules ([#45](https://github.com/facebook/capi-param-builder/issues/45)):
  - A click ID outside the Pixel's character set (letters, digits, `_`, `.`, `~`, `-`) counts as absent, so the next URL (the referrer) is tried.
  - Dots in a click ID are stored as `__DOT__` in `_fbc`, as the Pixel stores them. Before, `fbclid=a.b` gave a six-part `_fbc` that no parser accepts.
  - For a click ID longer than 500 characters, `processAndCollectAllParams` returns an empty `_fbc` and `processAndCollectParams` none, even when an `_fbc` cookie exists, as the Pixel sends no fbc then. It used to return the existing cookie.
  - The in-app browser (Extended Browser Properties) click ID now also replaces a malformed `_fbc`, is not written when longer than 500 characters, and is not collected when the page's own click ID is over the limit.
- `processAndCollectAllParams` now returns the `_fbc` value built from the current request, as the server SDKs do. It used to read the cookie back, which returned the previous click ID when an older host-only `_fbc` cookie shadowed the one just written ([#45](https://github.com/facebook/capi-param-builder/issues/45)).
- `processAndCollectAllParams` and `getFbc` return an empty string for a malformed `_fbc` cookie instead of the raw value, matching the server SDKs, which return `null`.
- A malformed percent-escape in `fbclid` (for example a truncated `%E0`) is treated as an empty value instead of making `processAndCollectAllParams` reject with `URIError` before `_fbp` and `_fbi` are collected.
- `_fbc` / `_fbp` cookies whose subdomain index or creation time is not all digits (for example `fb.1x.<time>.<click id>`) are now rejected, as the server SDKs and Meta's cookie parser do, instead of being rewritten as valid cookies.
- A malformed `_fbp` listed first no longer hides a valid one ([#45](https://github.com/facebook/capi-param-builder/issues/45)). The SDK refreshes the first `_fbp` that parses and mints a new one only when none does; before, it minted a new browser ID on every page load and overwrote the valid cookie. `getFbp` and `processAndCollectAllParams` return that `_fbp`, or an empty string when none parses, as `getFbc` does for `_fbc` (they returned the first cookie as is). `_fbc` still uses the first cookie, as the Meta Pixel does.
- A new `_fbc` / `_fbp` counts as written only when that exact value reads back. Before, any existing cookie with the same name passed the check, so with only a malformed `_fbp` present the first attempt (refused by the browser for the public suffix, such as `.com`) counted as stored: the new browser ID was never saved and the next page load minted another.
- Fixed `processAndCollectAllParams` never resolving in the Android Facebook and Instagram in-app browsers when the browser has no click ID: its `properties://browser/clickID` lookup then answers 404, which left collection pending, so `getIpFn` never ran. The lookup now settles with no click ID on any non-2xx answer, an empty body or a network error.

## Version v1.3.3

- Fixed `window.clientParamBuilder` being left `undefined` when an AMD loader (e.g. RequireJS) is present on the page. The webpack UMD build now assigns the global and registers an AMD module that returns that same instance, so `<script src="...">` inclusion works whether or not an AMD loader is on the page.
- Encoded quote characters equivalently in normalization regular expressions so the production bundle can be mirrored byte-for-byte to the Connect static-resource pipeline.
- Made release builds reproducible by pinning and verifying the embedded build timestamp and bundle digest.
- Fixed email validation accepting a colon before a dot in the local part, for example `a:.b@example.com`. Such addresses are now rejected like other invalid emails.

## Version v1.3.2

- `getFbc` and `getClientIpAddress` now warn when called before `processAndCollectAllParams` resolves. Return values are unchanged.
- Fixed repeated appendix values in `_fbi` cookies when domain-scoped cookie writes require retries.

## Version v1.3.1
- Added `umdNamedDefine: true` to the webpack UMD output so the bundle emits a named `define('clientParamBuilder', [], ...)` instead of an anonymous `define([], ...)`. This prevents RequireJS (e.g. on Magento 2 checkout pages) from intercepting the anonymous module and breaking page JavaScript.

## Version v1.3.0
- Standardized on yarn as the sole package manager — removed all npm references
- Switched CI workflow from npm to yarn (`yarn install --frozen-lockfile`, `yarn test`, `yarn build`)
- Updated CD workflow title and debug logging for yarn
- Removed `package-lock.json` (redundant with `yarn.lock`)
- Updated README: removed npm install option, kept only `yarn add`
- Updated yarn prerequisite to recommend `corepack enable`

## Version v1.2.2
- Open sourced the SDK and published to yarn registry as `meta-capi-param-builder-clientjs`
- Added CI/CD GitHub Actions workflows for automated testing and publishing
- Added unit tests for `ipUtil` and `getClientIpAddress` (506 tests passing)
- Rewrote README with yarn install instructions and structured API docs
- Removed deprecated `clientParamsHelper` module
- Fixed `==` to `===` for strict equality
- Fixed prototype pollution vulnerability in `flatted` (CWE-1321)
- Resolved dependency vulnerabilities in `serialize-javascript` and `@tootallnate/once`

## Version v1.2.1
- Improve the is_new flag with more breakdown on net new and modified new option.

## Version v1.2.0
Added support for client IPv6 address retrival and customer information parameters normalization and hashing.

## Version v1.1.1
Bug fix for returned object from clientParamBuilder.processAndCollectParams and processAndCollectAllParams. Add underscore to align the naming convention with server side. After the fix, the key should contains underscore as ```_fbc``` and ```_fbp```.

## Version v1.1.0
Improve metrics by adding more details to existing params, including sdk version, is_new flag and language index. This helps analysis the keys handled by param builder.

## Updated

On Sep 3rd 2025, fix IAB IG version check bug.
