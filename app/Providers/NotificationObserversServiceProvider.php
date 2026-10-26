<?php

namespace App\Providers;

use App\Models\BrandingOrder;
use App\Models\DigitalMarketingOrder;
use App\Models\Document;
use App\Models\Engagement;
use App\Models\GuestMessage;
use App\Models\JobAssignment;
use App\Models\Message;
use App\Models\Payment;
use App\Models\QuoteRequest;
use App\Models\ServiceOrder;
use App\Models\Advisor;
use App\Models\Vendor;
use App\Models\VirtualAddressOrder;
use App\Observers\AdvisorObserver;
use App\Observers\BrandingOrderObserver;
use App\Observers\DigitalMarketingOrderObserver;
use App\Observers\DocumentObserver;
use App\Observers\EngagementObserver;
use App\Observers\GuestMessageObserver;
use App\Observers\JobAssignmentObserver;
use App\Observers\MessageObserver;
use App\Observers\PaymentObserver;
use App\Observers\QuoteRequestObserver;
use App\Observers\ServiceOrderObserver;
use App\Observers\VendorObserver;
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
        // Written alongside the others above but never actually
        // registered here — vendor profile submissions (the
        // "vendors_pending_verification" card on Admin\DashboardController
        // ::attention()) have never notified anyone as a result. See
        // VendorObserver's own doc comment.
        Vendor::observe(VendorObserver::class);
        // Advisor profile submissions / verification outcomes — same pattern.
        Advisor::observe(AdvisorObserver::class);
        // New for the "needs attention" dashboard card parity below —
        // each mirrors VendorObserver's reviewer-broadcast pattern.
        QuoteRequest::observe(QuoteRequestObserver::class);
        ServiceOrder::observe(ServiceOrderObserver::class);
        Engagement::observe(EngagementObserver::class);
        // Advisor chat: client messages notify the advisor (see MessageObserver).
        Message::observe(MessageObserver::class);
    }
}