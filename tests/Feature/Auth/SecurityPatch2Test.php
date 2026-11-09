<?php

use App\Models\User;
use Illuminate\Http\UploadedFile;

test('shared user props hide internal columns', function () {
    $user = User::factory()->create(['google_id' => 'g-123']);

    $props = $this->actingAs($user)->get(route('profile.edit'))
        ->viewData('page')['props']['auth']['user'];

    expect($props)->not->toHaveKeys(['google_id', 'disabled_at', 'avatar_path']);
    expect($props['google_linked'])->toBeTrue();
});

test('google-only accounts can change email without a password', function () {
    $user = User::factory()->create(['google_id' => 'g-123']);

    $this->actingAs($user)->patch(route('profile.update'), [
        'name' => $user->name,
        'email' => 'moved@example.com',
    ])->assertSessionHasNoErrors();

    expect($user->fresh()->email)->toBe('moved@example.com');
});

test('stored files are served inline only for pdf and images', function () {
    $controller = new class extends \App\Http\Controllers\Controller {
        use \App\Http\Controllers\Concerns\ServesStoredFiles;

        public function serve(string $path, string $mime)
        {
            return $this->serveStoredFile($path, 'file.bin', $mime);
        }
    };

    \Illuminate\Support\Facades\Storage::fake('local');
    \Illuminate\Support\Facades\Storage::disk('local')->put('x/a.html', '<script>alert(1)</script>');

    $html = $controller->serve('x/a.html', 'text/html');
    expect($html->headers->get('Content-Type'))->toBe('application/octet-stream');
    expect($html->headers->get('X-Content-Type-Options'))->toBe('nosniff');
    expect($html->headers->get('Content-Disposition'))->toContain('attachment');

    $pdf = $controller->serve('x/a.html', 'application/pdf');
    expect($pdf->headers->get('Content-Type'))->toBe('application/pdf');
    expect($pdf->headers->get('Content-Disposition'))->toContain('inline');
});
