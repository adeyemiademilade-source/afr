<?php

use Database\Seeders\PageContentSeeder;

test('returns a successful response', function () {
    // The home page is CMS content: without its Page row it 404s on purpose.
    $this->seed(PageContentSeeder::class);
    $this->withoutVite();

    $response = $this->get(route('home'));

    $response->assertOk();
});