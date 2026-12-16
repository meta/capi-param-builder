# Change log

All notable changes to this project will be documented in this file.

## Unreleased

- DOB normalization drops impossible calendar dates (for example `02-31-1999` or `02-29-2023`) instead of normalizing them; the day must exist in the given month and year.
- Accept `_fbc` and `_fbp` cookies whose appendix is any 8 characters, as Client JS, the other server SDKs and Meta's cookie parser do ([#45](https://github.com/facebook/capi-param-builder/issues/45)). v1.3.2 rejected these cookies, so the server dropped click IDs the browser kept. `_fbi` appendix validation is unchanged.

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
