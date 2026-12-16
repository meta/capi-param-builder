/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */
package com.example.springboot.filter;

import com.facebook.capi.sdk.ParamBuilder;
import com.facebook.capi.sdk.model.CookieSetting;
import java.io.IOException;
import java.util.Arrays;
import java.util.List;
import javax.servlet.Filter;
import javax.servlet.FilterChain;
import javax.servlet.ServletException;
import javax.servlet.ServletRequest;
import javax.servlet.ServletResponse;
import javax.servlet.http.Cookie;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

// @Component
public class ParamBuilderFilter implements Filter {

  @Override
  public void doFilter(
      ServletRequest servletRequest, ServletResponse servletResponse, FilterChain filterChain)
      throws IOException, ServletException {

    if (servletRequest instanceof HttpServletRequest
        && servletResponse instanceof HttpServletResponse) {
      // Recommended to use a list of ETLD+1 to resolve the domain
      ParamBuilder paramBuilder = new ParamBuilder(Arrays.asList("example.com", "localhost"));
      // ParamBuilder paramBuilder = new ParamBuilder(new DefaultETLDPlusOneResolver());

      // Note: cast to HttpServletRequest so the SDK can read the headers and cookies.
      // If your service is not guaranteed to run in a web container, build a
      // PlainDataObject and pass it to processRequestFromContext instead.
      HttpServletRequest request = (HttpServletRequest) servletRequest;
      HttpServletResponse response = (HttpServletResponse) servletResponse;
      // processRequestFromContext reads the raw query string and Cookie header, so
      // a repeated fbclid or _fbc resolves to the first value, as in Client JS.
      List<CookieSetting> updatedCookieList = paramBuilder.processRequestFromContext(request);
      for (CookieSetting updatedCookie : updatedCookieList) {
        Cookie cookie = new Cookie(updatedCookie.getName(), updatedCookie.getValue());
        cookie.setMaxAge(updatedCookie.getMaxAge());
        cookie.setDomain(updatedCookie.getDomain());
        cookie.setPath("/");
        response.addCookie(cookie);
      }
      // Following just to print the value in the main page
      request.setAttribute("fbc", paramBuilder.getFbc());
      request.setAttribute("fbp", paramBuilder.getFbp());
      request.setAttribute("controller", "Filter controller");
      filterChain.doFilter(request, response);
    } else {
      filterChain.doFilter(servletRequest, servletResponse);
    }
  }
}
