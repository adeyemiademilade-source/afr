<?php

namespace App\Http\Controllers\Concerns;

use App\Enums\UserRole;
use App\Models\JobAssignment;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

/**
 * Defense-in-depth for controllers that are meant for internal roles
 * (admin/staff/agent) but are only gated by `module:` middleware —
 * which checks "does this role have this module" and nothing else. If
 * a vendor's access to one of these modules is ever mistakenly restored
 * (see ModuleSeeder's comments on why vendor was removed), these guards
 * stop a vendor account from creating/deleting arbitrary records or
 * reaching ones outside their own assigned work — independent of
 * whatever the module gate currently allows.
 *
 * For every other role, both methods are a no-op: this only ever
 * tightens the vendor case, never changes behavior for admin/staff/agent.
 */
trait GuardsVendorMutations
{
    /**
     * Blocks vendor accounts from actions that are inherently
     * admin/staff decisions regardless of ownership — creating,
     * deleting, reassigning an advisor, approving/rejecting a document,
     * etc. A vendor doing a job updates their own JobAssignment's
     * progress via VendorJobController; they never touch the underlying
     * business record directly.
     */
    protected function denyVendor(): void
    {
        abort_if(Auth::user()?->hasRole(UserRole::Vendor->value), 403);
    }

    /**
     * For actions that could legitimately relate to a vendor's own
     * assigned work, allow it only if a JobAssignment actually links
     * this vendor to this exact record. Any non-vendor role passes
     * through unchecked.
     */
    protected function assertVendorOwnsRecord(Model $record): void
    {
        $user = Auth::user();

        if (! $user || ! $user->hasRole(UserRole::Vendor->value)) {
            return;
        }

        $vendor = $user->vendor;

        $owns = $vendor && JobAssignment::where('vendor_id', $vendor->id)
            ->where('assignable_type', get_class($record))
            ->where('assignable_id', $record->getKey())
            ->exists();

        abort_unless($owns, 403);
    }

    protected function isVendor(): bool
    {
        return (bool) Auth::user()?->hasRole(UserRole::Vendor->value);
    }

    /**
     * Ownership alone (assertVendorOwnsRecord) only proves the record is
     * this vendor's job — it doesn't mean every field on that record is
     * theirs to change. Billing (amount/paid) and staffing (advisor_id)
     * fields stay admin/staff-only even on a vendor's own job; strip
     * them from an already-validated payload before it's applied.
     */
    protected function stripVendorRestrictedFields(array $validated, array $keys): array
    {
        if ($this->isVendor()) {
            foreach ($keys as $key) {
                unset($validated[$key]);
            }
        }

        return $validated;
    }
}
