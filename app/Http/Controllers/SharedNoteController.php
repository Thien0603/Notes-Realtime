<?php

namespace App\Http\Controllers;

use App\Models\Note;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Mail;
use App\Mail\NoteSharedMail;


class SharedNoteController extends Controller
{
    // Xem danh sách ghi chú được chia sẻ VỚI MÌNH
    public function index()
    {
        // Lấy các ghi chú mà user hiện tại được chia sẻ
        $notes = Auth::user()->sharedNotes()->latest()->get();
        return view('shared_notes.index', compact('notes'));
    }
    
    // Xử lý chia sẻ ghi chú cho người khác
    public function store(Request $request, Note $note)
    {
        if ($note->user_id !== Auth::id()) abort(403); // Chỉ chủ nhân mới được chia sẻ

        $request->validate([
            'email' => 'required|email|exists:users,email',
            'role' => 'required|in:viewer,editor'
        ], [
            'email.exists' => 'Không tìm thấy người dùng có email này trong hệ thống.'
        ]);

        $targetUser = User::where('email', $request->email)->first();

        if ($targetUser->id === Auth::id()) {
            return back()->withErrors(['email' => 'Bạn không thể tự chia sẻ cho chính mình!']);
        }

        // Lưu vào bảng trung gian shared_notes
        $note->sharedUsers()->syncWithoutDetaching([
            $targetUser->id => ['role' => $request->role]
        ]);

        // Lưu vào bảng trung gian shared_notes (Code cũ của bạn giữ nguyên)
        $note->sharedUsers()->syncWithoutDetaching([
            $targetUser->id => ['role' => $request->role]
        ]);

        // 👇 CHÈN THÊM LỆNH GỬI EMAIL VÀO ĐÂY 👇
        Mail::to($request->email)->send(new NoteSharedMail($note, $request->role, Auth::user()->name));

        return back()->with('success', '🤝 Đã chia sẻ ghi chú thành công!');
    }

    // Hủy quyền chia sẻ
    public function destroy(Note $note, User $user)
    {
        if ($note->user_id !== Auth::id()) abort(403);
        
        $note->sharedUsers()->detach($user->id);
        return back()->with('success', '🚫 Đã hủy quyền truy cập của người dùng này!');
    }
}