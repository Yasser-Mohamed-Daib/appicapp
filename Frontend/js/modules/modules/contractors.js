/**
 * Contractors Module
 * ØªÙ… Ø§Ø³ØªØ®Ø±Ø§Ø¬Ù‡ Ù…Ù† app-modules.js
 */
// ===== Contractors Module (إدارة المقاولين) =====
const Contractors = {
    currentTab: 'list',
    currentEvaluationFilter: '',
    approvedFilters: {
        search: '',
        status: '',
        type: '',
        startDate: '',
        endDate: ''
    },

    async load() {
        const section = document.getElementById('contractors-section');
        if (!section) return;

        this.ensureApprovedSetup();
        this.ensureEvaluationSetup();

        const contractorsListHTML = await this.renderContractorsList();
        const approvedSectionHTML = await this.renderApprovedEntitiesSection();
        const evaluationsSectionHTML = await this.renderEvaluationsSection();
        const requirementsSectionHTML = await this.renderRequirementsManagementSection();

        section.innerHTML = `
            <div class="section-header">
                <div class="flex items-center justify-between">
                    <div>
                        <h1 class="section-title">
                            <i class="fas fa-users-cog ml-3"></i>
                            إدارة المقاولين
                        </h1>
                        <p class="section-subtitle">إدارة بيانات المقاولين والمتعاقدين</p>
                    </div>
                    <button id="add-contractor-btn" class="btn-primary" style="display: none;">
                        <i class="fas fa-plus ml-2"></i>
                        إضافة مقاول جديد
                    </button>
                </div>
            </div>
            
            <!-- تبويبات الموديول -->
            <div class="mt-6 mb-4">
                <div class="flex border-b border-gray-200">
                    <button id="contractors-tab-list" class="contractors-tab-btn active px-6 py-3 font-semibold text-blue-600 border-b-2 border-blue-600" onclick="Contractors.switchTab('list')">
                        <i class="fas fa-list ml-2"></i>
                        قائمة المقاولين
                    </button>
                    <button id="contractors-tab-approved" class="contractors-tab-btn px-6 py-3 font-semibold text-gray-500 hover:text-blue-600" onclick="Contractors.switchTab('approved')">
                        <i class="fas fa-check-circle ml-2"></i>
                        قائمة المقاولين والموردين المعتمدين
                    </button>
                    <button id="contractors-tab-evaluations" class="contractors-tab-btn px-6 py-3 font-semibold text-gray-500 hover:text-blue-600" onclick="Contractors.switchTab('evaluations')">
                        <i class="fas fa-clipboard-check ml-2"></i>
                        تقييم وتأهيل المقاولين
                    </button>
                    <button id="contractors-tab-requirements" class="contractors-tab-btn px-6 py-3 font-semibold text-gray-500 hover:text-blue-600" onclick="Contractors.switchTab('requirements')">
                        <i class="fas fa-cog ml-2"></i>
                        إدارة الاشتراطات
                    </button>
                </div>
            </div>
            
            <!-- محتوى التبويبات -->
            <div id="contractors-tab-content">
                <div id="contractors-list-content" class="contractors-tab-content">
                    <div class="content-card">
                        <div class="card-header">
                            <h2 class="card-title"><i class="fas fa-list ml-2"></i>قائمة المقاولين</h2>
                            <button id="add-contractor-btn-list" class="btn-primary">
                                <i class="fas fa-plus ml-2"></i>
                                إضافة مقاول جديد
                            </button>
                        </div>
                        <div class="card-body">
                            <div id="contractors-list">
                                ${contractorsListHTML}
                            </div>
                        </div>
                    </div>
                </div>
                <div id="contractors-approved-content" class="contractors-tab-content" style="display: none;">
                    ${approvedSectionHTML}
                </div>
                <div id="contractors-evaluations-content" class="contractors-tab-content" style="display: none;">
                    ${evaluationsSectionHTML}
                </div>
                <div id="contractors-requirements-content" class="contractors-tab-content" style="display: none;">
                    ${requirementsSectionHTML}
                </div>
            </div>
        `;
        this.setupEventListeners();
    },

    /**
     * التبديل بين التبويبات
     */
    switchTab(tab) {
        this.currentTab = tab;
        
        // تحديث أزرار التبويب
        const tabBtns = document.querySelectorAll('.contractors-tab-btn');
        tabBtns.forEach(btn => {
            btn.classList.remove('active', 'text-blue-600', 'border-b-2', 'border-blue-600');
            btn.classList.add('text-gray-500');
        });
        
        const activeBtn = document.getElementById(`contractors-tab-${tab}`);
        if (activeBtn) {
            activeBtn.classList.add('active', 'text-blue-600', 'border-b-2', 'border-blue-600');
            activeBtn.classList.remove('text-gray-500');
        }
        
        // تبديل المحتوى
        const contents = document.querySelectorAll('.contractors-tab-content');
        contents.forEach(content => {
            content.style.display = 'none';
        });
        
        const activeContent = document.getElementById(`contractors-${tab}-content`);
        if (activeContent) {
            activeContent.style.display = 'block';
        }
        
        // إظهار/إخفاء زر الإضافة حسب التبويب
        const addBtn = document.getElementById('add-contractor-btn');
        const addBtnList = document.getElementById('add-contractor-btn-list');
        
        if (tab === 'list') {
            if (addBtn) addBtn.style.display = 'none';
            if (addBtnList) addBtnList.style.display = 'block';
        } else {
            if (addBtn) addBtn.style.display = 'none';
            if (addBtnList) addBtnList.style.display = 'none';
        }
    },

    async renderContractorsList() {
        const contractors = AppState.appData.contractors || [];
        if (contractors.length === 0) {
            return '<div class="empty-state"><p class="text-gray-500">لا توجد مقاولين مسجلين</p></div>';
        }

        this.ensureRequirementsSetup();

        return `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>اسم المقاول</th>
                        <th>نوع الخدمة</th>
                        <th>رقم العقد</th>
                        <th>تاريخ البدء</th>
                        <th>تاريخ الانتهاء</th>
                        <th>حالة الاشتراطات</th>
                        <th>الحالة</th>
                        <th>الإجراءات</th>
                    </tr>
                </thead>
                <tbody>
                    ${contractors.map(contractor => {
            const reqStatus = this.getContractorRequirementsStatus(contractor.id);
            const reqBadge = reqStatus.allMet
                ? '<span class="badge badge-success">مستوفي</span>'
                : `<span class="badge badge-warning">${reqStatus.completed}/${reqStatus.total}</span>`;

            return `
                        <tr>
                            <td>${Utils.escapeHTML(contractor.name || '')}</td>
                            <td>${Utils.escapeHTML(contractor.serviceType || '')}</td>
                            <td>${Utils.escapeHTML(contractor.contractNumber || '')}</td>
                            <td>${contractor.startDate ? Utils.formatDate(contractor.startDate) : '-'}</td>
                            <td>${contractor.endDate ? Utils.formatDate(contractor.endDate) : '-'}</td>
                            <td>${reqBadge}</td>
                            <td>
                                <span class="badge badge-${contractor.status === 'نشط' ? 'success' : contractor.status === 'منتهي' ? 'danger' : 'warning'}">
                                    ${contractor.status || '-'}
                                </span>
                            </td>
                            <td>
                                <div class="flex items-center gap-2">
                                    <button onclick="Contractors.viewContractor('${contractor.id}')" class="btn-icon btn-icon-primary" title="عرض المقاول">
                                        <i class="fas fa-eye"></i>
                                    </button>
                                    <button onclick="Contractors.editContractor('${contractor.id}')" class="btn-icon btn-icon-info" title="تعديل المقاول">
                                        <i class="fas fa-edit"></i>
                                    </button>
                                    <button onclick="Contractors.showEvaluationForm('${contractor.id}')" class="btn-icon btn-icon-success" title="إضافة تقييم">
                                        <i class="fas fa-clipboard-check"></i>
                                    </button>
                                    <button onclick="Contractors.openEvaluationHistory('${contractor.id}')" class="btn-icon btn-icon-warning" title="سجل التقييمات">
                                        <i class="fas fa-clipboard-list"></i>
                                    </button>
                                </div>
                            </td>
                        </tr>
                    `;
        }).join('')}
                </tbody>
            </table>
        `;
    },

    normalizeApprovedStatus(value) {
        const normalized = (value || '').toString().trim().toLowerCase();
        if (!normalized) return 'under_review';
        if (['approved', 'معتمد', 'accept', 'accepted', 'active', 'valid', 'pass'].includes(normalized)) {
            return 'approved';
        }
        if (['rejected', 'مرفوض', 'رفض', 'cancelled', 'canceled', 'denied', 'invalid', 'expired'].includes(normalized)) {
            return 'rejected';
        }
        return 'under_review';
    },

    normalizeApprovedEntityType(value) {
        const normalized = (value || '').toString().trim().toLowerCase();
        if (['supplier', 'مورد', 'مورّد', 'vendor'].includes(normalized)) {
            return 'supplier';
        }
        return 'contractor';
    },

    getApprovedStatusLabel(status) {
        return APPROVED_ENTITY_STATUS_OPTIONS[status] || 'تحت المراجعة';
    },

    getApprovedTypeLabel(entityType) {
        return APPROVED_ENTITY_TYPE_OPTIONS[entityType] || APPROVED_ENTITY_TYPE_OPTIONS.contractor;
    },

    getApprovedStatusBadgeClass(status) {
        if (status === 'approved') return 'badge-success';
        if (status === 'under_review') return 'badge-warning';
        return 'badge-danger';
    },

    isApprovalExpired(record) {
        if (!record?.expiryDate) return false;
        const expiry = new Date(record.expiryDate);
        if (Number.isNaN(expiry.getTime())) return false;
        const today = new Date();
        expiry.setHours(0, 0, 0, 0);
        today.setHours(0, 0, 0, 0);
        return expiry < today;
    },

    isApprovalActive(record, includeExpired = false) {
        if (!record || record.status !== 'approved') return false;
        if (includeExpired) return true;
        return !this.isApprovalExpired(record);
    },

    ensureApprovedSetup() {
        const collection = AppState.appData.approvedContractors;
        if (!Array.isArray(collection)) {
            AppState.appData.approvedContractors = [];
            return;
        }

        let mutated = false;
        AppState.appData.approvedContractors = collection.map((item) => {
            const normalized = Object.assign({}, item);
            if (!normalized.id) {
                normalized.id = Utils.generateId('APPCON');
                mutated = true;
            }

            const companyName = (normalized.companyName || normalized.name || '').trim();
            if (companyName !== normalized.companyName) {
                normalized.companyName = companyName;
                mutated = true;
            }

            const entityType = this.normalizeApprovedEntityType(normalized.entityType || normalized.type);
            if (entityType !== normalized.entityType) {
                normalized.entityType = entityType;
                mutated = true;
            }

            const serviceType = (normalized.serviceType || normalized.activity || normalized.service || '').trim();
            if (serviceType !== normalized.serviceType) {
                normalized.serviceType = serviceType;
                mutated = true;
            }

            const licenseNumber = (normalized.licenseNumber || normalized.commercialNumber || normalized.license || '').trim();
            if (licenseNumber !== normalized.licenseNumber) {
                normalized.licenseNumber = licenseNumber;
                mutated = true;
            }

            const safetyReviewer = (normalized.safetyReviewer || normalized.reviewer || '').trim();
            if (safetyReviewer !== normalized.safetyReviewer) {
                normalized.safetyReviewer = safetyReviewer;
                mutated = true;
            }

            const notes = (normalized.notes || normalized.remark || '').trim();
            if (notes !== normalized.notes) {
                normalized.notes = notes;
                mutated = true;
            }

            const status = this.normalizeApprovedStatus(normalized.status || normalized.statusLabel);
            if (status !== normalized.status) {
                normalized.status = status;
                mutated = true;
            }

            normalized.approvalDate = normalized.approvalDate || normalized.accreditationDate || '';
            normalized.expiryDate = normalized.expiryDate || normalized.expirationDate || '';
            normalized.createdAt = normalized.createdAt || new Date().toISOString();
            normalized.updatedAt = normalized.updatedAt || new Date().toISOString();
            normalized.isoCode = normalized.isoCode || normalized.code || '';

            return normalized;
        });

        if (mutated) {
            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        }
    },

    getFilteredApprovedEntities() {
        this.ensureApprovedSetup();
        const records = (AppState.appData.approvedContractors || []).slice();
        if (records.length === 0) return [];

        const { search, status, type, startDate, endDate } = this.approvedFilters;
        const normalizedSearch = (search || '').trim().toLowerCase();
        const hasSearch = normalizedSearch.length > 0;
        const fromDate = startDate ? new Date(startDate) : null;
        const toDate = endDate ? new Date(endDate) : null;
        if (toDate) {
            toDate.setHours(23, 59, 59, 999);
        }

        return records.filter((record) => {
            if (status && record.status !== status) return false;
            if (type && record.entityType !== type) return false;

            const approvalDate = record.approvalDate ? new Date(record.approvalDate) : null;
            if (fromDate && approvalDate && approvalDate < fromDate) return false;
            if (toDate && approvalDate && approvalDate > toDate) return false;

            if (hasSearch) {
                const haystack = [
                    record.companyName,
                    record.serviceType,
                    record.licenseNumber,
                    record.safetyReviewer,
                    record.notes,
                    this.getApprovedStatusLabel(record.status),
                    this.getApprovedTypeLabel(record.entityType)
                ].join(' ').toLowerCase();
                if (!haystack.includes(normalizedSearch)) return false;
            }
            return true;
        }).sort((a, b) => {
            const dateA = new Date(a.approvalDate || a.createdAt || 0);
            const dateB = new Date(b.approvalDate || b.createdAt || 0);
            return dateB - dateA;
        });
    },

    renderApprovedEntitiesSection() {
        const tableHtml = this.renderApprovedEntitiesTable(this.getFilteredApprovedEntities());
        const statusOptions = Object.entries(APPROVED_ENTITY_STATUS_OPTIONS).map(([value, label]) => `
            <option value="${value}" ${this.approvedFilters.status === value ? 'selected' : ''}>${label}</option>
        `).join('');
        const typeOptions = Object.entries(APPROVED_ENTITY_TYPE_OPTIONS).map(([value, label]) => `
            <option value="${value}" ${this.approvedFilters.type === value ? 'selected' : ''}>${label}</option>
        `).join('');

        return `
            <div class="content-card" id="approved-contractors-card">
                <div class="card-header">
                    <div class="flex items-center justify-between flex-wrap gap-4">
                        <h2 class="card-title flex items-center gap-2">
                            <i class="fas fa-check-circle ml-2"></i>
                            قائمة المقاولين والموردين المعتمدين
                        </h2>
                        <div class="flex items-center gap-2 flex-wrap">
                            <button id="export-approved-contractors-pdf-btn" class="btn-secondary">
                                <i class="fas fa-file-pdf ml-2"></i>
                                تصدير PDF
                            </button>
                            <button id="export-approved-contractors-excel-btn" class="btn-success">
                                <i class="fas fa-file-excel ml-2"></i>
                                تصدير Excel
                            </button>
                            <button id="add-approved-contractor-btn" class="btn-primary">
                                <i class="fas fa-plus ml-2"></i>
                                إضافة جهة معتمدة
                            </button>
                        </div>
                    </div>
                </div>
                <div class="card-body space-y-4">
                    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">بحث عام</label>
                            <input type="text" id="approved-contractors-search" class="form-input" placeholder="بحث بالاسم، الخدمة، الترخيص..." value="${Utils.escapeHTML(this.approvedFilters.search)}">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الحالة</label>
                            <select id="approved-contractors-status" class="form-input">
                                <option value="">جميع الحالات</option>
                                ${statusOptions}
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">نوع الجهة</label>
                            <select id="approved-contractors-type" class="form-input">
                                <option value="">جميع الأنواع</option>
                                ${typeOptions}
                            </select>
                        </div>
                        <div class="flex flex-col md:flex-row gap-3 md:col-span-2 xl:col-span-1">
                            <div class="flex-1">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ الاعتماد من</label>
                                <input type="date" id="approved-contractors-start" class="form-input" value="${this.approvedFilters.startDate || ''}">
                            </div>
                            <div class="flex-1">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">إلى</label>
                                <input type="date" id="approved-contractors-end" class="form-input" value="${this.approvedFilters.endDate || ''}">
                            </div>
                        </div>
                    </div>
                    <div class="flex justify-end">
                        <button id="approved-contractors-reset" class="btn-secondary btn-sm">
                            <i class="fas fa-undo-alt ml-2"></i>
                            إعادة تعيين الفلاتر
                        </button>
                    </div>
                    <div id="approved-contractors-container">
                        ${tableHtml}
                    </div>
                </div>
            </div>
        `;
    },

    renderApprovedEntitiesTable(records) {
        if (!records || records.length === 0) {
            return `
                <div class="empty-state">
                    <i class="fas fa-clipboard-check text-4xl text-gray-300 mb-3"></i>
                    <p class="text-gray-500">لا توجد جهات معتمدة مسجلة حالياً.</p>
                </div>
            `;
        }

        const rowsHtml = records.map((record) => {
            const statusBadgeClass = this.getApprovedStatusBadgeClass(record.status);
            const statusLabel = this.getApprovedStatusLabel(record.status);
            const typeLabel = this.getApprovedTypeLabel(record.entityType);
            const approvalDate = record.approvalDate ? Utils.formatDate(record.approvalDate) : '—';
            const expiryDate = record.expiryDate ? Utils.formatDate(record.expiryDate) : '—';
            const isExpired = this.isApprovalExpired(record);
            const expiryBadge = isExpired ? '<span class="badge badge-danger ml-2">منتهي</span>' : '';

            return `
                <tr>
                    <td>
                        <div class="font-semibold text-gray-800">${Utils.escapeHTML(record.companyName || '')}</div>
                        <div class="text-xs text-gray-500 mt-1">${Utils.escapeHTML(record.serviceType || '')}</div>
                    </td>
                    <td>${typeLabel}</td>
                    <td>${Utils.escapeHTML(record.licenseNumber || '') || '—'}</td>
                    <td>${approvalDate}</td>
                    <td>${expiryDate} ${expiryBadge}</td>
                    <td>${Utils.escapeHTML(record.safetyReviewer || '') || '—'}</td>
                    <td>
                        <span class="badge ${statusBadgeClass}">
                            ${statusLabel}
                        </span>
                    </td>
                    <td>${Utils.escapeHTML(record.notes || '') || '—'}</td>
                    <td>
                        <div class="flex items-center gap-2">
                            <button class="btn-icon btn-icon-info" title="عرض التفاصيل" onclick="Contractors.viewApprovedEntity('${record.id}')">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button class="btn-icon btn-icon-primary" title="تعديل" onclick="Contractors.showApprovedEntityForm('${record.id}')">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn-icon btn-icon-danger" title="حذف" onclick="Contractors.deleteApprovedEntity('${record.id}')">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        return `
            <div class="table-wrapper">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>اسم الشركة / المقاول</th>
                            <th>نوع الجهة</th>
                            <th>السجل التجاري / الترخيص</th>
                            <th>تاريخ الاعتماد</th>
                            <th>تاريخ انتهاء الاعتماد</th>
                            <th>مسؤول السلامة للمراجعة</th>
                            <th>الحالة</th>
                            <th>ملاحظات</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                </table>
            </div>
        `;
    },

    refreshApprovedEntitiesList() {
        const container = document.getElementById('approved-contractors-container');
        if (!container) return;
        container.innerHTML = this.renderApprovedEntitiesTable(this.getFilteredApprovedEntities());
    },

    handleApprovedFilterChange(field, value) {
        if (!Object.prototype.hasOwnProperty.call(this.approvedFilters, field)) return;
        this.approvedFilters[field] = value;
        this.refreshApprovedEntitiesList();
    },

    resetApprovedFilters() {
        this.approvedFilters = {
            search: '',
            status: '',
            type: '',
            startDate: '',
            endDate: ''
        };

        const searchInput = document.getElementById('approved-contractors-search');
        const statusSelect = document.getElementById('approved-contractors-status');
        const typeSelect = document.getElementById('approved-contractors-type');
        const startInput = document.getElementById('approved-contractors-start');
        const endInput = document.getElementById('approved-contractors-end');

        if (searchInput) searchInput.value = '';
        if (statusSelect) statusSelect.value = '';
        if (typeSelect) typeSelect.value = '';
        if (startInput) startInput.value = '';
        if (endInput) endInput.value = '';

        this.refreshApprovedEntitiesList();
    },

    getActiveApprovedEntities(options = {}) {
        this.ensureApprovedSetup();
        const includeExpired = options.includeExpired === true;
        let list = (AppState.appData.approvedContractors || []).filter((record) => this.isApprovalActive(record, includeExpired));

        // تصفية المقاولين بناءً على استيفاء الاشتراطات
        list = list.filter(record => {
            if (record.contractorId) {
                // إذا كان هناك معرف مقاول، نتحقق من الاشتراطات
                return this.checkAllRequirementsMet(record.contractorId);
            }
            // إذا لم يكن هناك معرف مقاول، نعتبره معتمداً (للتوافق مع البيانات القديمة)
            return true;
        });

        return list.sort((a, b) => (a.companyName || '').localeCompare(b.companyName || '', 'ar', { sensitivity: 'base' }));
    },

    getApprovedOptions(includeExpired = false) {
        return this.getActiveApprovedEntities({ includeExpired }).map((record) => ({
            id: record.id,
            name: record.companyName,
            entityType: record.entityType,
            serviceType: record.serviceType,
            licenseNumber: record.licenseNumber
        }));
    },

    getApprovedEntityMap(includeExpired = false) {
        return new Map(this.getApprovedOptions(includeExpired).map((item) => [item.id, item]));
    },

    showApprovedEntityForm(id = null) {
        this.ensureApprovedSetup();
        const existing = id ? (AppState.appData.approvedContractors || []).find((item) => item.id === id) : null;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 720px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-check-circle ml-2"></i>
                        ${existing ? 'تعديل جهة معتمدة' : 'إضافة جهة معتمدة'}
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <form id="approved-contractor-form" class="space-y-5">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">اسم الشركة / المقاول *</label>
                            <input type="text" id="approved-company-name" class="form-input" required value="${Utils.escapeHTML(existing?.companyName || '')}" placeholder="مثال: شركة السلامة المتقدمة">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">نوع الجهة *</label>
                            <select id="approved-entity-type" class="form-input" required>
                                <option value="contractor" ${existing?.entityType === 'supplier' ? '' : 'selected'}>مقاول</option>
                                <option value="supplier" ${existing?.entityType === 'supplier' ? 'selected' : ''}>مورد</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">النشاط / نوع الخدمة *</label>
                            <input type="text" id="approved-service-type" class="form-input" required value="${Utils.escapeHTML(existing?.serviceType || '')}" placeholder="مثال: أعمال الصيانة الكهربائية">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">رقم السجل التجاري / الترخيص</label>
                            <input type="text" id="approved-license-number" class="form-input" value="${Utils.escapeHTML(existing?.licenseNumber || '')}" placeholder="رقم السجل التجاري أو بيانات الترخيص">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ الاعتماد *</label>
                            <input type="date" id="approved-approval-date" class="form-input" required value="${existing?.approvalDate ? new Date(existing.approvalDate).toISOString().slice(0, 10) : ''}">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ انتهاء الاعتماد *</label>
                            <input type="date" id="approved-expiry-date" class="form-input" required value="${existing?.expiryDate ? new Date(existing.expiryDate).toISOString().slice(0, 10) : ''}">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">مسؤول السلامة للمراجعة</label>
                            <input type="text" id="approved-safety-reviewer" class="form-input" value="${Utils.escapeHTML(existing?.safetyReviewer || '')}" placeholder="اسم المسؤول عن مراجعة الاعتماد">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">حالة الاعتماد *</label>
                            <select id="approved-status" class="form-input" required>
                                <option value="approved" ${existing?.status === 'approved' ? 'selected' : ''}>معتمد</option>
                                <option value="under_review" ${existing?.status === 'under_review' || !existing ? 'selected' : ''}>تحت المراجعة</option>
                                <option value="rejected" ${existing?.status === 'rejected' ? 'selected' : ''}>مرفوض</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label class="block text-sm font-semibold text-gray-700 mb-2">ملاحظات</label>
                        <textarea id="approved-notes" class="form-input" rows="3" placeholder="ملاحظات إضافية">${Utils.escapeHTML(existing?.notes || '')}</textarea>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                        <button type="submit" class="btn-primary">
                            <i class="fas fa-save ml-2"></i>
                            ${existing ? 'تحديث' : 'حفظ'}
                        </button>
                    </div>
                </form>
            </div>
        `;

        document.body.appendChild(modal);

        const form = modal.querySelector('#approved-contractor-form');
        form?.addEventListener('submit', (event) => {
            event.preventDefault();
            try {
                const companyName = form.querySelector('#approved-company-name')?.value.trim();
                const entityType = form.querySelector('#approved-entity-type')?.value;
                const serviceType = form.querySelector('#approved-service-type')?.value.trim();
                const licenseNumber = form.querySelector('#approved-license-number')?.value.trim() || '';
                const approvalDate = form.querySelector('#approved-approval-date')?.value;
                const expiryDate = form.querySelector('#approved-expiry-date')?.value;
                const safetyReviewer = form.querySelector('#approved-safety-reviewer')?.value.trim() || '';
                const status = form.querySelector('#approved-status')?.value;
                const notes = form.querySelector('#approved-notes')?.value.trim() || '';

                if (!companyName || !serviceType || !approvalDate || !expiryDate) {
                    Notification.warning('يرجى تعبئة الحقول الأساسية (الاسم، نوع الخدمة، تاريخ الاعتماد، تاريخ الانتهاء)');
                    return;
                }

                const approvalISO = new Date(approvalDate).toISOString();
                const expiryISO = new Date(expiryDate).toISOString();
                if (new Date(expiryISO) < new Date(approvalISO)) {
                    Notification.warning('تاريخ انتهاء الاعتماد يجب أن يكون بعد تاريخ الاعتماد');
                    return;
                }

                const record = {
                    id: existing?.id || Utils.generateId('APPCON'),
                    companyName,
                    entityType: this.normalizeApprovedEntityType(entityType),
                    serviceType,
                    licenseNumber,
                    approvalDate: approvalISO,
                    expiryDate: expiryISO,
                    safetyReviewer,
                    status: this.normalizeApprovedStatus(status),
                    notes,
                    isoCode: existing?.isoCode || (typeof generateISOCode === 'function' ? generateISOCode('APPCON', AppState.appData.approvedContractors) : ''),
                    createdAt: existing?.createdAt || new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                };

                this.persistApprovedEntity(record, existing);
                Notification.success(existing ? 'تم تحديث بيانات الجهة المعتمدة' : 'تم حفظ الجهة المعتمدة بنجاح');
                modal.remove();
            } catch (error) {
                Utils.safeError('خطأ في حفظ بيانات الجهات المعتمدة:', error);
                Notification.error('تعذر حفظ بيانات الجهة: ' + error.message);
            }
        });

        modal.addEventListener('click', (event) => {
            if (event.target === modal) modal.remove();
        });
    },

    viewApprovedEntity(id) {
        this.ensureApprovedSetup();
        const record = (AppState.appData.approvedContractors || []).find((item) => item.id === id);
        if (!record) {
            Notification.error('السجل المطلوب غير موجود');
            return;
        }

        const statusLabel = this.getApprovedStatusLabel(record.status);
        const typeLabel = this.getApprovedTypeLabel(record.entityType);
        const approvalDate = record.approvalDate ? Utils.formatDate(record.approvalDate) : '—';
        const expiryDate = record.expiryDate ? Utils.formatDate(record.expiryDate) : '—';
        const expiredBadge = this.isApprovalExpired(record) ? '<span class="badge badge-danger ml-2">منتهي</span>' : '';

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 680px;">
                <div class="modal-header">
                    <h2 class="modal-title"><i class="fas fa-id-card ml-2"></i>تفاصيل الجهة المعتمدة</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body space-y-4">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="text-sm font-semibold text-gray-600">اسم الشركة / المقاول</label>
                            <p class="text-gray-800">${Utils.escapeHTML(record.companyName || '')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">نوع الجهة</label>
                            <p class="text-gray-800">${typeLabel}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">النشاط / نوع الخدمة</label>
                            <p class="text-gray-800">${Utils.escapeHTML(record.serviceType || '')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">السجل التجاري / الترخيص</label>
                            <p class="text-gray-800">${Utils.escapeHTML(record.licenseNumber || '') || '—'}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">تاريخ الاعتماد</label>
                            <p class="text-gray-800">${approvalDate}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">تاريخ انتهاء الاعتماد</label>
                            <p class="text-gray-800">${expiryDate} ${expiredBadge}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">مسؤول السلامة للمراجعة</label>
                            <p class="text-gray-800">${Utils.escapeHTML(record.safetyReviewer || '') || '—'}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">حالة الاعتماد</label>
                            <span class="badge ${this.getApprovedStatusBadgeClass(record.status)} mt-1">${statusLabel}</span>
                        </div>
                    </div>
                    ${record.notes ? `
                        <div class="bg-gray-50 border border-gray-200 rounded p-3">
                            <label class="text-sm font-semibold text-gray-600 block mb-2">ملاحظات</label>
                            <p class="text-gray-700 whitespace-pre-line">${Utils.escapeHTML(record.notes)}</p>
                        </div>
                    ` : ''}
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-success" onclick="Contractors.exportApprovedEntitiesPDF('${record.id}')">
                        <i class="fas fa-file-pdf ml-2"></i>
                        تصدير PDF
                    </button>
                    <button class="btn-primary" onclick="Contractors.showApprovedEntityForm('${record.id}'); this.closest('.modal-overlay').remove();">
                        <i class="fas fa-edit ml-2"></i>
                        تعديل
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        modal.addEventListener('click', (event) => {
            if (event.target === modal) modal.remove();
        });
    },

    persistApprovedEntity(record, existing = null) {
        this.ensureApprovedSetup();
        const collection = AppState.appData.approvedContractors || [];

        if (existing) {
            const index = collection.findIndex((item) => item.id === existing.id);
            if (index !== -1) {
                collection[index] = record;
            } else {
                collection.push(record);
            }
        } else {
            collection.push(record);
        }

        AppState.appData.approvedContractors = collection;
        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }

        try {
            GoogleIntegration.autoSave?.('ApprovedContractors', AppState.appData.approvedContractors);
        } catch (error) {
            Utils.safeWarn('فشل الحفظ التلقائي لجهات الاعتماد:', error);
        }

        this.refreshApprovedEntitiesList();
    },

    deleteApprovedEntity(id) {
        if (!id) return;
        if (!confirm('هل أنت متأكد من حذف هذه الجهة من قائمة الاعتماد؟')) {
            return;
        }

        this.ensureApprovedSetup();
        const collection = AppState.appData.approvedContractors || [];
        const index = collection.findIndex((item) => item.id === id);
        if (index === -1) {
            Notification.error('السجل المطلوب غير موجود');
            return;
        }

        collection.splice(index, 1);
        AppState.appData.approvedContractors = collection;
        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        try {
            GoogleIntegration.autoSave?.('ApprovedContractors', AppState.appData.approvedContractors);
        } catch (error) {
            Utils.safeWarn('فشل تحديث الجهات المعتمدة في الحفظ السحابي:', error);
        }

        this.refreshApprovedEntitiesList();
        Notification.success('تم حذف الجهة المعتمدة بنجاح');
    },

    exportApprovedEntitiesExcel() {
        this.ensureApprovedSetup();
        const records = this.getFilteredApprovedEntities();
        if (!records.length) {
            Notification.warning('لا توجد بيانات لتصديرها');
            return;
        }

        if (typeof XLSX === 'undefined') {
            Notification.error('مكتبة SheetJS غير محمّلة. يرجى تحديث الصفحة أو تحميل المكتبة.');
            return;
        }

        const data = records.map((record) => ({
            'اسم الشركة / المقاول': record.companyName || '',
            'نوع الجهة': this.getApprovedTypeLabel(record.entityType),
            'النشاط / نوع الخدمة': record.serviceType || '',
            'السجل التجاري / الترخيص': record.licenseNumber || '',
            'تاريخ الاعتماد': record.approvalDate ? Utils.formatDate(record.approvalDate) : '',
            'تاريخ انتهاء الاعتماد': record.expiryDate ? Utils.formatDate(record.expiryDate) : '',
            'مسؤول السلامة': record.safetyReviewer || '',
            'الحالة': this.getApprovedStatusLabel(record.status),
            'ملاحظات': record.notes || ''
        }));

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(data);
        ws['!cols'] = [
            { wch: 30 },
            { wch: 16 },
            { wch: 28 },
            { wch: 24 },
            { wch: 16 },
            { wch: 18 },
            { wch: 22 },
            { wch: 16 },
            { wch: 40 }
        ];
        XLSX.utils.book_append_sheet(wb, ws, 'الجهات المعتمدة');
        const fileName = `الجهات_المعتمدة_${new Date().toISOString().slice(0, 10)}.xlsx`;
        XLSX.writeFile(wb, fileName);
        Notification.success('تم تصدير قائمة الجهات المعتمدة بنجاح');
    },

    exportApprovedEntitiesPDF(id = null) {
        this.ensureApprovedSetup();
        const records = id
            ? (AppState.appData.approvedContractors || []).filter((item) => item.id === id)
            : this.getFilteredApprovedEntities();

        if (!records.length) {
            Notification.warning('لا توجد بيانات لتصديرها');
            return;
        }

        try {
            Loading.show();
            const rowsHtml = records.map((record, index) => `
                <tr>
                    <td>${index + 1}</td>
                    <td>${Utils.escapeHTML(record.companyName || '')}</td>
                    <td>${this.getApprovedTypeLabel(record.entityType)}</td>
                    <td>${Utils.escapeHTML(record.serviceType || '')}</td>
                    <td>${Utils.escapeHTML(record.licenseNumber || '')}</td>
                    <td>${record.approvalDate ? Utils.formatDate(record.approvalDate) : '-'}</td>
                    <td>${record.expiryDate ? Utils.formatDate(record.expiryDate) : '-'}</td>
                    <td>${Utils.escapeHTML(record.safetyReviewer || '')}</td>
                    <td>${this.getApprovedStatusLabel(record.status)}</td>
                    <td>${Utils.escapeHTML(record.notes || '')}</td>
                </tr>
            `).join('');

            const content = `
                <div class="section-title">بيانات الجهات المعتمدة</div>
                <table>
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>الجهة</th>
                            <th>النوع</th>
                            <th>النشاط / الخدمة</th>
                            <th>السجل التجاري / الترخيص</th>
                            <th>تاريخ الاعتماد</th>
                            <th>تاريخ الانتهاء</th>
                            <th>مسؤول السلامة</th>
                            <th>الحالة</th>
                            <th>ملاحظات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                </table>
            `;

            const formCode = id
                ? (records[0]?.isoCode || `APPCON-${records[0]?.id?.substring(0, 6) || ''}`)
                : `APPCON-LIST-${new Date().toISOString().slice(0, 10)}`;

            const htmlContent = typeof FormHeader !== 'undefined' && typeof FormHeader.generatePDFHTML === 'function'
                ? FormHeader.generatePDFHTML(
                    formCode,
                    id ? 'نموذج جهة معتمدة' : 'قائمة الجهات المعتمدة',
                    content,
                    false,
                    true,
                    { version: '1.0', qrData: id ? `approved-contractor:${id}` : 'approved-contractors:list' },
                    records.reduce((earliest, record) => {
                        const created = new Date(record.createdAt || record.approvalDate || new Date());
                        if (!earliest || created < earliest) return created;
                        return earliest;
                    }, null) || new Date(),
                    new Date()
                )
                : content;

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
                Notification.error('يرجى السماح بنوافذ منبثقة للطباعة');
            }
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في تصدير الجهات المعتمدة:', error);
            Notification.error('فشل في تصدير قائمة الجهات المعتمدة: ' + error.message);
        }
    },

    async renderEvaluationsSection() {
        const approvedOptions = this.getApprovedOptions(true);
        const legacyContractors = AppState.appData.contractors || [];
        const filterOptions = approvedOptions.length > 0 ? approvedOptions : legacyContractors.map(contractor => ({
            id: contractor.id,
            name: contractor.name || contractor.company || contractor.contractorName || ''
        }));
        const options = filterOptions.length
            ? filterOptions.map(contractor => `<option value="${contractor.id}">${Utils.escapeHTML(contractor.name || '')}</option>`).join('')
            : '';
        const hasContractors = filterOptions.length > 0;
        const evaluationsTable = this.renderEvaluationsTable(this.currentEvaluationFilter || '');
        const isAdmin = (AppState.currentUser && AppState.currentUser.role === 'admin');

        return `
            <div class="content-card" id="contractor-evaluation-card">
                <div class="card-header">
                    <div class="flex items-center justify-between flex-wrap gap-4">
                        <h2 class="card-title flex items-center gap-2">
                            <i class="fas fa-clipboard-check ml-2"></i>
                            تقييم وتأهيل المقاولين
                        </h2>
                        <div class="flex items-center gap-3 flex-wrap">
                            <select id="contractor-evaluation-filter" class="form-input" style="min-width: 220px;">
                                <option value="">جميع المقاولين</option>
                                ${options}
                            </select>
                            <button id="add-contractor-evaluation-btn" class="btn-primary" ${hasContractors ? '' : 'disabled'}>
                                <i class="fas fa-plus ml-2"></i>
                                إضافة تقييم
                            </button>
                            ${isAdmin ? `
                                <button id="contractor-evaluation-settings-btn" class="btn-secondary">
                                    <i class="fas fa-sliders-h ml-2"></i>
                                    تعديل بنود التقييم
                                </button>
                            ` : ''}
                        </div>
                    </div>
                </div>
                <div class="card-body">
                    <div id="contractor-evaluations-container">
                        ${evaluationsTable}
                    </div>
                </div>
            </div>
        `;
    },

    renderEvaluationsTable(contractorId = '') {
        const records = (AppState.appData.contractorEvaluations || []).slice().sort((a, b) => {
            const dateA = new Date(a.evaluationDate || a.createdAt || 0);
            const dateB = new Date(b.evaluationDate || b.createdAt || 0);
            return dateB - dateA;
        }).filter(record => !contractorId || record.contractorId === contractorId);

        if (records.length === 0) {
            return `
                <div class="empty-state">
                    <i class="fas fa-clipboard-check text-4xl text-gray-300 mb-3"></i>
                    <p class="text-gray-500">لا توجد تقييمات مسجلة${contractorId ? ' لهذا المقاول' : ''}</p>
                </div>
            `;
        }

        return `
            <div class="table-wrapper">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>المقاول</th>
                            <th>تاريخ التقييم</th>
                            <th>المقيّم</th>
                            <th>الموقع / المشروع</th>
                            <th>عدد البنود المطابقة</th>
                            <th>إجمالي البنود</th>
                            <th>النسبة</th>
                            <th>التقييم النهائي</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${records.map(record => `
                            <tr>
                                <td>${Utils.escapeHTML(record.contractorName || '')}</td>
                                <td>${record.evaluationDate ? Utils.formatDate(record.evaluationDate) : '-'}</td>
                                <td>${Utils.escapeHTML(record.evaluatorName || '')}</td>
                                <td>${Utils.escapeHTML(record.projectName || record.location || '')}</td>
                                <td>${record.compliantCount ?? 0}</td>
                                <td>${record.totalItems ?? (record.items ? record.items.length : 0)}</td>
                                <td>${typeof record.finalScore === 'number' ? record.finalScore.toFixed(0) + '%' : '-'}</td>
                                <td>
                                    <span class="badge ${record.finalScore >= 90 ? 'badge-success' : record.finalScore >= 75 ? 'badge-info' : record.finalScore >= 60 ? 'badge-warning' : 'badge-danger'}">
                                        ${Utils.escapeHTML(record.finalRating || '')}
                                    </span>
                                </td>
                                <td>
                                    <div class="flex items-center gap-2">
                                        <button class="btn-icon btn-icon-info" title="عرض التفاصيل" onclick="Contractors.viewEvaluation('${record.id}')">
                                            <i class="fas fa-eye"></i>
                                        </button>
                                        <button class="btn-icon btn-icon-primary" title="تعديل التقييم" onclick="Contractors.showEvaluationForm('${record.contractorId}', ${JSON.stringify(record).replace(/"/g, '&quot;')})">
                                            <i class="fas fa-edit"></i>
                                        </button>
                                        <button class="btn-icon btn-icon-success" title="تصدير PDF" onclick="Contractors.exportEvaluationPDF('${record.id}')">
                                            <i class="fas fa-file-pdf"></i>
                                        </button>
                                        <button class="btn-icon btn-icon-danger" title="حذف التقييم" onclick="Contractors.deleteEvaluation('${record.id}')">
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
    },

    async renderRequirementsManagementSection() {
        const isAdmin = (AppState.currentUser && AppState.currentUser.role === 'admin');
        if (!isAdmin) {
            return `
                <div class="content-card">
                    <div class="card-body">
                        <div class="empty-state">
                            <i class="fas fa-lock text-4xl text-gray-300 mb-3"></i>
                            <p class="text-gray-500">هذه الصفحة متاحة للمدير فقط</p>
                        </div>
                    </div>
                </div>
            `;
        }

        this.ensureRequirementsSetup();
        const requirements = this.getApprovalRequirements();

        return `
            <div class="content-card">
                <div class="card-header">
                    <h2 class="card-title">
                        <i class="fas fa-cog ml-2"></i>
                        إدارة اشتراطات اعتماد المقاولين
                    </h2>
                </div>
                <div class="card-body">
                    <div class="mb-4 p-3 bg-blue-50 border border-blue-200 rounded">
                        <p class="text-sm text-blue-800">
                            <i class="fas fa-info-circle ml-2"></i>
                            يمكنك إضافة أو تعديل أو حذف الاشتراطات المطلوبة لاعتماد المقاولين. 
                            المقاولون لن يظهرون في قائمة المعتمدين إلا بعد استيفاء جميع الاشتراطات المطلوبة.
                        </p>
                    </div>
                    
                    <div id="requirements-list" class="space-y-3 mb-4">
                        ${requirements.map((req, index) => `
                            <div class="p-3 border rounded bg-white" data-requirement-id="${req.id}">
                                <div class="flex items-start gap-3">
                                    <div class="flex-1">
                                        <div class="flex items-center gap-2 mb-2">
                                            <span class="text-sm font-semibold text-gray-600">#${index + 1}</span>
                                            <input type="text" 
                                                class="form-input flex-1" 
                                                value="${Utils.escapeHTML(req.label)}"
                                                data-field="label"
                                                placeholder="اسم الاشتراط">
                                        </div>
                                        <div class="grid grid-cols-2 gap-2 mt-2">
                                            <select class="form-input" data-field="type">
                                                <option value="document" ${req.type === 'document' ? 'selected' : ''}>مستند</option>
                                                <option value="checkbox" ${req.type === 'checkbox' ? 'selected' : ''}>مربع اختيار</option>
                                                <option value="text" ${req.type === 'text' ? 'selected' : ''}>نص</option>
                                            </select>
                                            <label class="flex items-center gap-2">
                                                <input type="checkbox" 
                                                    data-field="required" 
                                                    ${req.required ? 'checked' : ''}>
                                                <span class="text-sm text-gray-700">مطلوب</span>
                                            </label>
                                        </div>
                                    </div>
                                    <div class="flex flex-col gap-2">
                                        <button onclick="Contractors.moveRequirementUp('${req.id}')" 
                                            class="btn-icon btn-icon-info" 
                                            title="نقل لأعلى"
                                            ${index === 0 ? 'disabled' : ''}>
                                            <i class="fas fa-arrow-up"></i>
                                        </button>
                                        <button onclick="Contractors.moveRequirementDown('${req.id}')" 
                                            class="btn-icon btn-icon-info" 
                                            title="نقل لأسفل"
                                            ${index === requirements.length - 1 ? 'disabled' : ''}>
                                            <i class="fas fa-arrow-down"></i>
                                        </button>
                                        <button onclick="Contractors.deleteRequirement('${req.id}')" 
                                            class="btn-icon btn-icon-danger" 
                                            title="حذف">
                                            <i class="fas fa-trash"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                    
                    <div class="flex items-center gap-3">
                        <button onclick="Contractors.addNewRequirement()" class="btn-secondary">
                            <i class="fas fa-plus ml-2"></i>
                            إضافة اشتراط جديد
                        </button>
                        <button onclick="Contractors.saveRequirements()" class="btn-primary">
                            <i class="fas fa-save ml-2"></i>
                            حفظ التغييرات
                        </button>
                    </div>
                </div>
            </div>
        `;
    },

    setupEventListeners() {
        setTimeout(() => {
            const addBtn = document.getElementById('add-contractor-btn');
            if (addBtn) addBtn.addEventListener('click', () => this.showContractorForm());

            const addBtnList = document.getElementById('add-contractor-btn-list');
            if (addBtnList) addBtnList.addEventListener('click', () => this.showContractorForm());

            const addApprovedBtn = document.getElementById('add-approved-contractor-btn');
            if (addApprovedBtn) addApprovedBtn.addEventListener('click', () => this.showApprovedEntityForm());

            const exportApprovedExcelBtn = document.getElementById('export-approved-contractors-excel-btn');
            if (exportApprovedExcelBtn) exportApprovedExcelBtn.addEventListener('click', () => this.exportApprovedEntitiesExcel());

            const exportApprovedPdfBtn = document.getElementById('export-approved-contractors-pdf-btn');
            if (exportApprovedPdfBtn) exportApprovedPdfBtn.addEventListener('click', () => this.exportApprovedEntitiesPDF());

            const approvedSearchInput = document.getElementById('approved-contractors-search');
            if (approvedSearchInput) {
                approvedSearchInput.addEventListener('input', (event) => this.handleApprovedFilterChange('search', event.target.value || ''));
            }

            const approvedStatusSelect = document.getElementById('approved-contractors-status');
            if (approvedStatusSelect) {
                approvedStatusSelect.addEventListener('change', (event) => this.handleApprovedFilterChange('status', event.target.value || ''));
            }

            const approvedTypeSelect = document.getElementById('approved-contractors-type');
            if (approvedTypeSelect) {
                approvedTypeSelect.addEventListener('change', (event) => this.handleApprovedFilterChange('type', event.target.value || ''));
            }

            const approvedStartInput = document.getElementById('approved-contractors-start');
            if (approvedStartInput) {
                approvedStartInput.addEventListener('change', (event) => this.handleApprovedFilterChange('startDate', event.target.value || ''));
            }

            const approvedEndInput = document.getElementById('approved-contractors-end');
            if (approvedEndInput) {
                approvedEndInput.addEventListener('change', (event) => this.handleApprovedFilterChange('endDate', event.target.value || ''));
            }

            const approvedResetBtn = document.getElementById('approved-contractors-reset');
            if (approvedResetBtn) approvedResetBtn.addEventListener('click', () => this.resetApprovedFilters());

            const addEvaluationBtn = document.getElementById('add-contractor-evaluation-btn');
            if (addEvaluationBtn) addEvaluationBtn.addEventListener('click', () => this.handleAddEvaluationClick());

            const filterSelect = document.getElementById('contractor-evaluation-filter');
            if (filterSelect) {
                if (this.currentEvaluationFilter) {
                    filterSelect.value = this.currentEvaluationFilter;
                }
                filterSelect.addEventListener('change', (event) => {
                    this.currentEvaluationFilter = event.target.value || '';
                    this.refreshEvaluationsList(this.currentEvaluationFilter);
                });
            }

            const settingsBtn = document.getElementById('contractor-evaluation-settings-btn');
            if (settingsBtn) settingsBtn.addEventListener('click', () => this.openEvaluationSettings());

            const manageRequirementsBtn = document.getElementById('manage-requirements-btn');
            if (manageRequirementsBtn) manageRequirementsBtn.addEventListener('click', () => this.openRequirementsManagement());
        }, 100);
    },

    handleAddEvaluationClick() {
        const contractors = AppState.appData.contractors || [];
        if (contractors.length === 0) {
            Notification.warning('لا توجد شركات مقاولين مسجلة. يرجى إضافة مقاول أولاً.');
            return;
        }

        const filterSelect = document.getElementById('contractor-evaluation-filter');
        const selectedId = filterSelect?.value || '';

        if (selectedId) {
            this.showEvaluationForm(selectedId);
            return;
        }

        if (contractors.length === 1) {
            this.showEvaluationForm(contractors[0].id);
            return;
        }

        this.showEvaluationContractorPicker();
    },

    showEvaluationContractorPicker() {
        const contractors = AppState.appData.contractors || [];
        if (contractors.length === 0) return;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 480px;">
                <div class="modal-header">
                    <h2 class="modal-title"><i class="fas fa-clipboard-check ml-2"></i>اختيار المقاول</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="contractor-evaluation-picker" class="space-y-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">اختر المقاول</label>
                            <select id="contractor-evaluation-picker-select" class="form-input" required>
                                <option value="">-- اختر المقاول --</option>
                                ${contractors.map(contractor => `
                                    <option value="${contractor.id}">${Utils.escapeHTML(contractor.name || contractor.company || contractor.contractorName || '')}</option>
                                `).join('')}
                            </select>
                        </div>
                        <div class="flex items-center justify-end gap-3">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-arrow-right ml-2"></i>
                                متابعة
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const form = modal.querySelector('#contractor-evaluation-picker');
        form?.addEventListener('submit', (event) => {
            event.preventDefault();
            const select = modal.querySelector('#contractor-evaluation-picker-select');
            const contractorId = select?.value || '';
            if (!contractorId) {
                Notification.warning('يرجى اختيار المقاول أولاً');
                return;
            }
            modal.remove();
            this.showEvaluationForm(contractorId);
        });

        modal.addEventListener('click', (event) => {
            if (event.target === modal) modal.remove();
        });
    },

    ensureEvaluationSetup() {
        let shouldSave = false;

        if (!Array.isArray(AppState.appData.contractorEvaluations)) {
            AppState.appData.contractorEvaluations = [];
            shouldSave = true;
        }

        const criteria = AppState.appData.contractorEvaluationCriteria;
        if (!Array.isArray(criteria) || criteria.length === 0) {
            AppState.appData.contractorEvaluationCriteria = CONTRACTOR_EVALUATION_DEFAULT_ITEMS.map((label, index) => ({
                id: `criteria_${index + 1}`,
                label
            }));
            shouldSave = true;
        } else {
            const normalized = criteria.map((item, index) => {
                if (typeof item === 'string') {
                    shouldSave = true;
                    return {
                        id: `criteria_${index + 1}`,
                        label: item.trim()
                    };
                }
                return {
                    id: item.id || `criteria_${index + 1}`,
                    label: (item.label || item.title || '').trim()
                };
            }).filter(item => item.label);

            if (normalized.length !== criteria.length) {
                shouldSave = true;
            }

            AppState.appData.contractorEvaluationCriteria = normalized;
        }

        if (shouldSave) {
            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        }
    },

    getEvaluationCriteria() {
        this.ensureEvaluationSetup();
        return (AppState.appData.contractorEvaluationCriteria || []).map((item, index) => ({
            id: item.id || `criteria_${index + 1}`,
            label: item.label || item.title || ''
        })).filter(item => item.label);
    },

    collectEvaluationItems(container) {
        if (!container) return [];
        return Array.from(container.querySelectorAll('tbody tr[data-criteria-id]')).map(row => {
            const criteriaId = row.getAttribute('data-criteria-id') || '';
            const title = row.getAttribute('data-criteria-label') || '';
            const selected = row.querySelector('input[type="radio"]:checked');
            const status = selected ? selected.value : '';
            const notesField = row.querySelector('textarea');
            const notes = notesField ? notesField.value.trim() : '';
            return { criteriaId, title, status, notes };
        });
    },

    calculateEvaluationSummary(items) {
        const evaluated = items.filter(item => item.status === 'compliant' || item.status === 'non_compliant');
        const compliantCount = evaluated.filter(item => item.status === 'compliant').length;
        const totalItems = evaluated.length;
        const finalScore = totalItems > 0 ? Math.round((compliantCount / totalItems) * 100) : null;
        const finalRating = this.getFinalRating(finalScore, totalItems);

        return { compliantCount, totalItems, finalScore, finalRating };
    },

    bindEvaluationFormInteractions(modal) {
        if (!modal) return;
        const updateSummary = () => {
            const items = this.collectEvaluationItems(modal);
            const summary = this.calculateEvaluationSummary(items);

            const compliantInput = modal.querySelector('#contractor-evaluation-compliant');
            const totalInput = modal.querySelector('#contractor-evaluation-total');
            const scoreInput = modal.querySelector('#contractor-evaluation-final-score');
            const ratingInput = modal.querySelector('#contractor-evaluation-final-rating');

            if (compliantInput) compliantInput.value = summary.compliantCount ?? 0;
            if (totalInput) totalInput.value = summary.totalItems ?? 0;
            if (scoreInput) scoreInput.value = summary.finalScore !== null ? summary.finalScore.toFixed(0) + '%' : '';
            if (ratingInput) ratingInput.value = summary.finalRating || '';
        };

        modal.querySelectorAll('input[type="radio"][name^="criteria-"]').forEach(input => {
            input.addEventListener('change', updateSummary);
        });

        updateSummary();
    },

    showEvaluationForm(contractorId, existing = null) {
        this.ensureEvaluationSetup();

        const contractors = AppState.appData.contractors || [];
        const contractor = contractors.find(c => c.id === contractorId) || null;

        if (!contractor && !existing) {
            Notification.error('المقاول غير موجود');
            return;
        }

        const criteria = this.getEvaluationCriteria();
        if (criteria.length === 0) {
            Notification.error('قائمة بنود التقييم غير متاحة. يرجى التواصل مع مدير النظام.');
            return;
        }

        const existingItems = Array.isArray(existing?.items) ? existing.items : [];
        const existingById = new Map(existingItems.map(item => [(item.criteriaId || item.id || item.title || '').toString(), item]));

        const rowsData = criteria.map((criterion) => {
            const key = existingById.get(criterion.id) || existingById.get(criterion.label) || null;
            return {
                criteriaId: criterion.id,
                title: criterion.label,
                status: key?.status || '',
                notes: key?.notes || ''
            };
        });

        const initialSummary = this.calculateEvaluationSummary(rowsData);

        const defaultDate = existing?.evaluationDate
            ? new Date(existing.evaluationDate).toISOString().slice(0, 10)
            : new Date().toISOString().slice(0, 10);
        const evaluatorName = existing?.evaluatorName || AppState.currentUser?.name || '';
        const projectName = existing?.projectName || '';
        const location = existing?.location || '';
        const generalNotes = existing?.generalNotes || existing?.notes || '';
        const contractorName = contractor?.name || contractor?.company || contractor?.contractorName || existing?.contractorName || '';

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 960px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-clipboard-check ml-2"></i>
                        ${existing ? 'تحديث تقييم المقاول' : 'تقييم المقاول وتأهيله'}
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="contractor-evaluation-form" class="space-y-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">المقاول</label>
                                <input type="text" class="form-input" value="${Utils.escapeHTML(contractorName)}" readonly>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ التقييم *</label>
                                <input type="date" id="contractor-evaluation-date" class="form-input" required value="${defaultDate}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">اسم المقيم *</label>
                                <input type="text" id="contractor-evaluation-evaluator" class="form-input" required value="${Utils.escapeHTML(evaluatorName)}" placeholder="اسم الشخص الذي قام بالتقييم">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الموقع / المشروع</label>
                                <input type="text" id="contractor-evaluation-project" class="form-input" value="${Utils.escapeHTML(projectName)}" placeholder="اسم المشروع أو الموقع">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الموقع التفصيلي</label>
                                <input type="text" id="contractor-evaluation-location" class="form-input" value="${Utils.escapeHTML(location)}" placeholder="المنطقة أو القسم">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">ملاحظات عامة</label>
                                <textarea id="contractor-evaluation-general-notes" class="form-input" rows="2" placeholder="ملاحظات عامة حول التقييم">${Utils.escapeHTML(generalNotes)}</textarea>
                            </div>
                        </div>

                        <div class="table-wrapper">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th style="width: 50px;">#</th>
                                        <th>بند التقييم</th>
                                        <th style="width: 120px;">مطابق</th>
                                        <th style="width: 120px;">غير مطابق</th>
                                        <th>ملاحظات</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${rowsData.map((row, index) => `
                                        <tr data-criteria-id="${row.criteriaId}" data-criteria-label="${Utils.escapeHTML(row.title).replace(/"/g, '&quot;')}">
                                            <td>${index + 1}</td>
                                            <td>${Utils.escapeHTML(row.title)}</td>
                                            <td class="text-center">
                                                <label class="inline-flex items-center justify-center gap-2">
                                                    <input type="radio" name="criteria-${index}" value="compliant" ${row.status === 'compliant' ? 'checked' : ''}>
                                                </label>
                                            </td>
                                            <td class="text-center">
                                                <label class="inline-flex items-center justify-center gap-2">
                                                    <input type="radio" name="criteria-${index}" value="non_compliant" ${row.status === 'non_compliant' ? 'checked' : ''}>
                                                </label>
                                            </td>
                                            <td>
                                                <textarea class="form-input" rows="2" placeholder="أدخل ملاحظاتك (إن وجدت)">${Utils.escapeHTML(row.notes || '')}</textarea>
                                            </td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">عدد البنود المطابقة</label>
                                <input type="text" id="contractor-evaluation-compliant" class="form-input" readonly value="${initialSummary.compliantCount ?? 0}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">إجمالي بنود التقييم</label>
                                <input type="text" id="contractor-evaluation-total" class="form-input" readonly value="${initialSummary.totalItems ?? 0}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">نسبة التقييم</label>
                                <input type="text" id="contractor-evaluation-final-score" class="form-input" readonly value="${initialSummary.finalScore !== null ? initialSummary.finalScore.toFixed(0) + '%' : ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">التقييم النهائي</label>
                                <input type="text" id="contractor-evaluation-final-rating" class="form-input" readonly value="${initialSummary.finalRating || ''}">
                            </div>
                        </div>

                        <div class="modal-footer">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>
                                ${existing ? 'تحديث التقييم' : 'حفظ التقييم'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const form = modal.querySelector('#contractor-evaluation-form');
        form?.addEventListener('submit', (event) => {
            event.preventDefault();
            try {
                const evaluationDate = form.querySelector('#contractor-evaluation-date')?.value;
                const evaluator = form.querySelector('#contractor-evaluation-evaluator')?.value.trim();

                if (!evaluationDate || !evaluator) {
                    Notification.warning('يرجى استكمال البيانات الأساسية للتقييم (التاريخ واسم المقيم)');
                    return;
                }

                const items = this.collectEvaluationItems(form);
                const summary = this.calculateEvaluationSummary(items);

                const record = {
                    id: existing?.id || Utils.generateId('CTREVAL'),
                    contractorId: contractor?.id || existing?.contractorId || contractorId,
                    contractorName,
                    evaluationDate: new Date(evaluationDate).toISOString(),
                    evaluatorName: evaluator,
                    projectName: form.querySelector('#contractor-evaluation-project')?.value.trim() || '',
                    location: form.querySelector('#contractor-evaluation-location')?.value.trim() || '',
                    generalNotes: form.querySelector('#contractor-evaluation-general-notes')?.value.trim() || '',
                    items,
                    compliantCount: summary.compliantCount ?? 0,
                    totalItems: summary.totalItems ?? 0,
                    finalScore: summary.finalScore,
                    finalRating: summary.finalRating || '',
                    isoCode: existing?.isoCode || (typeof generateISOCode === 'function' ? generateISOCode('CTREV', AppState.appData.contractorEvaluations) : ''),
                    createdAt: existing?.createdAt || new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                    createdBy: existing?.createdBy || AppState.currentUser?.id || '',
                    updatedBy: AppState.currentUser?.id || ''
                };

                if (!record.contractorId) {
                    Notification.error('تعذر ربط التقييم بالمقاول.');
                    return;
                }

                this.persistEvaluation(record, existing);
                Notification.success(existing ? 'تم تحديث تقييم المقاول بنجاح' : 'تم حفظ تقييم المقاول بنجاح');
                modal.remove();
            } catch (error) {
                Utils.safeError('خطأ في حفظ تقييم المقاولين:', error);
                Notification.error('تعذر حفظ تقييم المقاول: ' + error.message);
            }
        });

        modal.addEventListener('click', (event) => {
            if (event.target === modal) modal.remove();
        });

        this.bindEvaluationFormInteractions(modal);
    },

    persistEvaluation(record, existing = null) {
        if (!Array.isArray(AppState.appData.contractorEvaluations)) {
            AppState.appData.contractorEvaluations = [];
        }

        if (existing) {
            const index = AppState.appData.contractorEvaluations.findIndex(item => item.id === existing.id);
            if (index !== -1) {
                AppState.appData.contractorEvaluations[index] = record;
            } else {
                AppState.appData.contractorEvaluations.push(record);
            }
        } else {
            AppState.appData.contractorEvaluations.push(record);
        }

        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        try {
            GoogleIntegration.autoSave?.('ContractorEvaluations', AppState.appData.contractorEvaluations);
        } catch (error) {
            Utils.safeWarn('فشل الحفظ التلقائي لتقييمات المقاولين:', error);
        }

        this.refreshEvaluationsList(this.currentEvaluationFilter || '');
        this.updateContractorEvaluationSummary(record.contractorId);
    },

    refreshEvaluationsList(contractorId = '') {
        const container = document.getElementById('contractor-evaluations-container');
        if (!container) return;
        container.innerHTML = this.renderEvaluationsTable(contractorId);
    },

    openEvaluationHistory(contractorId) {
        if (!contractorId) return;
        this.currentEvaluationFilter = contractorId;

        const filterSelect = document.getElementById('contractor-evaluation-filter');
        if (filterSelect) {
            filterSelect.value = contractorId;
        }

        this.refreshEvaluationsList(contractorId);

        const evaluationCard = document.getElementById('contractor-evaluation-card');
        if (evaluationCard) {
            evaluationCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    },

    renderEvaluationDetails(evaluation) {
        if (!evaluation) return '';
        const statusLabel = (status) => status === 'compliant' ? 'مطابق' : status === 'non_compliant' ? 'غير مطابق' : '-';

        const itemsRows = (evaluation.items || []).map((item, index) => `
            <tr>
                <td>${index + 1}</td>
                <td>${Utils.escapeHTML(item.title || '')}</td>
                <td>${statusLabel(item.status)}</td>
                <td>${Utils.escapeHTML(item.notes || '')}</td>
            </tr>
        `).join('');

        return `
            <div class="space-y-4">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label class="text-sm font-semibold text-gray-600">المقاول</label>
                        <p class="text-gray-800">${Utils.escapeHTML(evaluation.contractorName || '')}</p>
                    </div>
                    <div>
                        <label class="text-sm font-semibold text-gray-600">تاريخ التقييم</label>
                        <p class="text-gray-800">${evaluation.evaluationDate ? Utils.formatDate(evaluation.evaluationDate) : '-'}</p>
                    </div>
                    <div>
                        <label class="text-sm font-semibold text-gray-600">اسم المقيم</label>
                        <p class="text-gray-800">${Utils.escapeHTML(evaluation.evaluatorName || '')}</p>
                    </div>
                    <div>
                        <label class="text-sm font-semibold text-gray-600">الموقع / المشروع</label>
                        <p class="text-gray-800">${Utils.escapeHTML(evaluation.projectName || evaluation.location || '')}</p>
                    </div>
                    <div>
                        <label class="text-sm font-semibold text-gray-600">عدد البنود المطابقة</label>
                        <p class="text-gray-800">${evaluation.compliantCount ?? 0}</p>
                    </div>
                    <div>
                        <label class="text-sm font-semibold text-gray-600">إجمالي البنود</label>
                        <p class="text-gray-800">${evaluation.totalItems ?? (evaluation.items ? evaluation.items.length : 0)}</p>
                    </div>
                    <div>
                        <label class="text-sm font-semibold text-gray-600">نسبة التقييم</label>
                        <p class="text-gray-800">${typeof evaluation.finalScore === 'number' ? evaluation.finalScore.toFixed(0) + '%' : '-'}</p>
                    </div>
                    <div>
                        <label class="text-sm font-semibold text-gray-600">التقييم النهائي</label>
                        <p class="text-gray-800">${Utils.escapeHTML(evaluation.finalRating || '')}</p>
                    </div>
                </div>

                ${evaluation.generalNotes ? `
                    <div class="bg-gray-50 border border-gray-200 rounded p-3">
                        <label class="text-sm font-semibold text-gray-600 block mb-1">ملاحظات عامة</label>
                        <p class="text-gray-700 whitespace-pre-line">${Utils.escapeHTML(evaluation.generalNotes)}</p>
                    </div>
                ` : ''}

                <div class="table-wrapper">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th style="width: 50px;">#</th>
                                <th>بند التقييم</th>
                                <th style="width: 140px;">الحالة</th>
                                <th>ملاحظات</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${itemsRows || `<tr><td colspan="4" class="text-center text-gray-500 py-4">لا توجد بنود مسجلة</td></tr>`}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    },

    viewEvaluation(evaluationId) {
        const evaluation = (AppState.appData.contractorEvaluations || []).find(item => item.id === evaluationId);
        if (!evaluation) {
            Notification.error('السجل المطلوب غير موجود');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header">
                    <h2 class="modal-title"><i class="fas fa-clipboard-check ml-2"></i>تفاصيل تقييم المقاول</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    ${this.renderEvaluationDetails(evaluation)}
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-success" onclick="Contractors.exportEvaluationPDF('${evaluation.id}')">
                        <i class="fas fa-file-pdf ml-2"></i>تصدير PDF
                    </button>
                    <button class="btn-primary" onclick="Contractors.showEvaluationForm('${evaluation.contractorId}', ${JSON.stringify(evaluation).replace(/"/g, '&quot;')}); this.closest('.modal-overlay').remove();">
                        <i class="fas fa-edit ml-2"></i>تعديل
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        modal.addEventListener('click', (event) => {
            if (event.target === modal) modal.remove();
        });
    },

    exportEvaluationPDF(evaluationId) {
        const evaluation = (AppState.appData.contractorEvaluations || []).find(item => item.id === evaluationId);
        if (!evaluation) {
            Notification.error('السجل المطلوب غير موجود');
            return;
        }

        try {
            Loading.show();

            const statusLabel = (status) => status === 'compliant' ? 'مطابق' : status === 'non_compliant' ? 'غير مطابق' : '-';

            const summaryTable = `
                <table>
                    <tr><th>المقاول</th><td>${Utils.escapeHTML(evaluation.contractorName || '')}</td></tr>
                    <tr><th>تاريخ التقييم</th><td>${evaluation.evaluationDate ? Utils.formatDate(evaluation.evaluationDate) : '-'}</td></tr>
                    <tr><th>اسم المقيم</th><td>${Utils.escapeHTML(evaluation.evaluatorName || '')}</td></tr>
                    <tr><th>الموقع / المشروع</th><td>${Utils.escapeHTML(evaluation.projectName || evaluation.location || '')}</td></tr>
                    <tr><th>عدد البنود المطابقة</th><td>${evaluation.compliantCount ?? 0}</td></tr>
                    <tr><th>إجمالي البنود الفعلية</th><td>${evaluation.totalItems ?? (evaluation.items ? evaluation.items.length : 0)}</td></tr>
                    <tr><th>نسبة التقييم</th><td>${typeof evaluation.finalScore === 'number' ? evaluation.finalScore.toFixed(0) + '%' : '-'}</td></tr>
                    <tr><th>التقييم النهائي</th><td>${Utils.escapeHTML(evaluation.finalRating || '')}</td></tr>
                </table>
            `;

            const itemsTable = `
                <div class="section-title">تفاصيل بنود التقييم</div>
                <table>
                    <thead>
                        <tr>
                            <th style="width: 50px;">#</th>
                            <th>البند</th>
                            <th style="width: 140px;">الحالة</th>
                            <th>الملاحظات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${(evaluation.items || []).map((item, index) => `
                            <tr>
                                <td>${index + 1}</td>
                                <td>${Utils.escapeHTML(item.title || '')}</td>
                                <td>${statusLabel(item.status)}</td>
                                <td>${Utils.escapeHTML(item.notes || '')}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `;

            const notesSection = evaluation.generalNotes
                ? `
                    <div class="section-title">ملاحظات عامة</div>
                    <p>${Utils.escapeHTML(evaluation.generalNotes)}</p>
                `
                : '';

            const content = `
                <div class="section-title">معلومات التقييم</div>
                ${summaryTable}
                ${notesSection}
                ${itemsTable}
            `;

            const formCode = evaluation.isoCode || `CTREVAL-${evaluation.id?.substring(0, 6) || ''}`;

            const htmlContent = typeof FormHeader !== 'undefined' && typeof FormHeader.generatePDFHTML === 'function'
                ? FormHeader.generatePDFHTML(
                    formCode,
                    'نموذج تقييم وتأهيل المقاولين',
                    content,
                    false,
                    true,
                    { version: '1.0', qrData: `contractor-evaluation:${evaluation.id}` },
                    evaluation.createdAt,
                    evaluation.updatedAt
                )
                : content;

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
                Notification.error('يرجى السماح بالنوافذ المنبثقة للطباعة');
            }
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في تصدير تقييم المقاولين:', error);
            Notification.error('فشل في تصدير تقرير التقييم: ' + error.message);
        }
    },

    deleteEvaluation(evaluationId) {
        if (!evaluationId) return;
        if (!confirm('هل أنت متأكد من حذف هذا التقييم؟ لا يمكن التراجع عن هذه العملية.')) {
            return;
        }

        const collection = AppState.appData.contractorEvaluations || [];
        const index = collection.findIndex(item => item.id === evaluationId);
        if (index === -1) {
            Notification.error('السجل المطلوب غير موجود');
            return;
        }

        const contractorId = collection[index]?.contractorId;
        collection.splice(index, 1);
        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }

        try {
            GoogleIntegration.autoSave?.('ContractorEvaluations', AppState.appData.contractorEvaluations);
        } catch (error) {
            Utils.safeWarn('فشل تحديث تقييمات المقاولين في الحفظ السحابي:', error);
        }

        this.refreshEvaluationsList(this.currentEvaluationFilter || '');
        this.updateContractorEvaluationSummary(contractorId);
        Notification.success('تم حذف التقييم بنجاح');
    },

    getFinalRating(score, totalItems = 0) {
        if (score === null || totalItems === 0) {
            return 'لم يتم التقييم بعد';
        }

        if (score >= 90) return 'ممتاز';
        if (score >= 75) return 'جيد جداً';
        if (score >= 60) return 'بحاجة إلى تحسين';
        return 'غير مؤهل';
    },

    openEvaluationSettings() {
        const currentUser = AppState.currentUser;
        if (!currentUser || currentUser.role !== 'admin') {
            Notification.error('هذه الميزة متاحة لمدير النظام فقط.');
            return;
        }

        this.ensureEvaluationSetup();
        const criteria = this.getEvaluationCriteria();

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 640px;">
                <div class="modal-header">
                    <h2 class="modal-title"><i class="fas fa-sliders-h ml-2"></i>تعديل بنود تقييم المقاولين</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="contractor-evaluation-settings-form" class="space-y-4">
                        <div class="bg-blue-50 border border-blue-200 text-blue-800 rounded p-3 text-sm">
                            <p class="font-semibold mb-1">تعليمات:</p>
                            <ul class="list-disc mr-6 space-y-1">
                                <li>أدخل كل بند تقييم في سطر منفصل.</li>
                                <li>سيتم تطبيق التغييرات على التقييمات الجديدة فقط. التقييمات السابقة ستظل محفوظة كما هي.</li>
                                <li>تأكد من شمول جميع المتطلبات المطلوبة لتقييم المقاولين.</li>
                            </ul>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">بنود التقييم</label>
                            <textarea id="contractor-evaluation-settings-textarea" class="form-input" rows="12" placeholder="أدخل كل بند في سطر جديد">${criteria.map(item => item.label).join('\\n')}</textarea>
                        </div>
                        <div class="flex items-center justify-end gap-3">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>حفظ التعديلات
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const form = modal.querySelector('#contractor-evaluation-settings-form');
        form?.addEventListener('submit', (event) => {
            event.preventDefault();
            const textarea = modal.querySelector('#contractor-evaluation-settings-textarea');
            const value = textarea?.value || '';
            const saved = this.saveEvaluationCriteriaFromInput(value);
            if (saved) {
                Notification.success('تم تحديث بنود التقييم بنجاح');
                modal.remove();
            }
        });

        modal.addEventListener('click', (event) => {
            if (event.target === modal) modal.remove();
        });
    },

    saveEvaluationCriteriaFromInput(rawInput) {
        const lines = (rawInput || '').split('\n').map(line => line.trim()).filter(Boolean);
        if (lines.length === 0) {
            Notification.error('لا يمكن حفظ قائمة فارغة. يرجى إضافة بند واحد على الأقل.');
            return false;
        }

        AppState.appData.contractorEvaluationCriteria = lines.map((label, index) => ({
            id: `criteria_${index + 1}`,
            label
        }));

        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        this.ensureEvaluationSetup();
        this.refreshEvaluationsList(this.currentEvaluationFilter || '');
        return true;
    },

    buildContractorEvaluationSummary(contractorId) {
        const evaluations = (AppState.appData.contractorEvaluations || []).filter(item => item.contractorId === contractorId).sort((a, b) => new Date(b.evaluationDate || b.createdAt || 0) - new Date(a.evaluationDate || a.createdAt || 0));
        if (evaluations.length === 0) {
            return `<div class="text-gray-500 text-sm">لا توجد تقييمات مسجلة لهذا المقاول.</div>`;
        }

        const latest = evaluations[0];
        const latestScore = typeof latest.finalScore === 'number' ? latest.finalScore : null;
        const badgeClass = latestScore === null
            ? 'badge-info'
            : latestScore >= 90
                ? 'badge-success'
                : latestScore >= 75
                    ? 'badge-info'
                    : latestScore >= 60
                        ? 'badge-warning'
                        : 'badge-danger';
        const maxScore = Math.max(...evaluations.map(item => (typeof item.finalScore === 'number' ? item.finalScore : 0)));
        return `
            <div class="space-y-3">
                <div class="flex items-center justify-between">
                    <div>
                        <div class="text-sm font-semibold text-gray-700">آخر تقييم</div>
                        <div class="text-sm text-gray-600">${latest.evaluationDate ? Utils.formatDate(latest.evaluationDate) : '-'}</div>
                    </div>
                    <div>
                        <span class="badge ${badgeClass}">
                            ${Utils.escapeHTML(latest.finalRating || '')}
                        </span>
                    </div>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm text-gray-700">
                    <div class="p-2 border rounded bg-gray-50">
                        <div class="font-semibold text-gray-600">عدد التقييمات</div>
                        <div class="text-lg">${evaluations.length}</div>
                    </div>
                    <div class="p-2 border rounded bg-gray-50">
                        <div class="font-semibold text-gray-600">أعلى نسبة</div>
                        <div class="text-lg">${isFinite(maxScore) ? maxScore.toFixed(0) + '%' : '-'}</div>
                    </div>
                    <div class="p-2 border rounded bg-gray-50">
                        <div class="font-semibold text-gray-600">آخر مقيم</div>
                        <div>${Utils.escapeHTML(latest.evaluatorName || '')}</div>
                    </div>
                </div>
                <button class="btn-secondary text-sm" onclick="Contractors.openEvaluationHistory('${contractorId}')">
                    <i class="fas fa-clipboard-list ml-2"></i>
                    عرض جميع التقييمات
                </button>
            </div>
        `;
    },

    updateContractorEvaluationSummary(contractorId) {
        if (!contractorId) return;
        const container = document.getElementById(`contractor-evaluation-summary-${contractorId}`);
        if (!container) return;
        container.innerHTML = this.buildContractorEvaluationSummary(contractorId);
    },

    async showContractorForm(contractorData = null) {
        const isEdit = !!contractorData;
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px;">
                <div class="modal-header">
                    <h2 class="modal-title">${isEdit ? 'تعديل مقاول' : 'إضافة مقاول جديد'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="contractor-form" class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">اسم المقاول *</label>
                                <input type="text" id="contractor-name" required class="form-input"
                                    value="${contractorData?.name || ''}" placeholder="اسم المقاول">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">نوع الخدمة *</label>
                                <input type="text" id="contractor-service-type" required class="form-input"
                                    value="${contractorData?.serviceType || ''}" placeholder="نوع الخدمة">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">رقم العقد *</label>
                                <input type="text" id="contractor-contract-number" required class="form-input"
                                    value="${contractorData?.contractNumber || ''}" placeholder="رقم العقد">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ البدء *</label>
                                <input type="date" id="contractor-start-date" required class="form-input"
                                    value="${contractorData?.startDate ? new Date(contractorData.startDate).toISOString().slice(0, 10) : ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ الانتهاء *</label>
                                <input type="date" id="contractor-end-date" required class="form-input"
                                    value="${contractorData?.endDate ? new Date(contractorData.endDate).toISOString().slice(0, 10) : ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الحالة *</label>
                                <select id="contractor-status" required class="form-input">
                                    <option value="">اختر الحالة</option>
                                    <option value="نشط" ${contractorData?.status === 'نشط' ? 'selected' : ''}>نشط</option>
                                    <option value="منتهي" ${contractorData?.status === 'منتهي' ? 'selected' : ''}>منتهي</option>
                                    <option value="معلق" ${contractorData?.status === 'معلق' ? 'selected' : ''}>معلق</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الشخص المسؤول</label>
                                <input type="text" id="contractor-contact-person" class="form-input"
                                    value="${contractorData?.contactPerson || ''}" placeholder="اسم الشخص المسؤول">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الهات</label>
                                <input type="tel" id="contractor-phone" class="form-input"
                                    value="${contractorData?.phone || ''}" placeholder="رقم الهات">
                            </div>
                            <div class="col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">البريد الإلكتروني</label>
                                <input type="email" id="contractor-email" class="form-input"
                                    value="${contractorData?.email || ''}" placeholder="البريد الإلكتروني">
                            </div>
                        </div>
                        
                        ${isEdit ? `
                        <div class="border-t pt-4 mt-4">
                            <h3 class="text-lg font-semibold text-gray-800 mb-4">
                                <i class="fas fa-clipboard-check ml-2"></i>
                                اشتراطات الاعتماد
                            </h3>
                            <div id="contractor-requirements-section" class="space-y-3">
                                ${this.renderRequirementsSection(contractorData?.id || '')}
                            </div>
                        </div>
                        ` : ''}
                        
                        <div class="flex items-center justify-end gap-4 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>${isEdit ? 'حفظ التعديلات' : 'إضافة المقاول'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const form = modal.querySelector('#contractor-form');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const contractorId = contractorData?.id || Utils.generateId('CONTRACTOR');
            const formData = {
                id: contractorId,
                name: document.getElementById('contractor-name').value.trim(),
                serviceType: document.getElementById('contractor-service-type').value.trim(),
                contractNumber: document.getElementById('contractor-contract-number').value.trim(),
                startDate: new Date(document.getElementById('contractor-start-date').value).toISOString(),
                endDate: new Date(document.getElementById('contractor-end-date').value).toISOString(),
                status: document.getElementById('contractor-status').value,
                contactPerson: document.getElementById('contractor-contact-person').value.trim(),
                phone: document.getElementById('contractor-phone').value.trim(),
                email: document.getElementById('contractor-email').value.trim(),
                createdAt: contractorData?.createdAt || new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            // الحفاظ على approvalRequirements إذا كانت موجودة
            if (contractorData?.approvalRequirements) {
                formData.approvalRequirements = contractorData.approvalRequirements;
            }

            Loading.show();
            try {
                if (isEdit) {
                    const index = AppState.appData.contractors.findIndex(c => c.id === contractorData.id);
                    if (index !== -1) {
                        // الحفاظ على approvalRequirements عند التعديل
                        if (AppState.appData.contractors[index].approvalRequirements) {
                            formData.approvalRequirements = AppState.appData.contractors[index].approvalRequirements;
                        }
                        AppState.appData.contractors[index] = formData;
                    }
                } else {
                    AppState.appData.contractors.push(formData);
                }
                // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
                // حفظ تلقائي في Google Sheets
                await GoogleIntegration.autoSave('Contractors', AppState.appData.contractors);

                // تحديث حالة الاعتماد بعد الحفظ
                if (formData.approvalRequirements) {
                    this.updateContractorApprovalStatus(contractorId);
                }

                Loading.hide();
                Notification.success(`تم ${isEdit ? 'تحديث' : 'إضافة'} المقاول بنجاح`);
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

    async viewContractor(id) {
        const contractor = AppState.appData.contractors.find(c => c.id === id);
        if (!contractor) return;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل المقاول</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="text-sm font-semibold text-gray-600">اسم المقاول:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(contractor.name || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">نوع الخدمة:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(contractor.serviceType || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">رقم العقد:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(contractor.contractNumber || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">تاريخ البدء:</label>
                                <p class="text-gray-800">${contractor.startDate ? Utils.formatDate(contractor.startDate) : '-'}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">تاريخ الانتهاء:</label>
                                <p class="text-gray-800">${contractor.endDate ? Utils.formatDate(contractor.endDate) : '-'}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الحالة:</label>
                                <span class="badge badge-${contractor.status === 'نشط' ? 'success' : contractor.status === 'منتهي' ? 'danger' : 'warning'}">
                                    ${contractor.status || '-'}
                                </span>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الشخص المسؤول:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(contractor.contactPerson || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الهات:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(contractor.phone || '')}</p>
                            </div>
                            <div class="col-span-2">
                                <label class="text-sm font-semibold text-gray-600">البريد الإلكتروني:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(contractor.email || '')}</p>
                            </div>
                            <div class="col-span-2">
                                <label class="text-sm font-semibold text-gray-600">سجل تقييمات المقاول:</label>
                                <div id="contractor-evaluation-summary-${contractor.id}" class="mt-2">
                                    ${this.buildContractorEvaluationSummary(contractor.id)}
                                </div>
                            </div>
                            <div class="col-span-2">
                                <label class="text-sm font-semibold text-gray-600">حالة اشتراطات الاعتماد:</label>
                                <div id="contractor-requirements-summary-${contractor.id}" class="mt-2">
                                    ${this.renderRequirementsSummary(contractor.id)}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-success" onclick="Contractors.showEvaluationForm('${contractor.id}'); this.closest('.modal-overlay').remove();">
                        <i class="fas fa-clipboard-check ml-2"></i>
                        تقييم المقاول
                    </button>
                    <button class="btn-primary" onclick="Contractors.showContractorForm(${JSON.stringify(contractor).replace(/"/g, '&quot;')}); this.closest('.modal-overlay').remove();">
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

    async editContractor(id) {
        const contractor = AppState.appData.contractors.find(c => c.id === id);
        if (contractor) await this.showContractorForm(contractor);
    },

    // ===== نظام الاشتراطات للمقاولين =====

    /**
     * التأكد من وجود إعدادات الاشتراطات
     */
    ensureRequirementsSetup() {
        if (!AppState.companySettings) {
            AppState.companySettings = {};
        }
        if (!Array.isArray(AppState.companySettings.contractorApprovalRequirements)) {
            AppState.companySettings.contractorApprovalRequirements = CONTRACTOR_APPROVAL_REQUIREMENTS_DEFAULT.map(req => ({ ...req }));
            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        }
    },

    /**
     * الحصول على قائمة الاشتراطات
     */
    getApprovalRequirements() {
        this.ensureRequirementsSetup();
        return (AppState.companySettings.contractorApprovalRequirements || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    },

    /**
     * التحقق من استيفاء جميع الاشتراطات المطلوبة
     */
    checkAllRequirementsMet(contractorId) {
        const contractor = (AppState.appData.contractors || []).find(c => c.id === contractorId);
        if (!contractor) return false;

        const requirements = this.getApprovalRequirements();
        const contractorRequirements = contractor.approvalRequirements || {};

        for (const req of requirements) {
            if (!req.required) continue; // تخطي الاشتراطات غير المطلوبة

            const reqData = contractorRequirements[req.id];

            if (req.type === 'document') {
                // يجب أن يكون هناك مستند مرفوع
                if (!reqData || !reqData.documentLink || !reqData.completed) {
                    return false;
                }
            } else if (req.type === 'checkbox') {
                // يجب أن يكون محدد
                if (!reqData || !reqData.completed) {
                    return false;
                }
            } else if (req.type === 'text') {
                // يجب أن يكون هناك نص
                if (!reqData || !reqData.value || !reqData.completed) {
                    return false;
                }
            }
        }

        return true;
    },

    /**
     * الحصول على حالة الاشتراطات للمقاول
     */
    getContractorRequirementsStatus(contractorId) {
        const contractor = (AppState.appData.contractors || []).find(c => c.id === contractorId);
        if (!contractor) {
            return {
                allMet: false,
                completed: 0,
                total: 0,
                requirements: []
            };
        }

        const requirements = this.getApprovalRequirements();
        const contractorRequirements = contractor.approvalRequirements || {};

        const status = requirements.map(req => {
            const reqData = contractorRequirements[req.id];
            let completed = false;

            if (req.type === 'document') {
                completed = !!(reqData && reqData.documentLink && reqData.completed);
            } else if (req.type === 'checkbox') {
                completed = !!(reqData && reqData.completed);
            } else if (req.type === 'text') {
                completed = !!(reqData && reqData.value && reqData.completed);
            }

            return {
                id: req.id,
                label: req.label,
                type: req.type,
                required: req.required,
                completed: completed,
                data: reqData || null
            };
        });

        const requiredCount = status.filter(s => s.required).length;
        const completedCount = status.filter(s => s.required && s.completed).length;
        const allMet = completedCount === requiredCount;

        return {
            allMet,
            completed: completedCount,
            total: requiredCount,
            requirements: status
        };
    },

    /**
     * عرض ملخص الاشتراطات
     */
    renderRequirementsSummary(contractorId) {
        const status = this.getContractorRequirementsStatus(contractorId);

        if (status.total === 0) {
            return '<div class="text-gray-500 text-sm">لا توجد اشتراطات محددة</div>';
        }

        const bgClass = status.allMet ? 'bg-green-50' : 'bg-orange-50';
        const borderClass = status.allMet ? 'border-green-200' : 'border-orange-200';
        const textClass = status.allMet ? 'text-green-800' : 'text-orange-800';
        const badgeClass = status.allMet ? 'badge-success' : 'badge-warning';
        const statusText = status.allMet ? '✅ جميع الاشتراطات مستوفاة' : '⚠️ اشتراطات غير مكتملة';

        return `
            <div class="space-y-2">
                <div class="flex items-center justify-between p-2 ${bgClass} border ${borderClass} rounded">
                    <span class="text-sm font-semibold ${textClass}">
                        ${statusText}
                    </span>
                    <span class="badge ${badgeClass}">
                        ${status.completed} / ${status.total}
                    </span>
                </div>
                <div class="text-xs text-gray-600 space-y-1">
                    ${status.requirements.filter(r => r.required).map(req => {
            const iconClass = req.completed ? 'fas fa-check-circle text-green-600' : 'fas fa-times-circle text-red-600';
            const textColorClass = req.completed ? 'text-green-700' : 'text-red-700';
            return `
                        <div class="flex items-center gap-2">
                            <i class="${iconClass}"></i>
                            <span class="${textColorClass}">${Utils.escapeHTML(req.label)}</span>
                        </div>
                    `;
        }).join('')}
                </div>
            </div>
        `;
    },

    /**
     * عرض قسم الاشتراطات في النموذج
     */
    renderRequirementsSection(contractorId) {
        const requirements = this.getApprovalRequirements();
        const contractor = contractorId ? (AppState.appData.contractors || []).find(c => c.id === contractorId) : null;
        const contractorRequirements = contractor?.approvalRequirements || {};

        const status = this.getContractorRequirementsStatus(contractorId);

        return `
            <div class="mb-4 p-3 bg-blue-50 border border-blue-200 rounded">
                <div class="flex items-center justify-between">
                    <span class="text-sm font-semibold text-blue-800">حالة الاشتراطات:</span>
                    <span class="badge ${status.allMet ? 'badge-success' : 'badge-warning'}">
                        ${status.completed} / ${status.total} مكتمل
                    </span>
                </div>
                ${status.allMet ? `
                    <div class="mt-2 text-sm text-green-700">
                        <i class="fas fa-check-circle ml-2"></i>
                        جميع الاشتراطات مستوفاة - المقاول جاهز للاعتماد
                    </div>
                ` : `
                    <div class="mt-2 text-sm text-orange-700">
                        <i class="fas fa-exclamation-triangle ml-2"></i>
                        يرجى استكمال جميع الاشتراطات المطلوبة للاعتماد
                    </div>
                `}
            </div>
            
            <div class="space-y-4">
                ${requirements.map(req => {
            const reqData = contractorRequirements[req.id] || {};
            const isCompleted = reqData.completed || false;

            let inputHTML = '';
            if (req.type === 'document') {
                inputHTML = `
                            <div class="space-y-2">
                                <input type="file" 
                                    id="req-${req.id}-file" 
                                    class="form-input" 
                                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                                    onchange="Contractors.handleRequirementFileChange('${contractorId}', '${req.id}', this)">
                                ${reqData.documentLink ? `
                                    <div class="flex items-center gap-2 p-2 bg-green-50 border border-green-200 rounded">
                                        <i class="fas fa-check-circle text-green-600"></i>
                                        <a href="${reqData.documentLink}" target="_blank" class="text-sm text-green-700 hover:underline">
                                            ${reqData.fileName || 'المستند المرفوع'}
                                        </a>
                                        <button onclick="Contractors.removeRequirementDocument('${contractorId}', '${req.id}')" 
                                            class="btn-icon btn-icon-danger btn-sm ml-auto" title="حذف المستند">
                                            <i class="fas fa-times"></i>
                                        </button>
                                    </div>
                                ` : ''}
                            </div>
                        `;
            } else if (req.type === 'checkbox') {
                inputHTML = `
                            <label class="flex items-center gap-2">
                                <input type="checkbox" 
                                    id="req-${req.id}-checkbox" 
                                    ${isCompleted ? 'checked' : ''}
                                    onchange="Contractors.handleRequirementCheckboxChange('${contractorId}', '${req.id}', this.checked)">
                                <span class="text-sm text-gray-700">تم الاستيفاء</span>
                            </label>
                        `;
            } else if (req.type === 'text') {
                inputHTML = `
                            <div class="space-y-2">
                                <input type="text" 
                                    id="req-${req.id}-text" 
                                    class="form-input" 
                                    value="${Utils.escapeHTML(reqData.value || '')}"
                                    placeholder="أدخل ${req.label.toLowerCase()}"
                                    onchange="Contractors.handleRequirementTextChange('${contractorId}', '${req.id}', this.value)">
                                ${reqData.value && isCompleted ? `
                                    <div class="text-xs text-green-600">
                                        <i class="fas fa-check-circle ml-1"></i>
                                        تم إدخال البيانات
                                    </div>
                                ` : ''}
                            </div>
                        `;
            }

            return `
                        <div class="p-3 border rounded ${isCompleted ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'}" data-requirement-id="${req.id}">
                            <div class="flex items-start justify-between mb-2">
                                <div class="flex-1">
                                    <label class="text-sm font-semibold text-gray-800 flex items-center gap-2">
                                        ${req.required ? '<span class="text-red-500">*</span>' : ''}
                                        ${req.label}
                                    </label>
                                </div>
                                <span class="badge ${isCompleted ? 'badge-success' : 'badge-warning'} text-xs">
                                    ${isCompleted ? 'مكتمل' : 'غير مكتمل'}
                                </span>
                            </div>
                            ${inputHTML}
                        </div>
                    `;
        }).join('')}
            </div>
        `;
    },

    /**
     * معالجة رفع ملف اشتراط
     */
    async handleRequirementFileChange(contractorId, requirementId, fileInput) {
        if (!contractorId || !requirementId || !fileInput) {
            Notification.error('بيانات غير كاملة');
            return;
        }

        if (!fileInput.files || fileInput.files.length === 0) return;

        const file = fileInput.files[0];
        const maxSize = 10 * 1024 * 1024; // 10MB

        if (file.size > maxSize) {
            Notification.error('حجم الملف كبير جداً. الحد الأقصى 10 ميجابايت');
            fileInput.value = '';
            return;
        }

        Loading.show();
        try {
            // تحويل الملف إلى Base64
            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    const base64Data = e.target.result.split(',')[1];
                    const mimeType = file.type;
                    const fileName = file.name;

                    // رفع الملف إلى Google Drive
                    const uploadResult = await GoogleIntegration.uploadFileToDrive(
                        base64Data,
                        fileName,
                        mimeType,
                        'Contractors'
                    );

                    if (uploadResult && uploadResult.success) {
                        // حفظ رابط المستند في بيانات المقاول
                        const contractor = (AppState.appData.contractors || []).find(c => c.id === contractorId);
                        if (contractor) {
                            if (!contractor.approvalRequirements) {
                                contractor.approvalRequirements = {};
                            }

                            contractor.approvalRequirements[requirementId] = {
                                completed: true,
                                documentLink: uploadResult.shareableLink || uploadResult.directLink,
                                fileName: fileName,
                                fileId: uploadResult.fileId,
                                uploadedAt: new Date().toISOString()
                            };

                            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
                            await GoogleIntegration.autoSave('Contractors', AppState.appData.contractors);

                            // تحديث حالة الاعتماد
                            this.updateContractorApprovalStatus(contractorId);

                            // تحديث العرض
                            const section = document.getElementById('contractor-requirements-section');
                            if (section) {
                                section.innerHTML = this.renderRequirementsSection(contractorId);
                            }

                            Notification.success('تم رفع المستند بنجاح');
                        } else {
                            Notification.error('المقاول غير موجود');
                        }
                    } else {
                        Notification.error('فشل رفع المستند: ' + (uploadResult?.message || 'خطأ غير معروف'));
                    }
                } catch (error) {
                    Utils.safeError('خطأ في معالجة الملف:', error);
                    Notification.error('حدث خطأ أثناء رفع المستند: ' + (error.message || 'خطأ غير معروف'));
                } finally {
                    Loading.hide();
                }
            };
            reader.onerror = () => {
                Loading.hide();
                Notification.error('فشل قراءة الملف');
            };
            reader.readAsDataURL(file);
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في قراءة الملف:', error);
            Notification.error('حدث خطأ أثناء قراءة الملف: ' + (error.message || 'خطأ غير معروف'));
        }
    },

    /**
     * معالجة تغيير checkbox اشتراط
     */
    async handleRequirementCheckboxChange(contractorId, requirementId, checked) {
        if (!contractorId || !requirementId) {
            Notification.error('بيانات غير كاملة');
            return;
        }

        const contractor = (AppState.appData.contractors || []).find(c => c.id === contractorId);
        if (contractor) {
            if (!contractor.approvalRequirements) {
                contractor.approvalRequirements = {};
            }

            contractor.approvalRequirements[requirementId] = {
                completed: checked,
                updatedAt: new Date().toISOString()
            };

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            try {
                await GoogleIntegration.autoSave('Contractors', AppState.appData.contractors);
            } catch (error) {
                Utils.safeWarn('فشل الحفظ التلقائي:', error);
            }

            // تحديث حالة الاعتماد
            this.updateContractorApprovalStatus(contractorId);

            // تحديث العرض
            const section = document.getElementById('contractor-requirements-section');
            if (section) {
                section.innerHTML = this.renderRequirementsSection(contractorId);
            }
        } else {
            Notification.error('المقاول غير موجود');
        }
    },

    /**
     * معالجة تغيير نص اشتراط
     */
    async handleRequirementTextChange(contractorId, requirementId, value) {
        if (!contractorId || !requirementId) {
            Notification.error('بيانات غير كاملة');
            return;
        }

        const contractor = (AppState.appData.contractors || []).find(c => c.id === contractorId);
        if (contractor) {
            if (!contractor.approvalRequirements) {
                contractor.approvalRequirements = {};
            }

            const trimmedValue = (value || '').trim();
            contractor.approvalRequirements[requirementId] = {
                completed: trimmedValue.length > 0,
                value: trimmedValue,
                updatedAt: new Date().toISOString()
            };

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            try {
                await GoogleIntegration.autoSave('Contractors', AppState.appData.contractors);
            } catch (error) {
                Utils.safeWarn('فشل الحفظ التلقائي:', error);
            }

            // تحديث حالة الاعتماد
            this.updateContractorApprovalStatus(contractorId);

            // تحديث العرض
            const section = document.getElementById('contractor-requirements-section');
            if (section) {
                section.innerHTML = this.renderRequirementsSection(contractorId);
            }
        } else {
            Notification.error('المقاول غير موجود');
        }
    },

    /**
     * حذف مستند اشتراط
     */
    async removeRequirementDocument(contractorId, requirementId) {
        if (!confirm('هل أنت متأكد من حذف هذا المستند؟')) return;

        const contractor = (AppState.appData.contractors || []).find(c => c.id === contractorId);
        if (contractor && contractor.approvalRequirements && contractor.approvalRequirements[requirementId]) {
            delete contractor.approvalRequirements[requirementId];

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            await GoogleIntegration.autoSave('Contractors', AppState.appData.contractors);

            // تحديث حالة الاعتماد
            this.updateContractorApprovalStatus(contractorId);

            // تحديث العرض
            const section = document.getElementById('contractor-requirements-section');
            if (section) {
                section.innerHTML = this.renderRequirementsSection(contractorId);
            }

            Notification.success('تم حذف المستند');
        }
    },

    /**
     * تحديث حالة اعتماد المقاول بناءً على الاشتراطات
     */
    updateContractorApprovalStatus(contractorId) {
        const contractor = (AppState.appData.contractors || []).find(c => c.id === contractorId);
        if (!contractor) return;

        const allMet = this.checkAllRequirementsMet(contractorId);

        // تحديث حالة المقاول
        if (allMet && contractor.approvalStatus !== 'approved') {
            contractor.approvalStatus = 'approved';
            contractor.approvedAt = new Date().toISOString();

            // إضافة المقاول تلقائياً إلى قائمة المعتمدين إذا لم يكن موجوداً
            this.ensureApprovedSetup();
            const existingApproved = (AppState.appData.approvedContractors || []).find(ac => ac.contractorId === contractorId);
            if (!existingApproved) {
                const approvedRecord = {
                    id: Utils.generateId('APPCON'),
                    contractorId: contractorId,
                    companyName: contractor.name || '',
                    entityType: 'contractor',
                    serviceType: contractor.serviceType || '',
                    licenseNumber: contractor.contractNumber || '',
                    approvalDate: new Date().toISOString(),
                    expiryDate: contractor.endDate || '',
                    safetyReviewer: contractor.contactPerson || '',
                    status: 'approved',
                    notes: 'تم الاعتماد تلقائياً بعد استيفاء جميع الاشتراطات',
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                };
                AppState.appData.approvedContractors.push(approvedRecord);
            }
        } else if (!allMet && contractor.approvalStatus === 'approved') {
            contractor.approvalStatus = 'pending';
            contractor.approvedAt = null;
        }

        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        try {
            GoogleIntegration.autoSave?.('Contractors', AppState.appData.contractors);
            GoogleIntegration.autoSave?.('ApprovedContractors', AppState.appData.approvedContractors);
        } catch (error) {
            Utils.safeWarn('فشل الحفظ التلقائي:', error);
        }
    },

    /**
     * فتح واجهة إدارة الاشتراطات (للمدير فقط)
     */
    openRequirementsManagement() {
        const isAdmin = (AppState.currentUser && AppState.currentUser.role === 'admin');
        if (!isAdmin) {
            Notification.error('هذه الصفحة متاحة للمدير فقط');
            return;
        }

        this.ensureRequirementsSetup();
        const requirements = this.getApprovalRequirements();

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-cog ml-2"></i>
                        إدارة اشتراطات اعتماد المقاولين
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="mb-4 p-3 bg-blue-50 border border-blue-200 rounded">
                        <p class="text-sm text-blue-800">
                            <i class="fas fa-info-circle ml-2"></i>
                            يمكنك إضافة أو تعديل أو حذف الاشتراطات المطلوبة لاعتماد المقاولين. 
                            المقاولون لن يظهرون في قائمة المعتمدين إلا بعد استيفاء جميع الاشتراطات المطلوبة.
                        </p>
                    </div>
                    
                    <div id="requirements-list" class="space-y-3 mb-4">
                        ${requirements.map((req, index) => `
                            <div class="p-3 border rounded bg-white" data-requirement-id="${req.id}">
                                <div class="flex items-start gap-3">
                                    <div class="flex-1">
                                        <div class="flex items-center gap-2 mb-2">
                                            <span class="text-sm font-semibold text-gray-600">#${index + 1}</span>
                                            <input type="text" 
                                                class="form-input flex-1" 
                                                value="${Utils.escapeHTML(req.label)}"
                                                data-field="label"
                                                placeholder="اسم الاشتراط">
                                        </div>
                                        <div class="grid grid-cols-2 gap-2 mt-2">
                                            <select class="form-input" data-field="type">
                                                <option value="document" ${req.type === 'document' ? 'selected' : ''}>مستند</option>
                                                <option value="checkbox" ${req.type === 'checkbox' ? 'selected' : ''}>مربع اختيار</option>
                                                <option value="text" ${req.type === 'text' ? 'selected' : ''}>نص</option>
                                            </select>
                                            <label class="flex items-center gap-2">
                                                <input type="checkbox" 
                                                    data-field="required" 
                                                    ${req.required ? 'checked' : ''}>
                                                <span class="text-sm text-gray-700">مطلوب</span>
                                            </label>
                                        </div>
                                    </div>
                                    <div class="flex flex-col gap-2">
                                        <button onclick="Contractors.moveRequirementUp('${req.id}')" 
                                            class="btn-icon btn-icon-info" 
                                            title="نقل لأعلى"
                                            ${index === 0 ? 'disabled' : ''}>
                                            <i class="fas fa-arrow-up"></i>
                                        </button>
                                        <button onclick="Contractors.moveRequirementDown('${req.id}')" 
                                            class="btn-icon btn-icon-info" 
                                            title="نقل لأسفل"
                                            ${index === requirements.length - 1 ? 'disabled' : ''}>
                                            <i class="fas fa-arrow-down"></i>
                                        </button>
                                        <button onclick="Contractors.deleteRequirement('${req.id}')" 
                                            class="btn-icon btn-icon-danger" 
                                            title="حذف">
                                            <i class="fas fa-trash"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                    
                    <button onclick="Contractors.addNewRequirement()" class="btn-secondary w-full">
                        <i class="fas fa-plus ml-2"></i>
                        إضافة اشتراط جديد
                    </button>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                    <button onclick="Contractors.saveRequirements()" class="btn-primary">
                        <i class="fas fa-save ml-2"></i>
                        حفظ التغييرات
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        modal.addEventListener('click', (event) => {
            if (event.target === modal) modal.remove();
        });
    },

    /**
     * إضافة اشتراط جديد
     */
    addNewRequirement() {
        const list = document.getElementById('requirements-list');
        if (!list) return;

        const newId = `req_${Date.now()}`;
        const newReq = {
            id: newId,
            label: 'اشتراط جديد',
            type: 'document',
            required: true,
            order: list.children.length + 1
        };

        const reqHTML = `
            <div class="p-3 border rounded bg-white" data-requirement-id="${newId}">
                <div class="flex items-start gap-3">
                    <div class="flex-1">
                        <div class="flex items-center gap-2 mb-2">
                            <span class="text-sm font-semibold text-gray-600">#${list.children.length + 1}</span>
                            <input type="text" 
                                class="form-input flex-1" 
                                value="اشتراط جديد"
                                data-field="label"
                                placeholder="اسم الاشتراط">
                        </div>
                        <div class="grid grid-cols-2 gap-2 mt-2">
                            <select class="form-input" data-field="type">
                                <option value="document" selected>مستند</option>
                                <option value="checkbox">مربع اختيار</option>
                                <option value="text">نص</option>
                            </select>
                            <label class="flex items-center gap-2">
                                <input type="checkbox" data-field="required" checked>
                                <span class="text-sm text-gray-700">مطلوب</span>
                            </label>
                        </div>
                    </div>
                    <div class="flex flex-col gap-2">
                        <button onclick="Contractors.moveRequirementUp('${newId}')" 
                            class="btn-icon btn-icon-info" 
                            title="نقل لأعلى">
                            <i class="fas fa-arrow-up"></i>
                        </button>
                        <button onclick="Contractors.moveRequirementDown('${newId}')" 
                            class="btn-icon btn-icon-info" 
                            title="نقل لأسفل">
                            <i class="fas fa-arrow-down"></i>
                        </button>
                        <button onclick="Contractors.deleteRequirement('${newId}')" 
                            class="btn-icon btn-icon-danger" 
                            title="حذف">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;

        list.insertAdjacentHTML('beforeend', reqHTML);
    },

    /**
     * حفظ الاشتراطات
     */
    saveRequirements() {
        const list = document.getElementById('requirements-list');
        if (!list) return;

        const requirements = Array.from(list.children).map((item, index) => {
            const reqId = item.getAttribute('data-requirement-id');
            const labelInput = item.querySelector('[data-field="label"]');
            const typeSelect = item.querySelector('[data-field="type"]');
            const requiredCheckbox = item.querySelector('[data-field="required"]');

            return {
                id: reqId,
                label: labelInput?.value.trim() || '',
                type: typeSelect?.value || 'document',
                required: requiredCheckbox?.checked || false,
                order: index + 1
            };
        }).filter(req => req.label.length > 0);

        if (requirements.length === 0) {
            Notification.warning('يجب إضافة اشتراط واحد على الأقل');
            return;
        }

        this.ensureRequirementsSetup();
        AppState.companySettings.contractorApprovalRequirements = requirements;
        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }

        Notification.success('تم حفظ الاشتراطات بنجاح');

        // تحديث محتوى تبويب الاشتراطات إذا كان مفتوحاً
        const requirementsContent = document.getElementById('contractors-requirements-content');
        if (requirementsContent && this.currentTab === 'requirements') {
            this.renderRequirementsManagementSection().then(html => {
                requirementsContent.innerHTML = html;
            });
        }

        // إغلاق النافذة إذا كانت مفتوحة
        const modal = document.querySelector('.modal-overlay');
        if (modal) modal.remove();
    },

    /**
     * نقل اشتراط لأعلى
     */
    moveRequirementUp(reqId) {
        const list = document.getElementById('requirements-list');
        if (!list) return;

        const items = Array.from(list.children);
        const index = items.findIndex(item => item.getAttribute('data-requirement-id') === reqId);

        if (index > 0) {
            const item = items[index];
            const prevItem = items[index - 1];
            list.insertBefore(item, prevItem);
        }
    },

    /**
     * نقل اشتراط لأسفل
     */
    moveRequirementDown(reqId) {
        const list = document.getElementById('requirements-list');
        if (!list) return;

        const items = Array.from(list.children);
        const index = items.findIndex(item => item.getAttribute('data-requirement-id') === reqId);

        if (index < items.length - 1) {
            const item = items[index];
            const nextItem = items[index + 1];
            list.insertBefore(item, nextItem.nextSibling);
        }
    },

    /**
     * حذف اشتراط
     */
    deleteRequirement(reqId) {
        if (!confirm('هل أنت متأكد من حذف هذا الاشتراط؟')) return;

        const list = document.getElementById('requirements-list');
        if (!list) return;

        const item = list.querySelector(`[data-requirement-id="${reqId}"]`);
        if (item) {
            item.remove();
        }
    }
};

// ===== Employees Module (قاعدة بيانات الموظين) =====
// Export module to global scope
if (typeof window !== 'undefined') {
    window.Contractors = Contractors;
}