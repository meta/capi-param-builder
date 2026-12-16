# Copyright (c) Meta Platforms, Inc. and affiliates.
# All rights reserved.

# This source code is licensed under the license found in the
# LICENSE file in the root directory of this source tree.

import re
import urllib.parse
from typing import Any, Dict, List, Optional

from ..model.plain_data_object import PlainDataObject

_ASGI_HTTP_TYPES = ("http", "websocket")
_FBP_NAME = "_fbp"
_MALFORMED_ESCAPE = re.compile(r"%(?![0-9A-Fa-f]{2})")


_PIXEL_COOKIE_MIN_PARTS = 4
_PIXEL_COOKIE_MAX_PARTS = 5
_SUPPORTED_LANGUAGES_TOKENS = ("AQ", "Ag", "Aw", "BA", "BQ", "Bg")
_APPENDIX_LENGTH_V1 = 2
_APPENDIX_LENGTH_V2 = 8
_DIGITS = re.compile(r"\d+", re.ASCII)


def is_well_formed_pixel_cookie(value: object) -> bool:
    """
    Whether a `_fbc` / `_fbp` value has the structure ParamBuilder accepts:
    fb.<subdomain index>.<creation time>.<payload>[.<appendix>], as in
    Client JS, PHP, Node and Meta's cookie parser.
    """
    if not isinstance(value, str):
        return False
    parts = value.split(".")
    if not _PIXEL_COOKIE_MIN_PARTS <= len(parts) <= _PIXEL_COOKIE_MAX_PARTS:
        return False
    if (
        parts[0] != "fb"
        or not _DIGITS.fullmatch(parts[1])
        or not _DIGITS.fullmatch(parts[2])
        or parts[3] == ""
    ):
        return False
    if len(parts) == _PIXEL_COOKIE_MAX_PARTS:
        appendix = parts[4]
        # Backward compatible with the legacy 2-character language token.
        if len(appendix) == _APPENDIX_LENGTH_V1:
            return appendix in _SUPPORTED_LANGUAGES_TOKENS
        return len(appendix) == _APPENDIX_LENGTH_V2
    return True


def _strict_unquote_plus(raw: str) -> str:
    """A malformed escape or invalid UTF-8 gives "", as Client JS decodeURIComponent() does."""
    if _MALFORMED_ESCAPE.search(raw):
        return ""
    try:
        return urllib.parse.unquote_plus(raw, errors="strict")
    except UnicodeDecodeError:
        return ""


def _parse_query_string(query_string: str) -> Dict[str, List[str]]:
    """
    Like `parse_qs(keep_blank_values=True)`: every value of a repeated key is
    kept in order. A value that does not decode becomes "" instead of being
    decoded leniently, so it still takes its position.
    """
    if not query_string:
        return {}
    params: Dict[str, List[str]] = {}
    for pair in query_string.split("&"):
        raw_key, _, raw_value = pair.partition("=")
        key = urllib.parse.unquote_plus(raw_key)
        if not key:
            continue
        params.setdefault(key, []).append(_strict_unquote_plus(raw_value))
    return params


# Client JS's getURLParameter: a parameter starts after any `?`, `#` or `&` in
# the URL, so `?a=1?fbclid=X` and `#/p?fbclid=X` both give `fbclid`. A key
# runs to `=`, `&`, `#` or the end; one that runs into a `?` holds that `?`.
_URL_KEY = re.compile(r"[?#&]([^?#&=]*)(=?)")
_URL_VALUE_END = re.compile(r"[&#]")


def _first_url_param(url: str, name: str) -> Dict[str, List[str]]:
    """
    The first `name` parameter Client JS would read from a full URL, as
    `{name: [value]}`, or `{}`. Keys and values decode as in
    `_parse_query_string`. Linear in the URL length.
    """
    for match in _URL_KEY.finditer(url):
        if match.group(2):
            if urllib.parse.unquote_plus(match.group(1)) != name:
                continue
            end = _URL_VALUE_END.search(url, match.end())
            raw = url[match.end() : end.start() if end else len(url)]
            return {name: [_strict_unquote_plus(raw)]}
        if url[match.end() : match.end() + 1] != "?" and (
            urllib.parse.unquote_plus(match.group(1)) == name
        ):
            return {name: [""]}
    return {}


# Characters a browser leaves unencoded in a URL path (the WHATWG path
# percent-encode set's complement in printable ASCII), besides quote()'s
# always-safe letters, digits and "_.-~".
_PATH_SAFE = "/!$&'()*+,;=:@[]^|"


def _wsgi_path_to_uri(path: str) -> str:
    """
    PEP 3333 gives SCRIPT_NAME and PATH_INFO percent-decoded, their bytes read
    as latin-1. Encode them again so UTF-8 characters, spaces and an encoded
    '?' or '#' survive in the rebuilt URL.
    """
    try:
        raw = path.encode("latin-1")
    except UnicodeEncodeError:
        raw = path.encode("utf-8")
    return urllib.parse.quote(raw, safe=_PATH_SAFE)


def _parse_cookie_header(raw_cookie: str) -> Dict[str, str]:
    """
    Manual cookie parse with per-pair isolation.

    We avoid `http.cookies.SimpleCookie` because it silently drops the
    entire batch when one cookie has a name its internal regex rejects
    (e.g. spaces or brackets, which can appear in third-party / CDN
    cookies sharing the same Cookie header). It also strips RFC-2109
    quoted-value quotes, which diverges from the JS / PHP / Ruby
    adaptors. Splitting on the first `=` per pair preserves base64
    padding and any literal `=`/`+` in the value.
    """
    if not raw_cookie:
        return {}
    cookies: Dict[str, str] = {}
    for pair in raw_cookie.split(";"):
        eq = pair.find("=")
        if eq <= 0:
            # Skip malformed pairs (no `=`) and pairs with an empty key.
            continue
        key = pair[:eq].strip()
        value = pair[eq + 1 :].strip()
        # First occurrence wins, as in Client JS and the browser's own ordering
        # of same-name cookies (most specific Path, then oldest, first). For
        # `_fbp`, the first well-formed one wins: a malformed `_fbp` listed
        # first would otherwise make ParamBuilder mint a new one, which then
        # replaces the valid cookie on every request.
        if not key:
            continue
        if key in cookies and not (
            key == _FBP_NAME
            and not is_well_formed_pixel_cookie(cookies[key])
            and is_well_formed_pixel_cookie(value)
        ):
            continue
        cookies[key] = value
    return cookies


def _resolve_asgi_scope(request_obj: Any) -> Optional[Dict[str, Any]]:
    scope = getattr(request_obj, "scope", None)
    if isinstance(scope, dict) and scope.get("type") in _ASGI_HTTP_TYPES:
        return scope
    if isinstance(request_obj, dict) and request_obj.get("type") in _ASGI_HTTP_TYPES:
        return request_obj
    return None


def _get_asgi_headers(raw_headers: List, name: str, separator: str = ", ") -> str:
    target = name.lower().encode("latin-1")
    matches = []
    for k, v in raw_headers:
        # ASGI spec requires lowercase header names, but raw test scopes
        # sometimes carry mixed-case keys; lowercasing defensively avoids
        # silently dropping them. latin-1 decode of arbitrary bytes
        # cannot fail, so no error handler is needed.
        key = k.lower() if isinstance(k, (bytes, bytearray)) else b""
        if key == target:
            matches.append(v.decode("latin-1"))
    return separator.join(matches)


def _get_wsgi_environ(request_obj: Any) -> Dict[str, Any]:
    if hasattr(request_obj, "environ") and isinstance(request_obj.environ, dict):
        return request_obj.environ
    if hasattr(request_obj, "META") and isinstance(request_obj.META, dict):
        return request_obj.META
    if isinstance(request_obj, dict):
        return request_obj
    return {}


def _format_host_port(host: str, port: Any, scheme: str) -> str:
    """Build a host[:port] authority, bracketing bare IPv6 literals."""
    default_port = 443 if scheme in ("https", "wss") else 80
    if port is None or str(port) == str(default_port):
        return host
    # Bracket bare IPv6 literals so `[::1]:8080` is unambiguous.
    if ":" in host and not host.startswith("["):
        host = f"[{host}]"
    return f"{host}:{port}"


def _wsgi_host(environ: Dict[str, Any]) -> str:
    host = environ.get("HTTP_HOST")
    if host:
        return host
    server_name = environ.get("SERVER_NAME")
    if not server_name:
        return ""
    server_port = environ.get("SERVER_PORT")
    scheme = environ.get("wsgi.url_scheme", "http")
    return _format_host_port(server_name, server_port, scheme)


class RequestContextAdaptor:
    """
    Universal Request Context Adaptor for Python.
    Extracts request data from ASGI scopes (FastAPI, Starlette) and
    WSGI environ-style requests (Django, Flask, raw WSGI dicts).
    """

    @staticmethod
    def parse_query_string(query_string: str) -> Dict[str, List[str]]:
        return _parse_query_string(query_string)

    @staticmethod
    def first_url_param(url: str, name: str) -> Dict[str, List[str]]:
        return _first_url_param(url, name)

    @staticmethod
    def extract(request_obj: Any = None) -> PlainDataObject:
        # 1. Initialize Defaults (matching PlainDataObject types)
        host: str = ""
        query_params: Dict[str, List[str]] = {}
        cookies: Dict[str, str] = {}
        referer = None
        x_forwarded_for = None
        remote_address = None
        scheme = None
        request_uri = None

        if request_obj is None:
            return PlainDataObject(
                host,
                query_params,
                cookies,
                referer,
                x_forwarded_for,
                remote_address,
                scheme,
                request_uri,
            )

        try:
            # --- STRATEGY A: ASGI (FastAPI, Starlette, raw scope dict) ---
            scope = _resolve_asgi_scope(request_obj)
            if scope is not None:
                raw_headers = scope.get("headers", []) or []

                # HTTP/2 requests may only carry `:authority` (Hypercorn
                # and some proxy setups don't synthesize a `host` header);
                # fall back to it before reaching for `scope["server"]`,
                # which is the local bind address rather than the request
                # authority.
                host = _get_asgi_headers(raw_headers, "host") or _get_asgi_headers(
                    raw_headers, ":authority"
                )
                referer = _get_asgi_headers(raw_headers, "referer") or None
                x_forwarded_for = (
                    _get_asgi_headers(raw_headers, "x-forwarded-for") or None
                )

                if not host:
                    server = scope.get("server")
                    if server and len(server) > 0 and server[0]:
                        port = server[1] if len(server) > 1 else None
                        host = _format_host_port(
                            server[0], port, scope.get("scheme", "http")
                        )

                client = scope.get("client")
                if client and len(client) > 0:
                    remote_address = client[0]

                qs = scope.get("query_string", b"") or b""
                if isinstance(qs, (bytes, bytearray)):
                    # An invalid UTF-8 byte becomes U+FFFD, so it fails the
                    # click-ID check instead of being dropped from the value.
                    query_params = _parse_query_string(
                        qs.decode("utf-8", errors="replace")
                    )
                    qs = qs.decode("utf-8", errors="ignore")
                else:
                    query_params = _parse_query_string(qs)

                # Per RFC 7540, HTTP/2 may split Cookie into multiple headers.
                cookies = _parse_cookie_header(
                    _get_asgi_headers(raw_headers, "cookie", separator="; ")
                )

                raw_scheme = scope.get("scheme")
                if isinstance(raw_scheme, str) and raw_scheme:
                    # RFC 3986 §3.1: scheme is case-insensitive; normalize like PHP strtolower().
                    scheme = raw_scheme.lower()

                # Prefer raw_path (percent-encoded original) over path (decoded by ASGI server).
                raw_path_bytes = scope.get("raw_path")
                if raw_path_bytes and isinstance(raw_path_bytes, (bytes, bytearray)):
                    path = raw_path_bytes.decode("latin-1")
                else:
                    path = scope.get("path", "")
                # ASGI spec requires path to start with "/"; defensive fallback for non-conformant servers.
                if not path and qs:
                    path = "/"
                if qs:
                    request_uri = f"{path}?{qs}"
                else:
                    request_uri = path or None

                return PlainDataObject(
                    host,
                    query_params,
                    cookies,
                    referer,
                    x_forwarded_for,
                    remote_address,
                    scheme,
                    request_uri,
                )

            # --- STRATEGY B: WSGI (Django, Flask, raw WSGI dict) ---
            environ = _get_wsgi_environ(request_obj)
            if environ:
                host = _wsgi_host(environ)
                referer = environ.get("HTTP_REFERER") or None
                x_forwarded_for = environ.get("HTTP_X_FORWARDED_FOR") or None
                remote_address = environ.get("REMOTE_ADDR") or None

                query_params = _parse_query_string(
                    environ.get("QUERY_STRING", "") or ""
                )
                cookies = _parse_cookie_header(environ.get("HTTP_COOKIE", "") or "")

                scheme_val = environ.get("REQUEST_SCHEME") or environ.get(
                    "wsgi.url_scheme"
                )
                if scheme_val:
                    # RFC 3986 §3.1: scheme is case-insensitive; normalize like PHP strtolower().
                    scheme = scheme_val.lower()
                else:
                    https_val = environ.get("HTTPS", "")
                    if https_val and str(https_val).lower() != "off":
                        scheme = "https"
                    else:
                        scheme = "http"

                request_uri_val = environ.get("REQUEST_URI")
                if request_uri_val:
                    request_uri = request_uri_val
                else:
                    # Full external path = SCRIPT_NAME (mount prefix) + PATH_INFO.
                    script_name = environ.get("SCRIPT_NAME", "")
                    path_info = environ.get("PATH_INFO", "")
                    full_path = _wsgi_path_to_uri(script_name + path_info)
                    qs_val = environ.get("QUERY_STRING", "") or ""
                    if not full_path and qs_val:
                        full_path = "/"
                    if full_path:
                        request_uri = f"{full_path}?{qs_val}" if qs_val else full_path

        except Exception:
            # Silently ignore exceptions and return the object with default values
            pass

        return PlainDataObject(
            host,
            query_params,
            cookies,
            referer,
            x_forwarded_for,
            remote_address,
            scheme,
            request_uri,
        )
