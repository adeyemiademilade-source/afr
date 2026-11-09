<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CurrencyController extends Controller
{
    /**
     * The switcher: remember the visitor's chosen display currency for a year.
     * Display only — payments stay in the base currency.
     */
    public function update(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'currency' => ['required', 'string', Rule::in(array_keys(config('currency.currencies')))],
        ]);

        return back()->withCookie(
            cookie(config('currency.cookie'), $data['currency'], 60 * 24 * 365)
        );
    }
}
