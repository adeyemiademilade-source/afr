<?php

namespace App\Support;

use App\Enums\UserRole;
use App\Models\Engagement;
use App\Models\OrderComment;
use App\Models\ServiceOrder;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Everything the order view pages (client portal + admin) need to show
 * and accept comment threads, and to show the client's answers as
 * editable rows. Works for both kinds of order — a standalone
 * ServiceOrder and a package order (Engagement) — so the client page,
 * the admin pages and the comment/answer endpoints agree on what can be
 * commented on and edited.
 */
class OrderComments
{
    /**
     * Pseudo-question the client's free-text order notes are shown (and
     * edited) under, alongside the schema questions. Stored in the
     * order's `notes` column, never in its answers.
     */
    public const NOTES_KEY = 'order_notes';

    /**
     * Answers the client can't re-edit after ordering: the name/domain
     * were verified by the wizard's search step (editing them would skip
     * that check); hosting_package spawned a companion order and
     * hosting_plan picked the hosting tier that was priced at checkout —
     * an edit wouldn't follow either.
     */
    public const LOCKED_ANSWER_KEYS = ['proposed_name', 'proposed_domain', 'hosting_package', 'hosting_plan'];

    /**
     * The order's intake questions, stored answers and any values kept
     * outside the answers blob.
     *
     * @return array{0: array, 1: ?array, 2: array}
     */
    protected static function intakeSource(ServiceOrder|Engagement $order): array
    {
        if ($order instanceof Engagement) {
            return [
                $order->package?->intake_questions ?? [],
                $order->answers,
                ['proposed_name' => $order->proposed_name, 'proposed_domain' => $order->proposed_domain],
            ];
        }

        return [$order->service?->intake_questions ?? [], $order->details['answers'] ?? null, []];
    }

    /**
     * The client's answers as display rows, each carrying what the edit
     * form needs (type/options) and whether this row can be edited.
     *
     * @return array<int, array{key: string, label: string, value: ?string, type: string, options: ?array, editable: bool}>
     */
    public static function intakeRows(ServiceOrder|Engagement $order): array
    {
        [$questions, $answers, $extras] = self::intakeSource($order);

        $byKey = collect($questions)->keyBy('key');
        $orderEditable = $order->isClientEditable();

        $rows = array_map(function (array $row) use ($byKey, $orderEditable) {
            $question = $byKey->get($row['key']);

            return $row + [
                'type' => $question['type'] ?? 'text',
                'options' => $question['options'] ?? null,
                // Extra schema attributes the richer field types need when a
                // client edits an answer (repeatable groups, "Other" choice, ...).
                'fields' => $question['fields'] ?? null,
                'other' => $question['other'] ?? null,
                'required' => $question['required'] ?? null,
                'placeholder' => $question['placeholder'] ?? null,
                'add_label' => $question['add_label'] ?? null,
                'min_entries' => $question['min_entries'] ?? null,
                'max_entries' => $question['max_entries'] ?? null,
                'editable' => $orderEditable
                    && $question !== null
                    && ! in_array($row['key'], self::LOCKED_ANSWER_KEYS, true),
            ];
        }, IntakeAnswers::resolve($questions, $answers, $extras));

        if (filled($order->notes) || $orderEditable) {
            $rows[] = [
                'key' => self::NOTES_KEY,
                'label' => 'Additional notes',
                'value' => filled($order->notes) ? $order->notes : null,
                'type' => 'textarea',
                'options' => null,
                'editable' => $orderEditable,
            ];
        }

        return $rows;
    }

    /**
     * Validates posted answers against the order's question schema and
     * returns only what may be applied: keys still in the schema and not
     * locked. Anything else in the payload is ignored, not trusted.
     * The notes pseudo-key is handled by the caller.
     *
     * @param  array<string, ?string>  $posted
     * @return array<string, ?string>
     */
    public static function editableAnswers(ServiceOrder|Engagement $order, array $posted): array
    {
        [$questions] = self::intakeSource($order);

        $editable = collect($questions)
            ->filter(fn ($q) => ! empty($q['key']) && ! in_array($q['key'], self::LOCKED_ANSWER_KEYS, true))
            ->keyBy('key');

        $incoming = array_intersect_key($posted, $editable->all());

        // Check each answer against its question's type, same as the
        // wizard's inputs would have allowed.
        foreach ($incoming as $key => $value) {
            if (! filled($value)) {
                continue;
            }

            $question = $editable[$key];
            $type = $question['type'] ?? 'text';

            // select / radio: one of the listed options, unless the
            // question also offers a free-text "Other".
            if (in_array($type, ['select', 'radio'], true)
                && empty($question['other'])
                && ! in_array($value, $question['options'] ?? [], true)) {
                throw ValidationException::withMessages(["answers.{$key}" => 'Choose one of the listed options.']);
            }

            if ($type === 'email' && ! filter_var($value, FILTER_VALIDATE_EMAIL)) {
                throw ValidationException::withMessages(["answers.{$key}" => 'Enter a valid email address.']);
            }

            if ($type === 'url' && ! filter_var($value, FILTER_VALIDATE_URL)) {
                throw ValidationException::withMessages(["answers.{$key}" => 'Enter a valid URL, including https://.']);
            }

            if ($type === 'date' && ! self::isIsoDate($value)) {
                throw ValidationException::withMessages(["answers.{$key}" => 'Enter a valid date.']);
            }
        }

        return $incoming;
    }

    /** True for a real calendar date written as YYYY-MM-DD (what a date input submits). */
    protected static function isIsoDate(string $value): bool
    {
        if (! preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $value, $m)) {
            return false;
        }

        return checkdate((int) $m[2], (int) $m[3], (int) $m[1]);
    }

    /**
     * document type slug => label, from the order's required-documents
     * schema(s). An Engagement spans the package's own slots plus each
     * bundled service's.
     *
     * @return array<string, string>
     */
    public static function documentLabels(ServiceOrder|Engagement $order): array
    {
        if ($order instanceof Engagement) {
            $labels = collect($order->package?->intake_required_documents ?? [])->pluck('label', 'type');

            foreach ($order->serviceOrders as $filing) {
                $labels = $labels->merge(collect($filing->service?->intake_required_documents ?? [])->pluck('label', 'type'));
            }

            return $labels->all();
        }

        return collect($order->service?->intake_required_documents ?? [])->pluck('label', 'type')->all();
    }

    /**
     * Every document that can carry a thread on this order — for an
     * Engagement, its own plus each filing's.
     *
     * @return Collection<int, \App\Models\Document>
     */
    protected static function documents(ServiceOrder|Engagement $order): Collection
    {
        if ($order instanceof Engagement) {
            return $order->documents->concat($order->serviceOrders->flatMap(fn ($filing) => $filing->documents))->values();
        }

        return $order->documents->values();
    }

    /**
     * Every thing on the order that can carry a thread, keyed
     * "answer:{question key}" / "document:{id}" => human label.
     * Needs documents loaded (Engagement: documents, package and
     * serviceOrders.documents + serviceOrders.service).
     *
     * @return array<string, string>
     */
    public static function targets(ServiceOrder|Engagement $order): array
    {
        $targets = [];

        foreach (self::intakeRows($order) as $row) {
            $targets[OrderComment::TARGET_ANSWER . ':' . $row['key']] = $row['label'];
        }

        $labels = self::documentLabels($order);

        foreach (self::documents($order) as $document) {
            $targets[OrderComment::TARGET_DOCUMENT . ':' . $document->id] =
                $document->description ?: ($labels[$document->type] ?? Str::headline($document->type));
        }

        return $targets;
    }

    /**
     * One comment as the browser sees it. The client portal shows staff
     * as their advisor name or "DASFORMATION team" (same policy as
     * ClientOrderPayload::document); admin sees real names.
     */
    public static function payload(OrderComment $comment, ?int $viewerId, bool $forClient): array
    {
        $author = $comment->author;
        $isStaff = $author?->role !== UserRole::Client->value;

        $name = $author?->name ?? 'Unknown';
        if ($forClient && $isStaff) {
            $name = $author?->advisor ? $author->name . ' (advisor)' : 'DASFORMATION team';
        }

        return [
            'id' => $comment->id,
            'body' => $comment->body,
            'created_at' => $comment->created_at,
            'author' => $name,
            'is_staff' => $isStaff,
            'is_mine' => $viewerId !== null && $comment->user_id === $viewerId,
        ];
    }

    /**
     * @return Collection<int, OrderComment>
     */
    protected static function load(ServiceOrder|Engagement $order): Collection
    {
        return $order->comments()->with('author.advisor')->orderBy('id')->get();
    }

    /**
     * Client page shape: "answer:key" / "document:id" => comments[].
     *
     * @return array<string, array<int, array>>
     */
    public static function groupedForClient(ServiceOrder|Engagement $order, int $viewerId): array
    {
        return self::load($order)
            ->groupBy(fn (OrderComment $c) => $c->target_type . ':' . $c->target_key)
            ->map(fn (Collection $group) => $group->map(fn ($c) => self::payload($c, $viewerId, true))->values())
            ->all();
    }

    /**
     * Admin page shape: a list of threads, each labelled with what it is
     * about, so staff can reply without hunting for the item.
     *
     * @return array<int, array{target_type: string, target_key: string, label: string, comments: array}>
     */
    public static function threadsForAdmin(ServiceOrder|Engagement $order, int $viewerId): array
    {
        $targets = self::targets($order);

        return self::load($order)
            ->groupBy(fn (OrderComment $c) => $c->target_type . ':' . $c->target_key)
            ->map(function (Collection $group, string $key) use ($targets, $viewerId) {
                $first = $group->first();

                return [
                    'target_type' => $first->target_type,
                    'target_key' => $first->target_key,
                    'label' => $targets[$key] ?? 'Removed item',
                    'comments' => $group->map(fn ($c) => self::payload($c, $viewerId, false))->values()->all(),
                ];
            })
            ->values()
            ->all();
    }

    /**
     * Who hears about a client's comment: the order's advisor if it has
     * one, otherwise every admin/staff user (same audience as
     * ServiceOrderObserver's new-order notification).
     *
     * @return Collection<int, User>
     */
    public static function staffRecipients(ServiceOrder|Engagement $order): Collection
    {
        $advisorUser = $order->advisor?->user;

        if ($advisorUser) {
            return collect([$advisorUser]);
        }

        return User::whereIn('role', [UserRole::Admin->value, UserRole::Staff->value])->get();
    }
}