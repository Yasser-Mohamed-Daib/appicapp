/* ========================================
   واجهة إدارة التحديثات
   Update Settings UI
   ======================================== */

/**
 * واجهة إدارة التحديثات للمدير
 */
const UpdateSettingsUI = {
    eventsBound: false,
    updateInterval: null,
    /**
     * تهيئة الواجهة
     */
    async init() {
        try {
            // التحقق من الصلاحيات
            if (!this.isAdmin()) {
                console.log('ℹ️ المستخدم ليس مديراً، لن يتم عرض قسم إدارة التحديثات');
                return;
            }
            
            // إظهار قسم إدارة التحديثات
            const updateSection = document.getElementById('update-management-section');
            if (updateSection) {
                updateSection.style.display = 'block';
            } else {
                console.warn('⚠️ قسم إدارة التحديثات غير موجود في DOM');
            }
            
            // ربط الأحداث (فقط إذا لم يتم ربطها من قبل)
            if (!this.eventsBound) {
                this.setupEventListeners();
                this.eventsBound = true;
            }
            
            // تحميل البيانات
            if (typeof UpdateManager !== 'undefined') {
                await this.loadUpdateInfo();
                await this.loadPendingUpdates();
                await this.loadUpdateLogs();
            } else {
                console.warn('⚠️ UpdateManager غير متاح');
            }
            
            // تحديث دوري (فقط مرة واحدة)
            if (!this.updateInterval) {
                this.updateInterval = setInterval(() => {
                    if (typeof UpdateManager !== 'undefined') {
                        this.loadUpdateInfo();
                    }
                }, 30000); // كل 30 ثانية
            }
            
            console.log('✅ تم تهيئة واجهة إدارة التحديثات بنجاح');
        } catch (error) {
            console.error('❌ خطأ في تهيئة واجهة إدارة التحديثات:', error);
        }
    },

    /**
     * التحقق من صلاحيات المدير
     */
    isAdmin() {
        try {
            if (typeof UpdateManager !== 'undefined' && UpdateManager.isAdmin) {
                return UpdateManager.isAdmin();
            }
            
            if (typeof AppState !== 'undefined' && AppState.currentUser) {
                const user = AppState.currentUser;
                if (user.role === 'admin') {
                    return true;
                }
            }
            
            if (typeof Permissions !== 'undefined' && typeof AppState !== 'undefined') {
                const user = AppState.currentUser;
                if (user) {
                    const perms = Permissions.getEffectivePermissions(user);
                    return perms && perms.__isAdmin === true;
                }
            }
        } catch (error) {
            console.warn('⚠️ خطأ في التحقق من صلاحيات المدير:', error);
        }
        
        return false;
    },

    /**
     * ربط الأحداث
     */
    setupEventListeners() {
        // زر فحص التحديثات
        const checkBtn = document.getElementById('check-updates-btn');
        if (checkBtn) {
            checkBtn.addEventListener('click', () => this.checkForUpdates());
        }
        
        // زر تطبيق جميع التحديثات
        const applyAllBtn = document.getElementById('apply-all-updates-btn');
        if (applyAllBtn) {
            applyAllBtn.addEventListener('click', () => this.applyAllUpdates());
        }
        
        // نموذج رفع التحديث
        const uploadForm = document.getElementById('upload-update-form');
        if (uploadForm) {
            uploadForm.addEventListener('submit', (e) => this.handleUploadUpdate(e));
        }
        
        // تغيير نوع التحديث
        const updateType = document.getElementById('update-type');
        if (updateType) {
            updateType.addEventListener('change', () => this.handleUpdateTypeChange());
        }
        
        // بحث في السجل
        const logsSearch = document.getElementById('logs-search');
        if (logsSearch) {
            logsSearch.addEventListener('input', (e) => this.filterLogs(e.target.value));
        }
    },

    /**
     * تحميل معلومات التحديثات
     */
    async loadUpdateInfo() {
        if (typeof UpdateManager === 'undefined') {
            return;
        }
        
        try {
            const info = UpdateManager.getUpdateInfo();
            
            // تحديث الإصدار الحالي
            const currentVersion = document.getElementById('current-version');
            if (currentVersion) {
                currentVersion.textContent = info.currentVersion;
            }
            
            // تحديث عدد التحديثات المعلقة
            const pendingCount = document.getElementById('pending-updates-count');
            if (pendingCount) {
                pendingCount.textContent = info.pendingUpdates;
            }
            
            // تحديث آخر فحص
            const lastCheck = document.getElementById('last-check-time');
            if (lastCheck && info.lastCheck) {
                const date = new Date(info.lastCheck);
                lastCheck.textContent = date.toLocaleString('ar-SA');
            }
            
            // إظهار/إخفاء زر تطبيق التحديثات
            const applyAllBtn = document.getElementById('apply-all-updates-btn');
            if (applyAllBtn) {
                applyAllBtn.style.display = info.pendingUpdates > 0 ? 'inline-flex' : 'none';
            }
        } catch (error) {
            console.error('❌ خطأ في تحميل معلومات التحديثات:', error);
        }
    },

    /**
     * فحص التحديثات
     */
    async checkForUpdates() {
        if (typeof UpdateManager === 'undefined') {
            this.showNotification('نظام التحديثات غير متاح', 'error');
            return;
        }
        
        const checkBtn = document.getElementById('check-updates-btn');
        if (checkBtn) {
            checkBtn.disabled = true;
            checkBtn.innerHTML = '<i class="fas fa-spinner fa-spin ml-2"></i> جاري الفحص...';
        }
        
        try {
            const result = await UpdateManager.checkForUpdates();
            
            if (result.available && result.updates.length > 0) {
                this.showNotification(`تم العثور على ${result.updates.length} تحديث جديد`, 'success');
                await this.loadPendingUpdates();
            } else {
                this.showNotification('لا توجد تحديثات جديدة', 'info');
            }
            
            await this.loadUpdateInfo();
        } catch (error) {
            console.error('❌ خطأ في فحص التحديثات:', error);
            this.showNotification('فشل فحص التحديثات: ' + error.message, 'error');
        } finally {
            if (checkBtn) {
                checkBtn.disabled = false;
                checkBtn.innerHTML = '<i class="fas fa-search ml-2"></i> فحص التحديثات';
            }
        }
    },

    /**
     * تحميل التحديثات المعلقة
     */
    async loadPendingUpdates() {
        if (typeof UpdateManager === 'undefined') {
            return;
        }
        
        const listContainer = document.getElementById('pending-updates-list');
        if (!listContainer) return;
        
        try {
            const info = UpdateManager.getUpdateInfo();
            const pending = UpdateManager.state.pendingUpdates || [];
            
            if (pending.length === 0) {
                listContainer.innerHTML = '<p class="text-gray-500 text-center py-4">لا توجد تحديثات معلقة</p>';
                return;
            }
            
            listContainer.innerHTML = pending.map(update => `
                <div class="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 border border-gray-200 dark:border-gray-600">
                    <div class="flex justify-between items-start mb-2">
                        <div>
                            <h5 class="font-semibold text-lg">${update.name || update.id}</h5>
                            <p class="text-sm text-gray-600 dark:text-gray-400">الإصدار: ${update.version}</p>
                            ${update.description ? `<p class="text-sm mt-1">${update.description}</p>` : ''}
                        </div>
                        <span class="badge ${update.type === 'critical' ? 'badge-danger' : 'badge-info'}">
                            ${update.type === 'critical' ? 'حرج' : 'عادي'}
                        </span>
                    </div>
                    <div class="flex gap-2 mt-3">
                        <button class="btn btn-sm btn-primary" onclick="UpdateSettingsUI.applyUpdate('${update.id}')">
                            <i class="fas fa-download ml-1"></i>
                            تطبيق
                        </button>
                        <button class="btn btn-sm btn-secondary" onclick="UpdateSettingsUI.viewUpdateDetails('${update.id}')">
                            <i class="fas fa-info-circle ml-1"></i>
                            التفاصيل
                        </button>
                    </div>
                </div>
            `).join('');
        } catch (error) {
            console.error('❌ خطأ في تحميل التحديثات المعلقة:', error);
            listContainer.innerHTML = '<p class="text-red-500 text-center py-4">خطأ في تحميل التحديثات</p>';
        }
    },

    /**
     * تطبيق تحديث
     */
    async applyUpdate(updateId) {
        if (typeof UpdateManager === 'undefined') {
            this.showNotification('نظام التحديثات غير متاح', 'error');
            return;
        }
        
        const update = UpdateManager.state.pendingUpdates.find(u => u.id === updateId);
        if (!update) {
            this.showNotification('التحديث غير موجود', 'error');
            return;
        }
        
        // تأكيد التطبيق
        if (!confirm(`هل تريد تطبيق التحديث "${update.name || update.id}"؟`)) {
            return;
        }
        
        try {
            this.showNotification('جاري تطبيق التحديث...', 'info');
            await UpdateManager.applyUpdate(update);
            this.showNotification('تم تطبيق التحديث بنجاح', 'success');
            
            await this.loadPendingUpdates();
            await this.loadUpdateInfo();
            await this.loadUpdateLogs();
        } catch (error) {
            console.error('❌ خطأ في تطبيق التحديث:', error);
            this.showNotification('فشل تطبيق التحديث: ' + error.message, 'error');
        }
    },

    /**
     * تطبيق جميع التحديثات
     */
    async applyAllUpdates() {
        if (typeof UpdateManager === 'undefined') {
            return;
        }
        
        const pending = UpdateManager.state.pendingUpdates || [];
        if (pending.length === 0) {
            this.showNotification('لا توجد تحديثات لتطبيقها', 'info');
            return;
        }
        
        if (!confirm(`هل تريد تطبيق جميع التحديثات (${pending.length})؟`)) {
            return;
        }
        
        const applyAllBtn = document.getElementById('apply-all-updates-btn');
        if (applyAllBtn) {
            applyAllBtn.disabled = true;
            applyAllBtn.innerHTML = '<i class="fas fa-spinner fa-spin ml-2"></i> جاري التطبيق...';
        }
        
        try {
            let successCount = 0;
            let failCount = 0;
            
            for (const update of pending) {
                try {
                    await UpdateManager.applyUpdate(update);
                    successCount++;
                } catch (error) {
                    console.error(`❌ فشل تطبيق التحديث ${update.id}:`, error);
                    failCount++;
                }
            }
            
            this.showNotification(
                `تم تطبيق ${successCount} تحديث بنجاح${failCount > 0 ? `، فشل ${failCount}` : ''}`,
                failCount > 0 ? 'warning' : 'success'
            );
            
            await this.loadPendingUpdates();
            await this.loadUpdateInfo();
            await this.loadUpdateLogs();
        } catch (error) {
            console.error('❌ خطأ في تطبيق التحديثات:', error);
            this.showNotification('حدث خطأ أثناء تطبيق التحديثات', 'error');
        } finally {
            if (applyAllBtn) {
                applyAllBtn.disabled = false;
                applyAllBtn.innerHTML = '<i class="fas fa-download ml-2"></i> تطبيق جميع التحديثات';
            }
        }
    },

    /**
     * معالجة رفع التحديث
     */
    async handleUploadUpdate(e) {
        e.preventDefault();
        
        if (typeof UpdateManager === 'undefined') {
            this.showNotification('نظام التحديثات غير متاح', 'error');
            return;
        }
        
        const formData = {
            name: document.getElementById('update-name').value,
            version: document.getElementById('update-version').value,
            description: document.getElementById('update-description').value,
            updateType: document.getElementById('update-type').value,
            action: document.getElementById('update-action').value,
            type: document.getElementById('update-priority').value,
            requiresApproval: document.getElementById('requires-approval').checked,
            isStructuralChange: document.getElementById('is-structural-change').checked
        };
        
        // إضافة بيانات الموديول أو الأنماط
        if (formData.updateType === 'module') {
            formData.moduleName = document.getElementById('module-name').value;
            formData.modulePath = document.getElementById('module-path').value;
            formData.moduleCode = document.getElementById('module-code').value;
        } else if (formData.updateType === 'style') {
            formData.styles = document.getElementById('update-styles').value;
        }
        
        // التحقق من البيانات
        if (formData.updateType === 'module' && !formData.moduleName) {
            this.showNotification('اسم الموديول مطلوب', 'error');
            return;
        }
        
        const submitBtn = e.target.querySelector('button[type="submit"]');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin ml-2"></i> جاري الرفع...';
        }
        
        try {
            const result = await UpdateManager.uploadUpdate(formData);
            this.showNotification('تم رفع التحديث بنجاح', 'success');
            
            // إعادة تعيين النموذج
            e.target.reset();
            this.handleUpdateTypeChange();
            
            // تحديث القوائم
            await this.loadPendingUpdates();
            await this.loadUpdateLogs();
        } catch (error) {
            console.error('❌ خطأ في رفع التحديث:', error);
            this.showNotification('فشل رفع التحديث: ' + error.message, 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-upload ml-2"></i> رفع التحديث';
            }
        }
    },

    /**
     * معالجة تغيير نوع التحديث
     */
    handleUpdateTypeChange() {
        const updateType = document.getElementById('update-type')?.value;
        const moduleFields = document.getElementById('module-fields');
        const styleFields = document.getElementById('style-fields');
        
        if (moduleFields) {
            moduleFields.style.display = updateType === 'module' ? 'block' : 'none';
        }
        
        if (styleFields) {
            styleFields.style.display = updateType === 'style' ? 'block' : 'none';
        }
    },

    /**
     * تحميل سجل التحديثات
     */
    async loadUpdateLogs() {
        if (typeof UpdateManager === 'undefined') {
            return;
        }
        
        const logsContainer = document.getElementById('update-logs-list');
        if (!logsContainer) return;
        
        try {
            const logs = UpdateManager.updateLogs || [];
            
            if (logs.length === 0) {
                logsContainer.innerHTML = '<p class="text-gray-500 text-center py-4">لا توجد سجلات</p>';
                return;
            }
            
            logsContainer.innerHTML = logs.map(log => {
                const date = new Date(log.timestamp);
                const iconClass = {
                    'info': 'fa-info-circle text-blue-600',
                    'success': 'fa-check-circle text-green-600',
                    'error': 'fa-times-circle text-red-600',
                    'warning': 'fa-exclamation-triangle text-yellow-600'
                }[log.type] || 'fa-info-circle';
                
                return `
                    <div class="bg-gray-50 dark:bg-gray-700 rounded-lg p-3 border border-gray-200 dark:border-gray-600">
                        <div class="flex items-start gap-3">
                            <i class="fas ${iconClass} mt-1"></i>
                            <div class="flex-1">
                                <p class="text-sm font-medium">${log.message}</p>
                                <p class="text-xs text-gray-500 mt-1">
                                    ${date.toLocaleString('ar-SA')} - ${log.user}
                                </p>
                                ${log.details && Object.keys(log.details).length > 0 ? `
                                    <details class="mt-2">
                                        <summary class="text-xs text-blue-600 cursor-pointer">التفاصيل</summary>
                                        <pre class="text-xs mt-1 p-2 bg-gray-100 dark:bg-gray-800 rounded">${JSON.stringify(log.details, null, 2)}</pre>
                                    </details>
                                ` : ''}
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        } catch (error) {
            console.error('❌ خطأ في تحميل سجل التحديثات:', error);
            logsContainer.innerHTML = '<p class="text-red-500 text-center py-4">خطأ في تحميل السجل</p>';
        }
    },

    /**
     * فلترة السجل
     */
    filterLogs(searchTerm) {
        const logsContainer = document.getElementById('update-logs-list');
        if (!logsContainer) return;
        
        const logs = UpdateManager?.updateLogs || [];
        const filtered = logs.filter(log => 
            log.message.toLowerCase().includes(searchTerm.toLowerCase()) ||
            log.user.toLowerCase().includes(searchTerm.toLowerCase())
        );
        
        if (filtered.length === 0) {
            logsContainer.innerHTML = '<p class="text-gray-500 text-center py-4">لا توجد نتائج</p>';
            return;
        }
        
        // إعادة عرض السجلات المفلترة (نفس الكود من loadUpdateLogs)
        logsContainer.innerHTML = filtered.map(log => {
            const date = new Date(log.timestamp);
            const iconClass = {
                'info': 'fa-info-circle text-blue-600',
                'success': 'fa-check-circle text-green-600',
                'error': 'fa-times-circle text-red-600',
                'warning': 'fa-exclamation-triangle text-yellow-600'
            }[log.type] || 'fa-info-circle';
            
            return `
                <div class="bg-gray-50 dark:bg-gray-700 rounded-lg p-3 border border-gray-200 dark:border-gray-600">
                    <div class="flex items-start gap-3">
                        <i class="fas ${iconClass} mt-1"></i>
                        <div class="flex-1">
                            <p class="text-sm font-medium">${log.message}</p>
                            <p class="text-xs text-gray-500 mt-1">
                                ${date.toLocaleString('ar-SA')} - ${log.user}
                            </p>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    },

    /**
     * عرض تفاصيل التحديث
     */
    viewUpdateDetails(updateId) {
        if (typeof UpdateManager === 'undefined') {
            return;
        }
        
        const update = UpdateManager.state.pendingUpdates.find(u => u.id === updateId);
        if (!update) {
            this.showNotification('التحديث غير موجود', 'error');
            return;
        }
        
        const details = JSON.stringify(update, null, 2);
        alert(`تفاصيل التحديث:\n\n${details}`);
    },

    /**
     * إظهار إشعار
     */
    showNotification(message, type = 'info') {
        if (typeof Notification !== 'undefined' && Notification.show) {
            Notification.show('إدارة التحديثات', message, type);
        } else {
            alert(message);
        }
    }
};

// تصدير للاستخدام العام
if (typeof window !== 'undefined') {
    window.UpdateSettingsUI = UpdateSettingsUI;
}

