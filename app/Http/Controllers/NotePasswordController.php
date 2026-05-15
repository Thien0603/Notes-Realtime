<?php

namespace App\Http\Controllers;

use App\Models\Note;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Auth;

class NotePasswordController extends Controller
{
    // Đặt mật khẩu hoặc Đổi mật khẩu
    public function update(Request $request, Note $note)
    {
        // Chỉ chủ nhân mới được đặt/đổi mật khẩu
        if ($note->user_id !== Auth::id()) abort(403);

        // Nếu ghi chú ĐÃ CÓ mật khẩu -> Yêu cầu nhập đúng mật khẩu cũ
        if ($note->password) {
            $request->validate([
                'old_password' => 'required',
                'password' => 'required|min:4|confirmed' // 'confirmed' tự động bắt buộc phải có ô 'password_confirmation' nhập giống hệt
            ], [
                'old_password.required' => 'Vui lòng nhập mật khẩu hiện tại.',
                'password.confirmed' => 'Mật khẩu xác nhận không khớp.'
            ]);

            if (!Hash::check($request->old_password, $note->password)) {
                return back()->withErrors(['old_password' => 'Mật khẩu hiện tại không chính xác.']);
            }
        } else {
            // Nếu CHƯA CÓ mật khẩu -> Chỉ cần thiết lập mật khẩu mới 2 lần
            $request->validate([
                'password' => 'required|min:4|confirmed'
            ], [
                'password.confirmed' => 'Mật khẩu xác nhận không khớp.'
            ]);
        }

        // Mã hóa bcrypt và lưu
        $note->update(['password' => Hash::make($request->password)]);
        return back()->with('success', '🔒 Đã thiết lập mật khẩu bảo vệ ghi chú!');
    }

    // Gỡ bỏ mật khẩu
    public function destroy(Request $request, Note $note)
    {
        if ($note->user_id !== Auth::id()) abort(403);

        $request->validate([
            'old_password' => 'required'
        ]);

        if (!Hash::check($request->old_password, $note->password)) {
            return back()->withErrors(['old_password' => 'Mật khẩu hiện tại không chính xác.']);
        }

        $note->update(['password' => null]);
        return back()->with('success', '🔓 Đã gỡ bỏ mật khẩu ghi chú!');
    }

    // Xử lý khi người dùng nhập mật khẩu để mở khóa
    public function unlock(Request $request, Note $note)
    {
        if (Hash::check($request->password, $note->password)) {
            // Lưu ID của ghi chú này vào Session (đánh dấu là đã mở)
            $unlocked = session('unlocked_notes', []);
            $unlocked[] = $note->id;
            session(['unlocked_notes' => $unlocked]);
            
            return back()->with('success', '🔓 Đã mở khóa ghi chú thành công!');
        }
        
        return back()->withErrors(['password' => 'Mật khẩu ghi chú không chính xác!']);
    }
}