/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const Constants = require('../model/Constants');

// Same rule as Client JS and Meta's `_fbc` parser. `_fbi` keeps the stricter
// ParamBuilder._validateAppendix(), which decides what is stripped from the IP.
function isAcceptedCookieAppendix(appendix_value) {
  return Constants.SUPPORTED_PARAM_BUILDER_LANGUAGES_TOKEN.includes(appendix_value) ||
    appendix_value.length === Constants.APPENDIX_LENGTH_V2;
}

/**
 * Whether a `_fbc` / `_fbp` value has the structure ParamBuilder accepts:
 * fb.<subdomain index>.<creation time>.<payload>[.<appendix>], as in Client JS
 * and Meta's cookie parser.
 * @param {*} value
 * @returns {boolean}
 */
function isWellFormedPixelCookie(value) {
  if (typeof value !== 'string') {
    return false;
  }
  const segments = value.split('.');
  if (segments.length < Constants.MIN_PAYLOAD_SPLIT_LENGTH ||
    segments.length > Constants.MAX_PAYLOAD_WITH_LANGUAGE_TOKEN_SPLIT_LENGTH) {
    return false;
  }
  if (segments[0] !== 'fb' ||
    !/^\d+$/.test(segments[1]) || // sub_domain_index
    !/^\d+$/.test(segments[2]) || // timestamp
    segments[3] === '') { // payload
    return false;
  }
  return segments.length === Constants.MIN_PAYLOAD_SPLIT_LENGTH ||
    isAcceptedCookieAppendix(segments[4]);
}

module.exports = { isWellFormedPixelCookie };
