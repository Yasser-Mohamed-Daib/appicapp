/**
 * Employees Module
 * ØªÙ… Ø§Ø³ØªØ®Ø±Ø§Ø¬Ù‡ Ù…Ù† app-modules.js
 */
// ===== Employees Module (قاعدة بيانات الموظين) =====
const Employees = {
    async load() {
        const section = document.getElementById('employees-section');
        if (!section) {
            Utils.safeError(' قسم employees-section غير موجود!');
            return;
        }
        Utils.safeLog('✅ مديول Employees يكتب ي قسم: employees-section');

        section.innerHTML = `
            <div class="section-header">
                <div class="flex items-center justify-between">
                    <div>
                        <h1 class="section-title">
                            <i class="fas fa-user-tie ml-3"></i>
                            قاعدة بيانات الموظفين
                        </h1>
                        <p class="section-subtitle">إدارة بيانات الموظفين مع إمكانية استيراد من Excel</p>
                    </div>
                    <div class="flex gap-2">
                        <button id="import-employees-excel-btn" class="btn-secondary">
                            <i class="fas fa-file-excel ml-2"></i>
                            استيراد من Excel
                        </button>
                        <button id="add-employee-btn" class="btn-primary">
                            <i class="fas fa-plus ml-2"></i>
                            إضافة موظف جديد
                        </button>
                    </div>
                </div>
            </div>
            <div id="employees-content" class="mt-6">
                ${await this.renderList()}
            </div>
        `;
        this.setupEventListeners();
        this.loadEmployeesList();
    },

    async renderList() {
        return `
            <div class="content-card">
                <div class="card-header">
                    <div class="flex items-center justify-between">
                        <h2 class="card-title">
                            <i class="fas fa-list ml-2"></i>
                            قائمة الموظفين
                        </h2>
                        <div class="flex items-center gap-4">
                            <input 
                                type="text" 
                                id="employees-search" 
                                class="form-input" 
                                style="max-width: 300px;"
                                placeholder="البحث..."
                            >
                        </div>
                    </div>
                </div>
                <div class="card-body">
                    <div id="employees-table-container">
                        <div class="empty-state">
                            <i class="fas fa-spinner fa-spin text-4xl text-gray-300 mb-4"></i>
                            <p class="text-gray-500">جاري التحميل...</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    async loadEmployeesList() {
        const container = document.getElementById('employees-table-container');
        if (!container) return;

        const employees = AppState.appData.employees || [];

        if (employees.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-user-tie text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">لا يوجد موظفين مسجلين</p>
                    <button id="add-employee-empty-btn" class="btn-primary mt-4">
                        <i class="fas fa-plus ml-2"></i>
                        إضافة موظف جديد
                    </button>
                </div>
            `;
            return;
        }

        const tableHTML = `
            <div class="table-wrapper" style="overflow-x: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>الصورة</th>
                            <th>الاسم</th>
                            <th>الرقم الوظيفي</th>
                            <th>القسم</th>
                            <th>المنصب</th>
                            <th>البريد الإلكتروني</th>
                            <th>الهاتف</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${employees.map(employee => `
                            <tr>
                                <td>
                                    ${employee.photo ? `<img src="${employee.photo}" alt="${Utils.escapeHTML(employee.name || '')}" class="w-12 h-12 rounded-full object-cover">` : `<div class="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center"><i class="fas fa-user text-gray-400"></i></div>`}
                                </td>
                                <td>${Utils.escapeHTML(employee.name || '')}</td>
                                <td>${Utils.escapeHTML(employee.employeeNumber || '')}</td>
                                <td>${Utils.escapeHTML(employee.department || '')}</td>
                                <td>${Utils.escapeHTML(employee.position || '')}</td>
                                <td>${Utils.escapeHTML(employee.email || '')}</td>
                                <td>${Utils.escapeHTML(employee.phone || '')}</td>
                                <td>
                                    <div class="flex items-center gap-2">
                                        <button onclick="Employees.viewEmployee('${employee.id}')" class="btn-icon btn-icon-info" title="عرض">
                                            <i class="fas fa-eye"></i>
                                        </button>
                                        <button onclick="Employees.editEmployee('${employee.id}')" class="btn-icon btn-icon-primary" title="تعديل">
                                            <i class="fas fa-edit"></i>
                                        </button>
                                        <button onclick="Employees.deleteEmployee('${employee.id}')" class="btn-icon btn-icon-danger" title="حذف">
                                            <i class="fas fa-trash"></i>
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
        container.innerHTML = tableHTML;
    },

    setupEventListeners() {
        setTimeout(() => {
            const addBtn = document.getElementById('add-employee-btn');
            const addEmptyBtn = document.getElementById('add-employee-empty-btn');
            const importBtn = document.getElementById('import-employees-excel-btn');

            if (addBtn) addBtn.addEventListener('click', () => this.showForm());
            if (addEmptyBtn) addEmptyBtn.addEventListener('click', () => this.showForm());
            if (importBtn) importBtn.addEventListener('click', () => this.showImportExcel());

            const searchInput = document.getElementById('employees-search');
            if (searchInput) {
                searchInput.addEventListener('input', (e) => this.filterEmployees(e.target.value));
            }

            const form = document.getElementById('employee-form');
            if (form) form.addEventListener('submit', (e) => this.handleSubmit(e));
            const cancelBtn = document.getElementById('cancel-employee-btn');
            if (cancelBtn) cancelBtn.addEventListener('click', () => this.showList());

            this.setupPhotoPreview();
        }, 100);
    },

    setupPhotoPreview() {
        const photoInput = document.getElementById('employee-photo-input');
        const preview = document.getElementById('employee-photo-preview');
        const icon = document.getElementById('employee-photo-icon');

        if (photoInput && preview && icon) {
            photoInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (file) {
                    const reader = new FileReader();
                    reader.onload = (e) => {
                        preview.src = e.target.result;
                        preview.style.display = 'block';
                        icon.style.display = 'none';
                    };
                    reader.readAsDataURL(file);
                }
            });
        }
    },

    currentEditId: null,

    async showForm(employeeData = null) {
        this.currentEditId = employeeData?.id || null;
        const content = document.getElementById('employees-content');
        if (!content) return;

        content.innerHTML = await this.renderForm(employeeData);
        this.setupEventListeners();
    },

    async renderForm(employeeData = null) {
        const isEdit = !!employeeData;
        return `
            <div class="content-card">
                <div class="card-header">
                    <h2 class="card-title">
                        <i class="fas fa-${isEdit ? 'edit' : 'user-plus'} ml-2"></i>
                        ${isEdit ? 'تعديل موظف' : 'إضافة موظف جديد'}
                    </h2>
                </div>
                <div class="card-body">
                    <form id="employee-form" class="space-y-6">
                        <div class="grid grid-cols-2 gap-6">
                            <div class="col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-image ml-2"></i>
                                    صورة الموظف
                                </label>
                                <div class="flex items-center gap-4">
                                    <div class="w-32 h-32 rounded-full border-2 border-gray-300 overflow-hidden bg-gray-100 flex items-center justify-center">
                                        <img id="employee-photo-preview" src="${employeeData?.photo || ''}" alt="صورة الموظف" style="width: 100%; height: 100%; object-fit: cover; display: ${employeeData?.photo ? 'block' : 'none'};">
                                        <i id="employee-photo-icon" class="fas fa-user text-4xl text-gray-400" style="display: ${employeeData?.photo ? 'none' : 'block'}"></i>
                                    </div>
                                    <div class="flex-1">
                                        <input 
                                            type="file" 
                                            id="employee-photo-input" 
                                            accept="image/*"
                                            class="form-input"
                                        >
                                        <p class="text-xs text-gray-500 mt-1">يجب أن تكون صورة مربعة بحجم لا يتجاوز 2MB</p>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الاسم الكامل *</label>
                                <input type="text" id="employee-name" required class="form-input" value="${employeeData?.name || ''}" placeholder="الاسم الكامل">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الكود الوظيفي (ID SAP) *</label>
                                <input type="text" id="employee-sap-id" required class="form-input" value="${employeeData?.sapId || employeeData?.employeeNumber || ''}" placeholder="ID SAP">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الرقم الوظيفي *</label>
                                <input type="text" id="employee-number" required class="form-input" value="${employeeData?.employeeNumber || ''}" placeholder="الرقم الوظيفي">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ التعيين *</label>
                                <input type="date" id="employee-hire-date" required class="form-input" value="${employeeData?.hireDate ? new Date(employeeData.hireDate).toISOString().split('T')[0] : ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ الميلاد</label>
                                <input type="date" id="employee-birth-date" class="form-input" value="${employeeData?.birthDate ? new Date(employeeData.birthDate).toISOString().split('T')[0] : ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">القسم *</label>
                                <input type="text" id="employee-department" required class="form-input" value="${employeeData?.department || ''}" placeholder="القسم">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">المنصب (Job) *</label>
                                <input type="text" id="employee-position" required class="form-input" value="${employeeData?.position || ''}" placeholder="المنصب">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الرع (Branch)</label>
                                <input type="text" id="employee-branch" class="form-input" value="${employeeData?.branch || ''}" placeholder="الرع">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الموقع (Location)</label>
                                <input type="text" id="employee-location" class="form-input" value="${employeeData?.location || ''}" placeholder="الموقع">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الجنس (Gender)</label>
                                <select id="employee-gender" class="form-input">
                                    <option value="">اختر الجنس</option>
                                    <option value="ذكر" ${employeeData?.gender === 'ذكر' ? 'selected' : ''}>ذكر</option>
                                    <option value="أنثى" ${employeeData?.gender === 'أنثى' ? 'selected' : ''}>أنثى</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">رقم البطاقة القومية</label>
                                <input type="text" id="employee-national-id" class="form-input" value="${employeeData?.nationalId || ''}" placeholder="رقم البطاقة القومية">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">البريد الإلكتروني</label>
                                <input type="email" id="employee-email" class="form-input" value="${employeeData?.email || ''}" placeholder="البريد الإلكتروني">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الهاتف</label>
                                <input type="tel" id="employee-phone" class="form-input" value="${employeeData?.phone || ''}" placeholder="رقم الهاتف">
                            </div>
                        </div>
                        <div class="flex items-center justify-end gap-4 pt-4 border-t">
                            <button type="button" id="cancel-employee-btn" class="btn-secondary">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>${isEdit ? 'حفظ التعديلات' : 'إضافة الموظف'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
    },

    async showImportExcel() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px;">
                <div class="modal-header">
                    <h2 class="modal-title"><i class="fas fa-file-excel ml-2"></i>استيراد الموظفين من مل Excel</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-4">
                        <div class="bg-blue-50 border border-blue-200 rounded p-4">
                            <p class="text-sm text-blue-800 mb-2"><strong>ملاحظة مهمة:</strong></p>
                            <p class="text-sm text-blue-700 mb-2">يجب أن يحتوي مل Excel على الأعمدة التالية:</p>
                            <ul class="text-sm text-blue-700 list-disc mr-6 mt-2 space-y-1">
                                <li><strong>ID SAP</strong> أو <strong>رقم SAP</strong> - الكود الوظيفي</li>
                                <li><strong>اسم الموظف</strong> أو <strong>Employee Name</strong> - إلزامي</li>
                                <li><strong>تاريخ التعيين</strong> أو <strong>تاريخ التعيين</strong></li>
                                <li><strong>Job</strong> أو <strong>المنصب</strong></li>
                                <li><strong>Department</strong> أو <strong>القسم</strong></li>
                                <li><strong>Branch</strong> أو <strong>الرع</strong></li>
                                <li><strong>Location</strong> أو <strong>الموقع</strong></li>
                                <li><strong>Gender</strong> أو <strong>الجنس</strong></li>
                                <li><strong>رقم البطاقة القومى</strong> أو <strong>National ID</strong></li>
                                <li><strong>تاريخ الميلاد</strong> أو <strong>Date of Birth</strong></li>
                            </ul>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-file-excel ml-2"></i>
                                اختر مل Excel (.xlsx, .xls)
                            </label>
                            <input type="file" id="employee-excel-file-input" accept=".xlsx,.xls" class="form-input">
                        </div>
                        <div id="employee-import-preview" class="hidden">
                            <h3 class="text-sm font-semibold mb-2">معاينة البيانات (أول 5 صورة):</h3>
                            <div class="max-h-60 overflow-auto border rounded">
                                <table class="data-table text-xs">
                                    <thead id="employee-preview-head"></thead>
                                    <tbody id="employee-preview-body"></tbody>
                                </table>
                            </div>
                            <p id="employee-preview-count" class="text-sm text-gray-600 mt-2"></p>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                    <button type="button" id="employee-import-confirm-btn" class="btn-primary" disabled>
                        <i class="fas fa-check ml-2"></i>
                        تأكيد الاستيراد
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const fileInput = document.getElementById('employee-excel-file-input');
        const preview = document.getElementById('employee-import-preview');
        const confirmBtn = document.getElementById('employee-import-confirm-btn');
        let importedData = [];

        fileInput.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;

            Loading.show();
            try {
                // قراءة مل Excel باستخدام SheetJS
                const buffer = await file.arrayBuffer();
                const workbook = XLSX.read(buffer, { type: 'array' });
                const sheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[sheetName];
                const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

                if (data.length < 2) {
                    Notification.error('الملف فارغ أو غير صحيح');
                    Loading.hide();
                    return;
                }

                const headers = data[0].map(h => String(h || '').trim());
                importedData = data.slice(1).map(row => {
                    const obj = {};
                    headers.forEach((header, index) => {
                        obj[header] = row[index] || '';
                    });
                    return obj;
                }).filter(row => row[headers[0]]); // تصفية الصور الفارغة

                // عرض المعاينة
                const previewHead = document.getElementById('employee-preview-head');
                const previewBody = document.getElementById('employee-preview-body');
                const previewCount = document.getElementById('employee-preview-count');

                previewHead.innerHTML = `<tr>${headers.map(h => `<th>${Utils.escapeHTML(h)}</th>`).join('')}</tr>`;
                previewBody.innerHTML = importedData.slice(0, 5).map(row =>
                    `<tr>${headers.map(h => `<td>${Utils.escapeHTML(String(row[h] || ''))}</td>`).join('')}</tr>`
                ).join('');

                previewCount.textContent = `إجمالي الصور: ${importedData.length}`;
                preview.classList.remove('hidden');
                confirmBtn.disabled = false;

                Loading.hide();
            } catch (error) {
                Loading.hide();
                Notification.error('فشل قراءة الملف: ' + error.message);
            }
        });

        confirmBtn.addEventListener('click', async () => {
            if (importedData.length === 0) return;

            Loading.show();
            try {
                let successCount = 0;
                let errorCount = 0;

                importedData.forEach(row => {
                    try {
                        // محاولة العثور على البيانات في أي عمود ممكن
                        const name = row['اسم الموظ'] || row['Employee Name'] || row['Name'] || row['name'] || '';
                        const sapId = row['ID SAP'] || row['SAP ID'] || row['sap_id'] || '';
                        const hireDate = row['تاريخ التعيين'] || row['Hire Date'] || row['hire_date'] || '';
                        const job = row['Job'] || row['job'] || row['المنصب'] || '';
                        const dept = row['Department'] || row['department'] || row['القسم'] || '';
                        const branch = row['Branch'] || row['branch'] || row['الرع'] || '';
                        const location = row['Location'] || row['location'] || row['الموقع'] || '';
                        const gender = row['Gender'] || row['gender'] || row['الجنس'] || '';
                        const nationalId = row['رقم البطاقة القومى'] || row['National ID'] || row['national_id'] || '';
                        const birthDate = row['تاريخ الميلاد'] || row['Date of Birth'] || row['birth_date'] || '';
                        const email = row['Email'] || row['email'] || row['البريد الإلكتروني'] || '';
                        const phone = row['Phone'] || row['phone'] || row['الهات'] || '';

                        if (!name && !sapId) {
                            errorCount++;
                            return;
                        }

                        // التحقق من عدم وجود الموظف مسبقاً
                        const existing = AppState.appData.employees.find(e =>
                            (e.employeeNumber && e.employeeNumber === String(sapId)) ||
                            (e.name && e.name.toLowerCase() === String(name).toLowerCase())
                        );

                        if (!existing) {
                            const employee = {
                                id: Utils.generateId('EMPLOYEE'),
                                name: String(name).trim(),
                                employeeNumber: String(sapId).trim() || Utils.generateId('EMP'),
                                sapId: String(sapId).trim(),
                                hireDate: hireDate ? new Date(hireDate).toISOString() : new Date().toISOString(),
                                position: String(job).trim(),
                                department: String(dept).trim(),
                                branch: String(branch).trim(),
                                location: String(location).trim(),
                                gender: String(gender).trim(),
                                nationalId: String(nationalId).trim(),
                                birthDate: birthDate ? new Date(birthDate).toISOString() : '',
                                email: String(email).trim(),
                                phone: String(phone).trim(),
                                photo: '',
                                createdAt: new Date().toISOString(),
                                updatedAt: new Date().toISOString()
                            };

                            AppState.appData.employees.push(employee);
                            successCount++;
                        } else {
                            errorCount++;
                        }
                    } catch (err) {
                        errorCount++;
                    }
                });

                // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
                await GoogleIntegration.autoSave('Employees', AppState.appData.employees);

                Loading.hide();
                Notification.success(`تم استيراد ${successCount} موظف${errorCount > 0 ? ` (فشل ${errorCount} موظفين)` : ''}`);
                modal.remove();
                this.loadEmployeesList();
            } catch (error) {
                Loading.hide();
                Notification.error('فشل الاستيراد: ' + error.message);
            }
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async handleSubmit(e) {
        e.preventDefault();

        const employeeData = this.currentEditId ? AppState.appData.employees.find(e => e.id === this.currentEditId) : null;

        let photoBase64 = employeeData?.photo || '';
        const photoInput = document.getElementById('employee-photo-input');
        if (photoInput && photoInput.files.length > 0) {
            const file = photoInput.files[0];
            if (file.size > 2 * 1024 * 1024) {
                Notification.error('حجم الصورة كبير جداً. الحد الأقصى هو 2MB');
                return;
            }
            photoBase64 = await this.convertImageToBase64(file);
        }

        const formData = {
            id: this.currentEditId || Utils.generateId('EMPLOYEE'),
            name: document.getElementById('employee-name').value.trim(),
            employeeNumber: document.getElementById('employee-number').value.trim(),
            sapId: document.getElementById('employee-sap-id').value.trim(),
            hireDate: document.getElementById('employee-hire-date').value ? new Date(document.getElementById('employee-hire-date').value).toISOString() : new Date().toISOString(),
            birthDate: document.getElementById('employee-birth-date').value ? new Date(document.getElementById('employee-birth-date').value).toISOString() : '',
            department: document.getElementById('employee-department').value.trim(),
            position: document.getElementById('employee-position').value.trim(),
            branch: document.getElementById('employee-branch').value.trim(),
            location: document.getElementById('employee-location').value.trim(),
            gender: document.getElementById('employee-gender').value,
            nationalId: document.getElementById('employee-national-id').value.trim(),
            email: document.getElementById('employee-email').value.trim(),
            phone: document.getElementById('employee-phone').value.trim(),
            photo: photoBase64,
            createdAt: this.currentEditId ? employeeData?.createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        if (!formData.name || !formData.sapId || !formData.employeeNumber || !formData.department || !formData.position) {
            Notification.error('يرجى ملء جميع الحقول المطلوبة (الاسم، الكود الوظيفي، الرقم الوظيفي، القسم، المنصب)');
            return;
        }

        Loading.show();
        try {
            if (this.currentEditId) {
                const index = AppState.appData.employees.findIndex(e => e.id === this.currentEditId);
                if (index !== -1) AppState.appData.employees[index] = formData;
                Notification.success('تم تحديث الموظف بنجاح');
            } else {
                AppState.appData.employees.push(formData);
                Notification.success('تم إضافة الموظف بنجاح');
            }

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            // حفظ تلقائي في Google Sheets
            await GoogleIntegration.autoSave('Employees', AppState.appData.employees);

            Loading.hide();
            this.showList();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async convertImageToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    },

    async showList() {
        this.currentEditId = null;
        const content = document.getElementById('employees-content');
        if (content) {
            content.innerHTML = await this.renderList();
            this.setupEventListeners();
            this.loadEmployeesList();
        }
    },

    async editEmployee(id) {
        const employee = AppState.appData.employees.find(e => e.id === id);
        if (employee) await this.showForm(employee);
    },

    async viewEmployee(id) {
        const employee = AppState.appData.employees.find(e => e.id === id);
        if (!employee) return;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل الموظف</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-4">
                        <div class="text-center mb-4">
                            ${employee.photo ? `<img src="${employee.photo}" alt="${Utils.escapeHTML(employee.name || '')}" class="w-32 h-32 rounded-full object-cover mx-auto border-4 border-gray-200">` : `<div class="w-32 h-32 rounded-full bg-gray-200 flex items-center justify-center mx-auto"><i class="fas fa-user text-5xl text-gray-400"></i></div>`}
                        </div>
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الاسم الكامل:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(employee.name || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الرقم الوظيفي:</label>
                                <p class="text-gray-800 font-mono">${Utils.escapeHTML(employee.employeeNumber || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">القسم:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(employee.department || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">المنصب:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(employee.position || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">البريد الإلكتروني:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(employee.email || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الهاتف:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(employee.phone || '')}</p>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-primary" onclick="Employees.editEmployee('${employee.id}'); this.closest('.modal-overlay').remove();">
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

    async deleteEmployee(id) {
        if (!confirm('هل أنت متأكد من حذف هذا الموظف؟')) return;
        Loading.show();
        try {
            AppState.appData.employees = (AppState.appData.employees || []).filter(e => e.id !== id);
            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            // حفظ تلقائي في Google Sheets
            await GoogleIntegration.autoSave('Employees', AppState.appData.employees);
            Loading.hide();
            Notification.success('تم حذف الموظف بنجاح');
            this.loadEmployeesList();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    filterEmployees(searchTerm = '') {
        const employees = AppState.appData.employees || [];
        let filtered = employees;

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(employee =>
                employee.name?.toLowerCase().includes(term) ||
                String(employee.employeeNumber || '').toLowerCase().includes(term) ||
                employee.department?.toLowerCase().includes(term) ||
                employee.position?.toLowerCase().includes(term) ||
                employee.email?.toLowerCase().includes(term)
            );
        }

        const tbody = document.querySelector('#employees-table-container tbody');
        if (tbody) {
            tbody.innerHTML = filtered.length === 0 ?
                '<tr><td colspan="8" class="text-center text-gray-500 py-8">لا توجد نتائج</td></tr>' :
                filtered.map(employee => `
                    <tr>
                        <td>
                            ${employee.photo ? `<img src="${employee.photo}" alt="${Utils.escapeHTML(employee.name || '')}" class="w-12 h-12 rounded-full object-cover">` : `<div class="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center"><i class="fas fa-user text-gray-400"></i></div>`}
                        </td>
                        <td>${Utils.escapeHTML(employee.name || '')}</td>
                        <td>${Utils.escapeHTML(employee.employeeNumber || '')}</td>
                        <td>${Utils.escapeHTML(employee.department || '')}</td>
                        <td>${Utils.escapeHTML(employee.position || '')}</td>
                        <td>${Utils.escapeHTML(employee.email || '')}</td>
                        <td>${Utils.escapeHTML(employee.phone || '')}</td>
                        <td>
                            <div class="flex items-center gap-2">
                                <button onclick="Employees.viewEmployee('${employee.id}')" class="btn-icon btn-icon-info">
                                    <i class="fas fa-eye"></i>
                                </button>
                                <button onclick="Employees.editEmployee('${employee.id}')" class="btn-icon btn-icon-primary">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button onclick="Employees.deleteEmployee('${employee.id}')" class="btn-icon btn-icon-danger">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        </td>
                    </tr>
                `).join('');
        }
    }
};

// دالة مساعدة لتوليد كود ISO للنماذج
function generateISOCode(prefix, dataArray) {
    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, '0');
    const count = (dataArray || []).length + 1;
    return `${prefix}-${year}${month}-${String(count).padStart(4, '0')}`;
}

// ===== Behavior Monitoring Module (مراقبة السلوكيات) =====
// Export module to global scope
if (typeof window !== 'undefined') {
    window.Employees = Employees;
}