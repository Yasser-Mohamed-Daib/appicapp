/* ========================================
   معالجة أخطاء Chrome Extensions
   ======================================== */

// معالجة أخطاء Chrome Extensions
(function() {
    'use strict';
    
    // قمع أخطاء runtime.lastError من Chrome Extensions بشكل شامل
    if (typeof chrome !== 'undefined' && chrome.runtime) {
        try {
            // إعادة تعريف chrome.runtime.lastError
            let lastErrorValue = null;
            Object.defineProperty(chrome.runtime, 'lastError', {
                get: function() {
                    const error = chrome.runtime.lastError;
                    if (error) {
                        const msg = String(error.message || '');
                        if (msg.includes('message port closed') ||
                            msg.includes('message channel closed') ||
                            msg.includes('asynchronous response') ||
                            msg.includes('Receiving end does not exist') ||
                            msg.includes('Could not establish connection') ||
                            msg.includes('Extension context invalidated')) {
                            return null; // تجاهل هذه الأخطاء
                        }
                    }
                    return error;
                },
                set: function(value) {
                    lastErrorValue = value;
                },
                configurable: true,
                enumerable: true
            });
        } catch (e) {
            // إذا فشل إعادة التعريف، نتجاهل
        }
        
        // قمع أخطاء runtime.lastError في console
        const originalError = console.error;
        console.error = function(...args) {
            if (args.length > 0) {
                const firstArg = String(args[0] || '');
                const allArgs = args.map(arg => String(arg || '')).join(' ');
                if (firstArg.includes('runtime.lastError') ||
                    firstArg.includes('message port closed') ||
                    firstArg.includes('message channel closed') ||
                    firstArg.includes('asynchronous response') ||
                    firstArg.includes('Receiving end does not exist') ||
                    firstArg.includes('Could not establish connection') ||
                    allArgs.includes('message port closed') ||
                    allArgs.includes('message channel closed') ||
                    allArgs.includes('asynchronous response')) {
                    return; // تجاهل هذه الأخطاء
                }
            }
            originalError.apply(console, args);
        };
    }
    
    // قمع أخطاء CSP المتعلقة بـ source maps و frame-ancestors
    const originalError = window.onerror;
    window.onerror = function(msg, url, line, col, error) {
        if (msg && (
            typeof msg === 'string' && (
                msg.includes('.map') ||
                msg.includes('sourcemap') ||
                msg.includes('Content Security Policy') ||
                msg.includes('frame-ancestors') ||
                msg.includes('runtime.lastError') ||
                msg.includes('message port closed') ||
                msg.includes('message channel closed') ||
                msg.includes('asynchronous response') ||
                msg.includes('Receiving end does not exist') ||
                msg.includes('Could not establish connection')
            )
        )) {
            return true; // منع عرض الخطأ
        }
        if (originalError) {
            return originalError.apply(this, arguments);
        }
        return false;
    };
    
    // قمع أخطاء unhandled promise rejections المتعلقة بـ Chrome Extensions
    window.addEventListener('unhandledrejection', function(event) {
        const reason = event.reason;
        if (reason && (
            (typeof reason === 'string' && (
                reason.includes('runtime.lastError') ||
                reason.includes('message port closed') ||
                reason.includes('message channel closed') ||
                reason.includes('asynchronous response') ||
                reason.includes('Receiving end does not exist')
            )) ||
            (reason && reason.message && (
                reason.message.includes('runtime.lastError') ||
                reason.message.includes('message port closed') ||
                reason.message.includes('message channel closed') ||
                reason.message.includes('asynchronous response') ||
                reason.message.includes('Receiving end does not exist')
            ))
        )) {
            event.preventDefault();
            return false;
        }
    });
})();

