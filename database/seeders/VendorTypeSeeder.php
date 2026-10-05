<?php

namespace Database\Seeders;

use App\Models\VendorType;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class VendorTypeSeeder extends Seeder
{
    /**
     * Backs vendors.service_type — what kind of work this vendor is
     * engaged to do (distinct from vendors.category, its business
     * classification — see VendorCategorySeeder).
     */
    public function run(): void
    {
        $types = [
            'Graphic Design',
            'Printing & Branding Materials',
            'Web Development',
            'Digital Marketing',
            'Photography & Videography',
            'Courier & Logistics',
            'Legal Consultancy',
            'Accounting & Bookkeeping',
            'IT Support & Infrastructure',
            'Office Supplies',
            'Business Consulting',
            'Notary & Documentation Services',
        ];

        foreach ($types as $index => $name) {
            VendorType::updateOrCreate(
                ['slug' => Str::slug($name)],
                ['name' => $name, 'sort_order' => $index, 'is_active' => true]
            );
        }
    }
}
