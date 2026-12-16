/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */
package com.facebook.capi.sdk.utils;

import com.facebook.capi.sdk.ETLDPlusOneResolver;
import com.facebook.capi.sdk.model.Constants;
import java.net.MalformedURLException;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/** URI Utils to help resolve ETLD+1 from input full URL */
public class URIUtils {
  private String host;
  private ETLDPlusOneResolver etldPlus1Resolver;
  private List<String> domainList;
  private String etldPlusOne;
  private int subDomainIndex = 0;

  /** Constructor */
  public URIUtils() {}

  /**
   * Constructor with customized ETLDPlusOneResolver
   *
   * @param etldPlus1Resolver customized ETLDPlusOneResolver. Implement the ETLDPlusOneResolver
   *     interface.
   */
  public URIUtils(ETLDPlusOneResolver etldPlus1Resolver) {
    this.etldPlus1Resolver = etldPlus1Resolver;
  }

  /**
   * Constructor with list of ETLD+1
   *
   * @param domainList List of ETLD+1 domains may associated with current input
   */
  public URIUtils(List<String> domainList) {
    if (domainList != null && domainList.size() > 0) {
      this.domainList = new ArrayList<String>();

      for (String domain : domainList) {
        String newDomain = extractHostFromHttpHost(domain);
        if (newDomain != null) {
          this.domainList.add(stripTrailingDots(newDomain));
        }
      }
    }
  }

  /** Reset the ETLD+1 value */
  public void resetEtldPlusOne() {
    this.etldPlusOne = null;
  }

  /**
   * Comput the ETLD+1 value from input url domain
   *
   * @param host current URL domain. Eg. http://mytest.test.example.com
   * @return Resolved ETLD+1 value from current domain.eg. example.com
   */
  public String computeETLDPlusOneForHost(String host) {
    if (this.etldPlusOne == null || this.host != host) {
      this.host = host;
      String hostName = extractHostFromHttpHost(host);
      if (hostName != null) {
        // "example.co.uk." is the same site as "example.co.uk".
        hostName = stripTrailingDots(hostName);
      }
      if (hostName != null && !hostName.isEmpty() && isIPAddress(hostName)) {
        this.etldPlusOne = hostName;
        this.subDomainIndex = 0;
      } else {
        this.etldPlusOne = resolveEtldPlusOne(hostName);
        // https://developers.facebook.com/docs/marketing-api/conversions-api/parameters/fbp-and-fbc/
        this.subDomainIndex =
            this.etldPlusOne != null ? this.etldPlusOne.split("\\.").length - 1 : 0;
      }
    }
    return this.etldPlusOne;
  }

  private String resolveEtldPlusOne(String host) {
    if (host == null) {
      return null;
    }

    if (this.etldPlus1Resolver != null) {
      return this.etldPlus1Resolver.resolve(host);
    } else if (this.domainList != null) {
      for (String domain : this.domainList) {
        if (host.equals(domain) || host.endsWith('.' + domain)) {
          return domain;
        }
      }
    }
    // Backup plan: one level down, unless that is a listed public suffix such as co.uk, which
    // browsers refuse as a cookie domain.
    if (host.split("\\.").length > 2) {
      String parent = host.substring(host.indexOf('.') + 1);
      if (!isListedPublicSuffix(parent)) {
        return parent;
      }
    }
    return host;
  }

  private static String stripTrailingDots(String value) {
    int end = value.length();
    while (end > 0 && value.charAt(end - 1) == '.') {
      end--;
    }
    return value.substring(0, end);
  }

  private static boolean isListedPublicSuffix(String domain) {
    String[] labels = domain.toLowerCase(Locale.ROOT).split("\\.", -1);
    if (labels.length != 2) {
      return false;
    }
    List<String> suffixes = Constants.CCTLD_SECOND_LEVEL_PUBLIC_SUFFIXES.get(labels[1]);
    return suffixes != null && suffixes.contains(labels[0]);
  }

  /**
   * Normalize input host. Remove protocol if needed
   *
   * @param host full url
   * @return normalized URL
   */
  protected String extractHostFromHttpHost(String host) {
    // No Host header (HTTP/1.0) is not an error worth a stderr line per request.
    if (host == null || host.isEmpty()) {
      return null;
    }
    if (host.indexOf("://") == -1) {
      // add schema if not present
      host = "http://" + host;
    }
    try {
      URI uri = new URI(host);
      String hostName = uri.toURL().getHost();
      // A Host of only a port (":80") has an empty host name.
      return hostName == null || hostName.isEmpty() ? null : hostName;
    } catch (MalformedURLException | URISyntaxException e) {
      System.err.println("Exception when extract host from input:" + e.getMessage());
      return null;
    }
  }

  /**
   * Check if current host is an IP address
   *
   * @param host host name
   * @return true if input host name is an IP address. False otherwise.
   */
  protected boolean isIPAddress(String host) {
    Pattern ipv4Pattern = Pattern.compile(Constants.IPV4_REGEX);
    boolean isIpv4 = ipv4Pattern.matcher(host).matches();
    if (isIpv4) {
      return true;
    }
    if (host.charAt(0) == '[' && host.charAt(host.length() - 1) == ']') {
      host = host.substring(1, host.length() - 1);
    }
    Pattern ipv6Pattern = Pattern.compile(Constants.IPV6_SEG_REGEX);
    boolean isIpv6 = ipv6Pattern.matcher(host).find();
    return isIpv6;
  }

  /**
   * Get sub domain index
   *
   * @return subDomainIndex
   */
  public int getSubDomainIndex() {
    return this.subDomainIndex;
  }

  /**
   * Get ETLD+1 value
   *
   * @return etld+1
   */
  public String getEtldPlusOne() {
    return this.etldPlusOne;
  }

  /**
   * For unit test
   *
   * @return host
   */
  protected String getHost() {
    return this.host;
  }
}
