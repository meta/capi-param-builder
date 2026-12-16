<?php
/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

use PHPUnit\Framework\TestCase;
use FacebookAds\ParamBuilder;
use FacebookAds\AppendixProvider;
use FacebookAds\ETLDPlus1Resolver;
use FacebookAds\FbcParamConfig;
use FacebookAds\Constants;

require_once 'ETLDPlus1ResolverForUnitTest.php';
require_once __DIR__ . '/../src/util/AppendixProvider.php';
require_once __DIR__ . '/../src/model/Constants.php';

final class ParamBuilderTest extends TestCase
{
    private $appendix_general_new;
    private $appendix_net_new;
    private $appendix_modified_new;
    private $appendix_no_change;

    protected function setUp(): void
    {
        // Get the actual appendix values from AppendixProvider
        $this->appendix_general_new =
            AppendixProvider::getAppendix(APPENDIX_GENERAL_NEW);
        $this->appendix_net_new =
            AppendixProvider::getAppendix(APPENDIX_NET_NEW);
        $this->appendix_modified_new =
            AppendixProvider::getAppendix(APPENDIX_MODIFIED_NEW);
        $this->appendix_no_change =
            AppendixProvider::getAppendix(APPENDIX_NO_CHANGE);
    }

    public function testConstructorWithEtldPlusOne()
    {
        $builderWithResolver = new ParamBuilder(
            new ETLDPlus1ResolverForUnitTest()
        );
        $reflector = new ReflectionClass($builderWithResolver);
        $property = $reflector->getProperty('etld_plus1_resolver');
        $property->setAccessible(true);
        $etld_plus1_resolver = $property->getValue($builderWithResolver);
        $test = $etld_plus1_resolver->resolveETLDPlus1('test_domain');
        $this->assertEquals('test_domain', $test);
    }

    public function testConstructorWithDomainList()
    {
        $builderWithDomain = new ParamBuilder(array('example.com', 'test.com'));
        $reflector = new ReflectionClass($builderWithDomain);
        $property = $reflector->getProperty('domain_list');
        $property->setAccessible(true);
        $domain_list = $property->getValue($builderWithDomain);
        $this->assertEquals(array('example.com', 'test.com'), $domain_list);
    }

    public function testConstructorWithEmptyInput()
    {
        $builderEmptyInput = new ParamBuilder();
        $reflector = new ReflectionClass($builderEmptyInput);
        // empty etld+1
        $property = $reflector->getProperty('etld_plus1_resolver');
        $property->setAccessible(true);
        $etld_plus1_resolver = $property->getValue($builderEmptyInput);
        $this->assertEquals(null, $etld_plus1_resolver);

        // empty domain list
        $propertyDomain = $reflector->getProperty('domain_list');
        $propertyDomain->setAccessible(true);
        $domain = $propertyDomain->getValue($builderEmptyInput);
        $this->assertEquals(null, $domain);
    }

    public function testConstructorWithParamConfigsUpdate()
    {
        // Mock param configs
        $builderWithParamConfig = new ParamBuilder();
        $reflector = new ReflectionClass($builderWithParamConfig);
        // Update params configs
        $property = $reflector->getProperty('fbc_param_configs');
        $property->setAccessible(true);
        $property->setValue($builderWithParamConfig, array(
            new FbcParamConfig(FBCLID, '', CLICK_ID_STRING),
            new FbcParamConfig("query", 'test', "test_string"),
        ));
        $result = $builderWithParamConfig->processRequest(
            'a.b.walmart.com:8080',
            array(
                'fbclid' => 'abc',
                'query' => 'test123',
            ),
            [],
            null
        );
        $this->assertIsString($builderWithParamConfig->getFbc());
        $this->assertStringEndsWith(
            '.abc_test_test123.'.$this->appendix_net_new,
            $builderWithParamConfig->getFbc()
        );
        $this->assertIsString($builderWithParamConfig->getFbp());
        $this->assertStringEndsWith(
            '.'.$this->appendix_net_new,
            $builderWithParamConfig->getFbp()
        );
    }

    public function testConstructorWithParamConfigsButNoQueryMatched()
    {
        // Mock param configs
        $builderWithParamConfig = new ParamBuilder();
        $reflector = new ReflectionClass($builderWithParamConfig);
        // Update params configs
        $property = $reflector->getProperty('fbc_param_configs');
        $property->setAccessible(true);
        $property->setValue($builderWithParamConfig, array(
            new FbcParamConfig(FBCLID, '', CLICK_ID_STRING),
            new FbcParamConfig("query", 'test', "test_string"),
        ));
        $result = $builderWithParamConfig->processRequest(
            'a.b.walmart.com:8080',
            array(
                'fbclid' => 'abc',
                'test123' => 'test_123',
            ),
            [],
            null
        );
        $this->assertIsString($builderWithParamConfig->getFbc());
        $this->assertStringEndsWith(
            '.abc.'.$this->appendix_net_new,
            $builderWithParamConfig->getFbc()
        );
        $this->assertIsString($builderWithParamConfig->getFbp());
        $this->assertStringEndsWith(
            '.'.$this->appendix_net_new,
            $builderWithParamConfig->getFbp()
        );
    }

    public function testConstructorWithParamConfigsWithRefererMatched()
    {
        // Mock param configs
        $builderWithParamConfig = new ParamBuilder();
        $reflector = new ReflectionClass($builderWithParamConfig);
        // Update params configs
        $property = $reflector->getProperty('fbc_param_configs');
        $property->setAccessible(true);
        $property->setValue($builderWithParamConfig, array(
            new FbcParamConfig(FBCLID, '', CLICK_ID_STRING),
            new FbcParamConfig("query", 'test', "test_string"),
        ));
        $result = $builderWithParamConfig->processRequest(
            'a.b.walmart.com:8080',
            null,
            [],
            "https://walmart.com?fbclid=abc&query=test123"
        );
        $this->assertIsString($builderWithParamConfig->getFbc());
        $this->assertStringEndsWith(
            '.abc_test_test123.'.$this->appendix_net_new,
            $builderWithParamConfig->getFbc()
        );
        $this->assertIsString($builderWithParamConfig->getFbp());
        $this->assertStringEndsWith(
            '.'.$this->appendix_net_new,
            $builderWithParamConfig->getFbp()
        );
    }

    public function testConstructorWithParamConfigsWithBothQueryAndReferer()
    {
        // Mock param configs
        $builderWithParamConfig = new ParamBuilder();
        $reflector = new ReflectionClass($builderWithParamConfig);
        // Update params configs
        $property = $reflector->getProperty('fbc_param_configs');
        $property->setAccessible(true);
        $property->setValue($builderWithParamConfig, array(
            new FbcParamConfig(FBCLID, '', CLICK_ID_STRING),
            new FbcParamConfig("query", 'test', "test_string"),
        ));
        $result = $builderWithParamConfig->processRequest(
            'a.b.walmart.com:8080',
            array(
                'fbclid' => 'qabc',
                'query' => 'qtest123',
            ),
            [],
            "https://walmart.com?fbclid=rabc&query=rtest123"
        );
        $this->assertIsString($builderWithParamConfig->getFbc());
        $this->assertStringEndsWith(
            '.qabc_test_qtest123.'.$this->appendix_net_new,
            $builderWithParamConfig->getFbc()
        );
        $this->assertIsString($builderWithParamConfig->getFbp());
        $this->assertStringEndsWith(
            '.'.$this->appendix_net_new,
            $builderWithParamConfig->getFbp()
        );
    }

    public function testConstructorWithParamConfigsWithBothQueryAndRefererMix()
    {
        // Mock param configs
        $builderWithParamConfig = new ParamBuilder();
        $reflector = new ReflectionClass($builderWithParamConfig);
        // Update params configs
        $property = $reflector->getProperty('fbc_param_configs');
        $property->setAccessible(true);
        $property->setValue($builderWithParamConfig, array(
            new FbcParamConfig(FBCLID, '', CLICK_ID_STRING),
            new FbcParamConfig("query", 'test', "test_string"),
        ));
        $result = $builderWithParamConfig->processRequest(
            'a.b.walmart.com:8080',
            array(
                'fbclid' => 'qabc',
                'sample' => 'qtest123',
            ),
            [],
            "https://walmart.com?fbclid=rabc&query=rtest123"
        );
        $this->assertIsString($builderWithParamConfig->getFbc());
        $this->assertStringEndsWith(
            '.qabc_test_rtest123.'.$this->appendix_net_new,
            $builderWithParamConfig->getFbc()
        );
        $this->assertIsString($builderWithParamConfig->getFbp());
        $this->assertStringEndsWith(
            '.'.$this->appendix_net_new,
            $builderWithParamConfig->getFbp()
        );
    }

     public function testConstructorWithParamConfigsWithCustomizedConfigOnly() {
        // Mock param configs
        $builderWithParamConfig = new ParamBuilder();
        $reflector = new ReflectionClass($builderWithParamConfig);
        // Update params configs
        $property = $reflector->getProperty('fbc_param_configs');
        $property->setAccessible(true);
        $property->setValue($builderWithParamConfig, array(
            new FbcParamConfig(FBCLID, '', CLICK_ID_STRING),
            new FbcParamConfig("query", 'test', "test_string"),
        ));
        $result = $builderWithParamConfig->processRequest(
            'a.b.walmart.com:8080',
            array(
                'test' => 'balabala',
                'query' => 'test123',
            ),
            [],
            "https://walmart.com?invalid=rabc&query=rtest123"
        );
        $this->assertIsString($builderWithParamConfig->getFbc());
        $this->assertStringEndsWith(
            '.test_test123.'.$this->appendix_net_new,
            $builderWithParamConfig->getFbc()
        );
        $this->assertIsString($builderWithParamConfig->getFbp());
        $this->assertStringEndsWith(
            '.'.$this->appendix_net_new,
            $builderWithParamConfig->getFbp()
        );
    }

    public function testConstructorWithParamConfigsWithDuplication() {
        // Mock param configs
        $builderWithParamConfig = new ParamBuilder();
        $reflector = new ReflectionClass($builderWithParamConfig);
        // Update params configs
        $property = $reflector->getProperty('fbc_param_configs');
        $property->setAccessible(true);
        $property->setValue($builderWithParamConfig, array(
            new FbcParamConfig(FBCLID, '', CLICK_ID_STRING),
            new FbcParamConfig("query", 'test', "test_string"),
        ));
        $result = $builderWithParamConfig->processRequest(
            'a.b.walmart.com:8080',
            array(
                'fbclid' => 'sample456_test_123',
                'query' => 'test123',
            ),
            [],
            "https://walmart.com?fbclid=rabc&query=rtest123"
        );
        $this->assertIsString($builderWithParamConfig->getFbc());
        $this->assertStringEndsWith(
            '.sample456_test_123.'.$this->appendix_net_new,
            $builderWithParamConfig->getFbc()
        );
        $this->assertIsString($builderWithParamConfig->getFbp());
        $this->assertStringEndsWith(
            '.'.$this->appendix_net_new,
            $builderWithParamConfig->getFbp()
        );
    }

    public function testProcessRequest()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            'a.b.walmart.com:8080',
            array(
                'fbclid' => 'abc'
            ),
            [],
            null
        );
        $this->assertIsString($builder->getFbc());
        $this->assertStringEndsWith(
            '.abc.'.$this->appendix_net_new,
            $builder->getFbc()
        );
        $this->assertIsString($builder->getFbp());
        $this->assertStringEndsWith(
            '.'.$this->appendix_net_new,
            $builder->getFbp()
        );
    }

    public function testProcessRequestWithReferral()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            'a.b.walmart.com:8080',
            null,
            null,
            'walmart.com?fbclid=test123'
        );
        $this->assertIsString($builder->getFbc());
        $this->assertStringEndsWith(
            'test123.'.$this->appendix_net_new,
            $builder->getFbc()
        );
        $this->assertIsString($builder->getFbp());
        $this->assertStringEndsWith(
            '.'.$this->appendix_net_new,
            $builder->getFbp()
        );
    }

    public function testProcessRequestWithReferralWithoutQuery()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            'a.b.walmart.com:8080',
            null,
            null,
            'walmart.com'
        );
        $this->assertNull($builder->getFbc());
        $this->assertIsString($builder->getFbp());
        $this->assertStringEndsWith(
            '.'.$this->appendix_net_new,
            $builder->getFbp()
        );
    }

    public function testProcessRequestWithRefererAndProtocol()
    {
        $builder = new ParamBuilder();
        $result = $builder->processRequest(
            'a.b.walmart.com:8080',
            [''],
            [' '],
            'https://walmart.com?fbclid=test123'
        );
        $this->assertEquals(2, count($result));
        $this->assertIsString($builder->getFbc());
        $this->assertIsString($builder->getFbp());
        foreach ($result as $cookie) {
            if ($cookie->name === '_fbc') {
                $this->assertStringEndsWith(
                    '.test123.'.$this->appendix_net_new,
                    $cookie->value
                );
                $this->assertEquals('b.walmart.com', $cookie->domain);
            } else {
                $this->assertEquals('_fbp', $cookie->name);
                $this->assertStringEndsWith(
                    '.'.$this->appendix_net_new,
                    $cookie->value
                );
            }
        }
    }

    public function testProcessRequestWithDomainListAndProtocol()
    {
        $builder = new ParamBuilder(array('https://example.com:8080'));
        $result = $builder->processRequest(
            'http://a.b.example.com:8080',
            ['fbclid' => 'test123'],
            [],
            null
        );
        $this->assertEquals(2, count($result));
        $this->assertIsString($builder->getFbc());
        $this->assertIsString($builder->getFbp());
        foreach ($result as $cookie) {
            if ($cookie->name === '_fbc') {
                $this->assertStringEndsWith(
                    '.test123.'.$this->appendix_net_new,
                    $cookie->value
                );
                $this->assertEquals('example.com', $cookie->domain);
            } else {
                $this->assertEquals('_fbp', $cookie->name);
                $this->assertStringEndsWith(
                    '.'.$this->appendix_net_new,
                    $cookie->value
                );
            }
        }
    }

    public function testProcessRequestNoReferralSet()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            'a.b.walmart.com:8080',
            array('fbclid' => 'test123'),
            []
        );
        $this->assertIsString($builder->getFbc());
        $this->assertStringEndsWith(
            '.test123.'.$this->appendix_net_new,
            $builder->getFbc()
        );
        $this->assertIsString($builder->getFbp());
    }

    public function testProcessRequestWithUnusedInfo()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            'a.b.walmart.com:8080',
            array('fbc' => 'test123'),
            array(
                '_fbwhatever' => 'fb.1.123.AQ'
            ),
        );
        $this->assertNull($builder->getFbc());
        $this->assertIsString($builder->getFbp());
        $this->assertStringEndsWith(
            '.'.$this->appendix_net_new,
            $builder->getFbp()
        );
    }

    public function testProcessRequestWithInvalidCookies()
    {
        $builder = new ParamBuilder();
        $result = $builder->processRequest(
            'a.b.walmart.com:8080',
            null,
            array(
                '_fbc' => 'fb.1.123.abc.456.789',
                '_fbp' => 'fb.1.123.'
            ),
            null
        );
        $this->assertEquals(1, count($result));
        $this->assertEquals('_fbp', $result[0]->name);
        $this->assertNull($builder->getFbc());
        $this->assertIsString($builder->getFbp());
        // An empty payload is invalid (as in Client JS), so a new _fbp
        // is minted.
        $this->assertStringStartsWith('fb.2.', $builder->getFbp());
        $this->assertStringEndsWith(
            '.'.$this->appendix_net_new,
            $builder->getFbp()
        );
    }

    public function testProcessRequestWithExistingFbc()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            'a.b.walmart.com:8080',
            array(),
            array(
                '_fbc' => 'fb.1.123.abc'
            ),
            null
        );
        $this->assertEquals(
            'fb.1.123.abc.'.$this->appendix_no_change,
            $builder->getFbc()
        );
    }

    public function testProcessRequestWithoutCtypeExtension()
    {
        // composer.json does not require ext-ctype, and builds such as
        // Alpine's php83 or `php -n` run without it. Disable its functions
        // in a child process.
        $ctype = 'ctype_alnum,ctype_alpha,ctype_cntrl,ctype_digit,'
            . 'ctype_graph,ctype_lower,ctype_print,ctype_punct,ctype_space,'
            . 'ctype_upper,ctype_xdigit';
        $script = 'require '
            . var_export(__DIR__ . '/../src/ParamBuilder.php', true) . ';'
            . '$builder = new FacebookAds\ParamBuilder();'
            . '$builder->processRequest("a.b.walmart.com:8080", array(),'
            . ' array("_fbc" => "fb.1.123.abc", "_fbp" => "fb.1.456.def"));'
            . 'echo $builder->getFbc(), " ", $builder->getFbp();';
        exec(
            escapeshellarg(PHP_BINARY) . ' -d disable_functions=' . $ctype
                . ' -r ' . escapeshellarg($script) . ' 2>&1',
            $output,
            $status
        );
        $this->assertSame(0, $status, implode("\n", $output));
        $this->assertSame(
            'fb.1.123.abc.' . $this->appendix_no_change
                . ' fb.1.456.def.' . $this->appendix_no_change,
            implode("\n", $output)
        );
    }

    public function testProcessRequestWithExistingCookie()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            'a.b.walmart.com:8080',
            array(
                'fbclid' => 'abc'
            ),
            array(
                '_fbc' => 'fb.1.123.abc'
            ),
            null
        );
        $this->assertEquals(
            'fb.1.123.abc.'.$this->appendix_no_change,
            $builder->getFbc()
        );
    }

    public function testProcessRequestWithOutdatedCookie()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            'a.b.walmart.com:8080',
            array(
                'fbclid' => 'def'
            ),
            array(
                '_fbc' => 'fb.1.123.abc'
            ),
            null
        );
        $this->assertStringEndsWith(
            'def.'.$this->appendix_modified_new,
            $builder->getFbc()
        );
    }

    public function testProcessRequestWithInvalidLanguageToken()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            'a.b.walmart.com:8080',
            array(),
            array( // invalid language token, return null in preprocess
                '_fbc' => 'fb.1.123.abc.ABC',
                '_fbp' => 'fb.1.123.4567.ABC'
            ),
            null
        );
        $this->assertEquals(null, $builder->getFbc());
        // Since existing fbp is null, we will generate a new one
        $this->assertStringEndsWith(
            '.'.$this->appendix_net_new,
            $builder->getFbp()
        );
    }

    public function testProcessRequestWithValidCookiesWithoutLanguageToken()
    {
        $builder = new ParamBuilder();
        $result = $builder->processRequest(
            'a.b.walmart.com:8080',
            null,
            array(
                '_fbc' => 'fb.1.123.abc', // valid format
                '_fbp' => 'fb.1.123.4567.' // invalid with extra dot.
            ),
            null
        );
        $this->assertEquals(2, count($result));
        foreach ($result as $cookie) {
            if ($cookie->name === '_fbc') {
                $this->assertEquals(
                    'fb.1.123.abc.'.$this->appendix_no_change,
                    $cookie->value
                );
            } else {
                $this->assertEquals('_fbp', $cookie->name);
                $this->assertStringEndsWith(
                    '.'.$this->appendix_net_new,
                    $cookie->value
                );
            }
        }
    }

    public function testProcessRequestWithValidOtherLanguageToken()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            'a.b.walmart.com:8080',
            array(),
            array(
                '_fbc' => 'fb.1.123.abc.Bg', // client JS
                '_fbp' => 'fb.1.123.4567.Bg' // client
            ),
            null
        );
        $this->assertEquals('fb.1.123.abc.Bg', $builder->getFbc());
        $this->assertEquals('fb.1.123.4567.Bg', $builder->getFbp());
    }

    public function testProcessRequestWithIP()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            '127.0.0.1:8080',
            array(
                'fbclid' => 'abc'
            ),
            [],
            null
        );
        $this->assertIsString($builder->getFbc());
        $this->assertStringEndsWith(
            '.abc.'.$this->appendix_net_new,
            $builder->getFbc()
        );
        $this->assertIsString($builder->getFbp());
    }

    public function testProcessRequestWithIPv6()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            '[::1]:8080',
            array(
                'fbclid' => 'abc'
            ),
            [],
            null
        );
        $this->assertIsString($builder->getFbc());
        $this->assertStringEndsWith(
            '.abc.'.$this->appendix_net_new,
            $builder->getFbc()
        );
        $this->assertIsString($builder->getFbp());
    }

    public function testProcessRequestWithResolverInput()
    {
        $builder = new ParamBuilder(new ETLDPlus1ResolverForUnitTest());
        $cookies_to_set = $builder->processRequest(
            'localhost.balabala.com',
            array(
                'fbclid' => 'test123'
            ),
            array(
                '_fbc' => 'fb.1.123.abc'
            ),
            null
        );
        $this->assertEquals(2, count($cookies_to_set));
        $cookie = $cookies_to_set[0];
        $this->assertEquals('localhost.balabala.com', $cookie->domain);
    }

    public function testProcessRequestWithDomainListInput()
    {
        $builder = new ParamBuilder(array('example.com', 'test.com'));
        $cookies_to_set = $builder->processRequest(
            'localhost.balabla.test.com',
            array(
                'fbclid' => 'test123'
            ),
            array(
                '_fbc' => 'fb.1.123.abc'
            ),
            null
        );
        $this->assertEquals(2, count($cookies_to_set));
        $cookie = $cookies_to_set[0];
        $this->assertEquals('test.com', $cookie->domain);
    }

    public function testProcessRequestWithApexDomainInDomainList()
    {
        $builder = new ParamBuilder(array('https://example.co.uk'));
        $cookies_to_set = $builder->processRequest(
            'example.co.uk',
            array(
                'fbclid' => 'test123'
            ),
            array(),
            null
        );
        $this->assertEquals(2, count($cookies_to_set));
        foreach ($cookies_to_set as $cookie) {
            $this->assertEquals('example.co.uk', $cookie->domain);
        }
    }

    public function testProcessRequestWithSubdomainOfApexDomainInDomainList()
    {
        $builder = new ParamBuilder(array('https://example.co.uk'));
        $cookies_to_set = $builder->processRequest(
            'www.example.co.uk',
            array(
                'fbclid' => 'test123'
            ),
            array(),
            null
        );
        $this->assertEquals(2, count($cookies_to_set));
        foreach ($cookies_to_set as $cookie) {
            $this->assertEquals('example.co.uk', $cookie->domain);
        }
    }

    public function testProcessRequestWithUppercaseApexDomainInDomainList()
    {
        $builder = new ParamBuilder(array('https://example.co.uk'));
        $cookies_to_set = $builder->processRequest(
            'EXAMPLE.CO.UK',
            array(
                'fbclid' => 'test123'
            ),
            array(),
            null
        );
        $this->assertEquals(2, count($cookies_to_set));
        foreach ($cookies_to_set as $cookie) {
            $this->assertEquals('example.co.uk', $cookie->domain);
        }
    }

    public function testProcessRequestWithRepeatedDomainLabelsInDomainList()
    {
        $builder = new ParamBuilder(array('https://example.co.uk'));
        $cookies_to_set = $builder->processRequest(
            'example.co.uk.example.co.uk',
            array(
                'fbclid' => 'test123'
            ),
            array(),
            null
        );
        $this->assertEquals(2, count($cookies_to_set));
        foreach ($cookies_to_set as $cookie) {
            $this->assertEquals('example.co.uk', $cookie->domain);
        }
    }

    public function testProcessRequestWithEmptyInput()
    {
        $builder = new ParamBuilder();
        $cookies_to_set = $builder->processRequest(
            'localhost.balabla.test.com',
            array(
                'fbclid' => 'test123'
            ),
            array(
                '_fbc' => 'fb.1.123.abc'
            ),
            null
        );
        $this->assertEquals(2, count($cookies_to_set));
        $cookie = $cookies_to_set[0];
        $this->assertEquals('balabla.test.com', $cookie->domain);
    }

    public function testProcessRequestWithMismatchedDomain()
    {
        $builder = new ParamBuilder(array('example.com', 'test.com'));
        $cookies_to_set = $builder->processRequest(
            'localhost.balabla.123test.com',
            array(
                'fbclid' => 'test123'
            ),
            array(
                '_fbc' => 'fb.1.123.abc'
            ),
            null
        );
        $this->assertEquals(2, count($cookies_to_set));
        $cookie = $cookies_to_set[0];
        $this->assertEquals('balabla.123test.com', $cookie->domain);
    }

    public function testFallbackDomainSkipsListedPublicSuffixes()
    {
        foreach (array(
            'example.co.uk' => 'example.co.uk',
            'example.com.au' => 'example.com.au',
            'shop.co.jp' => 'shop.co.jp',
            'www.example.co.uk' => 'example.co.uk',
            'www.example.com' => 'example.com',
            'shop.example.de' => 'example.de',
            'www.web.de' => 'web.de',
            'mail.web.de' => 'web.de',
            'www.info.de' => 'info.de',
            'shop.go.de' => 'go.de',
            'www.nic.io' => 'nic.io',
            'app.web.io' => 'web.io',
        ) as $host => $expected_domain) {
            $builder = new ParamBuilder();
            $cookies_to_set = $builder->processRequest(
                $host,
                array('fbclid' => 'test123'),
                array(),
                null
            );
            $this->assertEquals(2, count($cookies_to_set), $host);
            foreach ($cookies_to_set as $cookie) {
                $this->assertEquals($expected_domain, $cookie->domain, $host);
            }
            $this->assertStringStartsWith(
                'fb.' . substr_count($expected_domain, '.') . '.',
                $builder->getFbp(),
                $host
            );
        }
    }


    // Issue #45: inputs Client JS rejects must not produce a server FBC.

    public function testArrayFbclidIsIgnored()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            'walmart.com',
            array('fbclid' => array('B')),
            [],
            'https://walmart.com/?fbclid[0]=B'
        );
        $this->assertNull($builder->getFbc());
    }

    public function testDuplicateFbclidInRefererUsesFirstValue()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            'walmart.com',
            [],
            [],
            'https://walmart.com/?fbclid=A&fbclid=B'
        );
        $this->assertStringEndsWith(
            '.A.'.$this->appendix_net_new,
            $builder->getFbc()
        );
    }

    public function testFbcCookieWithMalformedPrefixIsRejected()
    {
        foreach (array(
            'xx.1.123.abc',
            'fb.x.123.abc',
            'fb.1.12a.abc',
            'fb.1.123.abc.'.$this->appendix_no_change.'x',
            'xx.1.123.abc.'.$this->appendix_no_change,
        ) as $fbc) {
            $builder = new ParamBuilder();
            $builder->processRequest('walmart.com', [], array('_fbc' => $fbc));
            $this->assertNull($builder->getFbc(), $fbc);
        }
    }

    // Issue #45 case 4: Client JS and Meta's `_fbc` parser accept any
    // 8-character appendix, so the server must keep these cookies too.
    public function testCookiesWithAnyEightCharacterAppendixAreKept()
    {
        foreach (array('AAAAAAAA', 'abcdefgh', '!!!!!!!!') as $appendix) {
            $fbc = 'fb.1.123.abc.'.$appendix;
            $fbp = 'fb.1.123.456.'.$appendix;
            $builder = new ParamBuilder();
            $cookies_to_set = $builder->processRequest(
                'walmart.com',
                [],
                array('_fbc' => $fbc, '_fbp' => $fbp)
            );
            $this->assertSame($fbc, $builder->getFbc(), $fbc);
            $this->assertSame($fbp, $builder->getFbp(), $fbp);
            $this->assertCount(0, $cookies_to_set);
        }

        $builder = new ParamBuilder();
        $builder->processRequest(
            'walmart.com',
            array('fbclid' => 'abc'),
            array('_fbc' => 'fb.1.123.abc.AAAAAAAA')
        );
        $this->assertSame('fb.1.123.abc.AAAAAAAA', $builder->getFbc());

        $builder->processRequest(
            'walmart.com',
            array('fbclid' => 'def'),
            array('_fbc' => 'fb.1.123.abc.AAAAAAAA')
        );
        $this->assertStringEndsWith(
            '.def.'.$this->appendix_modified_new,
            $builder->getFbc()
        );
    }

    public function testClickIdLongerThan500CharactersDropsFbc()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            'walmart.com',
            array('fbclid' => str_repeat('a', 501)),
            []
        );
        $this->assertNull($builder->getFbc());

        // As in the Meta Pixel, the existing cookie is not used either, and a
        // 4-part cookie is not rewritten.
        foreach (array(
            'fb.1.123.abc.'.$this->appendix_no_change,
            'fb.1.123.abc',
        ) as $cookie) {
            $builder->processRequest(
                'walmart.com',
                array('fbclid' => str_repeat('a', 501)),
                array('_fbc' => $cookie)
            );
            $this->assertNull($builder->getFbc(), $cookie);
            foreach ($builder->getCookiesToSet() as $cookie_to_set) {
                $this->assertNotSame('_fbc', $cookie_to_set->name, $cookie);
            }
        }

        $builder->processRequest(
            'walmart.com',
            array('fbclid' => str_repeat('a', 500)),
            []
        );
        $this->assertStringEndsWith(
            '.'.str_repeat('a', 500).'.'.$this->appendix_net_new,
            $builder->getFbc()
        );

        // The limit applies to the click ID before dots are escaped.
        $builder->processRequest(
            'walmart.com',
            array('fbclid' => str_repeat('a.', 250)),
            []
        );
        $this->assertStringEndsWith(
            '.'.str_repeat('a__DOT__', 250).'.'.$this->appendix_net_new,
            $builder->getFbc()
        );
    }

    public function testClickIdOutsidePixelCharacterSetIsIgnored()
    {
        foreach (array(
            "\u{65E5}\u{672C}",
            "\u{1F600}",
            'a b',
            'a+b',
            'a%41',
            'a/b',
            'a=b',
            "a\tb",
        ) as $click_id) {
            $builder = new ParamBuilder();
            $builder->processRequest(
                'walmart.com',
                array('fbclid' => $click_id),
                []
            );
            $this->assertNull($builder->getFbc(), $click_id);

            // Falls back to the referrer, as an absent click ID does.
            $builder->processRequest(
                'walmart.com',
                array('fbclid' => $click_id),
                [],
                'https://walmart.com/?fbclid=fromReferer'
            );
            $this->assertStringContainsString(
                '.fromReferer.',
                $builder->getFbc(),
                $click_id
            );
        }

        // An invalid referrer click ID is ignored the same way.
        $builder = new ParamBuilder();
        $builder->processRequest(
            'walmart.com',
            [],
            [],
            'https://walmart.com/?fbclid=a%20b'
        );
        $this->assertNull($builder->getFbc());

        $builder->processRequest(
            'walmart.com',
            array('fbclid' => 'Az09_-~'),
            []
        );
        $this->assertStringContainsString('.Az09_-~.', $builder->getFbc());
    }

    public function testDotsInClickIdAreStoredAsDotEscape()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            'walmart.com',
            array('fbclid' => 'a.b.c'),
            []
        );
        $fbc = $builder->getFbc();
        $this->assertSame(
            1,
            preg_match(
                '/^fb\.1\.\d+\.a__DOT__b__DOT__c\.'
                    .$this->appendix_net_new.'$/',
                $fbc
            ),
            $fbc
        );
        $this->assertSame($fbc, $builder->getCookiesToSet()[0]->value);

        // The same click ID again keeps the existing cookie.
        $existing = 'fb.1.123.a__DOT__b__DOT__c.'.$this->appendix_no_change;
        $builder->processRequest(
            'walmart.com',
            array('fbclid' => 'a.b.c'),
            array('_fbc' => $existing)
        );
        $this->assertSame($existing, $builder->getFbc());
    }

    public function testUndecodableFbclidIsIgnored()
    {
        foreach (array('fbclid=%E0%A4%A', 'fbclid=%ZZ&fbclid=B') as $query) {
            $builder = new ParamBuilder();
            $builder->processRequestFromContext(array(
                'HTTP_HOST' => 'walmart.com',
                'QUERY_STRING' => $query,
            ));
            $this->assertNull($builder->getFbc(), $query);
        }

        $builder = new ParamBuilder();
        $builder->processRequest(
            'walmart.com',
            array('fbclid' => "\xE0\xA4"),
            []
        );
        $this->assertNull($builder->getFbc());

        $builder->processRequest(
            'walmart.com',
            [],
            [],
            'https://walmart.com/?fbclid=%E0%A4&fbclid=B'
        );
        $this->assertNull($builder->getFbc());
    }

    public function testUndecodableFirstFbcCookieStillWins()
    {
        // Kept raw, as Client JS reads it; the second cookie must not win.
        $builder = new ParamBuilder();
        $builder->processRequestFromContext(array(
            'HTTP_HOST' => 'walmart.com',
            'HTTP_COOKIE' => '_fbc=fb.1.123.A%E0; _fbc=fb.1.123.BBB',
        ));
        $this->assertStringStartsWith('fb.1.123.A%E0.', $builder->getFbc());

        // Already urldecoded by PHP (`$_COOKIE`): invalid UTF-8 is rejected.
        $builder = new ParamBuilder();
        $builder->processRequest(
            'walmart.com',
            [],
            array('_fbc' => "fb.1.123.A\xE0")
        );
        $this->assertNull($builder->getFbc());
        $builder->processRequest('walmart.com', [], array('_fbc' => ['x']));
        $this->assertNull($builder->getFbc());
    }

    public function testMalformedFirstFbpDoesNotReplaceTheValidOne()
    {
        $valid = 'fb.1.1700000000000.987654321.'.$this->appendix_no_change;
        $builder = new ParamBuilder();
        $cookies = $builder->processRequestFromContext(array(
            'HTTP_HOST' => 'walmart.com',
            'HTTP_COOKIE' => '_fbp=fb.1.123.456.AQYBAQIAX; _fbp='.$valid,
        ));
        $this->assertSame($valid, $builder->getFbp());
        foreach ($cookies as $cookie) {
            $this->assertNotSame('_fbp', $cookie->name);
        }

        // Only when no `_fbp` is well-formed is a new one minted.
        $builder->processRequestFromContext(array(
            'HTTP_HOST' => 'walmart.com',
            'HTTP_COOKIE' => '_fbp=fb.1.123.456.AQYBAQIAX; _fbp=junk',
        ));
        $this->assertStringEndsWith(
            '.'.$this->appendix_net_new,
            $builder->getFbp()
        );
    }

    public function testFbclidZeroIsAccepted()
    {
        $builder = new ParamBuilder();
        $builder->processRequest('walmart.com', array('fbclid' => '0'), []);
        $this->assertStringEndsWith(
            '.0.'.$this->appendix_net_new,
            $builder->getFbc()
        );
    }

    public function testCookiesWithUnknownShortAppendixAreRejected()
    {
        foreach (array('zz', 'AAAAAAA', 'AAAAAAAAA') as $appendix) {
            $builder = new ParamBuilder();
            $builder->processRequest(
                'walmart.com',
                [],
                array('_fbc' => 'fb.1.123.abc.'.$appendix)
            );
            $this->assertNull($builder->getFbc(), $appendix);
        }
    }

    // Arrays passed straight to processRequest count by their first value.
    public function testProcessRequestWithArrayHeaders()
    {
        $builder = new ParamBuilder();
        $builder->processRequest(
            ['shop.example.com', 'other.test'],
            [],
            [],
            ['https://r.com/?fbclid=REF', 'https://x.com/?fbclid=X'],
            ['203.0.113.9, 10.0.0.1', '198.51.100.1']
        );
        $this->assertSame(
            1,
            preg_match('/^fb\.1\.\d+\.REF\./', $builder->getFbc())
        );
        $this->assertStringStartsWith(
            'https://r.com/?fbclid=REF.',
            $builder->getReferrerUrl()
        );
        $this->assertStringStartsWith(
            '203.0.113.9.',
            $builder->getClientIpAddress()
        );
        $this->assertSame(
            'example.com',
            $builder->getCookiesToSet()[0]->domain
        );

        $builder = new ParamBuilder();
        $builder->processRequest([null], [], [], [['x']], [5]);
        $this->assertNull($builder->getReferrerUrl());
        $this->assertNull($builder->getFbc());
    }

    // Client JS takes the first `fbclid` after any `?`, `#` or `&`.
    public function testRefererClickIdIsReadAsClientJsReadsIt()
    {
        $cases = [
            ['https://x.com/#/p?fbclid=HASH', 'HASH'],
            ['https://x.com/?a=1#/p?fbclid=HASH', 'HASH'],
            ['https://x.com/?a=1#fbclid=HASH', 'HASH'],
            ['https://x.com/?fbclid=Q#/p?fbclid=HASH', 'Q'],
            ['https://x.com/?a=1?fbclid=Q', 'Q'],
            ['https://x.com/#/p?fbclid=', null],
            ['https://x.com/?fbclid=#/p?fbclid=HASH', null],
            ['https://x.com/?fbclidx=1#fbclid=HASH', 'HASH'],
            ['https://x.com/#/p?xfbclid=HASH', null],
            ['https://x.com:bad/?fbclid=Q', 'Q'],
        ];
        foreach ($cases as [$referer, $click_id]) {
            $builder = new ParamBuilder();
            $builder->processRequest('x.com', [], [], $referer);
            if ($click_id === null) {
                $this->assertNull($builder->getFbc(), $referer);
            } else {
                $this->assertStringEndsWith(
                    ".$click_id.".$this->appendix_net_new,
                    (string) $builder->getFbc(),
                    $referer
                );
            }
        }
    }

    public function testLongRefererIsReadInLinearTime()
    {
        $referers = [
            'https://x.com/' . str_repeat('?', 65536) . 'fbclid=Q',
            'https://x.com/' . str_repeat('?=', 32768) . '&fbclid=Q',
        ];
        foreach ($referers as $referer) {
            $memory = memory_get_usage();
            $start = microtime(true);
            $builder = new ParamBuilder();
            $builder->processRequest('x.com', [], [], $referer);
            $this->assertLessThan(1.0, microtime(true) - $start);
            $this->assertLessThan(
                8 * 1024 * 1024,
                memory_get_peak_usage() - $memory
            );
            $this->assertStringEndsWith(
                '.Q.'.$this->appendix_net_new,
                $builder->getFbc()
            );
        }
    }
}
