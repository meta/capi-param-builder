/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const PlainDataObject = require('../model/PlainDataObject');
const { isWellFormedPixelCookie } = require('./PixelCookieUtil');

/**
 * Helper: Safe Splitter for parsing cookie strings.
 *
 * Splits each pair on the FIRST `=` only, so values containing literal `=`
 * (e.g. base64 padding in `_fbc=fb.1.123.YWJjZA==`) are preserved intact.
 * A key or value that fails to decode is kept raw, as Client JS reads it, so
 * it still claims its name and a later same-name cookie cannot take over.
 *
 * @param {string} str - The string to parse
 * @param {string} delimiter - The delimiter to split on
 * @returns {Object.<string, string>} - The parsed key-value pairs
 */
function decodeOrRaw(value) {
  try {
    return decodeURIComponent(value);
  } catch (e) {
    return value;
  }
}

const FBP_NAME = '_fbp';

// A hand-built or third-party request object can hold a header as an array
// of its values. Use the first one, as the PHP SDK does for Swoole.
function firstHeaderValue(value) {
  if (!Array.isArray(value)) {
    return value;
  }
  return typeof value[0] === 'string' ? value[0] : undefined;
}

// The Cookie header can arrive as an array too (HTTP/2 may split it): every
// value counts, so join them as one header.
function joinCookieHeader(value) {
  if (!Array.isArray(value)) {
    return value;
  }
  return value.filter((v) => typeof v === 'string').join('; ');
}

function strToMap(str, delimiter) {
  const acc = {};
  for (const pair of str.split(delimiter)) {
    const eq = pair.indexOf('=');
    if (eq <= 0) {
      // Skip malformed pairs (no `=`) and pairs with empty key.
      continue;
    }
    const key = decodeOrRaw(pair.substring(0, eq).trim());
    const value = decodeOrRaw(pair.substring(eq + 1).trim());
    // First occurrence wins, as in Client JS and browsers' own ordering of
    // same-name cookies (most specific Path, then oldest, first). For `_fbp`,
    // the first well-formed one wins: a malformed `_fbp` listed first would
    // otherwise make ParamBuilder mint a new one, which then replaces the
    // valid cookie on every request.
    if (!Object.prototype.hasOwnProperty.call(acc, key) ||
      (key === FBP_NAME && !isWellFormedPixelCookie(acc[key]) && isWellFormedPixelCookie(value))) {
      acc[key] = value;
    }
  }
  return acc;
}

/**
 * Helper: Parse query parameters from a URL path the way Client JS reads
 * them: the first occurrence of a key wins, keys are kept literally (no
 * `a[0]` arrays) and `+` decodes to a space. A value that fails to decode
 * still claims its key (as an empty string), so a later duplicate cannot
 * take its place.
 * @param {string} path - The URL path (e.g., "/page?id=123")
 * @returns {Object.<string, string>}
 */
function parseQueryString(path) {
  const params = new Map();
  const start = path.indexOf('?');
  if (start < 0) {
    return {};
  }
  let query = path.substring(start + 1);
  const hash = query.indexOf('#');
  if (hash >= 0) {
    query = query.substring(0, hash);
  }
  const decode = (s) => decodeURIComponent(s.replace(/\+/g, ' '));
  for (const pair of query.split('&')) {
    const eq = pair.indexOf('=');
    let key;
    try {
      key = decode(eq < 0 ? pair : pair.substring(0, eq));
    } catch (e) {
      continue;
    }
    if (key === '' || params.has(key)) {
      continue;
    }
    let value = '';
    try {
      value = decode(eq < 0 ? '' : pair.substring(eq + 1));
    } catch (e) {
      // Keep the key with an empty value.
    }
    params.set(key, value);
  }
  return Object.fromEntries(params);
}

/**
 * The first `name` parameter Client JS would read from a full URL, as
 * `{[name]: value}`, or `{}`: a parameter starts after any `?`, `#` or `&`, so
 * a hash route (`#/p?fbclid=X`) and `?a=1?fbclid=X` count. A key runs to `=`,
 * `&`, `#` or the end; one that runs into a `?` holds that `?`. Keys and
 * values decode as in parseQueryString. Linear in the URL length.
 * @param {string} url - A full URL, such as a Referer header
 * @param {string} name - The parameter name, in ASCII
 * @returns {Object.<string, string>}
 */
const NON_ASCII_OR_MALFORMED_ESCAPE = /%(?![0-7][0-9A-Fa-f])/;

function firstUrlParam(url, name) {
  const keyPattern = /[?#&]([^?#&=]*)(=?)/g;
  let match;
  while ((match = keyPattern.exec(url)) !== null) {
    const end = keyPattern.lastIndex;
    const hasValue = match[2] === '=';
    if (!hasValue && url[end] === '?') {
      continue;
    }
    // Skip, without decoding (which throws on a malformed escape), a key that
    // cannot decode to the ASCII `name`: one shorter than it, longer than
    // three times it, or holding a malformed or non-ASCII `%` escape.
    if (
      match[1].length < name.length ||
      match[1].length > 3 * name.length ||
      NON_ASCII_OR_MALFORMED_ESCAPE.test(match[1])
    ) {
      continue;
    }
    const key = parseQueryString(`?${match[1]}`);
    if (!Object.prototype.hasOwnProperty.call(key, name)) {
      continue;
    }
    if (!hasValue) {
      return key;
    }
    let stop = url.length;
    for (const c of ['&', '#']) {
      const i = url.indexOf(c, end);
      if (i >= 0 && i < stop) {
        stop = i;
      }
    }
    return parseQueryString(`?${match[1]}=${url.substring(end, stop)}`);
  }
  return {};
}

/**
 * Universal Request Context Adaptor for Node.js
 * Extracts request data from various Node.js HTTP request objects.
 */
class RequestContextAdaptor {
  /**
   * Extracts request data from a Node.js HTTP request object.
   * Supports native http.IncomingMessage and common framework wrappers (Express, Fastify, etc.)
   *
   * @param {Object|null} req - The HTTP request object
   * @returns {PlainDataObject} - The extracted request data
   */
  static extract(req = null) {
    // 1. Initialize Defaults (matching PlainDataObject types)
    let host = '';
    let query_params = {};
    let cookies = {};
    let referer = null;
    let x_forwarded_for = null;
    let remote_address = null;
    let scheme = null;
    let request_uri = null;

    if (!req) {
      return new PlainDataObject(
        host,
        query_params,
        cookies,
        referer,
        x_forwarded_for,
        remote_address,
        scheme,
        request_uri
      );
    }

    try {
      // 2. Drill down to native request safely (Unwraps Wrappers)
      const request = req.req || req.raw || req;
      const headers = request.headers || {};
      const header = (name) => firstHeaderValue(headers[name]);
      const cookie_header = joinCookieHeader(headers['cookie']);

      // Host. HTTP/2 requests may only provide `:authority` (Node's http2
      // server does not synthesize a `host` header), so fall back to it.
      host = header('host') || header(':authority') || '';

      // Referer & XFF
      referer = header('referer') || header('referrer') || null;
      x_forwarded_for = header('x-forwarded-for') || null;

      // Remote Address (Socket check)
      if (request.socket && request.socket.remoteAddress) {
        remote_address = request.socket.remoteAddress;
      }

      // Query Params. Parse the raw URL first: framework parsers (Express
      // `qs`, Fastify / Node `querystring`) turn `fbclid=A&fbclid=B` and
      // `fbclid[0]=B` into arrays, while Client JS uses the first literal
      // `fbclid`. Fall back to the framework object only when the URL has
      // no query string. Reject arrays: `typeof [] === 'object'` in JS.
      const raw_url = typeof req.originalUrl === 'string' ? req.originalUrl : request.url;
      const has_framework_query =
        req.query && typeof req.query === 'object' && !Array.isArray(req.query);
      if (typeof raw_url === 'string' && (raw_url.includes('?') || !has_framework_query)) {
        query_params = parseQueryString(raw_url);
      } else if (has_framework_query) {
        query_params = req.query;
      }

      // Cookies (Try framework first, then fallback to manual). Same
      // array-rejection rationale as above. A cookie jar from the `cookies`
      // package (Cookies.express(), Koa's ctx.cookies) holds no values, only
      // get()/set(), so read the Cookie header for it.
      if (req.cookies && typeof req.cookies === 'object' && !Array.isArray(req.cookies) &&
          typeof req.cookies.get !== 'function') {
        cookies = req.cookies;
        // `req.cookies` keeps one value per name. If its `_fbp` is malformed,
        // a well-formed one may follow it in the raw header.
        if (cookie_header && !isWellFormedPixelCookie(cookies[FBP_NAME])) {
          const fbp = strToMap(cookie_header, ';')[FBP_NAME];
          if (isWellFormedPixelCookie(fbp)) {
            cookies = { ...cookies, [FBP_NAME]: fbp };
          }
        }
      } else if (cookie_header) {
        cookies = strToMap(cookie_header, ';');
      }

      // Scheme
      if (req.protocol) {
        scheme = req.protocol;
      } else {
        scheme = (request.socket && request.socket.encrypted) ? 'https' : 'http';
      }

      // Request URI
      request_uri = req.originalUrl || request.url || null;

    } catch (e) {
      // Silently ignore exceptions and return the object with default values
    }

    // 3. Return the Data Object
    return new PlainDataObject(
      host,
      query_params,
      cookies,
      referer,
      x_forwarded_for,
      remote_address,
      scheme,
      request_uri
    );
  }
}

RequestContextAdaptor.parseQueryString = parseQueryString;
RequestContextAdaptor.firstUrlParam = firstUrlParam;

module.exports = RequestContextAdaptor;
