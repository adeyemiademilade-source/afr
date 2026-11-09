<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" >
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="csrf-token" content="{{ csrf_token() }}">

        {{-- Inline script to detect system dark mode preference and apply it immediately --}}
        {{-- <script>
            (function() {
                const appearance = '{{ $appearance ?? "system" }}';

                if (appearance === 'system') {
                    const prefersDark = window.matchMedia('(prefers-color-scheme: light)').matches;

                    if (prefersDark) {
                        document.documentElement.classList.add('light');
                    }
                }
            })();
        </script> --}}

        {{-- Inline style to set the HTML background color based on our theme in app.css --}}
        <style>
            html {
                background-color: oklch(1 0 0);
            }

            
        </style>

        <link rel="icon" type="image/png" href="{{ asset('favicon.png') }}?=1" />

        {{-- Fonts: Encode Sans is self-hosted (public/fonts) — no request to Google, no
             render-blocking third-party CSS. One variable file (wdth pinned to 100,
             weights 100-900, Latin + Naira sign) covers every font-* weight class.
             Preloaded so it is fetched in parallel with the app bundle. --}}
        <link rel="preload" href="{{ asset('fonts/EncodeSans-var.woff') }}" as="font" type="font/woff" crossorigin>
        <style>
            @font-face {
                font-family: 'Encode Sans';
                src: url('{{ asset('fonts/EncodeSans-var.woff') }}') format('woff');
                font-weight: 100 900;
                font-style: normal;
                font-display: swap;
            }

            * {
                font-family: 'Encode Sans', sans-serif;
            }
        </style>

        @routes
        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx'])
        <x-inertia::head>
            <title>{{ config('app.name', 'DAS Formation') }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>