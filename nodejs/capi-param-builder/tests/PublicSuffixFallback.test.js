/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const {ParamBuilder} = require('../src/ParamBuilder');
const Constants = require('../src/model/Constants');

function cookieDomain(host) {
  const builder = new ParamBuilder();
  builder.processRequest(host, {}, {});
  return builder.getCookiesToSet()[0].domain;
}

describe('Cookie domain without a domain list', () => {
  test.each([
    ['example.co.uk', 'example.co.uk'],
    ['www.example.co.uk', 'example.co.uk'],
    ['shop.example.com.au', 'example.com.au'],
    ['EXAMPLE.CO.UK', 'EXAMPLE.CO.UK'],
    ['www.example.com', 'example.com'],
    ['example.com', 'example.com'],
    ['myblog.github.io', 'github.io'],
  ])('%s resolves to %s', (host, domain) => {
    expect(cookieDomain(host)).toBe(domain);
  });

  // The PHP SDK strips a fully qualified host's trailing dot first.
  test.each([
    ['example.co.uk.', 'example.co.uk', '2'],
    ['www.example.com.', 'example.com', '1'],
    ['example.com.', 'example.com', '1'],
    ['.', '', '0'],
  ])('trailing-dot host %s gets domain %s and index %s', (host, domain, index) => {
    const builder = new ParamBuilder();
    builder.processRequest(host, {}, {});
    const [cookie] = builder.getCookiesToSet();
    expect(cookie.domain).toBe(domain);
    expect(cookie.value.split('.')[1]).toBe(index);
  });

  test('a trailing-dot domain list entry matches', () => {
    const builder = new ParamBuilder(['example.co.uk.']);
    builder.processRequest('x.y.example.co.uk.', {}, {});
    expect(builder.getCookiesToSet()[0].domain).toBe('example.co.uk');
  });

  test('suffix table is the same as the PHP SDK table', () => {
    const php = fs.readFileSync(
      path.join(__dirname, '../../../php/capi-param-builder/src/model/Constants.php'),
      'utf8'
    );
    const block = php.split("define('CCTLD_SECOND_LEVEL_PUBLIC_SUFFIXES'")[1];
    const expected = {};
    for (const m of block.matchAll(/'([^']+)' => array\(([^)]*)\)/g)) {
      expected[m[1]] = [...m[2].matchAll(/'([^']*)'/g)].map((l) => l[1]);
    }
    expect(Object.keys(expected).length).toBeGreaterThan(30);
    expect(Constants.CCTLD_SECOND_LEVEL_PUBLIC_SUFFIXES).toEqual(expected);
  });
});
