@php
    // DomPDF can't resolve Vite/asset URLs, so the logo is inlined as a data URI.
    // logo-dark.jpg is the white-on-navy mark; its background is exactly the
    // brand navy (#373461), so it blends seamlessly into the header band.
    $logoPath = resource_path('assets/img/logo-dark.jpg');
    $logo = is_file($logoPath) ? 'data:image/jpeg;base64,'.base64_encode(file_get_contents($logoPath)) : null;

    $company = config('company.invoice');
    $lines = $payment->invoiceLines();
    $issued = ($payment->paid_at ?? $payment->created_at);
    $money = fn ($n) => '&#8358;'.number_format((float) $n, 2);
    $subtotal = collect($lines)->sum(fn ($l) => $l['price'] * $l['qty']);
    $provider = ucwords(str_replace('_', ' ', (string) $payment->provider));
    $website = $company['website'] ? preg_replace('#^https?://#', '', rtrim($company['website'], '/')) : null;
@endphp
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Invoice {{ $payment->reference }}</title>
    <style>
        /* Bottom margin reserves room for the footer; the top margin gives
           continuation pages breathing room (page 1's band cancels it out below). */
        @page { margin: 30px 0 54px 0; }

        /* DejaVu Sans ships with DomPDF and, unlike Helvetica ("sans-serif"),
           contains the Naira sign (U+20A6) — otherwise it prints as "?". */
        body { font-family: 'DejaVu Sans', sans-serif; font-size: 10.5px; color: #0A1F1C; margin: 0; }
        table { border-collapse: collapse; }
        .w100 { width: 100%; }
        .right { text-align: right; }
        .center { text-align: center; }
        .muted { color: #6b6b80; }
        .pad { padding: 0 46px; }

        /* ---------- Header band ---------- */
        .band { background: #373461; }
        .band td { vertical-align: middle; }
        .invoice-word { font-size: 30px; font-weight: bold; color: #ffffff; letter-spacing: 6px; }
        .band-meta { font-size: 10px; color: #c9c8e6; margin-top: 6px; letter-spacing: .5px; }
        .band-accent { height: 5px; background: #8f8cc9; }

        /* ---------- Parties ---------- */
        .eyebrow { font-size: 8.5px; font-weight: bold; letter-spacing: 2px; text-transform: uppercase; color: #8f8cc9; margin-bottom: 7px; }
        .party-name { font-size: 13px; font-weight: bold; color: #373461; margin-bottom: 3px; }
        .party-line { font-size: 10px; color: #555566; line-height: 1.6; }

        /* ---------- Summary strip ---------- */
        .summary { border-top: 1px solid #e1e1ee; border-bottom: 1px solid #e1e1ee; }
        .summary td { padding: 14px 10px; vertical-align: top; }
        .s-label { font-size: 8px; letter-spacing: 1.5px; text-transform: uppercase; color: #8a8aa0; margin-bottom: 5px; }
        .s-value { font-size: 11px; font-weight: bold; color: #0A1F1C; }
        .badge { display: inline-block; background: #e6f4ee; color: #0B6E4F; border: 1px solid #0B6E4F; border-radius: 10px; padding: 2px 11px; font-size: 9px; font-weight: bold; letter-spacing: 1.5px; text-transform: uppercase; }

        /* ---------- Items ---------- */
        .items th { font-size: 8.5px; letter-spacing: 1.5px; text-transform: uppercase; color: #373461; padding: 0 8px 9px; border-bottom: 2px solid #373461; text-align: left; }
        .items td { padding: 13px 8px; border-bottom: 1px solid #e6e6ef; vertical-align: top; }
        .item-name { font-size: 11px; font-weight: bold; color: #0A1F1C; }
        .item-ref { font-size: 9px; color: #8a8aa0; margin-top: 3px; letter-spacing: .5px; }
        .items th.right { text-align: right; }
        .items th.center { text-align: center; }
        .idx { color: #8f8cc9; font-weight: bold; }

        /* ---------- Totals ---------- */
        .t-row td { padding: 6px 0; font-size: 10.5px; }
        .t-total td { padding: 4px 0; vertical-align: middle; }
        .t-total .t-cap { font-size: 8.5px; font-weight: bold; letter-spacing: 2px; text-transform: uppercase; color: #000000; }
        .t-total .t-amt { font-size: 22px; font-weight: bold; color: #373461; }

        .note-box { border-left: 3px solid #8f8cc9; padding: 2px 0 2px 12px; }
        .note-line { font-size: 9.5px; color: #555566; line-height: 1.7; }
        .note-line b { color: #373461; }

        /* ---------- Footer band ---------- */
        .footer { position: fixed; left: 0; right: 0; bottom: -54px; height: 54px; }
        .footer td { vertical-align: middle; height: 54px; color: #6b6b80; font-size: 8.5px; line-height: 1.6; }
        .footer b { color: #6b6b80; font-size: 10px; letter-spacing: .5px; }
    </style>
</head>
<body>

    {{-- Fixed footer (repeats on every page) --}}
    <div class="footer">
        <table class="w100">
            <tr>
                <td style="padding-left: 46px;"><b>Thank you for choosing {{ $company['name'] }}.</b><br>This is a computer-generated invoice and does not require a signature.</td>
                <td class="right" style="padding-right: 46px;">
                    @if ($website){{ $website }}<br>@endif
                    @if ($company['email']){{ $company['email'] }}@endif
                </td>
            </tr>
        </table>
    </div>

    {{-- Header band: logo | INVOICE --}}
    <table class="w100 band" style="margin-top: -30px;">
        <tr>
            <td style="width: 40%; padding: 18px 0 18px 46px;">
                @if ($logo)
                    <img src="{{ $logo }}" alt="{{ $company['name'] }}" style="width: 96px; height: auto;">
                @else
                    <span class="invoice-word" style="font-size: 18px; letter-spacing: 1px;">{{ $company['name'] }}</span>
                @endif
            </td>
            <td class="right" style="width: 60%; padding: 18px 46px 18px 0;">
                <div class="invoice-word">INVOICE</div>
                <div class="band-meta">No. {{ $payment->reference }} &nbsp;&bull;&nbsp; {{ $issued->format('d M Y') }}</div>
            </td>
        </tr>
    </table>
    <div class="band-accent"></div>

    {{-- Parties --}}
    <div class="pad" style="margin-top: 30px;">
        <table class="w100">
            <tr>
                <td style="width: 50%; vertical-align: top;">
                    <div class="eyebrow">Billed To</div>
                    <div class="party-name">{{ $payment->client->name }}</div>
                    @if ($payment->client->email)<div class="party-line">{{ $payment->client->email }}</div>@endif
                    @if ($payment->client->phone)<div class="party-line">{{ $payment->client->phone }}</div>@endif
                    @if ($payment->client->location)<div class="party-line">{{ $payment->client->location }}</div>@endif
                </td>
                <td style="width: 50%; vertical-align: top;" class="right">
                    <div class="eyebrow">From</div>
                    <div class="party-name">{{ $company['name'] }}</div>
                    @foreach ($company['address_lines'] as $line)
                        <div class="party-line">{{ $line }}</div>
                    @endforeach
                    @if ($website)<div class="party-line">{{ $website }}</div>@endif
                    @if ($company['email'])<div class="party-line">{{ $company['email'] }}</div>@endif
                </td>
            </tr>
        </table>
    </div>

    {{-- Summary strip --}}
    <div style="margin-top: 26px;">
        <table class="w100 summary">
            <tr>
                <td style="padding-left: 46px; width: 25%;">
                    <div class="s-label">Date Paid</div>
                    <div class="s-value">{{ $issued->format('d M Y') }}</div>
                    <div class="muted" style="font-size: 9px; margin-top: 2px;">{{ $issued->format('h:i A') }}</div>
                </td>
                <td style="width: 25%;">
                    <div class="s-label">Payment Method</div>
                    <div class="s-value">{{ $provider ?: 'N/A' }}</div>
                </td>
                <td style="width: 28%;">
                    <div class="s-label">Transaction ID</div>
                    <div class="s-value" style="font-size: 9.5px;">{{ $payment->transaction_ref ?: 'N/A' }}</div>
                </td>
                <td class="right" style="padding-right: 46px; width: 22%;">
                    <div class="s-label">Status</div>
                    <div class="badge">{{ $payment->status === 'success' ? 'Paid' : ucfirst($payment->status) }}</div>
                </td>
            </tr>
        </table>
    </div>

    {{-- Line items --}}
    <div class="pad" style="margin-top: 30px;">
        <table class="w100 items">
            <thead>
                <tr>
                    <th style="width: 6%;">#</th>
                    <th>Description</th>
                    <th style="width: 8%;" class="center">Qty</th>
                    <th style="width: 19%;" class="right">Unit Price</th>
                    <th style="width: 19%;" class="right">Amount</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($lines as $line)
                    <tr>
                        <td class="idx">{{ str_pad($loop->iteration, 2, '0', STR_PAD_LEFT) }}</td>
                        <td>
                            <div class="item-name">{{ $line['name'] }}</div>
                            @if ($line['detail'])<div class="item-ref">Ref: {{ $line['detail'] }}</div>@endif
                        </td>
                        <td class="center">{{ $line['qty'] }}</td>
                        <td class="right">{!! $money($line['price']) !!}</td>
                        <td class="right"><b>{!! $money($line['price'] * $line['qty']) !!}</b></td>
                    </tr>
                @endforeach
            </tbody>
        </table>

        {{-- Notes (left) + totals (right) --}}
        <table class="w100" style="margin-top: 20px; page-break-inside: avoid;">
            <tr>
                <td style="width: 52%; vertical-align: top; padding-top: 6px;">
                    <div class="note-box">
                        <div class="eyebrow" style="margin-bottom: 5px;">Payment Details</div>
                        <div class="note-line"><b>Payment ref:</b> {{ $payment->reference }}</div>
                        <div class="note-line"><b>Currency:</b> Nigerian Naira (NGN)</div>
                        <div class="note-line"><b>Refunded:</b> {!! $money(0) !!}</div>
                    </div>
                </td>
                <td style="width: 6%;"></td>
                <td style="width: 42%; vertical-align: top;">
                    <table class="w100">
                        <tr class="t-row">
                            <td class="muted">Subtotal</td>
                            <td class="right">{!! $money($subtotal) !!}</td>
                        </tr>
                        @if ((float) $payment->vat_amount > 0)
                            <tr class="t-row">
                                <td class="muted">VAT ({{ rtrim(rtrim(number_format((float) $payment->vat_rate, 2), '0'), '.') }}%)</td>
                                <td class="right">{!! $money($payment->vat_amount) !!}</td>
                            </tr>
                        @endif
                        @if ((float) $payment->gateway_fee > 0)
                            <tr class="t-row">
                                <td class="muted">Card processing fee</td>
                                <td class="right">{!! $money($payment->gateway_fee) !!}</td>
                            </tr>
                        @endif
                        <tr><td colspan="2" style="height: 6px; border-bottom: 1px solid #e6e6ef;"></td></tr>
                        <tr><td colspan="2" style="height: 8px;"></td></tr>
                        <tr class="t-total">
                            <td><span class="t-cap">Total Paid</span></td>
                            <td class="right"><span class="t-amt">{!! $money($payment->amount) !!}</span></td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    </div>

</body>
</html>
