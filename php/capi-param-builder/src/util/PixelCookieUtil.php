<?php
/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

namespace FacebookAds;

require_once __DIR__ . '/../model/Constants.php';

final class PixelCookieUtil
{
    /**
     * Whether a `_fbc` / `_fbp` value has the structure ParamBuilder accepts:
     * fb.<subdomain index>.<creation time>.<payload>[.<appendix>], as in
     * Client JS and Meta's cookie parser.
     */
    public static function isWellFormed($value)
    {
        // `$_COOKIE` can hold arrays (`_fbc[0]=…`) and, being urldecoded by
        // PHP, invalid UTF-8 that json_encode() rejects.
        if (!is_string($value) || preg_match('//u', $value) !== 1) {
            return false;
        }
        $slices = explode('.', $value);
        $slice_length = count($slices);
        if (
            $slice_length < MIN_PAYLOAD_SPLIT_LENGTH
            || $slice_length > PAYLOAD_SPLIT_LENGTH_WITH_LANGUAGE_TOKEN
        ) {
            return false;
        }
        if (
            $slices[0] !== FB_PREFIX
            || !preg_match('/^[0-9]+$/D', $slices[1])
            || !preg_match('/^[0-9]+$/D', $slices[2])
            || $slices[MIN_PAYLOAD_SPLIT_LENGTH - 1] === ''
        ) {
            return false;
        }
        return $slice_length === MIN_PAYLOAD_SPLIT_LENGTH
            || self::isAcceptedAppendix(
                $slices[PAYLOAD_SPLIT_LENGTH_WITH_LANGUAGE_TOKEN - 1]
            );
    }

    // Same rule as Client JS and Meta's `_fbc` parser. `_fbi` keeps the
    // stricter ParamBuilder::validateAppendix(), which decides what is
    // stripped from the IP.
    private static function isAcceptedAppendix($appendix_value)
    {
        return in_array($appendix_value, SUPPORTED_LANGUAGES_TOKEN, true)
            || strlen($appendix_value) == APPENDIX_LENGTH_V2;
    }
}
