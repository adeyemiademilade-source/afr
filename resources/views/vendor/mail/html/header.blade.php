@props(['url'])
@php
    $company = config('company.invoice');
    $logo = config('company.mail.logo_url') ?: asset('images/mail-logo.jpg');
@endphp
<tr>
<td class="header-logo" align="left" valign="middle">
<a href="{{ $url }}" style="display: inline-block;">
<img src="{{ $logo }}" class="logo" alt="{{ $company['name'] }}" width="64" height="50" style="display: block; width: 64px; height: 50px; border: 0; outline: none; text-decoration: none; color: #373461; font-size: 13px; font-weight: 600;">
</a>
</td>
<td class="header-tag" align="right" valign="middle">
<div class="header-meta">{{ now()->format('j F Y') }}</div>
</td>
</tr>
<tr>
<td colspan="2" class="header-rule" height="1" style="height: 1px; line-height: 1px; font-size: 1px;">&nbsp;</td>
</tr>