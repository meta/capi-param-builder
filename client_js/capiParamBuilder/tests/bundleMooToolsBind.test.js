/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const bundlePath = path.resolve(
  __dirname,
  '../../dist/clientParamBuilder.bundle.js'
);

// MooTools 1.2's Function#bind, which the 1.2-compat layer of later MooTools
// builds also installs: once arguments are bound, call-time ones are dropped.
const MOOTOOLS_BIND =
  'Function.prototype.bind = function (b, a) { var s = this; ' +
  'if (a != null) a = [].concat(a); ' +
  'return function () { return s.apply(b, a || arguments); }; };';

// Loads the bundle in a browser-like vm context, optionally after `prelude`,
// and prints what processAndCollectAllParams resolves to. It runs in a child
// process so an endless loop is killed by the timeout instead of hanging jest.
const CHILD = `
const fs = require('fs');
const vm = require('vm');
const [bundlePath, prelude] = process.argv.slice(1);
const jar = {};
const sandbox = {
  location: {
    href: 'https://shop.example.com/p?fbclid=IwARtest',
    hostname: 'shop.example.com',
    protocol: 'https:',
    search: '?fbclid=IwARtest',
  },
  document: { referrer: '', getElementsByTagName: () => [] },
  navigator: { userAgent: 'Mozilla/5.0 Chrome/120.0', platform: 'Linux' },
  setTimeout, clearTimeout, console, URL, btoa, atob,
};
Object.defineProperty(sandbox.document, 'cookie', {
  get: () => Object.keys(jar).map((k) => k + '=' + jar[k]).join('; '),
  set: (value) => {
    const pair = value.split(';')[0];
    const eq = pair.indexOf('=');
    jar[pair.slice(0, eq).trim()] = pair.slice(eq + 1);
  },
});
sandbox.window = sandbox;
sandbox.self = sandbox;
const context = vm.createContext(sandbox);
vm.runInContext(prelude, context);
vm.runInContext(fs.readFileSync(bundlePath, 'utf8'), context);
const builder = context.clientParamBuilder;
builder.processAndCollectAllParams(null, () => '2001:db8::1').then(
  (params) => {
    params.email = builder.getNormalizedAndHashedPII('User@Example.com', 'email');
    process.stdout.write(JSON.stringify(params));
  },
  (error) => process.stdout.write(JSON.stringify({ error: String(error) }))
);
`;

function collectParams(prelude) {
  const child = spawnSync(
    process.execPath,
    ['-e', CHILD, bundlePath, prelude],
    {
      encoding: 'utf8',
      timeout: 10000,
    }
  );
  expect(child.signal).toBeNull(); // SIGTERM: killed after 10 s, page frozen
  expect(child.status).toBe(0);
  return JSON.parse(child.stdout);
}

describe('Bundle on pages that replace Function.prototype.bind', () => {
  test('processAndCollectAllParams completes with MooTools 1.2 bind', () => {
    const params = collectParams(MOOTOOLS_BIND);
    expect(params._fbc).toMatch(/^fb\.\d+\.\d+\.IwARtest\./);
    expect(params._fbp).toMatch(/^fb\.\d+\.\d+\.\d+\./);
    expect(params._fbi).toMatch(/^2001:db8::1\./);
    // SHA-256 of "user@example.com", plus the appendix
    expect(params.email).toMatch(
      /^b4c9a289323b21a01c3e940f150eb9b8c542587f1abfd8f0e1cc1ffc5e475514\./
    );
  }, 20000);

  test('MooTools bind changes nothing in the collected params', () => {
    const withMooTools = collectParams(MOOTOOLS_BIND);
    const native = collectParams('');
    expect(Object.keys(withMooTools).sort()).toEqual(
      Object.keys(native).sort()
    );
    expect(withMooTools.email).toBe(native.email);
  }, 20000);

  test('bundle carries no regenerator runtime', () => {
    const bundle = fs.readFileSync(bundlePath, 'utf8');
    // Minification renames the helpers, so also look for strings it keeps.
    expect(bundle).not.toMatch(
      /regeneratorRuntime|_regenerator|Generator is already running|"_invoke"/
    );
  });
});
