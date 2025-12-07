/**
 * FireEquipment Module
 * ØªÙ… Ø§Ø³ØªØ®Ø±Ø§Ø¬Ù‡ Ù…Ù† app-modules.js
 */
// ===== Fire Equipment Module (فحص معدات الحريق) =====
let FireEquipment = {
    async load() {
        const section = document.getElementById('fire-equipment-section');
        if (!section) return;

        const currentMonth = new Date().toLocaleDateString('ar-SA', { year: 'numeric', month: 'long' });
        const monthlyChecks = this.getMonthlyChecks();

        section.innerHTML = `
            <div class="section-header">
                <div class="flex items-center justify-between">
                    <div>
                        <h1 class="section-title">
                            <i class="fas fa-fire-extinguisher ml-3"></i>
                            فحص  معدات الحريق
                        </h1>
                        <p class="section-subtitle">فحص معدات الحريق شهرياً ${currentMonth}</p>
                    </div>
                    <button id="add-fire-check-btn" class="btn-primary">
                        <i class="fas fa-plus ml-2"></i>
                        تسجيل فحص جديد
                    </button>
                </div>
            </div>
            <div class="mt-6">
                <div class="grid grid-cols-3 gap-4 mb-6">
                    <div class="content-card">
                        <div class="text-center">
                            <i class="fas fa-check-circle text-4xl text-green-600 mb-2"></i>
                            <p class="text-sm text-gray-600">فحوصات مكتملة</p>
                            <p class="text-2xl font-bold">${monthlyChecks.completed}</p>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="text-center">
                            <i class="fas fa-exclamation-triangle text-4xl text-yellow-600 mb-2"></i>
                            <p class="text-sm text-gray-600">بحاجة لإصلاح</p>
                            <p class="text-2xl font-bold">${monthlyChecks.needsRepair}</p>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="text-center">
                            <i class="fas fa-clock text-4xl text-blue-600 mb-2"></i>
                            <p class="text-sm text-gray-600">معلقة</p>
                            <p class="text-2xl font-bold">${monthlyChecks.pending}</p>
                        </div>
                    </div>
                </div>
                <div class="content-card">
                    <div class="card-header">
                        <h2 class="card-title"><i class="fas fa-list ml-2"></i>سجل فحوصات الشهر الحالي</h2>
                    </div>
                    <div class="card-body">
                        <div id="fire-checks-list">
                            ${await this.renderChecksList()}
                        </div>
                    </div>
                </div>
            </div>
        `;
        this.setupEventListeners();
    },

    getMonthlyChecks() {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const monthly = AppState.appData.fireEquipment.filter(c => {
            const checkDate = new Date(c.checkDate || c.createdAt);
            return checkDate >= startOfMonth;
        });
        return {
            completed: monthly.filter(c => c.status === 'صالح').length,
            needsRepair: monthly.filter(c => c.status === 'يحتاج إصلاح').length,
            pending: monthly.filter(c => c.status === 'معطل').length
        };
    },

    async renderChecksList() {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const checks = AppState.appData.fireEquipment.filter(c => {
            const checkDate = new Date(c.checkDate || c.createdAt);
            return checkDate >= startOfMonth;
        }).reverse();

        if (checks.length === 0) {
            return '<div class="empty-state"><p class="text-gray-500">لا توجد فحوصات مسجلة هذا الشهر</p></div>';
        }
        return `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>رقم المعدة</th>
                        <th>نوع المعدة</th>
                        <th>الموقع</th>
                        <th>تاريخ الفحص</th>
                        <th>الحالة</th>
                        <th>المفتش</th>
                        <th>الإجراءات</th>
                    </tr>
                </thead>
                <tbody>
                    ${checks.map(check => `
                        <tr>
                            <td>${Utils.escapeHTML(check.equipmentNumber || '')}</td>
                            <td>${Utils.escapeHTML(check.equipmentType || '')}</td>
                            <td>${Utils.escapeHTML(check.location || '')}</td>
                            <td>${check.checkDate ? Utils.formatDate(check.checkDate) : '-'}</td>
                            <td>
                                <span class="badge badge-${check.status === 'صالح' ? 'success' : check.status === 'يحتاج إصلاح' ? 'warning' : 'danger'}">
                                    ${check.status || '-'}
                                </span>
                            </td>
                            <td>${Utils.escapeHTML(check.inspector || '')}</td>
                            <td>
                                <button onclick="FireEquipment.viewCheck('${check.id}')" class="btn-icon btn-icon-primary">
                                    <i class="fas fa-eye"></i>
                                </button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    },

    setupEventListeners() {
        setTimeout(() => {
            const addBtn = document.getElementById('add-fire-check-btn');
            if (addBtn) addBtn.addEventListener('click', () => this.showCheckForm());
        }, 100);
    },

    async showCheckForm(checkData = null) {
        const isEdit = !!checkData;
        const equipmentId = checkData?.id || Utils.generateId('FIRE_EQUIP');
        const qrCodeData = `${window.location.origin}/fire-equipment/${equipmentId}`;
        const qrCode = typeof QRCode !== 'undefined' ? QRCode.generate(qrCodeData, 150) : null;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">${isEdit ? 'تعديل حص' : 'تسجيل حص جديد'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="fire-check-form" class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">رقم المعدة *</label>
                                <input type="text" id="equipment-number" required class="form-input"
                                    value="${checkData?.equipmentNumber || ''}" placeholder="رقم المعدة">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">نوع المعدة *</label>
                                <select id="equipment-type" required class="form-input">
                                    <option value="">اختر النوع</option>
                                    <option value="طفاية حريق" ${checkData?.equipmentType === 'طفاية حريق' ? 'selected' : ''}>طاية حريق</option>
                                    <option value="خرطوم حريق" ${checkData?.equipmentType === 'خرطوم حريق' ? 'selected' : ''}>خرطوم حريق</option>
                                    <option value="صندوق حريق" ${checkData?.equipmentType === 'صندوق حريق' ? 'selected' : ''}>صندوق حريق</option>
                                    <option value="جهاز إنذار" ${checkData?.equipmentType === 'جهاز إنذار' ? 'selected' : ''}>جهاز إنذار</option>
                                    <option value="نظام رش مائي" ${checkData?.equipmentType === 'نظام رش مائي' ? 'selected' : ''}>نظام رش مائي</option>
                                    <option value="مضخة حريق" ${checkData?.equipmentType === 'مضخة حريق' ? 'selected' : ''}>مضخة حريق</option>
                                    <option value="صمام حريق" ${checkData?.equipmentType === 'صمام حريق' ? 'selected' : ''}>صمام حريق</option>
                                    <option value="أخرى" ${checkData?.equipmentType === 'أخرى' ? 'selected' : ''}>أخرى</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الموقع *</label>
                                <input type="text" id="equipment-location" required class="form-input"
                                    value="${checkData?.location || ''}" placeholder="موقع المعدة">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ الحص *</label>
                                <input type="date" id="check-date" required class="form-input"
                                    value="${checkData?.checkDate ? new Date(checkData.checkDate).toISOString().slice(0, 10) : ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">المتش *</label>
                                <input type="text" id="inspector" required class="form-input"
                                    value="${checkData?.inspector || ''}" placeholder="اسم المفتش">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الحالة *</label>
                                <select id="check-status" required class="form-input">
                                    <option value="">اختر الحالة</option>
                                    <option value="صالح" ${checkData?.status === 'صالح' ? 'selected' : ''}>صالح</option>
                                    <option value="يحتاج إصلاح" ${checkData?.status === 'يحتاج إصلاح' ? 'selected' : ''}>يحتاج إصلاح</option>
                                    <option value="معطل" ${checkData?.status === 'معطل' ? 'selected' : ''}>معطل</option>
                                </select>
                            </div>
                            <div class="col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">ملاحظات</label>
                                <textarea id="check-notes" class="form-input" rows="3"
                                    placeholder="ملاحظات الفحص">${checkData?.notes || ''}</textarea>
                            </div>
                            ${qrCode ? `
                            <div class="col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-qrcode ml-2"></i>
                                    QR Code للجهاز
                                </label>
                                <div class="flex items-center gap-4 p-4 border rounded bg-gray-50">
                                    <div>
                                        <img src="${qrCode}" alt="QR Code" class="w-32 h-32 border border-gray-300 p-2 bg-white">
                                    </div>
                                    <div class="flex-1">
                                        <p class="text-sm text-gray-600 mb-2">
                                            يمكن طباعة هذا QR Code ووضعه على الجهاز للوصول السريع إلى معلومات الحص
                                        </p>
                                        <button type="button" id="print-qr-btn" class="btn-secondary">
                                            <i class="fas fa-print ml-2"></i>طباعة QR Code
                                        </button>
                                    </div>
                                </div>
                            </div>
                            ` : ''}
                        </div>
                        <div class="flex items-center justify-end gap-4 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>${isEdit ? 'حفظ التعديلات' : 'تسجيل الفحص'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        // Setup QR Code print button
        const printQrBtn = document.getElementById('print-qr-btn');
        if (printQrBtn && qrCode) {
            printQrBtn.addEventListener('click', () => {
                const printWindow = window.open('', '_blank');
                if (printWindow) {
                    printWindow.document.write(`
                        <!DOCTYPE html>
                        <html dir="rtl" lang="ar">
                        <head>
                            <meta charset="UTF-8">
                            <title>QR Code - ${checkData?.equipmentNumber || equipmentId}</title>
                            <style>
                                body { 
                                    font-family: Arial, sans-serif; 
                                    text-align: center; 
                                    padding: 40px; 
                                    direction: rtl;
                                }
                                img { max-width: 300px; margin: 20px; }
                                h2 { margin: 20px 0; }
                                p { margin: 10px 0; }
                            </style>
                        </head>
                        <body>
                            <h2>QR Code لجهاز الحريق</h2>
                            <p><strong>رقم الجهاز:</strong> ${checkData?.equipmentNumber || equipmentId}</p>
                            <p><strong>نوع الجهاز:</strong> ${checkData?.equipmentType || ''}</p>
                            <img src="${qrCode}" alt="QR Code">
                            <p>${qrCodeData}</p>
                            <script>window.onload = () => window.print();</script>
                        </body>
                        </html>
                    `);
                    printWindow.document.close();
                }
            });
        }

        const form = modal.querySelector('#fire-check-form');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = {
                id: isEdit ? checkData.id : equipmentId,
                equipmentNumber: document.getElementById('equipment-number').value.trim(),
                equipmentType: document.getElementById('equipment-type').value,
                location: document.getElementById('equipment-location').value.trim(),
                checkDate: new Date(document.getElementById('check-date').value).toISOString(),
                inspector: document.getElementById('inspector').value.trim(),
                status: document.getElementById('check-status').value,
                notes: document.getElementById('check-notes').value.trim(),
                qrCode: qrCode || checkData?.qrCode,
                qrCodeData: qrCodeData,
                createdAt: checkData?.createdAt || new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            Loading.show();
            try {
                if (isEdit) {
                    const index = AppState.appData.fireEquipment.findIndex(c => c.id === checkData.id);
                    if (index !== -1) AppState.appData.fireEquipment[index] = formData;
                } else {
                    AppState.appData.fireEquipment.push(formData);
                }
                // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
                // حظ تلقائي ي Google Sheets
                await GoogleIntegration.autoSave('FireEquipment', AppState.appData.fireEquipment);
                Loading.hide();
                Notification.success(`تم ${isEdit ? 'تحديث' : 'تسجيل'} الفحص بنجاح`);
                modal.remove();
                this.load();
            } catch (error) {
                Loading.hide();
                Notification.error('حدث خطأ: ' + error.message);
            }
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async viewCheck(id) {
        const check = AppState.appData.fireEquipment.find(c => c.id === id);
        if (!check) return;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل الفحص</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="text-sm font-semibold text-gray-600">رقم المعدة:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(check.equipmentNumber || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">نوع المعدة:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(check.equipmentType || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الموقع:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(check.location || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">تاريخ الحص:</label>
                                <p class="text-gray-800">${check.checkDate ? Utils.formatDate(check.checkDate) : '-'}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">المفتش:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(check.inspector || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الحالة:</label>
                                <span class="badge badge-${check.status === 'مكتمل' ? 'success' : check.status === 'بحاجة لإصلاح' ? 'warning' : 'info'}">
                                    ${check.status || '-'}
                                </span>
                            </div>
                            <div class="col-span-2">
                                <label class="text-sm font-semibold text-gray-600">ملاحظات:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(check.notes || '')}</p>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-primary" onclick="FireEquipment.showCheckForm(${JSON.stringify(check).replace(/"/g, '&quot;')}); this.closest('.modal-overlay').remove();">
                        <i class="fas fa-edit ml-2"></i>تعديل
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    }
};

// ===== Fire Equipment Module v2 (قاعدة بيانات معدات الحريق) =====
FireEquipment = {
    state: {
        currentTab: 'database', // 'database' أو 'inspections'
        filters: {
            search: '',
            type: 'all',
            status: 'all',
            location: 'all'
        }
    },

    assetTypes: [
        'طفاية حريق',
        'خرطوم حريق',
        'صندوق حريق',
        'جهاز إنذار',
        'نظام رش مائي',
        'مضخة حريق',
        'صمام حريق',
        'أخرى'
    ],

    statusOptions: [
        { value: 'صالح', label: 'صالح' },
        { value: 'يحتاج صيانة', label: 'يحتاج صيانة' },
        { value: 'خارج الخدمة', label: 'خارج الخدمة' }
    ],

    async load() {
        const section = document.getElementById('fire-equipment-section');
        if (!section) {
            Utils.safeError('قسم fire-equipment-section غير موجود!');
            return;
        }

        const migrated = this.ensureData();

        section.innerHTML = `
            <div class="section-header">
                <div class="flex items-center justify-between flex-wrap gap-3">
                    <div>
                        <h1 class="section-title">
                            <i class="fas fa-fire-extinguisher ml-3"></i>
                            سجل وفحص معدات الحريق
                        </h1>
                        <p class="section-subtitle">
                            إدارة قاعدة بيانات كاملة لكل معدات الإطفاء مع تتبع الفحوصات وQR Code لكل جهاز
                        </p>
                    </div>
                    <div class="flex items-center gap-2 flex-wrap">
                        <button id="add-fire-asset-btn" class="btn-secondary">
                            <i class="fas fa-plus ml-2"></i>
                            إضافة جهاز جديد
                        </button>
                        <button id="scan-qr-inspection-btn" class="btn-primary">
                            <i class="fas fa-qrcode ml-2"></i>
                            مسح QR Code للفحص الشهري
                        </button>
                    </div>
                </div>
            </div>
            <style>
                .fire-tabs-container {
                    margin-bottom: 1.5rem;
                }
                .fire-tabs-header {
                    display: flex;
                    gap: 0.5rem;
                    border-bottom: 2px solid #e5e7eb;
                    padding-bottom: 0;
                }
                .fire-tab-btn {
                    padding: 0.75rem 1.5rem;
                    background: none;
                    border: none;
                    border-bottom: 3px solid transparent;
                    color: #6b7280;
                    font-size: 0.9375rem;
                    font-weight: 500;
                    cursor: pointer;
                    transition: all 0.3s ease;
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    position: relative;
                    margin-bottom: -2px;
                }
                .fire-tab-btn:hover {
                    color: #3b82f6;
                    background-color: rgba(59, 130, 246, 0.05);
                }
                .fire-tab-btn.active {
                    color: #3b82f6;
                    border-bottom-color: #3b82f6;
                    font-weight: 600;
                }
                .fire-tab-btn i {
                    font-size: 14px;
                }
                .fire-tab-content {
                    display: none;
                }
                .fire-tab-content.active {
                    display: block;
                }
                @media (max-width: 768px) {
                    .fire-tabs-header {
                        flex-wrap: wrap;
                        gap: 0.25rem;
                    }
                    .fire-tab-btn {
                        padding: 0.625rem 1rem;
                        font-size: 0.875rem;
                    }
                }
            </style>
            <div class="fire-tabs-container mt-6">
                <div class="fire-tabs-header">
                    <button class="fire-tab-btn active" data-tab="database" onclick="FireEquipment.switchTab('database')">
                        <i class="fas fa-database ml-2"></i>
                        قاعدة بيانات معدات الحريق
                    </button>
                    <button class="fire-tab-btn" data-tab="register" onclick="FireEquipment.switchTab('register')">
                        <i class="fas fa-clipboard-list ml-2"></i>
                        سجل معدات الاطفاء والانذار
                    </button>
                    <button class="fire-tab-btn" data-tab="inspections" onclick="FireEquipment.switchTab('inspections')">
                        <i class="fas fa-clipboard-check ml-2"></i>
                        الفحوصات الشهرية
                    </button>
                </div>
            </div>
            <div id="fire-tab-content">
                ${await this.renderTabContent('database')}
            </div>
        `;

        this.setupEventListeners();

        if (migrated) {
            await this.persistAll();
        }
    },

    /**
     * التنقل بين التبويبات
     * @param {string} tabName - اسم التبويب ('database' أو 'register' أو 'inspections')
     */
    async switchTab(tabName) {
        this.state.currentTab = tabName;

        // تحديث أزرار التبويبات
        document.querySelectorAll('.fire-tab-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.tab === tabName) {
                btn.classList.add('active');
            }
        });

        // تحميل المحتوى المناسب
        const contentContainer = document.getElementById('fire-tab-content');
        if (!contentContainer) return;

        contentContainer.innerHTML = await this.renderTabContent(tabName);

        // تهيئة الأحداث والمحتوى بعد تحميل HTML
        setTimeout(async () => {
            this.setupTabEventListeners(tabName);
            
            // إذا كان التبويب هو قاعدة البيانات، قم بتحميل البيانات
            if (tabName === 'database') {
                this.renderAssets();
            } else if (tabName === 'register') {
                // تحديث جدول السجل
                const tableContainer = document.getElementById('fire-register-table');
                if (tableContainer) {
                    tableContainer.innerHTML = this.renderRegisterTable();
                    this.bindRegisterTableEvents(tableContainer);
                }
            } else if (tabName === 'inspections') {
                // تحديث إحصائيات الفحوصات الشهرية
                const inspections = this.getMonthlyInspections();
                const completedEl = document.getElementById('inspections-completed');
                const needsRepairEl = document.getElementById('inspections-needs-repair');
                const outOfServiceEl = document.getElementById('inspections-out-of-service');
                const totalEl = document.getElementById('inspections-total');
                
                if (completedEl) completedEl.textContent = inspections.completed;
                if (needsRepairEl) needsRepairEl.textContent = inspections.needsRepair;
                if (outOfServiceEl) outOfServiceEl.textContent = inspections.outOfService;
                if (totalEl) totalEl.textContent = inspections.total;
                
                // تحديث الجدول
                const tableContainer = document.getElementById('monthly-inspections-table');
                if (tableContainer) {
                    tableContainer.innerHTML = this.renderMonthlyInspectionsTable(inspections.list);
                }
            }
        }, 100);
    },

    /**
     * عرض محتوى التبويب
     * @param {string} tabName - اسم التبويب
     * @returns {string} HTML للمحتوى
     */
    async renderTabContent(tabName) {
        if (tabName === 'database') {
            return await this.renderDatabaseTab();
        } else if (tabName === 'register') {
            return await this.renderRegisterTab();
        } else if (tabName === 'inspections') {
            return await this.renderInspectionsTab();
        }
        return '';
    },

    /**
     * عرض تبويب قاعدة بيانات معدات الحريق
     */
    async renderDatabaseTab() {
        // إرجاع HTML أولاً
        return `
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div class="content-card">
                    <div class="text-center">
                        <p class="text-sm text-gray-500">إجمالي الأجهزة</p>
                        <p class="text-2xl font-bold" id="fire-summary-total">0</p>
                    </div>
                </div>
                <div class="content-card">
                    <div class="text-center">
                        <p class="text-sm text-gray-500">أجهزة فعّالة</p>
                        <p class="text-2xl font-bold text-green-600" id="fire-summary-active">0</p>
                    </div>
                </div>
                <div class="content-card">
                    <div class="text-center">
                        <p class="text-sm text-gray-500">بحاجة إلى متابعة</p>
                        <p class="text-2xl font-bold text-yellow-600" id="fire-summary-maintenance">0</p>
                    </div>
                </div>
            </div>
            <div class="content-card mt-6">
                <div class="card-header">
                    <h2 class="card-title"><i class="fas fa-filter ml-2"></i>تصفية السجل</h2>
                </div>
                <div class="card-body">
                    <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <label class="form-label">بحث</label>
                            <input type="text" id="fire-assets-search" class="form-input" placeholder="بحث برقم الجهاز، النوع، الموقع...">
                        </div>
                        <div>
                            <label class="form-label">النوع</label>
                            <select id="fire-assets-type" class="form-input">
                                <option value="all">جميع الأنواع</option>
                            </select>
                        </div>
                        <div>
                            <label class="form-label">الحالة</label>
                            <select id="fire-assets-status" class="form-input">
                                <option value="all">جميع الحالات</option>
                            </select>
                        </div>
                        <div>
                            <label class="form-label">الموقع</label>
                            <select id="fire-assets-location" class="form-input">
                                <option value="all">جميع المواقع</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>
            <div class="grid grid-cols-1 xl:grid-cols-3 gap-4 mt-6">
                <div class="content-card xl:col-span-2">
                    <div class="card-header">
                        <h2 class="card-title"><i class="fas fa-database ml-2"></i>قاعدة بيانات معدات الحريق</h2>
                    </div>
                    <div class="card-body" id="fire-assets-table"></div>
                </div>
                <div class="content-card">
                    <div class="card-header">
                        <h2 class="card-title"><i class="fas fa-history ml-2"></i>أحدث الفحوصات</h2>
                    </div>
                    <div class="card-body" id="fire-recent-inspections"></div>
                </div>
            </div>
        `;
    },

    /**
     * عرض تبويب سجل معدات الاطفاء والانذار
     */
    async renderRegisterTab() {
        return `
            <div class="content-card">
                <div class="card-header flex items-center justify-between flex-wrap gap-3">
                    <h2 class="card-title">
                        <i class="fas fa-clipboard-list ml-2"></i>
                        سجل معدات الاطفاء والانذار
                    </h2>
                    <div class="flex items-center gap-2 flex-wrap">
                        <button id="register-import-excel-btn" class="btn-secondary">
                            <i class="fas fa-file-import ml-2"></i>
                            استيراد من Excel
                        </button>
                        <button id="register-export-excel-btn" class="btn-secondary">
                            <i class="fas fa-file-excel ml-2"></i>
                            تصدير إلى Excel
                        </button>
                        <button id="register-export-pdf-btn" class="btn-secondary">
                            <i class="fas fa-file-pdf ml-2"></i>
                            تصدير إلى PDF
                        </button>
                        <button id="register-add-device-btn" class="btn-primary">
                            <i class="fas fa-plus ml-2"></i>
                            إضافة جهاز جديد
                        </button>
                    </div>
                </div>
                <div class="card-body" id="fire-register-table">
                    ${this.renderRegisterTable()}
                </div>
            </div>
        `;
    },

    /**
     * عرض جدول سجل معدات الاطفاء والانذار
     */
    renderRegisterTable() {
        const assets = this.getAssets();
        
        if (!assets || assets.length === 0) {
            return '<div class="empty-state"><p class="text-gray-500">لا توجد معدات مسجلة بعد، قم بإضافة جهاز جديد لبدء المتابعة.</p></div>';
        }

        const rows = assets.map(asset => {
            const statusBadge = this.getStatusBadge(asset.status);
            const manufacturingYear = asset.manufacturingYear || '-';
            
            return `
                <tr>
                    <td>${Utils.escapeHTML(asset.factory || '-')}</td>
                    <td>${Utils.escapeHTML(asset.subLocation || '-')}</td>
                    <td>${Utils.escapeHTML(asset.location || '-')}</td>
                    <td>${Utils.escapeHTML(asset.type || '-')}</td>
                    <td>${Utils.escapeHTML(asset.capacity || asset.capacityKg || '-')}</td>
                    <td>${Utils.escapeHTML(asset.siteNumber || asset.number || '-')}</td>
                    <td>${Utils.escapeHTML(asset.manufacturer || '-')}</td>
                    <td>${Utils.escapeHTML(manufacturingYear)}</td>
                    <td>${Utils.escapeHTML(asset.serialNumber || '-')}</td>
                    <td>${statusBadge}</td>
                    <td>${Utils.escapeHTML(asset.installationMethod || '-')}</td>
                    <td>
                        <div class="flex flex-wrap gap-2">
                            <button class="btn-icon btn-icon-primary" data-action="view-details" data-id="${asset.id}" title="عرض التفاصيل">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button class="btn-icon btn-icon-secondary" data-action="print-qr" data-id="${asset.id}" title="طباعة QR">
                                <i class="fas fa-qrcode"></i>
                            </button>
                            <button class="btn-icon btn-icon-warning" data-action="edit-device" data-id="${asset.id}" title="تعديل">
                                <i class="fas fa-edit"></i>
                            </button>
                        </div>
                    </td>
                    <td>${Utils.escapeHTML(asset.notes || '-')}</td>
                </tr>
            `;
        }).join('');

        return `
            <div class="table-responsive">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>المصنع</th>
                            <th>الموقع الفرعي</th>
                            <th>مكان / موقع الجهاز</th>
                            <th>نوع الجهاز</th>
                            <th>السعة / كجم</th>
                            <th>رقم الجهاز بالموقع</th>
                            <th>الشركة المصنعة</th>
                            <th>سنة الصنع</th>
                            <th>رقم مسلسل الجهاز</th>
                            <th>حالة الجهاز</th>
                            <th>طريقة تثبيت</th>
                            <th>الإجراء</th>
                            <th>ملاحظات</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        `;
    },

    /**
     * عرض تبويب الفحوصات الشهرية
     */
    async renderInspectionsTab() {
        const inspections = this.getMonthlyInspections();
        return `
            <div class="flex items-center justify-between mb-6">
                <div class="grid grid-cols-1 md:grid-cols-4 gap-4 flex-1">
                    <div class="content-card">
                        <div class="text-center">
                            <i class="fas fa-check-circle text-4xl text-green-600 mb-2"></i>
                            <p class="text-sm text-gray-600">فحوصات مكتملة</p>
                            <p class="text-2xl font-bold" id="inspections-completed">${inspections.completed}</p>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="text-center">
                            <i class="fas fa-exclamation-triangle text-4xl text-yellow-600 mb-2"></i>
                            <p class="text-sm text-gray-600">بحاجة لإصلاح</p>
                            <p class="text-2xl font-bold" id="inspections-needs-repair">${inspections.needsRepair}</p>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="text-center">
                            <i class="fas fa-ban text-4xl text-red-600 mb-2"></i>
                            <p class="text-sm text-gray-600">خارج الخدمة</p>
                            <p class="text-2xl font-bold" id="inspections-out-of-service">${inspections.outOfService}</p>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="text-center">
                            <i class="fas fa-calendar-alt text-4xl text-blue-600 mb-2"></i>
                            <p class="text-sm text-gray-600">إجمالي الفحوصات</p>
                            <p class="text-2xl font-bold" id="inspections-total">${inspections.total}</p>
                        </div>
                    </div>
                </div>
            </div>
            <div class="content-card">
                <div class="card-header flex items-center justify-between flex-wrap gap-3">
                    <h2 class="card-title">
                        <i class="fas fa-clipboard-list ml-2"></i>
                        سجل الفحوصات الشهرية - ${new Date().toLocaleDateString('ar-SA', { year: 'numeric', month: 'long' })}
                    </h2>
                    <button id="new-inspection-btn" class="btn-primary">
                        <i class="fas fa-qrcode ml-2"></i>
                        فحص جهاز جديد
                    </button>
                </div>
                <div class="card-body" id="monthly-inspections-table">
                    ${this.renderMonthlyInspectionsTable(inspections.list)}
                </div>
            </div>
        `;
    },

    /**
     * تحديث التبويب الحالي
     */
    async refreshCurrentTab() {
        if (this.state.currentTab === 'database') {
            this.renderAssets();
        } else if (this.state.currentTab === 'register') {
            const tableContainer = document.getElementById('fire-register-table');
            if (tableContainer) {
                tableContainer.innerHTML = this.renderRegisterTable();
                this.bindRegisterTableEvents(tableContainer);
            }
        } else if (this.state.currentTab === 'inspections') {
            // تحديث تبويب الفحوصات الشهرية
            const inspections = this.getMonthlyInspections();
            
            // تحديث الإحصائيات
            const completedEl = document.getElementById('inspections-completed');
            const needsRepairEl = document.getElementById('inspections-needs-repair');
            const outOfServiceEl = document.getElementById('inspections-out-of-service');
            const totalEl = document.getElementById('inspections-total');
            
            if (completedEl) completedEl.textContent = inspections.completed;
            if (needsRepairEl) needsRepairEl.textContent = inspections.needsRepair;
            if (outOfServiceEl) outOfServiceEl.textContent = inspections.outOfService;
            if (totalEl) totalEl.textContent = inspections.total;
            
            // تحديث الجدول
            const tableContainer = document.getElementById('monthly-inspections-table');
            if (tableContainer) {
                tableContainer.innerHTML = this.renderMonthlyInspectionsTable(inspections.list);
            }
        } else {
            // تحديث كلا التبويبين
            this.renderAssets();
        }
    },

    /**
     * الحصول على الفحوصات الشهرية
     */
    getMonthlyInspections() {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

        const monthlyInspections = this.getInspections().filter(inspection => {
            const inspectionDate = new Date(inspection.checkDate || inspection.createdAt);
            return inspectionDate >= startOfMonth && inspectionDate <= endOfMonth;
        }).sort((a, b) => {
            const dateA = new Date(a.checkDate || a.createdAt);
            const dateB = new Date(b.checkDate || b.createdAt);
            return dateB - dateA;
        });

        return {
            list: monthlyInspections,
            total: monthlyInspections.length,
            completed: monthlyInspections.filter(i => i.status === 'صالح').length,
            needsRepair: monthlyInspections.filter(i => i.status === 'يحتاج صيانة').length,
            outOfService: monthlyInspections.filter(i => i.status === 'خارج الخدمة').length
        };
    },

    /**
     * عرض جدول الفحوصات الشهرية
     */
    renderMonthlyInspectionsTable(inspections) {
        if (!inspections || inspections.length === 0) {
            return '<div class="empty-state"><p class="text-gray-500">لا توجد فحوصات مسجلة هذا الشهر</p></div>';
        }

        const rows = inspections.map(inspection => {
            const asset = this.getAssets().find(a => a.id === inspection.assetId);
            const assetLabel = asset ? `${asset.number || asset.id} - ${asset.location || ''}` : inspection.assetId;
            const statusBadge = this.getStatusBadge(inspection.status);
            const checkDate = inspection.checkDate ? Utils.formatDate(inspection.checkDate) : '-';

            return `
                <tr>
                    <td>
                        <div class="font-semibold text-gray-800">${Utils.escapeHTML(assetLabel)}</div>
                        <div class="text-xs text-gray-400">DeviceID: ${Utils.escapeHTML(inspection.assetId || '-')}</div>
                    </td>
                    <td>${checkDate}</td>
                    <td>${Utils.escapeHTML(inspection.inspector || '-')}</td>
                    <td>${statusBadge}</td>
                    <td>${Utils.escapeHTML(inspection.remarks || '-')}</td>
                    <td>
                        <button class="btn-icon btn-icon-primary" onclick="FireEquipment.viewInspection('${inspection.id}')" title="عرض التفاصيل">
                            <i class="fas fa-eye"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

        return `
            <div class="table-responsive">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>الجهاز</th>
                            <th>تاريخ الفحص</th>
                            <th>المفتش</th>
                            <th>الحالة</th>
                            <th>ملاحظات</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        `;
    },

    /**
     * عرض تفاصيل فحص
     */
    viewInspection(inspectionId) {
        const inspection = this.getInspections().find(i => i.id === inspectionId);
        if (!inspection) {
            Notification.error('لم يتم العثور على بيانات الفحص');
            return;
        }

        const asset = this.getAssets().find(a => a.id === inspection.assetId);
        const assetLabel = asset ? `${asset.number || asset.id} - ${asset.location || ''}` : inspection.assetId;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-clipboard-check ml-2"></i>
                        تفاصيل الفحص الشهري
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الجهاز:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(assetLabel)}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">DeviceID:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(inspection.assetId || '-')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">تاريخ الفحص:</label>
                                <p class="text-gray-800">${inspection.checkDate ? Utils.formatDate(inspection.checkDate) : '-'}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">المفتش:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(inspection.inspector || '-')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الحالة:</label>
                                <p class="text-gray-800">${this.getStatusBadge(inspection.status)}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">قراءة العداد / الضغط:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(inspection.gaugeReading || '-')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">ختم الأمان:</label>
                                <p class="text-gray-800">${
                                    inspection.sealIntact === true ? 'سليم' : 
                                    inspection.sealIntact === false ? 'مكسور' : 
                                    'غير محدد'
                                }</p>
                            </div>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">الملاحظات:</label>
                            <p class="text-gray-800">${Utils.escapeHTML(inspection.remarks || '-')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">الإجراءات المتخذة:</label>
                            <p class="text-gray-800">${Utils.escapeHTML(inspection.actions || '-')}</p>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    ensureData() {
        const data = AppState.appData;
        let migrated = false;

        if (!Array.isArray(data.fireEquipmentAssets)) {
            data.fireEquipmentAssets = [];
        }
        if (!Array.isArray(data.fireEquipmentInspections)) {
            data.fireEquipmentInspections = [];
        }

        if (
            Array.isArray(data.fireEquipment) &&
            data.fireEquipment.length > 0 &&
            data.fireEquipmentAssets.length === 0 &&
            data.fireEquipmentInspections.length === 0
        ) {
            const numberMap = new Map();
            const idMap = new Map();
            const statusMap = {
                'صالح': 'صالح',
                'يحتاج إصلاح': 'يحتاج صيانة',
                'معطل': 'خارج الخدمة'
            };

            data.fireEquipment.forEach(entry => {
                const rawNumber = String(entry.equipmentNumber || entry.number || '').trim();
                const key = rawNumber.toLowerCase();
                let asset = key ? numberMap.get(key) : null;

                if (!asset) {
                    const assetId = entry.assetId && String(entry.assetId).startsWith('FEA')
                        ? String(entry.assetId)
                        : Utils.generateId('FEA');
                    const qrData = this.generateQrData(assetId);
                    const status = statusMap[entry.status] || entry.status || 'صالح';

                    asset = {
                        id: assetId,
                        number: rawNumber || assetId,
                        type: entry.equipmentType || '',
                        location: entry.location || '',
                        manufacturer: entry.manufacturer || '',
                        model: entry.model || '',
                        capacity: entry.capacity || '',
                        installationDate: entry.installationDate || '',
                        lastServiceDate: entry.checkDate || entry.lastServiceDate || '',
                        status,
                        responsible: entry.inspector || '',
                        notes: entry.notes || '',
                        qrCodeData: qrData,
                        createdAt: entry.createdAt || new Date().toISOString(),
                        updatedAt: entry.updatedAt || new Date().toISOString()
                    };

                    if (key) {
                        numberMap.set(key, asset);
                    }
                    idMap.set(assetId, asset);
                }

                const baseId = entry.id ? String(entry.id) : Utils.generateId('FEI');
                const inspectionId = baseId.startsWith('FEI') ? baseId : baseId.replace(/^FIRE_EQUIP/, 'FEI');
                const inspectionDate = entry.checkDate || entry.createdAt || new Date().toISOString();
                const inspectionStatus = statusMap[entry.status] || entry.status || 'صالح';

                data.fireEquipmentInspections.push({
                    id: inspectionId,
                    assetId: asset.id,
                    checkDate: inspectionDate,
                    inspector: entry.inspector || asset.responsible || '',
                    status: inspectionStatus,
                    gaugeReading: entry.gaugeReading || '',
                    sealIntact: typeof entry.sealIntact === 'boolean' ? entry.sealIntact : null,
                    remarks: entry.notes || '',
                    actions: entry.actions || '',
                    createdAt: entry.createdAt || inspectionDate,
                    updatedAt: entry.updatedAt || inspectionDate
                });
            });

            data.fireEquipmentAssets = Array.from(idMap.values());
            data.fireEquipment = [];
            migrated = true;
        }

        return migrated;
    },

    getAssets() {
        return Array.isArray(AppState.appData.fireEquipmentAssets)
            ? AppState.appData.fireEquipmentAssets
            : [];
    },

    getInspections() {
        return Array.isArray(AppState.appData.fireEquipmentInspections)
            ? AppState.appData.fireEquipmentInspections
            : [];
    },

    async renderAssets() {
        this.refreshFilterOptions();
        this.renderSummary();

        const assets = this.getFilteredAssets();
        const tableContainer = document.getElementById('fire-assets-table');
        if (tableContainer) {
            tableContainer.innerHTML = this.renderAssetsTable(assets);
            this.bindTableEvents(tableContainer);
        }

        const recentContainer = document.getElementById('fire-recent-inspections');
        if (recentContainer) {
            recentContainer.innerHTML = this.renderRecentInspections();
        }
    },

    refreshFilterOptions() {
        const assets = this.getAssets();
        const typeSelect = document.getElementById('fire-assets-type');
        const statusSelect = document.getElementById('fire-assets-status');
        const locationSelect = document.getElementById('fire-assets-location');

        if (typeSelect) {
            const current = this.state.filters.type;
            const types = Array.from(new Set(assets.map(asset => asset.type).filter(Boolean)));
            typeSelect.innerHTML = [
                '<option value="all">جميع الأنواع</option>',
                ...types.map(type => `<option value="${Utils.escapeHTML(type)}">${Utils.escapeHTML(type)}</option>`)
            ].join('');
            typeSelect.value = types.includes(current) ? current : 'all';
            this.state.filters.type = typeSelect.value;
        }

        if (statusSelect) {
            const current = this.state.filters.status;
            statusSelect.innerHTML = [
                '<option value="all">جميع الحالات</option>',
                ...this.statusOptions.map(option => `<option value="${option.value}">${option.label}</option>`)
            ].join('');
            statusSelect.value = this.statusOptions.some(option => option.value === current) ? current : 'all';
            this.state.filters.status = statusSelect.value;
        }

        if (locationSelect) {
            const current = this.state.filters.location;
            const locations = Array.from(new Set(assets.map(asset => asset.location).filter(Boolean)));
            locationSelect.innerHTML = [
                '<option value="all">جميع المواقع</option>',
                ...locations.map(location => `<option value="${Utils.escapeHTML(location)}">${Utils.escapeHTML(location)}</option>`)
            ].join('');
            locationSelect.value = locations.includes(current) ? current : 'all';
            this.state.filters.location = locationSelect.value;
        }
    },

    renderSummary() {
        const stats = this.getAssetStats();
        const totalEl = document.getElementById('fire-summary-total');
        const activeEl = document.getElementById('fire-summary-active');
        const maintenanceEl = document.getElementById('fire-summary-maintenance');

        if (totalEl) totalEl.textContent = stats.total;
        if (activeEl) activeEl.textContent = stats.active;
        if (maintenanceEl) maintenanceEl.textContent = stats.needsMaintenance;
    },

    renderAssetsTable(assets) {
        if (!assets.length) {
            return '<div class="empty-state"><p class="text-gray-500">لا توجد معدات مسجلة بعد، قم بإضافة جهاز جديد لبدء المتابعة.</p></div>';
        }

        const rows = assets.map(asset => {
            const latest = this.getLatestInspection(asset.id);
            const lastCheck = latest ? Utils.formatDate(latest.checkDate) : '-';
            const statusBadge = this.getStatusBadge(asset.status);

            return `
                <tr>
                    <td>
                        <div class="font-semibold text-gray-800">${Utils.escapeHTML(asset.number || '-')}</div>
                        <div class="text-xs text-gray-400">${Utils.escapeHTML(asset.model || '')}</div>
                    </td>
                    <td>${Utils.escapeHTML(asset.type || '')}</td>
                    <td>${Utils.escapeHTML(asset.location || '')}</td>
                    <td>${statusBadge}</td>
                    <td>${lastCheck}</td>
                    <td>
                        <div class="flex flex-wrap gap-2">
                            <button class="btn-icon btn-icon-primary" data-action="view" data-id="${asset.id}" title="عرض التفاصيل">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button class="btn-icon btn-icon-secondary" data-action="qr" data-id="${asset.id}" title="طباعة QR Code">
                                <i class="fas fa-qrcode"></i>
                            </button>
                            <button class="btn-icon btn-icon-warning" data-action="edit" data-id="${asset.id}" title="تعديل الجهاز">
                                <i class="fas fa-edit"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        return `
            <div class="table-responsive">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>رقم الجهاز</th>
                            <th>النوع</th>
                            <th>الموقع</th>
                            <th>الحالة</th>
                            <th>آخر فحص</th>
                            <th>إجراءات</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        `;
    },

    renderRecentInspections() {
        const inspections = this.getInspections()
            .slice()
            .sort((a, b) => new Date(b.checkDate || b.createdAt || 0) - new Date(a.checkDate || a.createdAt || 0))
            .slice(0, 6);

        if (!inspections.length) {
            return '<div class="empty-state"><p class="text-gray-500">لا توجد فحوصات مسجلة مؤخراً.</p></div>';
        }

        const items = inspections.map(inspection => {
            const asset = this.getAssets().find(item => item.id === inspection.assetId);
            const assetLabel = asset ? asset.number : inspection.assetId;
            return `
                <div class="border-b border-gray-100 py-3 last:border-b-0">
                    <div class="flex items-center justify-between gap-3">
                        <div>
                            <p class="font-semibold text-gray-800">${Utils.escapeHTML(assetLabel || '-')}</p>
                            <p class="text-xs text-gray-500">${Utils.formatDate(inspection.checkDate)}</p>
                        </div>
                        <div>${this.getStatusBadge(inspection.status)}</div>
                    </div>
                    <p class="text-xs text-gray-500 mt-2">المفتش: ${Utils.escapeHTML(inspection.inspector || '-')}</p>
                </div>
            `;
        }).join('');

        return `<div class="divide-y divide-gray-100">${items}</div>`;
    },

    getStatusBadge(status) {
        const normalized = status || '';
        let badgeClass = 'badge-info';
        if (normalized === 'صالح') badgeClass = 'badge-success';
        else if (normalized === 'يحتاج صيانة') badgeClass = 'badge-warning';
        else if (normalized === 'خارج الخدمة') badgeClass = 'badge-danger';
        return `<span class="badge ${badgeClass}">${Utils.escapeHTML(normalized || '-')}</span>`;
    },

    bindTableEvents(container) {
        if (!container || container.dataset.eventsBound === 'true') {
            return;
        }

        container.addEventListener('click', event => {
            const target = event.target.closest('[data-action]');
            if (!target) return;

            event.preventDefault();
            const action = target.dataset.action;
            const id = target.dataset.id;

            switch (action) {
                case 'view':
                    this.viewAsset(id);
                    break;
                case 'qr':
                    this.printQr(id);
                    break;
                case 'edit':
                    this.showAssetForm(this.getAssets().find(asset => asset.id === id) || null);
                    break;
                default:
                    break;
            }
        });

        container.dataset.eventsBound = 'true';
    },

    setupEventListeners() {
        // الأزرار العامة (موجودة في جميع التبويبات)
        const addAssetBtn = document.getElementById('add-fire-asset-btn');
        if (addAssetBtn) {
            addAssetBtn.addEventListener('click', () => this.showAssetForm());
        }

        const scanQrBtn = document.getElementById('scan-qr-inspection-btn');
        if (scanQrBtn) {
            scanQrBtn.addEventListener('click', () => this.startQRScan());
        }

        // تهيئة أحداث التبويب الحالي
        this.setupTabEventListeners(this.state.currentTab);
    },

    /**
     * ربط أحداث جدول السجل
     */
    bindRegisterTableEvents(container) {
        if (!container || container.dataset.eventsBound === 'true') {
            return;
        }

        container.addEventListener('click', event => {
            const target = event.target.closest('[data-action]');
            if (!target) return;

            event.preventDefault();
            const action = target.dataset.action;
            const id = target.dataset.id;

            switch (action) {
                case 'view-details':
                    this.viewAsset(id);
                    break;
                case 'print-qr':
                    this.printQr(id);
                    break;
                case 'edit-device':
                    this.showAssetForm(this.getAssets().find(asset => asset.id === id) || null);
                    break;
                default:
                    break;
            }
        });

        container.dataset.eventsBound = 'true';
    },

    /**
     * تهيئة أحداث التبويب المحدد
     * @param {string} tabName - اسم التبويب
     */
    setupTabEventListeners(tabName) {
        if (tabName === 'database') {
            // أحداث تبويب قاعدة البيانات
            const searchInput = document.getElementById('fire-assets-search');
            if (searchInput) {
                // إزالة المستمعين السابقين
                const newSearchInput = searchInput.cloneNode(true);
                searchInput.parentNode.replaceChild(newSearchInput, searchInput);
                newSearchInput.addEventListener('input', () => this.applyFilters());
            }

            const typeSelect = document.getElementById('fire-assets-type');
            if (typeSelect) {
                const newTypeSelect = typeSelect.cloneNode(true);
                typeSelect.parentNode.replaceChild(newTypeSelect, typeSelect);
                newTypeSelect.addEventListener('change', () => this.applyFilters());
            }

            const statusSelect = document.getElementById('fire-assets-status');
            if (statusSelect) {
                const newStatusSelect = statusSelect.cloneNode(true);
                statusSelect.parentNode.replaceChild(newStatusSelect, statusSelect);
                newStatusSelect.addEventListener('change', () => this.applyFilters());
            }

            const locationSelect = document.getElementById('fire-assets-location');
            if (locationSelect) {
                const newLocationSelect = locationSelect.cloneNode(true);
                locationSelect.parentNode.replaceChild(newLocationSelect, locationSelect);
                newLocationSelect.addEventListener('change', () => this.applyFilters());
            }
        } else if (tabName === 'inspections') {
            // أحداث تبويب الفحوصات الشهرية
            const newInspectionBtn = document.getElementById('new-inspection-btn');
            if (newInspectionBtn) {
                // إزالة المستمعين السابقين
                const newBtn = newInspectionBtn.cloneNode(true);
                newInspectionBtn.parentNode.replaceChild(newBtn, newInspectionBtn);
                newBtn.addEventListener('click', () => {
                    this.startQRScan();
                });
            }
        } else if (tabName === 'register') {
            // أحداث تبويب السجل
            const registerTable = document.getElementById('fire-register-table');
            if (registerTable) {
                this.bindRegisterTableEvents(registerTable);
            }

            const addDeviceBtn = document.getElementById('register-add-device-btn');
            if (addDeviceBtn) {
                const newAddBtn = addDeviceBtn.cloneNode(true);
                addDeviceBtn.parentNode.replaceChild(newAddBtn, addDeviceBtn);
                newAddBtn.addEventListener('click', () => {
                    this.showAssetForm();
                });
            }

            const importExcelBtn = document.getElementById('register-import-excel-btn');
            if (importExcelBtn) {
                const newImportBtn = importExcelBtn.cloneNode(true);
                importExcelBtn.parentNode.replaceChild(newImportBtn, importExcelBtn);
                newImportBtn.addEventListener('click', () => {
                    this.showImportExcelModal();
                });
            }

            const exportExcelBtn = document.getElementById('register-export-excel-btn');
            if (exportExcelBtn) {
                const newExportBtn = exportExcelBtn.cloneNode(true);
                exportExcelBtn.parentNode.replaceChild(newExportBtn, exportExcelBtn);
                newExportBtn.addEventListener('click', () => {
                    this.exportToExcel();
                });
            }

            const exportPdfBtn = document.getElementById('register-export-pdf-btn');
            if (exportPdfBtn) {
                const newPdfBtn = exportPdfBtn.cloneNode(true);
                exportPdfBtn.parentNode.replaceChild(newPdfBtn, exportPdfBtn);
                newPdfBtn.addEventListener('click', () => {
                    this.exportRegisterToPDF();
                });
            }
        }
    },

    applyFilters() {
        const searchInput = document.getElementById('fire-assets-search');
        const typeSelect = document.getElementById('fire-assets-type');
        const statusSelect = document.getElementById('fire-assets-status');
        const locationSelect = document.getElementById('fire-assets-location');

        this.state.filters.search = (searchInput?.value || '').trim().toLowerCase();
        this.state.filters.type = typeSelect ? typeSelect.value : 'all';
        this.state.filters.status = statusSelect ? statusSelect.value : 'all';
        this.state.filters.location = locationSelect ? locationSelect.value : 'all';

        this.renderAssets();
    },

    getFilteredAssets() {
        const filters = this.state.filters;
        return this.getAssets().filter(asset => {
            const searchValue = filters.search;
            const matchesSearch =
                !searchValue ||
                [
                    asset.number,
                    asset.type,
                    asset.location,
                    asset.manufacturer,
                    asset.responsible
                ].some(value => String(value || '').toLowerCase().includes(searchValue));

            const matchesType = filters.type === 'all' || asset.type === filters.type;
            const matchesStatus = filters.status === 'all' || asset.status === filters.status;
            const matchesLocation = filters.location === 'all' || asset.location === filters.location;

            return matchesSearch && matchesType && matchesStatus && matchesLocation;
        });
    },

    showAssetForm(asset = null) {
        const isEdit = !!asset;
        const assetId = asset?.id || Utils.generateId('FEA');

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 760px;">
                <div class="modal-header">
                    <h2 class="modal-title">${isEdit ? 'تعديل جهاز' : 'إضافة جهاز إطفاء جديد'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="fire-asset-form" class="space-y-4">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="form-label">المصنع</label>
                                <input type="text" id="asset-factory" class="form-input" value="${Utils.escapeHTML(asset?.factory || '')}" placeholder="اسم المصنع">
                            </div>
                            <div>
                                <label class="form-label">الموقع الفرعي</label>
                                <input type="text" id="asset-sub-location" class="form-input" value="${Utils.escapeHTML(asset?.subLocation || '')}" placeholder="الموقع الفرعي أو التفاصيل الإضافية">
                            </div>
                            <div>
                                <label class="form-label">مكان / موقع الجهاز *</label>
                                <input type="text" id="asset-location" required class="form-input" value="${Utils.escapeHTML(asset?.location || '')}" placeholder="المبنى / الدور / المنطقة">
                            </div>
                            <div>
                                <label class="form-label">نوع الجهاز *</label>
                                <div class="flex gap-2">
                                    <input type="text" id="asset-type" list="fire-asset-types" required class="form-input flex-1" value="${Utils.escapeHTML(asset?.type || '')}" placeholder="اختر أو أضف نوع جديد">
                                    <button type="button" id="manage-types-btn" class="btn-secondary" title="إدارة أنواع الأجهزة">
                                        <i class="fas fa-cog"></i>
                                    </button>
                                </div>
                                <datalist id="fire-asset-types">
                                    ${this.assetTypes.map(type => `<option value="${Utils.escapeHTML(type)}"></option>`).join('')}
                                </datalist>
                            </div>
                            <div>
                                <label class="form-label">السعة / كجم *</label>
                                <input type="text" id="asset-capacity" required class="form-input" value="${Utils.escapeHTML(asset?.capacity || asset?.capacityKg || '')}" placeholder="مثال: 6 كجم">
                            </div>
                            <div>
                                <label class="form-label">رقم الجهاز بالموقع *</label>
                                <input type="text" id="asset-site-number" required class="form-input" value="${Utils.escapeHTML(asset?.siteNumber || asset?.number || '')}" placeholder="رقم الجهاز في الموقع">
                            </div>
                            <div>
                                <label class="form-label">الشركة المصنعة</label>
                                <input type="text" id="asset-manufacturer" class="form-input" value="${Utils.escapeHTML(asset?.manufacturer || '')}" placeholder="الشركة المصنعة">
                            </div>
                            <div>
                                <label class="form-label">سنة الصنع</label>
                                <input type="number" id="asset-manufacturing-year" class="form-input" value="${asset?.manufacturingYear || ''}" placeholder="مثال: 2023" min="1900" max="2100">
                            </div>
                            <div>
                                <label class="form-label">رقم مسلسل الجهاز</label>
                                <input type="text" id="asset-serial-number" class="form-input" value="${Utils.escapeHTML(asset?.serialNumber || '')}" placeholder="الرقم المسلسل">
                            </div>
                            <div>
                                <label class="form-label">حالة الجهاز *</label>
                                <select id="asset-status" class="form-input" required>
                                    ${this.statusOptions.map(option => `<option value="${option.value}" ${asset?.status === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label class="form-label">طريقة تثبيت</label>
                                <input type="text" id="asset-installation-method" class="form-input" value="${Utils.escapeHTML(asset?.installationMethod || '')}" placeholder="مثال: مثبت على الحائط، متحرك">
                            </div>
                            <div>
                                <label class="form-label">الموديل / المواصفات</label>
                                <input type="text" id="asset-model" class="form-input" value="${Utils.escapeHTML(asset?.model || '')}" placeholder="الموديل أو المواصفات">
                            </div>
                            <div>
                                <label class="form-label">تاريخ التركيب</label>
                                <input type="date" id="asset-installation" class="form-input" value="${asset?.installationDate ? new Date(asset.installationDate).toISOString().slice(0, 10) : ''}">
                            </div>
                            <div>
                                <label class="form-label">آخر صيانة</label>
                                <input type="date" id="asset-last-service" class="form-input" value="${asset?.lastServiceDate ? new Date(asset.lastServiceDate).toISOString().slice(0, 10) : ''}">
                            </div>
                            <div>
                                <label class="form-label">المسؤول عن الجهاز</label>
                                <input type="text" id="asset-responsible" class="form-input" value="${Utils.escapeHTML(asset?.responsible || '')}" placeholder="اسم المسؤول أو القسم">
                            </div>
                            <div class="md:col-span-2">
                                <label class="form-label">ملاحظات</label>
                                <textarea id="asset-notes" class="form-input" rows="3" placeholder="أي معلومات إضافية">${Utils.escapeHTML(asset?.notes || '')}</textarea>
                            </div>
                        </div>
                        <div class="flex items-center justify-end gap-3 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>${isEdit ? 'حفظ التغييرات' : 'إضافة الجهاز'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const form = modal.querySelector('#fire-asset-form');
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const now = new Date().toISOString();

            const assets = this.getAssets();
            const index = assets.findIndex(item => item.id === assetId);

            // إضافة نوع جديد إذا لم يكن موجوداً
            const typeValue = document.getElementById('asset-type').value.trim();
            if (typeValue && !this.assetTypes.includes(typeValue)) {
                this.assetTypes.push(typeValue);
            }

            const updatedAsset = {
                id: assetId,
                number: document.getElementById('asset-site-number').value.trim() || assetId,
                siteNumber: document.getElementById('asset-site-number').value.trim() || assetId,
                type: typeValue,
                location: document.getElementById('asset-location').value.trim(),
                subLocation: document.getElementById('asset-sub-location').value.trim(),
                manufacturer: document.getElementById('asset-manufacturer').value.trim(),
                factory: document.getElementById('asset-factory').value.trim(),
                model: document.getElementById('asset-model').value.trim(),
                capacity: document.getElementById('asset-capacity').value.trim(),
                capacityKg: document.getElementById('asset-capacity').value.trim(),
                manufacturingYear: document.getElementById('asset-manufacturing-year').value ? parseInt(document.getElementById('asset-manufacturing-year').value) : null,
                productionDate: this.toISODate(document.getElementById('asset-production-date').value),
                serialNumber: document.getElementById('asset-serial-number').value.trim(),
                installationMethod: document.getElementById('asset-installation-method').value.trim(),
                installationDate: this.toISODate(document.getElementById('asset-installation').value),
                lastServiceDate: this.toISODate(document.getElementById('asset-last-service').value),
                status: document.getElementById('asset-status').value,
                responsible: document.getElementById('asset-responsible').value.trim(),
                notes: document.getElementById('asset-notes').value.trim(),
                qrCodeData: asset?.qrCodeData || this.generateQrData(assetId),
                createdAt: asset?.createdAt || now,
                updatedAt: now
            };

            if (index > -1) {
                assets[index] = { ...assets[index], ...updatedAsset };
            } else {
                assets.push(updatedAsset);
            }

            await this.persistAll();
            Notification.success(isEdit ? 'تم تحديث بيانات الجهاز' : 'تم إضافة الجهاز بنجاح');
            modal.remove();
            
            // تحديث التبويب الحالي
            if (this.state.currentTab === 'database') {
                this.renderAssets();
            } else if (this.state.currentTab === 'register') {
                const tableContainer = document.getElementById('fire-register-table');
                if (tableContainer) {
                    tableContainer.innerHTML = this.renderRegisterTable();
                    this.bindRegisterTableEvents(tableContainer);
                }
            }
        });

        // زر إدارة أنواع الأجهزة
        const manageTypesBtn = modal.querySelector('#manage-types-btn');
        if (manageTypesBtn) {
            manageTypesBtn.addEventListener('click', () => {
                this.showManageTypesModal();
            });
        }

        modal.addEventListener('click', event => {
            if (event.target === modal) {
                modal.remove();
            }
        });
    },

    /**
     * بدء مسح QR Code للفحص الشهري
     */
    async startQRScan() {
        // التحقق من دعم الكاميرا
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            Notification.error('المتصفح لا يدعم الوصول إلى الكاميرا. يرجى استخدام متصفح حديث.');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-qrcode ml-2"></i>
                        مسح QR Code للفحص الشهري
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove(); FireEquipment.stopQRScan();">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div id="qr-scanner-container" style="position: relative; width: 100%; max-width: 500px; margin: 0 auto;">
                        <video id="qr-video" autoplay playsinline style="width: 100%; border-radius: 8px; background: #000;"></video>
                        <canvas id="qr-canvas" style="display: none;"></canvas>
                        <div id="qr-scan-overlay" style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 250px; height: 250px; border: 3px solid #3B82F6; border-radius: 8px; pointer-events: none;"></div>
                    </div>
                    <div class="text-center mt-4">
                        <p class="text-sm text-gray-600">وجه الكاميرا نحو QR Code المُلصق على الجهاز</p>
                        <p class="text-xs text-gray-400 mt-2">أو أدخل DeviceID يدوياً</p>
                    </div>
                    <div class="mt-4">
                        <label class="form-label">أو أدخل DeviceID يدوياً:</label>
                        <div class="flex gap-2">
                            <input type="text" id="manual-device-id" class="form-input flex-1" placeholder="أدخل DeviceID">
                            <button type="button" id="manual-submit-btn" class="btn-primary">
                                <i class="fas fa-check ml-2"></i>تأكيد
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const video = modal.querySelector('#qr-video');
        const canvas = modal.querySelector('#qr-canvas');
        const context = canvas.getContext('2d');
        let stream = null;
        let scanInterval = null;

        // إغلاق عند النقر خارج النافذة
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                this.stopQRScan();
                modal.remove();
            }
            if (e.target.closest('.modal-close')) {
                this.stopQRScan();
                modal.remove();
            }
        });

        // زر الإدخال اليدوي
        const manualSubmitBtn = modal.querySelector('#manual-submit-btn');
        const manualDeviceIdInput = modal.querySelector('#manual-device-id');
        manualSubmitBtn.addEventListener('click', async () => {
            const deviceId = manualDeviceIdInput.value.trim();
            if (!deviceId) {
                Notification.warning('يرجى إدخال DeviceID');
                return;
            }
            this.stopQRScan();
            modal.remove();
            await this.processScannedDeviceId(deviceId);
        });

        // بدء الكاميرا
        try {
            stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment' }
            });
            video.srcObject = stream;

            // ضبط حجم Canvas
            video.addEventListener('loadedmetadata', () => {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
            });

            // بدء المسح
            scanInterval = setInterval(() => {
                if (video.readyState === video.HAVE_ENOUGH_DATA) {
                    context.drawImage(video, 0, 0, canvas.width, canvas.height);
                    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
                    
                    if (typeof jsQR !== 'undefined') {
                        const code = jsQR(imageData.data, imageData.width, imageData.height);
                        if (code) {
                            const deviceId = code.data.trim();
                            this.stopQRScan();
                            modal.remove();
                            this.processScannedDeviceId(deviceId);
                        }
                    }
                }
            }, 100);
        } catch (error) {
            console.error('خطأ في الوصول إلى الكاميرا:', error);
            Notification.error('فشل الوصول إلى الكاميرا. يرجى السماح بالوصول إلى الكاميرا أو استخدام الإدخال اليدوي.');
        }

        // حفظ مرجع stream للإيقاف لاحقاً
        modal.dataset.stream = 'active';
        window._fireEquipmentStream = stream;
        window._fireEquipmentScanInterval = scanInterval;
    },

    /**
     * إيقاف مسح QR Code
     */
    stopQRScan() {
        if (window._fireEquipmentStream) {
            window._fireEquipmentStream.getTracks().forEach(track => track.stop());
            window._fireEquipmentStream = null;
        }
        if (window._fireEquipmentScanInterval) {
            clearInterval(window._fireEquipmentScanInterval);
            window._fireEquipmentScanInterval = null;
        }
    },

    /**
     * معالجة DeviceID الممسوح
     * @param {string} deviceId - DeviceID المستخرج من QR Code
     */
    async processScannedDeviceId(deviceId) {
        if (!deviceId) {
            Notification.error('DeviceID غير صحيح');
            return;
        }

        Loading.show();
        try {
            // جلب بيانات الجهاز من قاعدة البيانات
            const deviceData = await this.getDeviceDataFromRegister(deviceId);
            
            if (!deviceData) {
                Notification.error(`لم يتم العثور على جهاز برقم: ${deviceId}`);
                Loading.hide();
                return;
            }

            // عرض بيانات الجهاز
            await this.showDeviceDataFromQR(deviceData);
        } catch (error) {
            console.error('خطأ في معالجة DeviceID:', error);
            Notification.error('حدث خطأ أثناء جلب بيانات الجهاز: ' + error.message);
        } finally {
            Loading.hide();
        }
    },

    /**
     * جلب بيانات الجهاز من Fire Inspection Register عبر DeviceID
     * @param {string} deviceId - DeviceID الفريد للجهاز
     * @returns {object|null} بيانات الجهاز أو null إذا لم يتم العثور عليه
     */
    getDeviceDataFromRegister(deviceId) {
        // البحث في FireEquipmentAssets أولاً
        const asset = this.getAssets().find(a => a.id === deviceId);
        if (!asset) {
            return null;
        }

        // جلب آخر فحص من FireEquipmentInspections
        const latestInspection = this.getLatestInspection(deviceId);

        return {
            deviceId: asset.id,
            deviceNumber: asset.number || asset.id,
            deviceType: asset.type || '',
            location: asset.location || '',
            capacity: asset.capacity || '',
            // بيانات آخر فحص
            lastInspectionDate: latestInspection ? latestInspection.checkDate : null,
            lastInspector: latestInspection ? latestInspection.inspector : '',
            deviceStatus: asset.status || '',
            // بيانات إضافية
            manufacturer: asset.manufacturer || '',
            model: asset.model || '',
            installationDate: asset.installationDate || ''
        };
    },

    /**
     * عرض بيانات الجهاز بعد مسح QR Code
     * @param {object} deviceData - بيانات الجهاز
     */
    async showDeviceDataFromQR(deviceData) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        
        const lastInspectionDate = deviceData.lastInspectionDate 
            ? Utils.formatDate(deviceData.lastInspectionDate) 
            : 'لا يوجد';
        
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-fire-extinguisher ml-2"></i>
                        بيانات الجهاز - ${Utils.escapeHTML(deviceData.deviceNumber || '')}
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="content-card mb-4">
                        <div class="card-header">
                            <h3 class="card-title">معلومات الجهاز</h3>
                        </div>
                        <div class="card-body">
                            <div class="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                    <label class="text-gray-600">DeviceID:</label>
                                    <p class="font-semibold text-gray-800">${Utils.escapeHTML(deviceData.deviceId || '')}</p>
                                </div>
                                <div>
                                    <label class="text-gray-600">نوع الجهاز:</label>
                                    <p class="font-semibold text-gray-800">${Utils.escapeHTML(deviceData.deviceType || '-')}</p>
                                </div>
                                <div>
                                    <label class="text-gray-600">مكان الجهاز:</label>
                                    <p class="font-semibold text-gray-800">${Utils.escapeHTML(deviceData.location || '-')}</p>
                                </div>
                                <div>
                                    <label class="text-gray-600">حجم/سعة الجهاز:</label>
                                    <p class="font-semibold text-gray-800">${Utils.escapeHTML(deviceData.capacity || '-')}</p>
                                </div>
                                <div>
                                    <label class="text-gray-600">حالة الجهاز:</label>
                                    <p class="font-semibold">${this.getStatusBadge(deviceData.deviceStatus)}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="card-header">
                            <h3 class="card-title">آخر فحص</h3>
                        </div>
                        <div class="card-body">
                            <div class="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                    <label class="text-gray-600">تاريخ آخر فحص:</label>
                                    <p class="font-semibold text-gray-800">${lastInspectionDate}</p>
                                </div>
                                <div>
                                    <label class="text-gray-600">اسم القائم بالفحص:</label>
                                    <p class="font-semibold text-gray-800">${Utils.escapeHTML(deviceData.lastInspector || '-')}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="mt-4 flex justify-center gap-3">
                        <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">
                            <i class="fas fa-times ml-2"></i>إغلاق
                        </button>
                        <button type="button" id="start-inspection-btn" class="btn-primary">
                            <i class="fas fa-clipboard-check ml-2"></i>
                            بدء الفحص الشهري
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // زر بدء الفحص
        const startInspectionBtn = modal.querySelector('#start-inspection-btn');
        startInspectionBtn.addEventListener('click', async () => {
            modal.remove();
            await this.initiateMonthlyInspection(deviceData.deviceId);
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    /**
     * بدء عملية الفحص الشهري (مع التحقق من القيود)
     * @param {string} deviceId - DeviceID للجهاز
     */
    async initiateMonthlyInspection(deviceId) {
        // التحقق من الفحص الشهري
        const canInspect = this.checkMonthlyInspectionAllowed(deviceId);
        
        if (!canInspect.allowed) {
            Notification.warning(canInspect.reason || 'لا يمكن إجراء الفحص في هذا الوقت');
            return;
        }

        // طلب موافقة المدير
        const approved = await this.requestAdminApproval(deviceId);
        if (!approved) {
            Notification.info('تم إلغاء العملية - مطلوب موافقة المدير');
            return;
        }

        // فتح نموذج الفحص
        this.showInspectionForm(null, deviceId);
    },

    /**
     * التحقق من إمكانية إجراء الفحص الشهري
     * @param {string} deviceId - DeviceID للجهاز
     * @returns {object} {allowed: boolean, reason: string}
     */
    checkMonthlyInspectionAllowed(deviceId) {
        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();

        // البحث عن فحوصات هذا الشهر للجهاز
        const monthlyInspections = this.getInspections().filter(inspection => {
            if (inspection.assetId !== deviceId) return false;
            const inspectionDate = new Date(inspection.checkDate || inspection.createdAt);
            return inspectionDate.getMonth() === currentMonth && 
                   inspectionDate.getFullYear() === currentYear;
        });

        // إذا كان هناك فحص في نفس الشهر → منع
        if (monthlyInspections.length > 0) {
            const lastInspection = monthlyInspections[0];
            const lastDate = Utils.formatDate(lastInspection.checkDate || lastInspection.createdAt);
            return {
                allowed: false,
                reason: `تم فحص هذا الجهاز بالفعل في هذا الشهر (${lastDate}). لا يمكن إجراء فحص آخر في نفس الشهر.`
            };
        }

        // إذا لم يُفحص في هذا الشهر → مسموح
        return {
            allowed: true,
            reason: ''
        };
    },

    /**
     * طلب موافقة المدير قبل فتح نموذج الفحص
     * @param {string} deviceId - DeviceID للجهاز
     * @returns {Promise<boolean>} true إذا تمت الموافقة
     */
    async requestAdminApproval(deviceId) {
        return new Promise((resolve) => {
            // التحقق من أن المستخدم الحالي هو مدير
            const currentUser = AppState.currentUser;
            const isAdmin = currentUser && (
                currentUser.role === 'admin' || 
                currentUser.role === 'مدير النظام' ||
                (typeof Permissions !== 'undefined' && Permissions.isCurrentUserAdmin && Permissions.isCurrentUserAdmin())
            );

            // إذا كان المستخدم مدير → موافقة تلقائية
            if (isAdmin) {
                resolve(true);
                return;
            }

            // إذا لم يكن مدير → طلب موافقة
            const modal = document.createElement('div');
            modal.className = 'modal-overlay';
            modal.innerHTML = `
                <div class="modal-content" style="max-width: 500px;">
                    <div class="modal-header">
                        <h2 class="modal-title">
                            <i class="fas fa-user-shield ml-2"></i>
                            موافقة المدير مطلوبة
                        </h2>
                        <button class="modal-close" onclick="this.closest('.modal-overlay').remove(); window._fireEquipmentApprovalResolve(false);">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                    <div class="modal-body">
                        <div class="text-center mb-4">
                            <i class="fas fa-lock text-4xl text-yellow-600 mb-3"></i>
                            <p class="text-gray-700 mb-2">فتح نموذج الفحص يتطلب موافقة مدير النظام</p>
                            <p class="text-sm text-gray-500">يرجى إدخال بيانات المدير للموافقة:</p>
                        </div>
                        <form id="admin-approval-form" class="space-y-4">
                            <div>
                                <label class="form-label">اسم المستخدم (المدير) *</label>
                                <input type="text" id="admin-username" class="form-input" required placeholder="اسم المستخدم">
                            </div>
                            <div>
                                <label class="form-label">كلمة المرور *</label>
                                <input type="password" id="admin-password" class="form-input" required placeholder="كلمة المرور">
                            </div>
                            <div class="flex items-center justify-end gap-3 pt-4 border-t">
                                <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove(); window._fireEquipmentApprovalResolve(false);">
                                    إلغاء
                                </button>
                                <button type="submit" class="btn-primary">
                                    <i class="fas fa-check ml-2"></i>الموافقة
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            `;

            document.body.appendChild(modal);

            // حفظ resolve function
            window._fireEquipmentApprovalResolve = resolve;

            const form = modal.querySelector('#admin-approval-form');
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const username = document.getElementById('admin-username').value.trim();
                const password = document.getElementById('admin-password').value;

                // التحقق من بيانات المدير
                const users = AppState.appData.users || [];
                const admin = users.find(u => 
                    (u.username === username || u.email === username) &&
                    u.role === 'admin' &&
                    u.password === password // في الإنتاج يجب استخدام hash
                );

                if (admin) {
                    modal.remove();
                    Notification.success('تمت الموافقة بنجاح');
                    resolve(true);
                } else {
                    Notification.error('بيانات المدير غير صحيحة');
                }
            });

            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    modal.remove();
                    resolve(false);
                }
            });
        });
    },

    /**
     * عرض نموذج الفحص الشهري (يُفتح فقط بعد QR Scan وموافقة المدير)
     * @param {object} inspection - بيانات الفحص (للتعديل)
     * @param {string} assetId - DeviceID من QR Scan (مطلوب)
     */
    showInspectionForm(inspection = null, assetId = null) {
        // الفحص الشهري يتم فقط عبر QR Scan
        if (!assetId && !inspection?.assetId) {
            Notification.warning('يجب مسح QR Code أولاً لبدء الفحص الشهري');
            return;
        }

        const isEdit = !!inspection;
        const inspectionId = inspection?.id || Utils.generateId('FEI');
        const targetAssetId = inspection?.assetId || assetId;
        
        // التحقق من وجود الجهاز
        const asset = this.getAssets().find(a => a.id === targetAssetId);
        if (!asset) {
            Notification.error('لم يتم العثور على بيانات الجهاز');
            return;
        }

        const defaultDate = inspection?.checkDate
            ? new Date(inspection.checkDate).toISOString().slice(0, 10)
            : new Date().toISOString().slice(0, 10);

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">${isEdit ? 'تعديل فحص جهاز' : 'تسجيل فحص شهري للجهاز'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="fire-inspection-form" class="space-y-4">
                        <div class="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                            <p class="text-sm text-blue-800">
                                <i class="fas fa-info-circle ml-2"></i>
                                <strong>DeviceID:</strong> ${Utils.escapeHTML(asset.id)} | 
                                <strong>الجهاز:</strong> ${Utils.escapeHTML(asset.number || asset.id)} | 
                                <strong>الموقع:</strong> ${Utils.escapeHTML(asset.location || '-')}
                            </p>
                        </div>
                        <input type="hidden" id="inspection-asset" value="${targetAssetId}">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="form-label">تاريخ الفحص *</label>
                                <input type="date" id="inspection-date" required class="form-input" value="${defaultDate}">
                            </div>
                            <div>
                                <label class="form-label">المفتش *</label>
                                <input type="text" id="inspection-inspector" required class="form-input" value="${Utils.escapeHTML(inspection?.inspector || '')}" placeholder="اسم المفتش">
                            </div>
                            <div>
                                <label class="form-label">الحالة *</label>
                                <select id="inspection-status" class="form-input" required>
                                    ${this.statusOptions.map(option => `<option value="${option.value}" ${inspection?.status === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label class="form-label">قراءة العداد / الضغط</label>
                                <input type="text" id="inspection-gauge" class="form-input" value="${Utils.escapeHTML(inspection?.gaugeReading || '')}" placeholder="مثال: 150 PSI">
                            </div>
                            <div>
                                <label class="form-label">ختم الأمان</label>
                                <select id="inspection-seal" class="form-input">
                                    <option value="unknown">غير محدد</option>
                                    <option value="true" ${inspection?.sealIntact === true ? 'selected' : ''}>سليم</option>
                                    <option value="false" ${inspection?.sealIntact === false ? 'selected' : ''}>مكسور</option>
                                </select>
                            </div>
                            <div class="md:col-span-2">
                                <label class="form-label">الملاحظات</label>
                                <textarea id="inspection-remarks" class="form-input" rows="3" placeholder="أية ملاحظات إضافية">${Utils.escapeHTML(inspection?.remarks || '')}</textarea>
                            </div>
                            <div class="md:col-span-2">
                                <label class="form-label">الإجراءات المتخذة</label>
                                <textarea id="inspection-actions" class="form-input" rows="2" placeholder="إجراءات الصيانة أو التوصيات">${Utils.escapeHTML(inspection?.actions || '')}</textarea>
                            </div>
                        </div>
                        <div class="flex items-center justify-end gap-3 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>${isEdit ? 'حفظ التغييرات' : 'تسجيل الفحص'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const form = modal.querySelector('#fire-inspection-form');
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const now = new Date().toISOString();
            const selectedAssetId = document.getElementById('inspection-asset').value || targetAssetId;
            if (!selectedAssetId) {
                Notification.error('خطأ: DeviceID غير موجود');
                return;
            }

            // التحقق مرة أخرى من الفحص الشهري قبل الحفظ
            if (!isEdit) {
                const canInspect = this.checkMonthlyInspectionAllowed(selectedAssetId);
                if (!canInspect.allowed) {
                    Notification.warning(canInspect.reason || 'لا يمكن إجراء الفحص في هذا الوقت');
                    return;
                }
            }

            const inspectionPayload = {
                id: inspectionId,
                assetId: selectedAssetId,
                checkDate: this.toISODate(document.getElementById('inspection-date').value) || now,
                inspector: document.getElementById('inspection-inspector').value.trim(),
                status: document.getElementById('inspection-status').value,
                gaugeReading: document.getElementById('inspection-gauge').value.trim(),
                sealIntact: (() => {
                    const value = document.getElementById('inspection-seal').value;
                    if (value === 'true') return true;
                    if (value === 'false') return false;
                    return null;
                })(),
                remarks: document.getElementById('inspection-remarks').value.trim(),
                actions: document.getElementById('inspection-actions').value.trim(),
                createdAt: inspection?.createdAt || now,
                updatedAt: now
            };

            const inspections = this.getInspections();
            const existingIndex = inspections.findIndex(item => item.id === inspectionId);
            if (existingIndex > -1) {
                inspections[existingIndex] = { ...inspections[existingIndex], ...inspectionPayload };
            } else {
                inspections.push(inspectionPayload);
            }

            const asset = this.getAssets().find(item => item.id === selectedAssetId);
            if (asset) {
                asset.lastServiceDate = inspectionPayload.checkDate;
                asset.status = inspectionPayload.status;
                asset.updatedAt = now;
            }

            await this.persistAll();
            Notification.success(isEdit ? 'تم تحديث بيانات الفحص' : 'تم تسجيل الفحص بنجاح');
            modal.remove();
            
            // تحديث التبويب الحالي
            await this.refreshCurrentTab();
        });

        modal.addEventListener('click', event => {
            if (event.target === modal) {
                modal.remove();
            }
        });
    },

    viewAsset(assetId) {
        const asset = this.getAssets().find(item => item.id === assetId);
        if (!asset) {
            Notification.error('لم يتم العثور على بيانات الجهاز.');
            return;
        }

        const inspections = this.getInspectionsByAsset(assetId);
        const qrImage = typeof QRCode !== 'undefined'
            ? QRCode.generate(asset.qrCodeData || this.generateQrData(asset.id), 200)
            : null;
        const assetJson = JSON.stringify(asset).replace(/"/g, '&quot;');

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 820px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل الجهاز ${Utils.escapeHTML(asset.number || '')}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body space-y-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div class="content-card">
                            <div class="card-header">
                                <h3 class="card-title"><i class="fas fa-info-circle ml-2"></i>بيانات الجهاز</h3>
                            </div>
                            <div class="card-body space-y-2 text-sm">
                                <p><strong>مكان / موقع الجهاز:</strong> ${Utils.escapeHTML(asset.location || '-')}</p>
                                <p><strong>الموقع الفرعي:</strong> ${Utils.escapeHTML(asset.subLocation || '-')}</p>
                                <p><strong>نوع الجهاز:</strong> ${Utils.escapeHTML(asset.type || '-')}</p>
                                <p><strong>السعة / كجم:</strong> ${Utils.escapeHTML(asset.capacity || asset.capacityKg || '-')}</p>
                                <p><strong>رقم الجهاز بالموقع:</strong> ${Utils.escapeHTML(asset.siteNumber || asset.number || '-')}</p>
                                <p><strong>الشركة المصنعة:</strong> ${Utils.escapeHTML(asset.manufacturer || '-')}</p>
                                <p><strong>المصنع:</strong> ${Utils.escapeHTML(asset.factory || '-')}</p>
                                <p><strong>سنة الصنع:</strong> ${asset.manufacturingYear || '-'}</p>
                                <p><strong>تاريخ الانتاج:</strong> ${asset.productionDate ? Utils.formatDate(asset.productionDate) : '-'}</p>
                                <p><strong>رقم مسلسل الجهاز:</strong> ${Utils.escapeHTML(asset.serialNumber || '-')}</p>
                                <p><strong>حالة الجهاز:</strong> ${this.getStatusBadge(asset.status)}</p>
                                <p><strong>طريقة تثبيت:</strong> ${Utils.escapeHTML(asset.installationMethod || '-')}</p>
                                <p><strong>الموديل:</strong> ${Utils.escapeHTML(asset.model || '-')}</p>
                                <p><strong>تاريخ التركيب:</strong> ${asset.installationDate ? Utils.formatDate(asset.installationDate) : '-'}</p>
                                <p><strong>آخر صيانة:</strong> ${asset.lastServiceDate ? Utils.formatDate(asset.lastServiceDate) : '-'}</p>
                                <p><strong>المسؤول:</strong> ${Utils.escapeHTML(asset.responsible || '-')}</p>
                                ${asset.notes ? `<p><strong>ملاحظات:</strong> ${Utils.escapeHTML(asset.notes)}</p>` : ''}
                            </div>
                        </div>
                        <div class="content-card">
                            <div class="card-header">
                                <h3 class="card-title"><i class="fas fa-qrcode ml-2"></i>QR Code للجهاز</h3>
                            </div>
                            <div class="card-body text-center space-y-3">
                                ${qrImage ? `<img src="${qrImage}" alt="QR Code" class="mx-auto h-40 w-40 border border-gray-200 p-2 bg-white">` : '<p class="text-gray-500">لم يتم توليد QR Code</p>'}
                                <div class="flex flex-wrap justify-center gap-2">
                                    <button class="btn-secondary" onclick="FireEquipment.printQr('${asset.id}')">
                                        <i class="fas fa-print ml-2"></i>طباعة QR Code
                                    </button>
                                </div>
                                <p class="text-xs text-gray-500 mt-2">
                                    <i class="fas fa-info-circle ml-1"></i>
                                    للفحص الشهري: استخدم زر "مسح QR Code للفحص الشهري" في الصفحة الرئيسية
                                </p>
                                <p class="text-xs text-gray-400 break-words">${Utils.escapeHTML(asset.qrCodeData || this.generateQrData(asset.id))}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="card-header flex items-center justify-between">
                            <h3 class="card-title"><i class="fas fa-history ml-2"></i>سجل الفحوصات</h3>
                            <span class="text-xs text-gray-400">${inspections.length} فحص</span>
                        </div>
                        <div class="card-body">
                            ${inspections.length ? `
                                <div class="overflow-x-auto">
                                    <table class="data-table text-sm">
                                        <thead>
                                            <tr>
                                                <th>التاريخ</th>
                                                <th>المفتش</th>
                                                <th>الحالة</th>
                                                <th>الملاحظات</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            ${inspections.map(item => `
                                                <tr>
                                                    <td>${Utils.formatDate(item.checkDate)}</td>
                                                    <td>${Utils.escapeHTML(item.inspector || '-')}</td>
                                                    <td>${this.getStatusBadge(item.status)}</td>
                                                    <td>${Utils.escapeHTML(item.remarks || '-')}</td>
                                                </tr>
                                            `).join('')}
                                        </tbody>
                                    </table>
                                </div>
                            ` : '<div class="empty-state"><p class="text-gray-500">لا توجد فحوصات مسجلة لهذا الجهاز.</p></div>'}
                        </div>
                    </div>
                </div>
                <div class="modal-footer flex justify-end gap-2">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-primary" onclick="FireEquipment.showAssetForm(${assetJson}); this.closest('.modal-overlay').remove();">
                        <i class="fas fa-edit ml-2"></i>تعديل الجهاز
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        modal.addEventListener('click', event => {
            if (event.target === modal) {
                modal.remove();
            }
        });
    },

    getInspectionsByAsset(assetId) {
        return this.getInspections()
            .filter(item => item.assetId === assetId)
            .sort((a, b) => new Date(b.checkDate || b.createdAt || 0) - new Date(a.checkDate || a.createdAt || 0));
    },

    getLatestInspection(assetId) {
        const inspections = this.getInspectionsByAsset(assetId);
        return inspections.length ? inspections[0] : null;
    },

    getAssetStats() {
        const assets = this.getAssets();
        const total = assets.length;
        const active = assets.filter(asset => asset.status === 'صالح').length;
        const needsMaintenance = assets.filter(asset => asset.status && asset.status !== 'صالح').length;
        return { total, active, needsMaintenance };
    },

    /**
     * توليد QR Code Data - يحتوي على DeviceID فقط (ثابت ومُلصق على الجهاز)
     * @param {string} assetId - DeviceID الفريد للجهاز
     * @returns {string} DeviceID فقط
     */
    generateQrData(assetId) {
        // QR Code يحتوي على DeviceID فقط - ثابت ولا يتغير
        return String(assetId || '').trim();
    },

    async persistAll() {
        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        if (typeof GoogleIntegration !== 'undefined' && GoogleIntegration.autoSave) {
            try {
                const assetsPayload = AppState.appData.fireEquipmentAssets.map(asset => ({ ...asset }));
                const inspectionsPayload = AppState.appData.fireEquipmentInspections.map(inspection => ({ ...inspection }));
                await Promise.allSettled([
                    GoogleIntegration.autoSave('FireEquipmentAssets', assetsPayload),
                    GoogleIntegration.autoSave('FireEquipmentInspections', inspectionsPayload)
                ]);
            } catch (error) {
                Utils.safeWarn('⚠ فشل حفظ بيانات معدات الحريق في Google Sheets', error);
            }
        }
    },

    printQr(assetId) {
        const asset = this.getAssets().find(item => item.id === assetId);
        if (!asset) {
            Notification.error('لا يمكن العثور على الجهاز المحدد.');
            return;
        }

        const qrData = asset.qrCodeData || this.generateQrData(asset.id);
        const qrImage = typeof QRCode !== 'undefined' ? QRCode.generate(qrData, 240) : null;

        if (!qrImage) {
            Notification.error('تعذر توليد QR Code.');
            return;
        }

        const printWindow = window.open('', '_blank');
        if (!printWindow) {
            Notification.error('يرجى السماح للنوافذ المنبثقة لطباعة QR Code');
            return;
        }

        printWindow.document.write(`
            <!DOCTYPE html>
            <html dir="rtl" lang="ar">
            <head>
                <meta charset="UTF-8">
                <title>QR Code - ${Utils.escapeHTML(asset.number || asset.id)}</title>
                <style>
                    body { font-family: Arial, sans-serif; text-align: center; padding: 40px; }
                    img { max-width: 320px; margin: 20px auto; display: block; }
                    .info { margin-top: 10px; font-size: 14px; }
                </style>
            </head>
            <body>
                <h2>QR Code لجهاز الإطفاء</h2>
                <p class="info"><strong>رقم الجهاز:</strong> ${Utils.escapeHTML(asset.number || asset.id)}</p>
                <p class="info"><strong>الموقع:</strong> ${Utils.escapeHTML(asset.location || '-')}</p>
                <img src="${qrImage}" alt="QR Code">
                <p class="info">${qrData}</p>
                <script>window.onload = () => window.print();</script>
            </body>
            </html>
        `);
        printWindow.document.close();
    },

    toISODate(value) {
        if (!value) return '';
        try {
            const date = new Date(value);
            if (Number.isNaN(date.getTime())) return '';
            return date.toISOString();
        } catch (error) {
            return '';
        }
    },

    /**
     * عرض نافذة إدارة أنواع الأجهزة
     */
    showManageTypesModal() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-cog ml-2"></i>
                        إدارة أنواع الأجهزة
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="mb-4">
                        <label class="form-label">إضافة نوع جديد</label>
                        <div class="flex gap-2">
                            <input type="text" id="new-type-input" class="form-input flex-1" placeholder="أدخل نوع الجهاز الجديد">
                            <button type="button" id="add-type-btn" class="btn-primary">
                                <i class="fas fa-plus ml-2"></i>إضافة
                            </button>
                        </div>
                    </div>
                    <div>
                        <label class="form-label">الأنواع الحالية</label>
                        <div id="types-list" class="space-y-2 max-h-64 overflow-y-auto p-3 border rounded">
                            ${this.assetTypes.map((type, index) => `
                                <div class="flex items-center justify-between p-2 bg-gray-50 rounded" data-type-index="${index}">
                                    <span>${Utils.escapeHTML(type)}</span>
                                    <button type="button" class="btn-icon btn-icon-danger btn-remove-type" data-type-index="${index}" title="حذف">
                                        <i class="fas fa-trash"></i>
                                    </button>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // زر إضافة نوع جديد
        const addTypeBtn = modal.querySelector('#add-type-btn');
        const newTypeInput = modal.querySelector('#new-type-input');
        addTypeBtn.addEventListener('click', () => {
            const newType = newTypeInput.value.trim();
            if (!newType) {
                Notification.warning('يرجى إدخال نوع الجهاز');
                return;
            }
            if (this.assetTypes.includes(newType)) {
                Notification.warning('هذا النوع موجود بالفعل');
                return;
            }
            this.assetTypes.push(newType);
            newTypeInput.value = '';
            this.refreshTypesList(modal);
            Notification.success('تم إضافة النوع بنجاح');
        });

        // أزرار حذف الأنواع
        modal.addEventListener('click', (e) => {
            if (e.target.closest('.btn-remove-type')) {
                const index = parseInt(e.target.closest('.btn-remove-type').dataset.typeIndex);
                if (confirm('هل أنت متأكد من حذف هذا النوع؟')) {
                    this.assetTypes.splice(index, 1);
                    this.refreshTypesList(modal);
                    Notification.success('تم حذف النوع بنجاح');
                }
            }
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    /**
     * تحديث قائمة الأنواع في النافذة
     */
    refreshTypesList(modal) {
        const typesList = modal.querySelector('#types-list');
        if (typesList) {
            typesList.innerHTML = this.assetTypes.map((type, index) => `
                <div class="flex items-center justify-between p-2 bg-gray-50 rounded" data-type-index="${index}">
                    <span>${Utils.escapeHTML(type)}</span>
                    <button type="button" class="btn-icon btn-icon-danger btn-remove-type" data-type-index="${index}" title="حذف">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `).join('');
        }
    },

    /**
     * عرض نافذة استيراد Excel
     */
    showImportExcelModal() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-file-import ml-2"></i>
                        استيراد من ملف Excel
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="mb-4">
                        <label class="form-label">اختر ملف Excel</label>
                        <input type="file" id="excel-file-input" accept=".xlsx,.xls" class="form-input">
                        <p class="text-xs text-gray-500 mt-2">يجب أن يحتوي الملف على الأعمدة: مكان/موقع الجهاز، الموقع الفرعي، نوع الجهاز، السعة/كجم، رقم الجهاز بالموقع، الشركة المصنعة، المصنع، سنة الصنع، تاريخ الانتاج، رقم مسلسل الجهاز، حالة الجهاز، طريقة تثبيت، ملاحظات</p>
                    </div>
                    <div id="import-preview" class="hidden">
                        <h3 class="text-lg font-semibold mb-2">معاينة البيانات</h3>
                        <div class="table-responsive max-h-64 overflow-y-auto">
                            <table class="data-table" id="preview-table">
                                <thead id="preview-head"></thead>
                                <tbody id="preview-body"></tbody>
                            </table>
                        </div>
                        <p class="text-sm text-gray-600 mt-2" id="preview-count"></p>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                    <button type="button" id="confirm-import-btn" class="btn-primary" disabled>
                        <i class="fas fa-check ml-2"></i>استيراد البيانات
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const fileInput = modal.querySelector('#excel-file-input');
        const confirmBtn = modal.querySelector('#confirm-import-btn');
        const previewContainer = modal.querySelector('#import-preview');
        const previewHead = modal.querySelector('#preview-head');
        const previewBody = modal.querySelector('#preview-body');
        const previewCount = modal.querySelector('#preview-count');
        let importedData = [];

        // تحميل SheetJS إذا لم يكن محملاً
        const loadSheetJS = () => {
            if (typeof XLSX === 'undefined') {
                const script = document.createElement('script');
                script.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
                script.onload = () => {
                    fileInput.addEventListener('change', (e) => {
                        this.handleExcelFile(e.target.files[0], modal, confirmBtn, previewContainer, previewHead, previewBody, previewCount, (data) => {
                            importedData = data;
                        });
                    });
                };
                document.head.appendChild(script);
            } else {
                fileInput.addEventListener('change', (e) => {
                    this.handleExcelFile(e.target.files[0], modal, confirmBtn, previewContainer, previewHead, previewBody, previewCount, (data) => {
                        importedData = data;
                    });
                });
            }
        };

        loadSheetJS();

        confirmBtn.addEventListener('click', async () => {
            if (importedData.length === 0) {
                Notification.error('يرجى تحميل ملف Excel أولاً');
                return;
            }
            await this.processImport(importedData, modal);
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    /**
     * معالجة ملف Excel
     */
    async handleExcelFile(file, modal, confirmBtn, previewContainer, previewHead, previewBody, previewCount, callback) {
        if (!file) return;

        if (typeof XLSX === 'undefined') {
            Notification.error('مكتبة Excel غير متوفرة. جاري تحميلها...');
            return;
        }

        Loading.show('جاري قراءة الملف...');
        try {
            const buffer = await file.arrayBuffer();
            const workbook = XLSX.read(buffer, { type: 'array' });
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const jsonData = XLSX.utils.sheet_to_json(worksheet);

            if (jsonData.length === 0) {
                Notification.error('الملف فارغ أو لا يحتوي على بيانات');
                Loading.hide();
                return;
            }

            const data = jsonData.map(row => {
                const assetId = Utils.generateId('FEA');
                return {
                    id: assetId,
                    location: row['مكان / موقع الجهاز'] || row['مكان الجهاز'] || row['الموقع'] || '',
                    subLocation: row['الموقع الفرعي'] || '',
                    type: row['نوع الجهاز'] || '',
                    capacity: row['السعة / كجم'] || row['السعة'] || '',
                    capacityKg: row['السعة / كجم'] || row['السعة'] || '',
                    siteNumber: row['رقم الجهاز بالموقع'] || row['رقم الجهاز'] || '',
                    number: row['رقم الجهاز بالموقع'] || row['رقم الجهاز'] || '',
                    manufacturer: row['الشركة المصنعة'] || '',
                    factory: row['المصنع'] || '',
                    manufacturingYear: row['سنة الصنع'] ? parseInt(row['سنة الصنع']) : null,
                    productionDate: row['تاريخ الانتاج'] ? this.parseDate(row['تاريخ الانتاج']) : '',
                    serialNumber: row['رقم مسلسل الجهاز'] || row['الرقم المسلسل'] || '',
                    status: row['حالة الجهاز'] || 'صالح',
                    installationMethod: row['طريقة تثبيت'] || '',
                    notes: row['ملاحظات'] || '',
                    qrCodeData: this.generateQrData(assetId),
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                };
            }).filter(item => item.location && item.type);

            if (data.length > 0) {
                const headers = Object.keys(jsonData[0]);
                previewHead.innerHTML = `<tr>${headers.map(h => `<th>${Utils.escapeHTML(h)}</th>`).join('')}</tr>`;
                previewBody.innerHTML = jsonData.slice(0, 5).map(row =>
                    `<tr>${headers.map(h => `<td>${Utils.escapeHTML(String(row[h] || ''))}</td>`).join('')}</tr>`
                ).join('');
                previewCount.textContent = `إجمالي الصفوف المراد استيرادها: ${data.length}`;
                previewContainer.classList.remove('hidden');
                confirmBtn.disabled = false;
                callback(data);
            } else {
                Notification.error('لا توجد بيانات صحيحة للاستيراد');
            }

            Loading.hide();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ أثناء قراءة الملف: ' + error.message);
            console.error(error);
        }
    },

    /**
     * معالجة البيانات المستوردة
     */
    async processImport(importedData, modal) {
        Loading.show('جاري استيراد البيانات...');
        try {
            const assets = this.getAssets();
            let added = 0;
            let updated = 0;

            importedData.forEach(item => {
                const existing = assets.find(a => a.id === item.id || (a.siteNumber === item.siteNumber && a.location === item.location));
                if (existing) {
                    Object.assign(existing, item);
                    existing.updatedAt = new Date().toISOString();
                    updated++;
                } else {
                    assets.push(item);
                    added++;
                }
            });

            await this.persistAll();
            Loading.hide();
            Notification.success(`تم الاستيراد بنجاح: ${added} جديد، ${updated} محدث`);
            modal.remove();
            
            if (this.state.currentTab === 'register') {
                const tableContainer = document.getElementById('fire-register-table');
                if (tableContainer) {
                    tableContainer.innerHTML = this.renderRegisterTable();
                    this.bindRegisterTableEvents(tableContainer);
                }
            } else {
                this.renderAssets();
            }
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ أثناء الاستيراد: ' + error.message);
            console.error(error);
        }
    },

    /**
     * تحويل تاريخ من تنسيقات مختلفة
     */
    parseDate(dateValue) {
        if (!dateValue) return '';
        if (dateValue instanceof Date) {
            return dateValue.toISOString();
        }
        if (typeof dateValue === 'number') {
            // Excel serial date
            const excelEpoch = new Date(1899, 11, 30);
            const date = new Date(excelEpoch.getTime() + dateValue * 86400000);
            return date.toISOString();
        }
        const date = new Date(dateValue);
        if (!isNaN(date.getTime())) {
            return date.toISOString();
        }
        return '';
    },

    /**
     * تصدير السجل إلى Excel
     */
    exportToExcel() {
        if (typeof XLSX === 'undefined') {
            Notification.error('مكتبة Excel غير متوفرة. جاري تحميلها...');
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
            script.onload = () => this.exportToExcel();
            document.head.appendChild(script);
            return;
        }

        Loading.show('جاري تصدير البيانات...');
        try {
            const assets = this.getAssets();
            const data = assets.map(asset => ({
                'المصنع': asset.factory || '',
                'الموقع الفرعي': asset.subLocation || '',
                'مكان / موقع الجهاز': asset.location || '',
                'نوع الجهاز': asset.type || '',
                'السعة / كجم': asset.capacity || asset.capacityKg || '',
                'رقم الجهاز بالموقع': asset.siteNumber || asset.number || '',
                'الشركة المصنعة': asset.manufacturer || '',
                'سنة الصنع': asset.manufacturingYear || '',
                'رقم مسلسل الجهاز': asset.serialNumber || '',
                'حالة الجهاز': asset.status || '',
                'طريقة تثبيت': asset.installationMethod || '',
                'ملاحظات': asset.notes || ''
            }));

            const worksheet = XLSX.utils.json_to_sheet(data);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, 'سجل معدات الاطفاء');

            const fileName = `سجل_معدات_الاطفاء_${new Date().toISOString().split('T')[0]}.xlsx`;
            XLSX.writeFile(workbook, fileName);

            Loading.hide();
            Notification.success('تم تصدير البيانات بنجاح');
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ أثناء التصدير: ' + error.message);
            console.error(error);
        }
    },

    /**
     * تصدير السجل إلى PDF
     */
    async exportRegisterToPDF() {
        const assets = this.getAssets();
        if (assets.length === 0) {
            Notification.warning('لا توجد بيانات للتصدير');
            return;
        }

        Loading.show('جاري إنشاء PDF...');
        try {
            // استخدام window.print() إذا لم تكن مكتبة jsPDF متوفرة
            const printWindow = window.open('', '_blank');
            if (!printWindow) {
                Notification.error('يرجى السماح للنوافذ المنبثقة لعرض التقرير');
                Loading.hide();
                return;
            }

            const rows = assets.map(asset => `
                <tr>
                    <td>${Utils.escapeHTML(asset.factory || '-')}</td>
                    <td>${Utils.escapeHTML(asset.subLocation || '-')}</td>
                    <td>${Utils.escapeHTML(asset.location || '-')}</td>
                    <td>${Utils.escapeHTML(asset.type || '-')}</td>
                    <td>${Utils.escapeHTML(asset.capacity || asset.capacityKg || '-')}</td>
                    <td>${Utils.escapeHTML(asset.siteNumber || asset.number || '-')}</td>
                    <td>${Utils.escapeHTML(asset.manufacturer || '-')}</td>
                    <td>${Utils.escapeHTML(asset.manufacturingYear || '-')}</td>
                    <td>${Utils.escapeHTML(asset.serialNumber || '-')}</td>
                    <td>${Utils.escapeHTML(asset.status || '-')}</td>
                    <td>${Utils.escapeHTML(asset.installationMethod || '-')}</td>
                    <td>${Utils.escapeHTML(asset.notes || '-')}</td>
                </tr>
            `).join('');

            const htmlContent = `
                <!DOCTYPE html>
                <html dir="rtl" lang="ar">
                <head>
                    <meta charset="UTF-8">
                    <title>سجل معدات الاطفاء والانذار</title>
                    <style>
                        body {
                            font-family: Arial, sans-serif;
                            direction: rtl;
                            padding: 20px;
                        }
                        h1 {
                            text-align: center;
                            margin-bottom: 20px;
                        }
                        table {
                            width: 100%;
                            border-collapse: collapse;
                            margin-top: 20px;
                            font-size: 11px;
                        }
                        th, td {
                            border: 1px solid #ddd;
                            padding: 8px;
                            text-align: right;
                        }
                        th {
                            background-color: #3b82f6;
                            color: white;
                            font-weight: bold;
                        }
                        tr:nth-child(even) {
                            background-color: #f9fafb;
                        }
                        @media print {
                            body { padding: 10px; }
                            table { font-size: 9px; }
                            th, td { padding: 5px; }
                        }
                    </style>
                </head>
                <body>
                    <h1>سجل معدات الاطفاء والانذار</h1>
                    <p style="text-align: center;">تاريخ التصدير: ${new Date().toLocaleDateString('ar-SA')}</p>
                    <table>
                        <thead>
                            <tr>
                                <th>المصنع</th>
                                <th>الموقع الفرعي</th>
                                <th>مكان / موقع الجهاز</th>
                                <th>نوع الجهاز</th>
                                <th>السعة / كجم</th>
                                <th>رقم الجهاز بالموقع</th>
                                <th>الشركة المصنعة</th>
                                <th>سنة الصنع</th>
                                <th>رقم مسلسل الجهاز</th>
                                <th>حالة الجهاز</th>
                                <th>طريقة تثبيت</th>
                                <th>ملاحظات</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows}
                        </tbody>
                    </table>
                    <script>window.onload = () => setTimeout(() => window.print(), 500);</script>
                </body>
                </html>
            `;

            printWindow.document.write(htmlContent);
            printWindow.document.close();

            Loading.hide();
            Notification.success('تم إنشاء PDF بنجاح');
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ أثناء إنشاء PDF: ' + error.message);
            console.error(error);
        }
    }
};

// ===== PPE Module (مهمات الوقاية الشخصية) =====
// Export module to global scope
if (typeof window !== 'undefined') {
    window.FireEquipment = FireEquipment;
}