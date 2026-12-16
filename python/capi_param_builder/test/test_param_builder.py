# Copyright (c) Meta Platforms, Inc. and affiliates.
# All rights reserved.

# This source code is licensed under the license found in the
# LICENSE file in the root directory of this source tree.

import re
import time
import unittest
from collections.abc import Mapping
from pathlib import Path
from types import MappingProxyType
from typing import List
from unittest.mock import patch

from capi_param_builder.model import FbcParamConfigs
from capi_param_builder.param_builder import (
    APPENDIX_GENERAL_NEW,
    APPENDIX_MODIFIED_NEW,
    APPENDIX_NET_NEW,
    APPENDIX_NO_CHANGE,
    CCTLD_SECOND_LEVEL_PUBLIC_SUFFIXES,
    ParamBuilder,
)

from .test_etld_plus_one_resolver import TestEtldPlusOneResolver

APPENDIX_NO_CHANGE_V1_0_1 = "AQIAAQAB"
APPENDIX_NET_NEW_V1_0_1 = "AQICAQAB"
APPENDIX_MODIFIED_NEW_V1_0_1 = "AQIDAQAB"
APPENDIX_GENERAL_NEW_V1_0_1 = "AQIBAQAB"


class TestParamBuilder(unittest.TestCase):
    def setUp(self) -> None:
        super().setUp()
        # Mock _get_version for all tests in this class
        self.version_patcher = patch(
            "capi_param_builder.param_builder.ParamBuilder._get_version"
        )
        self.mock_version = self.version_patcher.start()
        self.mock_version.return_value = "1.0.1"

    def tearDown(self) -> None:
        super().tearDown()
        # Stop the patcher
        self.version_patcher.stop()

    @patch("capi_param_builder.param_builder.ParamBuilder._get_version")
    def test_get_appendix(self, mock_version) -> None:
        # Test with version 0.255.255
        mock_version.return_value = "0.255.255"
        builder = ParamBuilder()
        self.assertEqual(builder._get_appendix(APPENDIX_NO_CHANGE), "AQIAAP__")
        self.assertEqual(builder._get_appendix(APPENDIX_GENERAL_NEW), "AQIBAP__")
        self.assertEqual(builder._get_appendix(APPENDIX_NET_NEW), "AQICAP__")
        self.assertEqual(builder._get_appendix(APPENDIX_MODIFIED_NEW), "AQIDAP__")
        # Test with version 1.1.0
        mock_version.return_value = "1.1.0"
        builder = ParamBuilder()
        self.assertEqual(builder._get_appendix(APPENDIX_NO_CHANGE), "AQIAAQEA")
        self.assertEqual(builder._get_appendix(APPENDIX_GENERAL_NEW), "AQIBAQEA")
        self.assertEqual(builder._get_appendix(APPENDIX_NET_NEW), "AQICAQEA")
        self.assertEqual(builder._get_appendix(APPENDIX_MODIFIED_NEW), "AQIDAQEA")
        # Exception when parsing version
        mock_version.return_value = ""
        builder = ParamBuilder()
        self.assertEqual(builder._get_appendix(APPENDIX_NO_CHANGE), "Ag")
        self.assertEqual(builder._get_appendix(APPENDIX_NET_NEW), "Ag")
        # Test with version 1.0.1
        mock_version.return_value = "1.0.1"
        builder = ParamBuilder()
        self.assertEqual(
            builder._get_appendix(APPENDIX_NO_CHANGE), APPENDIX_NO_CHANGE_V1_0_1
        )
        self.assertEqual(
            builder._get_appendix(APPENDIX_NET_NEW), APPENDIX_NET_NEW_V1_0_1
        )
        self.assertEqual(
            builder._get_appendix(APPENDIX_MODIFIED_NEW), APPENDIX_MODIFIED_NEW_V1_0_1
        )
        self.assertEqual(
            builder._get_appendix(APPENDIX_GENERAL_NEW), APPENDIX_GENERAL_NEW_V1_0_1
        )
        # Test with invalid appendix type
        self.assertEqual(builder._get_appendix(0x99), APPENDIX_NO_CHANGE_V1_0_1)

    def test_process_request_empty_constructor(self) -> None:
        builder = ParamBuilder()
        res = builder.process_request("example.com", {}, {})
        self.assertEqual(1, len(res))
        fbp = res.pop()
        self.assertEqual("_fbp", fbp.name)
        self.assertEqual("example.com", fbp.domain)
        self.assertTrue((fbp.value).endswith(f".{APPENDIX_NET_NEW_V1_0_1}"))
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    def test_process_request_empty_constructor_with_fbc(self) -> None:
        builder = ParamBuilder()
        res = builder.process_request("test.example.com", {"fbclid": ["testtest"]}, {})
        self.assertEqual(2, len(res))
        for cookie in res:
            if cookie.name == "_fbc":
                self.assertTrue(
                    (cookie.value).endswith(f".testtest.{APPENDIX_NET_NEW_V1_0_1}")
                )
                self.assertEqual("example.com", cookie.domain)
            else:
                self.assertEqual("_fbp", cookie.name)
                self.assertTrue((cookie.value).endswith(f".{APPENDIX_NET_NEW_V1_0_1}"))
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    def test_process_request_empty_constructor_with_fbc_cookie(self) -> None:
        builder = ParamBuilder()
        res = builder.process_request(
            "test.example.com",
            {"fbclid": "testtest"},
            {"_fbc": "abcd"},  # invalid fbc
        )
        self.assertEqual(2, len(res))
        for cookie in res:
            if cookie.name == "_fbc":
                self.assertTrue(
                    (cookie.value).endswith(f".testtest.{APPENDIX_NET_NEW_V1_0_1}")
                )
                self.assertEqual("example.com", cookie.domain)
            else:
                self.assertEqual("_fbp", cookie.name)
                self.assertTrue((cookie.value).endswith(f".{APPENDIX_NET_NEW_V1_0_1}"))
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    def test_process_request_domain_list_constructor(self) -> None:
        builder = ParamBuilder(["example.com"])
        res = builder.process_request(
            "balabala.test.example.com",
            {},
            {"_fbc": "fb.1.123.abcd"},  # valid fbc
        )
        self.assertEqual(2, len(res))
        for cookie in res:
            if cookie.name == "_fbc":
                self.assertEqual(
                    cookie.value, f"fb.1.123.abcd.{APPENDIX_NO_CHANGE_V1_0_1}"
                )  # normal
                self.assertEqual("example.com", cookie.domain)
            else:
                self.assertEqual("_fbp", cookie.name)
                self.assertTrue(
                    (cookie.value).endswith(f".{APPENDIX_NET_NEW_V1_0_1}")
                )  # new
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    def test_process_request_with_param_config_override(self) -> None:
        builder = ParamBuilder(["example.com"])
        builder.fbc_param_configs: List[FbcParamConfigs] = [
            FbcParamConfigs("fbclid", "", "clickID"),
            FbcParamConfigs("query", "test", "placeholder"),
        ]
        res = builder.process_request(
            "https://balabala.test.example.com",
            {"fbclid": ["test123321"], "query": "anotherTest"},
            None,
        )
        self.assertEqual(2, len(res))
        for cookie in res:
            if cookie.name == "_fbc":
                self.assertTrue(
                    (cookie.value).endswith(
                        f".test123321_test_anotherTest.{APPENDIX_NET_NEW_V1_0_1}"
                    )
                )
                self.assertEqual("example.com", cookie.domain)
            else:
                self.assertEqual("_fbp", cookie.name)
                self.assertTrue((cookie.value).endswith(f".{APPENDIX_NET_NEW_V1_0_1}"))
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    def test_process_request_with_param_config_override_with_referral(self) -> None:
        builder = ParamBuilder(["example.com"])
        builder.fbc_param_configs: List[FbcParamConfigs] = [
            FbcParamConfigs("fbclid", "", "clickID"),
            FbcParamConfigs("query", "test", "placeholder"),
            FbcParamConfigs("example", "example1", "example2"),
        ]
        res = builder.process_request(
            "https://balabala.test.example.com",
            {"query": "anotherTest"},
            None,
            "https://balabala.test.example.com?fbclid=testReferral",
        )
        self.assertEqual(2, len(res))
        for cookie in res:
            if cookie.name == "_fbc":
                self.assertTrue(
                    (cookie.value).endswith(
                        f".testReferral_test_anotherTest.{APPENDIX_NET_NEW_V1_0_1}"
                    )
                )
                self.assertEqual("example.com", cookie.domain)
            else:
                self.assertEqual("_fbp", cookie.name)
                self.assertTrue((cookie.value).endswith(f".{APPENDIX_NET_NEW_V1_0_1}"))
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    def test_process_request_with_param_config_override_partially_exist(self) -> None:
        builder = ParamBuilder(["example.com"])
        builder.fbc_param_configs: List[FbcParamConfigs] = [
            FbcParamConfigs("fbclid", "", "clickID"),
            FbcParamConfigs("query", "test", "placeholder"),
        ]
        res = builder.process_request(
            "https://balabala.test.example.com",
            {"query": "anotherTest"},
            None,
        )
        self.assertEqual(2, len(res))
        for cookie in res:
            if cookie.name == "_fbc":
                self.assertTrue(
                    (cookie.value).endswith(
                        f".test_anotherTest.{APPENDIX_NET_NEW_V1_0_1}"
                    )
                )
                self.assertEqual("example.com", cookie.domain)
            else:
                self.assertEqual("_fbp", cookie.name)
                self.assertTrue((cookie.value).endswith(f".{APPENDIX_NET_NEW_V1_0_1}"))
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    def test_process_request_with_param_config_override_duplication(self) -> None:
        builder = ParamBuilder(["example.com"])
        builder.fbc_param_configs: List[FbcParamConfigs] = [
            FbcParamConfigs("fbclid", "", "clickID"),
            FbcParamConfigs("query", "test", "placeholder"),
        ]
        res = builder.process_request(
            "https://balabala.test.example.com",
            {"query": "anotherTest"},
            None,
            "https://balabala.test.example.com?fbclid=testReferral_test_sample",
        )
        self.assertEqual(2, len(res))
        for cookie in res:
            if cookie.name == "_fbc":
                self.assertTrue(
                    (cookie.value).endswith(
                        f".testReferral_test_sample.{APPENDIX_NET_NEW_V1_0_1}"
                    )
                )
                self.assertEqual("example.com", cookie.domain)
            else:
                self.assertEqual("_fbp", cookie.name)
                self.assertTrue((cookie.value).endswith(f".{APPENDIX_NET_NEW_V1_0_1}"))
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    def test_process_request_domain_list_constructor_with_fbclid(self) -> None:
        builder = ParamBuilder(["example.com"])
        res = builder.process_request(
            "https://balabala.test.example.com", {"fbclid": ["test123321"]}, {}
        )
        self.assertEqual(2, len(res))
        for cookie in res:
            if cookie.name == "_fbc":
                self.assertTrue(
                    (cookie.value).endswith(f".test123321.{APPENDIX_NET_NEW_V1_0_1}")
                )
                self.assertEqual("example.com", cookie.domain)
            else:
                self.assertEqual("_fbp", cookie.name)
                self.assertTrue((cookie.value).endswith(f".{APPENDIX_NET_NEW_V1_0_1}"))
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    def test_process_request_domain_list_constructor_with_language_token(self) -> None:
        builder = ParamBuilder(["example.com"])
        res = builder.process_request(
            "balabala.test.example.com",
            {},
            {"_fbc": "fb.1.123.abcd.Bg"},  # valid fbc cookie
        )
        self.assertEqual(1, len(res))
        for cookie in res:
            self.assertEqual("_fbp", cookie.name)
            self.assertEqual("example.com", cookie.domain)
            self.assertTrue(
                (cookie.value).endswith(f".{APPENDIX_NET_NEW_V1_0_1}")
            )  # new fbp
        self.assertEqual("fb.1.123.abcd.Bg", builder.get_fbc())  # no change for fbc
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    def test_process_request_domain_list_constructor_with_protocol(self) -> None:
        builder = ParamBuilder(["https://examplestemp.com", "http://example.co.uk"])
        res = builder.process_request(
            "https://balabala.test.example.co.uk:3000",
            {"fbclid": ["test123321"]},
            {},
        )
        self.assertEqual(2, len(res))
        for cookie in res:
            if cookie.name == "_fbc":
                self.assertTrue("test123321" in cookie.value)
                self.assertEqual("example.co.uk", cookie.domain)
                self.assertTrue(
                    (cookie.value).endswith(f".test123321.{APPENDIX_NET_NEW_V1_0_1}")
                )
            else:
                self.assertEqual("_fbp", cookie.name)
                self.assertTrue((cookie.value).endswith(f".{APPENDIX_NET_NEW_V1_0_1}"))
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    def test_process_request_etld_plus_one_resolver(self) -> None:
        builder = ParamBuilder(TestEtldPlusOneResolver())
        res = builder.process_request(
            "balabala.test.example.co.uk",
            {},
            {},
            "example.com?fbclid=test123",
        )

        self.assertEqual(2, len(res))
        for cookie in res:
            if cookie.name == "_fbc":
                self.assertTrue(
                    (cookie.value).endswith(f".test123.{APPENDIX_NET_NEW_V1_0_1}")
                )
                self.assertEqual("balabala.test.example.co.uk", cookie.domain)
            else:
                self.assertEqual("_fbp", cookie.name)
                self.assertTrue((cookie.value).endswith(f".{APPENDIX_NET_NEW_V1_0_1}"))
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    def test_process_request_ipv6(self) -> None:
        builder = ParamBuilder()
        res = builder.process_request(
            "[::1]:8080", {"fbclid": "test123"}, {"_fbp": "fb.1.123.fbptest.Ag"}
        )
        self.assertEqual(1, len(res))
        fbc = res.pop()
        self.assertEqual("_fbc", fbc.name)
        self.assertEqual("[::1]", fbc.domain)
        self.assertTrue(f".test123.{APPENDIX_NET_NEW_V1_0_1}" in fbc.value)
        self.assertEqual("fb.1.123.fbptest.Ag", builder.get_fbp())
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    def test_process_request_ipv6_test(self) -> None:
        builder = ParamBuilder(["test.example.com"])
        res = builder.process_request(
            "[2001:db8:4006:812::200e]",
            {"fbclid": "test123"},
            {
                "_fbc": "fb.1.123.test123.test",  # invalid fbc
                "_fbp": "fb.1.123.test.Bg",
            },
            None,
        )
        self.assertEqual(1, len(res))
        fbc = res.pop()
        self.assertEqual("_fbc", fbc.name)
        self.assertEqual("[2001:db8:4006:812::200e]", fbc.domain)
        self.assertTrue(f"test123.{APPENDIX_NET_NEW_V1_0_1}" in fbc.value)
        self.assertEqual("fb.1.123.test.Bg", builder.get_fbp())
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    def test_process_request_ipv4(self) -> None:
        builder = ParamBuilder(TestEtldPlusOneResolver())
        res = builder.process_request(
            "192.168.0.1",
            {"fbclid": "test123"},
            {"_fbp": "fbptest"},  # invalid fbp
            "https://example.com?fbclid=balabala",
        )
        self.assertEqual(2, len(res))

        for cookie in res:
            if cookie.name == "_fbc":
                self.assertTrue(
                    (cookie.value).endswith(f".test123.{APPENDIX_NET_NEW_V1_0_1}")
                )
                self.assertEqual("192.168.0.1", cookie.domain)
            else:
                self.assertEqual("_fbp", cookie.name)
                self.assertTrue((cookie.value).endswith(f".{APPENDIX_NET_NEW_V1_0_1}"))
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    def test_ip_host_cookie_domain_brackets_only_ipv6(self) -> None:
        cases = [
            ("127.0.0.1", "127.0.0.1"),
            ("127.0.0.1:8080", "127.0.0.1"),
            ("http://10.0.0.2:3000", "10.0.0.2"),
            ("[::1]", "[::1]"),
            ("[::1]:8080", "[::1]"),
            ("https://[2001:db8::1]:443", "[2001:db8::1]"),
        ]
        for host, expected in cases:
            with self.subTest(host=host):
                builder = ParamBuilder()
                res = builder.process_request(host, {"fbclid": "test123"}, {})
                self.assertEqual({expected}, {cookie.domain for cookie in res})

    def test_process_request_localhost(self) -> None:
        builder = ParamBuilder()
        res = builder.process_request(
            "localhost", None, None, "https://test?fbclid=test123"
        )
        self.assertEqual(2, len(res))
        for cookie in res:
            if cookie.name == "_fbc":
                self.assertTrue(f"test123.{APPENDIX_NET_NEW_V1_0_1}" in cookie.value)
                self.assertEqual("localhost", cookie.domain)
            else:
                self.assertEqual("_fbp", cookie.name)
                self.assertTrue("fb.0." in cookie.value)
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    def test_process_request_fbc_modified(self) -> None:
        """Test that modifying an existing fbc with a new payload uses MODIFIED_NEW appendix"""
        builder = ParamBuilder(["example.com"])
        res = builder.process_request(
            "test.example.com",
            {"fbclid": ["new_payload"]},
            {"_fbc": "fb.1.123.old_payload.Bg", "_fbp": "fb.1.123.fbptest.Ag"},
        )
        self.assertEqual(1, len(res))
        fbc = res.pop()
        self.assertEqual("_fbc", fbc.name)
        # Should use MODIFIED_NEW since we're updating existing fbc with different payload
        self.assertTrue(
            (fbc.value).endswith(f".new_payload.{APPENDIX_MODIFIED_NEW_V1_0_1}")
        )
        self.assertEqual("example.com", fbc.domain)
        self.assertEqual("fb.1.123.fbptest.Ag", builder.get_fbp())  # no change for fbp
        self.assertEqual(res, builder.get_cookies_to_set())
        pass

    # Issue #45: resolve the same inputs as Client JS, PHP and Node.

    def test_rejects_fbc_cookie_with_malformed_structure(self) -> None:
        for fbc in [
            "xx.1.123.abc",
            "fb.a.b.abc",
            "fb.1x.123.abc",
            "fb.-1.123abc.abc",
            "fb.1.123..AQ",
            "fb.1.123.abc.",
            "fb.\u00b9.123.abc",
        ]:
            builder = ParamBuilder()
            builder.process_request("walmart.com", {}, {"_fbc": fbc})
            self.assertIsNone(builder.get_fbc(), fbc)

    def test_empty_fbclid_is_not_a_click_id(self) -> None:
        for queries in [
            {"fbclid": [""]},
            {"fbclid": ["", "B"]},
            {"fbclid": []},
            {"fbclid": ""},
        ]:
            builder = ParamBuilder()
            cookies = builder.process_request("walmart.com", queries, {})
            self.assertIsNone(builder.get_fbc(), queries)
            self.assertEqual(["_fbp"], [c.name for c in cookies])

    def test_empty_page_fbclid_falls_back_to_referer(self) -> None:
        builder = ParamBuilder()
        builder.process_request(
            "walmart.com",
            {"fbclid": [""]},
            {},
            "https://walmart.com/?fbclid=REF",
        )
        self.assertTrue(builder.get_fbc().endswith(f".REF.{APPENDIX_NET_NEW_V1_0_1}"))

    def test_referer_uses_first_fbclid_even_when_empty(self) -> None:
        builder = ParamBuilder()
        builder.process_request(
            "walmart.com", {}, {}, "https://walmart.com/?fbclid=&fbclid=RB"
        )
        self.assertIsNone(builder.get_fbc())

        builder.process_request(
            "walmart.com", {}, {}, "https://walmart.com/?fbclid=RA&fbclid=RB"
        )
        self.assertTrue(builder.get_fbc().endswith(f".RA.{APPENDIX_NET_NEW_V1_0_1}"))

    def test_multi_value_dict_uses_first_value(self) -> None:
        class QueryDict(dict):
            """Django-style: get() returns the LAST value."""

            def get(self, key, default=None):
                values = super().get(key)
                return values[-1] if values else default

            def getlist(self, key):
                return super().get(key, [])

        builder = ParamBuilder()
        builder.process_request("walmart.com", QueryDict(fbclid=["A", "B"]), {})
        self.assertTrue(builder.get_fbc().endswith(f".A.{APPENDIX_NET_NEW_V1_0_1}"))

    def test_multi_value_mapping_with_getall_uses_first_value(self) -> None:
        class MultiDictLike(Mapping):
            """aiohttp/multidict: getall() raises KeyError when missing."""

            def __init__(self, items):
                self._items = items

            def __getitem__(self, key):
                for k, v in self._items:
                    if k == key:
                        return v
                raise KeyError(key)

            def __iter__(self):
                return iter(dict(self._items))

            def __len__(self):
                return len(dict(self._items))

            def getall(self, key):
                values = [v for k, v in self._items if k == key]
                if not values:
                    raise KeyError(key)
                return values

        builder = ParamBuilder()
        builder.process_request(
            "walmart.com", MultiDictLike([("fbclid", "A"), ("fbclid", "B")]), {}
        )
        self.assertTrue(builder.get_fbc().endswith(f".A.{APPENDIX_NET_NEW_V1_0_1}"))

        builder = ParamBuilder()
        builder.process_request("walmart.com", MultiDictLike([("x", "1")]), {})
        self.assertIsNone(builder.get_fbc())

    def test_plain_mapping_is_accepted(self) -> None:
        builder = ParamBuilder()
        builder.process_request("walmart.com", MappingProxyType({"fbclid": ["A"]}), {})
        self.assertTrue(builder.get_fbc().endswith(f".A.{APPENDIX_NET_NEW_V1_0_1}"))

    def test_no_fbc_for_click_id_longer_than_500_characters(self) -> None:
        builder = ParamBuilder()
        builder.process_request("walmart.com", {"fbclid": ["a" * 501]}, {})
        self.assertIsNone(builder.get_fbc())

        builder.process_request(
            "walmart.com", {}, {}, "https://walmart.com/?fbclid=" + "r" * 501
        )
        self.assertIsNone(builder.get_fbc())

        # As in the Meta Pixel, the existing cookie is not used either, and a
        # 4-part cookie is not rewritten.
        for existing in [f"fb.1.123.abc.{APPENDIX_NO_CHANGE_V1_0_1}", "fb.1.123.abc"]:
            cookies = builder.process_request(
                "walmart.com", {"fbclid": ["a" * 501]}, {"_fbc": existing}
            )
            self.assertIsNone(builder.get_fbc(), existing)
            self.assertNotIn("_fbc", [c.name for c in cookies], existing)

        builder.process_request("walmart.com", {"fbclid": ["a" * 500]}, {})
        self.assertTrue(
            builder.get_fbc().endswith(f".{'a' * 500}.{APPENDIX_NET_NEW_V1_0_1}")
        )

        # The limit applies before dots are escaped.
        builder.process_request("walmart.com", {"fbclid": ["a." * 250]}, {})
        self.assertTrue(
            builder.get_fbc().endswith(f".{'a__DOT__' * 250}.{APPENDIX_NET_NEW_V1_0_1}")
        )

    def test_click_id_outside_pixel_character_set_is_ignored(self) -> None:
        for click_id in [
            "\u65e5\u672c",
            "\U0001f600",
            "a b",
            "a+b",
            "a%41",
            "a/b",
            "a=b",
            "a\tb",
            "abc\n",
        ]:
            builder = ParamBuilder()
            builder.process_request("walmart.com", {"fbclid": [click_id]}, {})
            self.assertIsNone(builder.get_fbc(), click_id)

            # Falls back to the referer, as an absent click ID does.
            builder.process_request(
                "walmart.com",
                {"fbclid": [click_id]},
                {},
                "https://walmart.com/?fbclid=fromReferer",
            )
            self.assertTrue(
                builder.get_fbc().endswith(f".fromReferer.{APPENDIX_NET_NEW_V1_0_1}"),
                click_id,
            )

        builder = ParamBuilder()
        builder.process_request(
            "walmart.com", {}, {}, "https://walmart.com/?fbclid=a%20b"
        )
        self.assertIsNone(builder.get_fbc())

        builder.process_request("walmart.com", {"fbclid": ["Az09_-~"]}, {})
        self.assertTrue(
            builder.get_fbc().endswith(f".Az09_-~.{APPENDIX_NET_NEW_V1_0_1}")
        )

    def test_dots_in_click_id_are_stored_as_dot_escape(self) -> None:
        builder = ParamBuilder()
        cookies = builder.process_request("walmart.com", {"fbclid": ["a.b.c"]}, {})
        fbc = builder.get_fbc()
        self.assertRegex(
            fbc, rf"^fb\.1\.\d+\.a__DOT__b__DOT__c\.{APPENDIX_NET_NEW_V1_0_1}$"
        )
        self.assertEqual(fbc, next(c.value for c in cookies if c.name == "_fbc"))

        # The same click ID again keeps the existing cookie.
        existing = f"fb.1.123.a__DOT__b__DOT__c.{APPENDIX_NO_CHANGE_V1_0_1}"
        builder.process_request(
            "walmart.com", {"fbclid": ["a.b.c"]}, {"_fbc": existing}
        )
        self.assertEqual(existing, builder.get_fbc())

    def test_malformed_first_fbp_does_not_replace_the_valid_one(self) -> None:
        valid = f"fb.1.1700000000000.987654321.{APPENDIX_NO_CHANGE_V1_0_1}"
        builder = ParamBuilder()
        cookies = builder.process_request_from_context(
            {
                "HTTP_HOST": "walmart.com",
                "HTTP_COOKIE": f"_fbp=fb.1.123.456.AQYBAQIAX; _fbp={valid}",
            }
        )
        self.assertEqual(valid, builder.get_fbp())
        self.assertNotIn("_fbp", [c.name for c in cookies])

        # Only when no `_fbp` is well-formed is a new one minted.
        builder.process_request_from_context(
            {
                "HTTP_HOST": "walmart.com",
                "HTTP_COOKIE": "_fbp=fb.1.123.456.AQYBAQIAX; _fbp=junk",
            }
        )
        self.assertTrue(builder.get_fbp().endswith(f".{APPENDIX_NET_NEW_V1_0_1}"))

    def test_malformed_referer_does_not_raise(self) -> None:
        for referer in ["not a url", "http://[bad"]:
            builder = ParamBuilder()
            builder.process_request("walmart.com", {}, {}, referer)
            self.assertIsNone(builder.get_fbc(), referer)
            self.assertIsNotNone(builder.get_fbp(), referer)
        for referer in [
            "http://[bad?fbclid=REF",
            "https://walmart.com/p?x=a|b{c}^d`e&fbclid=REF#frag",
            "https://walmart.com/#fbclid=REF",
        ]:
            builder = ParamBuilder()
            builder.process_request("walmart.com", {}, {}, referer)
            self.assertTrue(
                builder.get_fbc().endswith(f".REF.{APPENDIX_NET_NEW_V1_0_1}"), referer
            )

    def test_undecodable_fbclid_is_ignored(self) -> None:
        for query in ["fbclid=%E0%A4%A", "fbclid=%ZZ&fbclid=B"]:
            builder = ParamBuilder()
            builder.process_request_from_context(
                {"HTTP_HOST": "walmart.com", "QUERY_STRING": query}
            )
            self.assertIsNone(builder.get_fbc(), query)
        builder = ParamBuilder()
        builder.process_request(
            "walmart.com", {}, {}, "https://walmart.com/?fbclid=%E0%A4&fbclid=B"
        )
        self.assertIsNone(builder.get_fbc())

    def test_referer_click_id_is_read_as_client_js_reads_it(self) -> None:
        # Client JS takes the first `fbclid` after any `?`, `#` or `&`.
        for referer, click_id in [
            ("https://x.com/#/p?fbclid=HASH", "HASH"),
            ("https://x.com/?a=1#/p?fbclid=HASH", "HASH"),
            ("https://x.com/?a=1#fbclid=HASH", "HASH"),
            ("https://x.com/?fbclid=Q#/p?fbclid=HASH", "Q"),
            ("https://x.com/?a=1?fbclid=Q", "Q"),
            ("https://x.com/#/p?fbclid=", None),
            ("https://x.com/?fbclid=#/p?fbclid=HASH", None),
            ("https://x.com/?fbclidx=1#fbclid=HASH", "HASH"),
            ("https://x.com/#/p?xfbclid=HASH", None),
        ]:
            builder = ParamBuilder()
            builder.process_request("x.com", {}, {}, referer)
            fbc = builder.get_fbc()
            if click_id is None:
                self.assertIsNone(fbc, referer)
            else:
                self.assertTrue(
                    fbc.endswith(f".{click_id}.{APPENDIX_NET_NEW_V1_0_1}"), referer
                )

    def test_long_referer_is_read_in_linear_time(self) -> None:
        for referer in [
            "https://x.com/" + "?" * 65536 + "fbclid=Q",
            "https://x.com/" + "?=" * 32768 + "&fbclid=Q",
        ]:
            builder = ParamBuilder()
            start = time.monotonic()
            builder.process_request("x.com", {}, {}, referer)
            self.assertLess(time.monotonic() - start, 1.0)
            self.assertTrue(builder.get_fbc().endswith(f".Q.{APPENDIX_NET_NEW_V1_0_1}"))

    def test_fallback_cookie_domain_skips_cctld_second_level_suffixes(self) -> None:
        for host, domain in [
            ("example.co.uk", "example.co.uk"),
            ("www.example.co.uk", "example.co.uk"),
            ("shop.example.com.au", "example.com.au"),
            ("EXAMPLE.CO.UK", "EXAMPLE.CO.UK"),
            ("www.example.com", "example.com"),
            ("myblog.github.io", "github.io"),
        ]:
            builder = ParamBuilder()
            cookies = builder.process_request(host, {}, {})
            self.assertEqual([c.domain for c in cookies], [domain], host)

    def test_trailing_dot_host_gets_php_cookie_domain_and_index(self) -> None:
        # The PHP SDK strips a fully qualified host's trailing dot first.
        for host, domain, index in [
            ("example.co.uk.", "example.co.uk", "2"),
            ("www.example.com.", "example.com", "1"),
            ("example.com.", "example.com", "1"),
            (".", "", "0"),
        ]:
            builder = ParamBuilder()
            cookies = builder.process_request(host, {}, {})
            self.assertEqual([c.domain for c in cookies], [domain], host)
            self.assertEqual(builder.get_fbp().split(".")[1], index, host)

    def test_trailing_dot_domain_list_entry_matches(self) -> None:
        builder = ParamBuilder(["example.co.uk."])
        cookies = builder.process_request("x.y.example.co.uk.", {}, {})
        self.assertEqual([c.domain for c in cookies], ["example.co.uk"])

    def test_cctld_suffix_table_matches_php_sdk(self) -> None:
        php = (
            Path(__file__).resolve().parents[3]
            / "php/capi-param-builder/src/model/Constants.php"
        ).read_text()
        block = php.split("define('CCTLD_SECOND_LEVEL_PUBLIC_SUFFIXES'")[1]
        expected = {
            tld: tuple(re.findall(r"'([^']*)'", labels))
            for tld, labels in re.findall(r"'([^']+)' => array\(([^)]*)\)", block)
        }
        self.assertGreater(len(expected), 30)
        self.assertEqual(CCTLD_SECOND_LEVEL_PUBLIC_SUFFIXES, expected)
