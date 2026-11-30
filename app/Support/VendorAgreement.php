<?php

namespace App\Support;

use App\Models\VendorAgreementVersion;
use Illuminate\Support\Facades\Cache;
use Throwable;

/**
 * The partnership agreement a vendor accepts at step 3 of onboarding
 * (service standards, commercial terms, confidentiality, partnership).
 *
 * The wording is edited by an admin under Admin > Vendors > Partnership
 * agreement and stored in vendor_agreement_versions: the newest row is the
 * agreement in force. Vendors store the version string they accepted
 * (vendors.agreement_version); Vendor::agreementIsOutdated() flags anyone
 * whose version differs from the current one, which is how "publish as a new
 * version" makes every vendor accept the changes again.
 *
 * DEFAULT_* is only a fallback for an install that has not run the migration
 * that seeds the table.
 *
 * DRAFT WORDING — have it reviewed by counsel before go-live.
 */
class VendorAgreement
{
    public const DEFAULT_VERSION = '2026-11-v1';

    private const CACHE_KEY = 'vendor-agreement:current:v1';

    /** The agreement in force: ['version' => string, 'clauses' => array<int, array{title: string, body: string}>]. */
    public static function current(): array
    {
        try {
            return Cache::remember(self::CACHE_KEY, 3600, function () {
                $row = VendorAgreementVersion::query()->latest('id')->first();

                return $row
                    ? ['version' => $row->version, 'clauses' => $row->clauses]
                    : ['version' => self::DEFAULT_VERSION, 'clauses' => self::defaultClauses()];
            });
        } catch (Throwable) {
            return ['version' => self::DEFAULT_VERSION, 'clauses' => self::defaultClauses()];
        }
    }

    public static function version(): string
    {
        return self::current()['version'];
    }

    /**
     * @return array<int, array{title: string, body: string}>
     */
    public static function clauses(): array
    {
        return self::current()['clauses'];
    }

    public static function flush(): void
    {
        Cache::forget(self::CACHE_KEY);
    }

    /**
     * @return array<int, array{title: string, body: string}>
     */
    public static function defaultClauses(): array
    {
        return [
            [
                'title' => 'Service standards',
                'body' => 'You will deliver each assigned job with professional care and skill, within the scope and timeline you accepted for that job. You will keep DASformation informed of progress, raise problems early, and provide the documentation the job calls for. Work that does not meet the agreed scope may be returned for correction.',
            ],
            [
                'title' => 'Commercial terms',
                'body' => 'Your fee for each job is the invoice you submit and DASformation approves. Payment is made to the account on your profile in line with the payment terms agreed with you, once DASformation has verified the work is complete. You will not charge clients directly for work assigned through DASformation.',
            ],
            [
                'title' => 'Confidentiality',
                'body' => 'Client information, documents and instructions you receive through DASformation are confidential. You will use them only to deliver the assigned job, will not share them with anyone who does not need them, and will return or delete them when the job is closed.',
            ],
            [
                'title' => 'Partnership terms',
                'body' => 'You work with DASformation as an independent professional, not as an employee. DASformation chooses which approved vendor receives each job and you may accept or decline an assignment. Either party may end the partnership with written notice, and DASformation may suspend your eligibility for new assignments while a concern is resolved.',
            ],
        ];
    }
}
