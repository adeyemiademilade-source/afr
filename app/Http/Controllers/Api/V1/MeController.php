<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\UserResource;
use Illuminate\Http\Request;

/**
 * The signed-in person.
 *
 *   GET   /api/v1/me
 *   PATCH /api/v1/me      name and phone (email changes stay on the website)
 */
class MeController extends Controller
{
    public function show(Request $request): UserResource
    {
        return new UserResource($this->load($request));
    }

    public function update(Request $request): UserResource
    {
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:20'],
        ]);

        $request->user()->update($data);

        return new UserResource($this->load($request));
    }

    private function load(Request $request)
    {
        return $request->user()->load($request->user()->role === 'vendor' ? 'vendor' : 'client');
    }
}
