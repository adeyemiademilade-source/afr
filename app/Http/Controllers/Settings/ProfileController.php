<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileDeleteRequest;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Models\User;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request): Response
    {
        return Inertia::render('settings/profile', [
            'mustVerifyEmail' => $request->user() instanceof MustVerifyEmail,
            'status' => $request->session()->get('status'),
        ]);
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $request->user()->fill(\Illuminate\Support\Arr::except($request->validated(), ['current_password']));

        $emailChanged = $request->user()->isDirty('email');

        if ($emailChanged) {
            $request->user()->email_verified_at = null;
        }

        $request->user()->save();

        // The new address has to prove it is real before the portal opens again.
        if ($emailChanged && $request->user() instanceof MustVerifyEmail) {
            $request->user()->sendEmailVerificationNotification();
        }

        $this->syncClientRecord($request->user());

        return to_route('profile.edit');
    }

    /**
     * Keeps the CRM-side client record (what the admin Clients list and
     * advisors read) in step with the contact details the user maintains
     * here: phone, and location as "City, State". Only fills in what the
     * user actually has — an empty field here never blanks a phone or
     * location an advisor already recorded on the client.
     */
    private function syncClientRecord(User $user): void
    {
        $client = $user->client;

        if (! $client) {
            return;
        }

        $location = implode(', ', array_filter([
            trim((string) $user->city),
            trim((string) $user->state),
        ]));

        $client->fill(array_filter([
            'phone' => $user->phone,
            'location' => $location,
        ], fn ($value) => $value !== null && trim((string) $value) !== ''));

        if ($client->isDirty()) {
            $client->save();
        }
    }

    /**
     * Upload (or replace) the profile photo.
     */
    public function updateAvatar(Request $request): RedirectResponse
    {
        $request->validate([
            'avatar' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ], [
            'avatar.max' => 'The photo must be 2 MB or smaller.',
        ]);

        $user = $request->user();
        $old = $user->avatar_path;

        $user->forceFill([
            // `uploads` is the web-served disk (public/uploads or UPLOADS_PATH),
            // so photos display on hosts where the /storage symlink 403s.
            'avatar_path' => $request->file('avatar')->store('avatars', 'uploads'),
        ])->save();

        if ($old) {
            $this->deleteAvatarFile($old);
        }

        return back();
    }

    /**
     * Remove the profile photo.
     */
    public function destroyAvatar(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($user->avatar_path) {
            $this->deleteAvatarFile($user->avatar_path);
            $user->forceFill(['avatar_path' => null])->save();
        }

        return back();
    }

    /**
     * Photos uploaded before the move to the `uploads` disk still live on
     * `public`, so remove the file from whichever disk holds it.
     */
    private function deleteAvatarFile(string $path): void
    {
        Storage::disk('uploads')->delete($path);
        Storage::disk('public')->delete($path);
    }

    /**
     * Delete the user's profile.
     */
    public function destroy(ProfileDeleteRequest $request): RedirectResponse
    {
        $user = $request->user();

        Auth::logout();

        $user->delete();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }
}
