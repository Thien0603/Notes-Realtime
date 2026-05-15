<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class NoteSharedMail extends Mailable
{
    use Queueable, SerializesModels;

    public $note;
    public $role;
    public $sharerName;

    public function __construct($note, $role, $sharerName)
    {
        $this->note = $note;
        $this->role = $role;
        $this->sharerName = $sharerName;
    }

    public function build()
    {
        return $this->subject('🔔 ' . $this->sharerName . ' vừa chia sẻ ghi chú với bạn!')
                    ->view('emails.shared');
    }
}