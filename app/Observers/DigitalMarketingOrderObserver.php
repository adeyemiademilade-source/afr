<?php

namespace App\Observers;

use App\Models\DigitalMarketingOrder;
use App\Observers\Concerns\NotifiesOnOrderStatusChange;

class DigitalMarketingOrderObserver
{
    use NotifiesOnOrderStatusChange;

    public function updated(DigitalMarketingOrder $order): void
    {
        $this->notifyStatusChange($order, 'Digital marketing order');
    }
}