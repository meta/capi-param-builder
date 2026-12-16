# Copyright (c) Meta Platforms, Inc. and affiliates.
# All rights reserved.

# This source code is licensed under the license found in the
# LICENSE file in the root directory of this source tree.

require_relative 'model/fbc_param_configs'
require_relative 'model/cookie_settings'
require_relative 'model/etld_plus_one_resolver'
require_relative 'model/plain_data_object'
require_relative 'util/request_context_adaptor'
require_relative 'util/pixel_cookie'
require_relative 'release_config'
require 'set'
require 'cgi'

class ParamBuilder
  FBC_NAME = "_fbc"
  FBP_NAME = "_fbp"
  DEFAULT_1PC_AGE = 90 * 24 * 3600
  LANGUAGE_TOKEN = "BQ"  # Original Ruby language token
  SUPPORTED_LANGUAGE_TOKENS = ["AQ", "Ag", "Aw", "BA", "BQ", "Bg"]
  MIN_PAYLOAD_SPLIT_LENGTH = 4
  MAX_PAYLOAD_WITH_LANGUAGE_TOKEN_LENGTH = 5
  MAX_CLICK_ID_LENGTH = 500
  # The Meta Pixel and Client JS take a click ID only if it matches this pattern.
  CLICK_ID_REGEX = /\A[A-Za-z0-9_.~-]+\z/
  DOT_ESCAPE = "__DOT__"
  IPV4_REGEX = /\A(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\z/
  IPV6_REGEX = /\A(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}\z|\A(?:[0-9a-fA-F]{1,4}:){1,7}:\z|\A(?:[0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}\z|\A(?:[0-9a-fA-F]{1,4}:){1,5}(?::[0-9a-fA-F]{1,4}){1,2}\z|\A(?:[0-9a-fA-F]{1,4}:){1,4}(?::[0-9a-fA-F]{1,4}){1,3}\z|\A(?:[0-9a-fA-F]{1,4}:){1,3}(?::[0-9a-fA-F]{1,4}){1,4}\z|\A(?:[0-9a-fA-F]{1,4}:){1,2}(?::[0-9a-fA-F]{1,4}){1,5}\z|\A[0-9a-fA-F]{1,4}:(?::[0-9a-fA-F]{1,4}){1,6}\z|\A:(?::[0-9a-fA-F]{1,4}){1,7}\z|\A::\z|\A(?:[0-9a-fA-F]{1,4}:){6}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\z/
  # Appendix constants
  DEFAULT_FORMAT = 0x01
  LANGUAGE_TOKEN_INDEX = 0x05  # Ruby language token index
  APPENDIX_LENGTH_V1 = 2
  APPENDIX_LENGTH_V2 = 8

  # Appendix type constants
  APPENDIX_NO_CHANGE = 0x00
  APPENDIX_GENERAL_NEW = 0x01
  APPENDIX_NET_NEW = 0x02
  APPENDIX_MODIFIED_NEW = 0x03

  def initialize(input = nil)
    @fbc_params_configs = [FbcParamConfigs.new("fbclid", "", "clickID")]
    @appendix_net_new = get_appendix(APPENDIX_NET_NEW)
    @appendix_modified_new = get_appendix(APPENDIX_MODIFIED_NEW)
    @appendix_no_change = get_appendix(APPENDIX_NO_CHANGE)
    @referrer_url = nil
    @event_source_url = nil

    if input.nil?
      return
    end

    if input.is_a?(Array)
      @domain_list = []
      input.each do |domain_item|
        @domain_list.push(strip_trailing_dots(
          extract_host_from_http_host(to_valid_utf8(domain_item).downcase)))
      end
    elsif input.is_a?(EtldPlusOneResolver)
      @etld_plus_one_resolver = input
    end
  end

  private def get_appendix(appendix_type)
    begin
      version = ReleaseConfig::VERSION
      version_parts = version.split(".")
      major = version_parts[0].to_i
      minor = version_parts[1].to_i
      patch = version_parts[2].to_i

      # Validate appendix type
      valid_types = [APPENDIX_NET_NEW, APPENDIX_GENERAL_NEW, APPENDIX_MODIFIED_NEW]
      if valid_types.include?(appendix_type)
        type_byte = appendix_type
      else
        type_byte = APPENDIX_NO_CHANGE
      end

      # Create byte array
      bytes_array = [
        DEFAULT_FORMAT,        # 0x01 = 1
        LANGUAGE_TOKEN_INDEX,  # 0x05 = 5
        type_byte,            # appendix type
        major,                # Major version number
        minor,                # Minor version number
        patch                 # Patch version number
      ]

      # Convert to bytes and then to base64url-safe string
      byte_data = bytes_array.pack("C*")  # Pack as unsigned chars (bytes)
      # pack("m0") is strict base64; the base64 gem is not a default gem
      # since Ruby 3.4, so Bundler apps without it could not load the SDK
      base64_encoded = [byte_data].pack("m0")
      # Make it URL-safe by replacing characters
      base64url_safe = base64_encoded.tr('+/', '-_').gsub(/=+$/, '')
      return base64url_safe
    rescue Exception => e
      puts "Failed to parse version in appendix: #{e}"
      return LANGUAGE_TOKEN # Fall back to original Ruby language token
    end
  end


  private def pre_process_cookies(cookies, cookie_name)
    # Sanity check
    if cookies.nil? || cookies[cookie_name].nil?
      return nil
    end
    cookie_value = cookies[cookie_name]
    return nil unless PixelCookie.well_formed?(cookie_value)
    # Return the UTF-8 copy well_formed? checked, not a BINARY original.
    cookie_value = cookie_value.dup.force_encoding(Encoding::UTF_8) unless
      cookie_value.encoding == Encoding::UTF_8
    parts = cookie_value.split(".", -1)
    # Append language token if not present
    if parts.size == MIN_PAYLOAD_SPLIT_LENGTH
      updated_cookie_value = cookie_value + "." + @appendix_no_change
      @cookie_to_set_dict[cookie_name] = CookieSettings.new(
        cookie_name, updated_cookie_value, @etld_plus_one, DEFAULT_1PC_AGE)
      return updated_cookie_value
    end
    # No change
    return cookie_value
  end

  private def build_param_configs(
      existing_payload, current_query, prefix, value)
    is_click_id = current_query == "fbclid"
    separator = is_click_id ? "" : "_"

    # Prevent duplication
    duplication_pattern = "#{separator}#{prefix}#{separator}"
    if !existing_payload.nil? && existing_payload.include?(duplication_pattern)
      return existing_payload
    end

    new_segment = "#{prefix}#{separator}#{value}"

    return existing_payload && !existing_payload.empty? ?
      "#{existing_payload}#{separator}#{new_segment}" : new_segment
  end

  # The first value of `key` if it is a non-empty, valid UTF-8 String, as
  # Client JS reads it. Accepts any Hash-like container, including Rails
  # ActionController::Parameters (not a Hash since Rails 5). A nested value
  # from Rack's `fbclid[0]=B` is ignored.
  private def first_query_value(queries, key)
    return nil unless queries.respond_to?(:key?) && queries.respond_to?(:[])
    value = queries[key]
    value = value.first if value.is_a?(Array)
    return nil unless value.is_a?(String) && !value.empty?
    utf8 = value.dup.force_encoding(Encoding::UTF_8)
    utf8.valid_encoding? ? utf8 : nil
  end

  private def valid_click_id(value)
    value if !value.nil? && CLICK_ID_REGEX.match?(value)
  end

  private def get_new_fbc_payload_from_url(queries, referer=nil)
    # Get the new fbc payload
    new_fbc_payload = nil
    @fbc_params_configs.each do |config|
      # Page URL first, then the referer, read as Client JS reads it (not
      # URI.parse, which raises on characters browsers can leave unescaped).
      # A value outside the Meta Pixel's character set counts as absent, as
      # an empty one does.
      referer_param =
        RequestContextAdaptor.first_url_param(referer, config.query)
      query_value = valid_click_id(first_query_value(queries, config.query)) ||
        valid_click_id(first_query_value(referer_param, config.query))
      next if query_value.nil?
      new_fbc_payload = build_param_configs(
        new_fbc_payload, config.query, config.prefix, query_value)
    end
    return new_fbc_payload
  end

  # Visitor input can hold bytes that are not UTF-8 (a raw byte in Host or
  # Referer). Replace them with U+FFFD, as the Node and Python SDKs decode
  # them, so every returned value can be serialized as JSON. Every string
  # comes back as UTF-8, so values from different sources can be joined and
  # compared.
  private def to_valid_utf8(value)
    return value unless value.is_a?(String)
    return value if value.encoding == Encoding::UTF_8 && value.valid_encoding?
    if value.encoding != Encoding::BINARY && value.valid_encoding?
      begin
        return value.encode(
          Encoding::UTF_8, invalid: :replace, undef: :replace)
      rescue EncodingError
        # No converter for this encoding: read its bytes as UTF-8 below.
      end
    end
    utf8 = value.dup.force_encoding(Encoding::UTF_8)
    utf8.valid_encoding? ? utf8 : utf8.scrub
  end

  def process_request(host, queries, cookies, referer=nil)
    utf8_host = to_valid_utf8(host)
    # A custom resolver gets the host string the server delivered when its
    # bytes are already valid UTF-8 (Puma's BINARY strings), so a lookup keyed
    # by the server's own strings still matches.
    resolver_host =
      utf8_host.is_a?(String) && utf8_host.b == host.b ? host : utf8_host
    host = utf8_host
    referer = to_valid_utf8(referer)
    @event_source_url = nil
    compute_etld_plus_one_for_host(host, resolver_host)
    @cookie_to_set_dict = {}
    @cookie_to_set = Set.new()
    @fbc = pre_process_cookies(cookies, FBC_NAME)
    @fbp = pre_process_cookies(cookies, FBP_NAME)

    @referrer_url = referer
    if @referrer_url.is_a?(String) && !@referrer_url.empty?
      @referrer_url = "#{@referrer_url}.#{@appendix_no_change}"
    end

    new_click_id = get_new_fbc_payload_from_url(queries, referer)
    if !new_click_id.nil? && new_click_id.length > MAX_CLICK_ID_LENGTH
      # The Meta Pixel and Client JS send no fbc at all for a click ID longer
      # than 500 characters, not even the existing cookie.
      @fbc = nil
      @cookie_to_set_dict.delete(FBC_NAME)
      new_click_id = nil
    end
    # Dots are stored as __DOT__, as the Meta Pixel and Client JS do.
    new_fbc_payload = new_click_id&.gsub(".", DOT_ESCAPE)

    # fbc update
    updated_fbc_cookie = get_updated_fbc_cookie(@fbc, new_fbc_payload)
    if !updated_fbc_cookie.nil?
      @cookie_to_set_dict[FBC_NAME] = updated_fbc_cookie
      @fbc = updated_fbc_cookie.value
    end
    # fbp update
    updated_fbp_cookie = get_updated_fbp_cookie(@fbp)
    if !updated_fbp_cookie.nil?
      @cookie_to_set_dict[FBP_NAME] = updated_fbp_cookie
      @fbp = updated_fbp_cookie.value
    end
    @cookie_to_set = Set.new(@cookie_to_set_dict.values)
    return @cookie_to_set
  end

  # Process a request from a context object.
  #
  # Accepts either a PlainDataObject (used directly) or any framework
  # request / Rack-style env Hash that RequestContextAdaptor knows how to
  # extract from. Nil falls through to the adapter's empty-default behavior.
  #
  # Note: PlainDataObject carries x_forwarded_for and remote_address for
  # parity with the JS / PHP SDKs, but the Ruby ParamBuilder does not yet
  # implement client-IP attribution; those fields are extracted by the
  # adapter but ignored here.
  def process_request_from_context(context = nil)
    data = context.is_a?(PlainDataObject) ?
      context : RequestContextAdaptor.extract(context)

    process_request(
      data.host,
      data.query_params,
      data.cookies,
      data.referer
    )

    @event_source_url = construct_event_source_url(data)

    return @cookie_to_set
  end

  def get_cookies_to_set()
    return @cookie_to_set
  end

  def get_fbc()
    return @fbc
  end

  def get_fbp()
    return @fbp
  end

  def get_referrer_url()
    return @referrer_url
  end

  def get_event_source_url()
    return @event_source_url
  end

  private def compute_etld_plus_one_for_host(host, resolver_host)
    if @etld_plus_one.nil? || @host.nil?
      @host = host
      # Guard empty/nil host: Ruby's "".split(".") returns [], so naively
      # computing size - 1 would yield -1 and emit malformed `fb.-1.…`
      # cookies. Match Python's behavior: empty host -> nil etld+1, index 0.
      # A Host with only a port (":80") leaves an empty host name too.
      host_name = host.nil? ? "" : extract_host_from_http_host(host)
      if host_name.empty?
        @etld_plus_one = nil
        @sub_domain_index = 0
        return
      end
      # `example.co.uk.` is the same site as `example.co.uk`.
      host_name = strip_trailing_dots(host_name)
      if is_ip_address(host_name)
        @etld_plus_one = maybe_bracket_ipv6(host_name)
        @sub_domain_index = 0
      else
        @etld_plus_one = get_etld_plus_one(host_name, resolver_host)
        @sub_domain_index = [@etld_plus_one.split(".").size - 1, 0].max
      end
    end
  end

  private def extract_host_from_http_host(host)
    if !host.rindex("://").nil?
      host = host.split("://", 2)[1]
    end
    pos_colon = host.rindex(":")
    pos_bracket = host.rindex("]")

    if pos_colon.nil?
      return host
    end
    # if there's no right bracket (not IPv6 host), or colon is after
    # right bracket it's a port separator
    # examples:
    #  [::1]:8080 => trim
    #  google.com:8080 => trim
    if pos_bracket.nil? || pos_colon > pos_bracket
      host = host[0...pos_colon]
    end
    # for IPv6, remove the brackets
    length = host.length
    if length >= 2 && host[0] == "[" && host[length - 1] == "]"
        return host[1 ... length - 1]
    end
    return host
  end

  private def strip_trailing_dots(host)
    last = host.rindex(/[^.]/)
    last.nil? ? host[0, 0] : host[0..last]
  end

  private def is_ip_address(hostname)
    is_ipv4 = IPV4_REGEX.match(hostname)
    if !is_ipv4.nil?
      return true
    end
    is_ipv6 = IPV6_REGEX.match(hostname)
    return !is_ipv6.nil?
  end

  private def maybe_bracket_ipv6(host)
    if host.rindex(":") != nil
      return "[" + host + "]"
    end
    return host
  end

  private def get_etld_plus_one(host_name, resolver_host)
    if !@etld_plus_one_resolver.nil?
      return to_valid_utf8(@etld_plus_one_resolver.resolve(
        strip_trailing_dots(extract_host_from_http_host(resolver_host))))
    elsif !@domain_list.nil?
        @domain_list.each do |domain|
          normalized_host_name = host_name.downcase
          if normalized_host_name == domain ||
            normalized_host_name.end_with?(".#{domain}")
            return domain
          end
        end
    end
    if host_name.count(".") > 2
      return host_name.split(".", 2)[1]
    end
    return host_name
  end

  private def construct_event_source_url(data)
    return nil if data.nil?
    return nil if data.host.nil? || data.host.empty?
    return nil if data.scheme.nil? || data.scheme.empty?

    url = "#{to_valid_utf8(data.scheme).downcase}://#{to_valid_utf8(data.host)}"
    if !data.request_uri.nil? && !data.request_uri.empty?
      url += to_valid_utf8(data.request_uri)
    end
    if url.is_a?(String) && !url.empty?
      url = "#{url}.#{@appendix_net_new}"
    end
    url
  end

  private def get_updated_fbc_cookie(existing_fbc = nil, new_fbc_payload)
    if @fbc_params_configs.nil?
      return nil
    end

    if new_fbc_payload.nil?
      return nil
    end

    cookie_update = false
    is_net_new = false
    if existing_fbc.nil?
      cookie_update = true
      is_net_new = true
    else
      parts = existing_fbc.split(/\./)
      if parts.size < MIN_PAYLOAD_SPLIT_LENGTH
        cookie_update = true
        is_net_new = true
      else
        cookie_update = new_fbc_payload != parts[3]
      end
    end
    if cookie_update == false
      return nil
    end

    current_ms = (Time.now.to_f * 1000).to_i.to_s
    appendix = is_net_new ? @appendix_net_new : @appendix_modified_new
    new_fbc = "fb." +
      @sub_domain_index.to_s +
      "." +
      current_ms +
      "." +
      new_fbc_payload +
      "." +
      appendix
    updated_cookie_setting = CookieSettings.new(
      FBC_NAME, new_fbc, @etld_plus_one, DEFAULT_1PC_AGE)
    return updated_cookie_setting
  end

  private def get_updated_fbp_cookie(existing_fbp = nil)
    if existing_fbp != nil
      return nil
    end
    new_fbp_payload = rand(0..2147483647).to_s
    current_ms = (Time.now.to_f * 1000).to_i.to_s
    new_fbp = "fb." +
      @sub_domain_index.to_s +
      "."  +
      current_ms +
      "." +
      new_fbp_payload +
      "." +
      @appendix_net_new
    updated_cookie_setting = CookieSettings.new(
      FBP_NAME, new_fbp, @etld_plus_one, DEFAULT_1PC_AGE)
    return updated_cookie_setting
  end
end
