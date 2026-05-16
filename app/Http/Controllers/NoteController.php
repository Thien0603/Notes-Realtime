<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\Storage;
use App\Models\Note;
use App\Models\Label;
use Illuminate\Support\Facades\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class NoteController extends Controller
{
    public function index(Request $request)
    {
        // 1. Lấy danh sách TẤT CẢ các Nhãn để làm Menu lọc
        $labels = Label::where('user_id', Auth::id())->get();

        // 2. Bắt đầu bộ khung truy vấn lấy Ghi chú của User hiện tại
        $query = Note::with('labels')->where('user_id', Auth::id());

        // 3. Nếu người dùng gõ từ khóa tìm kiếm (Lọc theo chữ)
        if ($request->has('search') && $request->search != '') {
            $keyword = $request->search;
            $query->where(function($q) use ($keyword) {
                $q->where('title', 'like', '%' . $keyword . '%')
                  ->orWhere('content', 'like', '%' . $keyword . '%');
            });
        }

        // 4. Nếu người dùng chọn lọc theo Nhãn
        if ($request->has('label') && $request->label != '') {
            $labelId = $request->label;
            $query->whereHas('labels', function($q) use ($labelId) {
                $q->where('labels.id', $labelId);
            });
        }

        // 5. CHỐT HẠ: Lắp bộ Sắp xếp (Ưu tiên Ghim, sau đó đến Thời gian sửa) và Kéo dữ liệu ra
        $notes = $query->orderByDesc('pinned_at')
                       ->orderByDesc('updated_at')
                       ->paginate(12)->withQueryString();
        
        return view('notes.index', compact('notes', 'labels'));
    }

    public function create()
    {
        // 1. Tạo ngay 1 ghi chú trống trong Database
        $note = Note::create([
            'user_id' => Auth::id(),
            'title' => 'Ghi chú chưa có tên',
            'content' => '',
        ]);

        // 2. Chuyển thẳng sang trang Sửa (Dùng chung 1 giao diện đúng yêu cầu)
        return redirect()->route('notes.edit', $note->id);
    }

    public function store(Request $request)
    {
        $request->validate([
            'title' => 'required|max:255',
            'image' => 'nullable|image|mimes:jpeg,png,jpg,gif|max:2048', // Bắt buộc là file ảnh, tối đa 2MB
        ]);

        $imagePath = null;
        // NẾU CÓ ẢNH -> LƯU THẲNG RA PUBLIC
        if ($request->hasFile('image')) {
            $file = $request->file('image');
            // Tạo tên file không bị trùng
            $filename = time() . '_' . uniqid() . '.' . $file->getClientOriginalExtension();
            // Đưa thẳng vào public/uploads
            $file->move(public_path('uploads'), $filename);
            $imagePath = 'uploads/' . $filename;
        }

        $note = Note::create([
            'user_id' => Auth::id(),
            'title' => $request->title,
            'content' => $request->content,
            'image_path' => $imagePath,
        ]);

        if ($request->has('labels')) {
            $note->labels()->attach($request->labels);
        }

        return redirect()->route('notes.index')->with('success', '🎉 Đã tạo ghi chú thành công!');
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        //
    }

    public function edit(Note $note)
    {
        if ($note->password) {
            $unlocked = session('unlocked_notes', []);
            // Nếu ID của ghi chú chưa nằm trong danh sách đã mở khóa -> Chuyển sang trang nhập mật khẩu
            if (!in_array($note->id, $unlocked)) {
                return view('notes.unlock', compact('note'));
            }
        }

        // 1. Lấy thông tin User đang đăng nhập
        $user = Auth::user();

        // 2. Kiểm tra xem User này có phải chủ sở hữu không
        $isOwner = $note->user_id === $user->id;

        // 3. Kiểm tra xem User này có được chia sẻ và có quyền chỉnh sửa không
        $isEditor = $note->sharedUsers()
                        ->where('user_id', $user->id)
                        ->where('shared_notes.role', 'editor')
                        ->exists();

        // Nếu không phải chủ và cũng không phải người có quyền sửa thì chặn lại
        if (!$isOwner && !$isEditor) {
            abort(403, 'Bạn không có quyền chỉnh sửa ghi chú này.');
        }

        // Nếu thỏa mãn, lấy danh sách nhãn để hiển thị ra form như bình thường
        $labels = Label::where('user_id', $user->id)->get();
        return view('notes.edit', compact('note', 'labels'));
    }

    
    public function update(Request $request, Note $note)
    {
        // 1. Bảo mật: Xác nhận quyền (Chủ sở hữu HOẶC Người được cấp quyền sửa)
        $isOwner = $note->user_id === Auth::id();
        $isEditor = $note->sharedUsers()
                        ->where('user_id', Auth::id())
                        ->where('shared_notes.role', 'editor')
                        ->exists();

        if (!$isOwner && !$isEditor) {
            abort(403, 'Bạn không có quyền lưu chỉnh sửa ghi chú này.');
        }

        // 2. Kiểm tra dữ liệu gửi lên (Thêm luật cho file ảnh)
        $request->validate([
            'title' => 'required|max:255',
            // ĐỔI 'image' THÀNH 'images.*' ĐỂ KIỂM TRA TỪNG TẤM ẢNH TRONG MẢNG
            'images.*' => 'nullable|image|mimes:jpeg,png,jpg,gif|max:2048',
        ], [
            'images.*.max' => 'Mỗi ảnh không được vượt quá 2MB.',
            'images.*.image' => 'File tải lên phải là định dạng hình ảnh.'
        ]);

        // 3. Chuẩn bị mảng dữ liệu để cập nhật
        $updateData = [
            'title' => $request->title,
            'content' => $request->content,
        ];

        // 4. Xử lý upload NHIỀU ảnh
        if ($request->hasFile('images')) {
            foreach ($request->file('images') as $file) {
                $filename = time() . '_' . uniqid() . '.' . $file->getClientOriginalExtension();
                $file->move(public_path('uploads'), $filename);
                // Lưu vào database
                $note->images()->create(['image_path' => 'uploads/' . $filename]);
            }
        }

        // 5. Cập nhật tất cả vào Database
        $note->update($updateData);

        // ĐÃ SỬA: Chỉ "Chủ sở hữu" (Owner) mới được quyền sửa Nhãn. 
        // Tài khoản được chia sẻ (Editor) không được chạm vào Nhãn của người khác.
        if ($isOwner) {
            if ($request->has('labels')) {
                $note->labels()->sync($request->labels);
            } else {
                $note->labels()->detach();
            }
        }

        // --- NẾU LÀ YÊU CẦU TỪ JAVASCRIPT (AUTO-SAVE), TRẢ VỀ KẾT QUẢ NGẦM ---
        if ($request->ajax() || $request->wantsJson()) {
            return response()->json([
                'success' => true,
                'message' => 'Đã lưu tự động lúc ' . now()->format('H:i:s')
            ]);
        }

        return redirect()->route('notes.index')->with('success', '✏️ Đã cập nhật ghi chú thành công!');
    }

    public function destroy(Note $note)
    {
        // Bảo mật: Chỉ chủ nhân mới được xóa
        if ($note->user_id !== Auth::id()) {
            abort(403);
        }

        $note->delete();

        return redirect()->route('notes.index')->with('success', '🗑️ Đã xóa ghi chú!');
    }

    public function togglePin(Note $note)
    {
        if ($note->user_id !== Auth::id()) abort(403);
        
        // Thêm dòng này: Tạm thời tắt chức năng tự động cập nhật thời gian
        $note->timestamps = false; 
        
        // Nếu đang ghim thì gỡ, nếu chưa thì ghim
        $note->update([
            'pinned_at' => $note->pinned_at ? null : now()
        ]);
        
        return back()->with('success', $note->pinned_at ? '📌 Đã ghim ghi chú lên đầu!' : '📍 Đã bỏ ghim ghi chú!');
    }

    public function deleteImage($id)
    {
        $image = \App\Models\NoteImage::findOrFail($id);

        // Bảo mật: Đảm bảo ảnh này thuộc về ghi chú của người đang đăng nhập
        if ($image->note->user_id !== Auth::id()) {
            return response()->json(['success' => false], 403);
        }
        
        if ($image->image_path) {
            $fullPath = public_path($image->image_path);
            if (file_exists($fullPath)) {
                unlink($fullPath);
            }
        }

        // 2. Xóa dữ liệu trong Database
        $image->delete();

        return response()->json(['success' => true, 'message' => 'Đã xóa ảnh']);
    }
}
