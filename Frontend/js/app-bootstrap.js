/**
 * Application Bootstrap
 * نظام بدء التطبيق المحسن
 * 
 * يدير عملية تحميل التطبيق بشكل ذكي ومتدرج
 */

(function() {
    'use strict';

    const AppBootstrap = {
        // المراحل
        phases: {
            INIT: 'init',
            CORE: 'core',
            SERVICES: 'services',
            UI: 'ui',
            MODULES: 'modules',
            READY: 'ready'
        },

        // الحالة الحالية
        currentPhase: null,

        // أوقات التحميل
        timings: {},

        /**
         * بدء التطبيق
         */
        async start() {
            console.log('🚀 بدء تحميل التطبيق...');
            console.time('⏱️ Total Load Time');
            
            try {
                // المرحلة 1: التهيئة
                await this.phaseInit();
                
                // المرحلة 2: الموديولات الأساسية
                await this.phaseCore();
                
                // المرحلة 3: الخدمات
                await this.phaseServices();
                
                // المرحلة 4: واجهة المستخدم
                await this.phaseUI();
                
                // المرحلة 5: الموديولات
                await this.phaseModules();
                
                // المرحلة 6: جاهز
                await this.phaseReady();
                
                console.timeEnd('⏱️ Total Load Time');
                this.printStats();
                
            } catch (error) {
                console.error('❌ فشل تحميل التطبيق:', error);
                if (window.EnhancedLoader) {
                    window.EnhancedLoader.fail('فشل تحميل التطبيق!');
                    window.EnhancedLoader.addError(error.message || 'خطأ غير معروف');
                }
            }
        },

        /**
         * المرحلة 1: التهيئة
         */
        async phaseInit() {
            this.startPhase(this.phases.INIT);
            this.updateLoader(5, 'تهيئة النظام...');
            
            // تهيئة شاشة التحميل المحسنة (بدون عرض - التحميل في الخلفية)
            if (window.EnhancedLoader) {
                window.EnhancedLoader.init();
                // لا نعرض شاشة التحميل - التحميل في الخلفية
                // window.EnhancedLoader.show(100);
            }
            
            // التحقق من دعم المتصفح
            this.checkBrowserSupport();
            
            this.updateLoader(10, 'تم التهيئة');
            this.endPhase(this.phases.INIT);
        },

        /**
         * المرحلة 2: الموديولات الأساسية
         */
        async phaseCore() {
            this.startPhase(this.phases.CORE);
            this.updateLoader(15, 'تحميل الموديولات الأساسية...');
            
            // تحميل متوازي للموديولات الأساسية (تحسين الأداء)
            const [utilsLoaded, appStateLoaded] = await Promise.all([
                this.waitForModule('Utils', 3000),
                this.waitForModule('AppState', 3000)
            ]);
            
            if (utilsLoaded) {
                this.updateLoader(25, 'تم تحميل Utils');
            }
            if (appStateLoaded) {
                this.updateLoader(30, 'تم تحميل AppState');
            }
            
            this.endPhase(this.phases.CORE);
        },

        /**
         * المرحلة 3: الخدمات
         */
        async phaseServices() {
            this.startPhase(this.phases.SERVICES);
            this.updateLoader(35, 'تحميل الخدمات...');
            
            // انتظار تحميل DataManager (تقليل الوقت إلى 10 ثوانٍ - تحسين الأداء)
            const dataManager = await this.waitForModule('DataManager', 10000);
            
            // التحقق من أن DataManager محمل بالكامل وبه الدوال المطلوبة
            if (!dataManager || !dataManager.load || !dataManager.save) {
                const errorMsg = '⚠️ DataManager لم يتم تحميله بالكامل - بعض الدوال مفقودة';
                console.error(errorMsg);
                if (window.EnhancedLoader) {
                    window.EnhancedLoader.addError('فشل تحميل DataManager - يرجى تحديث الصفحة');
                }
                // محاولة إعادة تحميل الصفحة بعد 3 ثوانٍ
                setTimeout(() => {
                    if (!window.DataManager || !window.DataManager.load) {
                        console.error('❌ DataManager لا يزال غير محمل - إعادة تحميل الصفحة...');
                        window.location.reload();
                    }
                }, 3000);
            } else {
                this.updateLoader(45, 'تم تحميل DataManager');
            }
            
            // تهيئة LazyLoader إذا كان متاحاً
            if (window.LazyLoader) {
                await window.LazyLoader.init();
                this.updateLoader(50, 'تم تهيئة LazyLoader');
            }
            
            // تحميل البيانات من localStorage
            if (window.DataManager && window.DataManager.load) {
                try {
                    window.DataManager.load();
                    this.updateLoader(55, 'تم تحميل البيانات المحلية');
                } catch (error) {
                    console.error('❌ خطأ في تحميل البيانات المحلية:', error);
                    if (window.EnhancedLoader) {
                        window.EnhancedLoader.addError('خطأ في تحميل البيانات المحلية');
                    }
                }
            }
            
            this.endPhase(this.phases.SERVICES);
        },

        /**
         * المرحلة 4: واجهة المستخدم
         */
        async phaseUI() {
            this.startPhase(this.phases.UI);
            this.updateLoader(60, 'تحميل واجهة المستخدم...');
            
            // تحميل متوازي لواجهة المستخدم (تحسين الأداء)
            const [uiLoaded, notificationLoaded] = await Promise.all([
                this.waitForModule('UI', 3000),
                this.waitForModule('Notification', 2000)
            ]);
            
            if (uiLoaded) {
                this.updateLoader(65, 'تم تحميل UI');
            }
            if (notificationLoaded) {
                this.updateLoader(70, 'تم تحميل Notification');
            }
            
            this.endPhase(this.phases.UI);
        },

        /**
         * المرحلة 5: الموديولات
         */
        async phaseModules() {
            this.startPhase(this.phases.MODULES);
            this.updateLoader(75, 'تحميل الموديولات...');
            
            // التحقق من أن ملفات auth.js و dashboard.js قد بدأت التحميل
            // ننتظر قليلاً للتأكد من أن الملفات قد بدأت التحميل
            const authScript = Array.from(document.scripts).find(
                script => script.src && script.src.includes('auth.js')
            );
            const dashboardScript = Array.from(document.scripts).find(
                script => script.src && script.src.includes('dashboard.js')
            );
            
            if (authScript || dashboardScript) {
                // الملفات موجودة في DOM - ننتظر قليلاً للتأكد من بدء التحميل
                await new Promise(resolve => setTimeout(resolve, 100));
            }
            
            // تحميل متوازي لـ Auth و Dashboard (تحسين الأداء - تقليل وقت الانتظار)
            const [authModule, dashboardModule] = await Promise.all([
                this.waitForModule('Auth', 10000, {
                    required: true,
                    checkComplete: (module) => {
                        // التحقق من أن Auth مكتمل وبه الدوال الأساسية
                        return module && 
                               typeof module.login === 'function' &&
                               typeof module.logout === 'function';
                    }
                }),
                this.waitForModule('Dashboard', 10000, {
                    required: false,
                    checkComplete: (module) => {
                        // التحقق من أن Dashboard مكتمل وبه الدوال الأساسية
                        return module && typeof module.load === 'function';
                    }
                })
            ]);
            
            if (authModule) {
                this.updateLoader(85, 'تم تحميل Auth');
            } else {
                console.error('❌ فشل تحميل Auth - الموديول ضروري للتطبيق');
                if (window.EnhancedLoader) {
                    window.EnhancedLoader.addError('فشل تحميل Auth - يرجى تحديث الصفحة');
                }
            }
            
            if (dashboardModule) {
                this.updateLoader(90, 'تم تحميل Dashboard');
            } else {
                console.warn('⚠️ تأخر تحميل Dashboard - سيتم تحميله لاحقاً');
            }
            
            // انتظار تحميل modules-loader.js (يحتوي على جميع الموديولات الأخرى)
            // نتحقق من وجود أحد الموديولات الرئيسية كدليل على تحميل modules-loader.js
            const modulesLoaderScript = Array.from(document.scripts).find(
                script => script.src && script.src.includes('modules-loader.js')
            );
            
            if (modulesLoaderScript) {
                // ننتظر قليلاً للتأكد من بدء تحميل modules-loader.js
                await new Promise(resolve => setTimeout(resolve, 100));
            }
            
            // تحميل متوازي للموديولات الرئيسية (تحسين الأداء - تقليل وقت الانتظار)
            // الموديولات غير مطلوبة لتسجيل الدخول، لذا ننتظرها بوقت أقل
            const [usersModule, incidentsModule, employeesModule] = await Promise.all([
                this.waitForModule('Users', 3000, {
                    required: false,
                    checkComplete: (module) => {
                        return module && typeof module.load === 'function';
                    }
                }),
                this.waitForModule('Incidents', 3000, {
                    required: false,
                    checkComplete: (module) => {
                        return module && typeof module.load === 'function';
                    }
                }),
                this.waitForModule('Employees', 3000, {
                    required: false,
                    checkComplete: (module) => {
                        return module && typeof module.load === 'function';
                    }
                })
            ]);
            
            const loadedModules = [usersModule, incidentsModule, employeesModule].filter(Boolean).length;
            if (loadedModules > 0) {
                this.updateLoader(95, `تم تحميل ${loadedModules} موديول`);
            } else {
                this.updateLoader(95, 'جاهز للاستخدام');
            }
            
            this.endPhase(this.phases.MODULES);
        },

        /**
         * المرحلة 6: جاهز
         */
        async phaseReady() {
            this.startPhase(this.phases.READY);
            this.updateLoader(95, 'إنهاء التحميل...');
            
            // تهيئة نظام الأحداث
            if (window.EventManager && window.EventManager.init) {
                window.EventManager.init();
            }
            
            // التحقق من المستخدم المحفوظ واستعادة الجلسة عند إعادة تحميل الصفحة
            this.checkAndRestoreSession();
            
            this.updateLoader(100, 'تم التحميل بنجاح!');
            
            // لا نعرض شاشة التحميل - التحميل في الخلفية
            // if (window.EnhancedLoader) {
            //     window.EnhancedLoader.complete('تم تحميل النظام بنجاح!');
            // }
            
            // إطلاق حدث جاهزية التطبيق
            this.dispatchEvent('app:ready');
            
            this.endPhase(this.phases.READY);
            console.log('✅ التطبيق جاهز للاستخدام!');
        },

        /**
         * انتظار تحميل موديول
         * @param {string} moduleName - اسم الموديول
         * @param {number} timeout - مهلة الانتظار بالميلي ثانية
         * @param {object} options - خيارات إضافية
         * @param {boolean} options.required - هل الموديول ضروري؟
         * @param {function} options.checkComplete - دالة للتحقق من اكتمال الموديول
         */
        async waitForModule(moduleName, timeout = 5000, options = {}) {
            const { required = false, checkComplete = null } = options;
            const startTime = Date.now();
            
            // التحقق الفوري أولاً
            const initialModule = window[moduleName];
            if (initialModule && typeof initialModule === 'object') {
                // إذا كان هناك دالة للتحقق من الاكتمال، نستخدمها
                if (checkComplete) {
                    if (checkComplete(initialModule)) {
                        console.log(`✓ ${moduleName} محمل ومكتمل (فوري)`);
                        return initialModule;
                    } else {
                        console.log(`⏳ ${moduleName} موجود لكن غير مكتمل بعد - ننتظر...`);
                    }
                } else {
                    console.log(`✓ ${moduleName} محمل (فوري)`);
                    return initialModule;
                }
            }
            
            return new Promise((resolve, reject) => {
                let attempts = 0;
                const checkInterval = 50; // فحص كل 50ms للاستجابة الأسرع
                const maxAttempts = Math.ceil(timeout / checkInterval);
                
                const checkModule = () => {
                    attempts++;
                    
                    // التحقق من تحميل الموديول بشكل كامل
                    const module = window[moduleName];
                    if (module && typeof module === 'object') {
                        // للـ DataManager، نتحقق من وجود الدوال الأساسية
                        if (moduleName === 'DataManager') {
                            if (module.load && module.save && typeof module.load === 'function' && typeof module.save === 'function') {
                                console.log(`✓ ${moduleName} محمل بالكامل (بعد ${attempts * checkInterval}ms)`);
                                resolve(module);
                                return;
                            } else {
                                // DataManager موجود لكن غير مكتمل - نستمر في الانتظار
                                if (attempts % 20 === 0) { // طباعة كل ثانية تقريباً
                                    console.log(`⏳ ${moduleName} موجود لكن غير مكتمل... (محاولة ${attempts})`);
                                }
                            }
                        } else if (checkComplete) {
                            // استخدام دالة التحقق المخصصة
                            if (checkComplete(module)) {
                                console.log(`✓ ${moduleName} محمل ومكتمل (بعد ${attempts * checkInterval}ms)`);
                                resolve(module);
                                return;
                            } else {
                                // الموديول موجود لكن غير مكتمل - نستمر في الانتظار
                                if (attempts % 20 === 0) { // طباعة كل ثانية تقريباً
                                    console.log(`⏳ ${moduleName} موجود لكن غير مكتمل... (محاولة ${attempts})`);
                                }
                            }
                        } else {
                            // للموديولات الأخرى، نكتفي بوجودها
                            console.log(`✓ ${moduleName} محمل (بعد ${attempts * checkInterval}ms)`);
                            resolve(module);
                            return;
                        }
                    }
                    
                    // التحقق من انتهاء الوقت
                    const elapsed = Date.now() - startTime;
                    if (elapsed > timeout || attempts >= maxAttempts) {
                        const errorMsg = `⚠️ timeout: ${moduleName} لم يتم تحميله بعد ${timeout}ms`;
                        console.warn(errorMsg);
                        console.warn(`محاولات: ${attempts}, الوقت المستغرق: ${elapsed}ms`);
                        
                        // إظهار معلومات إضافية للتصحيح
                        console.warn(`تفاصيل ${moduleName}:`, {
                            exists: typeof window[moduleName] !== 'undefined',
                            isObject: typeof window[moduleName] === 'object',
                            value: window[moduleName] ? Object.keys(window[moduleName]).slice(0, 10) : 'غير موجود',
                            scripts: Array.from(document.scripts).map(s => s.src).filter(s => s.includes('modules-loader'))
                        });
                        
                        if (window.EnhancedLoader) {
                            window.EnhancedLoader.addError(`تأخر تحميل ${moduleName}`);
                        }
                        
                        // إذا كان الموديول ضرورياً، نحاول إعادة تحميل الصفحة
                        if (required) {
                            console.error(`❌ ${moduleName} ضروري للتطبيق - سيتم إعادة تحميل الصفحة...`);
                            setTimeout(() => {
                                if (!window[moduleName] || (checkComplete && !checkComplete(window[moduleName]))) {
                                    console.error(`❌ ${moduleName} لا يزال غير محمل - إعادة تحميل الصفحة...`);
                                    window.location.reload();
                                }
                            }, 2000);
                        }
                        
                        // لا نرفض الـ Promise لتجنب إيقاف التطبيق
                        resolve(null);
                        return;
                    }
                    
                    // محاولة أخرى بعد فترة قصيرة
                    setTimeout(checkModule, checkInterval);
                };
                
                // البدء فوراً
                checkModule();
            });
        },

        /**
         * التحقق من دعم المتصفح
         */
        checkBrowserSupport() {
            const required = [
                'localStorage',
                'Promise',
                'fetch',
                'addEventListener'
            ];
            
            const unsupported = required.filter(feature => !(feature in window));
            
            if (unsupported.length > 0) {
                console.error('❌ المتصفح لا يدعم:', unsupported);
                alert('متصفحك لا يدعم بعض الميزات المطلوبة. يُرجى استخدام متصفح حديث.');
            }
        },

        /**
         * بدء مرحلة
         */
        startPhase(phase) {
            this.currentPhase = phase;
            this.timings[phase] = { start: Date.now() };
            console.log(`📦 بدء المرحلة: ${phase}`);
        },

        /**
         * إنهاء مرحلة
         */
        endPhase(phase) {
            if (this.timings[phase]) {
                this.timings[phase].end = Date.now();
                this.timings[phase].duration = this.timings[phase].end - this.timings[phase].start;
                console.log(`✓ إنهاء المرحلة: ${phase} (${this.timings[phase].duration}ms)`);
            }
        },

        /**
         * تحديث شاشة التحميل
         */
        updateLoader(progress, message) {
            if (window.EnhancedLoader) {
                window.EnhancedLoader.updateProgress(progress, message);
            }
        },

        /**
         * إطلاق حدث
         */
        dispatchEvent(eventName, detail = null) {
            const event = new CustomEvent(eventName, { detail });
            window.dispatchEvent(event);
        },

        /**
         * التحقق من الجلسة واستعادتها (دالة مساعدة)
         */
        checkAndRestoreSession() {
            if (typeof window.Auth !== 'undefined' && typeof window.Auth.checkRememberedUser === 'function') {
                try {
                    // التأكد من تحميل AppState و AppState.appData قبل التحقق
                    if (typeof AppState === 'undefined' || !AppState.appData) {
                        console.warn('⚠️ AppState أو AppState.appData غير محمل - إعادة المحاولة...');
                        // إعادة المحاولة بعد فترة قصيرة
                        setTimeout(() => {
                            this.checkAndRestoreSession();
                        }, 500);
                        return;
                    }
                    
                    // تعيين علامة إعادة التحميل قبل التحقق
                    AppState.isPageRefresh = true;
                    
                    const isLoggedIn = window.Auth.checkRememberedUser();
                    
                    if (isLoggedIn) {
                        console.log('✅ تم استعادة الجلسة - المستخدم مسجل دخول');
                        // عرض التطبيق الرئيسي إذا كان المستخدم مسجل دخول
                        if (typeof window.UI !== 'undefined' && typeof window.UI.showMainApp === 'function') {
                            window.UI.showMainApp();
                        }
                    } else {
                        console.log('ℹ️ لا توجد جلسة محفوظة - عرض شاشة تسجيل الدخول');
                        // عرض شاشة تسجيل الدخول إذا لم يكن هناك جلسة
                        if (typeof window.UI !== 'undefined' && typeof window.UI.showLoginScreen === 'function') {
                            window.UI.showLoginScreen();
                        }
                    }
                } catch (error) {
                    console.error('❌ خطأ في التحقق من المستخدم المحفوظ:', error);
                    // في حالة الخطأ، نعرض شاشة تسجيل الدخول
                    if (typeof window.UI !== 'undefined' && typeof window.UI.showLoginScreen === 'function') {
                        window.UI.showLoginScreen();
                    }
                }
            } else {
                console.warn('⚠️ Auth.checkRememberedUser غير متاح - عرض شاشة تسجيل الدخول');
                // إذا لم يكن Auth متاحاً، نعرض شاشة تسجيل الدخول
                if (typeof window.UI !== 'undefined' && typeof window.UI.showLoginScreen === 'function') {
                    window.UI.showLoginScreen();
                }
            }
        },

        /**
         * طباعة الإحصائيات
         */
        printStats() {
            console.log('\n📊 إحصائيات التحميل:');
            console.log('═'.repeat(50));
            
            let totalTime = 0;
            Object.entries(this.timings).forEach(([phase, timing]) => {
                const duration = timing.duration || 0;
                totalTime += duration;
                console.log(`  ${phase.padEnd(15)} : ${duration}ms`);
            });
            
            console.log('─'.repeat(50));
            console.log(`  ${'الإجمالي'.padEnd(15)} : ${totalTime}ms`);
            console.log('═'.repeat(50));
            
            // إحصائيات الذاكرة (إذا كانت متاحة)
            if (performance.memory) {
                const usedMB = (performance.memory.usedJSHeapSize / 1048576).toFixed(2);
                const totalMB = (performance.memory.totalJSHeapSize / 1048576).toFixed(2);
                console.log(`  استخدام الذاكرة: ${usedMB}MB / ${totalMB}MB`);
            }
            
            console.log('\n');
        }
    };

    // تصدير للاستخدام العام
    window.AppBootstrap = AppBootstrap;

    // بدء التطبيق عند تحميل DOM
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            AppBootstrap.start();
        });
    } else {
        // DOM محمل بالفعل
        AppBootstrap.start();
    }

})();
