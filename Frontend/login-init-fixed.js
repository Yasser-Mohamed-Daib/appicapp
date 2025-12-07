// ===== تهيئة مباشرة لشاشة تسجيل الدخول - نسخة محسنة ومحلولة =====

console.log('🚀 تحميل login-init-fixed.js...');

// تهيئة فورية للأزرار - تعمل حتى لو لم تكن الوحدات محملة
(function initLoginButtonsImmediately() {
    'use strict';
    
    function setupPasswordToggle() {
        const passwordToggleBtn = document.getElementById('password-toggle-btn');
        const passwordInput = document.getElementById('password');
        const toggleIcon = document.getElementById('password-toggle-icon');
        
        if (!passwordToggleBtn || !passwordInput || !toggleIcon) {
            return false;
        }
        
        // إزالة جميع المعالجات القديمة
        const newBtn = passwordToggleBtn.cloneNode(true);
        passwordToggleBtn.parentNode.replaceChild(newBtn, passwordToggleBtn);
        
        // إزالة جميع المعالجات السابقة من الزر الجديد
        const cleanBtn = newBtn.cloneNode(true);
        newBtn.parentNode.replaceChild(cleanBtn, newBtn);
        
        cleanBtn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            
            const currentPasswordInput = document.getElementById('password');
            const currentToggleIcon = document.getElementById('password-toggle-icon');
            
            if (currentPasswordInput && currentToggleIcon) {
                if (currentPasswordInput.type === 'password') {
                    currentPasswordInput.type = 'text';
                    currentToggleIcon.classList.remove('fa-eye');
                    currentToggleIcon.classList.add('fa-eye-slash');
                } else {
                    currentPasswordInput.type = 'password';
                    currentToggleIcon.classList.remove('fa-eye-slash');
                    currentToggleIcon.classList.add('fa-eye');
                }
            }
        }, true);
        
        console.log('✅ تم تفعيل زر إظهار/إخفاء كلمة المرور');
        return true;
    }
    
    function setupForgotPassword() {
        const forgotPasswordLink = document.getElementById('forgot-password-link');
        
        if (!forgotPasswordLink) {
            return false;
        }
        
        // إزالة جميع المعالجات القديمة
        const newLink = forgotPasswordLink.cloneNode(true);
        forgotPasswordLink.parentNode.replaceChild(newLink, forgotPasswordLink);
        
        // إزالة جميع المعالجات السابقة من الرابط الجديد
        const cleanLink = newLink.cloneNode(true);
        newLink.parentNode.replaceChild(cleanLink, newLink);
        
        cleanLink.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            
            // محاولة استخدام UI.showForgotPasswordModal
            if (typeof window.UI !== 'undefined' && typeof window.UI.showForgotPasswordModal === 'function') {
                try {
                    window.UI.showForgotPasswordModal();
                } catch (error) {
                    console.error('❌ خطأ في عرض نافذة استعادة كلمة المرور:', error);
                    alert('ميزة استعادة كلمة المرور قيد التطوير.\n\nيرجى التواصل مع:\nYasser.diab@icapp.com.eg');
                }
            } else {
                alert('ميزة استعادة كلمة المرور قيد التطوير.\n\nيرجى التواصل مع:\nYasser.diab@icapp.com.eg');
            }
        }, true);
        
        console.log('✅ تم تفعيل رابط استعادة كلمة المرور');
        return true;
    }
    
    function setupHelpButton() {
        const helpBtn = document.getElementById('help-btn');
        
        if (!helpBtn) {
            return false;
        }
        
        // إزالة جميع المعالجات القديمة
        const newHelpBtn = helpBtn.cloneNode(true);
        helpBtn.parentNode.replaceChild(newHelpBtn, helpBtn);
        
        // إزالة جميع المعالجات السابقة من الزر الجديد
        const cleanHelpBtn = newHelpBtn.cloneNode(true);
        newHelpBtn.parentNode.replaceChild(cleanHelpBtn, newHelpBtn);
        
        cleanHelpBtn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            
            // محاولة استخدام UI.showHelpModal
            if (typeof window.UI !== 'undefined' && typeof window.UI.showHelpModal === 'function') {
                try {
                    window.UI.showHelpModal();
                } catch (error) {
                    console.error('❌ خطأ في عرض نافذة المساعدة:', error);
                    const helpMessage = `📋 مساعدة تسجيل الدخول

🔐 الحسابات الافتراضية:

1. admin@hse.local
   كلمة المرور: admin123

2. admin@americana.com
   كلمة المرور: admin123

3. safety@americana.com
   كلمة المرور: safety123

⚠️ يرجى تغيير كلمة المرور بعد أول تسجيل دخول

📞 للدعم:
Yasser.diab@icapp.com.eg`;
                    alert(helpMessage);
                }
            } else {
                const helpMessage = `📋 مساعدة تسجيل الدخول

🔐 الحسابات الافتراضية:

1. admin@hse.local
   كلمة المرور: admin123

2. admin@americana.com
   كلمة المرور: admin123

3. safety@americana.com
   كلمة المرور: safety123

⚠️ يرجى تغيير كلمة المرور بعد أول تسجيل دخول

📞 للدعم:
Yasser.diab@icapp.com.eg`;
                alert(helpMessage);
            }
        }, true);
        
        console.log('✅ تم تفعيل زر المساعدة');
        return true;
    }
    
    // محاولة التهيئة الفورية
    function tryInit() {
        const passwordOk = setupPasswordToggle();
        const forgotOk = setupForgotPassword();
        const helpOk = setupHelpButton();
        
        if (passwordOk && forgotOk && helpOk) {
            console.log('✅ تم تهيئة جميع أزرار تسجيل الدخول بنجاح');
            return true;
        }
        return false;
    }
    
    // محاولة فورية
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            if (!tryInit()) {
                // إعادة المحاولة بعد قليل
                setTimeout(tryInit, 100);
            }
        });
    } else {
        if (!tryInit()) {
            // إعادة المحاولة بعد قليل
            setTimeout(tryInit, 100);
        }
    }
    
    // إعادة المحاولة عند تحميل الصفحة بالكامل
    window.addEventListener('load', function() {
        setTimeout(tryInit, 200);
    });
    
    // إعادة المحاولة كل ثانية حتى تنجح (لمدة 10 ثوان)
    let retryCount = 0;
    const retryInterval = setInterval(function() {
        if (tryInit() || retryCount >= 10) {
            clearInterval(retryInterval);
        }
        retryCount++;
    }, 1000);
})();

// ===== تهيئة نموذج تسجيل الدخول =====
(function initLoginForm() {
    'use strict';
    
    function checkDependencies() {
        return typeof window.Auth !== 'undefined' && 
               typeof window.DataManager !== 'undefined' && 
               typeof window.UI !== 'undefined' && 
               typeof window.Notification !== 'undefined';
    }
    
    function setupLoginForm() {
        const loginForm = document.getElementById('login-form');
        
        if (!loginForm) {
            return false;
        }
        
        // إزالة جميع المعالجات القديمة
        const newForm = loginForm.cloneNode(true);
        loginForm.parentNode.replaceChild(newForm, loginForm);
        
        newForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            
            console.log('📝 محاولة تسجيل الدخول...');
            
            const usernameInput = document.getElementById('username');
            const passwordInput = document.getElementById('password');
            const rememberCheckbox = document.getElementById('remember-me');
            const submitBtn = newForm.querySelector('button[type="submit"]');
            
            if (!usernameInput || !passwordInput) {
                const errorMsg = 'خطأ في تحميل نموذج تسجيل الدخول';
                console.error('❌', errorMsg);
                if (typeof window.Notification !== 'undefined') {
                    window.Notification.error(errorMsg);
                } else {
                    alert(errorMsg);
                }
                return;
            }
            
            const email = usernameInput.value.trim();
            const password = passwordInput.value;
            const remember = rememberCheckbox ? rememberCheckbox.checked : false;
            
            if (!email || !password) {
                const errorMsg = 'يرجى إدخال البريد الإلكتروني وكلمة المرور';
                console.warn('⚠️', errorMsg);
                if (typeof window.Notification !== 'undefined') {
                    window.Notification.warning(errorMsg);
                } else {
                    alert(errorMsg);
                }
                return;
            }
            
            // التحقق من الوحدات
            if (!checkDependencies()) {
                const errorMsg = 'نظام المصادقة غير جاهز. يرجى تحديث الصفحة.';
                console.error('❌', errorMsg);
                alert(errorMsg);
                return;
            }
            
            // تعطيل الزر
            const originalBtnText = submitBtn.innerHTML;
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin ml-2"></i> جاري تسجيل الدخول...';
            
            try {
                console.log('🔐 استدعاء Auth.login...');
                
                const result = await window.Auth.login(email, password, remember);
                console.log('📥 نتيجة تسجيل الدخول:', result);
                
                // فحص النتيجة
                let success = false;
                let requiresPasswordChange = false;
                let isFirstLogin = false;
                
                if (result === true) {
                    success = true;
                } else if (result && typeof result === 'object') {
                    success = result.success === true;
                    requiresPasswordChange = result.requiresPasswordChange === true;
                    isFirstLogin = result.isFirstLogin === true;
                }
                
                if (success) {
                    console.log('✅ تسجيل دخول ناجح!');
                    
                    // إخفاء شاشة الدخول
                    const loginScreen = document.getElementById('login-screen');
                    const mainApp = document.getElementById('main-app');
                    
                    if (loginScreen) loginScreen.style.display = 'none';
                    if (mainApp) mainApp.style.display = 'flex';
                    document.body.classList.add('app-active');
                    
                    // معالجة تغيير كلمة المرور إذا لزم الأمر
                    if (requiresPasswordChange || isFirstLogin) {
                        console.log('🔐 يتطلب تغيير كلمة المرور');
                    }
                    
                    // تحميل التطبيق
                    if (typeof window.App !== 'undefined' && window.App.load) {
                        window.App.load();
                    } else if (typeof window.UI !== 'undefined' && window.UI.showMainApp) {
                        window.UI.showMainApp();
                    }
                } else {
                    console.error('❌ فشل تسجيل الدخول');
                    const errorMsg = (result && result.message) || 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
                    
                    if (typeof window.Notification !== 'undefined') {
                        window.Notification.error(errorMsg);
                    } else {
                        alert(errorMsg);
                    }
                    
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = originalBtnText;
                }
            } catch (error) {
                console.error('❌ خطأ في تسجيل الدخول:', error);
                const errorMsg = 'حدث خطأ: ' + (error.message || error);
                
                if (typeof window.Notification !== 'undefined') {
                    window.Notification.error(errorMsg);
                } else {
                    alert(errorMsg);
                }
                
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalBtnText;
            }
        }, true);
        
        console.log('✅ تم تفعيل نموذج تسجيل الدخول');
        return true;
    }
    
    // انتظار تحميل الوحدات
    function waitForDependenciesAndInit() {
        if (checkDependencies()) {
            console.log('✅ جميع الوحدات محملة - تهيئة نموذج تسجيل الدخول...');
            setupLoginForm();
            return;
        }
        
        console.log('⏳ انتظار تحميل الوحدات المطلوبة...');
        let attempts = 0;
        const maxAttempts = 200; // 20 ثانية كحد أقصى
        
        const checkInterval = setInterval(function() {
            attempts++;
            
            if (checkDependencies()) {
                clearInterval(checkInterval);
                console.log('✅ جميع الوحدات محملة بعد ' + attempts + ' محاولة - تهيئة نموذج تسجيل الدخول...');
                setupLoginForm();
            } else if (attempts >= maxAttempts) {
                clearInterval(checkInterval);
                console.error('❌ انتهت محاولات انتظار الوحدات');
                console.error('الوحدات المفقودة:', {
                    Auth: typeof window.Auth === 'undefined' ? '❌' : '✅',
                    DataManager: typeof window.DataManager === 'undefined' ? '❌' : '✅',
                    UI: typeof window.UI === 'undefined' ? '❌' : '✅',
                    Notification: typeof window.Notification === 'undefined' ? '❌' : '✅'
                });
            }
        }, 100);
    }
    
    // بدء العملية
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            waitForDependenciesAndInit();
        });
    } else {
        waitForDependenciesAndInit();
    }
    
    // إعادة المحاولة عند تحميل الصفحة بالكامل
    window.addEventListener('load', function() {
        setTimeout(function() {
            if (checkDependencies()) {
                setupLoginForm();
            }
        }, 500);
    });
})();

// تحميل بيانات "تذكرني"
(function loadRememberMe() {
    'use strict';
    
    function loadRememberedUser() {
        try {
            const rememberedUser = localStorage.getItem('hse_remember_user');
            if (rememberedUser) {
                const userData = JSON.parse(rememberedUser);
                const usernameInput = document.getElementById('username');
                const rememberCheckbox = document.getElementById('remember-me');
                
                if (usernameInput && userData.email) {
                    usernameInput.value = userData.email;
                }
                if (rememberCheckbox) {
                    rememberCheckbox.checked = true;
                }
                console.log('✅ تم تحميل بيانات "تذكرني"');
            }
        } catch (error) {
            console.warn('⚠️ خطأ في تحميل "تذكرني":', error);
        }
    }
    
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', loadRememberedUser);
    } else {
        loadRememberedUser();
    }
})();

// تهيئة الشعار في شاشة تسجيل الدخول عند تحميل الصفحة
(function initLoginLogo() {
    'use strict';
    
    function updateLoginLogo() {
        // التحقق من وجود UI و AppState
        if (typeof window.UI === 'undefined' || typeof window.UI.updateLoginLogo !== 'function') {
            return false;
        }
        
        // محاولة تحديث الشعار
        try {
            window.UI.updateLoginLogo();
            console.log('✅ تم تحديث شعار الشركة في شاشة تسجيل الدخول');
            return true;
        } catch (error) {
            console.warn('⚠️ خطأ في تحديث شعار الشركة:', error);
            return false;
        }
    }
    
    // تحديث الشعار عند تحميل DOM
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            // انتظار تحميل UI و AppState
            let attempts = 0;
            const maxAttempts = 50; // 5 ثوانٍ
            const checkInterval = setInterval(function() {
                attempts++;
                if (updateLoginLogo() || attempts >= maxAttempts) {
                    clearInterval(checkInterval);
                }
            }, 100);
        });
    } else {
        // DOM محمل بالفعل - محاولة مباشرة
        setTimeout(function() {
            let attempts = 0;
            const maxAttempts = 50;
            const checkInterval = setInterval(function() {
                attempts++;
                if (updateLoginLogo() || attempts >= maxAttempts) {
                    clearInterval(checkInterval);
                }
            }, 100);
        }, 500);
    }
    
    // تحديث الشعار عند تحميل الصفحة بالكامل
    window.addEventListener('load', function() {
        setTimeout(updateLoginLogo, 1000);
    });
    
    // الاستماع لتحديثات الشعار
    window.addEventListener('storage', function(e) {
        if (e.key === 'hse_company_logo' || e.key === 'company_logo') {
            setTimeout(updateLoginLogo, 100);
        }
    });
    
    // الاستماع للأحداث المخصصة لتحديث الشعار
    window.addEventListener('companyLogoUpdated', function(e) {
        if (e.detail && e.detail.logoUrl) {
            setTimeout(updateLoginLogo, 100);
        }
    });
})();

console.log('✅ login-init-fixed.js تم تحميله بنجاح');
