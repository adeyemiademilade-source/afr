@php
    $company = config('company.invoice');
    $website = $company['website'] ? preg_replace('#^https?://#', '', rtrim($company['website'], '/')) : null;
    $contact = collect([$website, $company['email']])->filter()->implode('  |  ');
@endphp
<tr>
<td class="footer-wrap" align="center">
<table class="footer" width="100%" cellpadding="0" cellspacing="0" role="presentation">
<tr>
<td class="footer-cell" align="center">
<p class="footer-name">{{ $company['name'] }}</p>
@if (! empty($company['address_lines']))
<p class="footer-line">{{ implode(', ', $company['address_lines']) }}</p>
@endif
@if ($contact)
<p class="footer-line">{{ $contact }}</p>
@endif
<p class="footer-note">{{ Illuminate\Mail\Markdown::parse($slot) }}</p>
</td>
</tr>
</table>
</td>
</tr>
