<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\Storage;

class ProfileController extends Controller
{
    // 1. Mở trang Hồ sơ
    public function edit()
    {
        $user = Auth::user();
        return view('profile.edit', compact('user'));
    }

    // 2. Xử lý đổi Tên và Email
    public function updateProfile(Request $request)
    {
        // 1. Kiểm tra dữ liệu gửi lên
        $request->validate([
            'name' => 'required|string|max:255',
            'avatar' => 'nullable|image|mimes:jpeg,png,jpg,gif|max:2048', // Ảnh tối đa 2MB
            'theme' => 'required|in:light,dark',
            'font_size' => 'required|in:small,normal,large',
        ]);

        $user = Auth::user();
        
        // 2. Gom dữ liệu để cập nhật
        $updateData = [
            'name' => $request->name,
            'theme' => $request->theme,
            'font_size' => $request->font_size,
        ];

        // 3. Xử lý Upload Ảnh đại diện (nếu có)
        if ($request->hasFile('avatar')) {
            // Xóa ảnh cũ đi cho đỡ rác máy chủ
            if ($user->avatar) {
                Storage::disk('public')->delete($user->avatar);
            }
            // Lưu ảnh mới vào thư mục 'avatars'
            $updateData['avatar'] = $request->file('avatar')->store('avatars', 'public');
        }

        // 4. Lưu vào Database
        $user->update($updateData);

        return back()->with('success', '🎉 Đã cập nhật Hồ sơ và Cài đặt giao diện thành công!');
    }

    // 3. Xử lý đổi Mật khẩu
    public function updatePassword(Request $request)
    {
        $request->validate([
            'current_password' => 'required',
            'password' => 'required|string|min:8|confirmed', // 'confirmed' bắt buộc phải khớp với ô 'password_confirmation'
        ]);

        $user = Auth::user();

        // Kiểm tra mật khẩu cũ có đúng không
        if (!Hash::check($request->current_password, $user->password)) {
            return back()->withErrors(['current_password' => 'Mật khẩu hiện tại không chính xác.']);
        }

        // Đổi sang mật khẩu mới (Mã hóa Hash)
        $user->update([
            'password' => Hash::make($request->password),
        ]);

        return back()->with('success', '🔐 Đổi mật khẩu thành công!');
    }
}