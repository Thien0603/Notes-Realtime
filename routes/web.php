<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\LabelController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\SharedNoteController;
use App\Http\Controllers\NotePasswordController;

Route::get('/', function () {
    return view('welcome');
});

Auth::routes(['verify' => true]);

Route::get('/home', function () {
    return redirect()->route('notes.index');
});

use App\Http\Controllers\NoteController;

// Bọc routes trong middleware 'auth' để bắt buộc người dùng phải đăng nhập mới được vào
Route::middleware(['auth'])->group(function () {
    Route::resource('notes', NoteController::class);
    Route::patch('/notes/{note}/pin', [NoteController::class, 'togglePin'])->name('notes.pin');
    Route::resource('labels', LabelController::class);
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'updateProfile'])->name('profile.update');
    Route::put('/profile/password', [ProfileController::class, 'updatePassword'])->name('profile.password');
    Route::post('/notes/{note}/share', [SharedNoteController::class, 'store'])->name('shared_notes.store');
    Route::delete('/notes/{note}/share/{user}', [SharedNoteController::class, 'destroy'])->name('shared_notes.destroy');
    Route::get('/shared-with-me', [SharedNoteController::class, 'index'])->name('shared_notes.index');
    Route::post('/notes/{note}/password', [NotePasswordController::class, 'update'])->name('notes.password.update');
    Route::delete('/notes/{note}/password', [NotePasswordController::class, 'destroy'])->name('notes.password.destroy');
    Route::post('/notes/{note}/unlock', [NotePasswordController::class, 'unlock'])->name('notes.password.unlock');
    Route::delete('/note-images/{id}', [App\Http\Controllers\NoteController::class, 'deleteImage'])->name('note_images.destroy');
    Route::get('/tao-link-anh', function () {
        \Illuminate\Support\Facades\Artisan::call('storage:link');
        return 'Đã xây cầu nối ảnh thành công!';
    });
});

