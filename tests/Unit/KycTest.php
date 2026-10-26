<?php

use App\Support\Kyc;

it('recognises the usual TIN shapes and flags the rest as unusual', function () {
    expect(Kyc::tinFormat('1234567890'))->toMatchArray(['ok' => true, 'kind' => 'JTB (10 digits)'])
        ->and(Kyc::tinFormat('12345678-0001'))->toMatchArray(['ok' => true, 'kind' => 'FIRS (8-4)'])
        ->and(Kyc::tinFormat('123456780001'))->toMatchArray(['ok' => true, 'kind' => 'FIRS (12 digits)'])
        ->and(Kyc::tinFormat('12345678901')['ok'])->toBeTrue()
        ->and(Kyc::tinFormat('12AB')['ok'])->toBeFalse()
        ->and(Kyc::tinFormat(' 1234 567 890 ')['kind'])->toBe('JTB (10 digits)');
});

it('requires BVN and NIN to be exactly 11 digits', function () {
    expect(Kyc::hasValidShape('bvn', '22222222226'))->toBeTrue()
        ->and(Kyc::hasValidShape('nin', '2222222222'))->toBeFalse()
        ->and(Kyc::hasValidShape('nin', '2222222222a'))->toBeFalse()
        ->and(Kyc::normalise('bvn', '222 2222-2226'))->toBe('22222222226');
});

it('masks all but the last four characters', function () {
    expect(Kyc::mask('22222222226'))->toBe('*******2226')
        ->and(Kyc::mask('123'))->toBe('***')
        ->and(Kyc::maskPhone('0801 234 5678'))->toBe('*******5678')
        ->and(Kyc::maskPhone(null))->toBeNull();
});

it('compares names regardless of order, case, accents and middle names', function () {
    expect(Kyc::namesMatch('Ada Obi', 'OBI ADA CHINWE'))->toBeTrue()
        ->and(Kyc::namesMatch('Ada Obi', 'Ada Okafor'))->toBeFalse()
        ->and(Kyc::namesMatch('Ọlá Adé', 'Ola Ade'))->toBeTrue()
        ->and(Kyc::namesMatch('', 'Ada Obi'))->toBeNull()
        ->and(Kyc::matchName('Ada', 'Obi', ['first_name' => 'ADA', 'middle_name' => 'C', 'last_name' => 'OBI']))->toBeTrue();
});

it('compares dates across the formats providers use', function () {
    expect(Kyc::matchDob('1990-04-23', '23-Apr-1990'))->toBeTrue()
        ->and(Kyc::matchDob('23/04/1990', '1990-04-23'))->toBeTrue()
        ->and(Kyc::matchDob('1990-04-24', '1990-04-23'))->toBeFalse()
        ->and(Kyc::matchDob('', '1990-04-23'))->toBeNull()
        ->and(Kyc::matchDob('nonsense', '1990-04-23'))->toBeNull()
        ->and(Kyc::parseDate('31/02/1990'))->toBeNull();
});

it('scrubs images and biometrics out of provider payloads, at any depth', function () {
    $clean = Kyc::scrub([
        'firstName' => 'Ada',
        'image' => 'base64...',
        'data' => ['photo' => 'x', 'Signature' => 'y', 'lastName' => 'Obi', 'faceBase64' => 'z'],
    ]);

    expect($clean)->toBe(['firstName' => 'Ada', 'data' => ['lastName' => 'Obi']]);
});
