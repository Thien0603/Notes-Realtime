@extends('layouts.app')

@section('content')
<div class="container">
    <div class="row mb-4 align-items-center">
        <div class="col">
            <h2 class="fw-bold text-success">🤝 Được chia sẻ với tôi</h2>
            <p class="text-muted">Những ghi chú mà người khác đã cấp quyền cho bạn.</p>
        </div>
    </div>

    <div class="row row-cols-1 row-cols-md-3 g-4">
        @forelse ($notes as $note)
            <div class="col">
                <div class="card h-100 shadow-sm border-success" style="border-width: 2px;">
                    <div class="card-header bg-body border-success d-flex justify-content-between align-items-center">
                        <span class="badge {{ $note->pivot->role == 'editor' ? 'bg-primary' : 'bg-secondary' }}">
                            {{ $note->pivot->role == 'editor' ? '✏️ Được sửa' : '👀 Chỉ xem' }}
                        </span>
                        <small class="text-muted" title="Thời gian được chia sẻ">{{ $note->pivot->created_at->format('d/m/Y H:i') }}</small>
                    </div>
                    <div class="card-body">
                        <h5 class="card-title fw-bold text-truncate">{{ $note->title }}</h5>
                        <p class="card-text text-muted small mb-3">
                            👤 <strong>Từ:</strong> {{ $note->user->name }} ({{ $note->user->email }})
                        </p>
                        
                        @if($note->pivot->role == 'editor')
                            <a href="{{ route('notes.edit', $note->id) }}" class="btn btn-outline-success w-100">Vào Chỉnh Sửa</a>
                        @else
                            <a href="{{ route('notes.edit', $note->id) }}" class="btn btn-outline-secondary w-100">Xem Nội Dung</a>
                        @endif
                    </div>
                </div>
            </div>
        @empty
            <div class="col-12 text-center py-5">
                <h5 class="text-muted">Chưa có ai chia sẻ ghi chú nào với bạn.</h5>
            </div>
        @endforelse
    </div>
</div>
@endsection