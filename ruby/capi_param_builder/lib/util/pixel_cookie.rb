# Copyright (c) Meta Platforms, Inc. and affiliates.
# All rights reserved.

# This source code is licensed under the license found in the
# LICENSE file in the root directory of this source tree.

module PixelCookie
  MIN_PAYLOAD_SPLIT_LENGTH = 4
  MAX_PAYLOAD_WITH_LANGUAGE_TOKEN_LENGTH = 5
  SUPPORTED_LANGUAGE_TOKENS = ["AQ", "Ag", "Aw", "BA", "BQ", "Bg"].freeze
  APPENDIX_LENGTH_V1 = 2
  APPENDIX_LENGTH_V2 = 8
  FB_PREFIX = "fb"
  DIGITS_REGEX = /\A[0-9]+\z/

  # Whether a `_fbc` / `_fbp` value has the structure ParamBuilder accepts:
  # fb.<subdomain index>.<creation time>.<payload>[.<appendix>], as in
  # Client JS, PHP, Node and Meta's cookie parser.
  def self.well_formed?(value)
    return false unless value.is_a?(String)
    # A value passed in by hand (Rack's decoded cookies) can hold invalid
    # UTF-8, which split would raise on; PHP rejects it the same way.
    return false unless value.dup.force_encoding(Encoding::UTF_8).valid_encoding?
    # -1 keeps trailing empty parts, so `fb.1.123.abc.` has an empty appendix.
    parts = value.split(".", -1)
    return false if parts.size < MIN_PAYLOAD_SPLIT_LENGTH || \
      parts.size > MAX_PAYLOAD_WITH_LANGUAGE_TOKEN_LENGTH
    return false if parts[0] != FB_PREFIX || !DIGITS_REGEX.match?(parts[1]) || \
      !DIGITS_REGEX.match?(parts[2]) || parts[3].empty?
    return true if parts.size == MIN_PAYLOAD_SPLIT_LENGTH
    appendix = parts[MAX_PAYLOAD_WITH_LANGUAGE_TOKEN_LENGTH - 1]
    # Backward compatible with the legacy 2-character language token.
    if appendix.size == APPENDIX_LENGTH_V1
      SUPPORTED_LANGUAGE_TOKENS.include?(appendix)
    else
      appendix.size == APPENDIX_LENGTH_V2
    end
  end
end
