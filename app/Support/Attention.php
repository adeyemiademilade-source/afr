<?php

namespace App\Support;

use Illuminate\Contracts\Pagination\Paginator;
use Illuminate\Support\Collection;

class Attention
{
    /**
     * Mark every model in a paginator / collection / array with
     * needs_attention + attention_reason so the table can highlight it.
     * Returns its input so it can wrap a variable inline.
     */
    public static function flag(mixed $items): mixed
    {
        $list = match (true) {
            $items instanceof Paginator => $items->getCollection(),
            $items instanceof Collection => $items,
            is_array($items) => collect($items),
            default => collect(),
        };

        $list->each(function ($model) {
            if (is_object($model) && method_exists($model, 'append')) {
                $model->append(['needs_attention', 'attention_reason']);
            }
        });

        return $items;
    }
}
