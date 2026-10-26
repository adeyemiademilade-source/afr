<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\Accounting;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Accounting overview and the money ledger. Read-only: every figure is
 * derived from payments, vendor_payments and expenses at request time (see
 * App\Support\Accounting) — the only thing written here is Expense, via
 * ExpenseController.
 *
 *   GET accounting                 profit & loss, trend, receivables/payables
 *   GET accounting/ledger          every money movement, filterable
 *   GET accounting/ledger/export   the same list as CSV
 */
class AccountingController extends Controller
{
    private const PER_PAGE = 25;

    public function index(Request $request): Response
    {
        $accounting = Accounting::fromRequest($request->query('from'), $request->query('to'));

        return Inertia::render('admin/accounting/Index', [
            'summary' => $accounting->summary(),
            'recent' => $this->present($accounting->entries()->take(8)),
            'filters' => [
                'from' => $accounting->from->toDateString(),
                'to' => $accounting->to->toDateString(),
            ],
        ]);
    }

    public function ledger(Request $request): Response
    {
        $accounting = Accounting::fromRequest($request->query('from'), $request->query('to'));
        $entries = $this->filtered($request, $accounting);

        $page = LengthAwarePaginator::resolveCurrentPage();

        $paginator = new LengthAwarePaginator(
            $this->present($entries->forPage($page, self::PER_PAGE)),
            $entries->count(),
            self::PER_PAGE,
            $page,
            ['path' => $request->url(), 'query' => $request->query()],
        );

        return Inertia::render('admin/accounting/Ledger', [
            'entries' => $paginator,
            // Totals for what the filters match — not just the page shown.
            'totals' => [
                'in' => round((float) $entries->where('direction', 'in')->sum('amount'), 2),
                'out' => round((float) $entries->where('direction', 'out')->sum('amount'), 2),
            ],
            'filters' => [
                'from' => $accounting->from->toDateString(),
                'to' => $accounting->to->toDateString(),
                'type' => $this->text($request, 'type'),
                'q' => $this->text($request, 'q'),
            ],
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $accounting = Accounting::fromRequest($request->query('from'), $request->query('to'));
        $entries = $this->filtered($request, $accounting);

        $filename = sprintf('ledger_%s_to_%s.csv', $accounting->from->toDateString(), $accounting->to->toDateString());

        return response()->streamDownload(function () use ($entries) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // BOM so Excel opens ₦ and accents correctly
            fputcsv($out, ['Date', 'Reference', 'Type', 'Description', 'Party', 'Method', 'Money in', 'Money out', 'Note']);

            foreach ($entries as $entry) {
                fputcsv($out, [
                    $entry['date'],
                    $this->csvSafe($entry['reference']),
                    $entry['type'],
                    $this->csvSafe($entry['description']),
                    $this->csvSafe($entry['party'] ?? ''),
                    $entry['method'] ?? '',
                    $entry['direction'] === 'in' ? number_format($entry['amount'], 2, '.', '') : '',
                    $entry['direction'] === 'out' ? number_format($entry['amount'], 2, '.', '') : '',
                    $entry['flag'] === 'disputed' ? 'Vendor disputes receiving this payout' : '',
                ]);
            }

            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /** Ledger entries for the request's date range, type and search filters. */
    private function filtered(Request $request, Accounting $accounting): Collection
    {
        $entries = $accounting->entries($request->query('type'));

        $q = mb_strtolower($this->text($request, 'q'));

        if ($q !== '') {
            $entries = $entries->filter(fn (array $e) => str_contains(
                mb_strtolower(implode(' ', [$e['reference'], $e['description'], $e['party'] ?? ''])),
                $q,
            ))->values();
        }

        return $entries;
    }

    /** A query-string value as trimmed text — '' when absent or not a plain string. */
    private function text(Request $request, string $key): string
    {
        $value = $request->query($key);

        return is_string($value) ? trim($value) : '';
    }

    /** Drop the internal sort key before the entries go to the browser. */
    private function present(Collection $entries): Collection
    {
        return $entries->map(fn (array $e) => Arr::except($e, ['ts']))->values();
    }

    /**
     * Names and descriptions are typed by users; a cell starting with = + - @
     * is run as a formula when the CSV is opened in Excel/Sheets. Prefix such
     * cells so they stay plain text.
     */
    private function csvSafe(?string $value): string
    {
        $value = (string) $value;

        return $value !== '' && in_array($value[0], ['=', '+', '-', '@', "\t", "\r"], true) ? "'" . $value : $value;
    }
}
