<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('notes', function (Blueprint $table) {
            // Xóa cột is_pinned cũ (nếu có)
            if (Schema::hasColumn('notes', 'is_pinned')) {
                $table->dropColumn('is_pinned');
            }
            // Thêm cột pinned_at mới (lưu thời gian)
            $table->timestamp('pinned_at')->nullable()->after('password');
        });
    }

    public function down(): void
    {
        Schema::table('notes', function (Blueprint $table) {
            $table->dropColumn('pinned_at');
            $table->boolean('is_pinned')->default(false);
        });
    }
};
