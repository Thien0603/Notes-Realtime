<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Note extends Model
{
    // Cho phép lưu các cột này vào Database
    protected $fillable = [
        'user_id', 
        'title', 
        'content',
        'image_path',
        'password',
        'pinned_at',
    ];
    
    protected $casts = [
        'pinned_at' => 'datetime',
    ];

    // Ghi chú này thuộc về một Người dùng (Chủ sở hữu)
    public function user()
    {
        return $this->belongsTo(User::class);
    }

    // Thêm đoạn này: Mối quan hệ Nhiều-Nhiều với Label
    public function labels()
    {
        return $this->belongsToMany(Label::class, 'note_label');
    }

    // Những người dùng ĐƯỢC chia sẻ ghi chú này
    public function sharedUsers()
    {
        return $this->belongsToMany(User::class, 'shared_notes')->withPivot('role')->withTimestamps();
    }

    public function images() {
        return $this->hasMany(NoteImage::class);
    }
}