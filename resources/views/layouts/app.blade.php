<!doctype html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" data-bs-theme="{{ Auth::check() ? Auth::user()->theme : 'light' }}">
<head>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.2/css/all.min.css">
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">

    <meta name="csrf-token" content="{{ csrf_token() }}">

    <title>{{ config('app.name', 'Laravel') }}</title>
    <link rel="manifest" href="{{ asset('manifest.json') }}">

    <link rel="dns-prefetch" href="//fonts.bunny.net">
    <link href="https://fonts.bunny.net/css?family=Nunito" rel="stylesheet">

    <style>
        body.font-small { font-size: 0.85rem; }
        body.font-normal { font-size: 1rem; }
        body.font-large { font-size: 1.15rem; }
    </style>

    @vite(['resources/sass/app.scss', 'resources/js/app.js'])
</head>
<body class="font-{{ Auth::check() ? Auth::user()->font_size : 'normal' }}">
    <div id="offline-banner" class="bg-danger text-white text-center py-2 fw-bold d-none" style="position: sticky; top: 0; z-index: 1050;">
        <i class="fa-solid fa-wifi-slash"></i> BẠN ĐANG OFFLINE! Web đã tự động chuyển sang chế độ lưu cục bộ.
    </div>

    <script>
        window.addEventListener('online', () => document.getElementById('offline-banner').classList.add('d-none'));
        window.addEventListener('offline', () => document.getElementById('offline-banner').classList.remove('d-none'));
        // Kiểm tra ngay lúc vừa mở web
        if (!navigator.onLine) document.getElementById('offline-banner').classList.remove('d-none');
    </script>

    <div id="app">
        <nav class="navbar navbar-expand-md bg-body-tertiary shadow-sm">
            <div class="container">
                <a class="navbar-brand fw-bold text-primary" href="{{ Auth::check() ? route('notes.index') : url('/') }}">
                    <i class="fa-solid fa-book-journal-whills"></i> My Notes
                </a>
                @auth
                    @if(!request()->routeIs('notes.index') && !request()->routeIs('shared_notes.index'))
                        <button onclick="history.back()" class="btn btn-sm btn-light border ms-3 fw-bold shadow-sm rounded-pill px-3">
                            <i class="fa-solid fa-arrow-left"></i> Quay lại
                        </button>
                    @endif
                @endauth

                <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navbarSupportedContent">
                    <span class="navbar-toggler-icon"></span>
                </button>

                <div class="collapse navbar-collapse" id="navbarSupportedContent">
                    <ul class="navbar-nav me-auto"></ul>

                    <ul class="navbar-nav ms-auto">
                        @auth
                            <li class="nav-item">
                                <a class="nav-link fw-bold" href="{{ route('notes.index') }}">📝 Ghi chú</a>
                            </li>
                            <li class="nav-item">
                                <a class="nav-link fw-bold text-success" href="{{ route('shared_notes.index') }}">🤝 Được chia sẻ</a>
                            </li>
                            <li class="nav-item">
                                <a class="nav-link fw-bold" href="{{ route('labels.index') }}">🏷️ Nhãn</a>
                            </li>
                        @endauth
                        
                        @guest
                            @if (Route::has('login'))
                                <li class="nav-item">
                                    <a class="nav-link" href="{{ route('login') }}">Đăng nhập</a>
                                </li>
                            @endif

                            @if (Route::has('register'))
                                <li class="nav-item">
                                    <a class="nav-link" href="{{ route('register') }}">Đăng ký</a>
                                </li>
                            @endif
                        @else
                            <li class="nav-item dropdown">
                                <a id="navbarDropdown" class="nav-link dropdown-toggle d-flex align-items-center" href="#" role="button" data-bs-toggle="dropdown">
                                    @if(Auth::user()->avatar)
                                        <img src="{{ asset('storage/' . Auth::user()->avatar) }}" class="rounded-circle me-2" width="30" height="30" style="object-fit: cover;">
                                    @else
                                        <div class="bg-secondary text-white rounded-circle d-inline-flex align-items-center justify-content-center me-2" style="width: 30px; height: 30px; font-size: 0.9rem;">
                                            {{ strtoupper(substr(Auth::user()->name, 0, 1)) }}
                                        </div>
                                    @endif
                                    {{ Auth::user()->name }}
                                </a>

                                <div class="dropdown-menu dropdown-menu-end {{ Auth::check() && Auth::user()->theme == 'dark' ? 'dropdown-menu-dark' : '' }}" aria-labelledby="navbarDropdown">
                                    
                                    <a class="dropdown-item" href="{{ route('profile.edit') }}">
                                        👤 Hồ sơ cá nhân
                                    </a>

                                    <div class="dropdown-divider"></div>

                                    <a class="dropdown-item text-danger" href="{{ route('logout') }}"
                                       onclick="event.preventDefault(); document.getElementById('logout-form').submit();">
                                        🚪 Đăng xuất
                                    </a>

                                    <form id="logout-form" action="{{ route('logout') }}" method="POST" class="d-none">
                                        @csrf
                                    </form>
                                </div>
                            </li>
                        @endguest
                    </ul>
                </div>
            </div>
        </nav>

        <main class="py-4">
            @if(Auth::check() && !Auth::user()->hasVerifiedEmail())
                <div class="container mb-3">
                    <div class="alert alert-warning text-center fw-bold shadow-sm" role="alert">
                        ⚠️ Tài khoản của bạn chưa được xác thực! Vui lòng kiểm tra email để kích hoạt.
                        <form class="d-inline" method="POST" action="{{ route('verification.resend') }}">
                            @csrf
                            <button type="submit" class="btn btn-link p-0 m-0 align-baseline text-danger fw-bold" style="text-decoration: none;">
                                Nhấn vào đây để gửi lại email kích hoạt
                            </button>.
                        </form>
                    </div>
                </div>
            @endif
            @yield('content')
        </main>
    </div>

    <script>
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('/sw.js')
                    .then(registration => {
                        console.log('PWA Service Worker đã đăng ký thành công!', registration);
                    })
                    .catch(error => {
                        console.log('Lỗi đăng ký Service Worker:', error);
                    });
            });
        }
    </script>

    <script>
        document.addEventListener('DOMContentLoaded', function() {
            // Đặt đồng hồ đếm ngược 7 giây
            setTimeout(function() {
                // Tìm tất cả các bảng thông báo có nút tắt (alert-dismissible)
                let alerts = document.querySelectorAll('.alert-dismissible');
                
                alerts.forEach(function(alert) {
                    // Bước 1: Kích hoạt hiệu ứng mờ dần của Bootstrap
                    alert.classList.remove('show');
                    
                    // Bước 2: Chờ 300ms cho mờ hẳn rồi xóa luôn thẻ HTML cho sạch giao diện
                    setTimeout(() => alert.remove(), 300); 
                });
            }, 4000);
        });
    </script>
</body>
</html>