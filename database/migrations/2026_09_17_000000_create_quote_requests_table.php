<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A guest/client asking for a custom quote on one or more a-la-carte
     * services from the "Services marketplace" section of /packages —
     * distinct from service_orders, which is always exactly one
     * already-priced service being formally ordered (see
     * Client\ServiceOrderController::store()). A quote request is the
     * opposite: possibly several services at once, at least one of
     * which may need staff pricing/assessment before anything can be
     * ordered for real. Staff review it (Admin\QuoteRequestController)
     * and, if it goes ahead, place the real service_orders themselves —
     * this table never provisions anything on its own.
     *
     * `services` is a JSON snapshot — [{service_id, name, price, answers}]
     * — rather than a normalised pivot table, deliberately: unlike a
     * real order, a quote request has no lifecycle where its line items
     * get individually updated/priced/fulfilled, so there's nothing a
     * separate table would buy over a plain array here. name/price are
     * snapshotted at submission time (same reasoning service_orders
     * already applies to its own `answers` JSON) so a later edit to a
     * service's name or price doesn't rewrite what was actually
     * requested; `answers` holds whatever the client filled in against
     * that service's intake_questions at request time — free-form,
     * optional, since (unlike a real order) an incomplete quote request
     * is still useful to staff.
     */
    public function up(): void
    {
        Schema::create('quote_requests', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('client_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('email');
            $table->string('phone')->nullable();
            $table->json('services');
            $table->text('notes')->nullable();
            $table->string('status')->default('pending');
            $table->foreignId('handled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index('status');
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quote_requests');
    }
};
