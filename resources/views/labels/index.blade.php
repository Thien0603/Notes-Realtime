@extends('layouts.app')

@section('content')
<div class="container">
    <div class="row">
        <div class="col-md-4 mb-4">
            <div class="card shadow-sm border-0">
                <div class="card-header bg-body fw-bold">➕ Thêm Nhãn mới</div>
                <div class="card-body">
                    <form action="{{ route('labels.store') }}" method="POST">
                        @csrf
                        <div class="input-group">
                            <input type="text" name="name" class="form-control" placeholder="Tên nhãn (vd: Học tập)..." required>
                            <button type="submit" class="btn btn-primary">Thêm</button>
                        </div>
                    </form>
                </div>
            </div>
        </div>

        <div class="col-md-8">
            @if(session('success'))
                <div class="alert alert-success alert-dismissible fade show" role="alert">
                    {{ session('success') }}
                    <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
                </div>
            @endif

            <div class="card shadow-sm border-0">
                <div class="card-header bg-body fw-bold">🏷️ Danh sách Nhãn của tôi</div>
                <ul class="list-group list-group-flush">
                    @forelse ($labels as $label)
                        <li class="list-group-item d-flex justify-content-between align-items-center">
                            <span class="badge bg-secondary rounded-pill fs-6">{{ $label->name }}</span>
                            
                            <div class="d-flex gap-2">
                                <a href="{{ route('labels.edit', $label->id) }}" class="btn btn-sm btn-outline-secondary">Sửa</a>
                                <form action="{{ route('labels.destroy', $label->id) }}" method="POST" onsubmit="return confirm('Xóa nhãn này?');">
                                    @csrf @method('DELETE')
                                    <button class="btn btn-sm btn-outline-danger">Xóa</button>
                                </form>
                            </div>
                        </li>
                    @empty
                        <li class="list-group-item text-muted text-center py-4">Bạn chưa tạo nhãn nào.</li>
                    @endforelse
                </ul>
            </div>
        </div>
    </div>
</div>
@endsection