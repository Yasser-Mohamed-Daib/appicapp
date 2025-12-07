/**
 * Data Manager Service
 * Handles local data storage, sync queue management, and configuration persistence
 */

const DataManager = {
    _pendingSyncQueue: null,
    
    /**
     * تحميل قائمة المزامنة المعلقة من localStorage
     */
    loadPendingSyncQueue() {
        try {
            const saved = localStorage.getItem('hse_pending_sync_queue');
            if (saved) {
                this._pendingSyncQueue = JSON.parse(saved);
            } else {
                this._pendingSyncQueue = [];
            }
        } catch (error) {
            Utils.safeWarn('⚠️ خطأ في تحميل قائمة المزامنة المعلقة:', error);
            this._pendingSyncQueue = [];
        }
    },

    /**
     * حفظ قائمة المزامنة المعلقة في localStorage
     */
    savePendingSyncQueue() {
        try {
            if (this._pendingSyncQueue && this._pendingSyncQueue.length > 0) {
                localStorage.setItem('hse_pending_sync_queue', Utils.safeStringify(this._pendingSyncQueue));
            } else {
                localStorage.removeItem('hse_pending_sync_queue');
            }
        } catch (error) {
            Utils.safeWarn('⚠️ خطأ في حفظ قائمة المزامنة المعلقة:', error);
        }
    },

    /**
     * إضافة عنصر جديد إلى قائمة المزامنة المعلقة
     */
    addToPendingSync(sheetName, data, timestamp = null) {
        if (!this._pendingSyncQueue) {
            this.loadPendingSyncQueue();
        }
        
        // البحث عن العنصر - إذا كان موجوداً يتم تحديثه بدلاً من إضافة نسخة جديدة
        const existingIndex = this._pendingSyncQueue.findIndex(
            item => item.sheetName === sheetName
        );

        const pendingItem = {
            sheetName,
            data: JSON.parse(Utils.safeStringify(data)), // نسخ عميق
            timestamp: timestamp || new Date().toISOString(),
            retryCount: existingIndex >= 0 ? this._pendingSyncQueue[existingIndex].retryCount || 0 : 0
        };
        
        if (existingIndex >= 0) {
            this._pendingSyncQueue[existingIndex] = pendingItem;
        } else {
            this._pendingSyncQueue.push(pendingItem);
        }
        
        this.savePendingSyncQueue();
        Utils.safeLog(`✅ تمت إضافة ${sheetName} إلى قائمة المزامنة المعلقة بنجاح`);
    },
    
    /**
     * إزالة عنصر من قائمة المزامنة المعلقة بعد نجاح المزامنة
     */
    removeFromPendingSync(sheetName) {
        if (!this._pendingSyncQueue) {
            this.loadPendingSyncQueue();
        }
        
        const index = this._pendingSyncQueue.findIndex(item => item.sheetName === sheetName);
        if (index >= 0) {
            this._pendingSyncQueue.splice(index, 1);
            this.savePendingSyncQueue();
        }
    },
    
    /**
     * إعادة محاولة مزامنة جميع العناصر المعلقة في قائمة الانتظار
     */
    async retryPendingSync() {
        if (!this._pendingSyncQueue) {
            this.loadPendingSyncQueue();
        }
        
        if (!this._pendingSyncQueue || this._pendingSyncQueue.length === 0) {
            return { success: true, synced: 0, failed: 0 };
        }
        
        // التحقق من تفعيل Google Apps Script
        if (!AppState.googleConfig || !AppState.googleConfig.appsScript || !AppState.googleConfig.appsScript.enabled || !AppState.googleConfig.appsScript.scriptUrl) {
            Utils.safeLog('ℹ️ Google Apps Script غير مفعّل، تخطي المزامنة');
            return { success: false, synced: 0, failed: 0, message: 'Google Apps Script غير مفعّل' };
        }
        
        // التحقق من وجود معرف Google Sheets
        const spreadsheetId = AppState.googleConfig.sheets?.spreadsheetId?.trim();
        if (!spreadsheetId || spreadsheetId === '') {
            Utils.safeLog('ℹ️ معرف Google Sheets غير محدد، تخطي المزامنة');
            return { success: false, synced: 0, failed: 0, message: 'معرف Google Sheets غير محدد' };
        }
        
        const results = { success: true, synced: 0, failed: 0, errors: [] };
        const maxRetries = 3;
        
        // نسخ قائمة الانتظار لتجنب التعديل أثناء التكرار
        const queueCopy = [...this._pendingSyncQueue];
        
        for (const item of queueCopy) {
            if (item.retryCount >= maxRetries) {
                // تجاوز الحد الأقصى للمحاولات - إزالة من قائمة الانتظار
                this.removeFromPendingSync(item.sheetName);
                results.failed++;
                results.errors.push(`${item.sheetName}: تجاوز الحد الأقصى للمحاولات`);
                continue;
            }
            
            try {
                // زيادة عداد المحاولات
                item.retryCount = (item.retryCount || 0) + 1;
                
                // محاولة المزامنة
                await GoogleIntegration.sendToAppsScript('saveToSheet', {
                    sheetName: item.sheetName,
                    data: item.data,
                    spreadsheetId: spreadsheetId
                });
                
                // نجحت المزامنة - إزالة من قائمة الانتظار
                this.removeFromPendingSync(item.sheetName);
                results.synced++;
                Utils.safeLog(`✅ تمت مزامنة ${item.sheetName} بنجاح`);
            } catch (error) {
                // فشلت المزامنة - الاحتفاظ في قائمة الانتظار
                const index = this._pendingSyncQueue.findIndex(i => i.sheetName === item.sheetName);
                if (index >= 0) {
                    this._pendingSyncQueue[index] = item;
                }
                this.savePendingSyncQueue();
                results.failed++;
                
                // تسجيل الخطأ فقط إذا لم يكن خطأ "معرف Google Sheets غير محدد"
                const errorMsg = error.message || 'خطأ غير معروف';
                if (!errorMsg.includes('معرف Google Sheets غير محدد') && !errorMsg.includes('Google Sheets غير مفعّل')) {
                    results.errors.push(`${item.sheetName}: ${errorMsg}`);
                    Utils.safeWarn(`⚠️ فشلت مزامنة ${item.sheetName}:`, errorMsg);
                }
            }
        }
        
        return results;
    },
    
    /**
     * تحميل البيانات المحلية من localStorage
     */
    async load() {
        try {
            const saved = localStorage.getItem('hse_app_data');
            if (saved) {
                const parsedData = JSON.parse(saved);
                Object.keys(parsedData).forEach(key => {
                    if (parsedData[key] && Array.isArray(parsedData[key])) {
                        AppState.appData[key] = parsedData[key];
                    }
                });
            }

            await this.loadCompanySettings();
            this.loadCloudStorageConfig();
            this.loadPendingSyncQueue();
            return true;
        } catch (error) {
            Utils.safeError('❌ خطأ في تحميل البيانات المحلية:', error);
            Notification.error('❌ فشل تحميل البيانات المحلية');
            return false;
        }
    },

    /**
     * حفظ البيانات المحلية في localStorage
     * ملاحظة مهمة: حفظ البيانات المحلية فقط - لا يتم المزامنة مع Google Sheets هنا
     * يتم المزامنة تلقائياً باستخدام GoogleIntegration.autoSave() عند إضافة أو تعديل البيانات في Google Sheets
     */
    save() {
        try {
            // استخدام safeStringify لتجنب الأخطاء في التسلسل
            const serialized = Utils.safeStringify(AppState.appData);
            if (!serialized || serialized.length > 10 * 1024 * 1024) { // 10MB limit
                Utils.safeWarn('⚠️ حجم البيانات كبير جداً - قد يفشل الحفظ في localStorage');
                Notification.warning('حجم البيانات كبير جداً. سيتم حفظ البيانات تلقائياً في Google Sheets عند المزامنة.');
                return false;
            }
            localStorage.setItem('hse_app_data', serialized);
            this.saveCompanySettings();
            
            // ملاحظة: حفظ البيانات المحلية فقط - المزامنة مع Google Sheets تتم تلقائياً باستخدام autoSave
            return true;
        } catch (error) {
            Utils.safeError('❌ خطأ في حفظ البيانات المحلية:', error);
            if (error.message && error.message.includes('Maximum call stack')) {
                Notification.error('❌ فشل حفظ البيانات المحلية: البيانات كبيرة جداً. سيتم حفظ البيانات تلقائياً في Google Sheets عند المزامنة.');
            } else {
                Notification.error('❌ فشل حفظ البيانات المحلية');
            }
            return false;
        }
    },

    async loadCompanySettings() {
        try {
            // محاولة تحميل الإعدادات من Google Sheets أولاً
            if (AppState.googleConfig?.appsScript?.enabled && typeof GoogleIntegration !== 'undefined') {
                try {
                    const result = await GoogleIntegration.sendToAppsScript('getCompanySettings', {});
                    if (result && result.success && result.data) {
                        // تحديث AppState بالبيانات من Google Sheets
                        AppState.companySettings = Object.assign({}, AppState.companySettings, {
                            name: result.data.name || AppState.companySettings?.name,
                            secondaryName: result.data.secondaryName || AppState.companySettings?.secondaryName,
                            nameFontSize: result.data.nameFontSize || AppState.companySettings?.nameFontSize || 16,
                            secondaryNameFontSize: result.data.secondaryNameFontSize || AppState.companySettings?.secondaryNameFontSize || 14,
                            secondaryNameColor: result.data.secondaryNameColor || AppState.companySettings?.secondaryNameColor || '#6B7280',
                            formVersion: result.data.formVersion || AppState.companySettings?.formVersion || '1.0',
                            address: result.data.address || AppState.companySettings?.address,
                            phone: result.data.phone || AppState.companySettings?.phone,
                            email: result.data.email || AppState.companySettings?.email
                        });
                        
                        // تحديث شعار الشركة إذا كان موجوداً
                        if (result.data.logo) {
                            AppState.companyLogo = result.data.logo;
                        }
                        
                        // حفظ في localStorage لاستخدامها لاحقاً
                        localStorage.setItem('hse_company_settings', JSON.stringify(AppState.companySettings || {}));
                        if (AppState.companyLogo) {
                            localStorage.setItem('hse_company_logo', AppState.companyLogo);
                        }
                        
                        Utils.safeLog('✅ تم تحميل إعدادات الشركة من Google Sheets بنجاح');
                        return;
                    }
                } catch (error) {
                    Utils.safeWarn('⚠️ فشل تحميل إعدادات الشركة من Google Sheets:', error);
                }
            }
            
            // إذا فشل التحميل من Google Sheets، تحميل من localStorage
            const savedSettings = localStorage.getItem('hse_company_settings');
            if (savedSettings) {
                const parsedSettings = JSON.parse(savedSettings);
                AppState.companySettings = Object.assign({}, AppState.companySettings, parsedSettings || {});
            }
        } catch (error) {
            Utils.safeWarn('⚠️ فشل تحميل إعدادات الشركة من localStorage:', error);
        }
    },

    saveCompanySettings() {
        try {
            localStorage.setItem('hse_company_settings', JSON.stringify(AppState.companySettings || {}));
            return true;
        } catch (error) {
            Utils.safeError('❌ خطأ في حفظ إعدادات الشركة:', error);
            return false;
        }
    },

    /**
     * تحميل إعدادات التكامل مع Google
     */
    loadGoogleConfig() {
        try {
            const config = localStorage.getItem('hse_google_config');
            if (config) {
                AppState.googleConfig = JSON.parse(config);
            }
        } catch (error) {
            Utils.safeError('❌ خطأ في تحميل إعدادات Google:', error);
        }
    },

    /**
     * حفظ إعدادات التكامل مع Google
     */
    saveGoogleConfig() {
        try {
            localStorage.setItem('hse_google_config', JSON.stringify(AppState.googleConfig));
            return true;
        } catch (error) {
            Utils.safeError('❌ خطأ في حفظ إعدادات Google:', error);
            return false;
        }
    },

    /**
     * تحميل إعدادات التخزين السحابي
     */
    loadCloudStorageConfig() {
        try {
            const config = localStorage.getItem('hse_cloud_storage_config');
            if (config) {
                AppState.cloudStorageConfig = JSON.parse(config);
            }
        } catch (error) {
            Utils.safeError('❌ خطأ في تحميل إعدادات التخزين السحابي:', error);
        }
    },

    /**
     * حفظ إعدادات التخزين السحابي
     */
    saveCloudStorageConfig() {
        try {
            localStorage.setItem('hse_cloud_storage_config', JSON.stringify(AppState.cloudStorageConfig));
            return true;
        } catch (error) {
            Utils.safeError('❌ خطأ في حفظ إعدادات التخزين السحابي:', error);
            return false;
        }
    }
};

// Export to global window (for script tag loading)
if (typeof window !== 'undefined') {
    window.DataManager = DataManager;
}

