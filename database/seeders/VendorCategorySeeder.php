<?php

namespace Database\Seeders;

use App\Models\VendorCategory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class VendorCategorySeeder extends Seeder
{
    /**
     * Backs vendors.category — this vendor's own business classification
     * (distinct from vendors.service_type, what they're engaged to do
     * for us — see VendorTypeSeeder).
     */
    public function run(): void
    {
        $categories = [
            'Freelancer',
            'Registered Business',
            'Agency',
            'Consultancy',
            'Corporate Partner',
            'Government / Regulatory Body',
            'Non-Profit / NGO',
        ];

        foreach ($categories as $index => $name) {
            VendorCategory::updateOrCreate(
                ['slug' => Str::slug($name)],
                ['name' => $name, 'sort_order' => $index, 'is_active' => true]
            );
        }
    }
}
