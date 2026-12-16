/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */
package com.facebook.capi.sdk;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.facebook.capi.sdk.model.Constants;
import com.facebook.capi.sdk.model.CookieSetting;
import com.facebook.capi.sdk.model.FbcParamConfig;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

public class ParamBuilderTest {
  ParamBuilder builder;

  Map<String, String> requestCookieMap = new HashMap<String, String>();
  String SDK_VERSION = "1.0.1";
  String APPENDIX_NET_NEW = "AQMCAQAB";
  String APPENDIX_MODIFIED_NEW = "AQMDAQAB";
  String APPENDIX_NO_CHANGE = "AQMAAQAB";

  @BeforeEach
  void setup() {
    builder = new ParamBuilder(new TestETLDPlusOneResolver());
    builder.setCookieUtils(
        new ArrayList<FbcParamConfig>(Arrays.asList(new FbcParamConfig("fbclid", "", "clickID"))),
        SDK_VERSION);
    requestCookieMap.put(Constants.FBC_COOKIE_NAME, "fb.1.1234.fbcTest");
    requestCookieMap.put(Constants.FBP_COOKIE_NAME, "fb.2.3456.fbpTest");
  }

  @Test
  @DisplayName("Testing ParamBuilder.processRequest null input. fbp updated")
  void testProcessRequestNullInput() {
    Map<String, String[]> queries = new HashMap<String, String[]>();
    List<CookieSetting> result = builder.processRequest("localhost", queries, null);
    assertThat(result).isNotNull();
    assertThat(result.size()).isEqualTo(1);
    assertThat(result.get(0).getName()).isEqualTo(Constants.FBP_COOKIE_NAME);
    ParamBuilderTest.assertCookieSettingList(result, builder.getCookiesToSet());
  }

  @Test
  @DisplayName(
      "Testing ParamBuilder.processRequest when cookie contains fbp and fbc, but no update from"
          + " query param, should keep the same - no update")
  void testProcessRequestFbpExistWithLanguageTokenUpdate() {
    Map<String, String[]> queries = new HashMap<String, String[]>();
    Map<String, String> requestCookieMap = new HashMap<String, String>();
    requestCookieMap.put(Constants.FBC_COOKIE_NAME, "fb.1.1234.fbcTest.Aw");
    requestCookieMap.put(Constants.FBP_COOKIE_NAME, "fb.2.3456.fbpTest.Aw");
    List<CookieSetting> result = builder.processRequest("localhost", queries, requestCookieMap);
    assertThat(result).isNotNull();
    assertThat(result.size()).isEqualTo(0);
    assertThat(builder.getFbc()).isEqualTo("fb.1.1234.fbcTest.Aw");
    assertThat(builder.getFbp()).isEqualTo("fb.2.3456.fbpTest.Aw");
    ParamBuilderTest.assertCookieSettingList(result, builder.getCookiesToSet());
  }

  @Test
  @DisplayName(
      "Testing ParamBuilder.processRequest when cookie contains fbp and fbc w/o language token,"
          + " append language token")
  void testProcessRequestFbpExist() {
    Map<String, String[]> queries = new HashMap<String, String[]>();
    List<CookieSetting> result = builder.processRequest("localhost", queries, requestCookieMap);
    assertThat(result).isNotNull();
    assertThat(result.size()).isEqualTo(2);
    assertThat(builder.getFbc()).isEqualTo("fb.1.1234.fbcTest." + APPENDIX_NO_CHANGE);
    assertThat(builder.getFbp()).isEqualTo("fb.2.3456.fbpTest." + APPENDIX_NO_CHANGE);
    ParamBuilderTest.assertCookieSettingList(result, builder.getCookiesToSet());
  }

  @Test
  @DisplayName("Testing ParamBuilder.processRequest both cookies update")
  void testProcessRequestCookieUpdate() {
    Map<String, String[]> queries = new HashMap<String, String[]>();
    queries.put("fbclid", new String[] {"test456"});
    List<CookieSetting> result = builder.processRequest("localhost", queries, null);
    assertThat(result.size()).isEqualTo(2);
    for (CookieSetting cookie : result) {
      if (cookie.getName().equals(Constants.FBC_COOKIE_NAME)) {
        assertThat(cookie.getValue()).contains(".test456");
        assertThat(cookie.getDomain()).isEqualTo("localhost");
      } else if (cookie.getName().equals(Constants.FBP_COOKIE_NAME)) {
        assertThat(cookie.getValue()).contains("fb.");
      }
    }
    ParamBuilderTest.assertCookieSettingList(result, builder.getCookiesToSet());
  }

  @Test
  @DisplayName("Testing ParamBuilder.processRequest when config fbcParamConfigs changes")
  void testProcessRequestFbcParamConfigChanges() {
    String version_1_15_24 = "1.15.24";
    String V1_15_24_NET_NEW = "AQMCAQ8Y";
    List<FbcParamConfig> fbcParamConfigs =
        new ArrayList<FbcParamConfig>(
            Arrays.asList(
                new FbcParamConfig("fbclid", "", "clickID"),
                new FbcParamConfig("query", "test", "whatevertest")));
    builder.setCookieUtils(fbcParamConfigs, version_1_15_24);
    Map<String, String[]> queries = new HashMap<String, String[]>();
    queries.put("fbclid", new String[] {"test456"});
    queries.put("query", new String[] {"test123"});
    List<CookieSetting> result = builder.processRequest("localhost", queries, null);
    assertThat(result.size()).isEqualTo(2);
    for (CookieSetting cookie : result) {
      if (cookie.getName().equals(Constants.FBC_COOKIE_NAME)) {
        assertThat(cookie.getValue()).contains(".test456_test_test123." + V1_15_24_NET_NEW);
        assertThat(cookie.getDomain()).isEqualTo("localhost");
      } else if (cookie.getName().equals(Constants.FBP_COOKIE_NAME)) {
        assertThat(cookie.getValue()).contains("fb.");
        assertThat(cookie.getValue()).contains("." + V1_15_24_NET_NEW);
      }
    }
    ParamBuilderTest.assertCookieSettingList(result, builder.getCookiesToSet());
  }

  @Test
  @DisplayName("Testing ParamBuilder.processRequest when version number changes")
  void testProcessRequestVersionChanges() {
    String version_1_15_24 = "1.15.24";
    String V1_15_24_MODIFIED_NEW = "AQMDAQ8Y";
    String V1_15_24_NO_CHANGE = "AQMAAQ8Y";
    List<FbcParamConfig> fbcParamConfigs =
        new ArrayList<FbcParamConfig>(
            Arrays.asList(new FbcParamConfig("query", "test", "whatevertest")));
    builder.setCookieUtils(fbcParamConfigs, version_1_15_24);
    Map<String, String[]> queries = new HashMap<String, String[]>();
    queries.put("query", new String[] {"test123"});
    List<CookieSetting> result = builder.processRequest("localhost", queries, requestCookieMap);
    assertThat(result.size()).isEqualTo(2);
    for (CookieSetting cookie : result) {
      if (cookie.getName().equals(Constants.FBC_COOKIE_NAME)) {
        assertThat(cookie.getValue()).contains(".test_test123." + V1_15_24_MODIFIED_NEW);
        assertThat(cookie.getDomain()).isEqualTo("localhost");
      } else if (cookie.getName().equals(Constants.FBP_COOKIE_NAME)) {
        assertThat(cookie.getValue()).contains("fb.");
        assertThat(cookie.getValue()).contains("." + V1_15_24_NO_CHANGE);
      }
    }
    ParamBuilderTest.assertCookieSettingList(result, builder.getCookiesToSet());
  }

  @Test
  @DisplayName("Get getFbc, getFbp as expected from cookie")
  void testGetFbcGetFbp() {
    Map<String, String[]> queries = new HashMap<String, String[]>();
    builder.processRequest("localhost", queries, this.requestCookieMap);
    String fbc = builder.getFbc();
    String fbp = builder.getFbp();
    // With language token
    assertThat(fbc)
        .isEqualTo(requestCookieMap.get(Constants.FBC_COOKIE_NAME) + "." + APPENDIX_NO_CHANGE);
    assertThat(fbp)
        .isEqualTo(requestCookieMap.get(Constants.FBP_COOKIE_NAME) + "." + APPENDIX_NO_CHANGE);
  }

  @Test
  @DisplayName("Invalid cookie, update fbc and fbp")
  void testGetFbcGetFbpWhenCookieInvalid() {
    Map<String, String[]> queries = new HashMap<String, String[]>();
    queries.put(Constants.FBCLID_STRING, new String[] {"test456"});
    Map<String, String> requestCookieMapDemo = new HashMap<String, String>();
    requestCookieMapDemo.put(Constants.FBC_COOKIE_NAME, "fb.1.1234.");
    builder.processRequest("localhost", queries, requestCookieMapDemo);
    String fbc = builder.getFbc();
    String fbp = builder.getFbp();
    assertThat(fbc).contains(".test456." + APPENDIX_NET_NEW);
    assertThat(fbp).contains("." + APPENDIX_NET_NEW);
  }

  @Test
  @DisplayName("Get getFbc from query param, while cookie is null")
  void testGetFbcGetFbpFromQueries() {
    Map<String, String[]> queries = new HashMap<String, String[]>();
    queries.put(Constants.FBCLID_STRING, new String[] {"test456"});
    builder.processRequest("localhost", queries, null);
    String fbc = builder.getFbc();
    String fbp = builder.getFbp();
    assertThat(fbc).contains("test456");
    assertThat(fbp).isNotNull();
  }

  @Test
  @DisplayName("Test getFbc, getFbp when queries and cookies are nonnull. Update fbc, keep fbp")
  void testGetFbcGetFbpFromQueriesAndCookie() {
    Map<String, String[]> queries = new HashMap<String, String[]>();
    queries.put(Constants.FBCLID_STRING, new String[] {"test456"});
    builder.processRequest("localhost", queries, this.requestCookieMap);
    String fbc = builder.getFbc();
    String fbp = builder.getFbp();
    assertThat(fbc).contains(".test456." + APPENDIX_MODIFIED_NEW);
    assertThat(fbp)
        .isEqualTo(requestCookieMap.get(Constants.FBP_COOKIE_NAME) + "." + APPENDIX_NO_CHANGE);
  }

  @Test
  @DisplayName("Trailing-dot fbc and invalid-appendix fbp are rejected, as in Client JS")
  void testGetFbcGetFbpWithInvalidCookie() {
    requestCookieMap.put(Constants.FBC_COOKIE_NAME, "fb.1.1234.fbcTest.");
    requestCookieMap.put(Constants.FBP_COOKIE_NAME, "fb.2.3456.fbpTest.balabalaa");
    builder.processRequest("localhost", null, this.requestCookieMap);
    String fbc = builder.getFbc();
    String fbp = builder.getFbp();
    assertThat(fbc).isNull();
    assertTrue(fbp.matches(String.format("^fb\\.0\\.[0-9]+\\.[0-9]+\\.%s$", APPENDIX_NET_NEW)));
  }

  @Test
  @DisplayName("processRequest test with protocol in domain list")
  void testProcessRequestWithDomainList() {
    ParamBuilder defaultBuilder = new ParamBuilder(Arrays.asList("https://example.com:8080"));
    List<CookieSetting> result =
        defaultBuilder.processRequest("beta.example.com", null, null, "test.com?fbclid=test123");
    assertThat(result.size()).isEqualTo(2);
    for (CookieSetting cookie : result) {
      if (cookie.getName().equals("_fbc")) {
        assertThat(cookie.getValue()).contains(".test123");
        assertThat(cookie.getDomain()).isEqualTo("example.com");
      } else if (cookie.getName().equals("_fbp")) {
        assertThat(cookie.getValue()).contains("fb.");
      }
    }
    ParamBuilderTest.assertCookieSettingList(result, defaultBuilder.getCookiesToSet());
  }

  @Test
  @DisplayName("processRequest test with empty constructor, and http referer")
  void testProcessRequestWithEmptyConstructor() {
    ParamBuilder defaultBuilder = new ParamBuilder();
    Map<String, String[]> queries = new HashMap<String, String[]>();
    queries.put(Constants.FBCLID_STRING, new String[] {"test456"});
    List<CookieSetting> result =
        defaultBuilder.processRequest(
            "https://test.beta.example.com", queries, null, "test.com?fbclid=test123");
    assertThat(result.size()).isEqualTo(2);
    for (CookieSetting cookie : result) {
      if (cookie.getName().equals(Constants.FBC_COOKIE_NAME)) {
        assertThat(cookie.getValue()).contains(".test456");
        assertThat(cookie.getDomain()).isEqualTo("beta.example.com");
      } else if (cookie.getName().equals(Constants.FBP_COOKIE_NAME)) {
        assertThat(cookie.getValue()).contains("fb.");
      }
    }
    ParamBuilderTest.assertCookieSettingList(result, defaultBuilder.getCookiesToSet());
  }

  @Test
  @DisplayName("Testing processRequest with both query params and http referer")
  void testProcessRequestWithQueryParamsAndReferer() {
    Map<String, String[]> queries = new HashMap<String, String[]>();
    queries.put(Constants.FBCLID_STRING, new String[] {"test456"});
    ParamBuilder testBuilder = new ParamBuilder(Arrays.asList("example.com", "test.com"));
    List<CookieSetting> result =
        testBuilder.processRequest(
            "https://test.demo.example.com", queries, null, "test.com?fbclid=test123");
    assertThat(result.size()).isEqualTo(2);
    for (CookieSetting cookie : result) {
      if (cookie.getName().equals(Constants.FBC_COOKIE_NAME)) {
        assertThat(cookie.getValue()).contains(".test456");
        assertThat(cookie.getDomain()).isEqualTo("example.com");
      } else if (cookie.getName().equals(Constants.FBP_COOKIE_NAME)) {
        assertThat(cookie.getValue()).contains("fb.");
      }
    }
    ParamBuilderTest.assertCookieSettingList(result, testBuilder.getCookiesToSet());
  }

  @Test
  @DisplayName("No fbc at all for a click ID longer than 500 characters, as in the Meta Pixel")
  void testProcessRequestClickIdLongerThan500Characters() {
    Map<String, String[]> queries = new HashMap<String, String[]>();
    queries.put(Constants.FBCLID_STRING, new String[] {repeat("a", 501)});
    for (String existing :
        new String[] {"fb.1.123.abc." + APPENDIX_NO_CHANGE, "fb.1.123.abc", null}) {
      Map<String, String> cookies = new HashMap<String, String>();
      if (existing != null) {
        cookies.put(Constants.FBC_COOKIE_NAME, existing);
      }
      List<CookieSetting> result = builder.processRequest("example.com", queries, cookies);
      assertThat(builder.getFbc()).as(existing).isNull();
      for (CookieSetting cookie : result) {
        assertThat(cookie.getName()).as(existing).isNotEqualTo(Constants.FBC_COOKIE_NAME);
      }
    }

    queries.put(Constants.FBCLID_STRING, new String[] {repeat("a", 500)});
    builder.processRequest("example.com", queries, null);
    assertThat(builder.getFbc()).endsWith("." + repeat("a", 500) + "." + APPENDIX_NET_NEW);

    // The limit applies before dots are escaped.
    queries.put(Constants.FBCLID_STRING, new String[] {repeat("a.", 250)});
    builder.processRequest("example.com", queries, null);
    assertThat(builder.getFbc()).endsWith("." + repeat("a__DOT__", 250) + "." + APPENDIX_NET_NEW);
  }

  @Test
  @DisplayName("A click ID outside the Meta Pixel's character set is ignored")
  void testProcessRequestClickIdOutsidePixelCharacterSet() {
    for (String clickId :
        new String[] {"\u65E5\u672C", "\uD83D\uDE00", "a b", "a+b", "a%41", "a/b", "a=b", "a\tb"}) {
      Map<String, String[]> queries = new HashMap<String, String[]>();
      queries.put(Constants.FBCLID_STRING, new String[] {clickId});
      builder.processRequest("example.com", queries, null);
      assertThat(builder.getFbc()).as(clickId).isNull();

      // Falls back to the referrer, as an absent click ID does.
      builder.processRequest("example.com", queries, null, "https://example.com/?fbclid=fromRef");
      assertThat(builder.getFbc()).as(clickId).endsWith(".fromRef." + APPENDIX_NET_NEW);
    }

    builder.processRequest("example.com", null, null, "https://example.com/?fbclid=a%20b");
    assertThat(builder.getFbc()).isNull();
  }

  @Test
  @DisplayName("The referrer's click ID is read as Client JS reads it")
  void testRefererClickIdIsReadAsClientJsReadsIt() {
    // Client JS takes the first fbclid after any '?', '#' or '&'.
    String[][] cases = {
      {"https://x.com/?a=1?fbclid=Q", "Q"},
      {"https://x.com/#/p?fbclid=HASH", "HASH"},
      {"https://x.com/?a=1#/p?fbclid=HASH", "HASH"},
      {"https://x.com/?a=1#fbclid=HASH", "HASH"},
      {"https://x.com/?fbclid=Q#/p?fbclid=HASH", "Q"},
      {"https://x.com/#/p?fbclid=", null},
      {"https://x.com/?fbclid=#/p?fbclid=HASH", null},
      {"https://x.com/?fbclidx=1#fbclid=HASH", "HASH"},
      {"https://x.com/#/p?xfbclid=HASH", null},
      {"https://x.com:bad/?fbclid=Q", "Q"},
    };
    for (String[] c : cases) {
      ParamBuilder paramBuilder = new ParamBuilder();
      paramBuilder.processRequest("x.com", null, null, c[0]);
      if (c[1] == null) {
        assertThat(paramBuilder.getFbc()).as(c[0]).isNull();
      } else {
        assertThat(paramBuilder.getFbc())
            .as(c[0])
            .matches("fb\\.1\\.\\d+\\." + c[1] + "\\.[\\w-]{8}");
      }
    }
  }

  @Test
  @DisplayName("A 64 KB referrer is read in linear time")
  void testLongRefererIsReadInLinearTime() {
    for (String referer :
        new String[] {
          "https://x.com/" + repeat("?", 65536) + "fbclid=Q",
          "https://x.com/" + repeat("?=", 32768) + "&fbclid=Q",
          "https://x.com/" + repeat("&%", 32768) + "&fbclid=Q",
        }) {
      ParamBuilder paramBuilder = new ParamBuilder();
      long start = System.nanoTime();
      paramBuilder.processRequest("x.com", null, null, referer);
      assertThat(System.nanoTime() - start).isLessThan(1_000_000_000L);
      assertThat(paramBuilder.getFbc()).matches("fb\\.1\\.\\d+\\.Q\\.[\\w-]{8}");
    }
  }

  @Test
  @DisplayName("A trailing-dot host gets the PHP SDK's cookie domain and subdomain index")
  void testTrailingDotHostGetsPhpCookieDomainAndIndex() {
    String[][] cases = {
      {"example.co.uk.", "example.co.uk", "2"},
      {"www.example.com.", "example.com", "1"},
      {"example.com.", "example.com", "1"},
      {".", "", "0"},
    };
    for (String[] c : cases) {
      ParamBuilder paramBuilder = new ParamBuilder();
      List<CookieSetting> cookies = paramBuilder.processRequest(c[0], null, null);
      assertThat(cookies).as(c[0]).hasSize(1);
      assertThat(cookies.get(0).getDomain()).as(c[0]).isEqualTo(c[1]);
      assertThat(paramBuilder.getFbp().split("\\.")[1]).as(c[0]).isEqualTo(c[2]);
    }
    ParamBuilder listed = new ParamBuilder(Arrays.asList("example.co.uk."));
    List<CookieSetting> cookies = listed.processRequest("x.y.example.co.uk.", null, null);
    assertThat(cookies.get(0).getDomain()).isEqualTo("example.co.uk");
  }

  @Test
  @DisplayName("Dots in a click ID are stored as __DOT__, as in the Meta Pixel")
  void testProcessRequestDotsInClickId() {
    Map<String, String[]> queries = new HashMap<String, String[]>();
    queries.put(Constants.FBCLID_STRING, new String[] {"a.b.c"});
    List<CookieSetting> result = builder.processRequest("example.com", queries, null);
    String fbc = builder.getFbc();
    assertThat(fbc).matches("fb\\.1\\.\\d+\\.a__DOT__b__DOT__c\\." + APPENDIX_NET_NEW);
    boolean found = false;
    for (CookieSetting cookie : result) {
      if (cookie.getName().equals(Constants.FBC_COOKIE_NAME)) {
        assertThat(cookie.getValue()).isEqualTo(fbc);
        found = true;
      }
    }
    assertTrue(found);

    // The same click ID again keeps the existing cookie.
    String existing = "fb.1.123.a__DOT__b__DOT__c." + APPENDIX_NO_CHANGE;
    Map<String, String> cookies = new HashMap<String, String>();
    cookies.put(Constants.FBC_COOKIE_NAME, existing);
    builder.processRequest("example.com", queries, cookies);
    assertThat(builder.getFbc()).isEqualTo(existing);
  }

  @Test
  @DisplayName("A malformed _fbp listed first does not make ParamBuilder replace the valid one")
  void testProcessRequestFromContextMalformedFirstFbp() {
    String valid = "fb.1.1700000000000.987654321." + APPENDIX_NO_CHANGE;
    Map<String, String> env = new HashMap<String, String>();
    env.put("HTTP_HOST", "example.com");
    env.put("HTTP_COOKIE", "_fbp=fb.1.123.456.AQYBAQIAX; _fbp=" + valid);
    List<CookieSetting> result = builder.processRequestFromContext(env);
    assertThat(builder.getFbp()).isEqualTo(valid);
    for (CookieSetting cookie : result) {
      assertThat(cookie.getName()).isNotEqualTo(Constants.FBP_COOKIE_NAME);
    }

    // Only when no _fbp is well-formed is a new one minted.
    env.put("HTTP_COOKIE", "_fbp=fb.1.123.456.AQYBAQIAX; _fbp=junk");
    builder.processRequestFromContext(env);
    assertThat(builder.getFbp()).endsWith("." + APPENDIX_NET_NEW);
  }

  private static String repeat(String value, int times) {
    StringBuilder sb = new StringBuilder();
    for (int i = 0; i < times; i++) {
      sb.append(value);
    }
    return sb.toString();
  }

  static void assertCookieSettingList(
      List<CookieSetting> comparedList, List<CookieSetting> expectedList) {
    assertThat(comparedList.size()).isEqualTo(expectedList.size());
    for (int i = 0; i < comparedList.size(); i++) {
      CookieSetting compared = comparedList.get(i);
      CookieSetting expected = expectedList.get(i);
      assertThat(compared.getName()).isEqualTo(expected.getName());
      assertThat(compared.getValue()).isEqualTo(expected.getValue());
      assertThat(compared.getDomain()).isEqualTo(expected.getDomain());
      assertThat(compared.getMaxAge()).isEqualTo(expected.getMaxAge());
    }
  }
}
