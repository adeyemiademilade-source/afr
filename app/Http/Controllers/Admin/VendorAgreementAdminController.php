<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Vendor;
use App\Models\VendorAgreementVersion;
use App\Support\VendorAgreement;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Admin > Vendors > Partnership agreement — edit the agreement vendors accept
 * at step 3 of onboarding (the vendor side is VendorAgreementController).
 *
 * Every edit is either:
 *   - "minor":  fix the wording of the version in force in place (typos,
 *               formatting). The version string is unchanged, so vendors who
 *               already accepted stay accepted.
 *   - "new":    publish a new version. Vendors who accepted an earlier one
 *               become "outdated" and are asked to accept again (profile
 *               banner, dashboard, admin attention counts). The earlier
 *               version's wording is kept, so there is always a record of
 *               what each vendor agreed to.
 *
 * Admin only — these are the legal terms (routes/admin.php).
 *
 * Routes:
 *   GET admin/vendor-agreement
 *   PUT admin/vendor-agreement
 */
class VendorAgreementAdminController extends Controller
{
    public const MAX_CLAUSES = 20;

    public function edit(): Response
    {
        $current = VendorAgreement::current();
        $version = $current['version'];

        $accepted = Vendor::query()->whereNotNull('agreement_accepted_at');

        return Inertia::render('admin/vendors/Agreement', [
            'current' => $current,
            'stats' => [
                'on_current' => (clone $accepted)->where('agreement_version', $version)->count(),
                'on_older' => (clone $accepted)->where(fn ($q) => $q->where('agreement_version', '!=', $version)->orWhereNull('agreement_version'))->count(),
            ],
            'history' => VendorAgreementVersion::query()
                ->with('author:id,name')
                ->latest('id')
                ->get()
                ->map(fn (VendorAgreementVersion $v) => [
                    'id' => $v->id,
                    'version' => $v->version,
                    'change_note' => $v->change_note,
                    'author' => $v->author?->name,
                    'created_at' => $v->created_at,
                    'clauses' => $v->clauses,
                    'accepted_by' => Vendor::where('agreement_version', $v->version)->whereNotNull('agreement_accepted_at')->count(),
                    'is_current' => $v->version === $version,
                ])
                ->values(),
            'maxClauses' => self::MAX_CLAUSES,
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'clauses' => ['required', 'array', 'min:1', 'max:'.self::MAX_CLAUSES],
            'clauses.*.title' => ['required', 'string', 'max:150'],
            'clauses.*.body' => ['required', 'string', 'max:5000'],
            'change_type' => ['required', Rule::in(['minor', 'new'])],
            'change_note' => ['nullable', 'required_if:change_type,new', 'string', 'max:500'],
        ], [
            'clauses.*.title.required' => 'Every clause needs a title.',
            'clauses.*.body.required' => 'Every clause needs some text.',
            'change_note.required_if' => 'Say briefly what changed — vendors see this when asked to accept again.',
        ]);

        $clauses = collect($validated['clauses'])
            ->map(fn (array $c) => ['title' => trim($c['title']), 'body' => trim($c['body'])])
            ->values()
            ->all();

        $current = VendorAgreementVersion::query()->latest('id')->first();

        if ($current && $current->clauses === $clauses) {
            throw ValidationException::withMessages(['clauses' => 'Nothing has changed from the current agreement.']);
        }

        if ($validated['change_type'] === 'minor' && $current) {
            $current->update(['clauses' => $clauses]);

            return back()->with('status', 'Agreement updated. The version is unchanged, so vendors who accepted it stay accepted.');
        }

        $newVersion = DB::transaction(function () use ($clauses, $validated, $request) {
            return VendorAgreementVersion::create([
                'version' => $this->nextVersion(),
                'clauses' => $clauses,
                'change_note' => $validated['change_note'] ?? null,
                'created_by' => $request->user()->id,
            ]);
        });

        $reaccept = Vendor::query()
            ->whereNotNull('agreement_accepted_at')
            ->where(fn ($q) => $q->where('agreement_version', '!=', $newVersion->version)->orWhereNull('agreement_version'))
            ->count();

        return back()->with('status', $reaccept > 0
            ? "New version {$newVersion->version} published. {$reaccept} vendor".($reaccept === 1 ? '' : 's').' will be asked to accept it again.'
            : "New version {$newVersion->version} published.");
    }

    /** e.g. 2026-11-v3 — year-month plus a running number, never reused. */
    private function nextVersion(): string
    {
        $prefix = now()->format('Y-m');
        $n = VendorAgreementVersion::query()->count() + 1;

        while (VendorAgreementVersion::where('version', "{$prefix}-v{$n}")->exists()) {
            $n++;
        }

        return "{$prefix}-v{$n}";
    }
}
