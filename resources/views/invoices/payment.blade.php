<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: sans-serif; font-size: 13px; color: #0A1F1C; }
        .header { display: flex; justify-content: space-between; margin-bottom: 30px; }
        .company { font-size: 18px; font-weight: bold; }
        .invoice-title { font-size: 22px; font-weight: bold; text-align: right; }
        .meta-table, .items-table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
        .meta-table td { padding: 4px 0; }
        .meta-table td:first-child { color: #666; width: 140px; }
        .items-table th, .items-table td { border-bottom: 1px solid #ddd; padding: 10px; text-align: left; }
        .items-table th { background: #f5f5f5; font-size: 11px; text-transform: uppercase; color: #666; }
        .total-row td { font-weight: bold; font-size: 15px; border-top: 2px solid #0A1F1C; }
        .status-paid { color: #0B6E4F; font-weight: bold; }
        .footer { margin-top: 40px; font-size: 11px; color: #999; text-align: center; }
    </style>
</head>
<body>
    <div class="header">
        <div class="company">Formation</div>
        <div class="invoice-title">INVOICE</div>
    </div>

    <table class="meta-table">
        <tr><td>Invoice #</td><td>{{ $payment->reference }}</td></tr>
        <tr><td>Date</td><td>{{ $payment->paid_at?->format('d M Y') ?? $payment->created_at->format('d M Y') }}</td></tr>
        <tr><td>Billed to</td><td>{{ $payment->client->name }}</td></tr>
        <tr><td>Email</td><td>{{ $payment->client->email }}</td></tr>
        <tr><td>Payment method</td><td>{{ str_replace('_', ' ', ucfirst($payment->provider)) }}</td></tr>
        <tr><td>Transaction ref</td><td>{{ $payment->transaction_ref }}</td></tr>
        <tr><td>Status</td><td class="status-paid">{{ ucfirst($payment->status) }}</td></tr>
    </table>

    <table class="items-table">
        <thead>
            <tr>
                <th>Description</th>
                <th style="text-align: right;">Amount</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td>{{ $payment->payableLabel() }}</td>
                <td style="text-align: right;">&#8358;{{ number_format($payment->amount, 2) }}</td>
            </tr>
            <tr class="total-row">
                <td>Total</td>
                <td style="text-align: right;">&#8358;{{ number_format($payment->amount, 2) }}</td>
            </tr>
        </tbody>
    </table>

    <div class="footer">
        This is a computer-generated invoice and does not require a signature.
    </div>
</body>
</html>