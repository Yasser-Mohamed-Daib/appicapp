/**
 * PeriodicInspections Module
 * تم استخراجه من app-modules.js
 */
// ===== PeriodicInspections Module =====
const PeriodicInspections = {
    state: {
        currentTab: 'overview',
        filters: {
            category: '',
            result: '',
            dateRange: {
                start: '',
                end: ''
            },
            inspector: ''
        },
        currentView: 'list', // list, form, edit
        currentEditId: null
    },

    async load() {
        const section = document.getElementById('periodic-inspections-section');
        if (!section) return;

        section.innerHTML = `
            <div class="section-header">
                <div class="flex items-center justify-between">
                    <div>
                        <h1 class="section-title">
                            <i class="fas fa-clipboard-check ml-3"></i>
                            الفحوصات الدورية
                        </h1>
                        <p class="section-subtitle">تسجيل ومتابعة الفحوصات الدورية للمعدات والمنشآت</p>
                    </div>
                    <div class="flex gap-2">
                        <button id="add-periodic-inspection-btn" class="btn-primary">
                            <i class="fas fa-plus ml-2"></i>
                            إضافة فحص دوري جديد
                        </button>
                    </div>
                </div>
            </div>
            <div class="mt-6">
                ${await this.renderContent()}
            </div>
        `;
        this.setupEventListeners();
    },

    async renderContent() {
        switch (this.state.currentView) {
            case 'form':
            case 'edit':
                return await this.renderForm();
            case 'list':
            default:
                return await this.renderList();
        }
    },

    async renderList() {
        const inspections = AppState.appData.periodicInspections || [];
        const filteredInspections = this.applyFilters(inspections);

        return `
            <div class="content-card">
                <div class="card-header">
                    <div class="flex items-center justify-between">
                        <h3 class="card-title">
                            <i class="fas fa-list ml-2"></i>
                            قائمة الفحوصات الدورية
                        </h3>
                        <div class="flex gap-2">
                            <button id="filter-periodic-inspections-btn" class="btn-secondary">
                                <i class="fas fa-filter ml-2"></i>
                                تصفية
                            </button>
                        </div>
                    </div>
                </div>
                <div class="card-body">
                    ${filteredInspections.length === 0 ? `
                        <div class="empty-state">
                            <i class="fas fa-clipboard-check text-4xl text-gray-300 mb-4"></i>
                            <p class="text-gray-500">لا توجد فحوصات دورية مسجلة</p>
                        </div>
                    ` : `
                        <div class="table-wrapper" style="overflow-x: auto;">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>رقم الفحص</th>
                                        <th>نوع الفحص</th>
                                        <th>الموقع/المعدة</th>
                                        <th>تاريخ الفحص</th>
                                        <th>المفتش</th>
                                        <th>النتيجة</th>
                                        <th>الإجراءات</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${filteredInspections.map(inspection => `
                                        <tr>
                                            <td class="font-mono font-semibold">${Utils.escapeHTML(inspection.inspectionNumber || inspection.id || '')}</td>
                                            <td>${Utils.escapeHTML(inspection.category || '')}</td>
                                            <td>${Utils.escapeHTML(inspection.location || inspection.equipment || '')}</td>
                                            <td>${inspection.inspectionDate ? Utils.formatDate(inspection.inspectionDate) : '-'}</td>
                                            <td>${Utils.escapeHTML(inspection.inspector || '')}</td>
                                            <td>
                                                <span class="badge badge-${inspection.result === 'مطابق' ? 'success' : inspection.result === 'غير مطابق' ? 'danger' : 'warning'}">
                                                    ${Utils.escapeHTML(inspection.result || '-')}
                                                </span>
                                            </td>
                                            <td>
                                                <div class="flex items-center gap-2">
                                                    <button onclick="PeriodicInspections.viewInspection('${inspection.id}')" class="btn-icon btn-icon-info" title="عرض">
                                                        <i class="fas fa-eye"></i>
                                                    </button>
                                                    <button onclick="PeriodicInspections.editInspection('${inspection.id}')" class="btn-icon btn-icon-primary" title="تعديل">
                                                        <i class="fas fa-edit"></i>
                                                    </button>
                                                    <button onclick="PeriodicInspections.deleteInspection('${inspection.id}')" class="btn-icon btn-icon-danger" title="حذف">
                                                        <i class="fas fa-trash"></i>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    `}
                </div>
            </div>
        `;
    },

    applyFilters(inspections) {
        let filtered = [...inspections];

        if (this.state.filters.category) {
            filtered = filtered.filter(i => i.category === this.state.filters.category);
        }

        if (this.state.filters.result) {
            filtered = filtered.filter(i => i.result === this.state.filters.result);
        }

        if (this.state.filters.inspector) {
            filtered = filtered.filter(i => i.inspector === this.state.filters.inspector);
        }

        if (this.state.filters.dateRange.start) {
            filtered = filtered.filter(i => {
                const date = new Date(i.inspectionDate);
                return date >= new Date(this.state.filters.dateRange.start);
            });
        }

        if (this.state.filters.dateRange.end) {
            filtered = filtered.filter(i => {
                const date = new Date(i.inspectionDate);
                return date <= new Date(this.state.filters.dateRange.end);
            });
        }

        return filtered;
    },

    setupEventListeners() {
        setTimeout(() => {
            const addBtn = document.getElementById('add-periodic-inspection-btn');
            if (addBtn) {
                addBtn.addEventListener('click', () => {
                    this.state.currentView = 'form';
                    this.state.currentEditId = null;
                    this.load();
                });
            }

            const filterBtn = document.getElementById('filter-periodic-inspections-btn');
            if (filterBtn) {
                filterBtn.addEventListener('click', () => this.showFilterModal());
            }
        }, 100);
    },

    async showFilterModal() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h2 class="modal-title">تصفية الفحوصات الدورية</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="filter-form" class="space-y-4">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">نوع الفحص</label>
                                <select id="filter-category" class="form-input">
                                    <option value="">الكل</option>
                                    <option value="معدات">معدات</option>
                                    <option value="منشآت">منشآت</option>
                                    <option value="أخرى">أخرى</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">النتيجة</label>
                                <select id="filter-result" class="form-input">
                                    <option value="">الكل</option>
                                    <option value="مطابق">مطابق</option>
                                    <option value="غير مطابق">غير مطابق</option>
                                    <option value="قيد المراجعة">قيد المراجعة</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">من تاريخ</label>
                                <input type="date" id="filter-date-start" class="form-input">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">إلى تاريخ</label>
                                <input type="date" id="filter-date-end" class="form-input">
                            </div>
                        </div>
                        <div class="flex items-center justify-end gap-4 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="button" class="btn-secondary" onclick="PeriodicInspections.clearFilters()">مسح التصفية</button>
                            <button type="submit" class="btn-primary">تطبيق التصفية</button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const form = modal.querySelector('#filter-form');
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.state.filters.category = document.getElementById('filter-category').value;
            this.state.filters.result = document.getElementById('filter-result').value;
            this.state.filters.dateRange.start = document.getElementById('filter-date-start').value;
            this.state.filters.dateRange.end = document.getElementById('filter-date-end').value;
            modal.remove();
            this.load();
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    clearFilters() {
        this.state.filters = {
            category: '',
            result: '',
            dateRange: {
                start: '',
                end: ''
            },
            inspector: ''
        };
        this.load();
    },

    async renderForm() {
        const inspection = this.state.currentEditId
            ? (AppState.appData.periodicInspections || []).find(i => i.id === this.state.currentEditId)
            : null;

        return `
            <div class="content-card">
                <div class="card-header">
                    <h3 class="card-title">
                        <i class="fas fa-${inspection ? 'edit' : 'plus'} ml-2"></i>
                        ${inspection ? 'تعديل فحص دوري' : 'إضافة فحص دوري جديد'}
                    </h3>
                </div>
                <div class="card-body">
                    <form id="periodic-inspection-form" class="space-y-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">نوع الفحص *</label>
                                <select id="inspection-category" required class="form-input">
                                    <option value="">اختر النوع</option>
                                    <option value="معدات" ${inspection?.category === 'معدات' ? 'selected' : ''}>معدات</option>
                                    <option value="منشآت" ${inspection?.category === 'منشآت' ? 'selected' : ''}>منشآت</option>
                                    <option value="أخرى" ${inspection?.category === 'أخرى' ? 'selected' : ''}>أخرى</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ الفحص *</label>
                                <input type="date" id="inspection-date" required class="form-input"
                                    value="${inspection?.inspectionDate ? new Date(inspection.inspectionDate).toISOString().slice(0, 10) : ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الموقع/المعدة *</label>
                                <input type="text" id="inspection-location" required class="form-input"
                                    value="${Utils.escapeHTML(inspection?.location || inspection?.equipment || '')}"
                                    placeholder="أدخل الموقع أو المعدة">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">المفتش *</label>
                                <input type="text" id="inspection-inspector" required class="form-input"
                                    value="${Utils.escapeHTML(inspection?.inspector || '')}"
                                    placeholder="اسم المفتش">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">النتيجة *</label>
                                <select id="inspection-result" required class="form-input">
                                    <option value="">اختر النتيجة</option>
                                    <option value="مطابق" ${inspection?.result === 'مطابق' ? 'selected' : ''}>مطابق</option>
                                    <option value="غير مطابق" ${inspection?.result === 'غير مطابق' ? 'selected' : ''}>غير مطابق</option>
                                    <option value="قيد المراجعة" ${inspection?.result === 'قيد المراجعة' ? 'selected' : ''}>قيد المراجعة</option>
                                </select>
                            </div>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">ملاحظات</label>
                            <textarea id="inspection-notes" class="form-input" rows="4"
                                placeholder="ملاحظات إضافية">${Utils.escapeHTML(inspection?.notes || '')}</textarea>
                        </div>
                        <div class="flex items-center justify-end gap-4 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="PeriodicInspections.cancelForm()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>
                                ${inspection ? 'حفظ التعديلات' : 'حفظ الفحص'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
    },

    cancelForm() {
        this.state.currentView = 'list';
        this.state.currentEditId = null;
        this.load();
    },

    async viewInspection(id) {
        const inspection = (AppState.appData.periodicInspections || []).find(i => i.id === id);
        if (!inspection) return;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل الفحص الدوري</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="text-sm font-semibold text-gray-600">رقم الفحص:</label>
                                <p class="text-gray-800 font-mono font-semibold">${Utils.escapeHTML(inspection.inspectionNumber || inspection.id || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">نوع الفحص:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(inspection.category || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الموقع/المعدة:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(inspection.location || inspection.equipment || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">تاريخ الفحص:</label>
                                <p class="text-gray-800">${inspection.inspectionDate ? Utils.formatDate(inspection.inspectionDate) : '-'}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">المفتش:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(inspection.inspector || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">النتيجة:</label>
                                <span class="badge badge-${inspection.result === 'مطابق' ? 'success' : inspection.result === 'غير مطابق' ? 'danger' : 'warning'}">
                                    ${Utils.escapeHTML(inspection.result || '-')}
                                </span>
                            </div>
                        </div>
                        ${inspection.notes ? `
                            <div>
                                <label class="text-sm font-semibold text-gray-600">ملاحظات:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(inspection.notes)}</p>
                            </div>
                        ` : ''}
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-primary" onclick="PeriodicInspections.editInspection('${id}'); this.closest('.modal-overlay').remove();">
                        <i class="fas fa-edit ml-2"></i>تعديل
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async editInspection(id) {
        this.state.currentView = 'edit';
        this.state.currentEditId = id;
        this.load();
    },

    async deleteInspection(id) {
        if (!confirm('هل أنت متأكد من حذف هذا الفحص الدوري؟')) return;

        const inspections = AppState.appData.periodicInspections || [];
        const index = inspections.findIndex(i => i.id === id);
        if (index !== -1) {
            inspections.splice(index, 1);
            if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                window.DataManager.save();
            }
            Notification.success('تم حذف الفحص الدوري بنجاح');
            this.load();
        }
    }
};

// Bind methods to maintain 'this' context
Object.keys(PeriodicInspections).forEach(key => {
    if (typeof PeriodicInspections[key] === 'function') {
        PeriodicInspections[key] = PeriodicInspections[key].bind(PeriodicInspections);
    }
});

if (typeof window !== 'undefined') {
    window.PeriodicInspections = PeriodicInspections;
}

