/* ========================================
   نظام إدارة التحديثات الديناميكية
   Dynamic Update Manager System
   ======================================== */

/**
 * نظام إدارة التحديثات الديناميكية
 * يسمح بتحديث الموديولات والواجهة بدون إعادة تحميل الصفحة
 */
const UpdateManager = {
    // إعدادات النظام
    config: {
        updateCheckInterval: 5 * 60 * 1000, // فحص التحديثات كل 5 دقائق
        updateServerUrl: null, // سيتم تعيينه من إعدادات التطبيق
        enableAutoUpdate: true,
        enableHotUpdate: true,
        criticalUpdateRequired: false
    },

    // حالة النظام
    state: {
        currentVersion: '1.0.0',
        pendingUpdates: [],
        updateHistory: [],
        isUpdating: false,
        updateProgress: 0,
        lastCheckTime: null
    },

    // سجل التحديثات
    updateLogs: [],

    /**
     * تهيئة نظام التحديثات
     */
    async init() {
        try {
            console.log('🔄 تهيئة نظام إدارة التحديثات...');
            
            // تحميل إعدادات التحديثات من LocalStorage
            this.loadSettings();
            
            // تحميل سجل التحديثات
            this.loadUpdateLogs();
            
            // بدء فحص التحديثات التلقائي
            if (this.config.enableAutoUpdate) {
                this.startAutoUpdateCheck();
            }
            
            // الاستماع لرسائل التحديث من الخادم
            this.setupUpdateListener();
            
            console.log('✅ تم تهيئة نظام إدارة التحديثات بنجاح');
        } catch (error) {
            console.error('❌ خطأ في تهيئة نظام التحديثات:', error);
        }
    },

    /**
     * تحميل الإعدادات من LocalStorage
     */
    loadSettings() {
        try {
            const saved = localStorage.getItem('updateManagerSettings');
            if (saved) {
                const settings = JSON.parse(saved);
                Object.assign(this.config, settings);
            }
            
            const savedState = localStorage.getItem('updateManagerState');
            if (savedState) {
                const state = JSON.parse(savedState);
                this.state.currentVersion = state.currentVersion || '1.0.0';
            }
            
            // تحميل رابط خادم التحديثات من AppState إذا كان متاحاً
            if (typeof AppState !== 'undefined') {
                // التحقق من AppState.config
                if (AppState.config && AppState.config.updateServerUrl) {
                    this.config.updateServerUrl = AppState.config.updateServerUrl;
                }
                // التحقق من AppState.settings
                else if (AppState.settings && AppState.settings.updateServerUrl) {
                    this.config.updateServerUrl = AppState.settings.updateServerUrl;
                }
                // التحقق من AppState.googleConfig (في حالة استخدام Google Apps Script كخادم تحديثات)
                else if (AppState.googleConfig && AppState.googleConfig.appsScript && AppState.googleConfig.appsScript.scriptUrl) {
                    // استخدام Google Apps Script URL كخادم تحديثات افتراضي
                    const scriptUrl = AppState.googleConfig.appsScript.scriptUrl;
                    if (scriptUrl && scriptUrl.trim() !== '') {
                        // تحويل URL إلى رابط تحديثات (إزالة /exec وإضافة /update)
                        const updateUrl = scriptUrl.replace(/\/exec$/, '/update');
                        if (!this.config.updateServerUrl) {
                            this.config.updateServerUrl = updateUrl;
                        }
                    }
                }
            }
            
            // إذا لم يكن هناك رابط خادم تحديثات، هذا طبيعي - لا نعرض تحذير
        } catch (error) {
            // لا نعرض تحذير في console - هذا قد يكون طبيعي
            if (typeof console !== 'undefined' && console.debug) {
                console.debug('ملاحظة: لم يتم تحميل إعدادات التحديثات (هذا طبيعي إذا لم يكن هناك خادم تحديثات)');
            }
        }
    },

    /**
     * حفظ الإعدادات في LocalStorage
     */
    saveSettings() {
        try {
            localStorage.setItem('updateManagerSettings', JSON.stringify(this.config));
            localStorage.setItem('updateManagerState', JSON.stringify({
                currentVersion: this.state.currentVersion
            }));
        } catch (error) {
            console.warn('⚠️ خطأ في حفظ إعدادات التحديثات:', error);
        }
    },

    /**
     * تحميل سجل التحديثات
     */
    loadUpdateLogs() {
        try {
            const saved = localStorage.getItem('updateLogs');
            if (saved) {
                this.updateLogs = JSON.parse(saved);
            }
        } catch (error) {
            console.warn('⚠️ خطأ في تحميل سجل التحديثات:', error);
            this.updateLogs = [];
        }
    },

    /**
     * حفظ سجل التحديثات
     */
    saveUpdateLogs() {
        try {
            localStorage.setItem('updateLogs', JSON.stringify(this.updateLogs));
        } catch (error) {
            console.warn('⚠️ خطأ في حفظ سجل التحديثات:', error);
        }
    },

    /**
     * إضافة سجل تحديث
     */
    addUpdateLog(type, message, details = {}) {
        const log = {
            id: Date.now().toString(),
            timestamp: new Date().toISOString(),
            type, // 'info', 'success', 'error', 'warning'
            message,
            details,
            user: AppState?.currentUser?.email || 'System'
        };
        
        this.updateLogs.unshift(log);
        
        // الاحتفاظ بآخر 100 سجل فقط
        if (this.updateLogs.length > 100) {
            this.updateLogs = this.updateLogs.slice(0, 100);
        }
        
        this.saveUpdateLogs();
        
        // إرسال إشعار إذا كان متوفراً
        if (typeof Notification !== 'undefined' && Notification.show) {
            if (type === 'error') {
                Notification.show('خطأ في التحديث', message, 'error');
            } else if (type === 'success') {
                Notification.show('تم التحديث', message, 'success');
            }
        }
        
        return log;
    },

    /**
     * فحص التحديثات المتاحة
     */
    async checkForUpdates() {
        try {
            // لا نفحص التحديثات إذا لم يكن هناك رابط خادم محدد (هذا طبيعي)
            if (!this.config.updateServerUrl) {
                // لا نعرض تحذير - هذا طبيعي إذا لم يكن هناك خادم تحديثات
                return { available: false, updates: [] };
            }
            
            console.log('🔍 فحص التحديثات المتاحة...');
            
            // في حالة حقيقية، سيتم الاتصال بالخادم
            // هنا نستخدم محاكاة للاختبار
            const response = await this.fetchUpdatesFromServer();
            
            if (response && response.available) {
                this.state.pendingUpdates = response.updates || [];
                this.state.lastCheckTime = new Date().toISOString();
                
                this.addUpdateLog('info', `تم فحص التحديثات - ${response.updates.length} تحديث متاح`);
                
                // إشعار المستخدم إذا كان هناك تحديثات
                if (response.updates.length > 0 && typeof Notification !== 'undefined') {
                    Notification.show(
                        'تحديثات متاحة',
                        `يوجد ${response.updates.length} تحديث جديد`,
                        'info'
                    );
                }
                
                return response;
            }
            
            return { available: false, updates: [] };
        } catch (error) {
            console.error('❌ خطأ في فحص التحديثات:', error);
            this.addUpdateLog('error', 'فشل فحص التحديثات', { error: error.message });
            return { available: false, updates: [], error: error.message };
        }
    },

    /**
     * جلب التحديثات من الخادم (محاكاة)
     */
    async fetchUpdatesFromServer() {
        // في التطبيق الحقيقي، سيتم الاتصال بخادم التحديثات
        // هنا نستخدم LocalStorage لمحاكاة الخادم
        
        try {
            const serverUpdates = localStorage.getItem('serverUpdates');
            if (serverUpdates) {
                const updates = JSON.parse(serverUpdates);
                
                // فلترة التحديثات التي لم يتم تطبيقها بعد
                const pending = updates.filter(update => {
                    const applied = this.updateLogs.some(
                        log => log.details?.updateId === update.id && log.type === 'success'
                    );
                    return !applied && update.version !== this.state.currentVersion;
                });
                
                return {
                    available: pending.length > 0,
                    updates: pending,
                    serverVersion: updates[0]?.version || this.state.currentVersion
                };
            }
            
            return { available: false, updates: [] };
        } catch (error) {
            throw new Error(`فشل جلب التحديثات: ${error.message}`);
        }
    },

    /**
     * تطبيق تحديث
     */
    async applyUpdate(update) {
        if (this.state.isUpdating) {
            throw new Error('يتم تطبيق تحديث آخر حالياً');
        }
        
        try {
            this.state.isUpdating = true;
            this.state.updateProgress = 0;
            
            this.addUpdateLog('info', `بدء تطبيق التحديث: ${update.name || update.id}`, { updateId: update.id });
            
            // التحقق من نوع التحديث
            if (update.type === 'critical' && !this.config.criticalUpdateRequired) {
                // التحديثات الحرجة تحتاج موافقة مدير النظام
                throw new Error('هذا التحديث حرج ويتطلب موافقة مدير النظام');
            }
            
            // تطبيق التحديث حسب النوع
            switch (update.updateType) {
                case 'module':
                    await this.applyModuleUpdate(update);
                    break;
                case 'style':
                    await this.applyStyleUpdate(update);
                    break;
                case 'config':
                    await this.applyConfigUpdate(update);
                    break;
                case 'full':
                    await this.applyFullUpdate(update);
                    break;
                default:
                    await this.applyModuleUpdate(update);
            }
            
            this.state.updateProgress = 100;
            this.state.currentVersion = update.version || this.state.currentVersion;
            this.saveSettings();
            
            // إزالة التحديث من قائمة المعلقة
            this.state.pendingUpdates = this.state.pendingUpdates.filter(u => u.id !== update.id);
            
            this.addUpdateLog('success', `تم تطبيق التحديث بنجاح: ${update.name || update.id}`, {
                updateId: update.id,
                version: update.version
            });
            
            // إشعار المستخدم
            if (typeof Notification !== 'undefined') {
                Notification.show('تم التحديث', `تم تطبيق ${update.name || 'التحديث'} بنجاح`, 'success');
            }
            
            return { success: true, message: 'تم تطبيق التحديث بنجاح' };
        } catch (error) {
            console.error('❌ خطأ في تطبيق التحديث:', error);
            this.addUpdateLog('error', `فشل تطبيق التحديث: ${error.message}`, {
                updateId: update.id,
                error: error.message
            });
            
            if (typeof Notification !== 'undefined') {
                Notification.show('فشل التحديث', error.message, 'error');
            }
            
            throw error;
        } finally {
            this.state.isUpdating = false;
            this.state.updateProgress = 0;
        }
    },

    /**
     * تطبيق تحديث موديول (Hot Update)
     */
    async applyModuleUpdate(update) {
        this.state.updateProgress = 20;
        
        // Hot Update: تطبيق التحديث بدون إعادة تحميل الصفحة
        if (this.config.enableHotUpdate) {
            try {
                // حفظ حالة الموديول الحالي إذا كان موجوداً
                let oldModuleState = null;
                if (update.action === 'update' && typeof window[update.moduleName] !== 'undefined') {
                    if (typeof window[update.moduleName].getState === 'function') {
                        oldModuleState = window[update.moduleName].getState();
                    }
                }
                
                // استخدام DynamicModuleLoader لتطبيق التحديث
                if (typeof DynamicModuleLoader !== 'undefined') {
                    if (update.action === 'add') {
                        // تحميل موديول جديد
                        if (update.moduleCode) {
                            // استخدام الكود المباشر
                            await this.loadModuleFromCode(update.moduleCode, update.moduleName);
                        } else if (update.modulePath) {
                            await DynamicModuleLoader.loadModule(update.modulePath, update.moduleName);
                        }
                        this.state.updateProgress = 60;
                    } else if (update.action === 'update') {
                        // Hot Reload: إعادة تحميل الموديول مع الحفاظ على الحالة
                        if (update.moduleCode) {
                            await this.hotReloadModule(update.moduleCode, update.moduleName, oldModuleState);
                        } else if (update.modulePath) {
                            await DynamicModuleLoader.reloadModule(update.modulePath, update.moduleName);
                        }
                        this.state.updateProgress = 60;
                    } else if (update.action === 'remove') {
                        await DynamicModuleLoader.unloadModule(update.moduleName);
                        this.state.updateProgress = 60;
                    }
                } else {
                    // Fallback: تحميل مباشر
                    await this.loadModuleDirectly(update);
                }
                
                this.state.updateProgress = 80;
                
                // استعادة الحالة إذا كانت موجودة
                if (oldModuleState && typeof window[update.moduleName] !== 'undefined') {
                    if (typeof window[update.moduleName].setState === 'function') {
                        try {
                            await window[update.moduleName].setState(oldModuleState);
                        } catch (stateError) {
                            console.warn('⚠️ فشل استعادة حالة الموديول:', stateError);
                        }
                    }
                }
                
                // إعادة تهيئة الموديول إذا لزم الأمر
                if (update.reinit && typeof window[update.moduleName] !== 'undefined') {
                    if (typeof window[update.moduleName].init === 'function') {
                        await window[update.moduleName].init();
                    }
                }
                
                // إشعار الموديول بالتحديث
                if (typeof window[update.moduleName] !== 'undefined') {
                    if (typeof window[update.moduleName].onUpdate === 'function') {
                        try {
                            await window[update.moduleName].onUpdate(update);
                        } catch (updateError) {
                            console.warn('⚠️ خطأ في معالج التحديث للموديول:', updateError);
                        }
                    }
                }
                
                this.state.updateProgress = 100;
            } catch (error) {
                console.error('❌ خطأ في Hot Update:', error);
                throw error;
            }
        } else {
            // التحديث العادي (يتطلب إعادة تحميل)
            if (typeof DynamicModuleLoader !== 'undefined') {
                if (update.action === 'add') {
                    await DynamicModuleLoader.loadModule(update.modulePath, update.moduleName);
                } else if (update.action === 'update') {
                    await DynamicModuleLoader.reloadModule(update.modulePath, update.moduleName);
                } else if (update.action === 'remove') {
                    await DynamicModuleLoader.unloadModule(update.moduleName);
                }
            } else {
                await this.loadModuleDirectly(update);
            }
        }
    },
    
    /**
     * Hot Reload للموديول (مع الحفاظ على الحالة)
     */
    async hotReloadModule(moduleCode, moduleName, oldState) {
        try {
            // إلغاء تحميل الموديول القديم
            if (typeof DynamicModuleLoader !== 'undefined') {
                await DynamicModuleLoader.unloadModule(moduleName);
            } else {
                // حذف يدوي
                if (typeof window[moduleName] !== 'undefined') {
                    if (typeof window[moduleName].cleanup === 'function') {
                        await window[moduleName].cleanup();
                    }
                    delete window[moduleName];
                }
                
                const scriptElement = document.querySelector(`script[data-module="${moduleName}"]`);
                if (scriptElement) {
                    scriptElement.remove();
                }
            }
            
            // تحميل الموديول الجديد
            await this.loadModuleFromCode(moduleCode, moduleName);
            
            // استعادة الحالة
            if (oldState && typeof window[moduleName] !== 'undefined') {
                if (typeof window[moduleName].setState === 'function') {
                    await window[moduleName].setState(oldState);
                }
            }
        } catch (error) {
            throw new Error(`فشل Hot Reload للموديول ${moduleName}: ${error.message}`);
        }
    },
    
    /**
     * تحميل موديول من كود مباشر
     */
    async loadModuleFromCode(moduleCode, moduleName) {
        return new Promise((resolve, reject) => {
            try {
                // إنشاء عنصر script
                const script = document.createElement('script');
                script.type = 'text/javascript';
                script.setAttribute('data-module', moduleName);
                script.textContent = moduleCode;
                
                script.onerror = () => {
                    reject(new Error(`فشل تنفيذ الموديول ${moduleName}`));
                };
                
                // تنفيذ الكود
                try {
                    const func = new Function(moduleCode);
                    func();
                    
                    // تهيئة الموديول
                    if (typeof window[moduleName] !== 'undefined') {
                        if (typeof window[moduleName].init === 'function') {
                            const initResult = window[moduleName].init();
                            if (initResult instanceof Promise) {
                                initResult.then(() => resolve()).catch(reject);
                            } else {
                                resolve();
                            }
                        } else {
                            resolve();
                        }
                    } else {
                        resolve();
                    }
                } catch (execError) {
                    reject(new Error(`فشل تنفيذ كود الموديول: ${execError.message}`));
                }
            } catch (error) {
                reject(error);
            }
        });
    },

    /**
     * تحميل موديول مباشرة (fallback)
     */
    async loadModuleDirectly(update) {
        return new Promise((resolve, reject) => {
            try {
                const script = document.createElement('script');
                script.src = update.modulePath;
                script.type = 'text/javascript';
                script.async = true;
                
                script.onload = () => {
                    console.log(`✅ تم تحميل الموديول: ${update.moduleName}`);
                    resolve();
                };
                
                script.onerror = () => {
                    reject(new Error(`فشل تحميل الموديول: ${update.modulePath}`));
                };
                
                // إزالة الموديول القديم إذا كان موجوداً
                const oldScript = document.querySelector(`script[data-module="${update.moduleName}"]`);
                if (oldScript) {
                    oldScript.remove();
                }
                
                script.setAttribute('data-module', update.moduleName);
                document.head.appendChild(script);
            } catch (error) {
                reject(error);
            }
        });
    },

    /**
     * تطبيق تحديث الأنماط
     */
    async applyStyleUpdate(update) {
        this.state.updateProgress = 30;
        
        // إنشاء أو تحديث عنصر style
        let styleElement = document.getElementById('dynamic-styles');
        if (!styleElement) {
            styleElement = document.createElement('style');
            styleElement.id = 'dynamic-styles';
            document.head.appendChild(styleElement);
        }
        
        // إضافة الأنماط الجديدة
        if (update.styles) {
            styleElement.textContent += '\n' + update.styles;
        }
        
        this.state.updateProgress = 100;
    },

    /**
     * تطبيق تحديث الإعدادات
     */
    async applyConfigUpdate(update) {
        this.state.updateProgress = 30;
        
        if (update.config) {
            // تحديث إعدادات التطبيق
            if (typeof AppState !== 'undefined' && AppState.config) {
                Object.assign(AppState.config, update.config);
            }
            
            // تحديث إعدادات نظام التحديثات
            if (update.config.updateManager) {
                Object.assign(this.config, update.config.updateManager);
                this.saveSettings();
            }
        }
        
        this.state.updateProgress = 100;
    },

    /**
     * تطبيق تحديث كامل
     */
    async applyFullUpdate(update) {
        // تطبيق جميع أنواع التحديثات
        if (update.modules) {
            for (const moduleUpdate of update.modules) {
                await this.applyModuleUpdate(moduleUpdate);
            }
        }
        
        if (update.styles) {
            await this.applyStyleUpdate(update);
        }
        
        if (update.config) {
            await this.applyConfigUpdate(update);
        }
    },

    /**
     * بدء فحص التحديثات التلقائي
     */
    startAutoUpdateCheck() {
        // فحص فوري
        this.checkForUpdates();
        
        // فحص دوري
        setInterval(() => {
            if (this.config.enableAutoUpdate && !this.state.isUpdating) {
                this.checkForUpdates();
            }
        }, this.config.updateCheckInterval);
    },

    /**
     * إعداد مستمع التحديثات
     */
    setupUpdateListener() {
        // الاستماع لرسائل BroadcastChannel للتحديثات
        if (typeof BroadcastChannel !== 'undefined') {
            const updateChannel = new BroadcastChannel('app-updates');
            
            updateChannel.onmessage = (event) => {
                if (event.data.type === 'update-available') {
                    this.checkForUpdates();
                } else if (event.data.type === 'apply-update') {
                    this.applyUpdate(event.data.update);
                }
            };
        }
        
        // الاستماع لرسائل Service Worker
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.addEventListener('message', (event) => {
                if (event.data && event.data.type === 'update-available') {
                    this.checkForUpdates();
                }
            });
        }
    },

    /**
     * رفع تحديث جديد (للمدير فقط)
     */
    async uploadUpdate(updateData) {
        // التحقق من الصلاحيات
        if (!this.isAdmin()) {
            throw new Error('غير مصرح - هذه العملية للمدير فقط');
        }
        
        try {
            // التحقق من صحة البيانات
            this.validateUpdateData(updateData);
            
            // إذا كان التحديث يحتوي على تغييرات جذرية، طلب موافقة إضافية
            if (updateData.isStructuralChange && !updateData.adminApproval) {
                // في التطبيق الحقيقي، سيتم طلب موافقة من مدير آخر
                // هنا نتحقق فقط من أن المستخدم الحالي هو مدير
                if (!this.isAdmin()) {
                    throw new Error('التغييرات الجذرية تتطلب موافقة مدير النظام');
                }
                // تسجيل الموافقة
                updateData.adminApproval = {
                    approvedBy: AppState?.currentUser?.email || 'Admin',
                    approvedAt: new Date().toISOString()
                };
            }
            
            // حفظ التحديث في LocalStorage (في التطبيق الحقيقي سيتم رفعه للخادم)
            const serverUpdates = JSON.parse(localStorage.getItem('serverUpdates') || '[]');
            
            const newUpdate = {
                id: `update-${Date.now()}`,
                name: updateData.name,
                version: updateData.version,
                description: updateData.description,
                updateType: updateData.updateType || 'module',
                action: updateData.action || 'update',
                moduleName: updateData.moduleName,
                modulePath: updateData.modulePath,
                moduleCode: updateData.moduleCode,
                styles: updateData.styles,
                config: updateData.config,
                type: updateData.type || 'normal', // normal, critical
                requiresApproval: updateData.requiresApproval || false,
                isStructuralChange: updateData.isStructuralChange || false,
                adminApproval: updateData.adminApproval || null,
                reinit: updateData.reinit !== false, // افتراضياً true
                createdAt: new Date().toISOString(),
                createdBy: AppState?.currentUser?.email || 'Admin'
            };
            
            serverUpdates.unshift(newUpdate);
            localStorage.setItem('serverUpdates', JSON.stringify(serverUpdates));
            
            this.addUpdateLog('info', `تم رفع تحديث جديد: ${newUpdate.name}`, {
                updateId: newUpdate.id,
                version: newUpdate.version,
                isStructuralChange: newUpdate.isStructuralChange
            });
            
            // إذا كان التحديث حرجاً، إضافة للقائمة المعلقة مباشرة
            if (newUpdate.type === 'critical') {
                this.state.pendingUpdates.push(newUpdate);
            }
            
            return { success: true, update: newUpdate };
        } catch (error) {
            console.error('❌ خطأ في رفع التحديث:', error);
            this.addUpdateLog('error', `فشل رفع التحديث: ${error.message}`);
            throw error;
        }
    },

    /**
     * التحقق من صحة بيانات التحديث
     */
    validateUpdateData(updateData) {
        if (!updateData.name || !updateData.version) {
            throw new Error('اسم التحديث والإصدار مطلوبان');
        }
        
        if (updateData.updateType === 'module' && !updateData.moduleName) {
            throw new Error('اسم المودiول مطلوب لتحديثات الموديولات');
        }
        
        // التحقق من التغييرات الجذرية
        if (updateData.isStructuralChange) {
            // التحقق من موافقة المدير
            if (!updateData.adminApproval) {
                throw new Error('التغييرات الجذرية في البنية تتطلب موافقة مدير النظام');
            }
            
            // التحقق من أن المستخدم الحالي هو مدير
            if (!this.isAdmin()) {
                throw new Error('غير مصرح - التغييرات الجذرية للمدير فقط');
            }
            
            // قائمة الملفات/الموديولات المحمية من التغيير الجذري
            const protectedModules = [
                'index.html',
                'update-manager.js',
                'dynamic-module-loader.js',
                'permissions.js',
                'auth.js'
            ];
            
            if (updateData.moduleName && protectedModules.some(protected => 
                updateData.moduleName.includes(protected) || 
                updateData.modulePath?.includes(protected)
            )) {
                throw new Error(`لا يمكن تعديل ${updateData.moduleName} - ملف محمي من التغييرات الجذرية`);
            }
            
            // التحقق من تغييرات قاعدة البيانات
            if (updateData.affectsDatabase) {
                throw new Error('التغييرات التي تؤثر على قاعدة البيانات تتطلب إعادة نشر كاملة');
            }
        }
        
        // التحقق من صحة الكود (محاولة بسيطة)
        if (updateData.moduleCode) {
            try {
                // محاولة تحليل الكود
                new Function(updateData.moduleCode);
            } catch (syntaxError) {
                throw new Error(`خطأ في صياغة كود الموديول: ${syntaxError.message}`);
            }
        }
    },

    /**
     * التحقق من صلاحيات المدير
     */
    isAdmin() {
        if (typeof Permissions !== 'undefined') {
            const user = AppState?.currentUser;
            if (user && user.role === 'admin') {
                return true;
            }
            const perms = Permissions.getEffectivePermissions(user);
            return perms && perms.__isAdmin === true;
        }
        return false;
    },

    /**
     * الحصول على معلومات التحديثات
     */
    getUpdateInfo() {
        return {
            currentVersion: this.state.currentVersion,
            pendingUpdates: this.state.pendingUpdates.length,
            lastCheck: this.state.lastCheckTime,
            updateLogs: this.updateLogs.slice(0, 20), // آخر 20 سجل
            isUpdating: this.state.isUpdating,
            updateProgress: this.state.updateProgress
        };
    }
};

// تصدير للاستخدام العام
if (typeof window !== 'undefined') {
    window.UpdateManager = UpdateManager;
}

