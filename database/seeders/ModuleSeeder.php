<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\Module;
use Illuminate\Database\Seeder;

class ModuleSeeder extends Seeder
{
    public function run(): void
    {
        $admin = UserRole::Admin->value;
        $staff = UserRole::Staff->value;
        $agent = UserRole::Agent->value;
        $vendor = UserRole::Vendor->value; // stand-in for the old "Advisor" role, which isn't in the enum

        $modules = [
            ['key' => 'clients', 'label' => 'Clients', 'description' => 'Client records and KYC status.', 'route_name' => 'admin.clients.index', 'roles' => [$admin, $staff, $agent]],
            ['key' => 'advisors', 'label' => 'Advisors', 'description' => 'Advisor accounts.', 'route_name' => 'admin.advisors.index', 'roles' => [$admin, $agent]],
            ['key' => 'packages', 'label' => 'Packages', 'description' => 'The service catalog and pricing.', 'route_name' => 'admin.packages.index', 'roles' => [$admin, $agent]],
            ['key' => 'engagements', 'label' => 'Engagements', 'description' => 'Registrations in progress.', 'route_name' => 'admin.engagements.index', 'roles' => [$admin, $staff, $agent, $vendor]],
            ['key' => 'documents', 'label' => 'Documents', 'description' => 'Uploaded documents awaiting review.', 'route_name' => 'admin.documents.index', 'roles' => [$admin, $staff, $vendor]],
            ['key' => 'payments', 'label' => 'Payments', 'description' => 'Payment history and bank-transfer confirmation.', 'route_name' => 'admin.payments.index', 'roles' => [$admin, $staff]],
            ['key' => 'compliance-obligations', 'label' => 'Compliance Obligations', 'description' => "What's due, overdue, or upcoming.", 'route_name' => 'admin.compliance-obligations.index', 'roles' => [$admin, $staff, $vendor]],
            ['key' => 'cac-name-searches', 'label' => 'CAC Name Searches', 'description' => 'Business-name availability checks run through the public search tool.', 'route_name' => 'admin.cac-name-searches.index', 'roles' => [$admin, $staff, $agent]],
            ['key' => 'domain-name-searches', 'label' => 'Domain Name Searches', 'description' => 'Domain availability checks run from the client order wizard.', 'route_name' => 'admin.domain-name-searches.index', 'roles' => [$admin, $staff, $agent]],
            ['key' => 'branding-orders', 'label' => 'Branding Orders', 'description' => 'Logo / brand-kit orders.', 'route_name' => 'admin.branding-orders.index', 'roles' => [$admin, $agent]],
            ['key' => 'locations', 'label' => 'Locations', 'description' => 'Physical addresses for virtual address orders.', 'route_name' => 'admin.locations.index', 'roles' => [$admin, $staff]],
            ['key' => 'virtual-address', 'label' => 'Virtual Address Orders', 'description' => 'Virtual address subscriptions.', 'route_name' => 'admin.virtual-address.index', 'roles' => [$admin, $agent, $vendor]],
            ['key' => 'digital-marketing', 'label' => 'Digital Marketing Orders', 'description' => 'Digital marketing engagements.', 'route_name' => 'admin.digital-marketing.index', 'roles' => [$admin, $agent]],
            ['key' => 'users', 'label' => 'Users', 'description' => 'User accounts and role assignment.', 'route_name' => 'admin.users.index', 'roles' => [$admin]],
            ['key' => 'service-orders', 'label' => 'Service Orders', 'description' => 'A la carte service purchases outside of packages.', 'route_name' => 'admin.service-orders.index', 'roles' => [$admin, $agent, $vendor]],
            ['key' => 'advisor-chat', 'label' => 'Client Messages', 'description' => 'Chat with your assigned clients.', 'route_name' => 'admin.advisor-chat.index', 'roles' => [$agent]],
            ['key' => 'guest-chat', 'label' => 'Website Visitor Chats', 'description' => 'Live chat with website visitors.', 'route_name' => 'admin.guest-chat.index', 'roles' => [$agent]],
        ];

        foreach ($modules as $module) {
            Module::updateOrCreate(['key' => $module['key']], $module);
        }
    }
}