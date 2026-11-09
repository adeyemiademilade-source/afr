<?php

namespace App\Support;

/**
 * The partnership agreement a vendor accepts at step 3 of onboarding
 * (service standards, commercial terms, confidentiality, partnership).
 *
 * DRAFT WORDING — have it reviewed by counsel before go-live. Bump VERSION
 * whenever the text changes in a way vendors should re-accept: vendors store
 * the version they accepted (vendors.agreement_version), and
 * Vendor::agreementIsOutdated() flags anyone on an older one.
 */
class VendorAgreement
{
    public const VERSION = '2026-11-v1';

    /**
     * @return array<int, array{title: string, body: string}>
     */
    public static function clauses(): array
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
