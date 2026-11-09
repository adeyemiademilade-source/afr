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
        // No $agent variable in the company-wide modules below anymore —
        // same reasoning as $vendor already had: the advisor (agent)
        // role no longer gets any company-wide module. Its access is now
        // the always-on "My Cases" page (AdvisorCaseController, routed
        // outside the module system, correctly scoped to
        // $user->advisor->engagements()) plus the two communication
        // modules kept below (advisor-chat, guest-chat) — see
        // AdvisorCaseController's own docblock and
        // routes/admin.php's my-cases group for the redesign this
        // mirrors from the vendor portal.
        //
        // Previously $agent sat on nine of these (clients, advisors,
        // packages, engagements, cac/domain-name-searches,
        // hosting-services, branding-orders, virtual-address,
        // digital-marketing, service-orders) — full company-wide browse/
        // edit access to every client's case, not just their own. That's
        // exactly the gap the vendor role never had (see the vendor
        // comments below, written when this same trim was done for
        // vendor): an advisor could self-serve any client's engagement
        // instead of only ever working what admin explicitly assigned
        // them. Re-grant a specific module back to $agent at /admin/roles
        // if a real need shows up — but pair it with real per-advisor
        // ownership scoping in that controller first, the same condition
        // vendor's comments already impose.
        $agent = UserRole::Agent->value;

        $modules = [
            ['key' => 'clients', 'label' => 'Clients', 'description' => 'Client records and KYC status.', 'route_name' => 'admin.clients.index', 'roles' => [$admin, $staff]],
            ['key' => 'advisors', 'label' => 'Advisors', 'description' => 'Advisor accounts.', 'route_name' => 'admin.advisors.index', 'roles' => [$admin]],
            // Vendor company/contact records — deliberately admin-only.
            // Previously had no seeded row at all (module:vendors fell
            // through to the "module not found" branch of
            // EnsureModuleAccess, which happens to deny everyone but
            // admin) — seeded explicitly now so this is a visible,
            // intentional choice on /admin/roles rather than an accident
            // of a missing row. $vendor is deliberately excluded: a
            // vendor account managing other vendors' contact info (or
            // its own is_active flag) is not a legitimate use case.
            ['key' => 'vendors', 'label' => 'Vendors', 'description' => 'Vendor company and contact records.', 'route_name' => 'admin.vendors.index', 'roles' => [$admin]],
            ['key' => 'packages', 'label' => 'Packages', 'description' => 'The service catalog and pricing.', 'route_name' => 'admin.packages.index', 'roles' => [$admin]],
            // $vendor removed from the six modules below — these are
            // company-wide admin views (every client's engagements/
            // documents/orders, full CRUD, pricing data) with no
            // per-vendor scoping in their controllers. A vendor's own
            // work is already served by the always-on "My Jobs" page
            // (VendorJobController), which correctly scopes to
            // $user->vendor->jobAssignments(). See /admin/roles if a
            // vendor genuinely needs one of these back — but pair it
            // with real ownership scoping in the controller first.
            // ($agent removed for the same reason, in the same pass that
            // added the "My Cases" equivalent — see the note above.)
            ['key' => 'engagements', 'label' => 'Engagements', 'description' => 'Registrations in progress.', 'route_name' => 'admin.engagements.index', 'roles' => [$admin, $staff]],
            ['key' => 'documents', 'label' => 'Documents', 'description' => 'Uploaded documents awaiting review.', 'route_name' => 'admin.documents.index', 'roles' => [$admin, $staff]],
            ['key' => 'payments', 'label' => 'Payments', 'description' => 'Payment history and bank-transfer confirmation.', 'route_name' => 'admin.payments.index', 'roles' => [$admin, $staff]],
            ['key' => 'accounting', 'label' => 'Accounting', 'description' => 'Income, vendor payouts, expenses, profit & loss and the money ledger.', 'route_name' => 'admin.accounting.index', 'roles' => [$admin]],
            ['key' => 'compliance-obligations', 'label' => 'Compliance Obligations', 'description' => "What's due, overdue, or upcoming.", 'route_name' => 'admin.compliance-obligations.index', 'roles' => [$admin, $staff]],
            ['key' => 'cac-name-searches', 'label' => 'CAC Name Searches', 'description' => 'Business-name availability checks run through the public search tool.', 'route_name' => 'admin.cac-name-searches.index', 'roles' => [$admin, $staff]],
            // BVN / NIN / TIN checks. $agent is included on purpose: unlike the
            // company-wide modules above, KycVerificationController scopes an
            // advisor to the checks they ran themselves (and to their own
            // clients), which is the ownership scoping the note at the top of
            // this file asks for before granting a module to advisors.
            ['key' => 'kyc-verifications', 'label' => 'KYC Verification', 'description' => 'Check a BVN, NIN or TIN. Advisors see only the checks they ran.', 'route_name' => 'admin.kyc-verifications.index', 'roles' => [$admin, $staff, $agent]],
            ['key' => 'tickets', 'label' => 'Support Tickets', 'description' => 'Client support tickets sent to a department. Staff see their own departments\' tickets.', 'route_name' => 'admin.tickets.index', 'roles' => [$admin, $staff, $agent]],
            ['key' => 'domain-name-searches', 'label' => 'Domain Name Searches', 'description' => 'Domain availability checks run from the client order wizard.', 'route_name' => 'admin.domain-name-searches.index', 'roles' => [$admin, $staff]],
            ['key' => 'hosting-services', 'label' => 'Hosting Services', 'description' => 'Client hosting orders — plan, server, renewal date, status.', 'route_name' => 'admin.hosting-services.index', 'roles' => [$admin, $staff]],
            ['key' => 'branding-orders', 'label' => 'Branding Orders', 'description' => 'Logo / brand-kit orders.', 'route_name' => 'admin.branding-orders.index', 'roles' => [$admin]],
            ['key' => 'locations', 'label' => 'Locations', 'description' => 'Physical addresses for virtual address orders.', 'route_name' => 'admin.locations.index', 'roles' => [$admin, $staff]],
            ['key' => 'virtual-address', 'label' => 'Virtual Address Orders', 'description' => 'Virtual address subscriptions.', 'route_name' => 'admin.virtual-address.index', 'roles' => [$admin]],
            ['key' => 'digital-marketing', 'label' => 'Digital Marketing Orders', 'description' => 'Digital marketing engagements.', 'route_name' => 'admin.digital-marketing.index', 'roles' => [$admin]],
            ['key' => 'users', 'label' => 'Users', 'description' => 'User accounts and role assignment.', 'route_name' => 'admin.users.index', 'roles' => [$admin]],
            ['key' => 'service-orders', 'label' => 'Service Orders', 'description' => 'A la carte service purchases outside of packages.', 'route_name' => 'admin.service-orders.index', 'roles' => [$admin]],
            ['key' => 'quote-requests', 'label' => 'Quote Requests', 'description' => 'Custom quote requests submitted from the services marketplace on /packages.', 'route_name' => 'admin.quote-requests.index', 'roles' => [$admin, $staff]],
            ['key' => 'call-bookings', 'label' => 'Call Bookings', 'description' => '"Book a call" / "Speak to an advisor" requests submitted from across the marketing site.', 'route_name' => 'admin.call-bookings.index', 'roles' => [$admin, $staff]],
            ['key' => 'newsletter-subscribers', 'label' => 'Newsletter Subscribers', 'description' => 'Email signups from the "Get business tips in your inbox" footer card.', 'route_name' => 'admin.newsletter-subscribers.index', 'roles' => [$admin, $staff]],
            ['key' => 'business-enquiries', 'label' => 'Business Enquiries', 'description' => 'General enquiries submitted from the "Tell us about your business" form on the Contact page.', 'route_name' => 'admin.business-enquiries.index', 'roles' => [$admin, $staff]],
            // Communication tools — kept for $agent. This is the
            // advisor-portal equivalent of vendor's own kept access
            // (vendor has its own separate messaging under
            // VendorChatController, routed outside the module system,
            // same pattern as My Jobs/My Cases).
            ['key' => 'advisor-chat', 'label' => 'Client Messages', 'description' => 'Chat with your assigned clients.', 'route_name' => 'admin.advisor-chat.index', 'roles' => [$agent]],
            ['key' => 'guest-chat', 'label' => 'Website Visitor Chats', 'description' => 'Live chat with website visitors.', 'route_name' => 'admin.guest-chat.index', 'roles' => [$agent]],
            ['key' => 'pages', 'label' => 'Website Pages', 'description' => 'Content for every marketing page — home, about, services, team, blog, FAQs, and more.', 'route_name' => 'admin.pages.index', 'roles' => [$admin]],
            ['key' => 'articles', 'label' => 'Blog & Guides', 'description' => 'Blog posts, business guides, and document template articles shown on the Blog and Document Templates pages.', 'route_name' => 'admin.articles.index', 'roles' => [$admin]],
        ];

        foreach ($modules as $module) {
            Module::updateOrCreate(['key' => $module['key']], $module);
        }
    }
}
