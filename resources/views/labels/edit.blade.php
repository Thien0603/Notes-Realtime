@extends('layouts.app')

@section('content')
<div class="container">
    <div class="row justify-content-center">
        <div class="col-md-6">
            <div class="card shadow-sm border-0">
                <div class="card-header bg-white fw-bold text-primary">✏️ Sửa Tên Nhãn</div>
                <div class="card-body">
                    <form action="{{ route('labels.update', $label->id) }}" method="POST">
                        @csrf @method('PUT')
                        <div class="mb-3">
                            <label class="form-label">Tên nhãn</label>
                            <input type="text" name="name" class="form-control" value="{{ $label->name }}" required>
                        </div>
                        <div class="d-flex justify-content-between">
                            <a href="{{ route('labels.index') }}" class="btn btn-light">Hủy</a>
                            <button type="submit" class="btn btn-primary">Lưu Thay Đổi</button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection