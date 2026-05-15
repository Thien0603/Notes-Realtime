<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class NoteImage extends Model
{
    use HasFactory;

    protected $fillable = ['note_id', 'image_path'];

    // Khai báo cho Laravel biết: Bức ảnh này thuộc về Ghi chú nào
    public function note()
    {
        return $this->belongsTo(Note::class);
    }
}