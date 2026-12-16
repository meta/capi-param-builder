# Copyright (c) Meta Platforms, Inc. and affiliates.
# All rights reserved.

# This source code is licensed under the license found in the
# LICENSE file in the root directory of this source tree.

require 'cgi'
require 'strscan'
require_relative '../model/plain_data_object'
require_relative 'pixel_cookie'

# Universal Request Context Adaptor for Ruby.
#
# Extracts request data (host, query params, cookies, referer,
# x-forwarded-for, remote address) from a Rack-style environ hash or any
# framework request object that exposes #env (Rack, Rails, Sinatra). Falls
# back to empty defaults for nil or unrecognized inputs.
class RequestContextAdaptor
  HTTP_DEFAULT_PORT = 80
  HTTPS_DEFAULT_PORT = 443
  FBP_NAME = "_fbp"

  def self.extract(request_obj = nil)
    host = ''
    query_params = {}
    cookies = {}
    referer = nil
    x_forwarded_for = nil
    remote_address = nil
    scheme = nil
    request_uri = nil

    if request_obj.nil?
      return PlainDataObject.new(
        host, query_params, cookies, referer, x_forwarded_for, remote_address,
        scheme, request_uri
      )
    end

    begin
      env = resolve_env(request_obj)
      if env.is_a?(Hash) && !env.empty?
        host = wsgi_host(env)
        referer = nilify(env['HTTP_REFERER'])
        x_forwarded_for = nilify(env['HTTP_X_FORWARDED_FOR'])
        remote_address = nilify(env['REMOTE_ADDR'])

        query_params = parse_query_string(env['QUERY_STRING'])
        cookies = parse_cookie_header(env['HTTP_COOKIE'])

        scheme = extract_scheme(env)
        request_uri = extract_request_uri(env)
      end
    rescue StandardError
      # Silently swallow exceptions and return the object with default values.
    end

    PlainDataObject.new(
      host, query_params, cookies, referer, x_forwarded_for, remote_address,
      scheme, request_uri
    )
  end

  def self.resolve_env(request_obj)
    if request_obj.respond_to?(:env) && request_obj.env.is_a?(Hash)
      return request_obj.env
    end
    return request_obj if request_obj.is_a?(Hash)
    nil
  end
  private_class_method :resolve_env

  MALFORMED_ESCAPE = /%(?![0-9A-Fa-f]{2})/

  # Like CGI.parse: every value of a repeated key is kept in order. A value
  # with a malformed escape or invalid UTF-8 becomes "" (as Client JS
  # decodeURIComponent() treats it) instead of being decoded leniently.
  def self.parse_query_string(query_string)
    return {} if query_string.nil? || query_string.to_s.empty?
    query_string.to_s.split('&').each_with_object({}) do |pair, params|
      raw_key, raw_value = pair.split('=', 2)
      key = CGI.unescape(raw_key.to_s)
      next if key.empty?
      (params[key] ||= []) << strict_unescape(raw_value.to_s)
    end
  end

  URL_KEY = /[?#&]([^?#&=]*)(=?)/

  # The first `name` parameter Client JS would read from a full URL, as
  # { name => [value] }, or {}: a parameter starts after any `?`, `#` or `&`,
  # so a hash route (`#/p?fbclid=X`) and `?a=1?fbclid=X` count. A key runs to
  # `=`, `&`, `#` or the end; one that runs into a `?` holds that `?`. Keys
  # and values decode as in parse_query_string. Linear in the URL length.
  def self.first_url_param(url, name)
    return {} unless url.is_a?(String)
    scanner = StringScanner.new(url)
    while scanner.scan_until(URL_KEY)
      raw_key = scanner[1]
      has_value = scanner[2] == '='
      next if !has_value && scanner.peek(1) == '?'
      next unless parse_query_string(raw_key).key?(name)
      return parse_query_string(raw_key) unless has_value
      return parse_query_string("#{raw_key}=#{scanner.scan(/[^&#]*/)}")
    end
    {}
  end

  def self.strict_unescape(raw)
    return '' if MALFORMED_ESCAPE.match?(raw)
    value = CGI.unescape(raw).force_encoding(Encoding::UTF_8)
    value.valid_encoding? ? value : ''
  end
  private_class_method :strict_unescape

  def self.parse_cookie_header(raw_cookie)
    return {} if raw_cookie.nil? || raw_cookie.to_s.empty?
    raw_cookie.to_s.split(';').each_with_object({}) do |pair, hash|
      parts = pair.split('=', 2)
      next unless parts.size == 2
      key = parts[0].strip
      next if key.empty?
      begin
        value = percent_decode(parts[1].strip)
        # First occurrence wins, as in Client JS and the browser's own ordering
        # of same-name cookies (most specific Path, then oldest, first). For
        # `_fbp`, the first well-formed one wins: a malformed `_fbp` listed
        # first would otherwise make ParamBuilder mint a new one, which then
        # replaces the valid cookie on every request.
        next if hash.key?(key) && !(key == FBP_NAME &&
          !PixelCookie.well_formed?(hash[key]) && PixelCookie.well_formed?(value))
        hash[key] = value
      rescue StandardError
        # Per-pair isolation: a single bad cookie (e.g. an encoding error)
        # must not drop the other valid cookies in the same header.
      end
    end
  end
  private_class_method :parse_cookie_header

  # Percent-decode a cookie value WITHOUT converting `+` to space. CGI.unescape
  # applies form decoding (`+` -> ` `), which would corrupt base64 / JWT-like
  # cookie values that legitimately contain `+`.
  #
  # Operates on a BINARY copy first so that gsub-ing ASCII-8BIT bytes (from
  # `pack("H2")`) into a string that already carries UTF-8 multi-byte
  # characters does not raise `Encoding::CompatibilityError`. If the decoded
  # bytes are not valid UTF-8 (e.g. a lone `%FF`), the raw value is kept, as
  # Client JS reads it, instead of a value with replacement characters; any
  # invalid raw bytes are scrubbed so JSON / logging / hashing do not choke.
  def self.percent_decode(value)
    raw = value.to_s
    decoded = raw.b
                 .gsub(/%([0-9a-fA-F]{2})/) { [Regexp.last_match(1)].pack('H2') }
                 .force_encoding(Encoding::UTF_8)
    return decoded if decoded.valid_encoding?
    raw.dup.force_encoding(Encoding::UTF_8).scrub
  end
  private_class_method :percent_decode

  def self.wsgi_host(env)
    host = env['HTTP_HOST']
    return host if host && !host.empty?
    server_name = env['SERVER_NAME']
    return '' if server_name.nil? || server_name.empty?
    server_port = env['SERVER_PORT']
    scheme = env['rack.url_scheme'] || 'http'
    format_host_port(server_name, server_port, scheme)
  end
  private_class_method :wsgi_host

  # Build a host[:port] authority, bracketing bare IPv6 literals. We always
  # bracket bare IPv6 — even when the port is omitted — so that downstream
  # `extract_host_from_http_host` (which treats the last `:` as a port
  # separator when no `]` is present) does not truncate the address.
  def self.format_host_port(host, port, scheme)
    bracketed = host.include?(':') && !host.start_with?('[') ? "[#{host}]" : host
    default_port =
      scheme == 'https' || scheme == 'wss' ? HTTPS_DEFAULT_PORT : HTTP_DEFAULT_PORT
    if port.nil? || port.to_s.empty? || port.to_s == default_port.to_s
      return bracketed
    end
    "#{bracketed}:#{port}"
  end
  private_class_method :format_host_port

  def self.extract_scheme(env)
    raw_str = (env['REQUEST_SCHEME'] || env['rack.url_scheme']).to_s
    return raw_str.downcase unless raw_str.empty?

    https_str = env['HTTPS'].to_s
    return 'https' if !https_str.empty? && https_str.downcase != 'off'
    nil
  end
  private_class_method :extract_scheme

  # Scheme and authority of an absolute-form REQUEST_URI, which WEBrick sets
  # for every request ("http://host/path?query").
  ABSOLUTE_URI_PREFIX = %r{\A[a-zA-Z][a-zA-Z0-9+.\-]*://[^/?#]*}
  private_constant :ABSOLUTE_URI_PREFIX

  def self.extract_request_uri(env)
    raw = env['REQUEST_URI']
    if raw && !raw.to_s.empty?
      uri = raw.to_s
      prefix = uri.b[ABSOLUTE_URI_PREFIX]
      return uri if prefix.nil?
      path = uri.byteslice(prefix.bytesize..-1)
      return path.start_with?('/') ? path : "/#{path}"
    end

    script_name = env['SCRIPT_NAME'].to_s
    path_info = env['PATH_INFO'].to_s
    uri = script_name + path_info
    query_string = env['QUERY_STRING']
    has_qs = query_string && !query_string.to_s.empty?

    return nil if uri.empty? && !has_qs
    uri = '/' if uri.empty?
    uri = "#{uri}?#{query_string}" if has_qs
    uri
  end
  private_class_method :extract_request_uri

  def self.nilify(value)
    return nil if value.nil?
    return nil if value.respond_to?(:empty?) && value.empty?
    value
  end
  private_class_method :nilify
end
