<?php

namespace App\Notifications\Concerns;

use App\Models\BrandingOrder;
use App\Models\DigitalMarketingOrder;
use App\Models\Engagement;
use App\Models\JobAssignment;

trait DescribesJobAssignable
{
    /**
     * Same mapping as Payment::payableLabel(), scoped to the assignable
     * types JobAssignmentController actually allows (see admin.php's
     * comment on the job-assignments routes: branding/digital-marketing/
     * engagements).
     */
    protected function jobLabel(JobAssignment $assignment): string
    {
        $type = match ($assignment->assignable_type) {
            Engagement::class => 'Business registration',
            BrandingOrder::class => 'Branding order',
            DigitalMarketingOrder::class => 'Digital marketing order',
            default => 'Job',
        };

        $assignable = $assignment->assignable;

        return $assignable ? "{$type} ({$assignable->reference})" : $type;
    }
}