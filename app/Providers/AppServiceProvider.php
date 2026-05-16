<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use Illuminate\Pagination\Paginator;
use Illuminate\Support\Facades\URL; // THÊM DÒNG NÀY Ở TRÊN CÙNG

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Paginator::useBootstrapFive();
        
        // THÊM ĐOẠN NÀY ĐỂ ÉP HTTPS KHI ĐƯA LÊN MẠNG
        if (config('app.env') !== 'local') {
            URL::forceScheme('https');
        }
    }
}