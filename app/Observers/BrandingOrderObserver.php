<?php

namespace App\Observers;

use App\Models\BrandingOrder;
use App\Observers\Concerns\NotifiesOnOrderStatusChange;

class BrandingOrderObserver
{
    use NotifiesOnOrderStatusChange;

    public function updated(BrandingOrder $order): void
    {
        $this->notifyStatusChange($order, 'Branding order');
    }
}