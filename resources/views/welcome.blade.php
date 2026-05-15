@extends('layouts.app')

@section('content')
<div class="container py-5">
    <div class="row align-items-center min-vh-75">
        <div class="col-md-6 text-center text-md-start mb-5 mb-md-0">
            <h1 class="display-4 fw-bolder text-primary mb-3">
                Quản lý Ghi chú <br> Thông minh & Bảo mật
            </h1>
            <p class="lead text-muted mb-4">
                Lưu trữ mọi ý tưởng, đính kèm hình ảnh, khóa bảo vệ bằng mật khẩu và chia sẻ dễ dàng với bạn bè. Tất cả trong một nền tảng duy nhất.
            </p>
            
            @auth
                <a href="{{ route('notes.index') }}" class="btn btn-primary btn-lg px-5 rounded-pill shadow-sm fw-bold">
                    Vào không gian làm việc <i class="fa-solid fa-arrow-right ms-2"></i>
                </a>
            @else
                <div class="d-flex justify-content-center justify-content-md-start gap-3">
                    <a href="{{ route('login') }}" class="btn btn-primary btn-lg px-4 rounded-pill shadow-sm fw-bold">Đăng nhập</a>
                    <a href="{{ route('register') }}" class="btn btn-outline-primary btn-lg px-4 rounded-pill shadow-sm fw-bold">Đăng ký ngay</a>
                </div>
            @endauth
        </div>
        
        <div class="col-md-6 text-center">
            <i class="fa-solid fa-cloud-arrow-up text-primary" style="font-size: 15rem; opacity: 0.8;"></i>
        </div>
    </div>
</div>
@endsection