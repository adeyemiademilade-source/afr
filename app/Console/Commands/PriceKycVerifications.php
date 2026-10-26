<?php

namespace App\Console\Commands;

use App\Models\KycVerification;
use App\Support\CacWallets;
use App\Support\Kyc;
use Illuminate\Console\Command;

class PriceKycVerifications extends Command
{
    protected $signature = 'kyc:price-existing';

    protected $description = 'Book past successful Interswitch BVN/NIN calls (not reused, not yet priced) at the price set in the admin settings, so they appear on the ledger and wallet.';

    public function handle(): int
    {
        $total = 0;

        foreach (['bvn', 'nin'] as $type) {
            $price = Kyc::callCost($type, KycVerification::STATUS_VERIFIED);

            if ($price === null) {
                $this->warn(strtoupper($type).': no price set in Admin → CAC name searches → Settings — skipped.');

                continue;
            }

            $count = KycVerification::query()
                ->where('type', $type)
                ->where('provider', KycVerification::PROVIDER_INTERSWITCH)
                ->where('status', KycVerification::STATUS_VERIFIED)
                ->where('reused', false)
                ->whereNull('cost')
                ->update(['cost' => $price]);

            $this->info(strtoupper($type).": priced {$count} check(s) at ₦".number_format($price, 2).'.');
            $total += $count;
        }

        if ($total > 0) {
            CacWallets::syncAll();
        }

        return self::SUCCESS;
    }
}
