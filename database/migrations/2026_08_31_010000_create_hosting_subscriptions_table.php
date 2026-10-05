<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Deliberately its own table, not service_orders.details like
     * virtual-address ended up (see Admin\VirtualAddressOrderController's
     * doc comment) — a hosting subscription has an ongoing lifecycle
     * (server assignment happens after payment, status moves through
     * pending/active/suspended/expired independently of the order's own
     * payment/fulfillment status, renewal date needs to be queryable for
     * expiry reminders) that's worth real, indexable columns rather than
     * a JSON blob. Modeled after Engagement: a purpose-built wrapper
     * around the ServiceOrder that actually paid for it.
     */
    public function up(): void
    {
        Schema::create('hosting_subscriptions', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();

            $table->foreignId('client_id')
                ->constrained('clients')
                ->restrictOnDelete();

            // Nullable: a subscription can be entered directly by staff
            // (e.g. a legacy hosting client being migrated into this
            // module) without necessarily having a matching order placed
            // through the wizard. Unique: one subscription per order —
            // see HostingSubscription::SERVICE_SLUG and where it's
            // auto-created in Client\ServiceOrderController::store().
            $table->foreignId('service_order_id')
                ->nullable()
                ->unique()
                ->constrained('service_orders')
                ->nullOnDelete();

            $table->foreignId('advisor_id')
                ->nullable()
                ->constrained('advisors')
                ->nullOnDelete();

            // Free string, not a plan catalog FK — mirrors the
            // 'hosting_plan' intake-question answer already collected on
            // the 'standard-web-hosting' service (Basic/Standard/
            // Business), so an auto-created subscription can just copy
            // it straight over with no separate catalog to keep in sync.
            $table->string('hosting_plan')->nullable();

            $table->string('domain')->nullable();

            // Assigned by staff once the account is actually provisioned
            // — null while a subscription sits at 'pending'.
            $table->string('server')->nullable();

            $table->enum('status', ['pending', 'active', 'suspended', 'expired', 'cancelled'])
                ->default('pending');

            $table->date('starts_at')->nullable();
            $table->date('renews_at')->nullable();
            $table->boolean('auto_renew')->default(true);

            $table->text('notes')->nullable();

            $table->timestamps();
            $table->softDeletes();

            $table->index('status');
            $table->index(['client_id', 'status']);
            $table->index('renews_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('hosting_subscriptions');
    }
};
