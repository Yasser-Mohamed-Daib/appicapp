/**
 * BehaviorMonitoring Module
 * ØªÙ… Ø§Ø³ØªØ®Ø±Ø§Ø¬Ù‡ Ù…Ù† app-modules.js
 */
// ===== Behavior Monitoring Module (مراقبة السلوكيات) =====
const BehaviorMonitoring = {
    async load() {
        const section = document.getElementById('behavior-monitoring-section');
        if (!section) return;

        section.innerHTML = `
            <div class="section-header">
                <div class="flex items-center justify-between">
                    <div>
                        <h1 class="section-title">
                            <i class="fas fa-eye ml-3"></i>
                            مراقبة السلوكيات
                        </h1>
                        <p class="section-subtitle">تسجيل ومتابعة سلوكيات الموظفين</p>
                    </div>
                    <button id="add-behavior-btn" class="btn-primary">
                        <i class="fas fa-plus ml-2"></i>
                        تسجيل سلوكية جديدة
                    </button>
                </div>
            </div>
            <div id="behavior-content" class="mt-6">
                ${await this.renderList()}
            </div>
        `;
        this.setupEventListeners();
        this.loadBehaviorList();
    },

    async renderList() {
        return `
            <div class="content-card">
                <div class="card-header">
                    <h2 class="card-title"><i class="fas fa-list ml-2"></i>قائمة السلوكيات</h2>
                </div>
                <div class="card-body">
                    <div id="behavior-table-container">
                        <div class="empty-state">
                            <p class="text-gray-500">لا توجد تصرفات مسجلة</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    async loadBehaviorList() {
        const container = document.getElementById('behavior-table-container');
        if (!container) return;

        const behaviors = AppState.appData.behaviorMonitoring || [];

        if (behaviors.length === 0) {
            container.innerHTML = '<div class="empty-state"><p class="text-gray-500">لا توجد تصرفات مسجلة</p></div>';
            return;
        }

        container.innerHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>كود ISO</th>
                        <th>اسم الموظف</th>
                        <th>نوع التصرف</th>
                        <th>التاريخ</th>
                        <th>التقييم</th>
                        <th>الإجراءات</th>
                    </tr>
                </thead>
                <tbody>
                    ${behaviors.map(b => `
                        <tr>
                            <td>${Utils.escapeHTML(b.isoCode || '')}</td>
                            <td>${Utils.escapeHTML(b.employeeName || '')}</td>
                            <td>${Utils.escapeHTML(b.behaviorType || '')}</td>
                            <td>${b.date ? Utils.formatDate(b.date) : '-'}</td>
                            <td><span class="badge badge-${b.rating === 'إيجابي' ? 'success' : 'warning'}">${b.rating || '-'}</span></td>
                            <td>
                                <div class="flex items-center gap-2">
                                    <button onclick="BehaviorMonitoring.viewBehavior('${b.id}')" class="btn-icon btn-icon-primary" title="عرض">
                                        <i class="fas fa-eye"></i>
                                    </button>
                                    <button onclick="BehaviorMonitoring.exportPDF('${b.id}')" class="btn-icon btn-icon-success" title="تصدير PDF">
                                        <i class="fas fa-file-pdf"></i>
                                    </button>
                                    <button onclick="BehaviorMonitoring.printReport('${b.id}')" class="btn-icon btn-icon-info" title="طباعة">
                                        <i class="fas fa-print"></i>
                                    </button>
                                </div>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    },

    setupEventListeners() {
        setTimeout(() => {
            const addBtn = document.getElementById('add-behavior-btn');
            if (addBtn) addBtn.addEventListener('click', () => this.showForm());
        }, 100);
    },

    async showForm(data = null) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">${data ? 'تعديل التصرف' : 'تسجيل تصرف جديدة'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="behavior-form" class="space-y-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الكود الوظيفي *</label>
                            <input type="text" id="behavior-employee-code" required class="form-input"
                                value="${data?.employeeCode || data?.employeeNumber || ''}" placeholder="أدخل الكود الوظيفي">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">اسم الموظف *</label>
                            <div class="relative">
                                <input type="text" id="behavior-employee-name" required class="form-input"
                                    value="${data?.employeeName || ''}" placeholder="ابحث بالاسم أو الكود الوظيفي" autocomplete="off">
                                <div id="behavior-employee-dropdown" class="absolute z-50 hidden w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto"></div>
                            </div>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-image ml-2"></i>
                                صورة (غير إلزامي)
                            </label>
                            <input type="file" id="behavior-photo-input" accept="image/*" class="form-input">
                            <div id="behavior-photo-preview" class="mt-2 ${data?.photo ? '' : 'hidden'}">
                                <img src="${data?.photo || ''}" alt="صورة" class="w-32 h-32 object-cover rounded border" id="behavior-photo-img">
                                <button type="button" onclick="document.getElementById('behavior-photo-input').value=''; document.getElementById('behavior-photo-preview').classList.add('hidden');" class="mt-1 text-xs text-red-600">حذ الصورة</button>
                            </div>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">نوع التصرف *</label>
                            <select id="behavior-type" required class="form-input">
                                <option value="">اختر النوع</option>
                                <option value="إيجابي" ${data?.behaviorType === 'إيجابي' ? 'selected' : ''}>إيجابي</option>
                                <option value="سلبي" ${data?.behaviorType === 'سلبي' ? 'selected' : ''}>سلبي</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">التاريخ *</label>
                            <input type="date" id="behavior-date" required class="form-input" 
                                value="${data?.date ? new Date(data.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]}">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">التقييم *</label>
                            <select id="behavior-rating" required class="form-input">
                                <option value="">اختر التقييم</option>
                                <option value="ممتاز" ${data?.rating === 'ممتاز' ? 'selected' : ''}>ممتاز</option>
                                <option value="جيد" ${data?.rating === 'جيد' ? 'selected' : ''}>جيد</option>
                                <option value="مقبول" ${data?.rating === 'مقبول' ? 'selected' : ''}>مقبول</option>
                                <option value="ضعيف" ${data?.rating === 'ضعيف' ? 'selected' : ''}>ضعيف</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الوصف *</label>
                            <textarea id="behavior-description" required class="form-input" rows="4" 
                                placeholder="وصف التصرف">${Utils.escapeHTML(data?.description || '')}</textarea>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                    <button type="button" id="save-behavior-btn" class="btn-primary">حفظ</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        // Setup employee autocomplete
        if (typeof EmployeeHelper !== 'undefined') {
            EmployeeHelper.setupAutocomplete('behavior-employee-name', (employee) => {
                if (employee) {
                    document.getElementById('behavior-employee-code').value = employee.code || '';
                    document.getElementById('behavior-employee-name').value = employee.name || '';
                }
            });

            // Setup employee code search
            EmployeeHelper.setupEmployeeCodeSearch('behavior-employee-code', 'behavior-employee-name');
        }

        // Setup photo preview
        const photoInput = document.getElementById('behavior-photo-input');
        const photoPreview = document.getElementById('behavior-photo-preview');
        const photoImg = document.getElementById('behavior-photo-img');
        if (photoInput && photoPreview && photoImg) {
            photoInput.addEventListener('change', async (e) => {
                const file = e.target.files[0];
                if (file) {
                    if (file.size > 2 * 1024 * 1024) {
                        Notification.error('حجم الصورة كبير جداً. الحد الأقصى 2MB');
                        photoInput.value = '';
                        return;
                    }
                    const reader = new FileReader();
                    reader.onload = (e) => {
                        photoImg.src = e.target.result;
                        photoPreview.classList.remove('hidden');
                    };
                    reader.readAsDataURL(file);
                }
            });
        }

        const saveBtn = modal.querySelector('#save-behavior-btn');
        const form = modal.querySelector('#behavior-form');
        saveBtn.addEventListener('click', () => this.handleSubmit(form, data?.id, modal));

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async convertImageToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    },

    async handleSubmit(form, editId = null, modal) {
        // معالجة الصورة
        let photoBase64 = editId ? (AppState.appData.behaviorMonitoring.find(b => b.id === editId)?.photo || '') : '';
        const photoInput = document.getElementById('behavior-photo-input');
        if (photoInput && photoInput.files.length > 0) {
            const file = photoInput.files[0];
            if (file.size > 2 * 1024 * 1024) {
                Notification.error('حجم الصورة كبير جداً. الحد الأقصى 2MB');
                return;
            }
            photoBase64 = await this.convertImageToBase64(file);
        }

        const employeeCode = document.getElementById('behavior-employee-code').value.trim();
        const employeeName = document.getElementById('behavior-employee-name').value.trim();
        const employee = AppState.appData.employees.find(e =>
            (e.employeeNumber && e.employeeNumber === employeeCode) ||
            (e.sapId && e.sapId === employeeCode) ||
            e.name === employeeName
        );

        const formData = {
            id: editId || Utils.generateId('BEHAV'),
            isoCode: generateISOCode('BEH', AppState.appData.behaviorMonitoring),
            employeeId: employee?.id || '',
            employeeCode: employeeCode,
            employeeNumber: employeeCode,
            employeeName: employeeName,
            photo: photoBase64,
            behaviorType: document.getElementById('behavior-type').value,
            date: new Date(document.getElementById('behavior-date').value).toISOString(),
            rating: document.getElementById('behavior-rating').value,
            description: document.getElementById('behavior-description').value.trim(),
            createdAt: editId ? AppState.appData.behaviorMonitoring.find(b => b.id === editId)?.createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        Loading.show();
        try {
            if (editId) {
                const index = AppState.appData.behaviorMonitoring.findIndex(b => b.id === editId);
                if (index !== -1) AppState.appData.behaviorMonitoring[index] = formData;
                Notification.success('تم تحديث التصرف بنجاح');
            } else {
                AppState.appData.behaviorMonitoring.push(formData);
                Notification.success('تم تسجيل التصرف بنجاح');
            }

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }

            // حفظ تلقائي في Google Sheets
            await GoogleIntegration.autoSave('BehaviorMonitoring', AppState.appData.behaviorMonitoring);

            Loading.hide();
            modal.remove();
            this.loadBehaviorList();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async viewBehavior(id) {
        const behavior = AppState.appData.behaviorMonitoring.find(b => b.id === id);
        if (!behavior) {
            Notification.error('التصرف غير موجود');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل التصرف</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-3">
                        <div><strong>كود ISO:</strong> ${Utils.escapeHTML(behavior.isoCode || '')}</div>
                        <div><strong>الكود الوظيفي:</strong> ${Utils.escapeHTML(behavior.employeeCode || behavior.employeeNumber || '')}</div>
                        <div><strong>اسم الموظف:</strong> ${Utils.escapeHTML(behavior.employeeName || '')}</div>
                        <div><strong>نوع التصرف:</strong> ${Utils.escapeHTML(behavior.behaviorType || '')}</div>
                        <div><strong>التاريخ:</strong> ${Utils.formatDate(behavior.date)}</div>
                        <div><strong>التقييم:</strong> ${Utils.escapeHTML(behavior.rating || '')}</div>
                        <div><strong>الوصف:</strong><br>${Utils.escapeHTML(behavior.description || '')}</div>
                        ${behavior.photo ? `<div><strong>الصورة:</strong><br><img src="${behavior.photo}" alt="صورة" class="w-48 h-48 object-cover rounded border mt-2"></div>` : ''}
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button type="button" onclick="BehaviorMonitoring.exportPDF('${behavior.id}');" class="btn-secondary">
                        <i class="fas fa-file-pdf ml-2"></i>تصدير PDF
                    </button>
                    <button type="button" onclick="BehaviorMonitoring.printReport('${behavior.id}');" class="btn-secondary">
                        <i class="fas fa-print ml-2"></i>طباعة
                    </button>
                    <button type="button" onclick="BehaviorMonitoring.showForm(${JSON.stringify(behavior).replace(/"/g, '&quot;')}); this.closest('.modal-overlay').remove();" class="btn-primary">تعديل</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async exportPDF(id) {
        const behavior = AppState.appData.behaviorMonitoring.find(b => b.id === id);
        if (!behavior) {
            Notification.error('التصرف غير موجود');
            return;
        }

        try {
            Loading.show();
            const formCode = behavior.isoCode || `BEH-${behavior.id?.substring(0, 8) || 'UNKNOWN'}`;
            const formTitle = 'تقرير مراقبة التصرافات';

            const content = `
                <table>
                    <tr><th>كود ISO</th><td>${Utils.escapeHTML(behavior.isoCode || '')}</td></tr>
                    <tr><th>الكود الوظيفي</th><td>${Utils.escapeHTML(behavior.employeeCode || behavior.employeeNumber || '')}</td></tr>
                    <tr><th>اسم الموظف</th><td>${Utils.escapeHTML(behavior.employeeName || '')}</td></tr>
                    <tr><th>نوع التصرف</th><td>${Utils.escapeHTML(behavior.behaviorType || '')}</td></tr>
                    <tr><th>التاريخ</th><td>${Utils.formatDate(behavior.date)}</td></tr>
                    <tr><th>التقييم</th><td>${Utils.escapeHTML(behavior.rating || '')}</td></tr>
                    <tr><th colspan="2">الوصف</th></tr>
                    <tr><td colspan="2">${Utils.escapeHTML(behavior.description || '')}</td></tr>
                </table>
                ${behavior.photo ? `
                <div class="section-title">صورة التصرف:</div>
                <div style="text-align: center; margin: 20px 0;">
                    <img src="${behavior.photo}" alt="صورة التصرف" style="max-width: 100%; max-height: 400px; border: 1px solid #ddd; border-radius: 8px;">
                </div>
                ` : ''}
            `;

            const htmlContent = typeof FormHeader !== 'undefined' && FormHeader.generatePDFHTML
                ? FormHeader.generatePDFHTML(formCode, formTitle, content, false, true, { version: '1.0' }, behavior.createdAt, behavior.updatedAt)
                : `<html><body>${content}</body></html>`;

            const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const printWindow = window.open(url, '_blank');
            if (printWindow) {
                printWindow.onload = () => {
                    setTimeout(() => {
                        printWindow.print();
                        Loading.hide();
                    }, 500);
                };
            } else {
                Loading.hide();
                Notification.error('يرجى السماح بالنوافذ المنبثقة');
            }
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ في تصدير PDF: ' + error.message);
        }
    },

    async printReport(id) {
        await this.exportPDF(id);
    }
};

// ===== Chemical Safety Module (المواد الكيميائية) =====
// Export module to global scope
if (typeof window !== 'undefined') {
    window.BehaviorMonitoring = BehaviorMonitoring;
}