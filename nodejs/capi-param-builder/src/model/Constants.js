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
    // Second-level public suffixes under country-code TLDs, the same table as
    // the PHP SDK's CCTLD_SECOND_LEVEL_PUBLIC_SUFFIXES (every two-label entry
    // of these ccTLDs in the ICANN section of the Public Suffix List). Used
    // only when no domain list or resolver is configured.
    static CCTLD_SECOND_LEVEL_PUBLIC_SUFFIXES = Object.freeze({
        'ae': ['ac', 'co', 'gov', 'mil', 'net', 'org', 'sch'],
        'ar': ['bet', 'com', 'coop', 'edu', 'gob', 'gov', 'int', 'mil',
            'musica', 'mutual', 'net', 'org', 'senasa', 'tur'],
        'au': ['act', 'asn', 'com', 'conf', 'edu', 'gov', 'id', 'info', 'net',
            'nsw', 'nt', 'org', 'oz', 'qld', 'sa', 'tas', 'vic', 'wa'],
        'br': ['9guacu', 'abc', 'adm', 'adv', 'agr', 'aju', 'am', 'anani',
            'aparecida', 'app', 'arq', 'art', 'ato', 'b', 'barueri', 'belem',
            'bhz', 'bib', 'bio', 'blog', 'bmd', 'boavista', 'bsb',
            'campinagrande', 'campinas', 'caxias', 'cim', 'cng', 'cnt', 'com',
            'contagem', 'coop', 'coz', 'cri', 'cuiaba', 'curitiba', 'def',
            'des', 'det', 'dev', 'ecn', 'eco', 'edu', 'emp', 'enf', 'eng',
            'esp', 'etc', 'eti', 'far', 'feira', 'flog', 'floripa', 'fm', 'fnd',
            'fortal', 'fot', 'foz', 'fst', 'g12', 'geo', 'ggf', 'goiania',
            'gov', 'gru', 'imb', 'ind', 'inf', 'jab', 'jampa', 'jdf',
            'joinville', 'jor', 'jus', 'leg', 'lel', 'log', 'londrina',
            'macapa', 'maceio', 'manaus', 'maringa', 'mat', 'med', 'mil',
            'morena', 'mp', 'mus', 'natal', 'net', 'niteroi', 'not', 'ntr',
            'odo', 'ong', 'org', 'osasco', 'palmas', 'poa', 'ppg', 'pro', 'psc',
            'psi', 'pvh', 'qsl', 'radio', 'rec', 'recife', 'rep', 'ribeirao',
            'rio', 'riobranco', 'riopreto', 'salvador', 'sampa', 'santamaria',
            'santoandre', 'saobernardo', 'saogonca', 'seg', 'sjc', 'slg', 'slz',
            'sorocaba', 'srv', 'taxi', 'tc', 'tec', 'teo', 'the', 'tmp', 'trd',
            'tur', 'tv', 'udi', 'vet', 'vix', 'vlog', 'wiki', 'zlg'],
        'cn': ['ac', 'ah', 'bj', 'com', 'cq', 'edu', 'fj', 'gd', 'gov', 'gs',
            'gx', 'gz', 'ha', 'hb', 'he', 'hi', 'hk', 'hl', 'hn', 'jl', 'js',
            'jx', 'ln', 'mil', 'mo', 'net', 'nm', 'nx', 'org', 'qh', 'sc', 'sd',
            'sh', 'sn', 'sx', 'tj', 'tw', 'xj', 'xz', 'yn', 'zj'],
        'co': ['arts', 'com', 'edu', 'firm', 'gov', 'info', 'int', 'mil', 'net',
            'nom', 'org', 'rec', 'web'],
        'cy': ['ac', 'biz', 'com', 'ekloges', 'gov', 'ltd', 'mil', 'net', 'org',
            'press', 'pro', 'tm'],
        'ec': ['com', 'edu', 'fin', 'gob', 'gov', 'info', 'k12', 'med', 'mil',
            'net', 'org', 'pro'],
        'eg': ['com', 'edu', 'eun', 'gov', 'mil', 'name', 'net', 'org', 'sci'],
        'gh': ['com', 'edu', 'gov', 'mil', 'org'],
        'hk': ['com', 'edu', 'gov', 'idv', 'net', 'org'],
        'id': ['ac', 'biz', 'co', 'desa', 'go', 'mil', 'my', 'net', 'or',
            'ponpes', 'sch', 'web'],
        'il': ['ac', 'co', 'gov', 'idf', 'k12', 'muni', 'net', 'org'],
        'in': ['5g', '6g', 'ac', 'ai', 'am', 'bihar', 'biz', 'business', 'ca',
            'cn', 'co', 'com', 'coop', 'cs', 'delhi', 'dr', 'edu', 'er', 'firm',
            'gen', 'gov', 'gujarat', 'ind', 'info', 'int', 'internet', 'io',
            'me', 'mil', 'net', 'nic', 'org', 'pg', 'post', 'pro', 'res',
            'travel', 'tv', 'uk', 'up', 'us'],
        'jp': ['ac', 'ad', 'aichi', 'akita', 'aomori', 'chiba', 'co', 'ed',
            'ehime', 'fukui', 'fukuoka', 'fukushima', 'gifu', 'go', 'gr',
            'gunma', 'hiroshima', 'hokkaido', 'hyogo', 'ibaraki', 'ishikawa',
            'iwate', 'kagawa', 'kagoshima', 'kanagawa', 'kochi', 'kumamoto',
            'kyoto', 'lg', 'mie', 'miyagi', 'miyazaki', 'nagano', 'nagasaki',
            'nara', 'ne', 'niigata', 'oita', 'okayama', 'okinawa', 'or',
            'osaka', 'saga', 'saitama', 'shiga', 'shimane', 'shizuoka',
            'tochigi', 'tokushima', 'tokyo', 'tottori', 'toyama', 'wakayama',
            'yamagata', 'yamaguchi', 'yamanashi'],
        'ke': ['ac', 'co', 'go', 'info', 'me', 'mobi', 'ne', 'or', 'sc'],
        'kr': ['ac', 'busan', 'chungbuk', 'chungnam', 'co', 'daegu', 'daejeon',
            'es', 'gangwon', 'go', 'gwangju', 'gyeongbuk', 'gyeonggi',
            'gyeongnam', 'hs', 'incheon', 'jeju', 'jeonbuk', 'jeonnam', 'kg',
            'mil', 'ms', 'ne', 'or', 'pe', 're', 'sc', 'seoul', 'ulsan'],
        'lk': ['ac', 'assn', 'com', 'edu', 'gov', 'grp', 'hotel', 'int', 'ltd',
            'net', 'ngo', 'org', 'sch', 'soc', 'web'],
        'mx': ['com', 'edu', 'gob', 'net', 'org'],
        'my': ['biz', 'com', 'edu', 'gov', 'mil', 'name', 'net', 'org'],
        'ng': ['com', 'edu', 'gov', 'i', 'mil', 'mobi', 'name', 'net', 'org',
            'sch'],
        'nz': ['ac', 'co', 'cri', 'geek', 'gen', 'govt', 'health', 'iwi',
            'kiwi', 'maori', 'mil', 'net', 'org', 'parliament', 'school'],
        'pe': ['com', 'edu', 'gob', 'mil', 'net', 'nom', 'org'],
        'ph': ['com', 'edu', 'gov', 'i', 'mil', 'net', 'ngo', 'org'],
        'pk': ['biz', 'com', 'edu', 'fam', 'gob', 'gok', 'gon', 'gop', 'gos',
            'gov', 'info', 'net', 'org', 'web'],
        'qa': ['com', 'edu', 'gov', 'mil', 'name', 'net', 'org', 'sch'],
        'sa': ['com', 'edu', 'gov', 'med', 'net', 'org', 'pub', 'sch'],
        'sg': ['com', 'edu', 'gov', 'net', 'org', 'per'],
        'th': ['ac', 'co', 'go', 'in', 'mi', 'net', 'or'],
        'tr': ['av', 'bbs', 'bel', 'biz', 'com', 'dr', 'edu', 'gen', 'gov',
            'info', 'k12', 'kep', 'mil', 'name', 'nc', 'net', 'org', 'pol',
            'tel', 'tsk', 'tv', 'web'],
        'tw': ['club', 'com', 'ebiz', 'edu', 'game', 'gov', 'idv', 'mil', 'net',
            'org'],
        'ua': ['cherkassy', 'cherkasy', 'chernigov', 'chernihiv', 'chernivtsi',
            'chernovtsy', 'ck', 'cn', 'com', 'cr', 'crimea', 'cv', 'dn',
            'dnepropetrovsk', 'dnipropetrovsk', 'donetsk', 'dp', 'edu', 'gov',
            'if', 'in', 'ivano-frankivsk', 'kh', 'kharkiv', 'kharkov',
            'kherson', 'khmelnitskiy', 'khmelnytskyi', 'kiev', 'kirovograd',
            'km', 'kr', 'kropyvnytskyi', 'krym', 'ks', 'kv', 'kyiv', 'lg', 'lt',
            'lugansk', 'luhansk', 'lutsk', 'lv', 'lviv', 'mk', 'mykolaiv',
            'net', 'nikolaev', 'od', 'odesa', 'odessa', 'org', 'pl', 'poltava',
            'rivne', 'rovno', 'rv', 'sb', 'sebastopol', 'sevastopol', 'sm',
            'sumy', 'te', 'ternopil', 'uz', 'uzhgorod', 'uzhhorod', 'vinnica',
            'vinnytsia', 'vn', 'volyn', 'yalta', 'zakarpattia', 'zaporizhzhe',
            'zaporizhzhia', 'zhitomir', 'zhytomyr', 'zp', 'zt'],
        'uk': ['ac', 'co', 'gov', 'ltd', 'me', 'net', 'nhs', 'org', 'plc',
            'police'],
        'uy': ['com', 'edu', 'gub', 'mil', 'net', 'org'],
        've': ['arts', 'bib', 'co', 'com', 'e12', 'edu', 'firm', 'gob', 'gov',
            'info', 'int', 'mil', 'net', 'nom', 'org', 'rar', 'rec', 'store',
            'tec', 'web'],
        'za': ['ac', 'agric', 'alt', 'co', 'edu', 'gov', 'grondar', 'law',
            'mil', 'net', 'ngo', 'nic', 'nis', 'nom', 'org', 'school', 'tm',
            'web'],
    });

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
