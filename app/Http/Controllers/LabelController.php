<?php

namespace App\Http\Controllers;

use App\Models\Label;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;


class LabelController extends Controller
{
    // 1. Hiển thị danh sách Nhãn (kèm Form tạo mới)
    public function index()
    {
        $labels = Label::where('user_id', Auth::id())->latest()->get();
        return view('labels.index', compact('labels'));
    }

    // 2. Lưu Nhãn mới vào Database
    public function store(Request $request)
    {
        $request->validate(['name' => 'required|max:255']);
        
        Label::create([
            'user_id' => Auth::id(),
            'name' => $request->name
        ]);

        return back()->with('success', '🏷️ Đã thêm nhãn mới!');
    }

    // 3. Hiển thị Form sửa Nhãn
    public function edit(Label $label)
    {
        if ($label->user_id !== Auth::id()) abort(403);
        return view('labels.edit', compact('label'));
    }

    // 4. Lưu cập nhật Nhãn
    public function update(Request $request, Label $label)
    {
        if ($label->user_id !== Auth::id()) abort(403);
        
        $request->validate(['name' => 'required|max:255']);
        $label->update(['name' => $request->name]);

        return redirect()->route('labels.index')->with('success', '✏️ Đã cập nhật nhãn!');
    }

    // 5. Xóa Nhãn
    public function destroy(Label $label)
    {
        if ($label->user_id !== Auth::id()) abort(403);
        
        $label->delete();
        return back()->with('success', '🗑️ Đã xóa nhãn!');
    }
}