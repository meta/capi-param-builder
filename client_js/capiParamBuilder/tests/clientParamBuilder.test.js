/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */
import {
  processAndCollectParams,
  processAndCollectAllParams,
  getFbc,
  getFbp,
  getClientIpAddress,
  getNormalizedAndHashedPII,
} from '../src/clientParamBuilder.js';
import {
  setup_android,
  setup_ios,
} from '../../shared/tests/mock/ebpUnitTestMock.js';
import {
  CLICKTHROUGH_COOKIE_NAME,
  DOMAIN_SCOPED_BROWSER_ID_COOKIE_NAME,
  PII_DATA_TYPE,
} from '../../shared/model/constants.js';
jest.mock('../../shared/version.js', () => ({
  getVersionInfo: () => ({
    version: '1.0.0',
    buildDate: '2025-01-01T00:00:00.000Z',
  }),
}));

describe('Test clientParamBuilder', () => {
  let originalCookie;
  // Expected appendix value for version 1.0.0
  const APPENDIX_NET_NEW_STR = 'AQYCAQAA';
  const APPENDIX_MODIFIED_NEW_STR = 'AQYDAQAA';

  beforeAll(() => {
    originalCookie = document.cookie;
  });
  afterAll(() => {
    Object.defineProperty(document, 'cookie', {
      value: originalCookie,
      writable: true,
    });
  });
  beforeEach(() => {
    Object.defineProperty(document, 'cookie', {
      value: '',
      writable: true,
      configurable: true,
    });
    Object.defineProperty(window, 'location', {
      value: { href: 'http://test.com/', hostname: 'test.com' },
      writable: true,
      configurable: true,
    });
  });
  afterEach(() => {
    jest.resetModules();
    jest.resetAllMocks();
  });

  test('public email API returns exact normalized, rejected and prehashed outputs', () => {
    expect(
      getNormalizedAndHashedPII('  Test.User@Example.COM  ', PII_DATA_TYPE.EMAIL)
    ).toEqual(
      'a97d7a4513204a9cc7cb2f11d72d41a59b18d1ba633d22e58d53c625518f5203.' +
        APPENDIX_NET_NEW_STR
    );
    expect(getNormalizedAndHashedPII('invalid-email', PII_DATA_TYPE.EMAIL)).toBeNull();
    expect(
      getNormalizedAndHashedPII(' 5D41402ABC4B2A76B9719D911017C592 ', PII_DATA_TYPE.EMAIL)
    ).toEqual('5d41402abc4b2a76b9719d911017c592.AQYAAQAA');
  });

  test('processAndCollectParams with fbp only, no fbc pass in from url', () => {
    const params = processAndCollectParams('http://test.com/?test=abc');
    expect(Object.keys(params).length).toEqual(1);
    expect(params[DOMAIN_SCOPED_BROWSER_ID_COOKIE_NAME]).toMatch(
      new RegExp(`^fb.0.[0-9]+.[0-9]+.${APPENDIX_NET_NEW_STR}$`)
    );
  });

  test('processAndCollectParams with fbp and fbc. fbclid input from url', () => {
    const params = processAndCollectParams('http://test.com/?fbclid=abc123');
    expect(Object.keys(params).length).toEqual(2);
    expect(params[DOMAIN_SCOPED_BROWSER_ID_COOKIE_NAME]).toMatch(
      new RegExp(`^fb.0.[0-9]+.[0-9]+.${APPENDIX_NET_NEW_STR}$`)
    );
    expect(params[CLICKTHROUGH_COOKIE_NAME]).toMatch(
      new RegExp(`^fb.0.[0-9]+.abc123.${APPENDIX_NET_NEW_STR}$`)
    );
  });

  test('processAndCollectParams with fbc from cookie', () => {
    document.cookie = '_fbc=fb.1.4567.testCookie.Bg;';
    const params = processAndCollectParams('http://test.com');
    expect(params[CLICKTHROUGH_COOKIE_NAME]).toEqual('fb.1.4567.testCookie.Bg');
  });

  test('processAndCollectParams with fbp from cookie', () => {
    document.cookie = '_fbp=fb.1.4567.1234567.Bg;';
    const params = processAndCollectParams('http://test.com');
    expect(params[DOMAIN_SCOPED_BROWSER_ID_COOKIE_NAME]).toEqual(
      'fb.1.4567.1234567.Bg'
    );
  });

  test('getters warn when read before processAndCollectAllParams resolves', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const paramsPromise = processAndCollectAllParams(
      'http://test.com',
      async () => '2001:db8:85a3::8a2e:370:7334'
    );

    getFbc();
    getClientIpAddress();

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('getFbc()'));
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('getClientIpAddress()')
    );

    await paramsPromise;
    warn.mockRestore();
  });

  test('getFbp does not warn before processAndCollectAllParams resolves', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const paramsPromise = processAndCollectAllParams('http://test.com');

    // _fbp is minted synchronously before the first await, so this read is
    // already correct and must not produce a false alarm.
    expect(getFbp()).not.toEqual('');
    expect(warn).not.toHaveBeenCalled();

    await paramsPromise;
    warn.mockRestore();
  });

  test('getters do not warn once processAndCollectAllParams has resolved', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await processAndCollectAllParams(
      'http://test.com',
      async () => '2001:db8:85a3::8a2e:370:7334'
    );

    getFbc();
    getFbp();
    getClientIpAddress();

    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  test('processAndCollectAllParams android, fetch clickID from ebp', async () => {
    setup_android();
    const params = await processAndCollectAllParams('http://test.com');
    expect(params[CLICKTHROUGH_COOKIE_NAME]).toMatch(
      new RegExp(`^fb.0.[0-9]+.androidClickID.${APPENDIX_NET_NEW_STR}$`)
    );
  });

  // The Android in-app browser answers 404 when it has no click ID
  // (ClickIDResponder.buildFaultedResponse in fbandroid).
  test.each([
    [
      'a 404',
      { status: 404, responseText: 'Cannot fetch from pool, state: -1' },
    ],
    ['an empty 200', { status: 200, responseText: '' }],
    ['a network error', { error: true }],
  ])('processAndCollectAllParams android settles on %s', async (_, answer) => {
    setup_android();
    window.XMLHttpRequest.mockImplementation(function () {
      this.open = () => {};
      this.send = () =>
        setTimeout(() => {
          Object.assign(this, answer, { readyState: 4 });
          answer.error ? this.onerror() : this.onload();
        }, 5);
    });
    const getIpFn = jest.fn(() => '2001:db8::1');
    const params = await Promise.race([
      processAndCollectAllParams('http://test.com', getIpFn),
      new Promise((resolve) => setTimeout(() => resolve('pending'), 1000)),
    ]);
    expect(params).not.toEqual('pending');
    expect(params[CLICKTHROUGH_COOKIE_NAME]).toEqual('');
    expect(getIpFn).toHaveBeenCalledTimes(1);
  });

  test('processAndCollectAllParams ios, fetch clickID from ebp', async () => {
    setup_ios();
    const params = await processAndCollectAllParams('http://test.com');
    expect(params[CLICKTHROUGH_COOKIE_NAME]).toMatch(
      new RegExp(`^fb.0.[0-9]+.iosClickID.${APPENDIX_NET_NEW_STR}$`)
    );
  });

  // Issue #45: the server SDKs return the FBC built from this request, so the
  // client must too, even when an older host-only `_fbc` is listed first.
  // Cookies the page already had are listed before the ones written here.
  function installCookieJar(existing) {
    const written = [];
    Object.defineProperty(document, 'cookie', {
      get: () => [...existing, ...written].join('; '),
      set: (value) => written.push(value.split(';')[0]),
      configurable: true,
    });
  }

  test('processAndCollectAllParams returns the new click ID when an older cookie shadows it', async () => {
    installCookieJar(['_fbc=fb.1.1700000000000.OLD']);
    const params = await processAndCollectAllParams(
      'http://test.com/?fbclid=NEW'
    );
    expect(params[CLICKTHROUGH_COOKIE_NAME]).toMatch(
      new RegExp(`^fb\\.1\\.[0-9]+\\.NEW\\.${APPENDIX_MODIFIED_NEW_STR}$`)
    );
  });

  test('a malformed fbclid escape does not stop collection', async () => {
    // Undo the in-app browser mocks of the tests above.
    window.webkit = null;
    Object.defineProperty(window.navigator, 'userAgent', {
      value: 'Mozilla/5.0 (X11; Linux x86_64)',
      writable: true,
    });
    const params = await processAndCollectAllParams(
      'http://test.com/?fbclid=%E0%A4%A'
    );
    expect(params[CLICKTHROUGH_COOKIE_NAME]).toEqual('');
    expect(params[DOMAIN_SCOPED_BROWSER_ID_COOKIE_NAME]).toMatch(
      new RegExp(`^fb.0.[0-9]+.[0-9]+.${APPENDIX_NET_NEW_STR}$`)
    );
  });

  test.each([
    'xx.1.1700000000000.AAA',
    'fb.a.b.AAA',
    'fb.1x.1700000000000.AAA',
  ])('malformed _fbc %s is not returned', async (fbc) => {
    installCookieJar([`_fbc=${fbc}`]);
    const params = await processAndCollectAllParams('http://test.com');
    expect(params[CLICKTHROUGH_COOKIE_NAME]).toEqual('');
    expect(getFbc()).toEqual('');
  });
  function noInAppBrowser() {
    window.webkit = null;
    Object.defineProperty(window.navigator, 'userAgent', {
      value: 'Mozilla/5.0 (X11; Linux x86_64)',
      writable: true,
    });
  }

  test.each(['a%20b', 'a+b', '%E6%97%A5', 'a%2Fb'])(
    'fbclid=%s, which the Meta Pixel rejects, falls back to the referrer',
    async (clickId) => {
      noInAppBrowser();
      installCookieJar([]);
      Object.defineProperty(document, 'referrer', {
        value: 'https://ref.com/?fbclid=fromReferrer',
        configurable: true,
      });
      try {
        const params = await processAndCollectAllParams(
          `http://test.com/?fbclid=${clickId}`
        );
        expect(params[CLICKTHROUGH_COOKIE_NAME]).toMatch(
          new RegExp(`^fb\\.0\\.[0-9]+\\.fromReferrer\\.${APPENDIX_NET_NEW_STR}$`)
        );
      } finally {
        delete document.referrer;
      }
    }
  );

  test('no fbc at all for a click ID longer than 500 characters, as in the Meta Pixel', async () => {
    noInAppBrowser();
    installCookieJar(['_fbc=fb.1.1700000000000.OLD']);
    const url = `http://test.com/?fbclid=${'a'.repeat(501)}`;
    const params = await processAndCollectAllParams(url);
    expect(params[CLICKTHROUGH_COOKIE_NAME]).toEqual('');
    expect(params[DOMAIN_SCOPED_BROWSER_ID_COOKIE_NAME]).toMatch(/^fb\.0\./);
    expect(processAndCollectParams(url)).not.toHaveProperty(
      CLICKTHROUGH_COOKIE_NAME
    );
    // The existing cookie is left as it was.
    expect(document.cookie).not.toContain('_fbc=fb.0.');
    expect(document.cookie).not.toContain('_fbc=fb.1.1700000000000.OLD.');
  });

  test('an in-app browser click ID is not used when the page click ID is over the limit', async () => {
    setup_android();
    installCookieJar([]);
    const params = await processAndCollectAllParams(
      `http://test.com/?fbclid=${'a'.repeat(501)}`
    );
    expect(params[CLICKTHROUGH_COOKIE_NAME]).toEqual('');
    expect(document.cookie).not.toContain('_fbc=');
  });

  test('dots in the click ID are stored as __DOT__, as in the Meta Pixel', async () => {
    noInAppBrowser();
    installCookieJar([]);
    let params = await processAndCollectAllParams('http://test.com/?fbclid=a.b.c');
    expect(params[CLICKTHROUGH_COOKIE_NAME]).toMatch(
      new RegExp(`^fb\\.0\\.[0-9]+\\.a__DOT__b__DOT__c\\.${APPENDIX_NET_NEW_STR}$`)
    );

    // The same click ID again keeps the existing cookie.
    installCookieJar(['_fbc=fb.1.1700000000000.a__DOT__b.Bg']);
    params = await processAndCollectAllParams('http://test.com/?fbclid=a.b');
    expect(params[CLICKTHROUGH_COOKIE_NAME]).toEqual(
      'fb.1.1700000000000.a__DOT__b.Bg'
    );
  });
  function fbpCookies() {
    return document.cookie
      .split('; ')
      .filter((c) => c.startsWith('_fbp='))
      .map((c) => c.slice('_fbp='.length));
  }

  test.each([
    'fb.1.123.456.AQYBAQIAX',
    '%22fb.1.123.456.AQYBAQIA%22',
    'fb.1.123.',
    'fb.1x.123.456',
  ])('a malformed _fbp %s listed first does not hide the valid one', async (bad) => {
    noInAppBrowser();
    const valid = 'fb.1.1700000000000.987654321.Bg';
    installCookieJar([`_fbp=${bad}`, `_fbp=${valid}`]);
    const params = await processAndCollectAllParams('http://test.com/');
    expect(params[DOMAIN_SCOPED_BROWSER_ID_COOKIE_NAME]).toEqual(valid);
    expect(getFbp()).toEqual(valid);
    // The valid cookie is refreshed in place; no new browser ID is minted.
    expect(new Set(fbpCookies())).toEqual(new Set([bad, valid]));
  });

  test('a new _fbp is minted only when none is well-formed', async () => {
    noInAppBrowser();
    installCookieJar(['_fbp=fb.1.123.456.AQYBAQIAX', '_fbp=junk']);
    const params = await processAndCollectAllParams('http://test.com/');
    expect(params[DOMAIN_SCOPED_BROWSER_ID_COOKIE_NAME]).toMatch(
      new RegExp(`^fb\\.0\\.[0-9]+\\.[0-9]+\\.${APPENDIX_NET_NEW_STR}$`)
    );
    expect(getFbp()).toEqual(params[DOMAIN_SCOPED_BROWSER_ID_COOKIE_NAME]);
  });

  test('_fbc stays first-wins, as in the Meta Pixel', async () => {
    noInAppBrowser();
    installCookieJar(['_fbc=junk', '_fbc=fb.1.1700000000000.AAA']);
    expect(getFbc()).toEqual('');
  });
});
