<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Label extends Model
{
    protected $fillable = ['user_id', 'name'];

    // Mối quan hệ Nhiều-Nhiều với Note
    public function notes()
    {
        // Khai báo rõ tên bảng trung gian là 'note_label'
        return $this->belongsToMany(Note::class, 'note_label');
    }
}