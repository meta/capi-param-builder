/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */
// The Meta Pixel takes a click ID only if it matches this pattern.
const VALID_PARAM_PATTERN = /^[\w.~-]+$/;

function getURLParameter(url, parameter) {
  const regex = new RegExp(
    '[?#&]' + parameter.replace(/[\[\]]/g, '\\$&') + '(=([^&#]*)|&|#|$)'
  );
  const results = regex.exec(url);
  if (!results) return null;
  if (!results[2]) return '';
  try {
    return decodeURIComponent(results[2].replace(/\+/g, ' '));
  } catch (e) {
    // A malformed escape (e.g. a truncated `%E0`) counts as empty, so it
    // cannot stop cookie and IP collection.
    return '';
  }
}

function getURLParametersFromUrlList(urlList, parameter) {
  for (const url of urlList) {
    const urlParameter = getURLParameter(url, parameter);
    // A value outside the pattern counts as absent, as an empty one does, so
    // the next URL is tried.
    if (urlParameter && VALID_PARAM_PATTERN.test(urlParameter)) {
      return urlParameter;
    }
  }
  return null;
}

export { getURLParameter, getURLParametersFromUrlList };
