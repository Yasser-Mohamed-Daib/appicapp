/* ========================================
   نظام المزامنة اللحظية للبيانات
   Real-Time Data Synchronization Manager
   ======================================== */

/**
 * نظام إدارة المزامنة اللحظية للبيانات بين المستخدمين
 * يقوم بجلب التحديثات من Google Sheets بشكل دوري
 * ويعرضها للمستخدمين الآخرين بدون الحاجة لإعادة تحميل الصفحة
 */
const RealtimeSyncManager = {
    // إعدادات النظام
    config: {
        // فحص التحديثات كل دقيقة واحدة (60000 ms)
        syncInterval: 60000,
        
        // الموديولات التي يتم مزامنتها تلقائياً
        autoSyncModules: [
            'medications',           // الأدوية
            'clinicVisits',         // زيارات العيادة
            'sickLeave',            // الإجازات المرضية
            'injuries',             // الإصابات
            'clinicInventory',      // مخزون العيادة
            'incidents',            // الحوادث
            'nearMiss',             // الحوادث الوشيكة
            'ptw',                  // تصاريح العمل
            'training',             // التدريب
            'fireEquipment',        // معدات الحريق
            'ppe',                  // معدات الوقاية
            'violations',           // المخالفات
            'contractors',          // المقاولون
            'employees'             // الموظفون
        ],
        
        // تفعيل المزامنة التلقائية
        enableAutoSync: true,
        
        // تفعيل إشعارات التحديثات
        enableNotifications: true,
        
        // عرض إشعار بصوت
        enableSoundNotification: false,
        
        // الحد الأدنى للوقت بين مزامنتين للموديول نفسه (30 ثانية)
        minSyncInterval: 30000
    },

    // حالة النظام
    state: {
        isSyncing: false,
        lastSyncTime: {},
        syncHistory: [],
        intervalId: null,
        isActive: true,
        currentSection: null,
        broadcastChannel: null,
        pendingUpdates: {},
        lastDataHash: {}
    },

    // عدادات الإحصائيات
    stats: {
        totalSyncs: 0,
        successfulSyncs: 0,
        failedSyncs: 0,
        updatesReceived: 0,
        lastError: null
    },

    /**
     * تهيئة نظام المزامنة اللحظية
     */
    async init() {
        try {
            console.log('🔄 تهيئة نظام المزامنة اللحظية للبيانات...');
            
            // تحميل الإعدادات المحفوظة
            this.loadSettings();
            
            // تهيئة Broadcast Channel للتواصل بين التبويبات
            this.setupBroadcastChannel();
            
            // الاستماع لأحداث تغيير القسم الحالي
            this.setupSectionChangeListener();
            
            // بدء المزامنة التلقائية إذا كانت مفعلة
            if (this.config.enableAutoSync) {
                this.startAutoSync();
            }
            
            // الاستماع لأحداث الإضافة/التحديث
            this.setupDataChangeListeners();
            
            console.log('✅ تم تهيئة نظام المزامنة اللحظية بنجاح');
            return true;
        } catch (error) {
            console.error('❌ خطأ في تهيئة نظام المزامنة اللحظية:', error);
            this.stats.lastError = error.message;
            return false;
        }
    },

    /**
     * تحميل الإعدادات من LocalStorage
     */
    loadSettings() {
        try {
            const saved = localStorage.getItem('realtimeSyncSettings');
            if (saved) {
                const settings = JSON.parse(saved);
                Object.assign(this.config, settings);
            }
        } catch (error) {
            console.warn('⚠️ خطأ في تحميل إعدادات المزامنة:', error);
        }
    },

    /**
     * حفظ الإعدادات في LocalStorage
     */
    saveSettings() {
        try {
            localStorage.setItem('realtimeSyncSettings', JSON.stringify(this.config));
        } catch (error) {
            console.warn('⚠️ خطأ في حفظ إعدادات المزامنة:', error);
        }
    },

    /**
     * تهيئة Broadcast Channel للتواصل بين التبويبات
     */
    setupBroadcastChannel() {
        try {
            if (typeof BroadcastChannel !== 'undefined') {
                this.state.broadcastChannel = new BroadcastChannel('hse-data-sync');
                
                this.state.broadcastChannel.onmessage = (event) => {
                    const { type, module, data, timestamp } = event.data;
                    
                    switch (type) {
                        case 'data-updated':
                            // تم تحديث بيانات في تبويب آخر
                            this.handleExternalDataUpdate(module, data, timestamp);
                            break;
                        case 'sync-request':
                            // طلب مزامنة من تبويب آخر
                            this.syncModule(module, true);
                            break;
                        case 'sync-completed':
                            // اكتملت مزامنة في تبويب آخر
                            this.handleExternalSyncCompleted(module, timestamp);
                            break;
                    }
                };
                
                console.log('✅ تم تهيئة Broadcast Channel للمزامنة بين التبويبات');
            }
        } catch (error) {
            console.warn('⚠️ Broadcast Channel غير مدعوم في هذا المتصفح');
        }
    },

    /**
     * إرسال رسالة عبر Broadcast Channel
     */
    broadcast(type, module, data = null) {
        if (this.state.broadcastChannel) {
            try {
                this.state.broadcastChannel.postMessage({
                    type,
                    module,
                    data,
                    timestamp: Date.now(),
                    user: AppState.currentUser?.email || 'Unknown'
                });
            } catch (error) {
                console.warn('⚠️ خطأ في إرسال رسالة Broadcast:', error);
            }
        }
    },

    /**
     * معالجة تحديث بيانات من تبويب خارجي
     */
    handleExternalDataUpdate(module, data, timestamp) {
        console.log(`📨 استلام تحديث خارجي للموديول: ${module}`);
        
        // تحديث البيانات محلياً
        if (AppState.appData[module]) {
            // دمج البيانات الجديدة
            this.mergeData(module, data);
            
            // تحديث الواجهة إذا كان المستخدم يشاهد هذا القسم
            this.refreshModuleUI(module);
            
            // عرض إشعار
            if (this.config.enableNotifications) {
                this.showUpdateNotification(module, data);
            }
        }
    },

    /**
     * معالجة اكتمال مزامنة خارجية
     */
    handleExternalSyncCompleted(module, timestamp) {
        // تحديث وقت آخر مزامنة
        this.state.lastSyncTime[module] = timestamp;
    },

    /**
     * الاستماع لأحداث تغيير القسم الحالي
     */
    setupSectionChangeListener() {
        // الاستماع لتغيير القسم النشط
        document.addEventListener('section-changed', (event) => {
            const newSection = event.detail?.section;
            if (newSection && newSection !== this.state.currentSection) {
                console.log(`📍 تغيير القسم النشط إلى: ${newSection}`);
                this.state.currentSection = newSection;
                
                // مزامنة فورية للقسم الجديد
                this.syncCurrentSection();
            }
        });
    },

    /**
     * الاستماع لأحداث الإضافة/التحديث
     */
    setupDataChangeListeners() {
        // الاستماع لأحداث تغيير البيانات
        document.addEventListener('data-saved', (event) => {
            const { module, action, data } = event.detail || {};
            
            if (module && data) {
                console.log(`💾 تم حفظ بيانات في ${module} - الإجراء: ${action}`);
                
                // إرسال إشعار للتبويبات الأخرى
                this.broadcast('data-updated', module, {
                    action,
                    record: data,
                    user: AppState.currentUser?.email
                });
                
                // مزامنة الموديول بعد ثانيتين للتأكد من حفظ البيانات في Google Sheets
                setTimeout(() => {
                    this.syncModule(module, false);
                }, 2000);
            }
        });
    },

    /**
     * بدء المزامنة التلقائية
     */
    startAutoSync() {
        if (this.state.intervalId) {
            console.warn('⚠️ المزامنة التلقائية قيد التشغيل بالفعل');
            return;
        }
        
        console.log(`🔄 بدء المزامنة التلقائية كل ${this.config.syncInterval / 1000} ثانية`);
        
        // مزامنة فورية أولى
        setTimeout(() => this.syncAll(true), 3000);
        
        // مزامنة دورية
        this.state.intervalId = setInterval(() => {
            if (this.config.enableAutoSync && !this.state.isSyncing) {
                this.syncAll(true);
            }
        }, this.config.syncInterval);
        
        this.state.isActive = true;
    },

    /**
     * إيقاف المزامنة التلقائية
     */
    stopAutoSync() {
        if (this.state.intervalId) {
            clearInterval(this.state.intervalId);
            this.state.intervalId = null;
            this.state.isActive = false;
            console.log('⏸️ تم إيقاف المزامنة التلقائية');
        }
    },

    /**
     * مزامنة جميع الموديولات
     */
    async syncAll(silent = true) {
        if (!AppState.googleConfig?.appsScript?.enabled) {
            return false;
        }
        
        if (this.state.isSyncing) {
            console.log('⏳ مزامنة جارية بالفعل...');
            return false;
        }
        
        this.state.isSyncing = true;
        this.stats.totalSyncs++;
        
        try {
            if (!silent) {
                console.log('🔄 بدء مزامنة جميع البيانات...');
            }
            
            const results = [];
            
            // مزامنة كل موديول
            for (const module of this.config.autoSyncModules) {
                try {
                    const result = await this.syncModule(module, silent);
                    results.push({ module, success: result });
                } catch (error) {
                    console.warn(`⚠️ خطأ في مزامنة ${module}:`, error);
                    results.push({ module, success: false, error: error.message });
                }
            }
            
            const successCount = results.filter(r => r.success).length;
            
            this.stats.successfulSyncs++;
            
            if (!silent) {
                console.log(`✅ اكتملت المزامنة: ${successCount}/${results.length} موديول`);
            }
            
            // حفظ سجل المزامنة
            this.addSyncLog({
                type: 'full-sync',
                timestamp: new Date().toISOString(),
                results,
                success: successCount > 0
            });
            
            return true;
        } catch (error) {
            console.error('❌ خطأ في المزامنة الكاملة:', error);
            this.stats.failedSyncs++;
            this.stats.lastError = error.message;
            return false;
        } finally {
            this.state.isSyncing = false;
        }
    },

    /**
     * مزامنة موديول واحد
     */
    async syncModule(module, silent = true) {
        // التحقق من الوقت الأدنى بين المزامنات
        const lastSync = this.state.lastSyncTime[module] || 0;
        const now = Date.now();
        
        if (now - lastSync < this.config.minSyncInterval) {
            if (!silent) {
                console.log(`⏳ تم مزامنة ${module} مؤخراً، انتظار...`);
            }
            return false;
        }
        
        try {
            if (!silent) {
                console.log(`🔄 مزامنة ${module}...`);
            }
            
            // تحديد اسم الـ Sheet المقابل للموديول
            const sheetName = this.getSheetNameForModule(module);
            
            if (!sheetName) {
                console.warn(`⚠️ لم يتم العثور على Sheet للموديول: ${module}`);
                return false;
            }
            
            // جلب البيانات من Google Sheets
            const result = await GoogleIntegration.sendRequest({
                action: 'readFromSheet',
                data: { 
                    sheetName,
                    spreadsheetId: AppState.googleConfig.sheets.spreadsheetId 
                }
            });
            
            if (result && result.success) {
                const newData = result.data || [];
                const oldData = AppState.appData[module] || [];
                
                // حساب hash للبيانات للكشف عن التغييرات
                const newHash = this.calculateDataHash(newData);
                const oldHash = this.state.lastDataHash[module];
                
                // تحديث البيانات فقط إذا كانت مختلفة
                if (newHash !== oldHash) {
                    AppState.appData[module] = newData;
                    this.state.lastDataHash[module] = newHash;
                    
                    // حفظ البيانات محلياً
                    if (typeof DataManager !== 'undefined' && DataManager.save) {
                        DataManager.save();
                    }
                    
                    // تحديث الواجهة إذا كان المستخدم يشاهد هذا القسم
                    this.refreshModuleUI(module);
                    
                    // إشعار التبويبات الأخرى
                    this.broadcast('sync-completed', module);
                    
                    // إحصائيات
                    this.stats.updatesReceived++;
                    
                    if (!silent) {
                        console.log(`✅ تم تحديث ${module}: ${newData.length} سجل`);
                        
                        // عرض إشعار بالتحديثات الجديدة
                        const addedCount = newData.length - oldData.length;
                        if (addedCount > 0 && this.config.enableNotifications) {
                            this.showNewDataNotification(module, addedCount);
                        }
                    }
                } else {
                    if (!silent) {
                        console.log(`ℹ️ ${module}: لا توجد تحديثات جديدة`);
                    }
                }
                
                // تحديث وقت آخر مزامنة
                this.state.lastSyncTime[module] = now;
                
                return true;
            }
            
            return false;
        } catch (error) {
            console.error(`❌ خطأ في مزامنة ${module}:`, error);
            return false;
        }
    },

    /**
     * مزامنة القسم الحالي
     */
    async syncCurrentSection() {
        const section = this.state.currentSection;
        
        if (!section) {
            return false;
        }
        
        // تحديد الموديولات المرتبطة بالقسم
        const sectionModules = this.getModulesForSection(section);
        
        console.log(`🔄 مزامنة موديولات القسم ${section}:`, sectionModules);
        
        for (const module of sectionModules) {
            await this.syncModule(module, false);
        }
    },

    /**
     * الحصول على الموديولات المرتبطة بقسم معين
     */
    getModulesForSection(section) {
        const sectionModulesMap = {
            'clinic': ['medications', 'clinicVisits', 'sickLeave', 'injuries', 'clinicInventory'],
            'incidents': ['incidents'],
            'near-miss': ['nearMiss'],
            'ptw': ['ptw'],
            'training': ['training'],
            'fire-equipment': ['fireEquipment'],
            'ppe': ['ppe'],
            'violations': ['violations'],
            'contractors': ['contractors'],
            'employees': ['employees']
        };
        
        return sectionModulesMap[section] || [];
    },

    /**
     * الحصول على اسم الـ Sheet للموديول
     */
    getSheetNameForModule(module) {
        const moduleToSheetMap = {
            'medications': 'Medications',
            'clinicVisits': 'ClinicVisits',
            'sickLeave': 'SickLeave',
            'injuries': 'Injuries',
            'clinicInventory': 'ClinicInventory',
            'incidents': 'Incidents',
            'nearMiss': 'NearMiss',
            'ptw': 'PTW',
            'training': 'Training',
            'fireEquipment': 'FireEquipment',
            'ppe': 'PPE',
            'violations': 'Violations',
            'contractors': 'Contractors',
            'employees': 'Employees'
        };
        
        return moduleToSheetMap[module] || null;
    },

    /**
     * حساب hash للبيانات للكشف عن التغييرات
     */
    calculateDataHash(data) {
        if (!data || !Array.isArray(data)) {
            return '0';
        }
        
        // حساب hash بسيط بناءً على الطول وآخر تحديث
        const length = data.length;
        const lastUpdated = data.length > 0 ? 
            (data[data.length - 1]?.updatedAt || data[data.length - 1]?.createdAt || '') : '';
        
        return `${length}-${lastUpdated}`;
    },

    /**
     * دمج البيانات الجديدة
     */
    mergeData(module, newRecords) {
        if (!AppState.appData[module]) {
            AppState.appData[module] = [];
        }
        
        const existingData = AppState.appData[module];
        
        // دمج السجلات الجديدة
        if (Array.isArray(newRecords)) {
            newRecords.forEach(newRecord => {
                const index = existingData.findIndex(r => r.id === newRecord.id);
                if (index !== -1) {
                    // تحديث سجل موجود
                    existingData[index] = newRecord;
                } else {
                    // إضافة سجل جديد
                    existingData.push(newRecord);
                }
            });
        } else if (newRecords && typeof newRecords === 'object') {
            // سجل واحد
            const index = existingData.findIndex(r => r.id === newRecords.id);
            if (index !== -1) {
                existingData[index] = newRecords;
            } else {
                existingData.push(newRecords);
            }
        }
        
        // حفظ محلياً
        if (typeof DataManager !== 'undefined' && DataManager.save) {
            DataManager.save();
        }
    },

    /**
     * تحديث واجهة الموديول
     */
    refreshModuleUI(module) {
        // تحديث الواجهة بناءً على الموديول
        const refreshMap = {
            'medications': () => {
                if (typeof Clinic !== 'undefined' && Clinic.renderMedicationsTab) {
                    Clinic.renderMedicationsTab();
                }
            },
            'clinicVisits': () => {
                if (typeof Clinic !== 'undefined' && Clinic.renderVisitsList) {
                    Clinic.renderVisitsList();
                }
            },
            'sickLeave': () => {
                if (typeof Clinic !== 'undefined' && Clinic.renderSickLeaveTab) {
                    Clinic.renderSickLeaveTab();
                }
            },
            'injuries': () => {
                if (typeof Clinic !== 'undefined' && Clinic.renderInjuriesTab) {
                    Clinic.renderInjuriesTab();
                }
            },
            'incidents': () => {
                if (typeof Incidents !== 'undefined' && Incidents.load) {
                    Incidents.load();
                }
            },
            'nearMiss': () => {
                if (typeof NearMiss !== 'undefined' && NearMiss.load) {
                    NearMiss.load();
                }
            }
        };
        
        const refreshFn = refreshMap[module];
        if (refreshFn) {
            try {
                refreshFn();
                console.log(`🔄 تم تحديث واجهة ${module}`);
            } catch (error) {
                console.warn(`⚠️ خطأ في تحديث واجهة ${module}:`, error);
            }
        }
    },

    /**
     * عرض إشعار بالتحديثات
     */
    showUpdateNotification(module, data) {
        const moduleNames = {
            'medications': 'الأدوية',
            'clinicVisits': 'زيارات العيادة',
            'sickLeave': 'الإجازات المرضية',
            'injuries': 'الإصابات',
            'incidents': 'الحوادث',
            'nearMiss': 'الحوادث الوشيكة'
        };
        
        const moduleName = moduleNames[module] || module;
        const action = data?.action || 'تحديث';
        
        if (typeof Notification !== 'undefined' && Notification.info) {
            Notification.info(`تم ${action} سجل في ${moduleName}`);
        }
    },

    /**
     * عرض إشعار ببيانات جديدة
     */
    showNewDataNotification(module, count) {
        const moduleNames = {
            'medications': 'أدوية',
            'clinicVisits': 'زيارات',
            'sickLeave': 'إجازات مرضية',
            'injuries': 'إصابات',
            'incidents': 'حوادث',
            'nearMiss': 'حوادث وشيكة'
        };
        
        const moduleName = moduleNames[module] || module;
        
        if (typeof Notification !== 'undefined' && Notification.info) {
            Notification.info(`${count} ${moduleName} جديدة تم إضافتها`);
        }
    },

    /**
     * إضافة سجل مزامنة
     */
    addSyncLog(log) {
        this.state.syncHistory.unshift({
            ...log,
            id: Date.now().toString()
        });
        
        // الاحتفاظ بآخر 50 سجل فقط
        if (this.state.syncHistory.length > 50) {
            this.state.syncHistory = this.state.syncHistory.slice(0, 50);
        }
    },

    /**
     * الحصول على معلومات المزامنة
     */
    getSyncInfo() {
        return {
            isActive: this.state.isActive,
            isSyncing: this.state.isSyncing,
            lastSyncTime: this.state.lastSyncTime,
            stats: this.stats,
            config: this.config,
            history: this.state.syncHistory.slice(0, 10)
        };
    },

    /**
     * تفعيل/تعطيل المزامنة التلقائية
     */
    toggleAutoSync(enable = null) {
        if (enable === null) {
            enable = !this.config.enableAutoSync;
        }
        
        this.config.enableAutoSync = enable;
        this.saveSettings();
        
        if (enable) {
            this.startAutoSync();
            console.log('✅ تم تفعيل المزامنة التلقائية');
        } else {
            this.stopAutoSync();
            console.log('⏸️ تم تعطيل المزامنة التلقائية');
        }
        
        return enable;
    },

    /**
     * تحديث فترة المزامنة
     */
    updateSyncInterval(intervalMs) {
        if (intervalMs < 30000) {
            console.warn('⚠️ الحد الأدنى لفترة المزامنة هو 30 ثانية');
            intervalMs = 30000;
        }
        
        this.config.syncInterval = intervalMs;
        this.saveSettings();
        
        // إعادة تشغيل المزامنة بالفترة الجديدة
        if (this.state.isActive) {
            this.stopAutoSync();
            this.startAutoSync();
        }
        
        console.log(`✅ تم تحديث فترة المزامنة إلى ${intervalMs / 1000} ثانية`);
    },

    /**
     * تنظيف الموارد
     */
    cleanup() {
        this.stopAutoSync();
        
        if (this.state.broadcastChannel) {
            this.state.broadcastChannel.close();
            this.state.broadcastChannel = null;
        }
        
        console.log('🧹 تم تنظيف موارد نظام المزامنة');
    }
};

// تصدير للاستخدام العام
if (typeof window !== 'undefined') {
    window.RealtimeSyncManager = RealtimeSyncManager;
}

// تهيئة تلقائية عند تحميل الصفحة
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        setTimeout(() => {
            if (typeof AppState !== 'undefined' && AppState.isLoggedIn) {
                RealtimeSyncManager.init().catch(err => {
                    console.warn('⚠️ خطأ في تهيئة نظام المزامنة التلقائية:', err);
                });
            }
        }, 2000);
    });
} else {
    setTimeout(() => {
        if (typeof AppState !== 'undefined' && AppState.isLoggedIn) {
            RealtimeSyncManager.init().catch(err => {
                console.warn('⚠️ خطأ في تهيئة نظام المزامنة التلقائية:', err);
            });
        }
    }, 2000);
}
