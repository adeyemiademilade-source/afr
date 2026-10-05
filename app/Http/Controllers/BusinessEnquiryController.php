<?php

namespace App\Http\Controllers;

use App\Models\BusinessEnquiry;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Public/guest endpoint for the "Tell us about your business" form on
 * /contacts (contacts.tsx). No auth required, same policy as
 * quote-requests/call-bookings/newsletter-subscribers above: this only
 * ever writes a lead for staff to review (Admin\BusinessEnquiryController),
 * never a client record or an order.
 */
class BusinessEnquiryController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:255'],
            'last_name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
            'company' => ['nullable', 'string', 'max:255'],
            'enquiry_type' => ['required', 'string', 'max:255'],
            'message' => ['required', 'string', 'min:20', 'max:1000'],
            'consent' => ['accepted'],
        ]);

        BusinessEnquiry::create([
            'first_name' => $validated['first_name'],
            'last_name' => $validated['last_name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'company' => $validated['company'] ?? null,
            'enquiry_type' => $validated['enquiry_type'],
            'message' => $validated['message'],
            'status' => BusinessEnquiry::STATUS_PENDING,
        ]);

        return back()->with('success', "Thanks — we've received your message and will be in touch within one business hour.");
    }
}
