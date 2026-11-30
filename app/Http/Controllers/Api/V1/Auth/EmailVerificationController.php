<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Email verification for the mobile app. The emailed link still opens the
 * website (it is a signed URL — see VerifyEmailLinkController); the app
 * polls /status, as the web page does, and moves on once it flips to true.
 *
 *   POST /api/v1/auth/email/resend
 *   GET  /api/v1/auth/email/status
 */
class EmailVerificationController extends Controller
{
    public function resend(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->hasVerifiedEmail()) {
            return response()->json(['message' => 'Your email address is already verified.']);
        }

        $user->sendEmailVerificationNotification();

        return response()->json(['message' => 'A new verification link has been sent.'], 202);
    }

    public function status(Request $request): JsonResponse
    {
        return response()->json(['data' => ['verified' => $request->user()->hasVerifiedEmail()]]);
    }
}
