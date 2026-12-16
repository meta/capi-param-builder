# Copyright (c) Meta Platforms, Inc. and affiliates.
# All rights reserved.

# This source code is licensed under the license found in the
# LICENSE file in the root directory of this source tree.

import base64
import random
import re
import time
from collections.abc import Mapping
from typing import Dict, Final, List, Optional, Tuple, Union

from .model import CookieSettings, FbcParamConfigs, PlainDataObject
from .util import EtldPlusOneResolver, RequestContextAdaptor
from .util.request_context_adaptor import is_well_formed_pixel_cookie

DEFAULT_1PC_AGE: Final[int] = 90 * 24 * 3600  # 90 days
LANGUAGE_TOKEN: Final[str] = "Ag"  # Python
SUPPORTED_LANGUAGES_TOKENS: Final[List[str]] = ["AQ", "Ag", "Aw", "BA", "BQ", "Bg"]
MIN_PAYLOAD_SPLIT_LENGTH: Final[int] = 4
MAX_PAYLOAD_LENGTH_WITH_LANGUAGE_TOKEN: Final[int] = 5
IPV4_REGEX: Final[str] = "^((25[0-5]|(2[0-4]|1\\d|[1-9]|)\\d)\\.?\\b){4}$"
IPV6_SEG_REGEX: Final[str] = "^([0-9a-fA-F]{0,4}:)+"
FBC_COOKIE_NAME: Final[str] = "_fbc"
FBP_COOKIE_NAME: Final[str] = "_fbp"
FBCLID_QUERY_PARAMS: Final[str] = "fbclid"
MAX_CLICK_ID_LENGTH: Final[int] = 500
# The Meta Pixel and Client JS take a click ID only if it matches this pattern.
CLICK_ID_REGEX: Final[re.Pattern[str]] = re.compile(r"[A-Za-z0-9_.~-]+")
DOT_ESCAPE: Final[str] = "__DOT__"

# Appendix constants - matches JavaScript Constants.js
DEFAULT_FORMAT: Final[int] = 0x01
LANGUAGE_TOKEN_INDEX: Final[int] = 0x02  # Python language token index
APPENDIX_LENGTH_V1: Final[int] = 2
APPENDIX_LENGTH_V2: Final[int] = 8

# Appendix type constants
APPENDIX_NO_CHANGE: Final[int] = 0x00
APPENDIX_GENERAL_NEW: Final[int] = 0x01
APPENDIX_NET_NEW: Final[int] = 0x02
APPENDIX_MODIFIED_NEW: Final[int] = 0x03

# Second-level public suffixes under country-code TLDs, the same table as the
# PHP SDK's CCTLD_SECOND_LEVEL_PUBLIC_SUFFIXES (every two-label entry of these
# ccTLDs in the ICANN section of the Public Suffix List). Used only when no
# domain list or resolver is configured.
# fmt: off
CCTLD_SECOND_LEVEL_PUBLIC_SUFFIXES: Final[Dict[str, Tuple[str, ...]]] = {
    "ae": ("ac", "co", "gov", "mil", "net", "org", "sch"),
    "ar": ("bet", "com", "coop", "edu", "gob", "gov", "int", "mil", "musica",
        "mutual", "net", "org", "senasa", "tur"),
    "au": ("act", "asn", "com", "conf", "edu", "gov", "id", "info", "net",
        "nsw", "nt", "org", "oz", "qld", "sa", "tas", "vic", "wa"),
    "br": ("9guacu", "abc", "adm", "adv", "agr", "aju", "am", "anani",
        "aparecida", "app", "arq", "art", "ato", "b", "barueri", "belem", "bhz",
        "bib", "bio", "blog", "bmd", "boavista", "bsb", "campinagrande",
        "campinas", "caxias", "cim", "cng", "cnt", "com", "contagem", "coop",
        "coz", "cri", "cuiaba", "curitiba", "def", "des", "det", "dev", "ecn",
        "eco", "edu", "emp", "enf", "eng", "esp", "etc", "eti", "far", "feira",
        "flog", "floripa", "fm", "fnd", "fortal", "fot", "foz", "fst", "g12",
        "geo", "ggf", "goiania", "gov", "gru", "imb", "ind", "inf", "jab",
        "jampa", "jdf", "joinville", "jor", "jus", "leg", "lel", "log",
        "londrina", "macapa", "maceio", "manaus", "maringa", "mat", "med",
        "mil", "morena", "mp", "mus", "natal", "net", "niteroi", "not", "ntr",
        "odo", "ong", "org", "osasco", "palmas", "poa", "ppg", "pro", "psc",
        "psi", "pvh", "qsl", "radio", "rec", "recife", "rep", "ribeirao", "rio",
        "riobranco", "riopreto", "salvador", "sampa", "santamaria",
        "santoandre", "saobernardo", "saogonca", "seg", "sjc", "slg", "slz",
        "sorocaba", "srv", "taxi", "tc", "tec", "teo", "the", "tmp", "trd",
        "tur", "tv", "udi", "vet", "vix", "vlog", "wiki", "zlg"),
    "cn": ("ac", "ah", "bj", "com", "cq", "edu", "fj", "gd", "gov", "gs", "gx",
        "gz", "ha", "hb", "he", "hi", "hk", "hl", "hn", "jl", "js", "jx", "ln",
        "mil", "mo", "net", "nm", "nx", "org", "qh", "sc", "sd", "sh", "sn",
        "sx", "tj", "tw", "xj", "xz", "yn", "zj"),
    "co": ("arts", "com", "edu", "firm", "gov", "info", "int", "mil", "net",
        "nom", "org", "rec", "web"),
    "cy": ("ac", "biz", "com", "ekloges", "gov", "ltd", "mil", "net", "org",
        "press", "pro", "tm"),
    "ec": ("com", "edu", "fin", "gob", "gov", "info", "k12", "med", "mil",
        "net", "org", "pro"),
    "eg": ("com", "edu", "eun", "gov", "mil", "name", "net", "org", "sci"),
    "gh": ("com", "edu", "gov", "mil", "org"),
    "hk": ("com", "edu", "gov", "idv", "net", "org"),
    "id": ("ac", "biz", "co", "desa", "go", "mil", "my", "net", "or", "ponpes",
        "sch", "web"),
    "il": ("ac", "co", "gov", "idf", "k12", "muni", "net", "org"),
    "in": ("5g", "6g", "ac", "ai", "am", "bihar", "biz", "business", "ca", "cn",
        "co", "com", "coop", "cs", "delhi", "dr", "edu", "er", "firm", "gen",
        "gov", "gujarat", "ind", "info", "int", "internet", "io", "me", "mil",
        "net", "nic", "org", "pg", "post", "pro", "res", "travel", "tv", "uk",
        "up", "us"),
    "jp": ("ac", "ad", "aichi", "akita", "aomori", "chiba", "co", "ed", "ehime",
        "fukui", "fukuoka", "fukushima", "gifu", "go", "gr", "gunma",
        "hiroshima", "hokkaido", "hyogo", "ibaraki", "ishikawa", "iwate",
        "kagawa", "kagoshima", "kanagawa", "kochi", "kumamoto", "kyoto", "lg",
        "mie", "miyagi", "miyazaki", "nagano", "nagasaki", "nara", "ne",
        "niigata", "oita", "okayama", "okinawa", "or", "osaka", "saga",
        "saitama", "shiga", "shimane", "shizuoka", "tochigi", "tokushima",
        "tokyo", "tottori", "toyama", "wakayama", "yamagata", "yamaguchi",
        "yamanashi"),
    "ke": ("ac", "co", "go", "info", "me", "mobi", "ne", "or", "sc"),
    "kr": ("ac", "busan", "chungbuk", "chungnam", "co", "daegu", "daejeon",
        "es", "gangwon", "go", "gwangju", "gyeongbuk", "gyeonggi", "gyeongnam",
        "hs", "incheon", "jeju", "jeonbuk", "jeonnam", "kg", "mil", "ms", "ne",
        "or", "pe", "re", "sc", "seoul", "ulsan"),
    "lk": ("ac", "assn", "com", "edu", "gov", "grp", "hotel", "int", "ltd",
        "net", "ngo", "org", "sch", "soc", "web"),
    "mx": ("com", "edu", "gob", "net", "org"),
    "my": ("biz", "com", "edu", "gov", "mil", "name", "net", "org"),
    "ng": ("com", "edu", "gov", "i", "mil", "mobi", "name", "net", "org",
        "sch"),
    "nz": ("ac", "co", "cri", "geek", "gen", "govt", "health", "iwi", "kiwi",
        "maori", "mil", "net", "org", "parliament", "school"),
    "pe": ("com", "edu", "gob", "mil", "net", "nom", "org"),
    "ph": ("com", "edu", "gov", "i", "mil", "net", "ngo", "org"),
    "pk": ("biz", "com", "edu", "fam", "gob", "gok", "gon", "gop", "gos", "gov",
        "info", "net", "org", "web"),
    "qa": ("com", "edu", "gov", "mil", "name", "net", "org", "sch"),
    "sa": ("com", "edu", "gov", "med", "net", "org", "pub", "sch"),
    "sg": ("com", "edu", "gov", "net", "org", "per"),
    "th": ("ac", "co", "go", "in", "mi", "net", "or"),
    "tr": ("av", "bbs", "bel", "biz", "com", "dr", "edu", "gen", "gov", "info",
        "k12", "kep", "mil", "name", "nc", "net", "org", "pol", "tel", "tsk",
        "tv", "web"),
    "tw": ("club", "com", "ebiz", "edu", "game", "gov", "idv", "mil", "net",
        "org"),
    "ua": ("cherkassy", "cherkasy", "chernigov", "chernihiv", "chernivtsi",
        "chernovtsy", "ck", "cn", "com", "cr", "crimea", "cv", "dn",
        "dnepropetrovsk", "dnipropetrovsk", "donetsk", "dp", "edu", "gov", "if",
        "in", "ivano-frankivsk", "kh", "kharkiv", "kharkov", "kherson",
        "khmelnitskiy", "khmelnytskyi", "kiev", "kirovograd", "km", "kr",
        "kropyvnytskyi", "krym", "ks", "kv", "kyiv", "lg", "lt", "lugansk",
        "luhansk", "lutsk", "lv", "lviv", "mk", "mykolaiv", "net", "nikolaev",
        "od", "odesa", "odessa", "org", "pl", "poltava", "rivne", "rovno", "rv",
        "sb", "sebastopol", "sevastopol", "sm", "sumy", "te", "ternopil", "uz",
        "uzhgorod", "uzhhorod", "vinnica", "vinnytsia", "vn", "volyn", "yalta",
        "zakarpattia", "zaporizhzhe", "zaporizhzhia", "zhitomir", "zhytomyr",
        "zp", "zt"),
    "uk": ("ac", "co", "gov", "ltd", "me", "net", "nhs", "org", "plc",
        "police"),
    "uy": ("com", "edu", "gub", "mil", "net", "org"),
    "ve": ("arts", "bib", "co", "com", "e12", "edu", "firm", "gob", "gov",
        "info", "int", "mil", "net", "nom", "org", "rar", "rec", "store", "tec",
        "web"),
    "za": ("ac", "agric", "alt", "co", "edu", "gov", "grondar", "law", "mil",
        "net", "ngo", "nic", "nis", "nom", "org", "school", "tm", "web"),
}
# fmt: on


class ParamBuilder:
    """
    Core class to process fbc, fbp
    """

    def __init__(self, input: Union[EtldPlusOneResolver, List, None] = None) -> None:
        """
        Initial the params
        """
        self.fbc_param_configs: List[FbcParamConfigs] = [
            FbcParamConfigs(FBCLID_QUERY_PARAMS, "", "clickID")
        ]
        self.fbc: Optional[str] = None
        self.fbp: Optional[str] = None
        self.referrer_url: Optional[str] = None
        self.sub_domain_index: int = 0
        self.cookies_to_set: set[CookieSettings] = set()
        self.cookies_to_set_dict: dict[str, CookieSettings] = {}
        self.host: Optional[str] = None
        self.etld_plus_one: Optional[str] = None
        self.domain_list: Optional[List] = None
        self.etld_plus_one_resolver: Optional[EtldPlusOneResolver] = None
        self.event_source_url: Optional[str] = None
        ## Appendix with version number
        self.appendix_net_new: str = self._get_appendix(APPENDIX_NET_NEW)
        self.appendix_modified_new: str = self._get_appendix(APPENDIX_MODIFIED_NEW)
        self.appendix_no_change: str = self._get_appendix(APPENDIX_NO_CHANGE)

        if isinstance(input, List):
            self.domain_list = []
            for domain in input:
                if domain is not None:
                    self.domain_list.append(
                        self._extract_host_from_http_host(domain).rstrip(".")
                    )
        elif isinstance(input, EtldPlusOneResolver):
            self.etld_plus_one_resolver = input

    def _get_version(self) -> str:
        """
        Extract version from release_config module
        """
        try:
            from .release_config import VERSION

            return VERSION
        except Exception:
            # Fallback version on any error
            return "1.0.0"

    def _get_appendix(self, appendix_type: int) -> str:
        try:
            version = self._get_version()
            version_parts = version.split(".")
            major = int(version_parts[0])
            minor = int(version_parts[1])
            patch = int(version_parts[2])

            # Validate appendix type
            valid_types = [
                APPENDIX_NET_NEW,
                APPENDIX_GENERAL_NEW,
                APPENDIX_MODIFIED_NEW,
            ]
            if appendix_type in valid_types:
                type_byte = appendix_type
            else:
                type_byte = APPENDIX_NO_CHANGE

            bytes_array = [
                DEFAULT_FORMAT,
                LANGUAGE_TOKEN_INDEX,
                type_byte,
                major,
                minor,
                patch,
            ]

            # Convert to bytes and then to base64url-safe string
            byte_data = bytes(bytes_array)
            base64_encoded = base64.b64encode(byte_data).decode("ascii")
            # Make it URL-safe by replacing characters
            base64url_safe = (
                base64_encoded.replace("+", "-").replace("/", "_").rstrip("=")
            )
            return base64url_safe
        except Exception as e:
            # Fallback to default appendix
            print(f"Unable to parse version number, fallback: {e}")
            return LANGUAGE_TOKEN

    def _pre_process_cookies(
        self, cookies: dict[str, str], cookie_name: str
    ) -> Optional[str]:
        if not cookies or cookie_name not in cookies:
            return None
        cookie_value = cookies.get(cookie_name)
        if not isinstance(cookie_value, str) or not is_well_formed_pixel_cookie(
            cookie_value
        ):
            return None
        cookie_split = cookie_value.split(".")

        if len(cookie_split) == MIN_PAYLOAD_SPLIT_LENGTH:
            updated_cookie = cookie_value + "." + self.appendix_no_change
            self.cookies_to_set_dict[cookie_name] = CookieSettings(
                cookie_name, updated_cookie, self.etld_plus_one, DEFAULT_1PC_AGE
            )
            return updated_cookie

        return cookie_value

    @staticmethod
    def _first_query_value(queries: object, key: str) -> Optional[str]:
        """
        The first value of `key` if it is a non-empty string, as Client JS
        reads it. Accepts mappings of lists or strings, and multi-value
        mappings whose `get()` returns the LAST value: Django `QueryDict`,
        Werkzeug and Starlette (`getlist`), aiohttp/multidict and WebOb
        (`getall`).
        """
        if not queries:
            return None
        getlist = getattr(queries, "getlist", None)
        getall = getattr(queries, "getall", None)
        if callable(getlist):
            value = getlist(key)
        elif callable(getall):
            try:
                value = getall(key)
            except KeyError:  # multidict raises for a missing key
                return None
        elif isinstance(queries, Mapping):
            value = queries.get(key)
        else:
            return None
        if isinstance(value, (list, tuple)):
            value = value[0] if value else None
        if isinstance(value, str) and value != "":
            return value
        return None

    @staticmethod
    def _parse_referer_query(referer: Optional[str], name: str) -> dict[str, List[str]]:
        # Read the way Client JS reads it, so a hash route
        # (`https://x.com/#/p?fbclid=X`) counts too; no URL parser that can
        # raise on a malformed Referer header.
        if not isinstance(referer, str):
            return {}
        return RequestContextAdaptor.first_url_param(referer, name)

    def _get_new_fbc_payload_from_url(
        self,
        queries: dict[str, List[str]],
        referer: Optional[str] = None,
    ) -> Optional[str]:
        new_fbc_payload = None
        for config in self.fbc_param_configs:
            referrer_query_params = self._parse_referer_query(referer, config.query)
            # Page URL first, then the referer. A value outside the Meta
            # Pixel's character set counts as absent, as an empty one does.
            query_value = self._valid_click_id(
                self._first_query_value(queries, config.query)
            ) or self._valid_click_id(
                self._first_query_value(referrer_query_params, config.query)
            )
            if query_value is not None:
                new_fbc_payload = self._build_param_configs(
                    new_fbc_payload,
                    config.query,
                    config.prefix,
                    query_value,
                )
        return new_fbc_payload

    @staticmethod
    def _valid_click_id(value: Optional[str]) -> Optional[str]:
        if value is not None and CLICK_ID_REGEX.fullmatch(value):
            return value
        return None

    def _build_param_configs(
        self,
        existing_payload: str,
        current_query: str,
        prefix: str,
        value: str,
    ) -> str:
        is_click_id = current_query == FBCLID_QUERY_PARAMS
        separator = "" if is_click_id else "_"
        # Prevent duplication
        if (
            existing_payload is not None
            and f"{separator}{prefix}{separator}" in existing_payload
        ):
            return existing_payload

        new_segment = f"{prefix}{separator}{value}"

        return (
            f"{existing_payload}{separator}{new_segment}"
            if existing_payload
            else new_segment
        )

    def process_request(
        self,
        host: str,
        queries: dict[str, List[str]],
        cookies: dict[str, str],
        referer: Optional[str] = None,
    ) -> set[CookieSettings]:
        self.referrer_url = referer
        if isinstance(self.referrer_url, str) and self.referrer_url != "":
            self.referrer_url = self.referrer_url + "." + self.appendix_no_change
        self._compute_etld_plus_one_for_host(host)
        self.cookies_to_set = set()
        self.cookies_to_set_dict = {}
        self.event_source_url = None
        self.fbc = self._pre_process_cookies(cookies, FBC_COOKIE_NAME)
        self.fbp = self._pre_process_cookies(cookies, FBP_COOKIE_NAME)
        new_click_id = self._get_new_fbc_payload_from_url(queries, referer)
        if new_click_id is not None and len(new_click_id) > MAX_CLICK_ID_LENGTH:
            # The Meta Pixel and Client JS send no fbc at all for a click ID
            # longer than 500 characters, not even the existing cookie.
            self.fbc = None
            self.cookies_to_set_dict.pop(FBC_COOKIE_NAME, None)
            new_click_id = None
        # Dots are stored as __DOT__, as the Meta Pixel and Client JS do.
        new_fbc_payload = (
            new_click_id.replace(".", DOT_ESCAPE) if new_click_id is not None else None
        )

        # fbc update
        updated_fbc_cookie = self._get_updated_fbc_cookie(self.fbc, new_fbc_payload)
        if updated_fbc_cookie is not None:
            self.cookies_to_set_dict[FBC_COOKIE_NAME] = updated_fbc_cookie
            self.fbc = updated_fbc_cookie.value
        # fbp update
        updated_fbp_cookie = self._get_updated_fbp_cookie(self.fbp)
        if updated_fbp_cookie is not None:
            self.cookies_to_set_dict[FBP_COOKIE_NAME] = updated_fbp_cookie
            self.fbp = updated_fbp_cookie.value
        self.cookies_to_set = set(self.cookies_to_set_dict.values())
        return self.cookies_to_set

    def process_request_from_context(
        self, context: Optional[object] = None
    ) -> set[CookieSettings]:
        """
        Process a request from a context object.

        Accepts either a PlainDataObject (used directly) or any framework
        request / ASGI scope / WSGI environ that RequestContextAdaptor knows
        how to extract from. None falls through to the adapter's empty-default
        behavior.

        Note: PlainDataObject carries `x_forwarded_for` and `remote_address`
        for parity with the JS/PHP SDKs, but the Python ParamBuilder does not
        yet implement client-IP attribution; those fields are extracted by the
        adapter but ignored here.
        """
        if isinstance(context, PlainDataObject):
            data = context
        else:
            data = RequestContextAdaptor.extract(context)

        result = self.process_request(
            data.host,
            data.query_params,
            data.cookies,
            data.referer,
        )
        self.event_source_url = self._construct_event_source_url(data)
        return result

    def get_cookies_to_set(self) -> Optional[set[CookieSettings]]:
        return self.cookies_to_set

    def get_fbc(self) -> Optional[str]:
        return self.fbc

    def get_fbp(self) -> Optional[str]:
        return self.fbp

    def get_referrer_url(self) -> Optional[str]:
        return self.referrer_url

    def get_event_source_url(self) -> Optional[str]:
        return self.event_source_url

    def _construct_event_source_url(
        self, data: Optional[PlainDataObject]
    ) -> Optional[str]:
        if data is None or not data.host or not data.scheme:
            return None

        url = data.scheme + "://" + data.host
        if data.request_uri:
            url += data.request_uri
        if isinstance(url, str) and url != "":
            url = url + "." + self.appendix_net_new
        return url

    def _get_updated_fbc_cookie(
        self, existing_fbc: Optional[str], new_fbc_payload: Optional[str]
    ) -> Optional[CookieSettings]:
        """
        get updated fbc cookie
        """
        if new_fbc_payload is None:
            return None  # no update

        # cookie update
        cookie_update = False
        is_net_new = False
        if existing_fbc is None:
            cookie_update = True
            is_net_new = True
        else:
            parts = existing_fbc.split(".")
            if len(parts) < MIN_PAYLOAD_SPLIT_LENGTH:
                cookie_update = True  # corrupt fbc, overwrite
                is_net_new = True
            else:
                cookie_update = new_fbc_payload != parts[3]

        if cookie_update is False:
            return None

        # Get ms
        now_ts = int(time.time() * 1000)
        appendix = self.appendix_net_new if is_net_new else self.appendix_modified_new
        new_fbc = (
            "fb."
            + str(self.sub_domain_index)
            + "."
            + str(now_ts)
            + "."
            + new_fbc_payload
            + "."
            + appendix
        )
        # TODO: update etld+1 to get proper etld+1.
        udpated_cookie_setting = CookieSettings(
            FBC_COOKIE_NAME, new_fbc, self.etld_plus_one, DEFAULT_1PC_AGE
        )
        return udpated_cookie_setting

    def _get_updated_fbp_cookie(
        self, existing_fbp: Optional[str]
    ) -> Optional[CookieSettings]:
        """
        get updated fbp cookie
        """
        if existing_fbp is not None:
            return None

        new_fbp_payload = str(random.randint(0, 2147483647))
        now_ts = int(time.time() * 1000)
        new_fbp = (
            "fb."
            + str(self.sub_domain_index)
            + "."
            + str(now_ts)
            + "."
            + new_fbp_payload
            + "."
            + self.appendix_net_new
        )
        udpated_cookie_setting = CookieSettings(
            FBP_COOKIE_NAME, new_fbp, self.etld_plus_one, DEFAULT_1PC_AGE
        )
        return udpated_cookie_setting

    def _compute_etld_plus_one_for_host(self, host: str) -> None:
        """
        compute etld+1 for host
        """
        if self.etld_plus_one is None or self.host is None:
            self.host = host
            # `example.co.uk.` is the same site as `example.co.uk`.
            host_name = self._extract_host_from_http_host(host).rstrip(".")

            if self._is_ip_address(host_name):
                self.etld_plus_one = self._maybe_bracket_ipv6(host_name)
                self.sub_domain_index = 0
            else:
                self.etld_plus_one = self._get_etld_plus_one(host_name)
                self.sub_domain_index = len(self.etld_plus_one.split(".")) - 1

    def _get_etld_plus_one(self, host_name: str) -> str:
        if self.etld_plus_one_resolver is not None:
            return self.etld_plus_one_resolver.resolve(host_name)
        elif self.domain_list is not None:
            for domain in self.domain_list:
                if domain == host_name or host_name.endswith("." + domain):
                    return domain
        # Backup plan: one level down, unless that is a listed public suffix
        # such as co.uk, which browsers refuse as a cookie domain.
        if len(host_name.split(".")) > 2:
            parent = host_name.split(".", 1)[1]
            if not self._is_listed_public_suffix(parent):
                return parent
        return host_name

    @staticmethod
    def _is_listed_public_suffix(domain: str) -> bool:
        labels = domain.lower().split(".")
        return len(labels) == 2 and labels[0] in CCTLD_SECOND_LEVEL_PUBLIC_SUFFIXES.get(
            labels[1], ()
        )

    def _extract_host_from_http_host(self, host: str) -> str:
        if host.rfind("://") != -1:
            host = host[host.rfind("://") + 3 :]
        pos_colon = host.rfind(":")
        pos_bracket = host.rfind("]")

        if pos_colon == -1:
            return host
        # if there's no right bracket (not IPv6 host), or colon is after
        # right bracket it's a port separator
        # examples:
        #  [::1]:8080 => trim
        #  google.com:8080 => trim
        if pos_bracket == -1 or pos_colon > pos_bracket:
            host = host[:pos_colon]
        # for IPv6, remove the brackets
        length = len(host)
        if length >= 2 and host[0] == "[" and host[length - 1] == "]":
            return host[1 : length - 1]
        return host

    def _is_ip_address(self, host: str) -> bool:
        ipv4_pattern = re.compile(IPV4_REGEX)
        is_ipv4 = ipv4_pattern.match(host) is not None
        if is_ipv4:
            return True
        ipv6_pattern = re.compile(IPV6_SEG_REGEX)
        is_ipv6 = ipv6_pattern.search(host) is not None
        return is_ipv6

    def _maybe_bracket_ipv6(self, host: str) -> str:
        if host.rfind(":"):
            return "[" + host + "]"
        return host
