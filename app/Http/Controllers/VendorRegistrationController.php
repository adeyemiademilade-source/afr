<?php

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Models\ServiceType;
use App\Models\User;
use App\Models\Vendor;
use App\Models\VendorDocument;
use App\Notifications\VendorProfileSubmittedNotification;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Step 1 of vendor onboarding — the public "Become a vendor" form.
 * Deliberately short (the workflow doc asks for that): who you are, how to
 * reach you, what you do and where, and the paperwork that proves it.
 * Bank details and the rest are collected later from the vendor's profile.
 *
 * Creates, in one go: a vendor-role login (so the vendor can come back to
 * see where they stand and to accept the agreement at step 3), the Vendor
 * record in status 'pending', the areas of expertise they picked (as
 * REQUESTED service categories — DASformation confirms them at step 4), and
 * the supporting documents.
 *
 * The new account goes through the same email verification as any other
 * (the portal sits behind 'verified'). A vendor in 'pending' can sign in and
 * see their status but cannot be assigned work — see Vendor::isAssignable().
 *
 * Routes (routes/web.php, guest only, throttled):
 *   GET  become-a-vendor
 *   POST become-a-vendor
 */
class VendorRegistrationController extends Controller
{
    public const MAX_DOCUMENTS = 5;

    public function create(): Response
    {
        return Inertia::render('vendor-register', [
            'serviceTypes' => ServiceType::query()
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get()
                ->map(fn (ServiceType $type) => ['id' => $type->id, 'name' => $type->name])
                ->values(),
            'maxDocuments' => self::MAX_DOCUMENTS,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'contact_name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['required', 'string', 'max:32'],
            'registration_number' => ['nullable', 'string', 'max:100'],
            'service_type_ids' => ['required', 'array', 'min:1'],
            'service_type_ids.*' => ['integer', 'distinct', 'exists:service_types,id'],
            'service_coverage' => ['required', 'string', 'max:255'],
            'qualifications' => ['required', 'string', 'max:3000'],
            'documents' => ['required', 'array', 'min:1', 'max:' . self::MAX_DOCUMENTS],
            'documents.*' => ['file', 'max:10240', 'mimes:pdf,doc,docx,jpg,jpeg,png'], // 10 MB each
            'password' => ['required', 'confirmed', Password::defaults()],
        ]);

        $storedPaths = [];

        try {
            [$user, $vendor] = DB::transaction(function () use ($request, $validated, &$storedPaths) {
                $user = User::create([
                    'name' => $validated['contact_name'],
                    'email' => $validated['email'],
                    'phone' => $validated['phone'],
                    'password' => Hash::make($validated['password']),
                    'role' => UserRole::Vendor->value,
                ]);

                $vendor = Vendor::create([
                    'user_id' => $user->id,
                    'name' => $validated['name'],
                    'contact_name' => $validated['contact_name'],
                    'email' => $validated['email'],
                    'phone' => $validated['phone'],
                    'registration_number' => $validated['registration_number'] ?? null,
                    'service_coverage' => $validated['service_coverage'],
                    'qualifications' => $validated['qualifications'],
                    'verification_status' => Vendor::STATUS_PENDING,
                    'profile_submitted_at' => now(),
                ]);

                // Requested only (approved_at NULL) — admin confirms the
                // categories at the mapping step.
                $vendor->serviceTypes()->attach($validated['service_type_ids']);

                foreach ($request->file('documents') as $file) {
                    $path = $file->store('vendor-documents', 'local');
                    $storedPaths[] = $path;

                    $document = VendorDocument::create([
                        'vendor_id' => $vendor->id,
                        'file_path' => $path,
                        'original_filename' => $file->getClientOriginalName(),
                        'mime_type' => $file->getMimeType(),
                        'size_bytes' => $file->getSize(),
                    ]);

                    // vendors.document_path keeps pointing at one file (the
                    // first) so screens that predate multiple documents work.
                    if (! $vendor->document_path) {
                        $vendor->update([
                            'document_path' => $document->file_path,
                            'document_original_name' => $document->original_filename,
                        ]);
                    }
                }

                return [$user, $vendor];
            });
        } catch (\Throwable $e) {
            // Don't leave uploads behind for a registration that rolled back.
            Storage::disk('local')->delete($storedPaths);

            throw $e;
        }

        // After the commit, so the queued notification can't run against a
        // row that isn't visible yet.
        Notification::send(Vendor::reviewers(), new VendorProfileSubmittedNotification($vendor));

        event(new Registered($user));

        Auth::login($user);

        return redirect()->route('dashboard');
    }
}
