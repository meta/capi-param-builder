<?php
/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

namespace FacebookAds;

require_once 'model/Constants.php';
require_once 'model/FbcParamConfig.php';
require_once 'model/CookieSettings.php';
require_once 'model/PlainDataObject.php';
require_once 'piiUtil/PIIUtils.php';
require_once 'util/AppendixProvider.php';
require_once 'util/RequestContextAdaptor.php';
require_once 'util/PixelCookieUtil.php';

final class ParamBuilder
{
    private $fbc_param_configs;
    private $etld_plus1_resolver;
    private $domain_list;

    // appendix info
    private $appendix_net_new;
    private $appendix_modified_new;
    private $appendix_general_new;
    private $appendix_no_change;

    // captured values
    private $fbc = null;
    private $fbp = null;
    private $fbi = null;
    private $referrer_url = null;
    private $event_source_url = null;

    // perf optimization - save etld+1
    private $host = null;
    private $etld_plus_1 = null;
    private $sub_domain_index = 0;

    // output cookies, a map of <cookieName, CookieSettings>
    private $cookies_to_set = [];
    private $cookies_to_set_array = [];

    public function __construct(
        $params = null
    ) {
        $this->fbc_param_configs = array(
            new FbcParamConfig(FBCLID, '', CLICK_ID_STRING)
        );

        $this->appendix_general_new =
            AppendixProvider::getAppendix(APPENDIX_GENERAL_NEW);
        $this->appendix_net_new =
            AppendixProvider::getAppendix(APPENDIX_NET_NEW);
        $this->appendix_modified_new =
            AppendixProvider::getAppendix(APPENDIX_MODIFIED_NEW);
        $this->appendix_no_change =
            AppendixProvider::getAppendix(APPENDIX_NO_CHANGE);

        if ($params instanceof ETLDPlus1Resolver) {
            $this->etld_plus1_resolver = $params;
        } else if (is_array($params) && count($params) > 0) {
            $this->domain_list = [];
            foreach ($params as $domain) {
                array_push(
                    $this->domain_list,
                    strtolower(
                        rtrim(
                            ParamBuilder::extractHostFromHttpHost($domain),
                            '.'
                        )
                    )
                );
            }
        }
    }

    private static function validateAppendix($appendix_value)
    {
        $appendix_length = strlen($appendix_value);

        // Backward compatible V1 format: 2-character language token
        if ($appendix_length == APPENDIX_LENGTH_V1) {
            return in_array($appendix_value, SUPPORTED_LANGUAGES_TOKEN);
        }

        // V2 format: 8-character appendix
        if ($appendix_length == APPENDIX_LENGTH_V2) {
            if (!preg_match('/^[A-Za-z0-9_-]+$/D', $appendix_value)) {
                return false;
            }

            $decoded = base64_decode(
                strtr($appendix_value, '-_', '+/'),
                true
            );
            if ($decoded === false || strlen($decoded) !== 6) {
                return false;
            }

            $language_index = ord($decoded[1]);
            return ord($decoded[0]) === DEFAULT_FORMAT &&
                $language_index >= 1 &&
                $language_index <= count(SUPPORTED_LANGUAGES_TOKEN);
        }

        return false;
    }

    // pre-process cookie if it exists
    private function preProcess($cookie, $cookie_name, $host)
    {
        if (empty($cookie[$cookie_name])) {
            return null;
        }
        $cookie_value = $cookie[$cookie_name];
        if (!PixelCookieUtil::isWellFormed($cookie_value)) {
            return null;
        }
        // Cookie exists without a language token: add one.
        if (count(explode('.', $cookie_value)) == MIN_PAYLOAD_SPLIT_LENGTH) {
            $updated_cookie = $cookie_value . '.' . $this->appendix_no_change;
            $this->computeETLDPlus1ForHost($host);
            $this->cookies_to_set[$cookie_name] = new CookieSettings(
                $cookie_name,
                $updated_cookie,
                DEFAULT_1PC_AGE,
                $this->etld_plus_1
            );
            return $updated_cookie;
        }
        return $cookie_value;
    }

    private function buildParamConfigs(
        $existing_payload,
        $query,
        $prefix,
        $value
    ) {
        $isClickID = $query == FBCLID;
        $separator = $isClickID ? "" : "_";
        // Remove duplication
        if (
            !empty($existing_payload)
            && strpos($existing_payload, $separator . $prefix . $separator)
        ) {
            return $existing_payload;
        }
        $new_segments = $prefix . $separator . $value;
        return empty($existing_payload) ?
            $new_segments : $existing_payload . $separator . $new_segments;
    }

    private function getNewFbcPayloadFromQuery($queries, $referer = null)
    {
        $param_value = '';
        foreach ($this->fbc_param_configs as $param_config) {
            $referer_queries =
                self::firstUrlParam($referer, $param_config->query);
            if (self::isValidClickId($queries, $param_config->query)) {
                $param_value = ParamBuilder::buildParamConfigs(
                    $param_value,
                    $param_config->query,
                    $param_config->prefix,
                    $queries[$param_config->query]
                );
            } else if (
                self::isValidClickId($referer_queries, $param_config->query)
            ) {
                $param_value = ParamBuilder::buildParamConfigs(
                    $param_value,
                    $param_config->query,
                    $param_config->prefix,
                    $referer_queries[$param_config->query]
                );
            }
        }
        return $param_value === '' ? null : $param_value;
    }

    // Visitor input can hold bytes that are not UTF-8 (a raw byte in Host or
    // Referer), which json_encode() rejects. Replace each such byte with
    // U+FFFD, as the Node and Python SDKs decode them. PCRE is always built in,
    // unlike mbstring.
    private static function toValidUtf8($value)
    {
        $value = self::firstValue($value);
        if (!is_string($value) || preg_match('//u', $value) === 1) {
            return $value;
        }
        return preg_replace_callback(
            '/[\x00-\x7F]+|[\xC2-\xDF][\x80-\xBF]|\xE0[\xA0-\xBF][\x80-\xBF]'
            . '|[\xE1-\xEC\xEE\xEF][\x80-\xBF]{2}|\xED[\x80-\x9F][\x80-\xBF]'
            . '|\xF0[\x90-\xBF][\x80-\xBF]{2}|[\xF1-\xF3][\x80-\xBF]{3}'
            . '|\xF4[\x80-\x8F][\x80-\xBF]{2}|(.)/s',
            function ($m) {
                return isset($m[1]) ? "\u{FFFD}" : $m[0];
            },
            $value
        );
    }

    // The first `$name` parameter Client JS would read from a full URL, as
    // [$name => value], or []: a parameter starts after any `?`, `#` or `&`,
    // so a hash route (`#/p?fbclid=X`) and `?a=1?fbclid=X` count. A key runs
    // to `=`, `&`, `#` or the end; one that runs into a `?` holds that `?`.
    // Keys and values decode as in parseQueryString. Linear in the length.
    private static function firstUrlParam($url, $name)
    {
        if (!is_string($url) || $url === '') {
            return [];
        }
        $offset = 0;
        while (
            preg_match(
                '/[?#&]([^?#&=]*)(=?)/',
                $url,
                $match,
                PREG_OFFSET_CAPTURE,
                $offset
            ) === 1
        ) {
            $key = $match[1][0];
            $has_value = $match[2][0] === '=';
            $offset = $match[2][1] + strlen($match[2][0]);
            if (!$has_value && substr($url, $offset, 1) === '?') {
                continue;
            }
            if (urldecode($key) !== $name) {
                continue;
            }
            $value = $has_value
                ? substr($url, $offset, strcspn($url, '&#', $offset))
                : '';
            return RequestContextAdaptor::parseQueryString("$key=$value");
        }
        return [];
    }

    // A header passed as an array of its values counts by its first value.
    private static function firstValue($value)
    {
        if (!is_array($value)) {
            return $value;
        }
        $first = reset($value);
        return is_string($first) ? $first : null;
    }

    // The Meta Pixel and Client JS take a click ID only if it matches this
    // pattern; anything else counts as absent, so the referrer is tried next.
    // Array-style params (fbclid[0]=...) are rejected too.
    private static function isValidClickId($params, $key)
    {
        return is_array($params)
            && isset($params[$key])
            && is_string($params[$key])
            && preg_match('/^[A-Za-z0-9_.~-]+$/D', $params[$key]) === 1;
    }

    private function shouldUpdateFbc($new_fbc_payload)
    {
        if ($new_fbc_payload === null || $new_fbc_payload === '') {
            return false;
        }
        if (empty($this->fbc)) {
            return true;
        }
        // Compare payload
        $slices = explode(".", $this->fbc);
        $slices_length = count($slices);
        // Length validation
        if (
            $slices_length >= MIN_PAYLOAD_SPLIT_LENGTH
            && $slices_length <= PAYLOAD_SPLIT_LENGTH_WITH_LANGUAGE_TOKEN
        ) {
            return $new_fbc_payload != $slices[MIN_PAYLOAD_SPLIT_LENGTH - 1];
        }
        // Invalid length
        return false;
    }

    // process request and return a list of cookies
    public function processRequest(
        $host,
        $queries,
        $cookies,
        $referer = null,
        $x_forwarded_for = null,
        $remote_address = null
    ) {
        // Reset the default values
        $this->cookies_to_set = [];
        $this->etld_plus_1 = null;
        $this->sub_domain_index = 0;

        $host = self::toValidUtf8($host);
        $referer = self::toValidUtf8($referer);
        $x_forwarded_for = self::firstValue($x_forwarded_for);
        $this->referrer_url = $referer;
        if (is_string($this->referrer_url) && $this->referrer_url !== '') {
            $this->referrer_url .= '.' . $this->appendix_no_change;
        }

        // Pre-process if cookie already exists
        $this->fbc = ParamBuilder::preProcess($cookies, FBC_NAME, $host);
        $this->fbp = ParamBuilder::preProcess($cookies, FBP_NAME, $host);

        $new_click_id = ParamBuilder::getNewFbcPayloadFromQuery(
            $queries,
            $referer
        );
        // Dots are stored as __DOT__, as the Meta Pixel and Client JS do.
        $new_fbc_payload = $new_click_id === null
            ? null
            : str_replace('.', DOT_ESCAPE, $new_click_id);

        if (
            $new_click_id !== null
            && strlen($new_click_id) > MAX_CLICK_ID_LENGTH
        ) {
            // The Meta Pixel and Client JS send no fbc at all for a click ID
            // longer than 500 characters, not even the existing cookie.
            $this->fbc = null;
            unset($this->cookies_to_set[FBC_NAME]);
        } else if (ParamBuilder::shouldUpdateFbc($new_fbc_payload)) {
            $this->computeETLDPlus1ForHost($host);
            $drop_ts = round(microtime(true) * 1000);
            $is_net_new = empty($this->fbc);
            $this->fbc = FB_PREFIX .
                '.' . $this->sub_domain_index .
                '.' . $drop_ts .
                '.' . $new_fbc_payload .
                '.' . ($is_net_new
                    ? $this->appendix_net_new
                    : $this->appendix_modified_new);
            $this->cookies_to_set[FBC_NAME] = new CookieSettings(
                FBC_NAME,
                $this->fbc,
                DEFAULT_1PC_AGE,
                $this->etld_plus_1
            );
        }

        // set fbp if none exists
        if (empty($this->fbp)) {
            $this->computeETLDPlus1ForHost($host);
            $new_fbp_payload = (string) mt_rand(0, 2147483647);
            $drop_ts = round(microtime(true) * 1000);
            $this->fbp = FB_PREFIX .
                '.' . $this->sub_domain_index .
                '.' . $drop_ts .
                '.' . $new_fbp_payload .
                '.' . $this->appendix_net_new;
            $this->cookies_to_set[FBP_NAME] = new CookieSettings(
                FBP_NAME,
                $this->fbp,
                DEFAULT_1PC_AGE,
                $this->etld_plus_1
            );
        }

        $this->fbi = ParamBuilder::getClientIp(
            $cookies,
            $x_forwarded_for,
            $remote_address
        );

        $this->cookies_to_set_array = array_values($this->cookies_to_set);
        return $this->cookies_to_set_array;
    }

    public function processRequestFromContext($context = null)
    {
        // Reset event_source_url
        $this->event_source_url = null;

        // 1. Normalize input into PlainDataObject
        $data = ($context instanceof PlainDataObject)
            ? $context
            : RequestContextAdaptor::extract($context);

        // 2. Delegate to the existing API
        // This prevents code duplication by reusing existing logic.
        $result = $this->processRequest(
            $data->host,
            $data->query_params,
            $data->cookies,
            $data->referer,
            $data->x_forwarded_for,
            $data->remote_address
        );

        // 3. Construct event_source_url from full request context
        $this->constructEventSourceUrl($data);

        return $result;
    }

    public function getCookiesToSet()
    {
        return $this->cookies_to_set_array;
    }

    public function getFbc()
    {
        return $this->fbc;
    }

    public function getFbp()
    {
        return $this->fbp;
    }

    public function getClientIpAddress()
    {
        return $this->fbi;
    }

    public function getReferrerUrl()
    {
        return $this->referrer_url;
    }

    public function getEventSourceUrl()
    {
        return $this->event_source_url;
    }

    private function constructEventSourceUrl($data)
    {
        if ($data === null || empty($data->host) || empty($data->scheme)) {
            $this->event_source_url = null;
            return;
        }

        $url = $data->scheme . '://';
        $url .= $data->host;

        if (!empty($data->request_uri)) {
            $url .= $data->request_uri;
        }

        $this->event_source_url = self::toValidUtf8($url);
        if (is_string($this->event_source_url) && $this->event_source_url !== '') {
            $this->event_source_url .= '.' . $this->appendix_net_new;
        }
    }

    public function getNormalizedAndHashedPII($piiValue, $dataType)
    {
        return PIIUtils::getNormalizedAndHashedPII($piiValue, $dataType);
    }

    // TODO: this needs optimizatino, maybe use a DAFSA format,
    // or some type of x-request cache
    private function computeETLDPlus1ForHost($host)
    {
        if ($this->etld_plus_1 === null || $this->host !== $host) {
            // in case a new host is passed in for the same request
            $this->host = $host;
            if ($host === null || $host === '') {
                $this->etld_plus_1 = null;
                $this->sub_domain_index = 0;
                return;
            }
            $host = strtolower(
                rtrim(ParamBuilder::extractHostFromHttpHost($host), '.')
            );

            if (
                ParamBuilder::isIPAddress($host)
                || strpos($host, '.') === false
            ) {
                $this->etld_plus_1 = ParamBuilder::maybeBracketIPv6($host);
                $this->sub_domain_index = 0;
            } else {
                $this->etld_plus_1 = $this->getEtldPlusOne($host);
                // // https://developers.facebook.com/docs/marketing-api/conversions-api/parameters/fbp-and-fbc/
                $this->sub_domain_index = substr_count($this->etld_plus_1, '.');
            }
        }
    }

    private function getEtldPlusOne($host)
    {
        if ($this->etld_plus1_resolver !== null) {
            return $this->etld_plus1_resolver->resolveETLDPlus1($host);
        } else if ($this->domain_list !== null) {
            foreach ($this->domain_list as $domain_candidate) {
                $lastOccurrence = strlen($host) - strlen($domain_candidate);
                if (
                    $lastOccurrence >= 0
                    && substr($host, $lastOccurrence) === $domain_candidate
                ) {
                    if (
                        $lastOccurrence === 0
                        || $host[$lastOccurrence - 1] === '.'
                    ) {
                        return $domain_candidate;
                    }
                }
            }
        }

        // Backup plan: one level down, unless that is a listed public suffix
        // such as co.uk, which browsers refuse as a cookie domain.
        $slice = explode(".", $host);
        if (count($slice) > 2) {
            $parent = substr($host, strpos($host, '.') + 1);
            if (!self::isListedPublicSuffix($parent)) {
                return $parent;
            }
        }
        return $host;
    }

    private static function isListedPublicSuffix($domain)
    {
        $labels = explode('.', $domain);
        return count($labels) === 2
            && isset(CCTLD_SECOND_LEVEL_PUBLIC_SUFFIXES[$labels[1]])
            && in_array(
                $labels[0],
                CCTLD_SECOND_LEVEL_PUBLIC_SUFFIXES[$labels[1]],
                true
            );
    }

    // extract real host from HTTP 'Host' header, it may contain :port section
    private static function extractHostFromHttpHost($value)
    {
        // check and strip protocol
        if (strpos($value, '://') !== false) {
            $value = substr($value, strpos($value, '://') + 3);
        }
        $pos_colon = strrpos($value, ':');
        $pos_bracket = strrpos($value, ']');

        if ($pos_colon === false) {
            return $value;
        }

        // if there's no right bracket (not IPv6 host), or colon is after
        // right bracket it's a port separator
        // examples
        //  [::1]:8080 => trim
        //  google.com:8080 => trim
        if ($pos_bracket === false || $pos_colon > $pos_bracket) {
            $value = substr($value, 0, $pos_colon);
        }

        // for IPv6, remove the brackets
        $length = strlen($value);
        if ($length >= 2 && $value[0] === '[' && $value[$length - 1] === ']') {
            $value = substr($value, 1, $length - 2);
        }

        return $value;
    }

    private static function maybeBracketIPv6($value)
    {
        if (strpos($value, ':') !== false) {
            return '[' . $value . ']';
        } else {
            return $value;
        }
    }

    private static function isIPAddress($value)
    {
        return filter_var($value, FILTER_VALIDATE_IP) !== false;
    }

    // $ip is a valid IPv4 address
    private static function isIPv4($value)
    {
        return filter_var(
            $value,
            FILTER_VALIDATE_IP,
            FILTER_FLAG_IPV4
        ) !== false;
    }


    // $ip is a valid IPv6 address
    private static function isIPv6($value)
    {
        return filter_var(
            $value,
            FILTER_VALIDATE_IP,
            FILTER_FLAG_IPV6
        ) !== false;
    }

    // Function to check if an IP address is public
    // Filtering both private and loopback IPs
    private static function isPublicIP($value)
    {
        return filter_var(
            $value,
            FILTER_VALIDATE_IP,
            FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE
        ) !== false;
    }



    private static function getClientIpFromCookie(
        $cookies
    ) {
        $client_ip_from_cookie = null;

        if (!empty($cookies[FBI_NAME])) {
            $cookie_value = $cookies[FBI_NAME];
            $client_ip_from_cookie =
                ParamBuilder::removeLanguageToken($cookie_value);
        }

        return $client_ip_from_cookie;
    }

    private static function getClientIpLanguageTokenFromCookie(
        $cookies
    ) {
        $client_ip_language_token_from_cookie = null;

        if (!empty($cookies[FBI_NAME])) {
            $cookie_value = $cookies[FBI_NAME];
            $client_ip_language_token_from_cookie =
                ParamBuilder::getLanguageToken($cookie_value);
        }

        return $client_ip_language_token_from_cookie;
    }

    private static function removeLanguageToken($input)
    {
        $lastDot = strrpos($input, '.');
        if ($lastDot !== false) {
            $suffix = substr($input, $lastDot + 1);
            if (
                self::validateAppendix($suffix)
            ) {
                $value = substr($input, 0, $lastDot);
                $previousDot = strrpos($value, '.');
                while (
                    $previousDot !== false &&
                    substr($value, $previousDot + 1) === $suffix
                ) {
                    $value = substr($value, 0, $previousDot);
                    $previousDot = strrpos($value, '.');
                }
                return $value;
            }
        }
        return $input;
    }

    private static function getLanguageToken($input)
    {
        // Find the position of the last dot
        $lastDot = strrpos($input, '.');
        if ($lastDot !== false) {
            $suffix = substr($input, $lastDot + 1);
            if (
                self::validateAppendix($suffix)
            ) {
                return $suffix;
            }
        }
        return null;
    }

    private static function getClientIpFromRequest(
        $x_forwarded_for,
        $remote_address
    ) {
        if (!empty($x_forwarded_for)) {

            // X-Forwarded-For can contain multiple IPs, take the first one
            $ips = explode(',', $x_forwarded_for);
            $ip = self::unmapIPv4(trim($ips[0]));
            if (ParamBuilder::isPublicIP($ip)) {
                return $ip;
            }
        }
        return self::unmapIPv4($remote_address ?? null);
    }

    // A dual-stack socket reports an IPv4 client as "::ffff:a.b.c.d" (php -S
    // on [::], nginx with ipv6only=off). filter_var() counts ::ffff:0:0/96 as
    // reserved, so read it as the IPv4 address it carries.
    private static function unmapIPv4($ip)
    {
        if (
            is_string($ip)
            && preg_match('/^::ffff:([0-9.]+)$/iD', $ip, $matches)
            && ParamBuilder::isIPv4($matches[1])
        ) {
            return $matches[1];
        }
        return $ip;
    }

    private static function getClientIp(
        $cookies,
        $x_forwarded_for,
        $remote_address
    ) {
        $best_client_ip = null;

        $client_ip_from_cookie = ParamBuilder::getClientIpFromCookie($cookies);
        $client_ip_language_token_from_cookie =
            ParamBuilder::getClientIpLanguageTokenFromCookie($cookies);

        $client_ip_from_request =
            ParamBuilder::getClientIpFromRequest(
                $x_forwarded_for,
                $remote_address
            );

        $client_ip_from_cookie_is_IPv6 = ParamBuilder::isIPv6(
            $client_ip_from_cookie
        );
        $client_ip_from_cookie_is_IPv4 = ParamBuilder::isIPv4(
            $client_ip_from_cookie
        );
        $client_ip_from_request_is_IPv6 = ParamBuilder::isIPv6(
            $client_ip_from_request
        );
        $client_ip_from_request_is_IPv4 = ParamBuilder::isIPv4(
            $client_ip_from_request
        );

        $client_ip_from_cookie_is_public_ip = ParamBuilder::isPublicIP(
            $client_ip_from_cookie
        );

        $client_ip_from_request_is_public_ip = ParamBuilder::isPublicIP(
            $client_ip_from_request
        );

        $client_ip_appendix = $client_ip_from_request_is_public_ip
            ? AppendixProvider::getAppendix(APPENDIX_MODIFIED_NEW)
            : AppendixProvider::getAppendix(APPENDIX_NET_NEW);

        // Prioritize: IPv6 over IPv4, public over private,
        // and cookie-sourced IPs over request-sourced IPs.
        if (
            $client_ip_from_cookie_is_IPv6 &&
            $client_ip_from_cookie_is_public_ip
        ) {
            $best_client_ip = $client_ip_from_cookie . '.' .
                (
                    $client_ip_language_token_from_cookie
                    ? $client_ip_language_token_from_cookie
                    : $client_ip_appendix
                );
        } else if (
            $client_ip_from_request_is_IPv6 &&
            $client_ip_from_request_is_public_ip
        ) {
            $best_client_ip = $client_ip_from_request . '.' .
                AppendixProvider::getAppendix(APPENDIX_NO_CHANGE);
        } else if (
            $client_ip_from_cookie_is_IPv4 &&
            $client_ip_from_cookie_is_public_ip
        ) {
            $best_client_ip = $client_ip_from_cookie . '.' .
                (
                    $client_ip_language_token_from_cookie
                    ? $client_ip_language_token_from_cookie
                    : $client_ip_appendix
                );
        } else if (
            $client_ip_from_request_is_IPv4 &&
            $client_ip_from_request_is_public_ip
        ) {
            $best_client_ip = $client_ip_from_request . '.' .
                AppendixProvider::getAppendix(APPENDIX_NO_CHANGE);
        }

        return $best_client_ip;
    }
}
