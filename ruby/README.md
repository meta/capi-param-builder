# Conversions API parameter builder for Ruby

[![RubyGem](https://img.shields.io/gem/v/capi_param_builder_ruby)](https://rubygems.org/gems/capi_param_builder_ruby)
[![License](https://img.shields.io/badge/license-Facebook%20Platform-blue.svg?style=flat-square)](https://github.com/meta/capi-param-builder/blob/main/ruby/LICENSE)

## Introduction

The Conversions API param builder is a light weighted SDK to help improve the
Conversions API params' retrieval and quality.

[Server-Side Parameter Builder Onboarding Guide](https://developers.facebook.com/docs/marketing-api/conversions-api/parameter-builder-feature-library/server-side-onboarding)

## Quick Start

1. Check the latest version in CHANGELOG.

2. Install the library.

```
gem install capi_param_builder_ruby

```

3. Verify by run

```
gem list | grep capi_param_builder_ruby

```

Verify the SDK name and version.

### Demo

1. Checkout demo application ./example

2. Install the capi_param_builder library, from above #Quick Start. Also install
   optional 3rd party library(sinatra, public_suffix) to run the demo.

2.1 sinatra. Install by running `gem install sinatra`. An easy web framework.

2.2 (optional) public_suffix. Install by running `gem install public_suffix`. It
will help resolve etld+1, if you'd prefer to use this option to get your etld+1
domain. It's used under./resolver/default_etld_plus_one_resolver.rb as one
example to use etld+1 resolver. For usage, please check in #Usage section below.

3. Run local demo server. Once you have capi_param_builder, sinatra library
   installed. Run the demo application.

```

cd ./example
ruby app.rb

```

4. Verification.

   4.1 Visit `http://localhost:4567/`. You'll see the demo page with `fbc` and
   `fbp` value printed on main page. Open dev inspector to check the cookies,
   same value should be in `_fbc` and `_fbp`. `fbc` might be null if this is
   your first time visiting.

   4.2 Visit `http://localhost:4567/?fbclid=this_is_my_test`. You'll see the
   `_fbc` and `fbc` value changed. The new value should contain the string
   `this_is_my_test`. The `_fbp` value should be the same as 4.1.

   4.3 Visit `http://localhost:4567` again. You'll see the `_fbc` and `_fbp`
   stays the same as 4.1 and 4.2.

## API usage

This section explains how to use the SDK. And provide suggestions on the API
usage.

1. Install the capi_param_builder library, from above #Quick Start.
2. Import the class as `require 'capi_param_builder'`
3. Construct your ParamBuilder. We provide 3 options.

[Recommended] Option 1: Provide a list of etld+1. We'll use the etld+1 to match
your current hostname, then provide recommended update cookies' domain.

```

builder = ParamBuilder.new(["localhost", "example.com"])

```

Option 2: Provide an ETLD+1 resolver. Implement a customized ETLD+1 resolver to
provide the preferred etld+1 to save the cookies to.

```

# example implementation DefaultEtldPlusOneResolver from example/resolver. Feel free to provide your owne resolver.

builder = ParamBuilder.new(DefaultEtldPlusOneResolver.new())

```

Option 3: [Not recommended] empty input. We'll return one level down from your
input host. May miss some accuracy.

```

builder = ParamBuilder.new()

```

4. [Recommended] Call `process_request_from_context` to process fbc, fbp,
   event_source_url and referrer_url. Pass your framework's request object (or
   Rack `env` hash) directly — the SDK extracts host / cookies / query / referer
   (and the request URL for `event_source_url`) for you, and returns the
   recommended cookies to set. See the [Framework support](#framework-support)
   section for exactly what to pass for your framework.

```

cookies_to_be_updated = builder.process_request_from_context(request)

```

**Deprecated:** `process_request` is still supported but deprecated. It does not
construct `event_source_url`. Prefer `process_request_from_context` above.

```

cookies_to_be_updated = builder.process_request(
   domain, # str: current host
   name query_params, #dict[str, List[str]]: query params as hash type
   cookie_dict,#dict[str, str]: current cookies as hash type
   referral_link) #Optional[str]: optional current referer

```

5. [Recommended] Save `cookies_to_be_updated` as first-party cookies. This helps
   keep consistent fbc and fbp among your events. Based on your webserver
   framework, the save cookie API may vary. Feel free to choose the best fit for
   your use case. Below uses the example from demo application.

Option 1: Save the `cookies_to_be_updated` cookies from
`process_request_from_context` to your response.

```

# Get the recommended saved cookie from step 4 above

cookies_to_be_updated = builder.process_request_from_context(request)

for cookie in cookies_to_be_updated do response.set_cookie(
    cookie.name,
    value: cookie.value,
    domain: cookie.domain, path: "/",
    # for sinatra the expires is an absolute ts
    # Check your web framework to have the correct expires.
    expires: Time.now + cookie.max_age)
end

```

Option 2: Save the recommended cookies from `get_cookies_to_set` to your
response.

```

# Get the recommended saved cookie from step 4 above

builder.process_request_from_context(request)

# `cookies_to_be_updated` from get_cookies_to_set()

for cookie in builder.get_cookies_to_set() do
   response.set_cookie(
      cookie.name,
      value: cookie.value,
      domain: cookie.domain,
      path: "/",
      # for sinatra the expire time, is an absolute ts
      # Check your web framework to have the correct expires.
      expires: Time.now + cookie.max_age)
end

```

6. get correct fbc, fbp, event_source_url, and referrer_url.

```

fbc = builder.get_fbc()

```

```

fbp = builder.get_fbp()

```

```

event_source_url = builder.get_event_source_url()

```

```

referrer_url = builder.get_referrer_url()

```

7. Send the parameters back to the Conversions API. `event_source_url` and
   `referrer_url` are sent at the event level; `fbc` and `fbp` are sent inside
   `user_data`.

```

data=[
   'event_name': '...',
   'event_time': <your_time>,
   'event_source_url': event_source_url, # The value provided in step 6
   'referrer_url': referrer_url, # The value provided in step 6
   'user_data': {
      'fbc': fbc, # The value provided in step 6
      'fbp': fbp, # The value provided in step 6 ...
   }
...
]

```

## Framework support

`builder.process_request_from_context(request)` accepts a request object
directly and extracts host / cookies / query / referer for you. It supports out
of the box any Rack-based framework:

- Rails (`ActionDispatch::Request`), Sinatra, Hanami, Roda, Cuba — anything
  exposing `#env` that returns a Rack-style hash
- Raw Rack `env` `Hash`

For any other framework, you can build a `PlainDataObject` directly and pass it
in, or fall back to the original `process_request(host, queries, cookies, referer)`
call.

## URL support

The SDK can extract `event_source_url` and `referrer_url` from the incoming
HTTP request. These values help improve Conversions API event matching and
attribution quality.

**Using `process_request_from_context` (recommended):**

```ruby
builder.process_request_from_context(request)

event_source_url = builder.get_event_source_url()
referrer_url = builder.get_referrer_url()
```

**Using `process_request` (deprecated):**

`process_request` does not construct `event_source_url` — only `referrer_url`
is available via the referer parameter. Use `process_request_from_context` if
you need `event_source_url`.

<details>
<summary>How it works</summary>

- `event_source_url` is constructed from the scheme, host, and request URI
  of the incoming HTTP request.
- `referrer_url` is captured from the `Referer` header before any fbclid
  extraction, with an SDK version appendix added.
- Both return `nil` when the required information is not available.

</details>

**Send them with your Conversions API payload:**

```ruby
data = {
  event_name: '...',
  event_time: Time.now.to_i,
  event_source_url: builder.get_event_source_url(),
  referrer_url: builder.get_referrer_url(),
  user_data: {
    fbc: builder.get_fbc(),
    fbp: builder.get_fbp(),
  },
}
```

## License

Conversions API parameter builder for Ruby is licensed under the LICENSE file in
the root directory of this source tree.
