@extends('layouts.app')

@section('content')
<style>
    /* 1. Làm nền trang hơi xám để tôn thẻ lên */
    body { background-color: #f4f6f9 !important; }
    [data-bs-theme="dark"] body { background-color: #121212 !important; }

    /* 2. Định dạng thẻ ghi chú: Bo góc, viền mờ và THÊM BÓNG ĐỔ MẶC ĐỊNH */
    .note-card {
        border-radius: 16px !important;
        border: 1px solid rgba(0,0,0,0.08) !important;
        transition: all 0.3s ease-in-out;
        background-color: var(--bs-body-bg);
        box-shadow: 0 4px 10px rgba(0,0,0,0.06) !important; /* Bóng đổ tách nền tĩnh */
    }
    [data-bs-theme="dark"] .note-card {
        border: 1px solid rgba(255,255,255,0.1) !important;
        box-shadow: 0 4px 10px rgba(0,0,0,0.4) !important;
    }

    /* 3. Hiệu ứng: Khi trỏ chuột vào thì nhấc bổng lên và bóng to hơn */
    .note-card:hover {
        transform: translateY(-6px);
        box-shadow: 0 15px 30px rgba(0,0,0,0.15) !important;
        border-color: #0d6efd !important;
    }
    [data-bs-theme="dark"] .note-card:hover {
        box-shadow: 0 15px 30px rgba(0,0,0,0.6) !important;
    }

    /* 4. Làm mềm mại các huy hiệu (Nhãn) */
    .badge-soft {
        background-color: rgba(13, 110, 253, 0.1) !important;
        color: #0d6efd !important;
        border: 1px solid rgba(13, 110, 253, 0.2);
    }
    [data-bs-theme="dark"] .badge-soft {
        background-color: rgba(13, 110, 253, 0.2) !important;
        color: #6ea8fe !important;
    }
</style>

<div class="container">
    @if(session('success'))
        <div class="alert alert-success alert-dismissible fade show" role="alert">
            {{ session('success') }}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        </div>
    @endif
    
    <div class="d-flex justify-content-between align-items-center mb-4">
        <h2 class="fw-bold">📝 Ghi chú của tôi</h2>
        <div class="d-flex align-items-center">
            <div class="btn-group me-3" role="group">
                <button type="button" class="btn btn-outline-primary active" id="btn-grid" title="Chế độ lưới (Grid)">
                    <i class="fa-solid fa-table-cells-large"></i> Lưới
                </button>
                <button type="button" class="btn btn-outline-primary" id="btn-list" title="Chế độ danh sách (List)">
                    <i class="fa-solid fa-list"></i> Danh sách
                </button>
            </div>
            
            <a href="{{ route('notes.create') }}" class="btn btn-primary fw-bold shadow-sm">
                + Tạo Ghi chú mới
            </a>
        </div>
    </div>

    <div class="row mb-4">
        <div class="col-md-8 offset-md-2">
            <form action="{{ route('notes.index') }}" method="GET" id="search-form">
                <div class="input-group shadow-sm">
                    <select name="label" id="filter-label" class="form-select border-primary" style="max-width: 200px;">
                        <option value="">🏷️ Tất cả Nhãn</option>
                        @foreach($labels as $lbl)
                            <option value="{{ $lbl->id }}" {{ request('label') == $lbl->id ? 'selected' : '' }}>
                                {{ $lbl->name }}
                            </option>
                        @endforeach
                    </select>

                    <input type="text" name="search" id="search-input" class="form-control border-primary" placeholder="🔍 Tìm tiêu đề, nội dung..." value="{{ request('search') }}">
                    
                    @if(request('search') || request('label'))
                        <a href="{{ route('notes.index') }}" class="btn btn-outline-danger" title="Xóa bộ lọc">X</a>
                    @endif
                </div>
            </form>
        </div>
    </div>

    <div class="row" id="notes-container">
        @forelse ($notes as $note)
            <div class="col-md-4 mb-4 note-item">
                <div class="card h-100 border-0 note-card {{ $note->pinned_at ? 'border-top border-warning border-4' : '' }}">
                    <div class="card-body">
                        
                        <div class="mb-2">
                            @if($note->pinned_at)
                                <span class="badge bg-warning text-dark me-1 shadow-sm" title="Đã ghim"><i class="fa-solid fa-thumbtack"></i> Ghim</span>
                            @endif
                            
                            @if($note->password)
                                <span class="badge bg-danger text-white me-1 shadow-sm" title="Cần mật khẩu"><i class="fa-solid fa-lock"></i> Khóa</span>
                            @endif

                            @if($note->sharedUsers && $note->sharedUsers->count() > 0)
                                <span class="badge bg-success text-white me-1 shadow-sm" title="Đang chia sẻ"><i class="fa-solid fa-user-group"></i> Chia sẻ</span>
                            @endif
                        </div>

                        <a href="{{ route('notes.edit', $note->id) }}" class="text-decoration-none text-body d-block mt-3">
                            
                            <h5 class="card-title fw-bold" style="line-height: 1.4;">{{ $note->title }}</h5>
                            
                            <div class="mb-3">
                                @foreach($note->labels as $label)
                                    <span class="badge badge-soft me-1 rounded-pill px-2">{{ $label->name }}</span>
                                @endforeach
                            </div>

                            @if($note->images->count() > 0)
                                <div class="text-center mb-3 position-relative">
                                    <img src="{{ asset('storage/' . $note->images->first()->image_path) }}" class="img-fluid rounded shadow-sm" style="height: 180px; width: 100%; object-fit: cover;">
                                    @if($note->images->count() > 1)
                                        <span class="badge bg-dark position-absolute bottom-0 end-0 m-2 opacity-75 shadow"><i class="fa-regular fa-images"></i> +{{ $note->images->count() - 1 }}</span>
                                    @endif
                                </div>
                            @endif
                            
                            <p class="card-text text-muted" style="display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;">
                                {{ $note->password ? '••••••••••••••••' : strip_tags($note->content) }}
                            </p>
                            
                        </a>
                    </div>

                    <div class="card-footer bg-transparent border-0 d-flex justify-content-between align-items-center pb-3">
                        <small class="text-muted">{{ $note->updated_at->diffForHumans() }}</small>
                        <div class="d-flex gap-2">
                            
                            <form action="{{ route('notes.pin', $note->id) }}" method="POST">
                                @csrf @method('PATCH')
                                <button type="submit" class="btn btn-sm {{ $note->pinned_at ? 'btn-warning' : 'btn-outline-warning' }}">
                                    <i class="fa-solid fa-thumbtack"></i> {{ $note->pinned_at ? 'Bỏ ghim' : 'Ghim' }}
                                </button>
                            </form>

                            <a href="{{ route('notes.edit', $note->id) }}" class="btn btn-sm btn-outline-secondary">Sửa</a>
                            
                            <form action="{{ route('notes.destroy', $note->id) }}" method="POST" onsubmit="return confirm('Xóa ghi chú này?');">
                                @csrf @method('DELETE')
                                <button type="submit" class="btn btn-sm btn-outline-danger">Xóa</button>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        @empty
            <div class="col-12 text-center py-5">
                <h4 class="text-muted">Bạn chưa có ghi chú nào. Hãy tạo cái đầu tiên nhé!</h4>
            </div>
        @endforelse

        @if($notes->hasPages())
            <div class="col-12 mt-4 d-flex flex-column align-items-center">
                <div class="text-muted small mb-2 fw-bold bg-body px-3 py-1 rounded shadow-sm">
                    Trang {{ $notes->currentPage() }} / {{ $notes->lastPage() }}
                </div>
                <div>
                    {{ $notes->links('pagination::bootstrap-5') }}
                </div>
            </div>
        @endif

    </div>
</div>

<script>
    document.addEventListener('DOMContentLoaded', function() {
        
        // --- PHẦN 1: GIAO DIỆN GRID/LIST ---
        const btnGrid = document.getElementById('btn-grid');
        const btnList = document.getElementById('btn-list');
        const notesContainer = document.getElementById('notes-container');

        function applyView(view) {
            const items = document.querySelectorAll('.note-item'); 
            
            if (view === 'list') {
                btnList.classList.add('active');
                btnGrid.classList.remove('active');
                items.forEach(item => {
                    item.classList.remove('col-md-4');
                    item.classList.add('col-12');
                });
            } else {
                btnGrid.classList.add('active');
                btnList.classList.remove('active');
                items.forEach(item => {
                    item.classList.remove('col-12');
                    item.classList.add('col-md-4');
                });
            }
            localStorage.setItem('noteView', view);
        }

        applyView(localStorage.getItem('noteView') || 'grid');
        btnGrid.addEventListener('click', () => applyView('grid'));
        btnList.addEventListener('click', () => applyView('list'));

        // --- PHẦN 2: TÌM KIẾM THỜI GIAN THỰC (LIVE SEARCH) ---
        const searchInput = document.getElementById('search-input');
        const filterLabel = document.getElementById('filter-label');
        const searchForm = document.getElementById('search-form');
        let searchTimeout;

        searchForm.addEventListener('submit', function(e) {
            e.preventDefault();
        });

        function performSearch() {
            const searchValue = searchInput.value;
            const labelValue = filterLabel.value;
            
            notesContainer.style.opacity = '0.5';

            const url = `{{ route('notes.index') }}?search=${encodeURIComponent(searchValue)}&label=${encodeURIComponent(labelValue)}`;

            fetch(url)
                .then(response => response.text())
                .then(html => {
                    const parser = new DOMParser();
                    const doc = parser.parseFromString(html, 'text/html');
                    const newContent = doc.getElementById('notes-container').innerHTML;
                    
                    notesContainer.innerHTML = newContent;
                    notesContainer.style.opacity = '1';

                    applyView(localStorage.getItem('noteView') || 'grid');
                });
        }

        searchInput.addEventListener('input', function() {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(performSearch, 300);
        });

        filterLabel.addEventListener('change', performSearch);
    });
</script>
@endsection