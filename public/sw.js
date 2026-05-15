const CACHE_NAME = 'note-app-v1';
const ASSETS_TO_CACHE = [
    '/',
    '/notes',
    '/manifest.json',
    // Cache thêm các thư viện Bootstrap nếu có mạng
    'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css'
];

// Sự kiện Cài đặt: Lưu trữ các file tĩnh vào Cache
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('Đã cache các file tĩnh thành công!');
                return cache.addAll(ASSETS_TO_CACHE);
            })
    );
});

// Sự kiện Lấy dữ liệu (Fetch): Chiến lược "Network First, fallback to Cache"
self.addEventListener('fetch', event => {
    // Chỉ xử lý các request GET (không can thiệp vào việc thêm/sửa/xóa)
    if (event.request.method !== 'GET') return;

    event.respondWith(
        fetch(event.request)
            .then(response => {
                // Nếu có mạng: Trả về kết quả mới nhất và copy 1 bản lưu vào Cache
                const responseClone = response.clone();
                caches.open(CACHE_NAME).then(cache => {
                    cache.put(event.request, responseClone);
                });
                return response;
            })
            .catch(() => {
                // NẾU MẤT MẠNG: Lấy dữ liệu từ Cache ra xài
                return caches.match(event.request);
            })
    );
});