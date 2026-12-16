<?php
/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

namespace FacebookAds;

class PII_DATA_TYPE
{
    const EMAIL = 'email';
    const PHONE = 'phone';
    const DATE_OF_BIRTH = 'date_of_birth';
    const GENDER = 'gender';
    const FIRST_NAME = 'first_name';
    const LAST_NAME = 'last_name';
    const CITY = 'city';
    const STATE = 'state';
    const ZIP_CODE = 'zip_code';
    const COUNTRY = 'country';
    const EXTERNAL_ID = 'external_id';

    public static function values()
    {
        return [
            self::EMAIL,
            self::PHONE,
            self::DATE_OF_BIRTH,
            self::GENDER,
            self::FIRST_NAME,
            self::LAST_NAME,
            self::CITY,
            self::STATE,
            self::ZIP_CODE,
            self::COUNTRY,
            self::EXTERNAL_ID,
        ];
    }
}

define('DEFAULT_1PC_AGE', 90 *  24 * 3600);
define('LANGUAGE_TOKEN', 'AQ');
define('DEFAULT_FORMAT', 0x01);
define('LANGUAGE_TOKEN_INDEX', 0x01); // PHP language token index
define('APPENDIX_LENGTH_V1', 2);
define('APPENDIX_LENGTH_V2', 8);
define('MIN_PAYLOAD_SPLIT_LENGTH', 4);
define('PAYLOAD_SPLIT_LENGTH_WITH_LANGUAGE_TOKEN', 5);
define('SUPPORTED_LANGUAGES_TOKEN', array('AQ', 'Ag', 'Aw', 'BA', 'BQ', 'Bg'));
define('FBC_NAME', '_fbc');
define('FBP_NAME', '_fbp');
define('FBI_NAME', '_fbi');
define('FBCLID', 'fbclid');
define('MAX_CLICK_ID_LENGTH', 500);
define('DOT_ESCAPE', '__DOT__');
define('CLICK_ID_STRING', 'click_id');
define('FB_PREFIX', 'fb');
define('APPENDIX_GENERAL_NEW', 0x01);
define('APPENDIX_NET_NEW', 0x02);
define('APPENDIX_MODIFIED_NEW', 0x03);
define('APPENDIX_NO_CHANGE', 0x00);
// Second-level public suffixes under country-code TLDs: every two-label entry
// of these ccTLDs in the ICANN section of the Public Suffix List
// (https://publicsuffix.org/list/). Used only when no domain list or resolver
// is configured: a host whose parent is listed here (example.co.uk) resolves to
// the host, and any other host to its parent, which can itself be an unlisted
// public suffix (myblog.github.io resolves to github.io).
define('CCTLD_SECOND_LEVEL_PUBLIC_SUFFIXES', array(
    'ae' => array('ac', 'co', 'gov', 'mil', 'net', 'org', 'sch'),
    'ar' => array('bet', 'com', 'coop', 'edu', 'gob', 'gov', 'int', 'mil',
        'musica', 'mutual', 'net', 'org', 'senasa', 'tur'),
    'au' => array('act', 'asn', 'com', 'conf', 'edu', 'gov', 'id', 'info',
        'net', 'nsw', 'nt', 'org', 'oz', 'qld', 'sa', 'tas', 'vic', 'wa'),
    'br' => array('9guacu', 'abc', 'adm', 'adv', 'agr', 'aju', 'am', 'anani',
        'aparecida', 'app', 'arq', 'art', 'ato', 'b', 'barueri', 'belem', 'bhz',
        'bib', 'bio', 'blog', 'bmd', 'boavista', 'bsb', 'campinagrande',
        'campinas', 'caxias', 'cim', 'cng', 'cnt', 'com', 'contagem', 'coop',
        'coz', 'cri', 'cuiaba', 'curitiba', 'def', 'des', 'det', 'dev', 'ecn',
        'eco', 'edu', 'emp', 'enf', 'eng', 'esp', 'etc', 'eti', 'far', 'feira',
        'flog', 'floripa', 'fm', 'fnd', 'fortal', 'fot', 'foz', 'fst', 'g12',
        'geo', 'ggf', 'goiania', 'gov', 'gru', 'imb', 'ind', 'inf', 'jab',
        'jampa', 'jdf', 'joinville', 'jor', 'jus', 'leg', 'lel', 'log',
        'londrina', 'macapa', 'maceio', 'manaus', 'maringa', 'mat', 'med',
        'mil', 'morena', 'mp', 'mus', 'natal', 'net', 'niteroi', 'not', 'ntr',
        'odo', 'ong', 'org', 'osasco', 'palmas', 'poa', 'ppg', 'pro', 'psc',
        'psi', 'pvh', 'qsl', 'radio', 'rec', 'recife', 'rep', 'ribeirao', 'rio',
        'riobranco', 'riopreto', 'salvador', 'sampa', 'santamaria',
        'santoandre', 'saobernardo', 'saogonca', 'seg', 'sjc', 'slg', 'slz',
        'sorocaba', 'srv', 'taxi', 'tc', 'tec', 'teo', 'the', 'tmp', 'trd',
        'tur', 'tv', 'udi', 'vet', 'vix', 'vlog', 'wiki', 'zlg'),
    'cn' => array('ac', 'ah', 'bj', 'com', 'cq', 'edu', 'fj', 'gd', 'gov', 'gs',
        'gx', 'gz', 'ha', 'hb', 'he', 'hi', 'hk', 'hl', 'hn', 'jl', 'js', 'jx',
        'ln', 'mil', 'mo', 'net', 'nm', 'nx', 'org', 'qh', 'sc', 'sd', 'sh',
        'sn', 'sx', 'tj', 'tw', 'xj', 'xz', 'yn', 'zj'),
    'co' => array('arts', 'com', 'edu', 'firm', 'gov', 'info', 'int', 'mil',
        'net', 'nom', 'org', 'rec', 'web'),
    'cy' => array('ac', 'biz', 'com', 'ekloges', 'gov', 'ltd', 'mil', 'net',
        'org', 'press', 'pro', 'tm'),
    'ec' => array('com', 'edu', 'fin', 'gob', 'gov', 'info', 'k12', 'med',
        'mil', 'net', 'org', 'pro'),
    'eg' => array('com', 'edu', 'eun', 'gov', 'mil', 'name', 'net', 'org',
        'sci'),
    'gh' => array('com', 'edu', 'gov', 'mil', 'org'),
    'hk' => array('com', 'edu', 'gov', 'idv', 'net', 'org'),
    'id' => array('ac', 'biz', 'co', 'desa', 'go', 'mil', 'my', 'net', 'or',
        'ponpes', 'sch', 'web'),
    'il' => array('ac', 'co', 'gov', 'idf', 'k12', 'muni', 'net', 'org'),
    'in' => array('5g', '6g', 'ac', 'ai', 'am', 'bihar', 'biz', 'business',
        'ca', 'cn', 'co', 'com', 'coop', 'cs', 'delhi', 'dr', 'edu', 'er',
        'firm', 'gen', 'gov', 'gujarat', 'ind', 'info', 'int', 'internet', 'io',
        'me', 'mil', 'net', 'nic', 'org', 'pg', 'post', 'pro', 'res', 'travel',
        'tv', 'uk', 'up', 'us'),
    'jp' => array('ac', 'ad', 'aichi', 'akita', 'aomori', 'chiba', 'co', 'ed',
        'ehime', 'fukui', 'fukuoka', 'fukushima', 'gifu', 'go', 'gr', 'gunma',
        'hiroshima', 'hokkaido', 'hyogo', 'ibaraki', 'ishikawa', 'iwate',
        'kagawa', 'kagoshima', 'kanagawa', 'kochi', 'kumamoto', 'kyoto', 'lg',
        'mie', 'miyagi', 'miyazaki', 'nagano', 'nagasaki', 'nara', 'ne',
        'niigata', 'oita', 'okayama', 'okinawa', 'or', 'osaka', 'saga',
        'saitama', 'shiga', 'shimane', 'shizuoka', 'tochigi', 'tokushima',
        'tokyo', 'tottori', 'toyama', 'wakayama', 'yamagata', 'yamaguchi',
        'yamanashi'),
    'ke' => array('ac', 'co', 'go', 'info', 'me', 'mobi', 'ne', 'or', 'sc'),
    'kr' => array('ac', 'busan', 'chungbuk', 'chungnam', 'co', 'daegu',
        'daejeon', 'es', 'gangwon', 'go', 'gwangju', 'gyeongbuk', 'gyeonggi',
        'gyeongnam', 'hs', 'incheon', 'jeju', 'jeonbuk', 'jeonnam', 'kg', 'mil',
        'ms', 'ne', 'or', 'pe', 're', 'sc', 'seoul', 'ulsan'),
    'lk' => array('ac', 'assn', 'com', 'edu', 'gov', 'grp', 'hotel', 'int',
        'ltd', 'net', 'ngo', 'org', 'sch', 'soc', 'web'),
    'mx' => array('com', 'edu', 'gob', 'net', 'org'),
    'my' => array('biz', 'com', 'edu', 'gov', 'mil', 'name', 'net', 'org'),
    'ng' => array('com', 'edu', 'gov', 'i', 'mil', 'mobi', 'name', 'net', 'org',
        'sch'),
    'nz' => array('ac', 'co', 'cri', 'geek', 'gen', 'govt', 'health', 'iwi',
        'kiwi', 'maori', 'mil', 'net', 'org', 'parliament', 'school'),
    'pe' => array('com', 'edu', 'gob', 'mil', 'net', 'nom', 'org'),
    'ph' => array('com', 'edu', 'gov', 'i', 'mil', 'net', 'ngo', 'org'),
    'pk' => array('biz', 'com', 'edu', 'fam', 'gob', 'gok', 'gon', 'gop', 'gos',
        'gov', 'info', 'net', 'org', 'web'),
    'qa' => array('com', 'edu', 'gov', 'mil', 'name', 'net', 'org', 'sch'),
    'sa' => array('com', 'edu', 'gov', 'med', 'net', 'org', 'pub', 'sch'),
    'sg' => array('com', 'edu', 'gov', 'net', 'org', 'per'),
    'th' => array('ac', 'co', 'go', 'in', 'mi', 'net', 'or'),
    'tr' => array('av', 'bbs', 'bel', 'biz', 'com', 'dr', 'edu', 'gen', 'gov',
        'info', 'k12', 'kep', 'mil', 'name', 'nc', 'net', 'org', 'pol', 'tel',
        'tsk', 'tv', 'web'),
    'tw' => array('club', 'com', 'ebiz', 'edu', 'game', 'gov', 'idv', 'mil',
        'net', 'org'),
    'ua' => array('cherkassy', 'cherkasy', 'chernigov', 'chernihiv',
        'chernivtsi', 'chernovtsy', 'ck', 'cn', 'com', 'cr', 'crimea', 'cv',
        'dn', 'dnepropetrovsk', 'dnipropetrovsk', 'donetsk', 'dp', 'edu', 'gov',
        'if', 'in', 'ivano-frankivsk', 'kh', 'kharkiv', 'kharkov', 'kherson',
        'khmelnitskiy', 'khmelnytskyi', 'kiev', 'kirovograd', 'km', 'kr',
        'kropyvnytskyi', 'krym', 'ks', 'kv', 'kyiv', 'lg', 'lt', 'lugansk',
        'luhansk', 'lutsk', 'lv', 'lviv', 'mk', 'mykolaiv', 'net', 'nikolaev',
        'od', 'odesa', 'odessa', 'org', 'pl', 'poltava', 'rivne', 'rovno', 'rv',
        'sb', 'sebastopol', 'sevastopol', 'sm', 'sumy', 'te', 'ternopil', 'uz',
        'uzhgorod', 'uzhhorod', 'vinnica', 'vinnytsia', 'vn', 'volyn', 'yalta',
        'zakarpattia', 'zaporizhzhe', 'zaporizhzhia', 'zhitomir', 'zhytomyr',
        'zp', 'zt'),
    'uk' => array('ac', 'co', 'gov', 'ltd', 'me', 'net', 'nhs', 'org', 'plc',
        'police'),
    'uy' => array('com', 'edu', 'gub', 'mil', 'net', 'org'),
    've' => array('arts', 'bib', 'co', 'com', 'e12', 'edu', 'firm', 'gob',
        'gov', 'info', 'int', 'mil', 'net', 'nom', 'org', 'rar', 'rec', 'store',
        'tec', 'web'),
    'za' => array('ac', 'agric', 'alt', 'co', 'edu', 'gov', 'grondar', 'law',
        'mil', 'net', 'ngo', 'nic', 'nis', 'nom', 'org', 'school', 'tm', 'web'),
));
