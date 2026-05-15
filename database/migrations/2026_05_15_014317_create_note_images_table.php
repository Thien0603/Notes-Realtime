<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Tạo bảng mới để lưu nhiều ảnh
        Schema::create('note_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('note_id')->constrained()->onDelete('cascade');
            $table->string('image_path');
            $table->timestamps();
        });

        // 2. Xóa cột ảnh đơn cũ ở bảng notes
        Schema::table('notes', function (Blueprint $table) {
            $table->dropColumn('image_path');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('note_images');
        Schema::table('notes', function (Blueprint $table) {
            $table->string('image_path')->nullable();
        });
    }
};
