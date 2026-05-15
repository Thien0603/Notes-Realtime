<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
    <div style="max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <h2 style="color: #0d6efd;">Xin chào!</h2>
        <p>Bạn vừa nhận được một lời mời cộng tác từ <strong>{{ $sharerName }}</strong>.</p>
        
        <div style="background-color: #f8f9fa; padding: 15px; border-left: 4px solid #0d6efd; margin: 20px 0;">
            <p style="margin: 0;"><strong>Tên ghi chú:</strong> {{ $note->title }}</p>
            <p style="margin: 5px 0 0 0;"><strong>Quyền hạn của bạn:</strong> 
                <span style="color: {{ $role == 'editor' ? '#dc3545' : '#198754' }}; font-weight: bold;">
                    {{ $role == 'editor' ? 'Được phép Chỉnh sửa' : 'Chỉ xem' }}
                </span>
            </p>
        </div>

        <p>Hãy nhấn vào nút bên dưới để truy cập ngay vào ghi chú:</p>
        <a href="{{ route('notes.edit', $note->id) }}" style="display: inline-block; padding: 10px 20px; background-color: #0d6efd; color: #fff; text-decoration: none; border-radius: 5px; font-weight: bold;">
            Xem Ghi chú ngay
        </a>
        
        <hr style="margin-top: 30px; border: 0; border-top: 1px solid #eee;">
        <p style="font-size: 12px; color: #888;">Đây là email tự động từ hệ thống quản lý Ghi chú của bạn.</p>
    </div>
</body>
</html>