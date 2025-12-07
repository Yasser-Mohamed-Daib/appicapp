/**
 * Service Worker for HSE Management System
 * يدير التخزين المؤقت للملفات لتحسين الأداء
 */

// تعطيل جميع رسائل Console في Service Worker
(function() {
    const noop = function() {};
    console.log = noop;
    console.error = noop;
    console.warn = noop;
    console.info = noop;
    console.debug = noop;
    console.trace = noop;
})();

const CACHE_VERSION = 'hse-app-v1.0.2';
const CACHE_NAME = `hse-cache-${CACHE_VERSION}`;

// تحديد المسار الأساسي بناءً على موقع Service Worker
const BASE_PATH = self.location.pathname.includes('/Frontend/') ? '/Frontend' : '';

console.log('[Service Worker] المسار الأساسي:', BASE_PATH);

// الملفات التي سيتم تخزينها مؤقتاً
const CORE_CACHE_FILES = [
    `${BASE_PATH}/index.html`,
    `${BASE_PATH}/styles.css`,
    `${BASE_PATH}/manifest.json`,
    
    // JavaScript الأساسي
    `${BASE_PATH}/js/app-bootstrap.js`,
    `${BASE_PATH}/js/modules/lazy-loader.js`,
    `${BASE_PATH}/js/modules/enhanced-loader.js`,
    `${BASE_PATH}/js/modules/app-utils.js`,
    // Service modules (loaded before app-services.js)
    `${BASE_PATH}/js/modules/services/data-manager.js`,
    `${BASE_PATH}/js/modules/services/periodic-inspection-store.js`,
    `${BASE_PATH}/js/modules/services/approval-circuits.js`,
    `${BASE_PATH}/js/modules/services/audit-log.js`,
    `${BASE_PATH}/js/modules/services/user-activity-log.js`,
    `${BASE_PATH}/js/modules/services/cloud-storage-integration.js`,
    `${BASE_PATH}/js/modules/services/workflow.js`,
    `${BASE_PATH}/js/modules/services/google-integration.js`,
    `${BASE_PATH}/js/modules/app-services.js`,
    `${BASE_PATH}/js/modules/app-ui.js`,
    `${BASE_PATH}/js/modules/app-events.js`,
    `${BASE_PATH}/login-init-fixed.js`,
    
    // المكتبات الخارجية (CDN)
    // ملاحظة: هذه ستُخزن عند الطلب الأول
];

// الموديولات التي سيتم تخزينها مؤقتاً عند الطلب
const MODULE_CACHE_FILES = [
    `${BASE_PATH}/js/modules/modules-loader.js`,
    `${BASE_PATH}/js/modules/sync-improvements.js`,
    `${BASE_PATH}/js/modules/error-handling.js`,
    `${BASE_PATH}/js/modules/dynamic-module-loader.js`,
    `${BASE_PATH}/js/modules/update-manager.js`,
    `${BASE_PATH}/js/modules/update-settings-ui.js`
];

// استراتيجيات التخزين المؤقت
const CACHE_STRATEGIES = {
    CACHE_FIRST: 'cache-first',      // التخزين المؤقت أولاً
    NETWORK_FIRST: 'network-first',  // الشبكة أولاً
    CACHE_ONLY: 'cache-only',        // التخزين المؤقت فقط
    NETWORK_ONLY: 'network-only'     // الشبكة فقط
};

/**
 * حدث التثبيت
 */
self.addEventListener('install', (event) => {
    console.log('[Service Worker] تثبيت Service Worker...');
    
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('[Service Worker] تخزين الملفات الأساسية...');
                return cache.addAll(CORE_CACHE_FILES.map(url => new Request(url, { cache: 'reload' })));
            })
            .then(() => {
                console.log('[Service Worker] تم التثبيت بنجاح');
                return self.skipWaiting();
            })
            .catch((error) => {
                console.error('[Service Worker] فشل التثبيت:', error);
            })
    );
});

/**
 * حدث التنشيط
 */
self.addEventListener('activate', (event) => {
    console.log('[Service Worker] تنشيط Service Worker...');
    
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                // حذف التخزينات المؤقتة القديمة
                return Promise.all(
                    cacheNames
                        .filter((name) => name.startsWith('hse-cache-') && name !== CACHE_NAME)
                        .map((name) => {
                            console.log('[Service Worker] حذف التخزين المؤقت القديم:', name);
                            return caches.delete(name);
                        })
                );
            })
            .then(() => {
                console.log('[Service Worker] تم التنشيط بنجاح');
                return self.clients.claim();
            })
    );
});

/**
 * حدث الطلب (Fetch)
 */
self.addEventListener('fetch', (event) => {
    const { request } = event;
    
    try {
        const url = new URL(request.url);
        
        // تجاهل الطلبات غير HTTP/HTTPS
        if (!request.url.startsWith('http')) {
            return;
        }
        
        // تجاهل طلبات POST, PUT, DELETE وغيرها - تمريرها مباشرة للشبكة
        if (request.method !== 'GET' && request.method !== 'HEAD') {
            return;
        }
        
        // تجاهل الطلبات التي تحتوي على headers خاصة بالمصادقة
        // للتأكد من عدم التداخل مع بيانات الجلسة
        if (request.headers.get('X-Skip-Service-Worker') === 'true') {
            return;
        }
        
        // تحديد الاستراتيجية بناءً على نوع الملف
        let strategy;
        
        if (isCoreFile(url.pathname)) {
            // الملفات الأساسية: التخزين المؤقت أولاً
            strategy = CACHE_STRATEGIES.CACHE_FIRST;
        } else if (isModuleFile(url.pathname)) {
            // الموديولات: الشبكة أولاً (للحصول على أحدث نسخة تلقائياً)
            // هذا يسمح بتحديث الموديولات دون إعادة نشر التطبيق
            strategy = CACHE_STRATEGIES.NETWORK_FIRST;
        } else if (isAPIRequest(url)) {
            // طلبات API: الشبكة أولاً (لكن لا نخزنها في Cache)
            strategy = CACHE_STRATEGIES.NETWORK_ONLY;
        } else if (isCDNResource(url)) {
            // موارد CDN: التخزين المؤقت أولاً
            strategy = CACHE_STRATEGIES.CACHE_FIRST;
        } else {
            // افتراضي: الشبكة أولاً
            strategy = CACHE_STRATEGIES.NETWORK_FIRST;
        }
        
        // استخدام respondWith مع معالجة الأخطاء
        event.respondWith(
            handleRequest(request, strategy).catch((error) => {
                // معالجة أي أخطاء غير متوقعة
                if (request.destination === 'document') {
                    return new Response('التطبيق غير متاح حالياً. يُرجى المحاولة لاحقاً.', {
                        headers: { 'Content-Type': 'text/html; charset=utf-8' },
                        status: 500,
                        statusText: 'Internal Server Error'
                    });
                }
                
                return new Response(null, { 
                    status: 500,
                    statusText: 'Internal Server Error'
                });
            })
        );
    } catch (error) {
        // معالجة أخطاء URL parsing أو أي أخطاء أخرى
        event.respondWith(
            new Response(null, { 
                status: 500,
                statusText: 'Internal Server Error'
            })
        );
    }
});

/**
 * معالجة الطلب حسب الاستراتيجية
 */
async function handleRequest(request, strategy) {
    try {
        switch (strategy) {
            case CACHE_STRATEGIES.CACHE_FIRST:
                return await cacheFirst(request);
            
            case CACHE_STRATEGIES.NETWORK_FIRST:
                return await networkFirst(request);
            
            case CACHE_STRATEGIES.CACHE_ONLY:
                return await cacheOnly(request);
            
            case CACHE_STRATEGIES.NETWORK_ONLY:
                return await networkOnly(request);
            
            default:
                return await networkFirst(request);
        }
    } catch (error) {
        // معالجة أي أخطاء غير متوقعة
        if (request.destination === 'document') {
            return new Response('التطبيق غير متاح حالياً. يُرجى المحاولة لاحقاً.', {
                headers: { 'Content-Type': 'text/html; charset=utf-8' },
                status: 500,
                statusText: 'Internal Server Error'
            });
        }
        
        return new Response(null, { 
            status: 500,
            statusText: 'Internal Server Error'
        });
    }
}

/**
 * استراتيجية: التخزين المؤقت أولاً
 */
async function cacheFirst(request) {
    // تجاهل طلبات POST, PUT, DELETE وغيرها - لا يمكن تخزينها في Cache
    if (request.method !== 'GET' && request.method !== 'HEAD') {
        try {
            return await fetch(request);
        } catch (error) {
            // إرجاع استجابة خطأ بدلاً من رمي الخطأ
            return new Response(null, { status: 500, statusText: 'Network Error' });
        }
    }
    
    try {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        
        if (cached) {
            // إرجاع من التخزين المؤقت
            return cached;
        }
    } catch (cacheError) {
        // تجاهل أخطاء فتح Cache، سنحاول من الشبكة
    }
    
    // محاولة الحصول من الشبكة
    try {
        const response = await fetch(request);
        
        // التحقق من نجاح الاستجابة
        if (!response || !response.ok) {
            // إذا كانت الاستجابة غير ناجحة، إرجاع استجابة خطأ مناسبة
            if (request.destination === 'document') {
                return new Response('التطبيق غير متاح حالياً. يُرجى المحاولة لاحقاً.', {
                    headers: { 'Content-Type': 'text/html; charset=utf-8' },
                    status: response?.status || 500
                });
            }
            // للخطوط والموارد الأخرى، إرجاع استجابة 404
            return new Response(null, { 
                status: response?.status || 404,
                statusText: response?.statusText || 'Not Found'
            });
        }
        
        // تخزين الاستجابة فقط إذا كانت GET/HEAD وناجحة
        if (response && response.status === 200 && (request.method === 'GET' || request.method === 'HEAD')) {
            // التأكد من أن الاستجابة قابلة للتخزين
            if (response.type === 'basic' || response.type === 'cors') {
                try {
                    const cache = await caches.open(CACHE_NAME);
                    await cache.put(request, response.clone());
                } catch (cacheError) {
                    // تجاهل أخطاء التخزين المؤقت
                }
            }
        }
        
        return response;
    } catch (error) {
        // معالجة أخطاء الشبكة بشكل صحيح
        // إرجاع صفحة خطأ إذا كانت HTML
        if (request.destination === 'document') {
            return new Response('التطبيق غير متاح حالياً. يُرجى المحاولة لاحقاً.', {
                headers: { 'Content-Type': 'text/html; charset=utf-8' },
                status: 503,
                statusText: 'Service Unavailable'
            });
        }
        
        // للخطوط والموارد الأخرى، إرجاع استجابة 404 بدلاً من رمي الخطأ
        // هذا يمنع uncaught promise rejections
        return new Response(null, { 
            status: 404,
            statusText: 'Not Found'
        });
    }
}

/**
 * استراتيجية: الشبكة أولاً (محسّنة للموديولات)
 */
async function networkFirst(request) {
    // تجاهل طلبات POST, PUT, DELETE وغيرها - لا يمكن تخزينها في Cache
    if (request.method !== 'GET' && request.method !== 'HEAD') {
        return fetch(request);
    }
    
    const url = new URL(request.url);
    const isModule = isModuleFile(url.pathname);
    
    // للموديولات: استخدام cache: 'no-cache' لضمان التحقق من التحديثات
    const fetchOptions = isModule ? {
        cache: 'no-cache',
        headers: {
            'Cache-Control': 'no-cache'
        }
    } : {};
    
    try {
        // محاولة الحصول من الشبكة أولاً
        const response = await fetch(request, fetchOptions);
        
        // تخزين الاستجابة فقط إذا كانت GET/HEAD وناجحة
        if (response && response.status === 200 && (request.method === 'GET' || request.method === 'HEAD')) {
            // التأكد من أن الاستجابة قابلة للتخزين
            if (response.type === 'basic' || response.type === 'cors') {
                try {
                    const cache = await caches.open(CACHE_NAME);
                    await cache.put(request, response.clone());
                } catch (cacheError) {
                    // تجاهل أخطاء التخزين المؤقت
                }
            }
        }
        
        return response;
    } catch (error) {
        // الرجوع إلى التخزين المؤقت عند الفشل (فقط للطلبات GET/HEAD)
        try {
            const cache = await caches.open(CACHE_NAME);
            const cached = await cache.match(request);
            
            if (cached) {
                return cached;
            }
        } catch (cacheError) {
            // تجاهل أخطاء Cache
        }
        
        // إرجاع استجابة خطأ بدلاً من رمي الخطأ
        return new Response(null, { 
            status: 503,
            statusText: 'Service Unavailable'
        });
    }
}

/**
 * استراتيجية: التخزين المؤقت فقط
 */
async function cacheOnly(request) {
    try {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        
        if (cached) {
            return cached;
        }
        
        // إرجاع استجابة 404 بدلاً من رمي خطأ
        return new Response(null, { 
            status: 404,
            statusText: 'Not Found in Cache'
        });
    } catch (error) {
        // معالجة أخطاء فتح Cache
        return new Response(null, { 
            status: 500,
            statusText: 'Cache Error'
        });
    }
}

/**
 * استراتيجية: الشبكة فقط
 */
async function networkOnly(request) {
    try {
        return await fetch(request);
    } catch (error) {
        // إرجاع استجابة خطأ بدلاً من رمي الخطأ
        if (request.destination === 'document') {
            return new Response('التطبيق غير متاح حالياً. يُرجى المحاولة لاحقاً.', {
                headers: { 'Content-Type': 'text/html; charset=utf-8' },
                status: 503,
                statusText: 'Service Unavailable'
            });
        }
        
        return new Response(null, { 
            status: 500,
            statusText: 'Network Error'
        });
    }
}

/**
 * التحقق من أن الملف أساسي
 */
function isCoreFile(pathname) {
    return CORE_CACHE_FILES.some(file => {
        // إزالة BASE_PATH من file للمقارنة
        const fileWithoutBase = file.replace(BASE_PATH, '');
        return pathname.endsWith(fileWithoutBase) || pathname.endsWith(file);
    });
}

/**
 * التحقق من أن الملف موديول
 */
function isModuleFile(pathname) {
    return MODULE_CACHE_FILES.some(file => {
        const fileWithoutBase = file.replace(BASE_PATH, '');
        return pathname.endsWith(fileWithoutBase) || pathname.endsWith(file);
    }) || pathname.includes('/js/modules/');
}

/**
 * التحقق من أن الطلب API
 */
function isAPIRequest(url) {
    return url.hostname.includes('script.google.com') ||
           url.hostname.includes('googleapis.com') ||
           url.pathname.includes('/api/');
}

/**
 * التحقق من أن المورد من CDN
 */
function isCDNResource(url) {
    return url.hostname.includes('cdn.') ||
           url.hostname.includes('cdnjs.') ||
           url.hostname.includes('jsdelivr.net') ||
           url.hostname.includes('unpkg.com') ||
           url.hostname.includes('fonts.googleapis.com') ||
           url.hostname.includes('fonts.gstatic.com');
}

/**
 * حدث الرسالة (Message)
 */
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
    
    if (event.data && event.data.type === 'CLEAR_CACHE') {
        event.waitUntil(
            caches.delete(CACHE_NAME).then(() => {
                console.log('[Service Worker] تم مسح التخزين المؤقت');
                return self.clients.matchAll();
            }).then((clients) => {
                clients.forEach(client => client.postMessage({ type: 'CACHE_CLEARED' }));
            }).catch((error) => {
                // معالجة أخطاء مسح Cache
            })
        );
    }
});

/**
 * معالجة الأخطاء غير المعالجة ورفض الوعود
 */
self.addEventListener('error', (event) => {
    // منع عرض الأخطاء في Console
    event.preventDefault();
});

self.addEventListener('unhandledrejection', (event) => {
    // منع عرض رفض الوعود غير المعالجة في Console
    event.preventDefault();
});
