<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('compliance:send-reminders')->daily();

// Queue worker for hosts without Supervisor (e.g. cPanel shared hosting).
// The single `schedule:run` cron entry fires this every minute; it works
// through the queue for just under a minute, then exits so the next run
// starts fresh (also picks up new code after a deploy). withoutOverlapping
// stops two workers running at once; runInBackground keeps it from
// blocking the other scheduled tasks. Only needed while QUEUE_CONNECTION
// is not `sync`. Drop it if you move to a real process manager.
Schedule::command('queue:work --sleep=3 --tries=3 --max-time=55')
    ->everyMinute()
    ->withoutOverlapping()
    ->runInBackground();
