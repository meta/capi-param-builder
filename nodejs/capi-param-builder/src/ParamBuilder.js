/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */
const FbcParamConfig = require('./model/FbcParamConfig');
const CookieSettings = require('./model/CookieSettings');
const Constants = require('./model/Constants');
const PlainDataObject = require('./model/PlainDataObject');
const RequestContextAdaptor = require('./utils/RequestContextAdaptor');
const net = require('net');
const { getNormalizedAndHashedPII } = require('./piiUtil/PIIUtil');
const { getAppendixInfo } = require('./utils/AppendixProvider');

class ParamBuilder {
  constructor(input_params) {
    this.fbc_param_configs = [
      new FbcParamConfig(Constants.FBCLID_STRING, '', Constants.CLICK_ID_STRING)
    ];

    if (Array.isArray(input_params)) {
      this.domain_list = [];
      for (const domain of input_params) {
        this.domain_list.push(this._extractHostFromHttpHost(domain));
      }
    } else if (typeof input_params === 'object') {
      this.etld_plus1_resolver = input_params;
    }

    // captured values
    this.fbc = null;
    this.fbp = null;
    this.fbi = null;
    this.referrerUrl = null;
    this.eventSourceUrl = null;

    // perf optimization - save etld+1
    this.host = null;
    this.etld_plus_1 = null;
    this.sub_domain_index = 0;
    // output cookies, an array of CookieSettings
    this.cookies_to_set = [];
    this.cookies_to_set_dict = {};
    // appendix info
    this.appendix_net_new = getAppendixInfo(Constants.APPENDIX_NET_NEW);
    this.appendix_modified_new = getAppendixInfo(Constants.APPENDIX_MODIFIED_NEW);
    this.appendix_no_change = getAppendixInfo(Constants.APPENDIX_NO_CHANGE);
  }

  _preprocessCookie(cookies, cookie_name) {
    if (!cookies || !cookies.hasOwnProperty(cookie_name) || !cookies[cookie_name]) {
      return null;
    }

    const cookie_value = cookies[cookie_name];
    const segments = cookie_value.split('.');
    if (!this._isValidSegmentCount(segments.length)) {
      return null;
    }
    if (segments.length === Constants.MAX_PAYLOAD_WITH_LANGUAGE_TOKEN_SPLIT_LENGTH) {
      if (!this._isAcceptedCookieAppendix(segments[segments.length - 1])) {
        return null;
      }
    }
    if (!this._validateCoreStructure(segments)) {
      return null;
    }
    if (segments.length === Constants.MIN_PAYLOAD_SPLIT_LENGTH) {
      return this._updateCookieWithLanguageToken(cookie_value, cookie_name);
    }
    return cookie_value;
  }

  _isValidSegmentCount(length) {
    return length >= Constants.MIN_PAYLOAD_SPLIT_LENGTH &&
      length <= Constants.MAX_PAYLOAD_WITH_LANGUAGE_TOKEN_SPLIT_LENGTH;
  }

  // Same rule as Client JS and Meta's `_fbc` parser. `_fbi` keeps the
  // stricter _validateAppendix(), which decides what is stripped from the IP.
  _isAcceptedCookieAppendix(appendix_value) {
    return Constants.SUPPORTED_PARAM_BUILDER_LANGUAGES_TOKEN.includes(appendix_value) ||
      appendix_value.length === Constants.APPENDIX_LENGTH_V2;
  }

  _validateAppendix(appendix_value) {
    const appendix_length = appendix_value.length;

    // Backward compatible V1 format: 2-character language token
    if (appendix_length === Constants.APPENDIX_LENGTH_V1) {
      return Constants.SUPPORTED_PARAM_BUILDER_LANGUAGES_TOKEN.includes(appendix_value);
    }

    // V2 format: 8-character appendix
    if (appendix_length === Constants.APPENDIX_LENGTH_V2) {
      if (!/^[A-Za-z0-9_-]+$/.test(appendix_value)) {
        return false;
      }

      const base64 = appendix_value.replace(/-/g, '+').replace(/_/g, '/');
      const decoded = Buffer.from(base64, 'base64');
      const languageIndex = decoded[1];
      return decoded.length === 6 &&
        decoded[0] === Constants.DEFAULT_FORMAT &&
        languageIndex >= 1 &&
        languageIndex <= Constants.SUPPORTED_PARAM_BUILDER_LANGUAGES_TOKEN.length;
    }
    return false;
  }

  _validateCoreStructure(segments) {
    return segments[0] === 'fb' &&
      this._isDigit(segments[1]) && // sub_domain_index
      this._isDigit(segments[2]) && // timestamp
      segments[3] && segments[3].length > 0; // payload
  }

  _updateCookieWithLanguageToken(cookie_value, cookie_name) {
    const updated_cookie_value = `${cookie_value}.${this.appendix_no_change}`;

    this.cookies_to_set_dict[cookie_name] = new CookieSettings(
      cookie_name,
      updated_cookie_value,
      Constants.DEFAULT_1PC_AGE,
      this.etld_plus_1
    );

    return updated_cookie_value;
  }

  _isDigit(str) {
    return /^\d+$/.test(str);
  }

  _buildParamConfigs(existing_payload, query, prefix, value) {
    const isClickID = query === Constants.FBCLID_STRING;
    const separator = isClickID ? '' : '_';

    // Prevent duplication
    if (!isClickID && existing_payload.includes(`${separator}${prefix}${separator}`)) {
      return existing_payload;
    }

    const newSegment = `${prefix}${separator}${value}`;
    return existing_payload !== '' ? `${existing_payload}${separator}${newSegment}` : newSegment;
  }

  // The Meta Pixel and Client JS take a click ID only if it matches this
  // pattern; anything else counts as absent, so the referer is tried next.
  // A framework parser can also hand over an array or object for
  // `fbclid=A&fbclid=B` or `fbclid[0]=B`, which never counts.
  _isValidClickId(value) {
    return typeof value === 'string' && /^[A-Za-z0-9_.~-]+$/.test(value);
  }

  processRequest(host, queries, cookies, referer = null, xForwardedFor = null, remoteAddress = null) {
    this.cookies_to_set = [];
    this.cookies_to_set_dict = {};
    this.etld_plus_1 = null;
    this.sub_domain_index = 0;
    this.eventSourceUrl = null;
    this._computeETLDPlus1ForHost(host);

    this.referrerUrl = referer;
    if (typeof this.referrerUrl === 'string' && this.referrerUrl !== '') {
      this.referrerUrl = `${this.referrerUrl}.${this.appendix_no_change}`;
    }

    // capture existing cookies
    this.fbc = this._preprocessCookie(cookies, Constants.FBC_NAME_STRING);
    this.fbp = this._preprocessCookie(cookies, Constants.FBP_NAME_STRING);

    const referer_query = this._getRefererQuery(referer);
    const new_click_id = this.fbc_param_configs.reduce((acc, param_config) => {
      const value = queries ? queries[param_config.query] : undefined;
      if (this._isValidClickId(value)) {
        acc = this._buildParamConfigs(acc, param_config.query, param_config.prefix, value);
      } else if (referer_query && this._isValidClickId(referer_query[param_config.query])) {
        acc = this._buildParamConfigs(acc, param_config.query, param_config.prefix, referer_query[param_config.query]);
      }
      return acc;
    }, '');
    // Dots are stored as __DOT__, as the Meta Pixel and Client JS do.
    let new_fbc_payload = new_click_id.replace(/\./g, Constants.DOT_ESCAPE);
    if (new_click_id.length > Constants.MAX_CLICK_ID_LENGTH) {
      // The Meta Pixel and Client JS send no fbc at all for a click ID longer
      // than 500 characters, not even the existing cookie.
      this.fbc = null;
      delete this.cookies_to_set_dict[Constants.FBC_NAME_STRING];
      new_fbc_payload = '';
    }

    // set fbp if none exists
    if (!this.fbp) {
      const new_fbp_payload = Math.floor(Math.random() * 2147483647);
      const drop_ts = Date.now();
      this.fbp = `fb.${this.sub_domain_index}.${drop_ts}.${new_fbp_payload}.${this.appendix_net_new}`;
      this.cookies_to_set_dict[Constants.FBP_NAME_STRING] = new CookieSettings(
        Constants.FBP_NAME_STRING,
        this.fbp,
        Constants.DEFAULT_1PC_AGE,
        this.etld_plus_1);
    }
    if (new_fbc_payload) {
      // check if we should overwrite the fbc
      if (!this.fbc) {
        const drop_ts = Date.now();
        this.fbc = `fb.${this.sub_domain_index}.${drop_ts}.${new_fbc_payload}.${this.appendix_net_new}`;
        this.cookies_to_set_dict[Constants.FBC_NAME_STRING] = new CookieSettings(
          Constants.FBC_NAME_STRING,
          this.fbc,
          Constants.DEFAULT_1PC_AGE,
          this.etld_plus_1);
      } else {
        // extract payload
        const split = this.fbc.split('.');
        const old_fbc_payload = split[3];
        if (new_fbc_payload !== old_fbc_payload) {
          const drop_ts = Date.now();
          this.fbc = `fb.${this.sub_domain_index}.${drop_ts}.${new_fbc_payload}.${this.appendix_modified_new}`;
          this.cookies_to_set_dict[Constants.FBC_NAME_STRING] = new CookieSettings(
            Constants.FBC_NAME_STRING,
            this.fbc,
            Constants.DEFAULT_1PC_AGE,
            this.etld_plus_1);
        }
      }
    }

    this.fbi = this._getClientIp(
      cookies, xForwardedFor, remoteAddress
    );


    this.cookies_to_set = Object.values(this.cookies_to_set_dict);
    return this.cookies_to_set;
  }

  processRequestFromContext(context = null) {
    const data = (context instanceof PlainDataObject)
      ? context
      : RequestContextAdaptor.extract(context);

    const result = this.processRequest(
      data.host,
      data.query_params,
      data.cookies,
      data.referer,
      data.x_forwarded_for,
      data.remote_address
    );
    this.eventSourceUrl = this._constructEventSourceUrl(data);
    return result;
  }

  getCookiesToSet() {
    return this.cookies_to_set;
  }
  getFbc() {
    return this.fbc;
  }
  getFbp() {
    return this.fbp;
  }
  getClientIpAddress() {
    return this.fbi;
  }
  getReferrerUrl() {
    return this.referrerUrl;
  }
  getEventSourceUrl() {
    return this.eventSourceUrl;
  }

  _constructEventSourceUrl(data) {
    if (!data || !data.host || !data.scheme) {
      return null;
    }
    let url = data.scheme + '://' + data.host;
    if (data.request_uri) {
      url += data.request_uri;
    }
    if (typeof url === 'string' && url !== '') {
      url = `${url}.${this.appendix_net_new}`;
    }
    return url;
  }

  getNormalizedAndHashedPII(piiValue, dataType) {
    return getNormalizedAndHashedPII(piiValue, dataType);
  }

  // Same parsing as the request URL (first occurrence wins, strict
  // decoding), and no URL constructor that throws on a malformed Referer.
  _getRefererQuery(referer_url) {
    if (typeof referer_url !== 'string' || referer_url === '') {
      return null;
    }
    return RequestContextAdaptor.parseQueryString(referer_url);
  }
  _computeETLDPlus1ForHost(host) {
    if (this.etld_plus_1 === null || this.host !== host) {
      // in case a new host is passed in for the same request
      this.host = host;
      const hostname = this._extractHostFromHttpHost(host);
      if (!hostname) {
        this.etld_plus_1 = null;
        this.sub_domain_index = 0;
        return;
      }
      if (this._isIPAddress(hostname)) {
        this.etld_plus_1 = this._maybeBracketIPv6(hostname);
        this.sub_domain_index = 0;
      } else {
        this.etld_plus_1 = this._getEtldPlus1(hostname);
        // https://developers.facebook.com/docs/marketing-api/conversions-api/parameters/fbp-and-fbc/
        this.sub_domain_index = this.etld_plus_1?.split('.').length - 1 ?? 0;
      }
    }
  }

  _getEtldPlus1(hostname) {
    try {
      if (this.etld_plus1_resolver) {
        return this.etld_plus1_resolver.resolveETLDPlus1(hostname);
      } else if (this.domain_list) {
        for (let domain of this.domain_list) {
          if (hostname === domain || hostname.endsWith("." + domain)) {
            return domain;
          }
        }
      }
    } catch (error) {
      console.error("Error - resolve etld+1 from paramBuilder." + error);
    }
    if (hostname && hostname.split(".").length > 2) {
      return hostname.substring(hostname.indexOf(".") + 1);
    }
    return hostname;
  }

  _extractHostFromHttpHost(value) {
    if (!value) {
      return null;
    }
    if (value.includes('://')) {
      value = value.split('://')[1];
    }
    const posColon = value.lastIndexOf(':');
    const posBracket = value.lastIndexOf(']');
    if (posColon === -1) {
      return value;
    }
    // if there's no right bracket (not IPv6 host), or colon is after
    // right bracket it's a port separator
    // examples
    //  [::1]:8080 => trim
    //  google.com:8080 => trim
    if (posBracket === -1 || posColon > posBracket) {
      value = value.substring(0, posColon);
    }

    // for IPv6, remove the brackets
    const length = value.length;
    if (length >= 2 && value[0] === '[' && value[length - 1] === ']') {
      return value.substring(1, length - 1);
    }
    return value;
  }

  _maybeBracketIPv6(value) {
    if (value.includes(':')) {
      return '[' + value + ']';
    } else {
      return value;
    }
  }
  _isIPAddress(value) {
    return Constants.IPV4_REGEX.test(value) || this._isIPv6Address(value);
  }

  // https://en.wikipedia.org/wiki/IPv6#Address_representation
  _isIPv6Address(value) {
    const parts = value.split(':');
    if (parts.length > 8) {
      return false;
    }

    // check for empty parts
    var empty_parts = 0;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (part.length === 0) {
        if (i > 0) {
          empty_parts++;
          if (empty_parts > 1) {
            return false;
          }
        }
      } else if (!Constants.IPV6_SEG_REGEX.test(part)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Checks if an IPv4 address is in a private, reserved, or loopback range.
   * @param {string} ip - The IPv4 address to check.
   * @returns {boolean} - True if private, reserved, or loopback, otherwise false.
   */
  _isPrivateIPv4(ip) {
    const parts = ip.split('.').map(Number);
    // Check for invalid IP format
    if (parts.length !== 4) return false;

    // 10.0.0.0/8
    if (parts[0] === 10) {
      return true;
    }
    // 172.16.0.0/12
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) {
      return true;
    }
    // 192.168.0.0/16
    if (parts[0] === 192 && parts[1] === 168) {
      return true;
    }
    // 127.0.0.0/8 (Loopback)
    if (parts[0] === 127) {
      return true;
    }
    // 169.254.0.0/16 (Link-local)
    if (parts[0] === 169 && parts[1] === 254) {
      return true;
    }

    return false;
  }

  /**
   * Checks if an IPv6 address is in a private, reserved, or loopback range.
   * This is a simplified check for common private/special ranges.
   * For a fully comprehensive check, you would need to implement more complex parsing.
   * @param {string} ip - The IPv6 address to check.
   * @returns {boolean} - True if private, reserved, or loopback, otherwise false.
   */
  _isPrivateIPv6(ip) {
    const normalizedIp = ip.toLowerCase();

    // ::1/128 (Loopback)
    if (normalizedIp === '::1') {
      return true;
    }
    // fe80::/10 (Link-local unicast)
    if (normalizedIp.startsWith('fe80:')) {
      return true;
    }
    // fc00::/7 (Unique local addresses)
    if (normalizedIp.startsWith('fc') || normalizedIp.startsWith('fd')) {
      return true;
    }

    return false;
  }

  /**
   * Checks if an IP is a public IP address (neither private nor loopback).
   * @param {string} ip - The IP address string to check.
   * @returns {boolean} - True if the IP is a valid public IP, false otherwise.
   */
  _isPublicIp(ip) {
    if (net.isIPv4(ip)) {
      return !this._isPrivateIPv4(ip);
    }
    if (net.isIPv6(ip)) {
      return !this._isPrivateIPv6(ip);
    }
    // Not a valid IP, so not public
    return false;
  }

  _getClientIpFromRequest(xForwardedFor, remoteAddress) {
    if (xForwardedFor) {
      // X-Forwarded-For can contain multiple IPs, take the first one
      const ips = xForwardedFor.split(',');
      const ip = ips[0].trim();
      if (this._isPublicIp(ip)) {
        return ip;
      }
    }
    return remoteAddress || null;
  }

  _removeLanguageToken(input) {
    const lastDot = input.lastIndexOf('.');
    if (lastDot !== -1) {
      const suffix = input.substring(lastDot + 1);
      if (this._validateAppendix(suffix)) {
        let value = input.substring(0, lastDot);
        let previousDot = value.lastIndexOf('.');
        while (previousDot !== -1 && value.substring(previousDot + 1) === suffix) {
          value = value.substring(0, previousDot);
          previousDot = value.lastIndexOf('.');
        }
        return value;
      }
    }
    return input;
  }

  _getClientIpFromCookie(cookies) {
    let clientIpFromCookie = null;
    if (cookies && cookies[Constants.FBI_NAME_STRING]) {
      const cookieValue = cookies[Constants.FBI_NAME_STRING];
      clientIpFromCookie = this._removeLanguageToken(cookieValue);
    }
    return clientIpFromCookie;
  }

  _getLanguageToken(input) {
    // Find the position of the last dot
    const lastDot = input.lastIndexOf('.');
    if (lastDot !== -1) {
      const suffix = input.substring(lastDot + 1);
      if (this._validateAppendix(suffix)) {
        return suffix;
      }
    }
    return null;
  }

  _getClientIpLanguageTokenFromCookie(cookies) {
    let clientIpLanguageTokenFromCookie = null;
    if (cookies && cookies[Constants.FBI_NAME_STRING]) {
      const cookieValue = cookies[Constants.FBI_NAME_STRING];
      clientIpLanguageTokenFromCookie = this._getLanguageToken(cookieValue);
    }
    return clientIpLanguageTokenFromCookie;
  }

  _getClientIp(cookies, xForwardedFor, remoteAddress) {
    let bestClientIp = null;

    const clientIpFromCookie = this._getClientIpFromCookie(cookies);
    const clientIpLanguageTokenFromCookie = this._getClientIpLanguageTokenFromCookie(cookies);
    const clientIpFromRequest = this._getClientIpFromRequest(xForwardedFor, remoteAddress);

    const clientIpFromCookieIsIPv6 = net.isIPv6(clientIpFromCookie);
    const clientIpFromCookieIsIPv4 = net.isIPv4(clientIpFromCookie);
    const clientIpFromRequestIsIPv6 = net.isIPv6(clientIpFromRequest);
    const clientIpFromRequestIsIPv4 = net.isIPv4(clientIpFromRequest);

    const clientIpFromCookieIsPublicIp = this._isPublicIp(clientIpFromCookie);
    const clientIpFromRequestIsPublicIp = this._isPublicIp(clientIpFromRequest);

    const clientIpAppendix = clientIpFromRequestIsPublicIp
      ? this.appendix_modified_new
      : this.appendix_net_new;

    // Prioritize: IPv6 over IPv4, public over private, cookie-sourced IPs over request-sourced IPs.
    if (clientIpFromCookieIsIPv6 && clientIpFromCookieIsPublicIp) {
      bestClientIp = clientIpFromCookie + '.' + (clientIpLanguageTokenFromCookie || clientIpAppendix);
    } else if (clientIpFromRequestIsIPv6 && clientIpFromRequestIsPublicIp) {
      bestClientIp = clientIpFromRequest + '.' + this.appendix_no_change;
    } else if (clientIpFromCookieIsIPv4 && clientIpFromCookieIsPublicIp) {
      bestClientIp = clientIpFromCookie + '.' + (clientIpLanguageTokenFromCookie || clientIpAppendix);
    } else if (clientIpFromRequestIsIPv4 && clientIpFromRequestIsPublicIp) {
      bestClientIp = clientIpFromRequest + '.' + this.appendix_no_change;
    }

    return bestClientIp;
  }

}

module.exports = {
  ParamBuilder,
  CookieSettings
}
