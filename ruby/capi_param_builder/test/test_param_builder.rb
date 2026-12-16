# Copyright (c) Meta Platforms, Inc. and affiliates.
# All rights reserved.

# This source code is licensed under the license found in the
# LICENSE file in the root directory of this source tree.

# minitest
require 'minitest/autorun'
require 'open3'
require_relative '../lib/capi_param_builder'
require 'test_etld_plus_one_resolver'
require_relative '../lib/model/fbc_param_configs'

APPENDIX_NET_NEW = "AQUCAQAB"
APPENDIX_MODIFIED_NEW = "AQUDAQAB"
APPENDIX_NO_CHANGE = "AQUAAQAB"

# Save the original value before any tests run
ORIGINAL_VERSION = ReleaseConfig::VERSION
# Remove and redefine the constant before all tests
ReleaseConfig.send(:remove_const, :VERSION)
ReleaseConfig::VERSION = "1.0.1"
# Restore the original value after all tests
Minitest.after_run do
  ReleaseConfig.send(:remove_const, :VERSION)
  ReleaseConfig::VERSION = ORIGINAL_VERSION
end

class TestParamBuilder < Minitest::Test
    def test_override_different_versions
        tmp_original_version = ReleaseConfig::VERSION
        ReleaseConfig.send(:remove_const, :VERSION)
        ReleaseConfig.const_set(:VERSION, "1.15.24")
        assert_equal "1.15.24", ReleaseConfig::VERSION
        builder = ParamBuilder.new()
        appendix_net_new = builder.send(:get_appendix, ParamBuilder::APPENDIX_NET_NEW)
        assert_equal(appendix_net_new, "AQUCAQ8Y")
        appendix_modified_new = builder.send(:get_appendix, ParamBuilder::APPENDIX_MODIFIED_NEW)
        assert_equal(appendix_modified_new, "AQUDAQ8Y")
        appendix_no_change = builder.send(:get_appendix, ParamBuilder::APPENDIX_NO_CHANGE)
        assert_equal(appendix_no_change, "AQUAAQ8Y")
    ensure
        ReleaseConfig.send(:remove_const, :VERSION)
        ReleaseConfig.const_set(:VERSION, tmp_original_version)
    end

    def test_override_different_versions_exception
        tmp_original_version = ReleaseConfig::VERSION
        ReleaseConfig.send(:remove_const, :VERSION)
        ReleaseConfig.const_set(:VERSION, nil)
        builder = ParamBuilder.new()
        appendix_net_new = builder.send(:get_appendix, ParamBuilder::APPENDIX_NET_NEW)
        assert_equal(appendix_net_new, "BQ")
        appendix_no_change = builder.send(:get_appendix, ParamBuilder::APPENDIX_NO_CHANGE)
        assert_equal(appendix_no_change, "BQ")
    ensure
        ReleaseConfig.send(:remove_const, :VERSION)
        ReleaseConfig.const_set(:VERSION, tmp_original_version)
    end

    def test_loads_without_base64_gem
        # Under Bundler on Ruby 3.4+, `require 'base64'` raises LoadError
        # unless the app's Gemfile lists the gem. Simulate that in a child.
        lib = File.expand_path('../lib/capi_param_builder', __dir__)
        script = <<~RUBY
            module Kernel
              alias_method :original_require, :require
              def require(name)
                raise LoadError, 'cannot load such file -- base64' if name == 'base64'
                original_require(name)
              end
            end
            require #{lib.inspect}
            ReleaseConfig.send(:remove_const, :VERSION)
            ReleaseConfig.const_set(:VERSION, '1.15.24')
            print ParamBuilder.new.send(:get_appendix, ParamBuilder::APPENDIX_NET_NEW)
        RUBY
        output, status = Open3.capture2e(RbConfig.ruby, '-e', script)
        assert(status.success?, output)
        assert_equal("AQUCAQ8Y", output)
    end

    def test_process_request_with_fbc_fbp_updated
        builder = ParamBuilder.new()
        cookie_to_update = builder.process_request(
            "localhost",
            {"fbclid"=>"test123", "utm"=>"test"},
            {"test"=>"value", "_fbc"=>"fb.1.2.test_fbc"},
            "example.com?fbclid=test345")
        assert_equal(2, cookie_to_update.size())
        assert_contains(".test123.#{APPENDIX_MODIFIED_NEW}", builder.get_fbc())
        assert_contains("fb.0.", builder.get_fbp())
        for cookie in cookie_to_update do
            if cookie.name == '_fbc'
                assert cookie.value.end_with?(".test123.#{APPENDIX_MODIFIED_NEW}")
                assert_contains('fb.0.', cookie.value)
                assert_contains("localhost", cookie.domain)
            else
                assert_equal(ParamBuilder::FBP_NAME, cookie.name)
                assert cookie.value.end_with?(APPENDIX_NET_NEW)
                assert_equal("localhost", cookie.domain)
            end
        end
        assert_equal(cookie_to_update, builder.get_cookies_to_set())
    end

    def test_process_request_with_fbc_fbp_update_no_cookie
        builder = ParamBuilder.new(["example.com"])
        cookie_to_update = builder.process_request(
            "https://balablaba.example.com:9090",
            {"fbclid"=>"test123", "utm"=>"test"},
            {},
            "example.com")
        assert_equal(2, cookie_to_update.size())
        assert builder.get_fbc().end_with?(".test123.#{APPENDIX_NET_NEW}")
        assert_contains("fb.1.", builder.get_fbp())
        assert builder.get_fbp().end_with?(".#{APPENDIX_NET_NEW}")
        for cookie in cookie_to_update do
            if cookie.name == '_fbc'
                assert cookie.value.end_with?(".test123.#{APPENDIX_NET_NEW}")
                assert_contains('fb.1.', cookie.value)
                assert_equal("example.com", cookie.domain)
            else
                assert_equal(ParamBuilder::FBP_NAME, cookie.name)
                assert_contains("fb.1.", cookie.value)
                assert cookie.value.end_with?(".#{APPENDIX_NET_NEW}")
                assert_equal("example.com", cookie.domain)
            end
        end
        assert_equal(cookie_to_update, builder.get_cookies_to_set())
    end

    def test_process_request_with_with_resolver
        builder = ParamBuilder.new(TestEtldPlusOneResolver.new())
        cookie_to_update = builder.process_request(
            "this.is.a.test.com",
            {"test"=>"test123", "utm"=>"test", "fbclid"=>"test"},
            {"_fbp"=>"fb.1.123.value", "_fbc"=>"fb.1.2.test_fbc"},
            nil)
        assert_equal(2, cookie_to_update.size())
        for cookie in cookie_to_update do
            if cookie.name == ParamBuilder::FBC_NAME
                assert_contains(".test.#{APPENDIX_MODIFIED_NEW}", cookie.value)
                assert_contains("fb.4.", cookie.value)
                assert_equal("this.is.a.test.com", cookie.domain)
            else
                assert_equal(ParamBuilder::FBP_NAME, cookie.name)
                assert_equal("fb.1.123.value.#{APPENDIX_NO_CHANGE}", cookie.value)
                assert_equal("this.is.a.test.com", cookie.domain)
            end
        end
        assert_equal(cookie_to_update, builder.get_cookies_to_set())
    end

    def test_process_request_with_with_empty_constructor
        builder = ParamBuilder.new()
        cookie_to_update = builder.process_request(
            "this.is.a.test.co.uk:9000",
            {"test"=>"test123", "utm"=>"test", "fbclid"=>"test"},
            {"_fbp"=>"fb.1.123.test.BQ"},
            "https://example.com?fbclid=wer")
        assert_equal(1, cookie_to_update.size())
        for cookie in cookie_to_update do
            assert_contains(".test.#{APPENDIX_NET_NEW}", cookie.value)
            assert_contains("fb.4.", cookie.value)
            assert_equal("is.a.test.co.uk", cookie.domain)
        end
        assert_equal(cookie_to_update, builder.get_cookies_to_set())
        assert_equal("fb.1.123.test.BQ", builder.get_fbp())
    end

    def test_process_request_with_with_invali_string_domain_list
        # invalid domain list, fall back to default
        builder = ParamBuilder.new("https://example.com")
        cookie_to_update = builder.process_request(
            "this.is.a.test.example.com:9000",
            {"test"=>"test123", "utm"=>"test", "fbclid"=>"test"},
            {"_fbp"=>"fb.1.123.test.BQ"},
            "https://example.com?fbclid=wer")
        assert_equal(1, cookie_to_update.size())
        for cookie in cookie_to_update do
            assert_contains(".test.#{APPENDIX_NET_NEW}", cookie.value)
            assert_contains("fb.4.", cookie.value)
            assert_equal("is.a.test.example.com", cookie.domain)
        end
        assert_equal(cookie_to_update, builder.get_cookies_to_set())
    end

    def test_process_request_with_with_referer
        builder = ParamBuilder.new()
        cookie_to_update = builder.process_request(
            "this.is.a.test.co.uk:9000",
            {"test"=>"test123", "utm"=>"test"},
            {"_fbp"=>"fb.1.123.value.invalid"},
            "https://example.com?fbclid=wer")
        assert_equal(2, cookie_to_update.size())
        for cookie in cookie_to_update do
            if cookie.name == ParamBuilder::FBC_NAME
                assert_contains(".wer.#{APPENDIX_NET_NEW}", cookie.value)
                assert_contains("fb.4.", cookie.value)
                assert_equal("is.a.test.co.uk", cookie.domain)
            else
                assert_equal(ParamBuilder::FBP_NAME, cookie.name)
                assert_contains("fb.4.", cookie.value)
                assert_contains(".#{APPENDIX_NET_NEW}", cookie.value)
                assert_equal("is.a.test.co.uk", cookie.domain)
            end
        end
        assert_equal(cookie_to_update, builder.get_cookies_to_set())
    end

    def test_process_request_with_with_duplicate_referer_params
        builder = ParamBuilder.new()
        cookie_to_update = builder.process_request(
            "this.is.a.test.co.uk:9000",
            {"test"=>"test123", "utm"=>"test"},
            {"_fbp"=>"value"},#invalid fbp
            "https://example.com?fbclid=wer&fbclid=test123")
        assert_equal(2, cookie_to_update.size())
        for cookie in cookie_to_update do
            if cookie.name == ParamBuilder::FBC_NAME
                assert_contains(".wer.#{APPENDIX_NET_NEW}", cookie.value)
                assert_contains("fb.4.", cookie.value)
                assert_equal("is.a.test.co.uk", cookie.domain)
            else
                assert_equal(ParamBuilder::FBP_NAME, cookie.name)
                assert_contains("fb.4.", cookie.value)
                assert_contains(".#{APPENDIX_NET_NEW}", cookie.value)
            end
        end
        assert_equal(cookie_to_update, builder.get_cookies_to_set())
    end

    def test_process_request_with_param_config_update
        builder = ParamBuilder.new(["https://example.com"])
        builder.instance_variable_set(:@fbc_params_configs,
            [
                FbcParamConfigs.new("fbclid", "", "clickID"),
                FbcParamConfigs.new("query", "test1", "placeholder")
            ])
        cookie_to_update = builder.process_request(
            "this.is.a.test.example.com:9000",
            {"fbclid"=>"test123", "query"=>"test2"},
            {},
        )
        assert_equal(2, cookie_to_update.size())
        for cookie in cookie_to_update do
            if cookie.name == ParamBuilder::FBC_NAME
                assert_contains(".test123_test1_test2.#{APPENDIX_NET_NEW}", cookie.value)
                assert_contains("fb.1.", cookie.value)
                assert_equal("example.com", cookie.domain)
            else
                assert_equal(ParamBuilder::FBP_NAME, cookie.name)
                assert_contains("fb.1.", cookie.value)
                assert_contains(".#{APPENDIX_NET_NEW}", cookie.value)
            end
        end
        assert_equal(cookie_to_update, builder.get_cookies_to_set())
    end

    def test_process_request_with_param_config_with_customized_config_only
        builder = ParamBuilder.new(["https://example.com"])
        builder.instance_variable_set(:@fbc_params_configs,
            [
                FbcParamConfigs.new("query", "test1", "placeholder")
            ])
        cookie_to_update = builder.process_request(
            "this.is.a.test.example.com:9000",
            {"fbclid"=>"test123", "query"=>"test2"},
            {},
        )
        assert_equal(2, cookie_to_update.size())
        for cookie in cookie_to_update do
            if cookie.name == ParamBuilder::FBC_NAME
                assert_contains(".test1_test2.#{APPENDIX_NET_NEW}", cookie.value)
                assert_contains("fb.1.", cookie.value)
                assert_equal("example.com", cookie.domain)
            else
                assert_equal(ParamBuilder::FBP_NAME, cookie.name)
                assert_contains("fb.1.", cookie.value)
                assert_contains(".#{APPENDIX_NET_NEW}", cookie.value)
            end
        end
        assert_equal(cookie_to_update, builder.get_cookies_to_set())
    end

    def test_process_request_with_param_config_with_duplication
        builder = ParamBuilder.new(["https://example.com"])
        builder.instance_variable_set(:@fbc_params_configs,
            [
                FbcParamConfigs.new("fbclid", "", "clickID"),
                FbcParamConfigs.new("query", "test1", "placeholder")
            ])
        cookie_to_update = builder.process_request(
            "this.is.a.test.example.com:9000",
            {"fbclid"=>"test123_test1_test456", "query"=>"test2"},
            {},
        )
        assert_equal(2, cookie_to_update.size())
        for cookie in cookie_to_update do
            if cookie.name == ParamBuilder::FBC_NAME
                assert_contains(
                    ".test123_test1_test456.#{APPENDIX_NET_NEW}",
                    cookie.value
                )
                assert_contains("fb.1.", cookie.value)
                assert_equal("example.com", cookie.domain)
            else
                assert_equal(ParamBuilder::FBP_NAME, cookie.name)
                assert_contains("fb.1.", cookie.value)
                assert_contains(".#{APPENDIX_NET_NEW}", cookie.value)
            end
        end
        assert_equal(cookie_to_update, builder.get_cookies_to_set())
    end


    def test_process_request_with_param_config_update_referer
        builder = ParamBuilder.new(["https://example.com"])
        builder.instance_variable_set(:@fbc_params_configs,
            [
                FbcParamConfigs.new("fbclid", "", "clickID"),
                FbcParamConfigs.new("query", "test1", "placeholder")
            ])
        cookie_to_update = builder.process_request(
            "this.is.a.test.example.com:9000",
            {"query"=>"placeholder"},
            {},
            "https://example.com?fbclid=wer&query=test3"
        )
        assert_equal(2, cookie_to_update.size())
        for cookie in cookie_to_update do
            if cookie.name == ParamBuilder::FBC_NAME
                assert_contains(".wer_test1_placeholder.#{APPENDIX_NET_NEW}", cookie.value)
                assert_contains("fb.1.", cookie.value)
                assert_equal("example.com", cookie.domain)
            else
                assert_equal(ParamBuilder::FBP_NAME, cookie.name)
                assert_contains("fb.1.", cookie.value)
                assert_contains(".#{APPENDIX_NET_NEW}", cookie.value)
            end
        end
        assert_equal(cookie_to_update, builder.get_cookies_to_set())
    end

    def test_process_request_with_with_mutiple_domain_list
        builder = ParamBuilder.new(["https://example.com:9000", "test.co.uk:8989", "https://example.co.uk:1234"])
        cookie_to_update = builder.process_request(
            "this.is.a.test.example.co.uk",
            nil,
            {"_fbc"=>"fb.1.2.test_fbc"})
        assert_equal(2, cookie_to_update.size())
        for cookie in cookie_to_update do
            if cookie.name == ParamBuilder::FBC_NAME
                assert_equal(
                    "fb.1.2.test_fbc.#{APPENDIX_NO_CHANGE}",
                    cookie.value
                )
                assert_equal(
                    "example.co.uk",
                    cookie.domain
                )
            else
                assert_equal(ParamBuilder::FBP_NAME, cookie.name)
                assert_contains(".#{APPENDIX_NET_NEW}", cookie.value)
                assert_equal("example.co.uk", cookie.domain)
            end
        end
        assert_equal(cookie_to_update, builder.get_cookies_to_set())
    end

    def test_process_request_with_with_mutiple_domain_exact_match
        builder = ParamBuilder.new(["https://example.com:9000", "test.co.uk:8989", "https://example.CO.uk:1234"])
        cookie_to_update = builder.process_request(
            "https://EXAMPLE.co.uk:8080",
            nil,
            {"_fbc"=>"fb.1.2.test_fbc.BQ"})
        assert_equal(1, cookie_to_update.size())
        for cookie in cookie_to_update do
            assert_equal(ParamBuilder::FBP_NAME, cookie.name)
            assert_contains("fb.2.", cookie.value)
            assert_equal("example.co.uk", cookie.domain)
        end
        assert_equal("fb.1.2.test_fbc.BQ", builder.get_fbc())
        assert_equal(cookie_to_update, builder.get_cookies_to_set())
    end

    def test_process_request_with_no_update
        builder = ParamBuilder.new()
        cookie_to_update = builder.process_request(
            "localhost",
            {"test"=>"test123", "utm"=>"test"},
            {"_fbp"=>"fb.1.123.345.BQ", "_fbc"=>"fb.1.2.test_fbc.Bg"},
            nil)
        assert_equal(0, cookie_to_update.size())
        assert_equal("fb.1.2.test_fbc.Bg", builder.get_fbc())
        assert_equal("fb.1.123.345.BQ", builder.get_fbp())
        assert_equal(cookie_to_update, builder.get_cookies_to_set())
    end

    def test_process_request_with_valie_cookies_with_language_update
        builder = ParamBuilder.new()
        cookie_to_update = builder.process_request(
            "localhost",
            {"test"=>"test123", "utm"=>"test"},
            {"_fbp"=>"fb.1.123.345", "_fbc"=>"fb.1.2.test_fbc"},
            nil)
        assert_equal(2, cookie_to_update.size())
        assert_equal("fb.1.2.test_fbc.#{APPENDIX_NO_CHANGE}", builder.get_fbc())
        assert_equal("fb.1.123.345.#{APPENDIX_NO_CHANGE}", builder.get_fbp())
        for cookie in cookie_to_update do
            if cookie.name == ParamBuilder::FBC_NAME
                assert_equal("fb.1.2.test_fbc.#{APPENDIX_NO_CHANGE}", cookie.value)
                assert_equal("localhost", cookie.domain)
            else
                assert_equal(ParamBuilder::FBP_NAME, cookie.name)
                assert_equal("fb.1.123.345.#{APPENDIX_NO_CHANGE}", cookie.value)
                assert_equal("localhost", cookie.domain)
            end
        end
        assert_equal(cookie_to_update, builder.get_cookies_to_set())
    end

    def test_process_request_fbc_modified
        # Test that modifying an existing fbc with a different payload uses MODIFIED_NEW appendix
        builder = ParamBuilder.new()
        cookie_to_update = builder.process_request(
            "localhost",
            {"fbclid"=>"new_click_id"},
            {"_fbc"=>"fb.0.123.old_click_id.BQ", "_fbp"=>"fb.0.456.123456789.BQ"})
        assert_equal(1, cookie_to_update.size())
        fbc = builder.get_fbc()
        assert fbc.end_with?(".new_click_id.#{APPENDIX_MODIFIED_NEW}")
        assert_contains("fb.0.", fbc)
        for cookie in cookie_to_update do
            assert_equal(ParamBuilder::FBC_NAME, cookie.name)
            assert cookie.value.end_with?(".new_click_id.#{APPENDIX_MODIFIED_NEW}")
            assert_equal("localhost", cookie.domain)
        end
        assert_equal("fb.0.456.123456789.BQ", builder.get_fbp())
        assert_equal(cookie_to_update, builder.get_cookies_to_set())
    end

    def test_extract_host_from_http_host_with_protocol_and_port
        builder = ParamBuilder.new()
        host_name = builder.send(:extract_host_from_http_host, "https://example.com:3030")
        assert_equal("example.com", host_name)
    end

    def test_extract_host_from_http_host_with_ipv6
        builder = ParamBuilder.new()
        host_name = builder.send(:extract_host_from_http_host, "[::1]:8080")
        assert_equal("::1", host_name)
    end

    def test_extract_host_from_http_host_with_ipv4
        builder = ParamBuilder.new()
        host_name = builder.send(:extract_host_from_http_host, "192.168.0.1:9000")
        assert_equal("192.168.0.1", host_name)
    end

    def test_extract_host_from_http_host_with_localhost
        builder = ParamBuilder.new()
        host_name = builder.send(:extract_host_from_http_host, "localhost")
        assert_equal("localhost", host_name)
    end

    def test_is_ip_address_with_localhost
        builder = ParamBuilder.new()
        host_name = builder.send(:is_ip_address, "localhost")
        assert_equal(false, host_name)
    end

    def test_is_ip_address_with_ipv4
        builder = ParamBuilder.new()
        host_name = builder.send(:is_ip_address, "192.168.0.1")
        assert_equal(true, host_name)
    end

    def test_is_ip_address_with_ipv6
        builder = ParamBuilder.new()
        host_name = builder.send(:is_ip_address, "::1")
        assert_equal(true, host_name)
    end

    def test_maybe_bracket_ipv6
        builder = ParamBuilder.new()
        host_name = builder.send(:maybe_bracket_ipv6, "::1")
        assert_equal("[::1]", host_name)
    end

    def test_maybe_bracket_ipv6_when_ipv4
        builder = ParamBuilder.new()
        host_name = builder.send(:maybe_bracket_ipv6, "127.0.0.1")
        assert_equal("127.0.0.1", host_name)
    end

    # Issue #45: resolve the same inputs as Client JS, PHP and Node.

    def test_rejects_fbc_cookie_with_malformed_structure
        [
            "xx.1.123.abc",
            "fb.a.b.abc",
            "fb.1x.123.abc",
            "fb.-1.123abc.abc",
            "fb.1.123..AQ",
            "fb.1.123.abc.",
            "fb.1.123.",
        ].each do |fbc|
            builder = ParamBuilder.new()
            builder.process_request("walmart.com", {}, { "_fbc" => fbc })
            assert_nil(builder.get_fbc(), fbc)
        end
    end

    def test_empty_fbclid_is_not_a_click_id
        [
            { "fbclid" => [""] },
            { "fbclid" => ["", "B"] },
            { "fbclid" => [] },
            { "fbclid" => "" },
            { "fbclid" => { "0" => "B" } },
        ].each do |queries|
            builder = ParamBuilder.new()
            cookies = builder.process_request("walmart.com", queries, {})
            assert_nil(builder.get_fbc(), queries.inspect)
            assert_equal(["_fbp"], cookies.map(&:name))
        end
    end

    def test_empty_page_fbclid_falls_back_to_referer
        builder = ParamBuilder.new()
        builder.process_request(
            "walmart.com", { "fbclid" => [""] }, {}, "https://walmart.com/?fbclid=REF")
        assert(builder.get_fbc().end_with?(".REF.#{APPENDIX_NET_NEW}"))
    end

    def test_referer_uses_first_fbclid_even_when_empty
        builder = ParamBuilder.new()
        builder.process_request(
            "walmart.com", {}, {}, "https://walmart.com/?fbclid=&fbclid=RB")
        assert_nil(builder.get_fbc())

        builder.process_request(
            "walmart.com", {}, {}, "https://walmart.com/?fbclid=RA&fbclid=RB")
        assert(builder.get_fbc().end_with?(".RA.#{APPENDIX_NET_NEW}"))
    end

    def test_no_fbc_for_click_id_longer_than_500_characters
        builder = ParamBuilder.new()
        builder.process_request("walmart.com", { "fbclid" => ["a" * 501] }, {})
        assert_nil(builder.get_fbc())

        builder.process_request(
            "walmart.com", {}, {}, "https://walmart.com/?fbclid=" + "r" * 501)
        assert_nil(builder.get_fbc())

        # As in the Meta Pixel, the existing cookie is not used either, and a
        # 4-part cookie is not rewritten.
        ["fb.1.123.abc.#{APPENDIX_NO_CHANGE}", "fb.1.123.abc"].each do |existing|
            cookies = builder.process_request(
                "walmart.com", { "fbclid" => ["a" * 501] }, { "_fbc" => existing })
            assert_nil(builder.get_fbc(), existing)
            refute_includes(cookies.map(&:name), "_fbc", existing)
        end

        builder.process_request("walmart.com", { "fbclid" => ["a" * 500] }, {})
        assert(builder.get_fbc().end_with?(".#{"a" * 500}.#{APPENDIX_NET_NEW}"))

        # The limit applies before dots are escaped.
        builder.process_request("walmart.com", { "fbclid" => ["a." * 250] }, {})
        assert(builder.get_fbc().end_with?(".#{"a__DOT__" * 250}.#{APPENDIX_NET_NEW}"))
    end

    def test_click_id_outside_pixel_character_set_is_ignored
        ["\u65E5\u672C", "\u{1F600}", "a b", "a+b", "a%41", "a/b", "a=b", "a\tb", "abc\n"].each do |click_id|
            builder = ParamBuilder.new()
            builder.process_request("walmart.com", { "fbclid" => [click_id] }, {})
            assert_nil(builder.get_fbc(), click_id)

            # Falls back to the referer, as an absent click ID does.
            builder.process_request(
                "walmart.com", { "fbclid" => [click_id] }, {},
                "https://walmart.com/?fbclid=fromReferer")
            assert(builder.get_fbc().end_with?(".fromReferer.#{APPENDIX_NET_NEW}"), click_id)
        end

        builder = ParamBuilder.new()
        builder.process_request("walmart.com", {}, {}, "https://walmart.com/?fbclid=a%20b")
        assert_nil(builder.get_fbc())

        builder.process_request("walmart.com", { "fbclid" => ["Az09_-~"] }, {})
        assert(builder.get_fbc().end_with?(".Az09_-~.#{APPENDIX_NET_NEW}"))
    end

    def test_dots_in_click_id_are_stored_as_dot_escape
        builder = ParamBuilder.new()
        cookies = builder.process_request("walmart.com", { "fbclid" => ["a.b.c"] }, {})
        fbc = builder.get_fbc()
        assert_match(/\Afb\.1\.\d+\.a__DOT__b__DOT__c\.#{APPENDIX_NET_NEW}\z/, fbc)
        assert_equal(fbc, cookies.find { |c| c.name == "_fbc" }.value)

        # The same click ID again keeps the existing cookie.
        existing = "fb.1.123.a__DOT__b__DOT__c.#{APPENDIX_NO_CHANGE}"
        builder.process_request("walmart.com", { "fbclid" => ["a.b.c"] }, { "_fbc" => existing })
        assert_equal(existing, builder.get_fbc())
    end

    def test_malformed_first_fbp_does_not_replace_the_valid_one
        valid = "fb.1.1700000000000.987654321.#{APPENDIX_NO_CHANGE}"
        builder = ParamBuilder.new()
        cookies = builder.process_request_from_context({
            "HTTP_HOST" => "walmart.com",
            "HTTP_COOKIE" => "_fbp=fb.1.123.456.AQYBAQIAX; _fbp=#{valid}"
        })
        assert_equal(valid, builder.get_fbp())
        refute_includes(cookies.map(&:name), "_fbp")

        # Only when no `_fbp` is well-formed is a new one minted.
        builder.process_request_from_context({
            "HTTP_HOST" => "walmart.com",
            "HTTP_COOKIE" => "_fbp=fb.1.123.456.AQYBAQIAX; _fbp=junk"
        })
        assert(builder.get_fbp().end_with?(".#{APPENDIX_NET_NEW}"))
    end

    def test_malformed_referer_does_not_raise
        ["not a url", "http://[bad"].each do |referer|
            builder = ParamBuilder.new()
            builder.process_request("walmart.com", {}, {}, referer)
            assert_nil(builder.get_fbc(), referer)
            refute_nil(builder.get_fbp(), referer)
        end
        [
            "https://walmart.com/my page?fbclid=REF",
            "https://walmart.com/p?x=a|b{c}^d`e&fbclid=REF#frag",
            "https://walmart.com/#fbclid=REF",
        ].each do |referer|
            builder = ParamBuilder.new()
            builder.process_request("walmart.com", {}, {}, referer)
            assert(builder.get_fbc().end_with?(".REF.#{APPENDIX_NET_NEW}"), referer)
        end
    end

    # Client JS takes the first `fbclid` after any `?`, `#` or `&`.
    def test_referer_click_id_is_read_as_client_js_reads_it
        [
            ["https://x.com/?a=1?fbclid=Q", "Q"],
            ["https://x.com/#/p?fbclid=HASH", "HASH"],
            ["https://x.com/?a=1#/p?fbclid=HASH", "HASH"],
            ["https://x.com/?a=1#fbclid=HASH", "HASH"],
            ["https://x.com/?fbclid=Q#/p?fbclid=HASH", "Q"],
            ["https://x.com/#/p?fbclid=", nil],
            ["https://x.com/?fbclid=#/p?fbclid=HASH", nil],
            ["https://x.com/?fbclidx=1#fbclid=HASH", "HASH"],
            ["https://x.com/#/p?xfbclid=HASH", nil],
            ["https://x.com:bad/?fbclid=Q", "Q"],
        ].each do |referer, click_id|
            builder = ParamBuilder.new()
            builder.process_request("x.com", {}, {}, referer)
            if click_id.nil?
                assert_nil(builder.get_fbc(), referer)
            else
                assert(builder.get_fbc().end_with?(
                    ".#{click_id}.#{APPENDIX_NET_NEW}"), referer)
            end
        end
    end

    def test_long_referer_is_read_in_linear_time
        [
            "https://x.com/" + "?" * 65536 + "fbclid=Q",
            "https://x.com/" + "?=" * 32768 + "&fbclid=Q",
            "https://x.com/" + "&%" * 32768 + "&fbclid=Q",
        ].each do |referer|
            builder = ParamBuilder.new()
            start = Process.clock_gettime(Process::CLOCK_MONOTONIC)
            builder.process_request("x.com", {}, {}, referer)
            assert_operator(
                Process.clock_gettime(Process::CLOCK_MONOTONIC) - start, :<, 1.0)
            assert(builder.get_fbc().end_with?(".Q.#{APPENDIX_NET_NEW}"))
        end
    end

    # The PHP SDK strips a fully qualified host's trailing dot first.
    def test_trailing_dot_host_gets_the_cookie_domain_of_the_host_without_it
        [
            ["example.co.uk.", "example.co.uk", "2"],
            ["example.com.", "example.com", "1"],
            ["www.example.com.", "www.example.com", "2"],
            ["www.example.com..:443", "www.example.com", "2"],
            [".", "", "0"],
        ].each do |host, domain, index|
            builder = ParamBuilder.new()
            cookies = builder.process_request(host, {}, {})
            assert_equal([domain], cookies.map(&:domain), host)
            assert_equal(index, builder.get_fbp().split(".")[1], host)
        end
        builder = ParamBuilder.new(["example.co.uk."])
        cookies = builder.process_request("x.y.example.co.uk.", {}, {})
        assert_equal(["example.co.uk"], cookies.map(&:domain))
    end

    def test_undecodable_fbclid_is_ignored
        ["fbclid=%E0%A4%A", "fbclid=%ZZ&fbclid=B"].each do |query|
            builder = ParamBuilder.new()
            builder.process_request_from_context(
                { "HTTP_HOST" => "walmart.com", "QUERY_STRING" => query })
            assert_nil(builder.get_fbc(), query)
        end
        builder = ParamBuilder.new()
        builder.process_request(
            "walmart.com", {}, {}, "https://walmart.com/?fbclid=%E0%A4&fbclid=B")
        assert_nil(builder.get_fbc())
    end

    # Rails' ActionController::Parameters is not a Hash since Rails 5.
    class HashLikeParams
        def initialize(hash)
            @hash = hash
        end

        def [](key)
            @hash[key.to_s]
        end

        def key?(key)
            @hash.key?(key.to_s)
        end
        alias has_key? key?
    end

    def test_accepts_hash_like_params
        builder = ParamBuilder.new()
        builder.process_request(
            "walmart.com", HashLikeParams.new({ "fbclid" => "RAILS" }), {})
        assert(builder.get_fbc().end_with?(".RAILS.#{APPENDIX_NET_NEW}"))

        ["not a hash", ["fbclid", "A"], 42].each do |queries|
            builder = ParamBuilder.new()
            builder.process_request("walmart.com", queries, {})
            assert_nil(builder.get_fbc(), queries.inspect)
        end
    end

    def test_invalid_utf8_fbclid_is_ignored
        builder = ParamBuilder.new()
        builder.process_request(
            "walmart.com", { "fbclid" => ["\xE0\xA4".b] }, {})
        assert_nil(builder.get_fbc())
        builder.process_request(
            "walmart.com", { "fbclid" => "\xE0\xA4".dup.force_encoding("UTF-8") }, {})
        assert_nil(builder.get_fbc())
    end

    def test_port_only_host_mints_index_zero
        [":80", "[]:443"].each do |host|
            builder = ParamBuilder.new(["example.com"])
            cookie_to_update = builder.process_request(
                host, {"fbclid"=>"abc"}, {})
            assert builder.get_fbp().start_with?("fb.0."), host
            assert builder.get_fbc().start_with?("fb.0."), host
            assert_equal([nil, nil], cookie_to_update.map(&:domain))
        end
    end

    def assert_contains(expected_substring, string)
        assert string.include?(expected_substring)
    end
end
