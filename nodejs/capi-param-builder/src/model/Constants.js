/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */
class Constants {
    static DEFAULT_1PC_AGE = 90 * 24 * 3600; // 90 days
    static LANGUAGE_TOKEN = 'BA'; // NodeJS language token
    static LANGUAGE_TOKEN_INDEX = 0x04; // nodejs
    static SUPPORTED_PARAM_BUILDER_LANGUAGES_TOKEN = ['AQ', 'Ag', 'Aw', 'BA', 'BQ', 'Bg'];
    static MIN_PAYLOAD_SPLIT_LENGTH = 4;
    static MAX_PAYLOAD_WITH_LANGUAGE_TOKEN_SPLIT_LENGTH = 5;
    static IPV4_REGEX = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
    static IPV6_SEG_REGEX = /^[0-9a-fA-F]{1,4}$/;
    static FBCLID_STRING = 'fbclid';
    static MAX_CLICK_ID_LENGTH = 500;
    static DOT_ESCAPE = '__DOT__';
    static CLICK_ID_STRING = 'clickid';
    static FBC_NAME_STRING = '_fbc';
    static FBP_NAME_STRING = '_fbp';
    static FBI_NAME_STRING = '_fbi';
    static DEFAULT_FORMAT = 0x01;
    static APPENDIX_LENGTH_V1 = 2;
    static APPENDIX_LENGTH_V2 = 8;
    static APPENDIX_GENERAL_NEW = 0x01;
    static APPENDIX_NET_NEW = 0x02;
    static APPENDIX_MODIFIED_NEW = 0x03;
    static APPENDIX_NO_CHANGE = 0x00;

    static PII_DATA_TYPE = Object.freeze({
        PHONE: 'phone',
        EMAIL: 'email',
        FIRST_NAME: 'first_name',
        LAST_NAME: 'last_name',
        DATE_OF_BIRTH: 'date_of_birth',
        GENDER: 'gender',
        CITY: 'city',
        STATE: 'state',
        ZIP_CODE: 'zip_code',
        COUNTRY: 'country',
        EXTERNAL_ID: 'external_id',
    });
}

module.exports = Constants;
