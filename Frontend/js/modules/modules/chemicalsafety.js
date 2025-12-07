/**
 * ChemicalSafety Module
 * ØªÙ… Ø§Ø³ØªØ®Ø±Ø§Ø¬Ù‡ Ù…Ù† app-modules.js
 */
// ===== Chemical Safety Module (المواد الكيميائية) =====
const ChemicalSafety = {
    async load() {
        const section = document.getElementById('chemical-safety-section');
        if (!section) return;

        section.innerHTML = `
            <div class="section-header">
                <div class="flex items-center justify-between">
                    <div>
                        <h1 class="section-title">
                            <i class="fas fa-flask ml-3"></i>
                            تدريبات السلامة للمواد الكيميائية
                        </h1>
                        <p class="section-subtitle">إدارة تدريبات السلامة الخاصة بالمواد الكيميائية</p>
                    </div>
                    <button id="add-chemical-btn" class="btn-primary">
                        <i class="fas fa-plus ml-2"></i>
                        إضافة تدريب جديد
                    </button>
                </div>
            </div>
            <div id="chemical-content" class="mt-6">
                ${await this.renderList()}
            </div>
        `;
        this.setupEventListeners();
        this.loadChemicalList();
    },

    async renderList() {
        return `
            <div class="content-card">
                <div class="card-header">
                    <h2 class="card-title"><i class="fas fa-list ml-2"></i>قائمة التدريبات</h2>
                </div>
                <div class="card-body">
                    <div id="chemical-table-container">
                        <div class="empty-state">
                            <p class="text-gray-500">لا توجد تدريبات مسجلة</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    async loadChemicalList() {
        const container = document.getElementById('chemical-table-container');
        if (!container) return;

        const chemicals = AppState.appData.chemicalSafety || [];

        if (chemicals.length === 0) {
            container.innerHTML = '<div class="empty-state"><p class="text-gray-500">لا توجد تدريبات مسجلة</p></div>';
            return;
        }

        container.innerHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>كود ISO</th>
                        <th>اسم المادة</th>
                        <th>المدرب</th>
                        <th>التاريخ</th>
                        <th>الحالة</th>
                        <th>الإجراءات</th>
                    </tr>
                </thead>
                <tbody>
                    ${chemicals.map(c => `
                        <tr>
                            <td>${Utils.escapeHTML(c.isoCode || '')}</td>
                            <td>${Utils.escapeHTML(c.chemicalName || '')}</td>
                            <td>${Utils.escapeHTML(c.trainer || '')}</td>
                            <td>${c.date ? Utils.formatDate(c.date) : '-'}</td>
                            <td><span class="badge badge-${c.status === 'مكتمل' ? 'success' : 'warning'}">${c.status || '-'}</span></td>
                            <td>
                                <button onclick="ChemicalSafety.viewChemical('${c.id}')" class="btn-icon btn-icon-primary">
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
            const addBtn = document.getElementById('add-chemical-btn');
            if (addBtn) addBtn.addEventListener('click', () => this.showForm());
        }, 100);
    },

    async showForm(data = null) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">${data ? 'تعديل التدريب' : 'إضافة تدريب جديد'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="chemical-form" class="space-y-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">اسم المادة الكيميائية *</label>
                            <input type="text" id="chemical-name" required class="form-input" 
                                value="${Utils.escapeHTML(data?.chemicalName || '')}" placeholder="اسم المادة">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">المدرب *</label>
                            <input type="text" id="chemical-trainer" required class="form-input" 
                                value="${Utils.escapeHTML(data?.trainer || '')}" placeholder="اسم المدرب">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">التاريخ *</label>
                            <input type="date" id="chemical-date" required class="form-input" 
                                value="${data?.date ? new Date(data.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]}">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الحالة *</label>
                            <select id="chemical-status" required class="form-input">
                                <option value="">اختر الحالة</option>
                                <option value="قيد التنيذ" ${data?.status === 'قيد التنيذ' ? 'selected' : ''}>قيد التنيذ</option>
                                <option value="مكتمل" ${data?.status === 'مكتمل' ? 'selected' : ''}>مكتمل</option>
                                <option value="ملغي" ${data?.status === 'ملغي' ? 'selected' : ''}>ملغي</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الوصف</label>
                            <textarea id="chemical-description" class="form-input" rows="4" 
                                placeholder="وصف التدريب">${Utils.escapeHTML(data?.description || '')}</textarea>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-link ml-2"></i>
                                رابط إرسال للموردين
                            </label>
                            <div class="flex gap-2">
                                <input type="url" id="chemical-supplier-link" class="form-input flex-1"
                                    value="${Utils.escapeHTML(data?.supplierLink || '')}" 
                                    placeholder="https://example.com/supplier-form">
                                <button type="button" id="generate-supplier-link-btn" class="btn-secondary">
                                    <i class="fas fa-magic ml-2"></i>إنشاء رابط
                                </button>
                            </div>
                            <p class="text-xs text-gray-500 mt-1">
                                <i class="fas fa-info-circle ml-1"></i>
                                يمكن إرسال هذا الرابط للموردين قبل عملية الشراء لرع بيانات المادة الكيميائية
                            </p>
                            ${data?.supplierLink ? `
                                <div class="mt-2 p-2 bg-blue-50 border border-blue-200 rounded">
                                    <a href="${Utils.escapeHTML(data.supplierLink)}" target="_blank" 
                                       class="text-blue-600 hover:text-blue-800 flex items-center gap-2">
                                        <i class="fas fa-external-link-alt"></i>
                                        تحقق رابط المورد
                                    </a>
                                </div>
                            ` : ''}
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                    <button type="button" id="save-chemical-btn" class="btn-primary">حفظ</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        // Generate supplier link
        const generateBtn = document.getElementById('generate-supplier-link-btn');
        if (generateBtn) {
            generateBtn.addEventListener('click', () => {
                const chemicalName = document.getElementById('chemical-name').value.trim();
                if (!chemicalName) {
                    Notification.error('يرجى إدخال اسم المادة الكيميائية أولاً');
                    return;
                }
                const baseUrl = window.location.origin;
                const link = `${baseUrl}/supplier-form?chemical=${encodeURIComponent(chemicalName)}&id=${data?.id || Utils.generateId('CHEM')}`;
                document.getElementById('chemical-supplier-link').value = link;
                Notification.success('تم إنشاء رابط المورد بنجاح');
            });
        }

        const saveBtn = modal.querySelector('#save-chemical-btn');
        const form = modal.querySelector('#chemical-form');
        saveBtn.addEventListener('click', () => this.handleSubmit(form, data?.id, modal));

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async handleSubmit(form, editId = null, modal) {
        const formData = {
            id: editId || Utils.generateId('CHEM'),
            isoCode: generateISOCode('CHEM', AppState.appData.chemicalSafety),
            chemicalName: document.getElementById('chemical-name').value.trim(),
            trainer: document.getElementById('chemical-trainer').value.trim(),
            date: new Date(document.getElementById('chemical-date').value).toISOString(),
            status: document.getElementById('chemical-status').value,
            description: document.getElementById('chemical-description').value.trim(),
            supplierLink: document.getElementById('chemical-supplier-link').value.trim(),
            createdAt: editId ? AppState.appData.chemicalSafety.find(c => c.id === editId)?.createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        Loading.show();
        try {
            if (editId) {
                const index = AppState.appData.chemicalSafety.findIndex(c => c.id === editId);
                if (index !== -1) AppState.appData.chemicalSafety[index] = formData;
                Notification.success('تم تحديث التدريب بنجاح');
            } else {
                AppState.appData.chemicalSafety.push(formData);
                Notification.success('تم إضافة التدريب بنجاح');
            }

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }

            // حفظ تلقائي في Google Sheets
            await GoogleIntegration.autoSave('ChemicalSafety', AppState.appData.chemicalSafety);

            Loading.hide();
            modal.remove();
            this.loadChemicalList();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async viewChemical(id) {
        const chemical = AppState.appData.chemicalSafety.find(c => c.id === id);
        if (!chemical) {
            Notification.error('التدريب غير موجود');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل التدريب</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-3">
                        <div><strong>كود ISO:</strong> ${Utils.escapeHTML(chemical.isoCode || '')}</div>
                        <div><strong>اسم المادة:</strong> ${Utils.escapeHTML(chemical.chemicalName || '')}</div>
                        <div><strong>المدرب:</strong> ${Utils.escapeHTML(chemical.trainer || '')}</div>
                        <div><strong>التاريخ:</strong> ${Utils.formatDate(chemical.date)}</div>
                        <div><strong>الحالة:</strong> ${Utils.escapeHTML(chemical.status || '')}</div>
                        <div><strong>الوصف:</strong><br>${Utils.escapeHTML(chemical.description || '')}</div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button type="button" onclick="ChemicalSafety.showForm(${JSON.stringify(chemical).replace(/"/g, '&quot;')}); this.closest('.modal-overlay').remove();" class="btn-primary">تعديل</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    }
};

// ===== Daily Observations Module (الملاحظات اليومية) =====
// Export module to global scope
if (typeof window !== 'undefined') {
    window.ChemicalSafety = ChemicalSafety;
}