@extends('layouts.app')

@section('content')
<div class="container">
    
    @if(session('success'))
        <div class="alert alert-success alert-dismissible fade show" role="alert">
            {{ session('success') }}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        </div>
    @endif

    <div class="row">
        <div class="col-md-6 mb-4">
            <div class="card shadow-sm border-0 h-100">
                <div class="card-header bg-body fw-bold">👤 Thông tin cá nhân</div>
                <div class="card-body">
                    <form action="{{ route('profile.update') }}" method="POST" enctype="multipart/form-data">
                        @csrf
                        @method('PATCH')

                        <div class="mb-4 text-center">
                            @if(Auth::user()->avatar)
                                <img src="{{ asset('storage/' . Auth::user()->avatar) }}" class="rounded-circle shadow-sm mb-3" width="120" height="120" style="object-fit: cover; border: 3px solid #0d6efd;">
                            @else
                                <div class="bg-secondary text-white rounded-circle d-inline-flex align-items-center justify-content-center shadow-sm mb-3" style="width: 120px; height: 120px; font-size: 3rem; border: 3px solid #ccc;">
                                    {{ strtoupper(substr(Auth::user()->name, 0, 1)) }}
                                </div>
                            @endif
                            <input type="file" name="avatar" class="form-control form-control-sm mx-auto" accept="image/*" style="max-width: 300px;">
                            <small class="text-muted">Chọn ảnh định dạng JPG, PNG (Tối đa 2MB)</small>
                            @error('avatar') <div class="text-danger small mt-1">{{ $message }}</div> @enderror
                        </div>

                        <div class="mb-3">
                            <label class="form-label fw-bold">Họ và Tên</label>
                            <input type="text" name="name" class="form-control @error('name') is-invalid @enderror" value="{{ Auth::user()->name }}" required>
                            @error('name') <span class="text-danger small">{{ $message }}</span> @enderror
                        </div>

                        <div class="mb-4">
                            <label class="form-label fw-bold">Email (Không thể đổi)</label>
                            <input type="email" class="form-control bg-body-secondary" value="{{ Auth::user()->email }}" readonly>
                        </div>

                        <div class="row mb-4 bg-body-tertiary p-3 rounded border">
                            <h5 class="fw-bold text-primary mb-3">⚙️ Tùy chỉnh Giao diện</h5>
                            
                            <div class="col-md-6 mb-3">
                                <label class="form-label fw-bold">🎨 Chế độ hiển thị</label>
                                <select name="theme" class="form-select border-primary">
                                    <option value="light" {{ Auth::user()->theme == 'light' ? 'selected' : '' }}>☀️ Sáng (Mặc định)</option>
                                    <option value="dark" {{ Auth::user()->theme == 'dark' ? 'selected' : '' }}>🌙 Tối (Dark Mode)</option>
                                </select>
                            </div>
                            
                            <div class="col-md-6 mb-3">
                                <label class="form-label fw-bold">🔠 Kích thước chữ</label>
                                <select name="font_size" class="form-select border-primary">
                                    <option value="small" {{ Auth::user()->font_size == 'small' ? 'selected' : '' }}>Nhỏ</option>
                                    <option value="normal" {{ Auth::user()->font_size == 'normal' ? 'selected' : '' }}>Bình thường</option>
                                    <option value="large" {{ Auth::user()->font_size == 'large' ? 'selected' : '' }}>Lớn</option>
                                </select>
                            </div>
                        </div>

                        <div class="d-flex justify-content-end mt-4 border-top pt-3">
                            <a href="{{ route('notes.index') }}" class="btn btn-light me-2">Hủy</a>
                            <button type="submit" class="btn btn-primary fw-bold px-4">💾 Lưu Thay Đổi</button>
                        </div>
                    </form>
                </div>
            </div>
        </div>

        <div class="col-md-6 mb-4">
            <div class="card shadow-sm border-0 h-100">
                <div class="card-header bg-body fw-bold text-danger">🔐 Đổi Mật Khẩu</div>
                <div class="card-body">
                    <form action="{{ route('profile.password') }}" method="POST">
                        @csrf
                        @method('PUT')
                        
                        <div class="mb-3">
                            <label class="form-label">Mật khẩu hiện tại</label>
                            <input type="password" name="current_password" class="form-control @error('current_password') is-invalid @enderror" required>
                            @error('current_password') <span class="text-danger small">{{ $message }}</span> @enderror
                        </div>

                        <div class="mb-3">
                            <label class="form-label">Mật khẩu Mới</label>
                            <input type="password" name="password" class="form-control @error('password') is-invalid @enderror" required>
                            @error('password') <span class="text-danger small">{{ $message }}</span> @enderror
                        </div>

                        <div class="mb-3">
                            <label class="form-label">Xác nhận Mật khẩu Mới</label>
                            <input type="password" name="password_confirmation" class="form-control" required>
                        </div>

                        <button type="submit" class="btn btn-danger w-100">Đổi Mật Khẩu</button>
                    </form>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection