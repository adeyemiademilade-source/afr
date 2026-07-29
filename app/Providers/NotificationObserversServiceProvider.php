<?php

namespace App\Providers;

use App\Models\BrandingOrder;
use App\Models\DigitalMarketingOrder;
use App\Models\Document;
use App\Models\GuestMessage;
use App\Models\JobAssignment;
use App\Models\Payment;
use App\Models\VirtualAddressOrder;
use App\Observers\BrandingOrderObserver;
use App\Observers\DigitalMarketingOrderObserver;
use App\Observers\DocumentObserver;
use App\Observers\GuestMessageObserver;
use App\Observers\JobAssignmentObserver;
use App\Observers\PaymentObserver;
use App\Observers\VirtualAddressOrderObserver;
use Illuminate\Support\ServiceProvider;

class NotificationObserversServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        BrandingOrder::observe(BrandingOrderObserver::class);
        VirtualAddressOrder::observe(VirtualAddressOrderObserver::class);
        DigitalMarketingOrder::observe(DigitalMarketingOrderObserver::class);
        Payment::observe(PaymentObserver::class);
        Document::observe(DocumentObserver::class);
        GuestMessage::observe(GuestMessageObserver::class);
        JobAssignment::observe(JobAssignmentObserver::class);
    }
}