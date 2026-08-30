<?php

namespace Database\Seeders;

use App\Models\DomainTldPrice;
use Illuminate\Database\Seeder;

class DomainTldPriceSeeder extends Seeder
{
    /**
     * Standard (non-premium) registration price per TLD, replacing the
     * ServiceSeeder placeholder figures from the first pass at this.
     *
     * .ng-family rows (com.ng/ng/org.ng/net.ng/name.ng) come from NiRA's
     * own Feb 2025 wholesale price review — ₦7,000 for third-level
     * (com.ng/org.ng/net.ng/name.ng) and ₦15,000 for second-level (ng)
     * — which is what SmartWeb itself charges, still in effect as of
     * mid-2026. That review also covers sch.ng/i.ng/mobi.ng, which
     * aren't seeded here since nothing in ServiceSeeder/PackageSeeder
     * references them yet; add rows the same way if that changes.
     *
     * The com/net/org/co gTLD rows are Namecheap's own published 2026
     * registration rates converted at a rough ₦1,350/$1 and rounded —
     * NOT this business's resale price. Namecheap's own figure already
     * has their retail margin baked in; whether to mark it up further,
     * and at what FX rate to actually bill (exchange rates move daily,
     * this doesn't), is a pricing/finance call this seeder can't make.
     *
     * None of this is a live feed — it's a one-time snapshot to replace
     * guesses with real published rates. Whoever owns pricing should
     * still confirm these (and set a review cadence, since both NiRA and
     * Namecheap have raised prices before) rather than treat this as
     * the source of truth going forward — that's what the admin-editable
     * DomainTldPrice table itself is for.
     */
    public function run(): void
    {
        $tlds = [
            ['tld' => 'com.ng', 'label' => '.com.ng', 'price' => 7000, 'sort_order' => 1],
            ['tld' => 'ng', 'label' => '.ng', 'price' => 15000, 'sort_order' => 2],
            ['tld' => 'org.ng', 'label' => '.org.ng', 'price' => 7000, 'sort_order' => 3],
            ['tld' => 'net.ng', 'label' => '.net.ng', 'price' => 7000, 'sort_order' => 4],
            ['tld' => 'name.ng', 'label' => '.name.ng', 'price' => 7000, 'sort_order' => 5],
            ['tld' => 'com', 'label' => '.com', 'price' => 19000, 'sort_order' => 6],
            ['tld' => 'net', 'label' => '.net', 'price' => 21500, 'sort_order' => 7],
            ['tld' => 'org', 'label' => '.org', 'price' => 20000, 'sort_order' => 8],
            ['tld' => 'co', 'label' => '.co', 'price' => 47000, 'sort_order' => 9],
        ];

        foreach ($tlds as $tld) {
            DomainTldPrice::query()->updateOrCreate(
                ['tld' => $tld['tld']],
                ['label' => $tld['label'], 'price' => $tld['price'], 'active' => true, 'sort_order' => $tld['sort_order']]
            );
        }
    }
}
