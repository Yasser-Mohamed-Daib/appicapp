/**
 * PPE Module
 * ØªÙ… Ø§Ø³ØªØ®Ø±Ø§Ø¬Ù‡ Ù…Ù† app-modules.js
 */
const PPE = {
    state: {
        activeTab: 'receipts' // receipts, stock-control
    },

    async load() {
        const section = document.getElementById('ppe-section');
        if (!section) return;

        section.innerHTML = `
            <div class="section-header">
                <div class="flex items-center justify-between">
                    <div>
                        <h1 class="section-title">
                            <i class="fas fa-hard-hat ml-3"></i>
                            إدارة مهمات الوقاية الشخصية
                        </h1>
                        <p class="section-subtitle">تسجيل ومتابعة استلام مهمات الوقاية الشخصية</p>
                    </div>
                    <div class="flex gap-2">
                        ${this.state.activeTab === 'receipts' ? `
                            <button id="view-ppe-matrix-btn" class="btn-secondary">
                                <i class="fas fa-table ml-2"></i>
                                مصفوفة مهمات الوقاية
                            </button>
                            <button id="add-ppe-btn" class="btn-primary">
                                <i class="fas fa-plus ml-2"></i>
                                تسجيل استلام جديد
                            </button>
                        ` : `
                            <button id="add-stock-item-btn" class="btn-primary">
                                <i class="fas fa-plus ml-2"></i>
                                إضافة صنف جديد
                            </button>
                            <button id="add-transaction-btn" class="btn-secondary">
                                <i class="fas fa-exchange-alt ml-2"></i>
                                إضافة حركة
                            </button>
                        `}
                    </div>
                </div>
            </div>
            <div class="mt-6">
                <div class="content-card">
                    <div class="card-header">
                        <div class="flex items-center justify-between">
                            <div class="flex gap-2 border-b border-gray-200">
                                <button type="button" class="ppe-tab-btn ${this.state.activeTab === 'receipts' ? 'active' : ''}" data-tab="receipts">
                                    <i class="fas fa-receipt ml-2"></i>
                                    سجل الاستلامات
                                </button>
                                <button type="button" class="ppe-tab-btn ${this.state.activeTab === 'stock-control' ? 'active' : ''}" data-tab="stock-control">
                                    <i class="fas fa-boxes ml-2"></i>
                                    إدارة مخزون مهمات الوقاية
                                </button>
                            </div>
                        </div>
                    </div>
                    <div class="card-body">
                        <div id="ppe-tab-content">
                            ${await this.renderActiveTabContent()}
                        </div>
                    </div>
                </div>
            </div>
        `;
        this.setupEventListeners();
    },

    async renderActiveTabContent() {
        switch (this.state.activeTab) {
            case 'stock-control':
                return await this.renderStockControlTab();
            case 'receipts':
            default:
                return await this.renderReceiptsTab();
        }
    },

    async renderReceiptsTab() {
        return `
            <div id="ppe-list">
                ${await this.renderPPEList()}
            </div>
        `;
    },

    async renderPPEList() {
        const ppeList = AppState.appData.ppe || [];
        if (ppeList.length === 0) {
            return '<div class="empty-state"><p class="text-gray-500">لا توجد استلامات مسجلة</p></div>';
        }
        return `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>رقم الإيصال</th>
                        <th>اسم الموظف</th>
                        <th>الكود الوظيفي</th>
                        <th>نوع المعدة</th>
                        <th>الكمية</th>
                        <th>تاريخ الاستلام</th>
                        <th>الحالة</th>
                        <th>الإجراءات</th>
                    </tr>
                </thead>
                <tbody>
                    ${ppeList.map(item => `
                        <tr>
                            <td class="font-mono font-semibold">${Utils.escapeHTML(item.receiptNumber || item.id || '')}</td>
                            <td>${Utils.escapeHTML(item.employeeName || '')}</td>
                            <td>${Utils.escapeHTML(item.employeeCode || item.employeeNumber || '')}</td>
                            <td>${Utils.escapeHTML(item.equipmentType || '')}</td>
                            <td>${item.quantity || 0}</td>
                            <td>${item.receiptDate ? Utils.formatDate(item.receiptDate) : '-'}</td>
                            <td>
                                <span class="badge badge-${item.status === 'مستلم' ? 'success' : 'warning'}">
                                    ${item.status || '-'}
                                </span>
                            </td>
                            <td>
                                <div class="flex items-center gap-2">
                                    <button onclick="PPE.viewPPE('${item.id}')" class="btn-icon btn-icon-info" title="عرض">
                                    <i class="fas fa-eye"></i>
                                </button>
                                    <button onclick="PPE.exportPDF('${item.id}')" class="btn-icon btn-icon-success" title="تصدير PDF">
                                        <i class="fas fa-file-pdf"></i>
                                    </button>
                                    <button onclick="PPE.showPPEForm(${JSON.stringify(item).replace(/"/g, '&quot;')});" class="btn-icon btn-icon-primary" title="تعديل">
                                        <i class="fas fa-edit"></i>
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
            // Tab switching
            const tabButtons = document.querySelectorAll('.ppe-tab-btn');
            tabButtons.forEach(btn => {
                btn.addEventListener('click', () => {
                    const tab = btn.getAttribute('data-tab');
                    if (tab) {
                        this.switchTab(tab);
                    }
                });
            });

            // Receipts tab buttons
            const addBtn = document.getElementById('add-ppe-btn');
            const viewMatrixBtn = document.getElementById('view-ppe-matrix-btn');
            if (addBtn) addBtn.addEventListener('click', () => this.showPPEForm());
            if (viewMatrixBtn) viewMatrixBtn.addEventListener('click', () => this.showPPEMatrix());

            // Stock control tab buttons
            const addStockItemBtn = document.getElementById('add-stock-item-btn');
            const addTransactionBtn = document.getElementById('add-transaction-btn');
            if (addStockItemBtn) addStockItemBtn.addEventListener('click', () => this.showStockItemForm());
            if (addTransactionBtn) addTransactionBtn.addEventListener('click', () => this.showTransactionForm());
        }, 100);
    },

    async switchTab(tabName) {
        this.state.activeTab = tabName;
        await this.load();
    },

    async showPPEForm(ppeData = null) {
        const isEdit = !!ppeData;
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        const employeesList = AppState.appData.employees || [];
        const initialCodeRaw = (ppeData?.employeeCode || ppeData?.employeeNumber || '').toString().trim();
        const initialCode = initialCodeRaw.length ? initialCodeRaw : '';
        const initialEmployee = initialCode
            ? employeesList.find(emp => {
                const codes = [
                    emp.employeeNumber,
                    emp.employeeCode,
                    emp.sapId,
                    emp.id,
                    emp.nationalId,
                    emp.cardId
                ].map(value => (value || '').toString().trim().toLowerCase());
                return codes.includes(initialCode.toLowerCase());
            })
            : null;
        const employeeInfo = {
            name: initialEmployee?.name || ppeData?.employeeName || '',
            department: initialEmployee?.department || ppeData?.employeeDepartment || '',
            position: initialEmployee?.position || ppeData?.employeePosition || '',
            branch: initialEmployee?.branch || ppeData?.employeeBranch || '',
            location: initialEmployee?.location || ppeData?.employeeLocation || ''
        };
        const formatInfo = (value) => value ? Utils.escapeHTML(value) : '—';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">${isEdit ? 'تعديل استلام' : 'تسجيل استلام جديد'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="ppe-form" class="space-y-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div class="md:col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الكود الوظيفي *</label>
                                <div class="relative">
                                    <input type="text" id="ppe-employee-code" required class="form-input pr-12"
                                        value="${Utils.escapeHTML(ppeData?.employeeCode || ppeData?.employeeNumber || '')}"
                                        placeholder="أدخل الكود الوظيفي أو امسح الباركود" autocomplete="off">
                                    <button type="button" id="ppe-search-code-btn"
                                        class="absolute inset-y-0 left-0 flex items-center justify-center w-10 text-gray-500 hover:text-gray-700"
                                        title="بحث عن الموظف">
                                        <i class="fas fa-search"></i>
                                    </button>
                                    </div>
                                <p class="text-xs text-gray-500 mt-1">
                                    أدخل الكود الوظيفي ثم اضغط زر البحث أو مفتاح Enter لإحضار بيانات الموظف تلقائياً.
                                </p>
                                </div>
                            <div class="md:col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">اسم الموظف</label>
                                <div class="relative">
                                    <input type="text" id="ppe-employee-name" class="form-input"
                                        value="${Utils.escapeHTML(ppeData?.employeeName || '')}"
                                        placeholder="ابحث بالاسم أو الكود الوظيفي" autocomplete="off">
                                    <div id="ppe-employee-dropdown" class="absolute z-50 hidden w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto"></div>
                            </div>
                            </div>
                        </div>

                        <input type="hidden" id="ppe-employee-department" value="${Utils.escapeHTML(employeeInfo.department)}">
                        <input type="hidden" id="ppe-employee-position" value="${Utils.escapeHTML(employeeInfo.position)}">
                        <input type="hidden" id="ppe-employee-branch" value="${Utils.escapeHTML(employeeInfo.branch)}">
                        <input type="hidden" id="ppe-employee-location" value="${Utils.escapeHTML(employeeInfo.location)}">

                        <div class="bg-gray-50 border border-gray-200 rounded-lg p-4">
                            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                            <div>
                                    <p class="text-gray-500 mb-1">الاسم</p>
                                    <p id="ppe-employee-info-name" class="font-semibold text-gray-800">${formatInfo(employeeInfo.name)}</p>
                            </div>
                                <div>
                                    <p class="text-gray-500 mb-1">القسم</p>
                                    <p id="ppe-employee-info-department" class="font-semibold text-gray-800">${formatInfo(employeeInfo.department)}</p>
                                </div>
                                <div>
                                    <p class="text-gray-500 mb-1">المنصب</p>
                                    <p id="ppe-employee-info-position" class="font-semibold text-gray-800">${formatInfo(employeeInfo.position)}</p>
                                </div>
                            </div>
                            <div class="text-xs text-gray-500 flex flex-wrap gap-4 mt-3">
                                <span id="ppe-employee-info-branch" class="${employeeInfo.branch ? '' : 'hidden'}">
                                    ${employeeInfo.branch ? `الفرع: ${Utils.escapeHTML(employeeInfo.branch)}` : ''}
                                </span>
                                <span id="ppe-employee-info-location" class="${employeeInfo.location ? '' : 'hidden'}">
                                    ${employeeInfo.location ? `الموقع: ${Utils.escapeHTML(employeeInfo.location)}` : ''}
                                </span>
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">نوع المعدة *</label>
                                <select id="ppe-equipment-type" required class="form-input">
                                    <option value="">جاري التحميل...</option>
                                </select>
                                <p class="text-xs text-gray-500 mt-1">
                                    يتم تحميل قائمة مهمات الوقاية من المخزون
                                </p>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الكمية *</label>
                                <input type="number" id="ppe-quantity" required class="form-input" min="1"
                                    value="${ppeData?.quantity || 1}" placeholder="الكمية">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ الاستلام *</label>
                                <input type="date" id="ppe-receipt-date" required class="form-input"
                                    value="${ppeData?.receiptDate ? new Date(ppeData.receiptDate).toISOString().slice(0, 10) : ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الحالة *</label>
                                <select id="ppe-status" required class="form-input">
                                    <option value="مستلم" ${ppeData?.status === 'مستلم' ? 'selected' : ''}>مستلم</option>
                                    <option value="قيد التسليم" ${ppeData?.status === 'قيد التسليم' ? 'selected' : ''}>قيد التسليم</option>
                                </select>
                            </div>
                        </div>
                        <div class="flex items-center justify-end gap-4 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>${isEdit ? 'حفظ التعديلات' : 'تسجيل الاستلام'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        // Setup employee code search and autocomplete for PPE form
        setTimeout(() => {
            const codeInput = document.getElementById('ppe-employee-code');
            const nameInput = document.getElementById('ppe-employee-name');
            const dropdown = document.getElementById('ppe-employee-dropdown');
            const searchBtn = document.getElementById('ppe-search-code-btn');
            const departmentInput = document.getElementById('ppe-employee-department');
            const positionInput = document.getElementById('ppe-employee-position');
            const branchInput = document.getElementById('ppe-employee-branch');
            const locationInput = document.getElementById('ppe-employee-location');
            const infoName = document.getElementById('ppe-employee-info-name');
            const infoDepartment = document.getElementById('ppe-employee-info-department');
            const infoPosition = document.getElementById('ppe-employee-info-position');
            const infoBranch = document.getElementById('ppe-employee-info-branch');
            const infoLocation = document.getElementById('ppe-employee-info-location');
            const employees = AppState.appData.employees || [];

            const updateInfoDisplay = (info = {}) => {
                if (infoName) infoName.textContent = info.name || '—';
                if (infoDepartment) infoDepartment.textContent = info.department || '—';
                if (infoPosition) infoPosition.textContent = info.position || '—';
                if (infoBranch) {
                    if (info.branch) {
                        infoBranch.textContent = `الفرع: ${info.branch}`;
                        infoBranch.classList.remove('hidden');
                    } else {
                        infoBranch.textContent = '';
                        infoBranch.classList.add('hidden');
                    }
                }
                if (infoLocation) {
                    if (info.location) {
                        infoLocation.textContent = `الموقع: ${info.location}`;
                        infoLocation.classList.remove('hidden');
                    } else {
                        infoLocation.textContent = '';
                        infoLocation.classList.add('hidden');
                    }
                }
            };

            const applyEmployee = (employee, { notifySuccess = false, notifyFail = false } = {}) => {
                if (!employee) {
                    if (notifyFail) {
                        Notification.warning('لم يتم العثور على موظف بهذا الكود');
                    }
                    updateInfoDisplay({
                        name: nameInput?.value?.trim() || '—',
                        department: departmentInput?.value || '',
                        position: positionInput?.value || '',
                        branch: branchInput?.value || '',
                        location: locationInput?.value || ''
                    });
                    return false;
                }

                const codeValue = employee.employeeNumber || employee.employeeCode || employee.sapId || employee.id || '';
                if (codeInput && codeValue) {
                    codeInput.value = codeValue;
                }
                if (nameInput) nameInput.value = employee.name || '';
                if (departmentInput) departmentInput.value = employee.department || '';
                if (positionInput) positionInput.value = employee.position || '';
                if (branchInput) branchInput.value = employee.branch || '';
                if (locationInput) locationInput.value = employee.location || '';

                updateInfoDisplay({
                    name: employee.name || '—',
                    department: employee.department || '',
                    position: employee.position || '',
                    branch: employee.branch || '',
                    location: employee.location || ''
                });

                if (notifySuccess) {
                    Notification.success('تم جلب بيانات الموظف بنجاح');
                }
                return true;
            };

            const findEmployeeByCode = (code) => {
                if (!code) return null;
                const normalized = code.trim().toLowerCase();
                if (!normalized) return null;

                let result = null;
                if (typeof EmployeeHelper !== 'undefined' && typeof EmployeeHelper.findByCode === 'function') {
                    result = EmployeeHelper.findByCode(code) || EmployeeHelper.findByCode(normalized);
                }
                if (result) return result;

                return employees.find(emp => (
                    [
                        emp.employeeNumber,
                        emp.employeeCode,
                        emp.sapId,
                        emp.id,
                        emp.nationalId,
                        emp.cardId
                    ].some(value => String(value || '').trim().toLowerCase() === normalized)
                )) || null;
            };

            const handleCodeSearch = ({ notify = true } = {}) => {
                const codeValue = codeInput?.value?.trim();
                if (!codeValue) return;
                const employee = findEmployeeByCode(codeValue);
                applyEmployee(employee, { notifySuccess: notify, notifyFail: notify });
            };

            if (codeInput) {
                codeInput.addEventListener('blur', () => handleCodeSearch({ notify: false }));
                codeInput.addEventListener('keydown', (event) => {
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        handleCodeSearch({ notify: true });
                    }
                });
            }

            if (searchBtn) {
                searchBtn.addEventListener('click', (event) => {
                    event.preventDefault();
                    handleCodeSearch({ notify: true });
                });
            }

            if (nameInput && dropdown) {
                nameInput.addEventListener('input', (event) => {
                    const searchTerm = event.target.value.trim();
                    dropdown.innerHTML = '';
                    dropdown.classList.add('hidden');

                    if (searchTerm.length < 2) return;

                    const lower = searchTerm.toLowerCase();
                    const matches = employees.filter(emp => {
                        const values = [emp.name, emp.employeeNumber, emp.employeeCode, emp.sapId];
                        return values.some(value => String(value || '').toLowerCase().includes(lower));
                    }).slice(0, 12);

                    if (!matches.length) return;

                    matches.forEach(emp => {
                        const option = document.createElement('button');
                        option.type = 'button';
                        option.className = 'w-full text-right p-3 hover:bg-blue-50 focus:bg-blue-100 focus:outline-none border-b border-gray-100 last:border-b-0';

                        const title = document.createElement('div');
                        title.className = 'font-semibold text-gray-800';
                        title.textContent = emp.name || 'بدون اسم';

                        const subtitle = document.createElement('div');
                        subtitle.className = 'text-xs text-gray-500 mt-1';
                        subtitle.textContent = [emp.employeeNumber || emp.employeeCode || emp.sapId || '', emp.department || '', emp.position || '']
                            .filter(Boolean)
                            .join(' • ');

                        option.appendChild(title);
                        option.appendChild(subtitle);
                        option.addEventListener('click', () => {
                            applyEmployee(emp, { notifySuccess: false, notifyFail: false });
                            dropdown.classList.add('hidden');
                        });

                        dropdown.appendChild(option);
                    });

                    dropdown.classList.remove('hidden');
                });
            }

            const modalClickHandler = (event) => {
                if (dropdown && !dropdown.contains(event.target) && nameInput && !nameInput.contains(event.target)) {
                    dropdown.classList.add('hidden');
                }
                if (event.target === modal) {
                    modal.remove();
                }
            };
            modal.addEventListener('click', modalClickHandler);

            updateInfoDisplay({
                name: employeeInfo.name || nameInput?.value?.trim() || '—',
                department: employeeInfo.department || departmentInput?.value || '',
                position: employeeInfo.position || positionInput?.value || '',
                branch: employeeInfo.branch || branchInput?.value || '',
                location: employeeInfo.location || locationInput?.value || ''
            });

            // Load PPE items list from stock and populate equipment type dropdown
            this.loadPPEItemsForDropdown(ppeData?.equipmentType);
            
            // Setup form submit handler
            const form = modal.querySelector('#ppe-form');
            if (form) {
                form.addEventListener('submit', async (e) => {
                    e.preventDefault();

                    // توليد رقم إيصال مسلسل
                    const existingPPE = AppState.appData.ppe || [];
                    const currentYear = new Date().getFullYear();
                    const existingNumbers = existingPPE
                        .filter(p => p.receiptNumber && p.receiptNumber.startsWith(`PPE-${currentYear}-`))
                        .map(p => {
                            const match = p.receiptNumber.match(/\d+$/);
                            return match ? parseInt(match[0]) : 0;
                        });
                    const nextNumber = existingNumbers.length > 0 ? Math.max(...existingNumbers) + 1 : 1;
                    const receiptNumber = isEdit && ppeData?.receiptNumber
                        ? ppeData.receiptNumber
                        : `PPE-${currentYear}-${String(nextNumber).padStart(4, '0')}`;

                    const formData = {
                        id: ppeData?.id || Utils.generateId('PPE'),
                        receiptNumber: receiptNumber,
                        employeeName: document.getElementById('ppe-employee-name').value.trim(),
                        employeeCode: document.getElementById('ppe-employee-code').value.trim(),
                        employeeNumber: document.getElementById('ppe-employee-code').value.trim(),
                        employeeDepartment: document.getElementById('ppe-employee-department').value.trim(),
                        employeePosition: document.getElementById('ppe-employee-position').value.trim(),
                        employeeBranch: document.getElementById('ppe-employee-branch').value.trim(),
                        employeeLocation: document.getElementById('ppe-employee-location').value.trim(),
                        equipmentType: document.getElementById('ppe-equipment-type').value,
                        quantity: parseInt(document.getElementById('ppe-quantity').value) || 1,
                        receiptDate: new Date(document.getElementById('ppe-receipt-date').value).toISOString(),
                        status: document.getElementById('ppe-status').value,
                        createdAt: ppeData?.createdAt || new Date().toISOString(),
                        updatedAt: new Date().toISOString()
                    };

                    Loading.show();
                    try {
                        if (isEdit) {
                            const index = AppState.appData.ppe.findIndex(p => p.id === ppeData.id);
                            if (index !== -1) AppState.appData.ppe[index] = formData;
                        } else {
                            AppState.appData.ppe.push(formData);
                        }
                        // حفظ البيانات باستخدام window.DataManager
                        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                            window.DataManager.save();
                        } else {
                            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
                        }
                        // حفظ تلقائي في Google Sheets
                        await GoogleIntegration.autoSave('PPE', AppState.appData.ppe);
                        Loading.hide();
                        Notification.success(`تم ${isEdit ? 'تحديث' : 'تسجيل'} الاستلام بنجاح`);
                        modal.remove();
                        this.load();
                    } catch (error) {
                        Loading.hide();
                        Notification.error('حدث خطأ: ' + error.message);
                    }
                });
            }
        }, 200);
    },

    async loadPPEItemsForDropdown(selectedValue = null) {
        const equipmentTypeSelect = document.getElementById('ppe-equipment-type');
        if (!equipmentTypeSelect) return;

        try {
            // Load items from backend
            let items = [];
            if (typeof GoogleIntegration !== 'undefined' && GoogleIntegration.sendToAppsScript) {
                const result = await GoogleIntegration.sendToAppsScript('getPPEItemsList', {});
                if (result && result.success && result.data) {
                    items = result.data;
                }
            }

            // Fallback: collect from existing PPE data
            if (items.length === 0) {
                const ppeList = AppState.appData.ppe || [];
                const uniqueTypes = [...new Set(ppeList.map(p => p.equipmentType).filter(Boolean))];
                items = uniqueTypes.map(type => ({ itemName: type, itemCode: '' }));
            }

            // Also add predefined items if not already present
            const predefinedItems = [
                'خوذة أمان', 'نظارات وقاية', 'قفازات', 'أحذية أمان',
                'سترة عاكسة', 'سدادات أذن', 'كمامة', 'بدلة واقية',
                'حزام أمان', 'معدات حماية تنفسية', 'خوذة', 'نظارات وقاية'
            ];
            
            predefinedItems.forEach(item => {
                if (!items.some(i => (i.itemName || '').trim() === item.trim())) {
                    items.push({ itemName: item, itemCode: '' });
                }
            });

            // Clear and populate dropdown
            equipmentTypeSelect.innerHTML = '<option value="">اختر النوع</option>';
            
            items.forEach(item => {
                const itemName = (item.itemName || '').trim();
                if (!itemName) return;
                
                const option = document.createElement('option');
                option.value = itemName;
                option.textContent = item.itemCode ? `${item.itemCode} - ${itemName}` : itemName;
                
                if (selectedValue && (itemName === selectedValue || item.itemCode === selectedValue)) {
                    option.selected = true;
                }
                
                equipmentTypeSelect.appendChild(option);
            });

            // If no items found, show default options
            if (items.length === 0) {
                const defaultOptions = [
                    { value: 'خوذة', label: 'خوذة' },
                    { value: 'نظارات وقاية', label: 'نظارات وقاية' },
                    { value: 'قفازات', label: 'قفازات' },
                    { value: 'أحذية أمان', label: 'أحذية أمان' },
                    { value: 'بدلة واقية', label: 'بدلة واقية' },
                    { value: 'أخرى', label: 'أخرى' }
                ];
                
                defaultOptions.forEach(opt => {
                    const option = document.createElement('option');
                    option.value = opt.value;
                    option.textContent = opt.label;
                    if (selectedValue === opt.value) {
                        option.selected = true;
                    }
                    equipmentTypeSelect.appendChild(option);
                });
            }
        } catch (error) {
            Utils.safeError('خطأ في تحميل قائمة مهمات الوقاية:', error);
            // Set default options on error
            equipmentTypeSelect.innerHTML = `
                <option value="">اختر النوع</option>
                <option value="خوذة" ${selectedValue === 'خوذة' ? 'selected' : ''}>خوذة</option>
                <option value="نظارات وقاية" ${selectedValue === 'نظارات وقاية' ? 'selected' : ''}>نظارات وقاية</option>
                <option value="قفازات" ${selectedValue === 'قفازات' ? 'selected' : ''}>قفازات</option>
                <option value="أحذية أمان" ${selectedValue === 'أحذية أمان' ? 'selected' : ''}>أحذية أمان</option>
                <option value="بدلة واقية" ${selectedValue === 'بدلة واقية' ? 'selected' : ''}>بدلة واقية</option>
                <option value="أخرى" ${selectedValue === 'أخرى' ? 'selected' : ''}>أخرى</option>
            `;
        }
    },

    async viewPPE(id) {
        const item = AppState.appData.ppe.find(p => p.id === id);
        if (!item) return;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل الاستلام</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="text-sm font-semibold text-gray-600">رقم الإيصال:</label>
                                <p class="text-gray-800 font-mono font-semibold text-lg">${Utils.escapeHTML(item.receiptNumber || item.id || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">اسم الموظف:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(item.employeeName || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الكود الوظيفي:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(item.employeeCode || item.employeeNumber || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">القسم:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(item.employeeDepartment || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">المنصب:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(item.employeePosition || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الفرع:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(item.employeeBranch || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الموقع:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(item.employeeLocation || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">نوع المعدة:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(item.equipmentType || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الكمية:</label>
                                <p class="text-gray-800">${item.quantity || 0}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">تاريخ الاستلام:</label>
                                <p class="text-gray-800">${item.receiptDate ? Utils.formatDate(item.receiptDate) : '-'}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الحالة:</label>
                                <span class="badge badge-${item.status === 'مستلم' ? 'success' : 'warning'}">
                                    ${item.status || '-'}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-success" onclick="PPE.exportPDF('${item.id}');">
                        <i class="fas fa-file-pdf ml-2"></i>تصدير PDF
                    </button>
                    <button class="btn-primary" onclick="PPE.showPPEForm(${JSON.stringify(item).replace(/"/g, '&quot;')}); this.closest('.modal-overlay').remove();">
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

    async exportPDF(id) {
        const item = AppState.appData.ppe.find(p => p.id === id);
        if (!item) {
            Notification.error('الاستلام غير موجود');
            return;
        }

        try {
            Loading.show();

            const formCode = item.receiptNumber || `PPE-${item.id?.substring(0, 8) || 'UNKNOWN'}`;
            const escape = (value) => Utils.escapeHTML(value || '');
            const formatDate = (value) => value ? Utils.formatDate(value) : '-';
            const content = `
                <table>
                    <tr><th>رقم الإيصال</th><td>${escape(item.receiptNumber || item.id)}</td></tr>
                    <tr><th>اسم الموظف</th><td>${escape(item.employeeName)}</td></tr>
                    <tr><th>الكود الوظيفي</th><td>${escape(item.employeeCode || item.employeeNumber)}</td></tr>
                    <tr><th>القسم</th><td>${escape(item.employeeDepartment)}</td></tr>
                    <tr><th>المنصب</th><td>${escape(item.employeePosition)}</td></tr>
                    <tr><th>الفرع</th><td>${escape(item.employeeBranch)}</td></tr>
                    <tr><th>الموقع</th><td>${escape(item.employeeLocation)}</td></tr>
                    <tr><th>نوع المعدة</th><td>${escape(item.equipmentType)}</td></tr>
                    <tr><th>الكمية</th><td>${item.quantity || 0}</td></tr>
                    <tr><th>تاريخ الاستلام</th><td>${formatDate(item.receiptDate)}</td></tr>
                    <tr><th>الحالة</th><td>${escape(item.status)}</td></tr>
                </table>
            `;

            const qrPayload = {
                type: 'PPE',
                id: item.id,
                code: formCode,
                url: `${window.location.origin}/ppe/${item.id}`
            };

            const htmlContent = (typeof FormHeader !== 'undefined' && typeof FormHeader.generatePDFHTML === 'function')
                ? FormHeader.generatePDFHTML(
                    formCode,
                    'إيصال استلام مهمات الوقاية الشخصية',
                    content,
                    false,
                    true,
                    {
                        version: '1.0',
                        releaseDate: item.receiptDate || item.createdAt,
                        revisionDate: item.updatedAt || item.receiptDate || item.createdAt,
                        qrData: qrPayload
                    },
                    item.createdAt,
                    item.updatedAt || item.receiptDate || item.createdAt
                )
                : `<html><body>${content}</body></html>`;

            const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const printWindow = window.open(url, '_blank');

            if (printWindow) {
                printWindow.onload = () => {
                    setTimeout(() => {
                        printWindow.print();
                        setTimeout(() => {
                            URL.revokeObjectURL(url);
                            Loading.hide();
                        }, 800);
                    }, 500);
                };
            } else {
                Loading.hide();
                Notification.error('يرجى السماح للنوافذ المنبثقة لعرض التقرير');
            }
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في تصدير PDF للاستلام:', error);
            Notification.error('فشل في تصدير PDF: ' + error.message);
        }
    },

    /**
     * عرض مصوة مهمات الوقاية لكل موظ حسب الوظية
     */
    async showPPEMatrix() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 1400px; max-height: 90vh; overflow-y: auto;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-table ml-2"></i>
                        مصفوفة مهمات الوقاية الشخصية لكل موظف
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="mb-4">
                        <div class="flex gap-2 items-center">
                            <input type="text" id="ppe-matrix-search" class="form-input" style="max-width: 400px;" 
                                placeholder="ابحث بالموظف (الكود أو الاسم أو الوظيفة)">
                            <button id="add-ppe-matrix-btn" class="btn-primary">
                                <i class="fas fa-plus ml-2"></i>
                                إضافة مصفوفة لوظيفة جديدة
                            </button>
                        </div>
                    </div>
                    <div id="ppe-matrix-content">
                        ${await this.renderPPEMatrix()}
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-primary" onclick="PPE.exportPPEMatrix()">
                        <i class="fas fa-file-excel ml-2"></i>تصدير Excel
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        // Setup search
        const searchInput = document.getElementById('ppe-matrix-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.filterPPEMatrix(e.target.value.trim());
            });
        }

        // Setup add matrix button
        const addMatrixBtn = document.getElementById('add-ppe-matrix-btn');
        if (addMatrixBtn) {
            addMatrixBtn.addEventListener('click', () => {
                this.showAddPPEMatrixForm();
            });
        }

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async renderPPEMatrix() {
        const matrix = AppState.appData.employeePPEMatrix || {};
        const employees = AppState.appData.employees || [];
        const ppeList = AppState.appData.ppe || [];

        // إنشاء مصوة مهمات الوقاية بناءً على جدول الموظين والوظائ
        if (Object.keys(matrix).length === 0) {
            // إنشاء مصوة لكل موظ بناءً على الوظية
            const positions = {};
            employees.forEach(emp => {
                const position = emp.position || 'غير محدد';
                if (!positions[position]) {
                    positions[position] = [];
                }
                positions[position].push(emp);
            });

            // إنشاء مصوة لكل وظية
            Object.keys(positions).forEach(position => {
                if (!matrix[position]) {
                    matrix[position] = {
                        requiredPPE: [], // مهمات الوقاية المطلوبة لهذه الوظية
                        employees: positions[position].map(e => e.employeeNumber || e.sapId)
                    };
                }
            });

            AppState.appData.employeePPEMatrix = matrix;
            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        }

        if (Object.keys(matrix).length === 0) {
            return `
                <div class="empty-state">
                    <i class="fas fa-table text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">لا توجد بيانات مصفوفة مهمات الوقاية</p>
                    <button onclick="PPE.showAddPPEMatrixForm()" class="btn-primary mt-4">
                        <i class="fas fa-plus ml-2"></i>إضاة مصوة لوظية جديدة
                    </button>
                </div>
            `;
        }

        return `
            <div class="table-wrapper" style="overflow-x: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>الوظية</th>
                            <th>عدد الموظين</th>
                            <th>مهمات الوقاية المطلوبة</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${Object.keys(matrix).map(position => {
            const matrixData = matrix[position];
            const employeeCount = matrixData.employees?.length || 0;
            const requiredPPE = matrixData.requiredPPE || [];

            return `
                                <tr data-position="${Utils.escapeHTML(position)}">
                                    <td><strong>${Utils.escapeHTML(position)}</strong></td>
                                    <td>
                                        <span class="badge badge-info">${employeeCount}</span>
                                    </td>
                                    <td>
                                        <div class="flex flex-wrap gap-2">
                                            ${requiredPPE.length > 0 ? requiredPPE.map(ppe => `
                                                <span class="badge badge-success">${Utils.escapeHTML(ppe)}</span>
                                            `).join('') : '<span class="text-gray-500 text-sm">لم يتم تحديد مهمات الوقاية</span>'}
                                        </div>
                                    </td>
                                    <td>
                                        <button onclick="PPE.editPPEMatrix('${Utils.escapeHTML(position)}')" class="btn-icon btn-icon-primary" title="تعديل">
                                            <i class="fas fa-edit"></i>
                                        </button>
                                        <button onclick="PPE.viewPositionEmployees('${Utils.escapeHTML(position)}')" class="btn-icon btn-icon-info" title="عرض الموظفين">
                                            <i class="fas fa-users"></i>
                                        </button>
                                    </td>
                                </tr>
                            `;
        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    },

    filterPPEMatrix(searchTerm) {
        const tbody = document.querySelector('#ppe-matrix-content tbody');
        if (!tbody) return;

        const rows = tbody.querySelectorAll('tr[data-position]');
        rows.forEach(row => {
            const position = row.getAttribute('data-position') || '';
            const searchLower = searchTerm.toLowerCase();

            if (!searchTerm || position.toLowerCase().includes(searchLower)) {
                row.style.display = '';
            } else {
                row.style.display = 'none';
            }
        });
    },

    async showAddPPEMatrixForm(position = null) {
        const isEdit = !!position;
        const matrix = AppState.appData.employeePPEMatrix || {};
        const ppeList = AppState.appData.ppe || [];
        const ppeTypes = [...new Set(ppeList.map(p => p.equipmentType).filter(Boolean))];
        const employees = AppState.appData.employees || [];
        const positions = [...new Set(employees.map(e => e.position).filter(Boolean))];
        const matrixData = position ? matrix[position] : null;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-plus-circle ml-2"></i>
                        ${isEdit ? 'تعديل مصفوفة مهمات الوقاية' : 'إضاءة مصفوفة مهمات الوقاية لوظية'}
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="ppe-matrix-form" class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الوظيفة *</label>
                                ${isEdit ? `
                                    <input type="text" id="ppe-matrix-position" value="${Utils.escapeHTML(position)}" class="form-input" readonly>
                                ` : `
                                    <select id="ppe-matrix-position" required class="form-input">
                                        <option value="">اختر الوظيفة</option>
                                        ${positions.map(p => `
                                            <option value="${Utils.escapeHTML(p)}" ${matrix[p] ? 'disabled' : ''}>${Utils.escapeHTML(p)}${matrix[p] ? ' (موجودة بالفعل)' : ''}</option>
                                        `).join('')}
                                        <option value="__custom__">إضافة وظيفة جديدة</option>
                                    </select>
                                    <input type="text" id="ppe-matrix-position-custom" class="form-input mt-2" style="display: none;" placeholder="أدخل اسم الوظيفة">
                                `}
                            </div>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">مهمات الوقاية المطلوبة لهذه الوظيفة *</label>
                            <div class="bg-gray-50 border border-gray-200 rounded-lg p-4">
                                <div class="grid grid-cols-2 md:grid-cols-3 gap-3">
                                    ${ppeTypes.map((type, index) => `
                                        <label class="flex items-center p-2 border rounded cursor-pointer hover:bg-blue-50 transition-colors">
                                            <input type="checkbox" name="ppe-type" value="${Utils.escapeHTML(type)}" 
                                                ${matrixData && matrixData.requiredPPE && matrixData.requiredPPE.includes(type) ? 'checked' : ''}
                                                class="ml-2 rounded border-gray-300 text-blue-600">
                                            <span class="text-sm font-medium">${Utils.escapeHTML(type)}</span>
                                        </label>
                                    `).join('')}
                                    ${ppeTypes.length === 0 ? `
                                        <div class="col-span-3 text-center text-gray-500 py-4">
                                            لا توجد أنواع مهمات وقاية مسجلة. يرجى إضافة استلامات مهمات وقاية أولاً.
                                        </div>
                                    ` : ''}
                                </div>
                                <div class="mt-4">
                                    <input type="text" id="ppe-matrix-custom-type" class="form-input" placeholder="أو أدخل نوع مهمة وقاية مخصصة">
                                    <button type="button" onclick="
                                        const customType = document.getElementById('ppe-matrix-custom-type');
                                        if(customType && customType.value.trim()) {
                                            const container = document.querySelector('#ppe-matrix-form .grid');
                                            const newLabel = document.createElement('label');
                                            newLabel.className = 'flex items-center p-2 border rounded cursor-pointer hover:bg-blue-50 transition-colors';
                                            const typeValue = customType.value.trim();
                                            newLabel.innerHTML = '<input type=\\'checkbox\\' name=\\'ppe-type\\' value=\\'' + typeValue + '\\' checked class=\\'ml-2 rounded border-gray-300 text-blue-600\\'><span class=\\'text-sm font-medium\\'>' + typeValue + '</span>';
                                            container.appendChild(newLabel);
                                            customType.value = '';
                                        }
                                    " class="btn-secondary mt-2">
                                        <i class="fas fa-plus ml-2"></i>إضافة
                                    </button>
                                </div>
                            </div>
                        </div>
                        
                        <div class="bg-blue-50 border border-blue-200 rounded-lg p-3">
                            <p class="text-sm text-blue-800">
                                <i class="fas fa-info-circle ml-1"></i>
                                <strong>ملاحظة:</strong> سيتم تطبيق هذه المصفوفة على جميع الموظفين الذين لديهم هذه الوظيفة.
                            </p>
                        </div>
                        
                        <div class="flex items-center justify-end gap-4 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>${isEdit ? 'حفظ التعديلات' : 'إضافة المصفوفة'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        // Handle custom position input
        const positionSelect = document.getElementById('ppe-matrix-position');
        const customPositionInput = document.getElementById('ppe-matrix-position-custom');
        if (positionSelect && customPositionInput) {
            positionSelect.addEventListener('change', () => {
                if (positionSelect.value === '__custom__') {
                    customPositionInput.style.display = 'block';
                    customPositionInput.required = true;
                } else {
                    customPositionInput.style.display = 'none';
                    customPositionInput.required = false;
                }
            });
        }

        const form = modal.querySelector('#ppe-matrix-form');
        form.addEventListener('submit', (e) => {
            e.preventDefault();

            const selectedPosition = isEdit ? position : (positionSelect?.value === '__custom__' ? customPositionInput?.value.trim() : positionSelect?.value);
            if (!selectedPosition) {
                Notification.error('يرجى تحديد الوظيفة');
                return;
            }

            const checkedPPE = Array.from(form.querySelectorAll('input[name="ppe-type"]:checked')).map(cb => cb.value);
            if (checkedPPE.length === 0) {
                Notification.error('يرجى تحديد مهمات وقاية واحدة على الأقل');
                return;
            }

            // الحصول على جميع الموظفين بهذه الوظيفة (بناءً على الكود الوظيفي من جدول قاعدة بيانات الموظفين)
            const employeesWithPosition = employees.filter(e => e.position === selectedPosition).map(e => e.employeeNumber || e.sapId || '');

            if (!AppState.appData.employeePPEMatrix) {
                AppState.appData.employeePPEMatrix = {};
            }

            const matrixData = AppState.appData.employeePPEMatrix[selectedPosition] || {};

            // تحديث مصفوفة مهمات الوقاية للوظيفة (مرتبطة بقاعدة بيانات الموظفين عبر الكود الوظيفي)
            AppState.appData.employeePPEMatrix[selectedPosition] = {
                requiredPPE: checkedPPE,
                employees: employeesWithPosition, // قائمة الكود الوظيفي للموظفين بهذه الوظيفة
                updatedAt: new Date().toISOString(),
                createdAt: matrixData?.createdAt || new Date().toISOString()
            };

            // تحديث مصفوفة مهمات الوقاية لكل موظف بناءً على الكود الوظيفي
            if (!AppState.appData.employeePPEMatrixByCode) {
                AppState.appData.employeePPEMatrixByCode = {};
            }

            employeesWithPosition.forEach(code => {
                if (code) {
                    if (!AppState.appData.employeePPEMatrixByCode[code]) {
                        AppState.appData.employeePPEMatrixByCode[code] = [];
                    }
                    // إضافة مهمات الوقاية المطلوبة لهذا الموظف (إذا لم تكن موجودة)
                    checkedPPE.forEach(ppe => {
                        if (!AppState.appData.employeePPEMatrixByCode[code].includes(ppe)) {
                            AppState.appData.employeePPEMatrixByCode[code].push(ppe);
                        }
                    });
                }
            });

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            GoogleIntegration.autoSave('PPEMatrix', AppState.appData.employeePPEMatrix);

            Notification.success('تم ' + (isEdit ? 'تحديث' : 'إضافة') + ' مصفوفة مهمات الوقاية للوظيفة "' + selectedPosition + '" بنجاح');
            modal.remove();
            this.showPPEMatrix();
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async editPPEMatrix(position) {
        this.showAddPPEMatrixForm(position);
    },

    async viewPositionEmployees(position) {
        const matrix = AppState.appData.employeePPEMatrix || {};
        const matrixData = matrix[position];
        const employees = AppState.appData.employees || [];
        const positionEmployees = employees.filter(e => e.position === position);

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';

        // بناء HTML للجدول
        const requiredPPEHtml = matrixData && matrixData.requiredPPE ?
            matrixData.requiredPPE.map(ppe => `<span class="badge badge-success mr-2">${Utils.escapeHTML(ppe)}</span>`).join('') :
            'لم يتم تحديد';

        let employeesTableHtml = '';
        if (positionEmployees.length > 0) {
            employeesTableHtml = `
                <div class="table-wrapper" style="overflow-x: auto;">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>الكود الوظيفي</th>
                                <th>اسم الموظف</th>
                                <th>القسم/الإدارة</th>
                                <th>مهمات الوقاية المستلمة</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${positionEmployees.map(emp => {
                const code = emp.employeeNumber || emp.sapId || '';
                // الحصول على مهمات الوقاية المستلمة من جدول PPE
                const employeePPE = (AppState.appData.ppe || []).filter(p =>
                    (p.employeeCode === code || p.employeeNumber === code)
                );
                // الحصول على مهمات الوقاية المطلوبة من المصفوفة (مرتبطة بالكود الوظيفي)
                const matrixByCode = AppState.appData.employeePPEMatrixByCode || {};
                const requiredPPE = matrixByCode[code] || [];

                const receivedPPEHtml = employeePPE.length > 0 ?
                    employeePPE.map(p => `<span class="badge badge-info">${Utils.escapeHTML(p.equipmentType || '')}</span>`).join('') :
                    '<span class="text-gray-500 text-sm">لا توجد</span>';

                const requiredPPEHtml = requiredPPE.length > 0 ?
                    requiredPPE.map(ppe => `<span class="badge badge-success">${Utils.escapeHTML(ppe)}</span>`).join('') :
                    '<span class="text-gray-500 text-sm">لم يتم تحديد</span>';

                return `
                                    <tr>
                                        <td><strong>${Utils.escapeHTML(code || '-')}</strong></td>
                                        <td>${Utils.escapeHTML(emp.name || '-')}</td>
                                        <td>${Utils.escapeHTML(emp.department || '-')}</td>
                                        <td>
                                            <div class="mb-2">
                                                <strong class="text-sm text-gray-600">المطلوبة:</strong>
                                                <div class="flex flex-wrap gap-2 mt-1">
                                                    ${requiredPPEHtml}
                                                </div>
                                            </div>
                                            <div>
                                                <strong class="text-sm text-gray-600">المستلمة:</strong>
                                                <div class="flex flex-wrap gap-2 mt-1">
                                                    ${receivedPPEHtml}
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                `;
            }).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        } else {
            employeesTableHtml = `
                <div class="empty-state">
                    <i class="fas fa-users text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">لا يوجد موظفين بهذه الوظيفة</p>
                </div>
            `;
        }

        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-users ml-2"></i>
                        الموظفين في الوظيفة: ${Utils.escapeHTML(position)}
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="mb-4">
                        <div class="bg-blue-50 border border-blue-200 rounded-lg p-3">
                            <p class="text-sm text-blue-800">
                                <strong>مهمات الوقاية المطلوبة:</strong>
                                ${requiredPPEHtml}
                            </p>
                        </div>
                    </div>
                    ${employeesTableHtml}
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

    async exportPPEMatrix() {
        try {
            Loading.show();

            if (typeof XLSX === 'undefined') {
                Loading.hide();
                Notification.error('مكتبة SheetJS غير محمّلة. يرجى تحديث الصحة');
                return;
            }

            const matrix = AppState.appData.employeePPEMatrix || {};
            const employees = AppState.appData.employees || [];

            const excelData = Object.keys(matrix).map(position => {
                const matrixData = matrix[position];
                const positionEmployees = employees.filter(e => e.position === position);

                return {
                    'الوظية': position,
                    'عدد الموظين': positionEmployees.length,
                    'مهمات الوقاية المطلوبة': matrixData.requiredPPE ? matrixData.requiredPPE.join(', ') : ''
                };
            });

            const ws = XLSX.utils.json_to_sheet(excelData);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'مصفوفة مهمات الوقاية');

            XLSX.writeFile(wb, 'مصوة_مهمات_الوقاية_' + new Date().toISOString().slice(0, 10) + '.xlsx');

            Loading.hide();
            Notification.success('تم تصدير مصوة مهمات الوقاية بنجاح');
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    // ===== PPE Stock Control Functions =====

    async renderStockControlTab() {
        const stockItems = await this.loadStockItems();
        const lowStockItems = stockItems.filter(item => {
            const balance = parseFloat(item.balance || 0);
            const minThreshold = parseFloat(item.minThreshold || 0);
            return balance < minThreshold;
        });

        return `
            <div class="space-y-6">
                ${await this.renderStockDashboard(stockItems, lowStockItems)}
                ${await this.renderStockTable(stockItems)}
            </div>
        `;
    },

    async renderStockDashboard(stockItems, lowStockItems) {
        const totalItems = stockItems.length;
        const totalBalance = stockItems.reduce((sum, item) => sum + parseFloat(item.balance || 0), 0);
        const totalIn = stockItems.reduce((sum, item) => sum + parseFloat(item.stock_IN || 0), 0);
        const totalOut = stockItems.reduce((sum, item) => sum + parseFloat(item.stock_OUT || 0), 0);

        return `
            <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div class="bg-white rounded-lg shadow p-4 border-l-4 border-blue-500">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-600">إجمالي الأصناف</p>
                            <p class="text-2xl font-bold text-gray-800">${totalItems}</p>
                        </div>
                        <div class="text-3xl text-blue-500">
                            <i class="fas fa-boxes"></i>
                        </div>
                    </div>
                </div>
                <div class="bg-white rounded-lg shadow p-4 border-l-4 border-green-500">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-600">إجمالي الرصيد</p>
                            <p class="text-2xl font-bold text-gray-800">${totalBalance.toFixed(0)}</p>
                        </div>
                        <div class="text-3xl text-green-500">
                            <i class="fas fa-check-circle"></i>
                        </div>
                    </div>
                </div>
                <div class="bg-white rounded-lg shadow p-4 border-l-4 border-yellow-500">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-600">إجمالي الوارد</p>
                            <p class="text-2xl font-bold text-gray-800">${totalIn.toFixed(0)}</p>
                        </div>
                        <div class="text-3xl text-yellow-500">
                            <i class="fas fa-arrow-down"></i>
                        </div>
                    </div>
                </div>
                <div class="bg-white rounded-lg shadow p-4 border-l-4 border-red-500">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-600">إجمالي المنصرف</p>
                            <p class="text-2xl font-bold text-gray-800">${totalOut.toFixed(0)}</p>
                        </div>
                        <div class="text-3xl text-red-500">
                            <i class="fas fa-arrow-up"></i>
                        </div>
                    </div>
                </div>
            </div>
            ${lowStockItems.length > 0 ? `
                <div class="bg-red-50 border-l-4 border-red-500 p-4 rounded mb-6">
                    <div class="flex items-center">
                        <i class="fas fa-exclamation-triangle text-red-500 text-2xl ml-3"></i>
                        <div>
                            <h3 class="font-bold text-red-800">تحذير: مخزون منخفض</h3>
                            <p class="text-sm text-red-700 mt-1">يوجد ${lowStockItems.length} صنف تحت حد إعادة الطلب</p>
                        </div>
                    </div>
                    <div class="mt-3 flex flex-wrap gap-2">
                        ${lowStockItems.slice(0, 5).map(item => `
                            <span class="badge badge-warning">
                                ${Utils.escapeHTML(item.itemName || item.itemCode)} (${parseFloat(item.balance || 0).toFixed(0)})
                            </span>
                        `).join('')}
                    </div>
                </div>
            ` : ''}
        `;
    },

    async renderStockTable(stockItems) {
        if (!stockItems || stockItems.length === 0) {
            return `
                <div class="empty-state">
                    <i class="fas fa-box-open text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">لا توجد أصناف في المخزون</p>
                    <button onclick="PPE.showStockItemForm()" class="btn-primary mt-4">
                        <i class="fas fa-plus ml-2"></i>إضافة صنف جديد
                    </button>
                </div>
            `;
        }

        return `
            <div class="content-card">
                <div class="card-header">
                    <h3 class="card-title"><i class="fas fa-list ml-2"></i>جدول المخزون</h3>
                </div>
                <div class="card-body">
                    <div class="table-wrapper" style="overflow-x: auto;">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>كود الصنف</th>
                                    <th>اسم الصنف</th>
                                    <th>الفئة</th>
                                    <th>الوارد</th>
                                    <th>المنصرف</th>
                                    <th>الرصيد</th>
                                    <th>حد إعادة الطلب</th>
                                    <th>المورد</th>
                                    <th>آخر تحديث</th>
                                    <th>الحالة</th>
                                    <th>الإجراءات</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${stockItems.map(item => {
                                    const balance = parseFloat(item.balance || 0);
                                    const minThreshold = parseFloat(item.minThreshold || 0);
                                    const isLowStock = balance < minThreshold;
                                    const rowClass = isLowStock ? 'bg-red-50' : '';
                                    
                                    return `
                                        <tr class="${rowClass}" data-item-id="${item.itemId || ''}">
                                            <td class="font-mono font-semibold">${Utils.escapeHTML(item.itemCode || '')}</td>
                                            <td>${Utils.escapeHTML(item.itemName || '')}</td>
                                            <td>${Utils.escapeHTML(item.category || '')}</td>
                                            <td>${parseFloat(item.stock_IN || 0).toFixed(0)}</td>
                                            <td>${parseFloat(item.stock_OUT || 0).toFixed(0)}</td>
                                            <td class="font-bold ${isLowStock ? 'text-red-600' : 'text-green-600'}">
                                                ${balance.toFixed(0)}
                                            </td>
                                            <td>${minThreshold.toFixed(0)}</td>
                                            <td>${Utils.escapeHTML(item.supplier || '')}</td>
                                            <td>${item.lastUpdate ? Utils.formatDate(item.lastUpdate) : '-'}</td>
                                            <td>
                                                ${isLowStock ? `
                                                    <span class="badge badge-warning">
                                                        <i class="fas fa-exclamation-triangle ml-1"></i>
                                                        مخزون منخفض
                                                    </span>
                                                ` : `
                                                    <span class="badge badge-success">متوفر</span>
                                                `}
                                            </td>
                                            <td>
                                                <div class="flex items-center gap-2">
                                                    <button onclick="PPE.showStockItemForm('${item.itemId}')" class="btn-icon btn-icon-primary" title="تعديل">
                                                        <i class="fas fa-edit"></i>
                                                    </button>
                                                    <button onclick="PPE.showStockTransactions('${item.itemId}')" class="btn-icon btn-icon-info" title="الحركات">
                                                        <i class="fas fa-list"></i>
                                                    </button>
                                                    <button onclick="PPE.showTransactionForm('${item.itemId}')" class="btn-icon btn-icon-success" title="إضافة حركة">
                                                        <i class="fas fa-plus"></i>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    },

    async loadStockItems() {
        try {
            if (typeof GoogleIntegration !== 'undefined' && GoogleIntegration.sendToAppsScript) {
                const result = await GoogleIntegration.sendToAppsScript('getAllPPEStockItems', {});
                if (result && result.success) {
                    return result.data || [];
                }
            }
            return AppState.appData.ppeStock || [];
        } catch (error) {
            Utils.safeError('خطأ في تحميل أصناف المخزون:', error);
            return AppState.appData.ppeStock || [];
        }
    },

    async showStockItemForm(itemId = null) {
        const isEdit = !!itemId;
        let stockItem = null;
        
        if (isEdit) {
            const stockItems = await this.loadStockItems();
            stockItem = stockItems.find(item => item.itemId === itemId);
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">${isEdit ? 'تعديل صنف' : 'إضافة صنف جديد'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="stock-item-form" class="space-y-4">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">كود الصنف *</label>
                                <input type="text" id="stock-item-code" required class="form-input"
                                    value="${Utils.escapeHTML(stockItem?.itemCode || '')}"
                                    placeholder="أدخل كود الصنف">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">اسم الصنف *</label>
                                <input type="text" id="stock-item-name" required class="form-input"
                                    value="${Utils.escapeHTML(stockItem?.itemName || '')}"
                                    placeholder="أدخل اسم الصنف">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الفئة</label>
                                <input type="text" id="stock-item-category" class="form-input"
                                    value="${Utils.escapeHTML(stockItem?.category || '')}"
                                    placeholder="الفئة">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">حد إعادة الطلب *</label>
                                <input type="number" id="stock-item-min-threshold" required class="form-input" min="0"
                                    value="${stockItem?.minThreshold || 0}"
                                    placeholder="الحد الأدنى">
                            </div>
                            <div class="md:col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">المورد</label>
                                <input type="text" id="stock-item-supplier" class="form-input"
                                    value="${Utils.escapeHTML(stockItem?.supplier || '')}"
                                    placeholder="اسم المورد">
                            </div>
                        </div>
                        <div class="flex items-center justify-end gap-4 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>${isEdit ? 'حفظ التعديلات' : 'إضافة الصنف'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const form = modal.querySelector('#stock-item-form');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            Loading.show();

            try {
                const stockData = {
                    itemId: stockItem?.itemId || Utils.generateId('STOCK'),
                    itemCode: document.getElementById('stock-item-code').value.trim(),
                    itemName: document.getElementById('stock-item-name').value.trim(),
                    category: document.getElementById('stock-item-category').value.trim(),
                    minThreshold: parseFloat(document.getElementById('stock-item-min-threshold').value) || 0,
                    supplier: document.getElementById('stock-item-supplier').value.trim(),
                    stock_IN: stockItem?.stock_IN || 0,
                    stock_OUT: stockItem?.stock_OUT || 0,
                    balance: stockItem?.balance || 0,
                    lastUpdate: new Date().toISOString(),
                    createdAt: stockItem?.createdAt || new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                };

                if (typeof GoogleIntegration !== 'undefined' && GoogleIntegration.sendToAppsScript) {
                    const result = await GoogleIntegration.sendToAppsScript('addOrUpdatePPEStockItem', stockData);
                    if (result && result.success) {
                        Notification.success(`تم ${isEdit ? 'تحديث' : 'إضافة'} الصنف بنجاح`);
                        modal.remove();
                        await this.load();
                    } else {
                        Notification.error(result?.message || 'حدث خطأ أثناء حفظ الصنف');
                    }
                } else {
                    // Fallback to local storage
                    if (!AppState.appData.ppeStock) {
                        AppState.appData.ppeStock = [];
                    }
                    if (isEdit) {
                        const index = AppState.appData.ppeStock.findIndex(item => item.itemId === stockItem.itemId);
                        if (index !== -1) {
                            AppState.appData.ppeStock[index] = stockData;
                        }
                    } else {
                        AppState.appData.ppeStock.push(stockData);
                    }
                    if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                        window.DataManager.save();
                    }
                    Notification.success(`تم ${isEdit ? 'تحديث' : 'إضافة'} الصنف بنجاح`);
                    modal.remove();
                    await this.load();
                }
            } catch (error) {
                Notification.error('حدث خطأ: ' + error.message);
            } finally {
                Loading.hide();
            }
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async showTransactionForm(itemId = null) {
        const stockItems = await this.loadStockItems();
        const selectedItem = itemId ? stockItems.find(item => item.itemId === itemId) : null;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">إضافة حركة (وارد/منصرف)</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="transaction-form" class="space-y-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الصنف *</label>
                            <select id="transaction-item-id" required class="form-input">
                                <option value="">اختر الصنف</option>
                                ${stockItems.map(item => `
                                    <option value="${item.itemId}" ${selectedItem && selectedItem.itemId === item.itemId ? 'selected' : ''}>
                                        ${Utils.escapeHTML(item.itemCode || '')} - ${Utils.escapeHTML(item.itemName || '')}
                                    </option>
                                `).join('')}
                            </select>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">نوع الحركة *</label>
                                <select id="transaction-action" required class="form-input">
                                    <option value="">اختر النوع</option>
                                    <option value="IN">وارد</option>
                                    <option value="OUT">منصرف</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الكمية *</label>
                                <input type="number" id="transaction-quantity" required class="form-input" min="1"
                                    placeholder="الكمية">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">التاريخ *</label>
                                <input type="date" id="transaction-date" required class="form-input"
                                    value="${new Date().toISOString().slice(0, 10)}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">صرف إلى</label>
                                <input type="text" id="transaction-issued-to" class="form-input"
                                    placeholder="اسم المستلم (للمنصرف)">
                            </div>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">ملاحظات</label>
                            <textarea id="transaction-remarks" class="form-input" rows="3"
                                placeholder="ملاحظات إضافية"></textarea>
                        </div>
                        <div class="flex items-center justify-end gap-4 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>حفظ الحركة
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const form = modal.querySelector('#transaction-form');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            Loading.show();

            try {
                const transactionData = {
                    itemId: document.getElementById('transaction-item-id').value,
                    action: document.getElementById('transaction-action').value,
                    quantity: parseFloat(document.getElementById('transaction-quantity').value) || 0,
                    date: new Date(document.getElementById('transaction-date').value).toISOString(),
                    issuedTo: document.getElementById('transaction-issued-to').value.trim(),
                    remarks: document.getElementById('transaction-remarks').value.trim(),
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                };

                if (typeof GoogleIntegration !== 'undefined' && GoogleIntegration.sendToAppsScript) {
                    const result = await GoogleIntegration.sendToAppsScript('addPPETransaction', transactionData);
                    if (result && result.success) {
                        Notification.success('تم إضافة الحركة بنجاح');
                        modal.remove();
                        await this.load();
                    } else {
                        Notification.error(result?.message || 'حدث خطأ أثناء إضافة الحركة');
                    }
                } else {
                    // Fallback to local storage
                    transactionData.id = Utils.generateId('TRANS');
                    if (!AppState.appData.ppeTransactions) {
                        AppState.appData.ppeTransactions = [];
                    }
                    AppState.appData.ppeTransactions.push(transactionData);
                    
                    // Update stock balance locally
                    if (!AppState.appData.ppeStock) {
                        AppState.appData.ppeStock = [];
                    }
                    const stockItem = AppState.appData.ppeStock.find(item => item.itemId === transactionData.itemId);
                    if (stockItem) {
                        if (transactionData.action === 'IN') {
                            stockItem.stock_IN = (parseFloat(stockItem.stock_IN || 0) + transactionData.quantity);
                        } else {
                            stockItem.stock_OUT = (parseFloat(stockItem.stock_OUT || 0) + transactionData.quantity);
                        }
                        stockItem.balance = parseFloat(stockItem.stock_IN || 0) - parseFloat(stockItem.stock_OUT || 0);
                        stockItem.lastUpdate = new Date().toISOString();
                    }
                    
                    if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                        window.DataManager.save();
                    }
                    Notification.success('تم إضافة الحركة بنجاح');
                    modal.remove();
                    await this.load();
                }
            } catch (error) {
                Notification.error('حدث خطأ: ' + error.message);
            } finally {
                Loading.hide();
            }
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async showStockTransactions(itemId) {
        // This will be implemented to show transaction history for a specific item
        Notification.info('عرض سجل الحركات للصنف - قيد التطوير');
    }
};

// Export module to global scope
if (typeof window !== 'undefined') {
    window.PPE = PPE;
}