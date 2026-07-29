<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Message extends Model
{
    protected $fillable = ['client_id', 'sender_id', 'body', 'read_at'];
    protected $casts = ['read_at' => 'datetime'];

    public function client(): BelongsTo 
    { 
        return $this->belongsTo(Client::class); 
    }

    public function sender(): BelongsTo 
    { 
        return $this->belongsTo(User::class); 
    }
}