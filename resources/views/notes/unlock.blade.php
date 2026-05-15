@extends('layouts.app')

@section('content')
<div class="container mt-5">
    <div class="row justify-content-center">
        <div class="col-md-5 text-center">
            <h1 class="display-1 text-danger">🔒</h1>
            <h3 class="fw-bold mt-3">Ghi chú đã bị khóa</h3>
            <p class="text-muted">Ghi chú <strong>"{{ $note->title }}"</strong> được bảo vệ bằng mật khẩu. Vui lòng nhập mật khẩu để tiếp tục.</p>

            <form action="{{ route('notes.password.unlock', $note->id) }}" method="POST" class="mt-4">
                @csrf
                <div class="input-group mb-3 shadow-sm">
                    <input type="password" name="password" class="form-control form-control-lg @error('password') is-invalid @enderror" placeholder="Nhập mật khẩu..." required autofocus>
                    <button class="btn btn-danger btn-lg" type="submit">Mở khóa</button>
                </div>
                @error('password') 
                    <div class="text-danger small fw-bold text-start">{{ $message }}</div>
                @enderror
            </form>
            
            <a href="{{ route('notes.index') }}" class="text-decoration-none text-muted mt-3 d-block">&larr; Quay lại danh sách</a>
        </div>
    </div>
</div>
@endsection