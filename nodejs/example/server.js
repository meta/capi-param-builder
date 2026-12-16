/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */
const { createServer } = require('node:http');
const { ParamBuilder } = require('capi-param-builder-nodejs');

const hostname = 'localhost';//'127.0.0.1';
const port = 3000;

const server = createServer((req, res) => {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/plain');

  // Get ETLD+1 as cookie's domain, there're 3 options:
  // 1. (Recommended)Provide a list of etld+1, we'll match your current host with the domain.
  //    const builder = new ParamBuilder(["example.com", "localhost"]);
  // 2. Resolve customized etld+1.
  //    Check example DefaultETLDPlus1Resolver.js under util folder.
  //    const etldPlus1Resolver = new DefaultETLDPlus1Resolver();
  //    const builder = new ParamBuilder(etldPlus1Resolver);
  // 3. Not recommended. Empty input.
  //    We'll provide a guess on your domain by one level down your input host.
  //    const builder = new ParamBuilder();
  const builder = new ParamBuilder(["example.com", "localhost"]);
  // Reads host, query, cookies, referer and client IP from the request. The
  // raw URL and Cookie header are parsed so that a repeated fbclid or _fbc
  // resolves to the first value, as in Client JS.
  builder.processRequestFromContext(req);
  // Save cookies to response
  const responseCookies = [];
  for (const cookie of builder.getCookiesToSet()) {
    responseCookies.push(cookie.name + '=' + cookie.value + '; Max-Age=' + cookie.maxAge + '; Domain=' + cookie.domain + '; Path=/');
  }
  res.setHeader('Set-Cookie', responseCookies);
  // Get fbc
  const fbc = builder.getFbc();
  // Get fbp
  const fbp = builder.getFbp();
  // Get client IP address
  const clientIpAddress = builder.getClientIpAddress();

  const pii1 = builder.getNormalizedAndHashedPII('     John_Smith@gmail.com    ', 'email');
  const pii2 = builder.getNormalizedAndHashedPII('     +001 (616) 954-78 88    ', 'phone');
  const pii3 = builder.getNormalizedAndHashedPII(' 62a14e44f765419d10fea99367361a727c12365e2520f32218d505ed9aa0f62f ', 'email');
  const pii4 = builder.getNormalizedAndHashedPII('   62a14e44f765419d10fea99367361a727c12365e2520f32218d505ed9aa0f62f.AQYBAQAA ', 'email');

  // Pass fbc, fbp, clientIpAddress, email and phone number to CAPI event APIs.

  res.end(
    "getFbc: " + fbc + "\n" +
    "getFbp: " + fbp + "\n" +
    "getClientIpAddress: " + clientIpAddress + "\n" +
    "pii1: " + pii1 + "\n" +
    "pii2: " + pii2 + "\n" +
    "pii3: " + pii3 + "\n" +
    "pii4: " + pii4 + "\n"
  );
});

server.listen(port, hostname, () => {
  console.log(`Server running at http://${hostname}:${port}/`);
});
