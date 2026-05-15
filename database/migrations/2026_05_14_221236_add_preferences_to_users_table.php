<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('avatar')->nullable()->after('password');
            $table->string('theme')->default('light')->after('avatar'); // Lưu giao diện Sáng/Tối
            $table->string('font_size')->default('normal')->after('theme'); // Lưu Cỡ chữ
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['avatar', 'theme', 'font_size']);
        });
    }
};
