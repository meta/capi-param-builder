/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */
import {
  CLICKTHROUGH_COOKIE_NAME,
  DOMAIN_SCOPED_BROWSER_ID_COOKIE_NAME,
  IP_COOKIE_NAME,
} from '../model/constants.js';
import { readCookieRaw, readFirstValidCookieRaw } from './cookieUtil.js';
import { cookieUnpack } from '../model/cookies.js';

function getFbc() {
  const fbc = readCookieRaw(CLICKTHROUGH_COOKIE_NAME);
  return fbc;
}

// '' when the first `_fbc` cookie is missing or malformed, as the server SDKs
// return null for it.
function getValidFbc() {
  const fbc = readCookieRaw(CLICKTHROUGH_COOKIE_NAME);
  return fbc !== '' && cookieUnpack(fbc) != null ? fbc : '';
}

// The `_fbc` the last processAndCollectAllParams call built from its URL, set
// before its first await. Reading the cookie back can return the previous
// click ID: an older host-only `_fbc` is listed first and shadows the cookie
// just written.
let collectedFbc = null;

function setCollectedFbc(url, fbc) {
  collectedFbc = { url, fbc };
}

// The `_fbc` processAndCollectAllParams built for url, or null when it built
// none (no click ID in the URL) or has not run for url.
function getCollectedFbc(url) {
  return collectedFbc !== null && collectedFbc.url === url
    ? collectedFbc.fbc
    : null;
}

// The first `_fbp` cookie that parses, or '' when none does, as the server
// SDKs return null for a malformed one.
function getFbp() {
  return readFirstValidCookieRaw(DOMAIN_SCOPED_BROWSER_ID_COOKIE_NAME);
}

function getClientIpAddress() {
  const fbi = readCookieRaw(IP_COOKIE_NAME);
  return fbi;
}

export {
  getFbc,
  getValidFbc,
  setCollectedFbc,
  getCollectedFbc,
  getFbp,
  getClientIpAddress,
};
