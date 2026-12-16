/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */
const pb = require('../src/ParamBuilder');
const ParamBuilder = pb.ParamBuilder;
const FbcParamConfig = require('../src/model/FbcParamConfig');
const Constants = require('../src/model/Constants');
const DummyLocalHostTestResolver = require('./DummyLocalHostTestResolver').DummyLocalHostTestResolver;
const DUMMY_TIMESTAMP = 1234567890;
const DUMMY_FBP_PAYLOAD = 2147483647;
const DUMMY_APPENDIX_NO_CHANGE = 'AQQAAQAA';
const DUMMY_APPENDIX_NET_NEW = 'AQQCAQAA';
const DUMMY_APPENDIX_MODIFIED_NEW = 'AQQDAQAA';
const DUMMY_FBC_VALUE = "fb.1." + DUMMY_TIMESTAMP + ".abcd." + DUMMY_APPENDIX_NET_NEW;
const DUMMY_FBP_VALUE = "fb.1."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW;
jest.mock('../package.json', () => ({version: '1.0.0'}));

describe('ParamBuilder base unit test', () => {
  beforeAll(() => {
    jest.spyOn(Date, 'now').mockImplementation(() => DUMMY_TIMESTAMP);
    jest.spyOn(Math, 'random').mockImplementation(() => 1);
  });

  test('testProcessRequestWithDummyResolver', () => {
    const dummy_resolver = new DummyLocalHostTestResolver('example.com');
    const builder = new ParamBuilder(dummy_resolver);
    const updated_cookies = builder.processRequest('a.builder.example.com:8080', {fbclid: 'abcd'}, '');
    expect(updated_cookies.length).toEqual(2);

    for (const cookie of updated_cookies) {
      if (cookie.name === '_fbc') {
        expect(cookie.value).toEqual(DUMMY_FBC_VALUE);
        expect(cookie.domain).toEqual("example.com");
      } else {
        expect(cookie.name).toEqual("_fbp");
        expect(cookie.value).toEqual(DUMMY_FBP_VALUE);
      }
    }
  });

  test('testProcessRequestWithDomainList', () => {
    const builder = new ParamBuilder(['example.com', 'test.com']);
    const updated_cookies = builder.processRequest('https://a.builder.example.com:8080', {fbclid: 'abcd'}, '');

    expect(updated_cookies.length).toEqual(2);
    for (const cookie of updated_cookies) {
      if (cookie.name === '_fbc') {
        expect(cookie.value).toEqual(DUMMY_FBC_VALUE);
        expect(cookie.domain).toEqual("example.com");
      } else {
        expect(cookie.name).toEqual("_fbp");
        expect(cookie.value).toEqual(DUMMY_FBP_VALUE);
      }
    }
  });

  test('testProcessRequestWithDomainListWithHttp', () => {
    const builder = new ParamBuilder(['http://example.com:8080', 'https://test.com']);
    const updated_cookies = builder.processRequest('http://a.builder.example.com', {fbclid: 'abcd'}, '');

    expect(updated_cookies.length).toEqual(2);
    for (const cookie of updated_cookies) {
      if (cookie.name === '_fbc') {
        expect(cookie.value).toEqual(DUMMY_FBC_VALUE);
        expect(cookie.domain).toEqual("example.com");
      } else {
        expect(cookie.name).toEqual("_fbp");
        expect(cookie.value).toEqual(DUMMY_FBP_VALUE);
      }
    }
  });

  test('testProcessRequestWithEmptyInput', () => {
    const builder = new ParamBuilder();
    const updated_cookies = builder.processRequest('a.builder.example.com:8080', {fbclid: 'abcde'}, '');

    expect(updated_cookies.length).toEqual(2);
    for (const cookie of updated_cookies) {
      if (cookie.name === '_fbc') {
        expect(cookie.value).toEqual("fb.2." + DUMMY_TIMESTAMP + ".abcde." + DUMMY_APPENDIX_NET_NEW);
        expect(cookie.value).toEqual(builder.getFbc());
        expect(cookie.domain).toEqual("builder.example.com");
      } else {
        expect(cookie.name).toEqual("_fbp");
        expect(cookie.value).toEqual("fb.2."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);
        expect(cookie.value).toEqual(builder.getFbp());
      }
    }
  });

  test('testProcessRequestWithExistingCookie, add language token', () => {
    const sampleEtldPlus1Resolver = new DummyLocalHostTestResolver();
    const builder = new ParamBuilder(sampleEtldPlus1Resolver);
    const updated_cookies = builder.processRequest(
      'a.builder.example.com:8080',
      {
        fbclid: 'abc',
      },
      {
        '_fbc': 'fb.1.123.abc',
      }
    );
    // fbc not upated
    expect(updated_cookies.length).toEqual(2);
    expect(builder.getFbc()).toEqual('fb.1.123.abc.' + DUMMY_APPENDIX_NO_CHANGE);
    for (const cookie of updated_cookies) {
      if (cookie.name === '_fbc') {
        expect(cookie.value).toEqual('fb.1.123.abc.' + DUMMY_APPENDIX_NO_CHANGE);
        expect(cookie.domain).toEqual("a.builder.example.com");
      } else {
        expect(cookie.name).toEqual("_fbp");
        expect(cookie.value).toEqual("fb.3."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);
        expect(cookie.domain).toEqual("a.builder.example.com");
      }
    }
  });

    test('testProcessRequestWithExistingCookie, backward compatible with appendix V1', () => {
    const sampleEtldPlus1Resolver = new DummyLocalHostTestResolver();
    const builder = new ParamBuilder(sampleEtldPlus1Resolver);
    const updated_cookies = builder.processRequest(
      'a.builder.example.com:8080',
      {
        fbclid: 'abc',
      },
      {
        '_fbc': 'fb.1.123.abc.BA',
        '_fbp': 'fb.1.123.123456.BA',
      }
    );
    // fbc not upated
    expect(updated_cookies.length).toEqual(0);
    expect(builder.getFbc()).toEqual('fb.1.123.abc.BA');
    expect(builder.getFbp()).toEqual('fb.1.123.123456.BA');
  });

  test('testProcessRequestWithOutdatedCookie', () => {
    const builder = new ParamBuilder();
    const updated_cookies = builder.processRequest(
      'a.builder.example.com:8080',
      {
        fbclid: 'def',
      },
      {
        '_fbc':'fb.1.123.abc',
      }
    );
    expect(updated_cookies.length).toEqual(2);
    for (const cookie of updated_cookies) {
      if (cookie.name === '_fbc') {
        expect(cookie.value).toEqual('fb.2.' + DUMMY_TIMESTAMP + '.def.' + DUMMY_APPENDIX_MODIFIED_NEW);
        expect(cookie.domain).toEqual("builder.example.com");
      } else {
        expect(cookie.name).toEqual("_fbp");
        expect(cookie.value).toEqual("fb.2."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);
      }
    }
  });

  test('testProcessRequest with invalid existing cookie', () => {
    const builder = new ParamBuilder();
    const invalid_cookie_1 = builder.processRequest(
      'a.builder.example.com:8080',
      {},
      {
        '_fbc':'fb.1.123.abc.invalid', // invalid format
        '_fbp': 'fb.1.123.', // invalid format
      }
    );
    expect(invalid_cookie_1.length).toEqual(1);
    expect(builder.getFbc()).toEqual(null);
    expect(invalid_cookie_1[0].name).toEqual("_fbp");
    expect(invalid_cookie_1[0].value).toEqual("fb.2."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);

     const invalid_cookie_2 = builder.processRequest(
      'a.builder.example.com:8080',
      {},
      {
        '_fbc':'fb1.1.123.abc', // invalid format
        '_fbp':'fb.1b.123.', // invalid format
      }
    );
    expect(invalid_cookie_2.length).toEqual(1);
    expect(invalid_cookie_2[0].name).toEqual("_fbp");
    expect(invalid_cookie_2[0].value).toEqual("fb.2."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);

    const invalid_cookie_3 = builder.processRequest(
      'a.builder.example.com:8080',
      {},
      {
        '_fbc':'fb.1.123aa.abc', // invalid format
        '_fbp':'fb.000000.123_1.test', // invalid format
      }
    );
    expect(invalid_cookie_3.length).toEqual(1);
    expect(invalid_cookie_3[0].name).toEqual("_fbp");
    expect(invalid_cookie_3[0].value).toEqual("fb.2."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);
  });

  // Issue #45 case 4: Client JS and Meta's `_fbc` parser accept any
  // 8-character appendix, so the server must keep these cookies too.
  test.each(['AAAAAAAA', 'abcdefgh', '!!!!!!!!'])(
    'keeps _fbc and _fbp cookies with 8-character appendix %s',
    (appendix) => {
      const fbc = `fb.1.123.abc.${appendix}`;
      const fbp = `fb.1.123.456.${appendix}`;
      const builder = new ParamBuilder();
      const cookies = builder.processRequest('walmart.com', {}, { _fbc: fbc, _fbp: fbp });
      expect(builder.getFbc()).toEqual(fbc);
      expect(builder.getFbp()).toEqual(fbp);
      expect(cookies.length).toEqual(0);

      builder.processRequest('walmart.com', { fbclid: 'abc' }, { _fbc: fbc });
      expect(builder.getFbc()).toEqual(fbc);

      builder.processRequest('walmart.com', { fbclid: 'def' }, { _fbc: fbc });
      expect(builder.getFbc()).toEqual(`fb.1.${DUMMY_TIMESTAMP}.def.${DUMMY_APPENDIX_MODIFIED_NEW}`);
    }
  );

  // Issue #45: only a non-empty string is a click ID; Express `qs` hands
  // over arrays and objects for repeated or bracketed parameters.
  test.each([[['A', 'B']], [['B']], [{ a: 'B' }], [''], [42]])(
    'ignores non-string or empty fbclid %j',
    (value) => {
      const builder = new ParamBuilder();
      builder.processRequest('walmart.com', { fbclid: value }, {});
      expect(builder.getFbc()).toEqual(null);
    }
  );

  test('falls back to the referer when the page fbclid is empty', () => {
    const builder = new ParamBuilder();
    builder.processRequest('walmart.com', { fbclid: '' }, {}, 'https://walmart.com/?fbclid=REF');
    expect(builder.getFbc()).toEqual(`fb.1.${DUMMY_TIMESTAMP}.REF.${DUMMY_APPENDIX_NET_NEW}`);
  });

  test('has no fbc for a click ID longer than 500 characters, as the Meta Pixel does', () => {
    const builder = new ParamBuilder();
    builder.processRequest('walmart.com', { fbclid: 'a'.repeat(501) }, {});
    expect(builder.getFbc()).toEqual(null);

    builder.processRequest('walmart.com', {}, {}, `https://walmart.com/?fbclid=${'r'.repeat(501)}`);
    expect(builder.getFbc()).toEqual(null);

    // The existing cookie is not used either, and a 4-part cookie is not rewritten.
    for (const existing of [`fb.1.123.abc.${DUMMY_APPENDIX_NO_CHANGE}`, 'fb.1.123.abc']) {
      const cookies = builder.processRequest('walmart.com', { fbclid: 'a'.repeat(501) }, { _fbc: existing });
      expect(builder.getFbc()).toEqual(null);
      expect(cookies.map((c) => c.name)).not.toContain('_fbc');
    }

    builder.processRequest('walmart.com', { fbclid: 'a'.repeat(500) }, {});
    expect(builder.getFbc()).toEqual(`fb.1.${DUMMY_TIMESTAMP}.${'a'.repeat(500)}.${DUMMY_APPENDIX_NET_NEW}`);

    // The limit applies before dots are escaped.
    builder.processRequest('walmart.com', { fbclid: 'a.'.repeat(250) }, {});
    expect(builder.getFbc()).toEqual(`fb.1.${DUMMY_TIMESTAMP}.${'a__DOT__'.repeat(250)}.${DUMMY_APPENDIX_NET_NEW}`);
  });

  test.each(['日本', '\u{1F600}', 'a b', 'a+b', 'a%41', 'a/b', 'a=b', 'a\tb'])(
    'ignores the click ID %j, which the Meta Pixel rejects, and falls back to the referer',
    (clickId) => {
      const builder = new ParamBuilder();
      builder.processRequest('walmart.com', { fbclid: clickId }, {});
      expect(builder.getFbc()).toEqual(null);

      builder.processRequest('walmart.com', { fbclid: clickId }, {}, 'https://walmart.com/?fbclid=fromReferer');
      expect(builder.getFbc()).toEqual(`fb.1.${DUMMY_TIMESTAMP}.fromReferer.${DUMMY_APPENDIX_NET_NEW}`);
    }
  );

  test('ignores a referer click ID outside the Meta Pixel character set', () => {
    const builder = new ParamBuilder();
    builder.processRequest('walmart.com', {}, {}, 'https://walmart.com/?fbclid=a%20b');
    expect(builder.getFbc()).toEqual(null);

    builder.processRequest('walmart.com', { fbclid: 'Az09_-~' }, {});
    expect(builder.getFbc()).toEqual(`fb.1.${DUMMY_TIMESTAMP}.Az09_-~.${DUMMY_APPENDIX_NET_NEW}`);
  });

  test('a malformed _fbp listed first does not make processRequestFromContext replace the valid one', () => {
    const valid = `fb.1.1700000000000.987654321.${DUMMY_APPENDIX_NO_CHANGE}`;
    const builder = new ParamBuilder();
    const cookies = builder.processRequestFromContext({
      headers: { host: 'walmart.com', cookie: `_fbp=fb.1.123.456.AQYBAQIAX; _fbp=${valid}` },
      url: '/',
    });
    expect(builder.getFbp()).toEqual(valid);
    expect(cookies.map((c) => c.name)).not.toContain('_fbp');

    // Only when no _fbp is well-formed is a new one minted.
    builder.processRequestFromContext({
      headers: { host: 'walmart.com', cookie: '_fbp=fb.1.123.456.AQYBAQIAX; _fbp=junk' },
      url: '/',
    });
    expect(builder.getFbp()).toEqual(`fb.1.${DUMMY_TIMESTAMP}.${DUMMY_FBP_PAYLOAD}.${DUMMY_APPENDIX_NET_NEW}`);
  });

  test('stores dots in the click ID as __DOT__, as the Meta Pixel does', () => {
    const builder = new ParamBuilder();
    const cookies = builder.processRequest('walmart.com', { fbclid: 'a.b.c' }, {});
    const fbc = `fb.1.${DUMMY_TIMESTAMP}.a__DOT__b__DOT__c.${DUMMY_APPENDIX_NET_NEW}`;
    expect(builder.getFbc()).toEqual(fbc);
    expect(cookies.find((c) => c.name === '_fbc').value).toEqual(fbc);

    // The same click ID again keeps the existing cookie.
    const existing = `fb.1.123.a__DOT__b__DOT__c.${DUMMY_APPENDIX_NO_CHANGE}`;
    builder.processRequest('walmart.com', { fbclid: 'a.b.c' }, { _fbc: existing });
    expect(builder.getFbc()).toEqual(existing);
  });

  test.each(['not a url', 'http://[bad', '?fbclid=%E0%A4'])(
    'a malformed referer %s does not throw',
    (referer) => {
      const builder = new ParamBuilder();
      expect(() => builder.processRequest('walmart.com', {}, {}, referer)).not.toThrow();
      expect(builder.getFbc()).toEqual(null);
      expect(builder.getFbp()).not.toEqual(null);
    }
  );

  test.each([
    'https://exa mple.com/?fbclid=REF',
    'https://walmart.com/p?x=a|b{c}^d`e&fbclid=REF#frag',
    'https://walmart.com/?fbclid=REF&fbclid=OTHER',
    'https://walmart.com/#fbclid=REF',
  ])('reads the first referer fbclid from %s', (referer) => {
    const builder = new ParamBuilder();
    builder.processRequest('walmart.com', {}, {}, referer);
    expect(builder.getFbc()).toEqual(`fb.1.${DUMMY_TIMESTAMP}.REF.${DUMMY_APPENDIX_NET_NEW}`);
  });

  test('an empty first referer fbclid hides later ones, as in Client JS', () => {
    const builder = new ParamBuilder();
    builder.processRequest('walmart.com', {}, {}, 'https://walmart.com/?fbclid=&fbclid=RB');
    expect(builder.getFbc()).toEqual(null);
  });

  test.each(['zz', 'AAAAAAA', 'AAAAAAAAA'])(
    'rejects _fbc cookie with appendix %s',
    (appendix) => {
      const builder = new ParamBuilder();
      builder.processRequest('walmart.com', {}, { _fbc: `fb.1.123.abc.${appendix}` });
      expect(builder.getFbc()).toEqual(null);
    }
  );

  test('testProcessRequestWithExistingCookie, contains v1 language token', () => {
    const builder = new ParamBuilder(['http://example.com:8080', 'https://test.com']);
    const updated_cookies = builder.processRequest(
      'a.builder.example.com:8080',
      null,
      {
        '_fbc':'fb.1.123.abc.Bg', // contains language token
      }
    );
    expect(updated_cookies.length).toEqual(1);
    expect(updated_cookies[0].name).toEqual("_fbp");
    expect(updated_cookies[0].value).toEqual("fb.1."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);
    expect(builder.getFbc()).toEqual('fb.1.123.abc.Bg');
  });

  test('testProcessRequestWithIP', () => {
    const etldPlus1Resolver = (host) => {throw new Error('')};
    const builder = new ParamBuilder(etldPlus1Resolver);
    const updated_cookies = builder.processRequest(
        '127.0.0.1:8080',
        {
          fbclid: 'abc',
        },
        null
    );
    expect(updated_cookies.length).toEqual(2);
    for (const cookie of updated_cookies) {
      if (cookie.name === '_fbc') {
        expect(cookie.value).toEqual("fb.0."+ DUMMY_TIMESTAMP + ".abc." + DUMMY_APPENDIX_NET_NEW);
        expect(cookie.domain).toEqual("127.0.0.1");
      } else {
        expect(cookie.name).toEqual("_fbp");
        expect(cookie.value).toEqual("fb.0."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);
      }
    }
  });

  test('testProcessRequestWithIPv6', () => {
    const etldPlus1Resolver = (host) => {throw new Error('')};
    const builder = new ParamBuilder(etldPlus1Resolver);
    const updated_cookies = builder.processRequest(
        '[::1]:8080',
        {
          fbclid: 'abcd',
        },
        {},
        'example.com'
    );
    expect(updated_cookies.length).toEqual(2);
    for (const cookie of updated_cookies) {
      if (cookie.name === '_fbc') {
        expect(cookie.value).toEqual("fb.0."+ DUMMY_TIMESTAMP + ".abcd." + DUMMY_APPENDIX_NET_NEW);
        expect(cookie.domain).toEqual("[::1]");
      } else {
        expect(cookie.name).toEqual("_fbp");
        expect(cookie.value).toEqual("fb.0."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);
      }
    }
  });


  test('testProcessRequestWithReferralWithoutProtocol', () => {
    const builder = new ParamBuilder();
    const updated_cookies = builder.processRequest(
        '[::1]:8080',
        null,
        undefined,
        'example.com?fbclid=test123'
    );
    expect(updated_cookies.length).toEqual(2);
    for (const cookie of updated_cookies) {
      if (cookie.name === '_fbc') {
        expect(cookie.value).toEqual("fb.0."+ DUMMY_TIMESTAMP + ".test123." + DUMMY_APPENDIX_NET_NEW);
        expect(cookie.domain).toEqual("[::1]");
      } else {
        expect(cookie.name).toEqual("_fbp");
        expect(cookie.value).toEqual("fb.0."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);
      }
    }
  });

  test('testProcessRequestWithQueryAndReferer', () => {
    const builder = new ParamBuilder();
    const updated_cookies = builder.processRequest(
        'https://a.builder.example.com:8080',
        {'fbclid': 'test123'},
        null,
        'example.com?fbclid=456test'
    );
    expect(updated_cookies.length).toEqual(2);
    for (const cookie of updated_cookies) {
      if (cookie.name === '_fbc') {
        expect(cookie.value).toEqual("fb.2."+ DUMMY_TIMESTAMP + ".test123." + DUMMY_APPENDIX_NET_NEW);
        expect(cookie.domain).toEqual("builder.example.com");
      } else {
        expect(cookie.name).toEqual("_fbp");
        expect(cookie.value).toEqual("fb.2."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);
      }
    }
  });

  test('testProcessRequestWithParamConfig', () => {
    const builder = new ParamBuilder();
    // Override existing value for unit test only
    builder.fbc_param_configs = [
      new FbcParamConfig('fbclid', '', 'clickID'),
      new FbcParamConfig('query', 'test', 'test123')
    ];
    const updated_cookies = builder.processRequest(
        'https://a.builder.example.com:8080',
        {
          'fbclid': 'test123',
          'query': 'placeholder'
        },
        null,
        'example.com?fbclid=456test'
    );
    expect(updated_cookies.length).toEqual(2);
    expect(builder.getFbc()).toEqual("fb.2."+ DUMMY_TIMESTAMP + ".test123_test_placeholder." + DUMMY_APPENDIX_NET_NEW);
    expect(builder.getFbp()).toEqual("fb.2."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);
  });

  test('testProcessRequestWithParamConfigMixReferrerAndQuery', () => {
    const builder = new ParamBuilder();
    // Override existing value for unit test only
    builder.fbc_param_configs = [
      new FbcParamConfig('fbclid', '', 'clickID'),
      new FbcParamConfig('query', 'test', 'test123')
    ];
    const updated_cookies = builder.processRequest(
        'https://a.builder.example.com:8080',
        {
          'balabala': 'test123',
          'query': 'placeholder'
        },
        null,
        'example.com?fbclid=456test'
    );
    expect(updated_cookies.length).toEqual(2);
    expect(builder.getFbc()).toEqual("fb.2."+ DUMMY_TIMESTAMP + ".456test_test_placeholder." + DUMMY_APPENDIX_NET_NEW);
    expect(builder.getFbp()).toEqual("fb.2."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);
  });

  test('testProcessRequestWithParamConfigNoMatched', () => {
    const builder = new ParamBuilder();
    // Override existing value for unit test only
    builder.fbc_param_configs = [
      new FbcParamConfig('fbclid', '', 'clickID'),
      new FbcParamConfig('query', 'test', 'test123')
    ];
    const updated_cookies = builder.processRequest(
        'https://a.builder.example.com:8080',
        {
          'balabala': 'test123',
          'tmp': 'placeholder'
        },
        null,
        'example.com?fbclidtest=456test'
    );
    expect(updated_cookies.length).toEqual(1);
    expect(builder.getFbc()).toEqual(null);
    expect(builder.getFbp()).toEqual("fb.2."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);
  });

  test('testProcessRequestWithParamConfigPartiallyMatched', () => {
    const builder = new ParamBuilder();
    // Override existing value for unit test only
    builder.fbc_param_configs = [
      new FbcParamConfig('fbclid', '', 'clickID'),
      new FbcParamConfig('query', 'test', 'test123')
    ];
    const updated_cookies = builder.processRequest(
        'https://a.builder.example.com:8080',
        {
          'balabala': 'test123',
          'query': 'placeholder'
        },
        null,
        'example.com?fbclidtest=456test'
    );
    expect(updated_cookies.length).toEqual(2);
    expect(builder.getFbc()).toEqual("fb.2." + DUMMY_TIMESTAMP + ".test_placeholder." + DUMMY_APPENDIX_NET_NEW);
    expect(builder.getFbp()).toEqual("fb.2."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);
  });

    test('testProcessRequestWithParamConfig all matched', () => {
    const builder = new ParamBuilder();
    // Override existing value for unit test only
    builder.fbc_param_configs = [
      new FbcParamConfig('fbclid', '', 'clickID'),
      new FbcParamConfig('query', 'test', 'test123')
    ];
    const updated_cookies = builder.processRequest(
        'https://a.builder.example.com:8080',
        {
          'fbclid': 'test123',
          'query': 'placeholder'
        },
        null,
        'example.com?fbclidtest=456test'
    );
    expect(updated_cookies.length).toEqual(2);
    expect(builder.getFbc()).toEqual("fb.2." + DUMMY_TIMESTAMP + ".test123_test_placeholder." + DUMMY_APPENDIX_NET_NEW);
    expect(builder.getFbp()).toEqual("fb.2."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);
  });

   test('testProcessRequestWithParamConfig all matched with duplication, only keep the first one', () => {
    const builder = new ParamBuilder();
    // Override existing value for unit test only
    builder.fbc_param_configs = [
      new FbcParamConfig('fbclid', '', 'clickID'),
      new FbcParamConfig('query', 'test', 'test123')
    ];
    const updated_cookies = builder.processRequest(
        'https://a.builder.example.com:8080',
        {
          'abcd': 'efg',
          'query': 'placeholder2'
        },
        null,
        'example.com?fbclid=test123_test_balabala'
    );
    expect(updated_cookies.length).toEqual(2);
    expect(builder.getFbc()).toEqual("fb.2." + DUMMY_TIMESTAMP + ".test123_test_balabala." + DUMMY_APPENDIX_NET_NEW);
    expect(builder.getFbp()).toEqual("fb.2."+ DUMMY_TIMESTAMP + "." + DUMMY_FBP_PAYLOAD + "." + DUMMY_APPENDIX_NET_NEW);
  });
});
