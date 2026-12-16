/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */
package com.facebook.capi.sdk.utils;

import com.facebook.capi.sdk.model.Constants;
import com.facebook.capi.sdk.model.CookieSetting;
import com.facebook.capi.sdk.model.FbcParamConfig;
import java.util.Arrays;
import java.util.Base64;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** Util functions to help process and provide suggestions on the cookies */
public class CookieUtils {

  private List<FbcParamConfig> fbcParamConfigs;
  private String etldPlusOne;
  private int subDomainIndex = 0;
  // Appendix format constants
  private static final int DEFAULT_FORMAT = 0x01;
  private static final int LANGUAGE_TOKEN_INDEX = 0x03; // Java
  private static final int APPENDIX_LENGTH_V1 = 2;
  private static final int APPENDIX_LENGTH_V2 = 8;
  private static final String FB_PREFIX = "fb";
  private static final Pattern DIGITS = Pattern.compile("[0-9]+");
  // The Meta Pixel and Client JS take a click ID only if it matches this pattern.
  private static final Pattern CLICK_ID = Pattern.compile("[A-Za-z0-9_.~-]+");

  private final String APPENDIX_NET_NEW;
  private final String APPENDIX_MODIFIED_NEW;
  private final String APPENDIX_NO_CHANGE;
  private final String VERSION;

  /**
   * Default settings for param configs
   *
   * @param fbcParamConfigs default setting configs
   * @param sdkVersion version of the sdk
   */
  public CookieUtils(List<FbcParamConfig> fbcParamConfigs, String sdkVersion) {
    this.fbcParamConfigs = fbcParamConfigs;
    this.VERSION = sdkVersion;
    this.APPENDIX_NET_NEW = getAppendix(Constants.APPENDIX_NET_NEW);
    this.APPENDIX_MODIFIED_NEW = getAppendix(Constants.APPENDIX_MODIFIED_NEW);
    this.APPENDIX_NO_CHANGE = getAppendix(Constants.APPENDIX_NO_CHANGE);
  }

  private String getAppendix(int appendixType) {
    try {
      // Get version and split into major, minor, patch
      String[] versionParts = this.VERSION.split("\\.");
      int major = Integer.parseInt(versionParts[0]);
      int minor = Integer.parseInt(versionParts[1]);
      int patch = Integer.parseInt(versionParts[2]);

      // Validate appendix type
      int newByteType;
      if (appendixType == Constants.APPENDIX_NET_NEW
          || appendixType == Constants.APPENDIX_GENERAL_NEW
          || appendixType == Constants.APPENDIX_MODIFIED_NEW) {
        newByteType = appendixType;
      } else {
        newByteType = Constants.APPENDIX_NO_CHANGE;
      }

      // Create byte array: [DEFAULT_FORMAT, LANGUAGE_TOKEN_INDEX, is_new_byte, major, minor, patch]
      byte[] bytes = {
        (byte) DEFAULT_FORMAT,
        (byte) LANGUAGE_TOKEN_INDEX,
        (byte) newByteType,
        (byte) major,
        (byte) minor,
        (byte) patch
      };

      // Convert to base64 and make it URL-safe
      String base64 = Base64.getEncoder().encodeToString(bytes);
      String base64urlSafe = base64.replace("+", "-").replace("/", "_").replaceAll("=+$", "");

      return base64urlSafe;
    } catch (Exception e) {
      // Fallback to legacy language token if version parsing fails
      System.err.println("Warning: Failed to generate appendix, using fallback: " + e.getMessage());
      return Constants.LANGUAGE_TOKEN;
    }
  }

  /**
   * Set the default value for etldPlusOne and subdoainIndex
   *
   * @param etldPlusOne reset etld+1
   * @param subdoainIndex reset subdomain index
   */
  public void setEtldPlusOneAndSubDomainIndex(String etldPlusOne, int subdoainIndex) {
    this.etldPlusOne = etldPlusOne;
    this.subDomainIndex = subdoainIndex;
  }

  /**
   * Get the precomputed NO_CHANGE appendix token. Exposed so {@link
   * com.facebook.capi.sdk.ParamBuilder} can tag the {@code referrerUrl} field with the SDK language
   * token without duplicating the version-parsing logic.
   *
   * @return base64url-encoded NO_CHANGE appendix
   */
  public String getAppendixNoChange() {
    return this.APPENDIX_NO_CHANGE;
  }

  /**
   * Get the precomputed NET_NEW appendix token. Exposed so {@link
   * com.facebook.capi.sdk.ParamBuilder} can tag the {@code eventSourceUrl} field with the SDK
   * language token without duplicating the version-parsing logic.
   *
   * @return base64url-encoded NET_NEW appendix
   */
  public String getAppendixNetNew() {
    return this.APPENDIX_NET_NEW;
  }

  private void buildParamConfigs(StringBuilder builder, String query, String prefix, String value) {
    boolean isClickID = Constants.FBCLID_STRING.equals(query);
    String separator = isClickID ? "" : "_";

    // Prevent duplication
    if (!isClickID && builder.indexOf(separator + prefix + separator) != -1) {
      return;
    }
    if (builder.length() != 0) {
      builder.append(separator);
    }
    builder.append(prefix).append(separator).append(value);
  }

  /**
   * Preprocess cookies to make sure we have the correct language token. If not, update the cookie
   *
   * @param cookies Map of cookies. Key is cookie name, value is cookie value
   * @param cookieName Cookie name to be processed
   * @param updatedCookieMap A map to store updated cookies. key is the cookie name, value is
   *     CookieSettings. If cookie already exist and no need update, return null.
   * @return updated cookie value. Return null if current cookie value is empty or invalid.
   */
  public String preprocessCookies(
      Map<String, String> cookies, String cookieName, Map<String, CookieSetting> updatedCookieMap) {
    if (cookies == null || cookies.isEmpty()) {
      return null;
    }
    String cookieValue = cookies.get(cookieName);
    if (!isWellFormedPixelCookie(cookieValue)) {
      return null;
    }
    if (cookieValue.split("\\.", -1).length == Constants.MIN_PAYLOAD_SPLIT_LENGTH) {
      String updatedCookie = cookieValue + "." + this.APPENDIX_NO_CHANGE;
      updatedCookieMap.put(
          cookieName,
          new CookieSetting(
              cookieName, updatedCookie, this.etldPlusOne, Constants.DEFAULT_1PC_AGE));
      return updatedCookie;
    }
    return cookieValue;
  }

  /**
   * Whether a {@code _fbc} / {@code _fbp} value has the structure {@link #preprocessCookies}
   * accepts: {@code fb.<subdomain index>.<creation time>.<payload>[.<appendix>]}, as in Client JS
   * and Meta's cookie parser.
   *
   * @param value cookie value
   * @return true when the value is well-formed
   */
  public static boolean isWellFormedPixelCookie(String value) {
    if (value == null) {
      return false;
    }
    // -1 keeps trailing empty parts, so `fb.1.123.abc.` has an empty appendix and `fb.1.123.` an
    // empty payload, as in the other SDKs.
    String[] split = value.split("\\.", -1);
    int splitLength = split.length;
    if (splitLength < Constants.MIN_PAYLOAD_SPLIT_LENGTH
        || splitLength > Constants.MAX_PAYLOAD_WITH_LANGUAGE_TOKEN_LENGTH) {
      return false;
    }
    if (!FB_PREFIX.equals(split[0])
        || !DIGITS.matcher(split[1]).matches()
        || !DIGITS.matcher(split[2]).matches()
        || split[3].isEmpty()) {
      return false;
    }
    if (splitLength == Constants.MIN_PAYLOAD_SPLIT_LENGTH) {
      return true;
    }
    String appendixValue = split[Constants.MAX_PAYLOAD_WITH_LANGUAGE_TOKEN_LENGTH - 1];
    if (appendixValue.length() == APPENDIX_LENGTH_V1) {
      return Arrays.asList(Constants.SUPPORTED_LANGUAGES_TOKEN).contains(appendixValue);
    }
    return appendixValue.length() == APPENDIX_LENGTH_V2;
  }

  /**
   * Get the new fbc payload from query string and referrer.
   *
   * @param queries Map of query string
   * @param referrer full referrer url
   * @return the click ID with dots stored as {@code __DOT__}, or null when there is none or it is
   *     longer than 500 characters
   */
  public String getNewFbcPayloadFromQuery(Map<String, String[]> queries, String referrer) {
    String clickId = getNewClickIdFromQuery(queries, referrer);
    if (clickId == null || clickId.length() > Constants.MAX_CLICK_ID_LENGTH) {
      return null;
    }
    return clickId.replace(".", Constants.DOT_ESCAPE);
  }

  /**
   * Get the click ID from the query string, else from the referrer, as the Meta Pixel reads it. Its
   * length is not checked and its dots are not escaped.
   *
   * @param queries Map of query string
   * @param referrer full referrer url
   * @return the click ID, or null when there is none
   */
  public String getNewClickIdFromQuery(Map<String, String[]> queries, String referrer) {
    if (queries == null && referrer == null) {
      return null;
    }

    Map<String, List<String>> referrerQueries = parseReferrerQuery(referrer);
    StringBuilder newFbcPayload = new StringBuilder();
    for (FbcParamConfig config : this.fbcParamConfigs) {
      // Page URL first, then the referrer. A value outside the Meta Pixel's character set counts
      // as absent, as an empty one does.
      String[] pageValues = queries == null ? null : queries.get(config.query);
      String value = firstValidClickId(pageValues == null ? null : Arrays.asList(pageValues));
      if (value == null) {
        value = firstValidClickId(referrerQueries.get(config.query));
      }
      if (value != null) {
        buildParamConfigs(newFbcPayload, config.query, config.prefix, value);
      }
    }
    return newFbcPayload.length() == 0 ? null : newFbcPayload.toString();
  }

  /** The first value, if it is a valid click ID: the Meta Pixel reads only the first occurrence. */
  private static String firstValidClickId(List<String> values) {
    if (values == null || values.isEmpty()) {
      return null;
    }
    String first = values.get(0);
    return first != null && CLICK_ID.matcher(first).matches() ? first : null;
  }

  /**
   * Query parameters of the referrer. Parsed by hand rather than with {@link java.net.URI}, which
   * rejects characters browsers leave unescaped in a query (such as {@code |} and {@code ^}).
   */
  private static Map<String, List<String>> parseReferrerQuery(String referrer) {
    int start = referrer == null ? -1 : referrer.indexOf('?');
    if (start < 0) {
      return Collections.emptyMap();
    }
    String query = referrer.substring(start + 1);
    int hash = query.indexOf('#');
    return RequestContextAdaptor.parseQueryString(hash < 0 ? query : query.substring(0, hash));
  }

  /**
   * Check if we need update fbp cookie. If yes, update it and return the new fbp cookie.
   *
   * @param existingFbp existing fbp cookie value
   * @param updatedCookieMap A map to store updated cookies. key is the cookie name, value is
   *     CookieSettings. If cookie already exist and no need update, return null.
   * @return CookieSettings that should be updated. If cookie already exist and no need update
   *     return null.
   */
  public CookieSetting getUpdatedFbpCookie(
      String existingFbp, Map<String, CookieSetting> updatedCookieMap) {
    if (existingFbp == null || existingFbp.isEmpty() || existingFbp.trim().isEmpty()) {
      // Magic number is < Long. MAX_VALUE
      long newFbpPayload = Double.valueOf(Math.random() * 2147483647).longValue();
      long dropTs = new Date().getTime();
      String newFbp =
          new StringBuilder()
              .append("fb.")
              .append(this.subDomainIndex)
              .append(".")
              .append(dropTs)
              .append(".")
              .append(newFbpPayload)
              .append(".")
              .append(this.APPENDIX_NET_NEW)
              .toString();
      CookieSetting fbpCookie =
          new CookieSetting(
              Constants.FBP_COOKIE_NAME, newFbp, this.etldPlusOne, Constants.DEFAULT_1PC_AGE);
      updatedCookieMap.put(Constants.FBP_COOKIE_NAME, fbpCookie);
      return fbpCookie;
    }
    return null;
  }

  /**
   * Check if we need update fbc cookie. If yes, update it and return the new fbc cookie.
   *
   * @param existingFbc existing fbc payload
   * @param newFbcPayload new fbc payload
   * @param updatedCookiesMap A map to store updated cookies. key is the cookie name, value is
   *     CookieSettings
   * @return CookieSettings that should be updated. If cookie already exist and no need update
   *     return null.
   */
  public CookieSetting getUpdatedFbcCookie(
      String existingFbc, String newFbcPayload, Map<String, CookieSetting> updatedCookiesMap) {
    // No update for current fbc cookie settings, stay the same.
    if (newFbcPayload == null || newFbcPayload.isEmpty()) {
      return null;
    }
    boolean updateCookie = false;
    boolean isNetNew = false;
    // Check new cookie update
    if (existingFbc == null || existingFbc.isEmpty()) {
      updateCookie = true;
      isNetNew = true;
    } else {
      // extract payload
      String[] split = existingFbc.split("\\.");
      if (split.length < Constants.MIN_PAYLOAD_SPLIT_LENGTH) {
        updateCookie = true; // corrupt fbc, overwrite
        isNetNew = true;
      } else {
        updateCookie = !newFbcPayload.equals(split[3]);
      }
    }

    if (!updateCookie) { // No cookie update
      return null;
    }

    long dropTs = new Date().getTime();
    String appendix = isNetNew ? this.APPENDIX_NET_NEW : this.APPENDIX_MODIFIED_NEW;
    String fbc =
        new StringBuilder()
            .append("fb.")
            .append(this.subDomainIndex)
            .append(".")
            .append(dropTs)
            .append(".")
            .append(newFbcPayload)
            .append(".")
            .append(appendix)
            .toString();

    CookieSetting fbcCookie =
        new CookieSetting(
            Constants.FBC_COOKIE_NAME, fbc, this.etldPlusOne, Constants.DEFAULT_1PC_AGE);
    updatedCookiesMap.put(Constants.FBC_COOKIE_NAME, fbcCookie);
    return fbcCookie;
  }
}
