@extends('layouts.app')

@section('content')
<style>
    /* --- BẢO VỆ BẢNG MÀU SUMMERNOTE KHỎI DARK MODE --- */
    [data-bs-theme="dark"] .note-editor .note-color-palette .note-color-btn {
        border: 1px solid rgba(255, 255, 255, 0.2) !important;
    }
    [data-bs-theme="dark"] .note-dropdown-menu.dropdown-menu {
        background-color: #2b2b2b !important; /* Đổi màu nền popup thành xám đen */
        border: 1px solid #444;
    }
    [data-bs-theme="dark"] .note-editor .note-dropdown-menu .dropdown-item {
        color: #fff !important; /* Đổi chữ trong popup thành màu trắng */
    }
    [data-bs-theme="dark"] .note-editor .note-dropdown-menu .dropdown-item:hover {
        background-color: #3b3b3b !important;
    }
    /* Khi web bật Dark Mode, nhuộm đen Summernote */
    [data-bs-theme="dark"] .note-editor.note-frame {
        border-color: #495057 !important; 
    }
    [data-bs-theme="dark"] .note-toolbar {
        background-color: #212529 !important; 
        border-bottom-color: #495057 !important;
    }
    [data-bs-theme="dark"] .note-btn {
        color: #f8f9fa !important; 
        background-color: transparent !important;
        border-color: #495057 !important;
    }
    [data-bs-theme="dark"] .note-btn:hover {
        background-color: #343a40 !important;
    }
    [data-bs-theme="dark"] .note-editing-area .note-editable {
        background-color: #2b3035 !important; /* Nền khu vực gõ tối */
        color: #f8f9fa !important; /* Chữ trắng */
    }
    [data-bs-theme="dark"] .note-statusbar {
        background-color: #212529 !important;
        border-top-color: #495057 !important;
    }
    /* Xử lý các menu thả xuống (dropdown) của thanh công cụ */
    [data-bs-theme="dark"] .note-dropdown-menu {
        background-color: #343a40 !important;
        border-color: #495057 !important;
    }
    [data-bs-theme="dark"] .note-dropdown-item {
        color: #f8f9fa !important;
    }
    [data-bs-theme="dark"] .note-dropdown-item:hover {
        background-color: #495057 !important;
    }
    [data-bs-theme="dark"] .note-modal-content {
        background-color: #212529 !important;
        color: #f8f9fa !important;
        border-color: #495057 !important;
    }
    [data-bs-theme="dark"] .note-modal-header {
        border-bottom-color: #495057 !important;
    }
</style>

<div class="container">
    @if(session('success'))
        <div class="alert alert-success alert-dismissible fade show" role="alert">
            {{ session('success') }}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        </div>
    @endif

    @if($errors->any())
        <div class="alert alert-danger alert-dismissible fade show" role="alert">
            @foreach ($errors->all() as $error)
                <div>{{ $error }}</div>
            @endforeach
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        </div>
    @endif

    <div class="row justify-content-center">
        <div class="col-md-8">
            
            <div class="card shadow-sm border-0">
                <div class="card-header bg-body fw-bold text-primary">✏️ Sửa Ghi chú</div>
                <div class="card-body">
                    <form id="note-form" action="{{ route('notes.update', $note->id) }}" method="POST" enctype="multipart/form-data">
                        @csrf
                        @method('PUT') 
                        <div class="mb-3">
                            <label class="form-label">Tiêu đề</label>
                            <input type="text" name="title" class="form-control" value="{{ $note->title }}" required>
                        </div>
                        <div class="mb-3">
                            <label class="form-label">Nội dung</label>
                            <textarea name="content" id="noteContent" class="form-control" rows="5">{{ $note->content }}</textarea>
                        </div>
                        <div class="mb-3">
                            <label class="form-label fw-bold">📸 Hình ảnh (Có thể chọn nhiều)</label>
                            
                        <div class="row g-2 mb-3" id="existing-images">
                            @foreach($note->images as $img)
                                <div class="col-4 col-md-3 position-relative" id="img-container-{{ $img->id }}">
                                    
                                    <img src="{{ asset($img->image_path) }}" 
                                        class="img-thumbnail w-100 shadow-sm" 
                                        style="height: 100px; object-fit: cover; cursor: zoom-in;"
                                        data-bs-toggle="modal" data-bs-target="#imageModal"
                                        onclick="document.getElementById('modalImage').src=this.src">
                                    
                                    <button type="button" class="btn btn-danger btn-sm position-absolute top-0 end-0 m-1 rounded-circle p-0 shadow" 
                                            style="width: 24px; height: 24px; line-height: 1;" 
                                            onclick="deleteNoteImage({{ $img->id }})" title="Xóa ảnh này">
                                        <i class="fa-solid fa-xmark"></i>
                                    </button>
                                    
                                </div>
                            @endforeach
                        </div>

                            <input type="file" name="images[]" id="imageInput" class="form-control" accept="image/*" multiple>
                            <small class="text-muted">Nhấn giữ phím Ctrl để chọn nhiều ảnh.</small>
                            <div class="mt-3 d-none" id="previewContainer">
                                <p class="text-danger small fw-bold">📸 Ảnh mới đang chờ đồng bộ:</p>
                                <div id="imagePreviewArea" class="d-flex flex-wrap justify-content-center gap-2">
                                    </div>
                            </div>
                        </div>
                        <div class="mb-3">
                            <label class="form-label fw-bold">🏷️ Chọn Nhãn</label>
                            <div class="border rounded p-2" style="max-height: 150px; overflow-y: auto;">
                                @forelse($labels as $label)
                                    <div class="form-check">
                                        <input class="form-check-input" type="checkbox" name="labels[]" value="{{ $label->id }}" id="label_{{ $label->id }}"
                                            {{ $note->labels->contains($label->id) ? 'checked' : '' }}>
                                        <label class="form-check-label" for="label_{{ $label->id }}">
                                            {{ $label->name }}
                                        </label>
                                    </div>
                                @empty
                                    <small class="text-muted">Bạn chưa có nhãn nào.</small>
                                @endforelse
                            </div>
                        </div>
                        <div class="d-flex justify-content-between align-items-center mt-4 border-top pt-3">
                            <a href="{{ route('notes.index') }}" class="btn btn-light">&larr; Trở về danh sách</a>
                            
                            <span id="save-status" class="fw-bold text-muted small">Mọi thay đổi sẽ được lưu tự động</span>
                        </div>
                        <div class="modal fade" id="imageModal" tabindex="-1" aria-hidden="true">
                            <div class="modal-dialog modal-dialog-centered modal-xl">
                                <div class="modal-content bg-transparent border-0">
                                    <div class="modal-header border-0 p-0 text-end d-block mb-2">
                                        <button type="button" class="btn-close btn-close-white fs-4" data-bs-dismiss="modal" aria-label="Close"></button>
                                    </div>
                                    <div class="modal-body p-0 text-center">
                                        <img id="modalImage" src="" class="img-fluid rounded shadow-lg" style="max-height: 90vh;">
                                    </div>
                                </div>
                            </div>
                        </div>
                        </form>
                </div>
            </div>

            <div class="card shadow-sm border-0 mt-4">
                <div class="card-header bg-body fw-bold text-success">🤝 Chia sẻ Ghi chú này</div>
                <div class="card-body">
                    <form action="{{ route('shared_notes.store', $note->id) }}" method="POST" class="mb-4">
                        @csrf
                        <div class="row g-2">
                            <div class="col-md-6">
                                <input type="email" name="email" class="form-control @error('email') is-invalid @enderror" placeholder="Nhập email người nhận..." required>
                                @error('email') <span class="text-danger small">{{ $message }}</span> @enderror
                            </div>
                            <div class="col-md-4">
                                <select name="role" class="form-select">
                                    <option value="viewer">👀 Chỉ xem (Viewer)</option>
                                    <option value="editor">✏️ Được sửa (Editor)</option>
                                </select>
                            </div>
                            <div class="col-md-2">
                                <button type="submit" class="btn btn-success w-100">Gửi</button>
                            </div>
                        </div>
                    </form>

                    @if($note->sharedUsers->count() > 0)
                        <h6 class="fw-bold text-muted mb-3">Danh sách đã chia sẻ:</h6>
                        <ul class="list-group list-group-flush">
                            @foreach($note->sharedUsers as $sharedUser)
                                <li class="list-group-item d-flex justify-content-between align-items-center px-0">
                                    <div>
                                        <strong>{{ $sharedUser->name }}</strong> <small class="text-muted">({{ $sharedUser->email }})</small>
                                        <span class="badge {{ $sharedUser->pivot->role == 'editor' ? 'bg-primary' : 'bg-secondary' }} ms-2">
                                            {{ $sharedUser->pivot->role == 'editor' ? 'Được sửa' : 'Chỉ xem' }}
                                        </span>
                                    </div>
                                    
                                    @if($note->user_id === Auth::id())
                                    <form action="{{ route('shared_notes.destroy', [$note->id, $sharedUser->id]) }}" method="POST" onsubmit="return confirm('Hủy quyền của người này?');">
                                        @csrf @method('DELETE')
                                        <button type="submit" class="btn btn-sm btn-outline-danger">Hủy quyền</button>
                                    </form>
                                    @endif
                                </li>
                            @endforeach
                        </ul>
                    @endif
                </div>
            </div>

            <div class="card shadow-sm border-0 mt-4 border-danger">
                <div class="card-header bg-body fw-bold text-danger">🔒 Bảo mật Ghi chú</div>
                <div class="card-body">
                    @if(!$note->password)
                        <p class="text-muted small">Ghi chú này hiện chưa được bảo vệ. Bất kỳ ai có quyền truy cập đều có thể xem.</p>
                        <form action="{{ route('notes.password.update', $note->id) }}" method="POST">
                            @csrf
                            <div class="row g-2">
                                <div class="col-md-5">
                                    <input type="password" name="password" class="form-control" placeholder="Nhập mật khẩu mới..." required>
                                </div>
                                <div class="col-md-5">
                                    <input type="password" name="password_confirmation" class="form-control" placeholder="Nhập lại mật khẩu để xác nhận..." required>
                                </div>
                                <div class="col-md-2">
                                    <button type="submit" class="btn btn-danger w-100">Khóa</button>
                                </div>
                            </div>
                        </form>
                    @else
                        <p class="text-success small fw-bold">✅ Ghi chú này đang được bảo vệ bằng mật khẩu an toàn.</p>
                        <form action="{{ route('notes.password.update', $note->id) }}" method="POST" class="mb-3">
                            @csrf
                            <div class="row g-2">
                                <div class="col-md-3">
                                    <input type="password" name="old_password" class="form-control @error('old_password') is-invalid @enderror" placeholder="Mật khẩu CŨ" required>
                                </div>
                                <div class="col-md-3">
                                    <input type="password" name="password" class="form-control" placeholder="Mật khẩu MỚI" required>
                                </div>
                                <div class="col-md-4">
                                    <input type="password" name="password_confirmation" class="form-control" placeholder="Xác nhận mật khẩu MỚI" required>
                                </div>
                                <div class="col-md-2">
                                    <button type="submit" class="btn btn-warning w-100">Đổi MK</button>
                                </div>
                            </div>
                        </form>

                        <form action="{{ route('notes.password.destroy', $note->id) }}" method="POST" onsubmit="return confirm('Bạn có chắc chắn muốn gỡ bỏ lớp bảo vệ này?');">
                            @csrf @method('DELETE')
                            <div class="row g-2">
                                <div class="col-md-10">
                                    <input type="password" name="old_password" class="form-control" placeholder="Nhập mật khẩu HIỆN TẠI để xác nhận gỡ bỏ..." required>
                                </div>
                                <div class="col-md-2">
                                    <button type="submit" class="btn btn-outline-danger w-100">Gỡ khóa</button>
                                </div>
                            </div>
                        </form>
                    @endif
                </div>
            </div>
        </div>
    </div>
</div>

<script src="https://code.jquery.com/jquery-3.6.0.min.js"></script>
<link href="https://cdn.jsdelivr.net/npm/summernote@0.8.18/dist/summernote-lite.min.css" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/summernote@0.8.18/dist/summernote-lite.min.js"></script>
<script src="https://cdn.socket.io/4.7.2/socket.io.min.js"></script>

<script>
    // --- KHAI BÁO BIẾN DÙNG CHUNG ---
    const noteId = "{{ $note->id }}";
    const form = document.getElementById('note-form');
    const saveStatus = document.getElementById('save-status');
    const localKey = 'offline_note_' + noteId; 
    let timeoutId;
    
    // ==========================================
    // PHẦN 1: TÍNH NĂNG XEM TRƯỚC ẢNH
    // ==========================================
    document.getElementById('imageInput').onchange = function() {
        const files = this.files;
        const previewContainer = document.getElementById('previewContainer');
        const imagePreviewArea = document.getElementById('imagePreviewArea');
        
        imagePreviewArea.innerHTML = '';
        
        if (files.length > 0) {
            previewContainer.classList.remove('d-none');
            Array.from(files).forEach(file => {
                const img = document.createElement('img');
                img.src = URL.createObjectURL(file);
                img.classList.add('img-thumbnail', 'shadow-sm');
                img.style.height = '100px';
                img.style.width = '100px';
                img.style.objectFit = 'cover';
                imagePreviewArea.appendChild(img);
            });
            autoSave();
        } else {
            previewContainer.classList.add('d-none');
        }
    }

    // ==========================================
    // PHẦN 2: REALTIME SOCKET.IO (CHIA SẺ)
    // ==========================================
    // LƯU Ý: Hiện tại đang để localhost:3000 để bạn test dưới máy mượt mà.
    // Khi chuẩn bị đẩy lên nộp bài, hãy đổi thành: https://socket-server-i95i.onrender.com
    const socket = io("https://socket-server-i95i.onrender.com");
    socket.emit('join-note', noteId);

    // ==========================================
    // PHẦN 3: KHỞI TẠO TRÌNH SOẠN THẢO SUMMERNOTE
    // ==========================================
    let isComposing = false; 
    let isFocused = false;

    $(document).ready(function() {
        $('#noteContent').summernote({
            placeholder: 'Bắt đầu viết những ý tưởng tuyệt vời của bạn...',
            tabsize: 2,
            height: 300,
            toolbar: [
                ['style', ['style']],
                ['font', ['bold', 'italic', 'underline', 'clear']],
                ['color', ['color']],
                ['para', ['ul', 'ol', 'paragraph']],
                ['view', ['fullscreen', 'codeview']]
            ],
            callbacks: {
                onInit: function() {
                    const editable = $(this).next().find('.note-editable');
                    
                    // Bắt sự kiện bộ gõ tiếng Việt để không bị văng chữ
                    editable.on('compositionstart', () => { isComposing = true; });
                    editable.on('compositionend', () => { isComposing = false; });
                    
                    // Bắt sự kiện người dùng đang click vào khung để gõ
                    editable.on('focus', () => { isFocused = true; });
                    editable.on('blur', () => { isFocused = false; });
                },
                onChange: function(contents, $editable) {
                    // Cập nhật giá trị vào form để auto-save lấy được dữ liệu chuẩn
                    document.getElementById('noteContent').value = contents;
                    
                    saveStatus.innerHTML = '<span class="text-muted">Đang chờ gõ xong...</span>';
                    clearTimeout(timeoutId);
                    timeoutId = setTimeout(autoSave, 1000); 

                    socket.emit('edit-note', {
                        noteId: noteId,
                        content: contents
                    });
                }
            }
        });

        socket.on('note-updated', (newContent) => {
            // LÁ CHẮN: Nếu người dùng đang gõ dở hoặc đang đặt chuột vào khung, KHÔNG load đè
            if (isComposing || isFocused) {
                return;
            }

            if (newContent !== $('#noteContent').summernote('code')) {
                $('#noteContent').summernote('code', newContent);
            }
        });

        // ==========================================
        // THÊM MỚI BƯỚC 3: XỬ LÝ ẢNH REAL-TIME Ở ĐÂY
        // ==========================================
        
        // Bắt sự kiện: CÓ NGƯỜI VỪA XÓA ẢNH
        socket.on('image-deleted', (deletedImageId) => {
            const container = document.getElementById('img-container-' + deletedImageId);
            if (container) {
                container.style.transition = "opacity 0.5s ease";
                container.style.opacity = "0";
                setTimeout(() => container.remove(), 500); 
            }
        });

        // Bắt sự kiện: CÓ NGƯỜI VỪA THÊM ẢNH MỚI
        socket.on('images-updated', () => {
            // Tải ngầm trang web hiện tại để lấy khung ảnh mới
            fetch(window.location.href)
            .then(response => response.text())
            .then(html => {
                const parser = new DOMParser();
                const doc = parser.parseFromString(html, 'text/html');
                const newImagesArea = doc.getElementById('existing-images').innerHTML;
                
                // Cập nhật nguyên khu vực ảnh
                document.getElementById('existing-images').innerHTML = newImagesArea;
            });
        });
        // ==========================================
        
        form.querySelector('input[name="title"]').addEventListener('input', () => {
            saveStatus.innerHTML = '<span class="text-muted">Đang chờ gõ xong...</span>';
            clearTimeout(timeoutId);
            timeoutId = setTimeout(autoSave, 1000); 
        });
    });

    // ==========================================
    // PHẦN 4: PWA - AUTO SAVE & OFFLINE
    // ==========================================
    document.addEventListener('DOMContentLoaded', function() {
        const savedData = localStorage.getItem(localKey);
        if (savedData) {
            const parsedData = JSON.parse(savedData);
            form.querySelector('input[name="title"]').value = parsedData.title;
            // Khôi phục vào Summernote nếu có offline
            if ($('#noteContent').length) {
                $('#noteContent').summernote('code', parsedData.content);
            }
            saveStatus.innerHTML = '<span class="text-warning fw-bold"><i class="fa-solid fa-file-import"></i> Đã khôi phục bản nháp Offline! Đang chờ mạng để đồng bộ...</span>';
        }
    });

    function autoSave() {
        const titleVal = form.querySelector('input[name="title"]').value;
        const contentVal = document.getElementById('noteContent').value;

        if (!navigator.onLine) {
            saveStatus.innerHTML = '<span class="text-warning"><i class="fa-solid fa-wifi-slash"></i> Mất mạng. Đã lưu an toàn vào máy!</span>';
            const noteData = { title: titleVal, content: contentVal };
            localStorage.setItem(localKey, JSON.stringify(noteData));
            return;
        }

        saveStatus.innerHTML = '<span class="text-primary"><i class="fa-solid fa-spinner fa-spin"></i> Đang đồng bộ...</span>';
        const formData = new FormData(form);
        
        fetch(form.action, {
            method: 'POST',
            body: formData,
            headers: {
                'X-Requested-With': 'XMLHttpRequest',
                'Accept': 'application/json'
            }
        })
        .then(response => response.json())
        .then(data => {
            if(data.success) {
                saveStatus.innerHTML = '<span class="text-success"><i class="fa-solid fa-check-double"></i> ' + data.message + '</span>';
                localStorage.removeItem(localKey);
                const imgInput = document.getElementById('imageInput');
                if (imgInput.files.length > 0) {
                    // THÊM DÒNG NÀY: Báo cho các máy khác biết có ảnh mới
                    socket.emit('update-images', { dataNoteId: noteId });

                    imgInput.value = ''; 
                    saveStatus.innerHTML = '<span class="text-success"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải lại ảnh...</span>';
                    location.reload(); // Máy người gửi vẫn F5 để tải ảnh gốc
                }
            }
        })
        .catch(error => {
            saveStatus.innerHTML = '<span class="text-danger"><i class="fa-solid fa-triangle-exclamation"></i> Lỗi máy chủ. Đã lưu cục bộ!</span>';
        });
    }

    window.addEventListener('online', function() {
        const savedData = localStorage.getItem(localKey);
        if (savedData) {
            saveStatus.innerHTML = '<span class="text-info fw-bold"><i class="fa-solid fa-rotate"></i> Có mạng! Đang đẩy dữ liệu lên máy chủ...</span>';
            autoSave(); 
        } else {
            saveStatus.innerHTML = '<span class="text-success"><i class="fa-solid fa-wifi"></i> Đã khôi phục kết nối!</span>';
        }
    });

    // ==========================================
    // PHẦN 5: XÓA ẢNH TRỰC TIẾP (AJAX)
    // ==========================================
    function deleteNoteImage(imageId) {
        if (!confirm('Bạn có chắc chắn muốn xóa vĩnh viễn ảnh này không?')) return;

        fetch('{{ url("note-images") }}/' + imageId, {
            method: 'DELETE',
            headers: {
                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute('content'),
                'Accept': 'application/json'
            }
        })
        .then(response => {
            if (!response.ok) throw new Error('Lỗi mạng hoặc quyền truy cập');
            return response.json();
        })
        .then(data => {
            if (data.success) {
                const container = document.getElementById('img-container-' + imageId);
                if (container) container.remove();
                saveStatus.innerHTML = '<span class="text-danger fw-bold"><i class="fa-solid fa-trash-can"></i> Đã xóa 1 ảnh!</span>';

                socket.emit('delete-image', { dataNoteId: noteId, imageId: imageId });
            }
        })
        .catch(error => {
            alert('Không thể xóa ảnh. Vui lòng kiểm tra lại kết nối!');
        });
    }
</script>
@endsection