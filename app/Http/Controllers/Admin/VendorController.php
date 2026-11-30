<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\BrandingOrder;
use App\Models\DigitalMarketingOrder;
use App\Models\Engagement;
use App\Models\JobAssignment;
use App\Models\ServiceOrder;
use App\Models\User;
use App\Models\Vendor;
use App\Models\ServiceType;
use App\Models\VendorCategory;
use App\Models\VendorDocument;
use App\Models\VendorPayment; 
use App\Models\VendorType;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;  
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response; 

class VendorController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/vendors/Index', [
            'vendors' => \App\Support\Attention::flag(Vendor::with(['user:id,name,email', 'verifiedBy:id,name'])->orderBy('name')->get()),
            // Users eligible to link: role 'vendor' AND not already linked
            // to a different vendor record (a user should only ever map
            // to one vendor profile). Includes the currently-linked user
            // for whichever vendor is being edited, via the whereDoesntHave
            // OR already-assigned-to-this-vendor logic on the frontend
            // instead — simplest to just send all unlinked vendor-role
            // users plus anyone already linked, and let the form show the
            // current value even if it's "in use" by the vendor being edited.
            'linkableUsers' => User::where('role', UserRole::Vendor->value)
                ->select('id', 'name', 'email', 'phone')
                ->orderBy('name')
                ->get(),
            // Picklists for the create/edit forms' category & service
            // type selects, instead of raw text input — see
            // VendorCategorySeeder/VendorTypeSeeder.
            'vendorCategories' => VendorCategory::where('is_active', true)->orderBy('sort_order')->pluck('name'),
            'vendorTypes' => VendorType::where('is_active', true)->orderBy('sort_order')->pluck('name'),
        ]);
    }

    /**
     * Full picture of a single vendor for admin: profile details,
     * every job they've been assigned (across all assignable modules
     * — engagements, service orders, branding/digital-marketing
     * orders), their invoice/quote history drawn from those same
     * assignments, the payments made against those invoices, and the
     * headline stats (approved invoice value, how much has actually
     * been disbursed, what's still outstanding, and how many of their
     * jobs have been completed). This is also where admin pays a
     * vendor and uploads the payment certificate/receipt — see
     * Admin\VendorPaymentController.
     * Service-order rows link back here directly (see
     * admin/service-orders/Show.tsx's vendor field).
     */
    public function show(Vendor $vendor): Response
    {
        $vendor->load(['user:id,name,email', 'verifiedBy:id,name', 'screenedBy:id,name', 'documents', 'serviceTypes']);

        $assignments = $vendor->jobAssignments()
            ->with(['payments' => fn ($q) => $q->with('paidBy:id,name')->latest('paid_at')])
            ->with(['assignable' => function ($morphTo) {
                $morphTo->constrain([
                    Engagement::class => fn ($q) => $q->select('id', 'reference', 'client_id')->with('client:id,name'),
                    ServiceOrder::class => fn ($q) => $q->select('id', 'reference', 'client_id', 'service_id')->with(['client:id,name', 'service:id,name']),
                    BrandingOrder::class => fn ($q) => $q->select('id', 'reference', 'client_id')->with('client:id,name'),
                    DigitalMarketingOrder::class => fn ($q) => $q->select('id', 'reference', 'client_id')->with('client:id,name'),
                ]);
            }])
            ->latest()
            ->get();

        $jobs = $assignments->map(fn (JobAssignment $a) => [
            'id' => $a->id,
            'status' => $a->status,
            'type_label' => $this->assignableTypeLabel($a->assignable_type),
            'reference' => $a->assignable?->reference,
            'client_name' => $a->assignable?->client?->name,
            'service_name' => $a->assignable instanceof ServiceOrder ? $a->assignable->service?->name : null,
            'quoted_amount' => $a->quoted_amount,
            'quote_status' => $a->quote_status,
            'quote_notes' => $a->quote_notes,
            'quote_lines' => $a->quote_lines ?? [],
            'quote_review_notes' => $a->quote_review_notes,
            'quoted_at' => $a->quoted_at,
            'quote_reviewed_at' => $a->quote_reviewed_at,
            'created_at' => $a->created_at,
            'completed_at' => $a->completed_at,
            // Disbursements recorded against this invoice — see
            // Admin\VendorPaymentController. amount_paid/outstanding are
            // computed here rather than in the page so the "Pay vendor"
            // form and the guard in VendorPaymentController::store agree
            // on the same number.
            'payments' => $a->payments->map(fn (VendorPayment $p) => [
                'id' => $p->id,
                'reference' => $p->reference,
                'amount' => $p->amount,
                'method' => $p->method,
                'transaction_ref' => $p->transaction_ref,
                'paid_at' => $p->paid_at,
                'note' => $p->note,
                'paid_by_name' => $p->paidBy?->name,
                'has_receipt' => (bool) $p->receipt_path,
                'receipt_original_name' => $p->receipt_original_name,
                'confirmation_status' => $p->confirmation_status,
                'confirmation_notes' => $p->confirmation_notes,
                'confirmed_at' => $p->confirmed_at,
            ])->values(),
            'amount_paid' => (float) $a->payments->sum('amount'),
            'outstanding' => $a->quote_status === 'approved'
                ? max(0, (float) $a->quoted_amount - (float) $a->payments->sum('amount'))
                : 0,
        ])->values();

        $stats = [
            'jobs_assigned' => $jobs->count(),
            'jobs_completed' => $jobs->where('status', 'completed')->count(),
            'invoices_pending_review' => $jobs->where('quote_status', 'submitted')->count(),
            // Only APPROVED invoices ever count as money owed — a
            // submitted-but-unreviewed or returned invoice isn't owed
            // yet, just a request.
            'total_approved' => $jobs->where('quote_status', 'approved')->sum('quoted_amount'),
            // What's actually gone out the door. Previously this was the
            // approved-invoice total, which conflated "agreed to pay"
            // with "paid" — now that payments are recorded explicitly
            // (VendorPayment), disbursed means disbursed.
            'total_disbursed' => $jobs->sum('amount_paid'),
            'outstanding' => $jobs->sum('outstanding'),
            'payments_awaiting_confirmation' => $jobs
                ->flatMap(fn ($j) => $j['payments'])
                ->where('confirmation_status', 'pending')
                ->count(),
            'payments_disputed' => $jobs
                ->flatMap(fn ($j) => $j['payments'])
                ->where('confirmation_status', 'disputed')
                ->count(),
        ];

        return Inertia::render('admin/vendors/Show', [
            // The relations loaded above ride along on the model; the
            // onboarding payload below is what the page actually renders
            // from, so keep the raw pivot rows and the vendor's IP out of it.
            'vendor' => $vendor->makeHidden(['service_types', 'documents', 'agreement_accepted_ip']),
            'jobs' => $jobs,
            'stats' => $stats,
            'onboarding' => $this->onboarding($vendor),
        ]);
    }

    /**
     * Everything the Onboarding card on admin/vendors/Show.tsx renders:
     * the step tracker, what is blocking activation, which actions are
     * valid right now (the page only shows those — the endpoints in
     * VendorOnboardingController re-check regardless), the picker for
     * service mapping, and the vendor's supporting documents.
     */
    private function onboarding(Vendor $vendor): array
    {
        $status = $vendor->verification_status;
        $mapped = $vendor->serviceTypes->keyBy('id');
        $approvedCount = $mapped->filter(fn ($t) => $t->pivot->approved_at)->count();

        $blockers = [];
        if ($status === Vendor::STATUS_UNDER_REVIEW) {
            if (! $vendor->screening_passed_at) {
                $blockers[] = 'Approve screening';
            }
            if (! $vendor->hasAcceptedAgreement()) {
                $blockers[] = $vendor->screening_passed_at
                    ? 'Waiting for the vendor to accept the partnership agreement'
                    : 'Vendor must accept the partnership agreement (after screening)';
            }
            if ($approvedCount === 0) {
                $blockers[] = 'Map to at least one service category';
            }
        }

        return [
            'steps' => $vendor->onboardingSteps(),
            'blockers' => $blockers,
            'can' => [
                'start_review' => $status === Vendor::STATUS_PENDING,
                'approve_screening' => $status === Vendor::STATUS_UNDER_REVIEW && ! $vendor->screening_passed_at,
                'request_changes' => in_array($status, [Vendor::STATUS_PENDING, Vendor::STATUS_UNDER_REVIEW], true),
                'activate' => $status === Vendor::STATUS_UNDER_REVIEW && $blockers === [],
                'suspend' => $status === Vendor::STATUS_ACTIVE,
                'reinstate' => $status === Vendor::STATUS_SUSPENDED,
                'map_services' => $status !== Vendor::STATUS_REJECTED,
            ],
            'screening' => [
                'passed_at' => $vendor->screening_passed_at,
                'by' => $vendor->screenedBy?->name,
            ],
            'agreement' => [
                'accepted_at' => $vendor->agreement_accepted_at,
                'version' => $vendor->agreement_version,
                'outdated' => $vendor->agreementIsOutdated(),
            ],
            'suspension' => [
                'at' => $vendor->suspended_at,
                'reason' => $vendor->suspension_reason,
            ],
            // Every active category, flagged with where this vendor stands
            // on it: requested at registration, approved, or neither.
            'service_types' => ServiceType::query()
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get()
                ->map(function (ServiceType $type) use ($mapped) {
                    $row = $mapped->get($type->id);

                    return [
                        'id' => $type->id,
                        'name' => $type->name,
                        'state' => $row ? ($row->pivot->approved_at ? 'approved' : 'requested') : null,
                    ];
                })
                ->values(),
            'documents' => $vendor->documents->map(fn (VendorDocument $d) => [
                'id' => $d->id,
                'name' => $d->original_filename,
                'size_bytes' => $d->size_bytes,
                'uploaded_at' => $d->created_at,
            ])->values(),
        ];
    }

    /**
     * Mirrors JobAssignmentController::ASSIGNABLE_TYPES the other way
     * around — a human label for whichever module a job came from.
     */
    private function assignableTypeLabel(string $assignableType): string
    {
        return match ($assignableType) {
            Engagement::class => 'Business Registration',
            ServiceOrder::class => 'Service Order',
            BrandingOrder::class => 'Branding Order',
            DigitalMarketingOrder::class => 'Digital Marketing Order',
            default => class_basename($assignableType),
        };
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'user_id' => ['nullable', 'exists:users,id', Rule::unique('vendors', 'user_id')],
            'name' => ['required', 'string', 'max:255'],
            'contact_name' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:20'],
            'address' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:255'],
            'service_type' => ['nullable', 'string', 'max:255'],
            'payment_term' => ['nullable', 'string', 'max:255'],
            // Payout details — same rules as the vendor's own profile
            // form (VendorProfileController::update), since either side
            // can enter them.
            'bank_name' => ['nullable', 'string', 'max:255'],
            'account_name' => ['nullable', 'string', 'max:255'],
            'account_number' => ['nullable', 'string', 'max:34', 'regex:/^[0-9]+$/'],
            'notes' => ['nullable', 'string'],
            'document' => ['nullable', 'file', 'max:10240', 'mimes:pdf,doc,docx,jpg,jpeg,png'], // 10 MB — CV/certification
        ]);

        if (collect(Vendor::BANK_FIELDS)->contains(fn ($field) => filled($validated[$field] ?? null))) {
            $validated['bank_details_updated_at'] = now();
        }

        if ($request->hasFile('document')) {
            $validated['document_path'] = $request->file('document')->store('vendor-documents', 'local');
            $validated['document_original_name'] = $request->file('document')->getClientOriginalName();
        }
        unset($validated['document']);

        Vendor::create($validated);

        return back();
    }

    public function update(Request $request, Vendor $vendor)
    {
        $validated = $request->validate([
            // Ignore this vendor's own current user_id when checking
            // uniqueness — otherwise saving the form without changing the
            // link would fail validation against itself.
            'user_id' => ['nullable', 'exists:users,id', Rule::unique('vendors', 'user_id')->ignore($vendor->id)],
            'name' => ['required', 'string', 'max:255'],
            'contact_name' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:20'],
            'address' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:255'],
            'service_type' => ['nullable', 'string', 'max:255'],
            'payment_term' => ['nullable', 'string', 'max:255'],
            // Payout details — same rules as the vendor's own profile
            // form (VendorProfileController::update), since either side
            // can enter them.
            'bank_name' => ['nullable', 'string', 'max:255'],
            'account_name' => ['nullable', 'string', 'max:255'],
            'account_number' => ['nullable', 'string', 'max:34', 'regex:/^[0-9]+$/'],
            'notes' => ['nullable', 'string'],
            'document' => ['nullable', 'file', 'max:10240', 'mimes:pdf,doc,docx,jpg,jpeg,png'], // 10 MB — CV/certification
            'is_active' => ['sometimes', 'boolean'],
        ]);

        // Same stamp the vendor's own form applies — whoever changed the
        // payout details, the vendor page shows when they last moved.
        if (collect(Vendor::BANK_FIELDS)->contains(fn ($field) => ($validated[$field] ?? null) !== $vendor->{$field})) {
            $validated['bank_details_updated_at'] = now();
        }

        if ($request->hasFile('document')) {
            // Replace, not accumulate — a vendor only holds one document at
            // a time, so drop the old file once the new one is safely
            // stored.
            if ($vendor->document_path) {
                Storage::disk('local')->delete($vendor->document_path);
            }
            $validated['document_path'] = $request->file('document')->store('vendor-documents', 'local');
            $validated['document_original_name'] = $request->file('document')->getClientOriginalName();
        }
        unset($validated['document']);

        $vendor->update($validated);

        return back();
    }

    public function destroy(Vendor $vendor)
    {
        if ($vendor->document_path) {
            Storage::disk('local')->delete($vendor->document_path);
        }

        $vendor->delete();

        return back();
    }

    /**
     * Flip is_active — same pattern as UserController::toggleStatus.
     * Kept as its own endpoint (rather than requiring the full update
     * payload) so the table's status icon can fire a single lightweight
     * request, matching the Users page.
     */
    public function toggleStatus(Vendor $vendor)
    {
        $vendor->update(['is_active' => ! $vendor->is_active]);

        return back();
    }

    /**
     * Streams the vendor's uploaded CV/certification back for
     * viewing/download — same disk + response pattern as
     * DocumentController::preview.
     */
    public function document(Vendor $vendor)
    {
        abort_unless($vendor->document_path, 404);

        return Storage::disk('local')->response(
            $vendor->document_path,
            $vendor->document_original_name
        );
    }

    /**
     * Provisions a brand-new vendor-role login for this vendor record and
     * links it immediately. Uses a random unusable password + Fortify's
     * existing password-reset email flow (already configured in
     * FortifyServiceProvider) so the vendor sets their own password,
     * rather than us generating/emailing one ourselves.
     */
    public function createLogin(Request $request, Vendor $vendor)
    {
        abort_if($vendor->user_id, 422, 'This vendor already has a linked account.');

        $validated = $request->validate([
            'email' => ['required', 'email', 'unique:users,email'],
            'name' => ['nullable', 'string', 'max:255'],
        ]);

        $user = User::create([
            'name' => $validated['name'] ?: ($vendor->contact_name ?: $vendor->name),
            'email' => $validated['email'],
            'password' => Str::random(32), // hashed via the model's cast; never used as-is
            'role' => UserRole::Vendor->value,
        ]);

        $vendor->update(['user_id' => $user->id]);

        Password::sendResetLink(['email' => $user->email]);

        return back()->with('status', "Login created — a password-setup email was sent to {$user->email}.");
    }

    /**
     * Sends the registration back to the vendor with feedback on what to
     * fix — shown on their own /admin/my-profile page. Only valid while it
     * is pending or under review (to take an ACTIVE vendor out of the
     * assignable pool use suspend instead); they'll need to resubmit and be
     * reviewed again.
     */
    public function reject(Request $request, Vendor $vendor)
    {
        abort_unless(
            in_array($vendor->verification_status, [Vendor::STATUS_PENDING, Vendor::STATUS_UNDER_REVIEW], true),
            422,
            'Changes can only be requested while a registration is pending or under review.'
        );

        $validated = $request->validate([
            'verification_notes' => ['required', 'string', 'max:2000'],
        ]);

        // Screening is voided too: whatever the vendor changes needs
        // checking again before they can be activated.
        $vendor->update([
            'verification_status' => Vendor::STATUS_REJECTED,
            'verification_notes' => $validated['verification_notes'],
            'under_review_at' => null,
            'screening_passed_at' => null,
            'screened_by' => null,
            'verified_at' => null,
            'verified_by' => null,
        ]);

        return back()->with('status', "{$vendor->name}'s profile sent back for changes.");
    }
}