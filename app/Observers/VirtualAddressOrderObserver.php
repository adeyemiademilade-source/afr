<?php

namespace App\Observers;

use App\Models\VirtualAddressOrder;
use App\Observers\Concerns\NotifiesOnOrderStatusChange;

class VirtualAddressOrderObserver
{
    use NotifiesOnOrderStatusChange;

    public function updated(VirtualAddressOrder $order): void
    {
        $this->notifyStatusChange($order, 'Virtual address order');
    }
}