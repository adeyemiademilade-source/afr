<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Vendor;
use App\Models\VendorCategory;
use App\Models\VendorType;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Lets a vendor complete their OWN vendor record — business name,
 * contact details, address, phone, CV/certification — instead of admin
 * entering it on their behalf via the full admin/vendors CRUD (which
 * vendor no longer has access to at all, see ModuleSeeder). Saving a
 * change to any of the fields verification actually depends on —
 * contact_name/email/phone/address or the CV/certification file —
 * resets verification_status to 'pending', so admin reviews it at
 * /admin/vendors before the vendor can be assigned any work (see
 * JobAssignmentController::store's verification guard). Editing
 * anything else (name, category, service_type) doesn't touch
 * verification at all — an already-verified, actively-working vendor
 * shouldn't drop out of the assignable pool over a label change.
 *
 * Every vendor-role user is guaranteed to already have a linked Vendor
 * row by the time they can log in — VendorController::createLogin only
 * ever creates the User account FROM an existing Vendor record, never
 * the other way around — so $request->user()->vendor is never null in
 * practice. The abort_if guards below are defensive, matching the same
 * pattern VendorJobController already uses.
 *
 * Routes (routes/admin.php, role:vendor):
 *   GET  my-profile
 *   POST my-profile
 */
class VendorProfileController extends Controller
{
    /**
     * Fields whose accuracy verification is actually vouching for.
     * Editing any of these (or uploading a new document — checked
     * separately in update(), since it isn't a plain column compare)
     * re-opens review.
     */
    private const VERIFICATION_SENSITIVE_FIELDS = ['contact_name', 'email', 'phone', 'address'];

    public function edit(Request $request): Response
    {
        $vendor = $request->user()->vendor;

        abort_if(! $vendor, 403, 'No vendor profile is linked to this account.');

        return Inertia::render('admin/dashboards/vendor-profile', [
            'vendor' => [
                'name' => $vendor->name,
                'contact_name' => $vendor->contact_name,
                'email' => $vendor->email,
                'phone' => $vendor->phone,
                'address' => $vendor->address,
                'category' => $vendor->category,
                'service_type' => $vendor->service_type,
                'bank_name' => $vendor->bank_name,
                'account_name' => $vendor->account_name,
                'account_number' => $vendor->account_number,
                'bank_details_updated_at' => $vendor->bank_details_updated_at,
                'document_original_name' => $vendor->document_original_name,
                'verification_status' => $vendor->verification_status,
                'verification_notes' => $vendor->verification_notes,
                'profile_submitted_at' => $vendor->profile_submitted_at,
                'verified_at' => $vendor->verified_at,
            ],
            // Picklists for the category & service type selects — see
            // VendorCategorySeeder/VendorTypeSeeder.
            'vendorCategories' => VendorCategory::where('is_active', true)->orderBy('sort_order')->pluck('name'),
            'vendorTypes' => VendorType::where('is_active', true)->orderBy('sort_order')->pluck('name'),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $vendor = $request->user()->vendor;

        abort_if(! $vendor, 403, 'No vendor profile is linked to this account.');

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'contact_name' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:500'],
            'category' => ['nullable', 'string', 'max:255'],
            'service_type' => ['nullable', 'string', 'max:255'],
            // Payout details. account_number stays a string (NUBANs can
            // lead with a zero) but is digits-only — a typo'd letter here
            // means money goes nowhere.
            'bank_name' => ['nullable', 'string', 'max:255'],
            'account_name' => ['nullable', 'string', 'max:255'],
            'account_number' => ['nullable', 'string', 'max:34', 'regex:/^[0-9]+$/'],
            'document' => ['nullable', 'file', 'max:10240', 'mimes:pdf,doc,docx,jpg,jpeg,png'],
        ]);

        // Compare BEFORE applying the new values — this is what decides
        // whether verification resets, so it has to run against what's
        // currently stored, not what we're about to write.
        $changedSensitiveField = collect(self::VERIFICATION_SENSITIVE_FIELDS)
            ->contains(fn ($field) => ($validated[$field] ?? null) !== $vendor->{$field});
        $changedDocument = $request->hasFile('document');

        // Bank changes are stamped rather than sent back for review —
        // see the migration's comment on bank_details_updated_at for why
        // this deliberately doesn't reset verification_status.
        $changedBankDetails = collect(Vendor::BANK_FIELDS)
            ->contains(fn ($field) => ($validated[$field] ?? null) !== $vendor->{$field});

        if ($changedBankDetails) {
            $validated['bank_details_updated_at'] = now();
        }

        if ($changedDocument) {
            if ($vendor->document_path) {
                Storage::disk('local')->delete($vendor->document_path);
            }
            $validated['document_path'] = $request->file('document')->store('vendor-documents', 'local');
            $validated['document_original_name'] = $request->file('document')->getClientOriginalName();
        }
        unset($validated['document']);

        // Deliberately NOT vendor-editable here, even though they're
        // columns on the same row: is_active (admin-only enable/disable),
        // notes (admin's internal remarks about this vendor), payment_term
        // (a contract term admin sets, not the vendor unilaterally).
        // Bank details ARE vendor-editable — they're the vendor's own
        // account, and admin only needs to see them, not own them.

        if ($changedSensitiveField || $changedDocument) {
            $validated['verification_status'] = 'pending';
            $validated['verification_notes'] = null;
            $validated['profile_submitted_at'] = now();
            $validated['verified_at'] = null;
            $validated['verified_by'] = null;
        }

        $vendor->update($validated);

        return back()->with(
            'status',
            $changedSensitiveField || $changedDocument
                ? 'Profile saved and submitted for review.'
                : 'Profile saved.'
        );
    }
}
