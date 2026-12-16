/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */
package com.facebook.capi.sdk.model;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Constants for the CAPI Param Builder SDK */
public class Constants {
  // Configs
  /** Default cookie exists TTL: 90 days */
  public static final int DEFAULT_1PC_AGE = 90 * 24 * 3600;

  /** Param builder library language token of Java */
  public static final String LANGUAGE_TOKEN = "Aw";

  /** Validation check on the minimal payload split lenth */
  public static final int MIN_PAYLOAD_SPLIT_LENGTH = 4;

  /** Validation check on the max payload split lenth */
  public static final int MAX_PAYLOAD_WITH_LANGUAGE_TOKEN_LENGTH = 5;

  /** Supported language token for capi param builder SDK */
  public static final String[] SUPPORTED_LANGUAGES_TOKEN = {"AQ", "Ag", "Aw", "BA", "BQ", "Bg"};

  // regex
  /** Regular expression on ipv4 */
  public static final String IPV4_REGEX = "^((25[0-5]|(2[0-4]|1\\d|[1-9]|)\\d)\\.?\\b){4}$";

  /** Regular expression on ipv6 */
  public static final String IPV6_SEG_REGEX = "^([0-9a-fA-F]{0,4}:)+";

  // String names
  /** Cookie name `_fbc` */
  public static final String FBC_COOKIE_NAME = "_fbc";

  /** Cookie name `_fbp` */
  public static final String FBP_COOKIE_NAME = "_fbp";

  /** Query params name representing clickID */
  public static final String FBCLID_STRING = "fbclid";

  /** The Meta Pixel and Client JS send no fbc for a click ID longer than this. */
  public static final int MAX_CLICK_ID_LENGTH = 500;

  public static final String DOT_ESCAPE = "__DOT__";

  /** ClickID string */
  public static final String CLICK_ID_STRING = "clickID";

  // Appendix type constants
  public static final int APPENDIX_NO_CHANGE = 0x00;
  public static final int APPENDIX_GENERAL_NEW = 0x01;
  public static final int APPENDIX_NET_NEW = 0x02;
  public static final int APPENDIX_MODIFIED_NEW = 0x03;

  /**
   * Second-level public suffixes under country-code TLDs, the same table as the PHP SDK's
   * CCTLD_SECOND_LEVEL_PUBLIC_SUFFIXES (every two-label entry of these ccTLDs in the ICANN section
   * of the Public Suffix List). Used only when no domain list or resolver is configured.
   */
  public static final Map<String, List<String>> CCTLD_SECOND_LEVEL_PUBLIC_SUFFIXES =
      buildCctldSecondLevelPublicSuffixes();

  private static Map<String, List<String>> buildCctldSecondLevelPublicSuffixes() {
    Map<String, List<String>> m = new HashMap<>();
    m.put("ae", Arrays.asList("ac", "co", "gov", "mil", "net", "org", "sch"));
    m.put(
        "ar",
        Arrays.asList(
            "bet", "com", "coop", "edu", "gob", "gov", "int", "mil", "musica", "mutual", "net",
            "org", "senasa", "tur"));
    m.put(
        "au",
        Arrays.asList(
            "act", "asn", "com", "conf", "edu", "gov", "id", "info", "net", "nsw", "nt", "org",
            "oz", "qld", "sa", "tas", "vic", "wa"));
    m.put(
        "br",
        Arrays.asList(
            "9guacu",
            "abc",
            "adm",
            "adv",
            "agr",
            "aju",
            "am",
            "anani",
            "aparecida",
            "app",
            "arq",
            "art",
            "ato",
            "b",
            "barueri",
            "belem",
            "bhz",
            "bib",
            "bio",
            "blog",
            "bmd",
            "boavista",
            "bsb",
            "campinagrande",
            "campinas",
            "caxias",
            "cim",
            "cng",
            "cnt",
            "com",
            "contagem",
            "coop",
            "coz",
            "cri",
            "cuiaba",
            "curitiba",
            "def",
            "des",
            "det",
            "dev",
            "ecn",
            "eco",
            "edu",
            "emp",
            "enf",
            "eng",
            "esp",
            "etc",
            "eti",
            "far",
            "feira",
            "flog",
            "floripa",
            "fm",
            "fnd",
            "fortal",
            "fot",
            "foz",
            "fst",
            "g12",
            "geo",
            "ggf",
            "goiania",
            "gov",
            "gru",
            "imb",
            "ind",
            "inf",
            "jab",
            "jampa",
            "jdf",
            "joinville",
            "jor",
            "jus",
            "leg",
            "lel",
            "log",
            "londrina",
            "macapa",
            "maceio",
            "manaus",
            "maringa",
            "mat",
            "med",
            "mil",
            "morena",
            "mp",
            "mus",
            "natal",
            "net",
            "niteroi",
            "not",
            "ntr",
            "odo",
            "ong",
            "org",
            "osasco",
            "palmas",
            "poa",
            "ppg",
            "pro",
            "psc",
            "psi",
            "pvh",
            "qsl",
            "radio",
            "rec",
            "recife",
            "rep",
            "ribeirao",
            "rio",
            "riobranco",
            "riopreto",
            "salvador",
            "sampa",
            "santamaria",
            "santoandre",
            "saobernardo",
            "saogonca",
            "seg",
            "sjc",
            "slg",
            "slz",
            "sorocaba",
            "srv",
            "taxi",
            "tc",
            "tec",
            "teo",
            "the",
            "tmp",
            "trd",
            "tur",
            "tv",
            "udi",
            "vet",
            "vix",
            "vlog",
            "wiki",
            "zlg"));
    m.put(
        "cn",
        Arrays.asList(
            "ac", "ah", "bj", "com", "cq", "edu", "fj", "gd", "gov", "gs", "gx", "gz", "ha", "hb",
            "he", "hi", "hk", "hl", "hn", "jl", "js", "jx", "ln", "mil", "mo", "net", "nm", "nx",
            "org", "qh", "sc", "sd", "sh", "sn", "sx", "tj", "tw", "xj", "xz", "yn", "zj"));
    m.put(
        "co",
        Arrays.asList(
            "arts", "com", "edu", "firm", "gov", "info", "int", "mil", "net", "nom", "org", "rec",
            "web"));
    m.put(
        "cy",
        Arrays.asList(
            "ac", "biz", "com", "ekloges", "gov", "ltd", "mil", "net", "org", "press", "pro",
            "tm"));
    m.put(
        "ec",
        Arrays.asList(
            "com", "edu", "fin", "gob", "gov", "info", "k12", "med", "mil", "net", "org", "pro"));
    m.put("eg", Arrays.asList("com", "edu", "eun", "gov", "mil", "name", "net", "org", "sci"));
    m.put("gh", Arrays.asList("com", "edu", "gov", "mil", "org"));
    m.put("hk", Arrays.asList("com", "edu", "gov", "idv", "net", "org"));
    m.put(
        "id",
        Arrays.asList(
            "ac", "biz", "co", "desa", "go", "mil", "my", "net", "or", "ponpes", "sch", "web"));
    m.put("il", Arrays.asList("ac", "co", "gov", "idf", "k12", "muni", "net", "org"));
    m.put(
        "in",
        Arrays.asList(
            "5g",
            "6g",
            "ac",
            "ai",
            "am",
            "bihar",
            "biz",
            "business",
            "ca",
            "cn",
            "co",
            "com",
            "coop",
            "cs",
            "delhi",
            "dr",
            "edu",
            "er",
            "firm",
            "gen",
            "gov",
            "gujarat",
            "ind",
            "info",
            "int",
            "internet",
            "io",
            "me",
            "mil",
            "net",
            "nic",
            "org",
            "pg",
            "post",
            "pro",
            "res",
            "travel",
            "tv",
            "uk",
            "up",
            "us"));
    m.put(
        "jp",
        Arrays.asList(
            "ac",
            "ad",
            "aichi",
            "akita",
            "aomori",
            "chiba",
            "co",
            "ed",
            "ehime",
            "fukui",
            "fukuoka",
            "fukushima",
            "gifu",
            "go",
            "gr",
            "gunma",
            "hiroshima",
            "hokkaido",
            "hyogo",
            "ibaraki",
            "ishikawa",
            "iwate",
            "kagawa",
            "kagoshima",
            "kanagawa",
            "kochi",
            "kumamoto",
            "kyoto",
            "lg",
            "mie",
            "miyagi",
            "miyazaki",
            "nagano",
            "nagasaki",
            "nara",
            "ne",
            "niigata",
            "oita",
            "okayama",
            "okinawa",
            "or",
            "osaka",
            "saga",
            "saitama",
            "shiga",
            "shimane",
            "shizuoka",
            "tochigi",
            "tokushima",
            "tokyo",
            "tottori",
            "toyama",
            "wakayama",
            "yamagata",
            "yamaguchi",
            "yamanashi"));
    m.put("ke", Arrays.asList("ac", "co", "go", "info", "me", "mobi", "ne", "or", "sc"));
    m.put(
        "kr",
        Arrays.asList(
            "ac",
            "busan",
            "chungbuk",
            "chungnam",
            "co",
            "daegu",
            "daejeon",
            "es",
            "gangwon",
            "go",
            "gwangju",
            "gyeongbuk",
            "gyeonggi",
            "gyeongnam",
            "hs",
            "incheon",
            "jeju",
            "jeonbuk",
            "jeonnam",
            "kg",
            "mil",
            "ms",
            "ne",
            "or",
            "pe",
            "re",
            "sc",
            "seoul",
            "ulsan"));
    m.put(
        "lk",
        Arrays.asList(
            "ac", "assn", "com", "edu", "gov", "grp", "hotel", "int", "ltd", "net", "ngo", "org",
            "sch", "soc", "web"));
    m.put("mx", Arrays.asList("com", "edu", "gob", "net", "org"));
    m.put("my", Arrays.asList("biz", "com", "edu", "gov", "mil", "name", "net", "org"));
    m.put(
        "ng", Arrays.asList("com", "edu", "gov", "i", "mil", "mobi", "name", "net", "org", "sch"));
    m.put(
        "nz",
        Arrays.asList(
            "ac",
            "co",
            "cri",
            "geek",
            "gen",
            "govt",
            "health",
            "iwi",
            "kiwi",
            "maori",
            "mil",
            "net",
            "org",
            "parliament",
            "school"));
    m.put("pe", Arrays.asList("com", "edu", "gob", "mil", "net", "nom", "org"));
    m.put("ph", Arrays.asList("com", "edu", "gov", "i", "mil", "net", "ngo", "org"));
    m.put(
        "pk",
        Arrays.asList(
            "biz", "com", "edu", "fam", "gob", "gok", "gon", "gop", "gos", "gov", "info", "net",
            "org", "web"));
    m.put("qa", Arrays.asList("com", "edu", "gov", "mil", "name", "net", "org", "sch"));
    m.put("sa", Arrays.asList("com", "edu", "gov", "med", "net", "org", "pub", "sch"));
    m.put("sg", Arrays.asList("com", "edu", "gov", "net", "org", "per"));
    m.put("th", Arrays.asList("ac", "co", "go", "in", "mi", "net", "or"));
    m.put(
        "tr",
        Arrays.asList(
            "av", "bbs", "bel", "biz", "com", "dr", "edu", "gen", "gov", "info", "k12", "kep",
            "mil", "name", "nc", "net", "org", "pol", "tel", "tsk", "tv", "web"));
    m.put(
        "tw",
        Arrays.asList("club", "com", "ebiz", "edu", "game", "gov", "idv", "mil", "net", "org"));
    m.put(
        "ua",
        Arrays.asList(
            "cherkassy",
            "cherkasy",
            "chernigov",
            "chernihiv",
            "chernivtsi",
            "chernovtsy",
            "ck",
            "cn",
            "com",
            "cr",
            "crimea",
            "cv",
            "dn",
            "dnepropetrovsk",
            "dnipropetrovsk",
            "donetsk",
            "dp",
            "edu",
            "gov",
            "if",
            "in",
            "ivano-frankivsk",
            "kh",
            "kharkiv",
            "kharkov",
            "kherson",
            "khmelnitskiy",
            "khmelnytskyi",
            "kiev",
            "kirovograd",
            "km",
            "kr",
            "kropyvnytskyi",
            "krym",
            "ks",
            "kv",
            "kyiv",
            "lg",
            "lt",
            "lugansk",
            "luhansk",
            "lutsk",
            "lv",
            "lviv",
            "mk",
            "mykolaiv",
            "net",
            "nikolaev",
            "od",
            "odesa",
            "odessa",
            "org",
            "pl",
            "poltava",
            "rivne",
            "rovno",
            "rv",
            "sb",
            "sebastopol",
            "sevastopol",
            "sm",
            "sumy",
            "te",
            "ternopil",
            "uz",
            "uzhgorod",
            "uzhhorod",
            "vinnica",
            "vinnytsia",
            "vn",
            "volyn",
            "yalta",
            "zakarpattia",
            "zaporizhzhe",
            "zaporizhzhia",
            "zhitomir",
            "zhytomyr",
            "zp",
            "zt"));
    m.put(
        "uk", Arrays.asList("ac", "co", "gov", "ltd", "me", "net", "nhs", "org", "plc", "police"));
    m.put("uy", Arrays.asList("com", "edu", "gub", "mil", "net", "org"));
    m.put(
        "ve",
        Arrays.asList(
            "arts", "bib", "co", "com", "e12", "edu", "firm", "gob", "gov", "info", "int", "mil",
            "net", "nom", "org", "rar", "rec", "store", "tec", "web"));
    m.put(
        "za",
        Arrays.asList(
            "ac", "agric", "alt", "co", "edu", "gov", "grondar", "law", "mil", "net", "ngo", "nic",
            "nis", "nom", "org", "school", "tm", "web"));
    return Collections.unmodifiableMap(m);
  }
}
