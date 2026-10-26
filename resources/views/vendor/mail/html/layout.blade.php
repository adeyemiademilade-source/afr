<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" xmlns="http://www.w3.org/1999/xhtml">
<head>
<title>{{ config('app.name') }}</title>
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<style>
@media only screen and (max-width: 620px) {
.wrapper { padding: 0 !important; }
.content { width: 100% !important; }
.inner-body { width: 100% !important; }
.content-cell { padding: 28px 22px 26px !important; }
.header-logo { padding: 22px 0 18px 22px !important; }
.header-tag { padding: 22px 22px 18px 0 !important; }
.footer-cell { padding: 0 22px !important; }
}

@media only screen and (max-width: 500px) {
.button { display: block !important; width: 100% !important; text-align: center !important; }
}
</style>
{{ $head ?? '' }}
</head>
<body>

<table class="wrapper" width="100%" cellpadding="0" cellspacing="0" role="presentation">
<tr>
<td align="center">
<table class="content" width="600" cellpadding="0" cellspacing="0" role="presentation">
<tr>
<td class="card">
<table class="inner-body" align="center" width="600" cellpadding="0" cellspacing="0" role="presentation">
{{ $header ?? '' }}

<!-- Body content -->
<tr>
<td class="content-cell" colspan="2">
{{ Illuminate\Mail\Markdown::parse($slot) }}

{{ $subcopy ?? '' }}
</td>
</tr>
</table>
</td>
</tr>

{{ $footer ?? '' }}
</table>
</td>
</tr>
</table>
</body>
</html>
