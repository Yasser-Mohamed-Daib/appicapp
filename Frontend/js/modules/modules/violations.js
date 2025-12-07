/**
 * Violations Module
 * ØªÙ… Ø§Ø³ØªØ®Ø±Ø§Ø¬Ù‡ Ù…Ù† app-modules.js
 */
// ===== Violations Module (مخالفات الموظفين والمقاولين) =====
const Violations = {
    currentFilters: {
        personType: '',
        violationType: '',
        severity: '',
        status: ''
    },

    async load() {
        const section = document.getElementById('violations-section');
        if (!section) return;

        ViolationTypesManager.ensureInitialized();

        section.innerHTML = `
            <div class="section-header">
                <div class="flex items-center justify-between">
                    <div>
                        <h1 class="section-title">
                            <i class="fas fa-exclamation-circle ml-3"></i>
                            سجل المخالفات
                        </h1>
                        <p class="section-subtitle">تسجيل ومتابعة مخالفات الموظفين والمقاولين</p>
                    </div>
                    <button id="add-violation-btn" class="btn-primary">
                        <i class="fas fa-plus ml-2"></i>
                        تسجيل مخالفة جديدة
                    </button>
                </div>
            </div>
            <div class="mt-6">
                <!-- Tabs Navigation -->
                <div class="tabs-container mb-4">
                    <div class="tabs-nav">
                        <button class="tab-btn active" data-tab="all" onclick="Violations.switchTab('all')">
                            <i class="fas fa-list ml-2"></i>جميع المخالفات
                        </button>
                        <button class="tab-btn" data-tab="employees" onclick="Violations.switchTab('employees')">
                            <i class="fas fa-user-tie ml-2"></i>مخالفات الموظفين
                        </button>
                        <button class="tab-btn" data-tab="contractors" onclick="Violations.switchTab('contractors')">
                            <i class="fas fa-users-cog ml-2"></i>مخالفات المقاولين
                        </button>
                        <button class="tab-btn" data-tab="analytics" onclick="Violations.switchTab('analytics')">
                            <i class="fas fa-chart-bar ml-2"></i>تحليل البيانات
                        </button>
                    </div>
                </div>
                
                <!-- Tab Content -->
                <div id="violations-tab-content">
                    <div class="content-card" id="violations-list-tab">
                    <div class="card-header">
                        <h2 class="card-title"><i class="fas fa-list ml-2"></i>قائمة المخالفات</h2>
                    </div>
                    <div class="card-body">
                        <div id="violations-filters-container" class="mb-4">
                            ${this.renderFilters()}
                        </div>
                        <div id="violations-list">
                            ${this.renderViolationsList()}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        this.setupEventListeners();
    },

    renderViolationsList() {
        const violations = this.getFilteredViolations();
        if (violations.length === 0) {
            const message = this.hasActiveFilters()
                ? 'لا توجد مخالفات مطابقة لعوامل التصفية الحالية'
                : 'لا توجد مخالفات مسجلة';
            return `<div class="empty-state"><p class="text-gray-500">${message}</p></div>`;
        }
        return `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>اسم الموظف/المقاول</th>
                        <th>نوع المخالفة</th>
                        <th>التاريخ</th>
                        <th>الشدة</th>
                        <th>الإجراء المتخذ</th>
                        <th>الحالة</th>
                        <th>الإجراءات</th>
                    </tr>
                </thead>
                <tbody>
                    ${violations.map(violation => `
                        <tr>
                            <td>${Utils.escapeHTML(violation.employeeName || violation.contractorName || '')}</td>
                            <td>${Utils.escapeHTML(violation.violationType || '')}</td>
                            <td>${violation.violationDate ? Utils.formatDate(violation.violationDate) : '-'}</td>
                            <td>
                                <span class="badge badge-${violation.severity === 'عالية' ? 'danger' : violation.severity === 'متوسطة' ? 'warning' : 'info'}">
                                    ${violation.severity || '-'}
                                </span>
                            </td>
                            <td>${Utils.escapeHTML(violation.actionTaken || '')}</td>
                            <td>
                                <span class="badge badge-${violation.status === 'محلول' ? 'success' : 'warning'}">
                                    ${violation.status || '-'}
                                </span>
                            </td>
                            <td>
                                <div class="flex items-center gap-2">
                                    <button onclick="Violations.viewViolation('${violation.id}')" class="btn-icon btn-icon-primary" title="عرض">
                                        <i class="fas fa-eye"></i>
                                    </button>
                                    <button onclick="Violations.exportPDF('${violation.id}')" class="btn-icon btn-icon-success" title="تصدير PDF">
                                        <i class="fas fa-file-pdf"></i>
                                    </button>
                                </div>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    },

    hasActiveFilters() {
        const filters = this.currentFilters || {};
        return !!(filters.personType || filters.violationType || filters.severity || filters.status);
    },

    getFilteredViolations() {
        const violations = AppState.appData.violations || [];
        const filters = this.currentFilters || {};

        const personFilter = filters.personType || '';
        const typeFilter = (filters.violationType || '').toLowerCase();
        const severityFilter = filters.severity || '';
        const statusFilter = filters.status || '';

        return violations.filter(violation => {
            if (!violation) return false;

            if (personFilter === 'employee' && !violation.employeeName) return false;
            if (personFilter === 'contractor' && !violation.contractorName) return false;

            if (typeFilter) {
                const violationType = (violation.violationType || '').trim().toLowerCase();
                if (violationType !== typeFilter) return false;
            }

            if (severityFilter && (violation.severity || '') !== severityFilter) return false;
            if (statusFilter && (violation.status || '') !== statusFilter) return false;

            return true;
        });
    },

    renderFilters(defaultPersonType = '') {
        ViolationTypesManager.ensureInitialized();
        const filters = this.currentFilters || {};
        if (defaultPersonType) {
            filters.personType = defaultPersonType;
        }
        const types = ViolationTypesManager.getAll();
        const typeOptions = types.map(type => `
            <option value="${Utils.escapeHTML(type.name)}" ${filters.violationType === type.name ? 'selected' : ''}>
                ${Utils.escapeHTML(type.name)}
            </option>
        `).join('');

        return `
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-2">نوع الشخص</label>
                    <select id="violations-filter-person" class="form-input">
                        <option value="" ${filters.personType === '' ? 'selected' : ''}>جميع الأشخاص</option>
                        <option value="employee" ${filters.personType === 'employee' ? 'selected' : ''}>الموظفون</option>
                        <option value="contractor" ${filters.personType === 'contractor' ? 'selected' : ''}>المقاولون</option>
                    </select>
                </div>
                <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-2">نوع المخالفة</label>
                    <select id="violations-filter-type" class="form-input">
                        <option value="" ${filters.violationType === '' ? 'selected' : ''}>جميع الأنواع</option>
                        ${typeOptions}
                    </select>
                </div>
                <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-2">الشدة</label>
                    <select id="violations-filter-severity" class="form-input">
                        <option value="" ${filters.severity === '' ? 'selected' : ''}>جميع الدرجات</option>
                        <option value="عالية" ${filters.severity === 'عالية' ? 'selected' : ''}>عالية</option>
                        <option value="متوسطة" ${filters.severity === 'متوسطة' ? 'selected' : ''}>متوسطة</option>
                        <option value="منخضة" ${filters.severity === 'منخضة' ? 'selected' : ''}>منخضة</option>
                    </select>
                </div>
                <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-2">الحالة</label>
                    <select id="violations-filter-status" class="form-input">
                        <option value="" ${filters.status === '' ? 'selected' : ''}>جميع الحالات</option>
                        <option value="قيد المراجعة" ${filters.status === 'قيد المراجعة' ? 'selected' : ''}>قيد المراجعة</option>
                        <option value="محلول" ${filters.status === 'محلول' ? 'selected' : ''}>محلول</option>
                        <option value="غير محلول" ${filters.status === 'غير محلول' ? 'selected' : ''}>غير محلول</option>
                    </select>
                </div>
                <div class="md:col-span-2 lg:col-span-4 flex items-end">
                    <button type="button" id="violations-filter-reset" class="btn-secondary">
                        <i class="fas fa-undo ml-2"></i>إعادة تعيين التصفية
                    </button>
                </div>
            </div>
        `;
    },

    bindFilters() {
        const personSelect = document.getElementById('violations-filter-person');
        const typeSelect = document.getElementById('violations-filter-type');
        const severitySelect = document.getElementById('violations-filter-severity');
        const statusSelect = document.getElementById('violations-filter-status');
        const resetBtn = document.getElementById('violations-filter-reset');

        if (personSelect) {
            personSelect.value = this.currentFilters.personType || '';
            personSelect.onchange = () => {
                this.currentFilters.personType = personSelect.value;
                this.refreshViolationsView();
            };
        }

        if (typeSelect) {
            typeSelect.value = this.currentFilters.violationType || '';
            typeSelect.onchange = () => {
                this.currentFilters.violationType = typeSelect.value;
                this.refreshViolationsView();
            };
        }

        if (severitySelect) {
            severitySelect.value = this.currentFilters.severity || '';
            severitySelect.onchange = () => {
                this.currentFilters.severity = severitySelect.value;
                this.refreshViolationsView();
            };
        }

        if (statusSelect) {
            statusSelect.value = this.currentFilters.status || '';
            statusSelect.onchange = () => {
                this.currentFilters.status = statusSelect.value;
                this.refreshViolationsView();
            };
        }

        if (resetBtn) {
            resetBtn.onclick = () => {
                this.currentFilters = {
                    personType: '',
                    violationType: '',
                    severity: '',
                    status: ''
                };
                this.refreshViolationsView();
            };
        }
    },

    refreshViolationsView() {
        const listContainer = document.getElementById('violations-list');
        if (listContainer) {
            // Check which tab is active
            const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab || 'all';
            switch(activeTab) {
                case 'employees':
                    listContainer.innerHTML = this.renderEmployeeViolationsList();
                    break;
                case 'contractors':
                    listContainer.innerHTML = this.renderContractorViolationsList();
                    break;
                case 'analytics':
                    // Analytics tab doesn't need refresh
                    return;
                default:
            listContainer.innerHTML = this.renderViolationsList();
            }
        }
        const filtersContainer = document.getElementById('violations-filters-container');
        if (filtersContainer) {
            const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab || 'all';
            const defaultPersonType = activeTab === 'employees' ? 'employee' : activeTab === 'contractors' ? 'contractor' : '';
            filtersContainer.innerHTML = this.renderFilters(defaultPersonType);
        }
        this.bindFilters();
    },

    setupEventListeners() {
        setTimeout(() => {
            const addBtn = document.getElementById('add-violation-btn');
            if (addBtn) addBtn.addEventListener('click', () => this.showViolationForm());
            this.bindFilters();
        }, 100);
    },

    switchTab(tabName) {
        // Update tab buttons
        const tabButtons = document.querySelectorAll('.tab-btn');
        tabButtons.forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.tab === tabName) {
                btn.classList.add('active');
            }
        });

        // Update content
        const contentContainer = document.getElementById('violations-tab-content');
        if (!contentContainer) return;

        switch(tabName) {
            case 'all':
                contentContainer.innerHTML = `
                    <div class="content-card" id="violations-list-tab">
                        <div class="card-header">
                            <h2 class="card-title"><i class="fas fa-list ml-2"></i>قائمة المخالفات</h2>
                        </div>
                        <div class="card-body">
                            <div id="violations-filters-container" class="mb-4">
                                ${this.renderFilters()}
                            </div>
                            <div id="violations-list">
                                ${this.renderViolationsList()}
                            </div>
                        </div>
                    </div>
                `;
                this.bindFilters();
                break;
            case 'employees':
                contentContainer.innerHTML = `
                    <div class="content-card">
                        <div class="card-header">
                            <h2 class="card-title"><i class="fas fa-user-tie ml-2"></i>مخالفات الموظفين</h2>
                        </div>
                        <div class="card-body">
                            <div id="violations-filters-container" class="mb-4">
                                ${this.renderFilters('employee')}
                            </div>
                            <div id="violations-list">
                                ${this.renderEmployeeViolationsList()}
                            </div>
                        </div>
                    </div>
                `;
                this.bindFilters();
                break;
            case 'contractors':
                contentContainer.innerHTML = `
                    <div class="content-card">
                        <div class="card-header">
                            <h2 class="card-title"><i class="fas fa-users-cog ml-2"></i>مخالفات المقاولين</h2>
                        </div>
                        <div class="card-body">
                            <div id="violations-filters-container" class="mb-4">
                                ${this.renderFilters('contractor')}
                            </div>
                            <div id="violations-list">
                                ${this.renderContractorViolationsList()}
                            </div>
                        </div>
                    </div>
                `;
                this.bindFilters();
                break;
            case 'analytics':
                contentContainer.innerHTML = this.renderAnalyticsTab();
                break;
        }
    },

    renderEmployeeViolationsList() {
        const violations = this.getFilteredViolations().filter(v => 
            v.employeeName || v.personType === 'employee' || (!v.contractorName && v.employeeName)
        );
        if (violations.length === 0) {
            return `<div class="empty-state"><p class="text-gray-500">لا توجد مخالفات للموظفين</p></div>`;
        }
        return `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>اسم الموظف</th>
                        <th>الكود الوظيفي</th>
                        <th>نوع المخالفة</th>
                        <th>التاريخ</th>
                        <th>الشدة</th>
                        <th>الإجراء المتخذ</th>
                        <th>الحالة</th>
                        <th>الإجراءات</th>
                    </tr>
                </thead>
                <tbody>
                    ${violations.map(violation => `
                        <tr>
                            <td>${Utils.escapeHTML(violation.employeeName || '')}</td>
                            <td>${Utils.escapeHTML(violation.employeeCode || violation.employeeNumber || '-')}</td>
                            <td>${Utils.escapeHTML(violation.violationType || '')}</td>
                            <td>${violation.violationDate ? Utils.formatDate(violation.violationDate) : '-'}</td>
                            <td>
                                <span class="badge badge-${violation.severity === 'عالية' ? 'danger' : violation.severity === 'متوسطة' ? 'warning' : 'info'}">
                                    ${violation.severity || '-'}
                                </span>
                            </td>
                            <td>${Utils.escapeHTML(violation.actionTaken || '')}</td>
                            <td>
                                <span class="badge badge-${violation.status === 'محلول' ? 'success' : 'warning'}">
                                    ${violation.status || '-'}
                                </span>
                            </td>
                            <td>
                                <div class="flex items-center gap-2">
                                    <button onclick="Violations.viewViolation('${violation.id}')" class="btn-icon btn-icon-primary" title="عرض">
                                        <i class="fas fa-eye"></i>
                                    </button>
                                    <button onclick="Violations.showViolationForm(${JSON.stringify(violation).replace(/"/g, '&quot;')})" class="btn-icon btn-icon-warning" title="تعديل">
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

    renderContractorViolationsList() {
        const violations = this.getFilteredViolations().filter(v => 
            v.contractorName || v.personType === 'contractor'
        );
        if (violations.length === 0) {
            return `<div class="empty-state"><p class="text-gray-500">لا توجد مخالفات للمقاولين</p></div>`;
        }
        return `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>اسم المقاول</th>
                        <th>نوع المخالفة</th>
                        <th>التاريخ</th>
                        <th>الشدة</th>
                        <th>الإجراء المتخذ</th>
                        <th>الحالة</th>
                        <th>الإجراءات</th>
                    </tr>
                </thead>
                <tbody>
                    ${violations.map(violation => `
                        <tr>
                            <td>${Utils.escapeHTML(violation.contractorName || '')}</td>
                            <td>${Utils.escapeHTML(violation.violationType || '')}</td>
                            <td>${violation.violationDate ? Utils.formatDate(violation.violationDate) : '-'}</td>
                            <td>
                                <span class="badge badge-${violation.severity === 'عالية' ? 'danger' : violation.severity === 'متوسطة' ? 'warning' : 'info'}">
                                    ${violation.severity || '-'}
                                </span>
                            </td>
                            <td>${Utils.escapeHTML(violation.actionTaken || '')}</td>
                            <td>
                                <span class="badge badge-${violation.status === 'محلول' ? 'success' : 'warning'}">
                                    ${violation.status || '-'}
                                </span>
                            </td>
                            <td>
                                <div class="flex items-center gap-2">
                                    <button onclick="Violations.viewViolation('${violation.id}')" class="btn-icon btn-icon-primary" title="عرض">
                                        <i class="fas fa-eye"></i>
                                    </button>
                                    <button onclick="Violations.showViolationForm(${JSON.stringify(violation).replace(/"/g, '&quot;')})" class="btn-icon btn-icon-warning" title="تعديل">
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

    renderAnalyticsTab() {
        const violations = AppState.appData.violations || [];
        const employeeViolations = violations.filter(v => v.employeeName || v.personType === 'employee' || (!v.contractorName && v.employeeName));
        const contractorViolations = violations.filter(v => v.contractorName || v.personType === 'contractor');
        
        // إحصائيات عامة
        const totalViolations = violations.length;
        const highSeverity = violations.filter(v => v.severity === 'عالية').length;
        const mediumSeverity = violations.filter(v => v.severity === 'متوسطة').length;
        const lowSeverity = violations.filter(v => v.severity === 'منخضة').length;
        const resolved = violations.filter(v => v.status === 'محلول').length;
        const pending = violations.filter(v => v.status === 'قيد المراجعة').length;
        const unresolved = violations.filter(v => v.status === 'غير محلول').length;

        // إحصائيات حسب النوع
        const violationsByType = {};
        violations.forEach(v => {
            const type = v.violationType || 'غير محدد';
            violationsByType[type] = (violationsByType[type] || 0) + 1;
        });

        // إحصائيات حسب الشهر
        const violationsByMonth = {};
        violations.forEach(v => {
            if (v.violationDate) {
                const date = new Date(v.violationDate);
                const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                violationsByMonth[monthKey] = (violationsByMonth[monthKey] || 0) + 1;
            }
        });

        // أكثر الموظفين مخالفة
        const employeeViolationsCount = {};
        employeeViolations.forEach(v => {
            const name = v.employeeName || 'غير معروف';
            employeeViolationsCount[name] = (employeeViolationsCount[name] || 0) + 1;
        });
        const topEmployees = Object.entries(employeeViolationsCount)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10);

        // أكثر المقاولين مخالفة
        const contractorViolationsCount = {};
        contractorViolations.forEach(v => {
            const name = v.contractorName || 'غير معروف';
            contractorViolationsCount[name] = (contractorViolationsCount[name] || 0) + 1;
        });
        const topContractors = Object.entries(contractorViolationsCount)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10);

        return `
            <div class="content-card">
                <div class="card-header">
                    <h2 class="card-title"><i class="fas fa-chart-bar ml-2"></i>تحليل بيانات المخالفات</h2>
                </div>
                <div class="card-body">
                    <!-- ملخص إحصائي -->
                    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                        <div class="stat-card">
                            <div class="stat-icon bg-blue-100 text-blue-600">
                                <i class="fas fa-exclamation-circle"></i>
                            </div>
                            <div class="stat-content">
                                <h3 class="stat-value">${totalViolations}</h3>
                                <p class="stat-label">إجمالي المخالفات</p>
                            </div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-icon bg-red-100 text-red-600">
                                <i class="fas fa-user-tie"></i>
                            </div>
                            <div class="stat-content">
                                <h3 class="stat-value">${employeeViolations.length}</h3>
                                <p class="stat-label">مخالفات الموظفين</p>
                            </div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-icon bg-orange-100 text-orange-600">
                                <i class="fas fa-users-cog"></i>
                            </div>
                            <div class="stat-content">
                                <h3 class="stat-value">${contractorViolations.length}</h3>
                                <p class="stat-label">مخالفات المقاولين</p>
                            </div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-icon bg-green-100 text-green-600">
                                <i class="fas fa-check-circle"></i>
                            </div>
                            <div class="stat-content">
                                <h3 class="stat-value">${resolved}</h3>
                                <p class="stat-label">مخالفات محلولة</p>
                            </div>
                        </div>
                    </div>

                    <!-- إحصائيات الشدة -->
                    <div class="content-card mb-6">
                        <div class="card-header">
                            <h3 class="card-title"><i class="fas fa-chart-pie ml-2"></i>توزيع المخالفات حسب الشدة</h3>
                        </div>
                        <div class="card-body">
                            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div class="p-4 bg-red-50 rounded-lg">
                                    <div class="text-2xl font-bold text-red-600">${highSeverity}</div>
                                    <div class="text-sm text-gray-600">عالية</div>
                                    <div class="text-xs text-gray-500 mt-1">${totalViolations > 0 ? ((highSeverity / totalViolations) * 100).toFixed(1) : 0}%</div>
                                </div>
                                <div class="p-4 bg-yellow-50 rounded-lg">
                                    <div class="text-2xl font-bold text-yellow-600">${mediumSeverity}</div>
                                    <div class="text-sm text-gray-600">متوسطة</div>
                                    <div class="text-xs text-gray-500 mt-1">${totalViolations > 0 ? ((mediumSeverity / totalViolations) * 100).toFixed(1) : 0}%</div>
                                </div>
                                <div class="p-4 bg-blue-50 rounded-lg">
                                    <div class="text-2xl font-bold text-blue-600">${lowSeverity}</div>
                                    <div class="text-sm text-gray-600">منخفضة</div>
                                    <div class="text-xs text-gray-500 mt-1">${totalViolations > 0 ? ((lowSeverity / totalViolations) * 100).toFixed(1) : 0}%</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- إحصائيات الحالة -->
                    <div class="content-card mb-6">
                        <div class="card-header">
                            <h3 class="card-title"><i class="fas fa-tasks ml-2"></i>توزيع المخالفات حسب الحالة</h3>
                        </div>
                        <div class="card-body">
                            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div class="p-4 bg-green-50 rounded-lg">
                                    <div class="text-2xl font-bold text-green-600">${resolved}</div>
                                    <div class="text-sm text-gray-600">محلول</div>
                                    <div class="text-xs text-gray-500 mt-1">${totalViolations > 0 ? ((resolved / totalViolations) * 100).toFixed(1) : 0}%</div>
                                </div>
                                <div class="p-4 bg-yellow-50 rounded-lg">
                                    <div class="text-2xl font-bold text-yellow-600">${pending}</div>
                                    <div class="text-sm text-gray-600">قيد المراجعة</div>
                                    <div class="text-xs text-gray-500 mt-1">${totalViolations > 0 ? ((pending / totalViolations) * 100).toFixed(1) : 0}%</div>
                                </div>
                                <div class="p-4 bg-red-50 rounded-lg">
                                    <div class="text-2xl font-bold text-red-600">${unresolved}</div>
                                    <div class="text-sm text-gray-600">غير محلول</div>
                                    <div class="text-xs text-gray-500 mt-1">${totalViolations > 0 ? ((unresolved / totalViolations) * 100).toFixed(1) : 0}%</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- أكثر الموظفين مخالفة -->
                    ${topEmployees.length > 0 ? `
                    <div class="content-card mb-6">
                        <div class="card-header">
                            <h3 class="card-title"><i class="fas fa-user-tie ml-2"></i>أكثر الموظفين مخالفة</h3>
                        </div>
                        <div class="card-body">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>الترتيب</th>
                                        <th>اسم الموظف</th>
                                        <th>عدد المخالفات</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${topEmployees.map(([name, count], index) => `
                                        <tr>
                                            <td>${index + 1}</td>
                                            <td>${Utils.escapeHTML(name)}</td>
                                            <td><span class="badge badge-warning">${count}</span></td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    </div>
                    ` : ''}

                    <!-- أكثر المقاولين مخالفة -->
                    ${topContractors.length > 0 ? `
                    <div class="content-card mb-6">
                        <div class="card-header">
                            <h3 class="card-title"><i class="fas fa-users-cog ml-2"></i>أكثر المقاولين مخالفة</h3>
                        </div>
                        <div class="card-body">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>الترتيب</th>
                                        <th>اسم المقاول</th>
                                        <th>عدد المخالفات</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${topContractors.map(([name, count], index) => `
                                        <tr>
                                            <td>${index + 1}</td>
                                            <td>${Utils.escapeHTML(name)}</td>
                                            <td><span class="badge badge-warning">${count}</span></td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    </div>
                    ` : ''}

                    <!-- توزيع المخالفات حسب النوع -->
                    ${Object.keys(violationsByType).length > 0 ? `
                    <div class="content-card mb-6">
                        <div class="card-header">
                            <h3 class="card-title"><i class="fas fa-list ml-2"></i>توزيع المخالفات حسب النوع</h3>
                        </div>
                        <div class="card-body">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>نوع المخالفة</th>
                                        <th>عدد المخالفات</th>
                                        <th>النسبة</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${Object.entries(violationsByType)
                                        .sort((a, b) => b[1] - a[1])
                                        .map(([type, count]) => `
                                        <tr>
                                            <td>${Utils.escapeHTML(type)}</td>
                                            <td><span class="badge badge-info">${count}</span></td>
                                            <td>${totalViolations > 0 ? ((count / totalViolations) * 100).toFixed(1) : 0}%</td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    </div>
                    ` : ''}

                    <!-- توزيع المخالفات حسب الشهر -->
                    ${Object.keys(violationsByMonth).length > 0 ? `
                    <div class="content-card">
                        <div class="card-header">
                            <h3 class="card-title"><i class="fas fa-calendar ml-2"></i>توزيع المخالفات حسب الشهر</h3>
                        </div>
                        <div class="card-body">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>الشهر</th>
                                        <th>عدد المخالفات</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${Object.entries(violationsByMonth)
                                        .sort((a, b) => a[0].localeCompare(b[0]))
                                        .map(([month, count]) => {
                                            const [year, monthNum] = month.split('-');
                                            const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
                                            return `
                                        <tr>
                                            <td>${monthNames[parseInt(monthNum) - 1]} ${year}</td>
                                            <td><span class="badge badge-info">${count}</span></td>
                                        </tr>
                                    `;
                                        }).join('')}
                                </tbody>
                            </table>
                        </div>
                    </div>
                    ` : ''}

                    ${totalViolations === 0 ? '<div class="empty-state"><p class="text-gray-500">لا توجد بيانات متاحة للتحليل</p></div>' : ''}
                </div>
            </div>
        `;
    },

    async showViolationForm(violationData = null) {
        const isEdit = !!violationData;
        ViolationTypesManager.ensureInitialized();
        const violationTypes = ViolationTypesManager.getAll();
        const selectedTypeId = violationData?.violationTypeId || '';
        const selectedTypeName = (violationData?.violationType || '').trim();
        const typeOptions = violationTypes.map(type => {
            const isSelected = selectedTypeId
                ? type.id === selectedTypeId
                : type.name === selectedTypeName;
            return `
                <option value="${Utils.escapeHTML(type.name)}" data-type-id="${Utils.escapeHTML(type.id)}" ${isSelected ? 'selected' : ''}>
                    ${Utils.escapeHTML(type.name)}
                </option>
            `;
        }).join('');
        const hasSelectedType = violationTypes.some(type => selectedTypeId
            ? type.id === selectedTypeId
            : type.name === selectedTypeName);
        const legacyTypeOption = !hasSelectedType && selectedTypeName
            ? `
                <option value="${Utils.escapeHTML(selectedTypeName)}" data-type-id="${Utils.escapeHTML(selectedTypeId)}" selected>
                    ${Utils.escapeHTML(selectedTypeName)} (غير معرف)
                </option>
            `
            : '';
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-exclamation-triangle ml-2 text-yellow-600"></i>
                        ${isEdit ? 'تعديل مخالفة' : 'تسجيل مخالفة جديدة'}
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()" title="إغلاق">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="violation-form" class="space-y-4">
                        <!-- الصف الأول: نوع المخالفة والكود الوظيفي -->
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-user-tag ml-2 text-blue-600"></i>
                                    نوع الشخص *
                                </label>
                                <select id="violation-person-type" required class="form-input">
                                    <option value="">اختر النوع</option>
                                    <option value="employee" ${violationData?.employeeName || (!violationData?.contractorName && !violationData?.employeeName) ? 'selected' : ''}>موظف</option>
                                    <option value="contractor" ${violationData?.contractorName ? 'selected' : ''}>مقاول</option>
                                </select>
                            </div>
                            <div id="violation-employee-code-container" style="display: ${violationData?.employeeName || (!violationData?.contractorName && !violationData?.employeeName) ? 'block' : 'none'};">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-id-card ml-2"></i>
                                    الكود الوظيفي المخالف *
                                </label>
                                <input type="text" id="violation-employee-code" class="form-input"
                                    value="${violationData?.employeeCode || violationData?.employeeNumber || ''}" 
                                    placeholder="أدخل الكود الوظيفي (سيتم تعبئة البيانات تلقائياً)"
                                    ${violationData?.employeeName ? 'required' : ''}>
                            </div>
                        </div>
                        
                        <!-- الصف الثاني: اسم الموظف والوظيفة -->
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2" id="violation-person-name-label">اسم المخالف *</label>
                                <input type="text" id="violation-person-name" required class="form-input"
                                    value="${violationData?.employeeName || violationData?.contractorName || ''}" 
                                    placeholder="${violationData?.employeeName ? 'سيتم التعبئة تلقائياً' : 'اسم المقاول'}"
                                    ${violationData?.employeeName ? 'readonly' : ''}
                                    style="display: ${violationData?.contractorName ? 'none' : 'block'};">
                                <select id="violation-contractor-select" class="form-input"
                                    style="display: ${violationData?.contractorName ? 'block' : 'none'};"
                                    ${violationData?.contractorName ? 'required' : ''}>
                                    <option value="">-- اختر المقاول --</option>
                                </select>
                            </div>
                            <div id="violation-employee-position-container" style="display: ${violationData?.employeeName || (!violationData?.contractorName && !violationData?.employeeName) ? 'block' : 'none'};">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الوظيفة</label>
                                <input type="text" id="violation-employee-position" class="form-input"
                                    value="${violationData?.employeePosition || ''}" 
                                    placeholder="سيتم التعبئة تلقائياً" readonly>
                            </div>
                        </div>
                        
                        <!-- الصف الثالث: الإدارة وتاريخ المخالفة -->
                        <div class="grid grid-cols-2 gap-4">
                            <div id="violation-employee-department-container" style="display: ${violationData?.employeeName || (!violationData?.contractorName && !violationData?.employeeName) ? 'block' : 'none'};">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الإدارة</label>
                                <input type="text" id="violation-employee-department" class="form-input"
                                    value="${violationData?.employeeDepartment || ''}" 
                                    placeholder="سيتم التعبئة تلقائياً" readonly>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ المخالفة *</label>
                                <input type="date" id="violation-date" required class="form-input"
                                    value="${violationData?.violationDate ? new Date(violationData.violationDate).toISOString().slice(0, 10) : ''}">
                            </div>
                        </div>
                        
                        <!-- الصف الرابع: وقت المخالفة ونوع المخالفة -->
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-clock ml-2 text-purple-600"></i>
                                    وقت المخالفة *
                                </label>
                                <input type="time" id="violation-time" required class="form-input"
                                    value="${violationData?.violationTime || ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-exclamation-circle ml-2 text-red-600"></i>
                                    نوع المخالفة *
                                </label>
                                <select id="violation-type" required class="form-input">
                                    <option value="">اختر النوع</option>
                                    ${legacyTypeOption}
                                    ${typeOptions}
                                </select>
                            </div>
                        </div>
                        <!-- حقول المقاول (تظهر فقط عند اختيار مقاول) -->
                        <div id="violation-contractor-fields-container" style="display: ${violationData?.contractorName ? 'block' : 'none'};">
                            <div class="grid grid-cols-2 gap-4">
                                <div id="violation-contractor-worker-container">
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">اسم العامل التابع للمقاول</label>
                                    <input type="text" id="violation-contractor-worker" class="form-input"
                                        value="${violationData?.contractorWorker || ''}" 
                                        placeholder="اسم العامل">
                                </div>
                                <div id="violation-contractor-position-container">
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">الوظيفة</label>
                                    <input type="text" id="violation-contractor-position" class="form-input"
                                        value="${violationData?.contractorPosition || ''}" 
                                        placeholder="وظيفة العامل">
                                </div>
                            </div>
                            <div class="grid grid-cols-2 gap-4 mt-4">
                                <div id="violation-contractor-department-container">
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">الإدارة</label>
                                    <input type="text" id="violation-contractor-department" class="form-input"
                                        value="${violationData?.contractorDepartment || ''}" 
                                        placeholder="الإدارة التابعة له">
                            </div>
                            <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">الموقع *</label>
                                    <select id="violation-contractor-location" required class="form-input">
                                        <option value="">-- اختر الموقع --</option>
                                    </select>
                            </div>
                            </div>
                            <div class="grid grid-cols-2 gap-4 mt-4">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">مكان المخالفة *</label>
                                    <select id="violation-contractor-place" required class="form-input">
                                        <option value="">-- اختر مكان المخالفة --</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                        
                        <!-- حقول الموقع ومكان المخالفة (للموظف) -->
                        <div id="violation-location-fields-container" style="display: ${violationData?.employeeName || (!violationData?.contractorName && !violationData?.employeeName) ? 'block' : 'none'};">
                            <div class="grid grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">الموقع *</label>
                                    <select id="violation-employee-location" required class="form-input">
                                        <option value="">-- اختر الموقع --</option>
                                    </select>
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">مكان المخالفة *</label>
                                    <select id="violation-employee-place" required class="form-input">
                                        <option value="">-- اختر مكان المخالفة --</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                        
                        <!-- الصف الخامس: الشدة والحالة -->
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-signal ml-2 text-orange-600"></i>
                                    الشدة *
                                </label>
                                <select id="violation-severity" required class="form-input">
                                    <option value="">اختر الشدة</option>
                                    <option value="عالية" ${violationData?.severity === 'عالية' ? 'selected' : ''}>عالية</option>
                                    <option value="متوسطة" ${violationData?.severity === 'متوسطة' ? 'selected' : ''}>متوسطة</option>
                                    <option value="منخضة" ${violationData?.severity === 'منخضة' ? 'selected' : ''}>منخضة</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-info-circle ml-2 text-blue-600"></i>
                                    الحالة *
                                </label>
                                <select id="violation-status" required class="form-input">
                                    <option value="">اختر الحالة</option>
                                    <option value="قيد المراجعة" ${violationData?.status === 'قيد المراجعة' ? 'selected' : ''}>قيد المراجعة</option>
                                    <option value="محلول" ${violationData?.status === 'محلول' ? 'selected' : ''}>محلول</option>
                                    <option value="غير محلول" ${violationData?.status === 'غير محلول' ? 'selected' : ''}>غير محلول</option>
                                </select>
                            </div>
                        </div>
                        
                        <!-- الصورة والإجراء المتخذ -->
                            <div class="col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-image ml-2"></i>
                                    صورة المخالفة (غير إلزامي)
                                </label>
                                <input type="file" id="violation-photo-input" accept="image/*" class="form-input">
                                <div id="violation-photo-preview" class="mt-2 ${violationData?.photo ? '' : 'hidden'}">
                                    <img src="${violationData?.photo || ''}" alt="صورة المخالفة" class="w-48 h-48 object-cover rounded border" id="violation-photo-img">
                                <button type="button" onclick="document.getElementById('violation-photo-input').value=''; document.getElementById('violation-photo-preview').classList.add('hidden');" class="mt-1 text-xs text-red-600">حذف الصورة</button>
                                </div>
                            </div>
                            <div class="col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-tasks ml-2 text-indigo-600"></i>
                                    الإجراء المتخذ
                                </label>
                                <textarea id="violation-action" class="form-input" rows="3"
                                    placeholder="وصف الإجراء المتخذ بشأن المخالفة...">${violationData?.actionTaken || ''}</textarea>
                            </div>
                        </div>
                        <div class="flex items-center justify-end gap-4 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">
                                <i class="fas fa-times ml-2"></i>إلغاء
                            </button>
                            <button type="submit" id="violation-submit-btn" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>${isEdit ? 'حفظ التعديلات' : 'تسجيل المخالفة'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        // Setup employee autocomplete for employee type
        const personTypeSelect = document.getElementById('violation-person-type');
        const employeeCodeContainer = document.getElementById('violation-employee-code-container');
        const employeeCodeInput = document.getElementById('violation-employee-code');
        const personNameInput = document.getElementById('violation-person-name');
        const personNameLabel = document.getElementById('violation-person-name-label');

        const contractorSelect = document.getElementById('violation-contractor-select');
        
        // تحميل قائمة المقاولين في القائمة المنسدلة
        if (contractorSelect && typeof Clinic !== 'undefined' && Clinic.loadContractorsIntoSelect) {
            Clinic.loadContractorsIntoSelect(contractorSelect);
            // تعيين القيمة إذا كان التعديل على مخالفة مقاول
            if (violationData?.contractorName) {
                setTimeout(() => {
                    contractorSelect.value = violationData.contractorName;
                    const selectedOption = contractorSelect.options[contractorSelect.selectedIndex];
                    if (selectedOption && violationData.contractorId) {
                        selectedOption.dataset.contractorId = violationData.contractorId;
                    }
                }, 100);
            }
        } else if (contractorSelect) {
            // بديل إذا لم يكن Clinic متاحاً
            const contractors = AppState.appData.contractors || [];
            contractors.forEach(contractor => {
                const option = document.createElement('option');
                option.value = contractor.name || contractor.id;
                option.textContent = contractor.name || 'غير معروف';
                if (contractor.serviceType) {
                    option.textContent += ` - ${contractor.serviceType}`;
                }
                option.dataset.contractorId = contractor.id;
                if (violationData?.contractorId && contractor.id === violationData.contractorId) {
                    option.selected = true;
                }
                contractorSelect.appendChild(option);
            });
        }

        // الحصول على عناصر الحقول
        const employeePositionContainer = document.getElementById('violation-employee-position-container');
        const employeeDepartmentContainer = document.getElementById('violation-employee-department-container');
        const employeePositionInput = document.getElementById('violation-employee-position');
        const employeeDepartmentInput = document.getElementById('violation-employee-department');
        
        const contractorFieldsContainer = document.getElementById('violation-contractor-fields-container');
        const contractorWorkerContainer = document.getElementById('violation-contractor-worker-container');
        const contractorPositionContainer = document.getElementById('violation-contractor-position-container');
        const contractorDepartmentContainer = document.getElementById('violation-contractor-department-container');
        const contractorWorkerInput = document.getElementById('violation-contractor-worker');
        const contractorPositionInput = document.getElementById('violation-contractor-position');
        const contractorDepartmentInput = document.getElementById('violation-contractor-department');
        
        const locationFieldsContainer = document.getElementById('violation-location-fields-container');

        personTypeSelect.addEventListener('change', (e) => {
            const personType = e.target.value;
            if (personType === 'employee') {
                // إظهار حقل الكود الوظيفي
                employeeCodeContainer.style.display = 'block';
                employeeCodeInput.required = true;
                employeeCodeInput.placeholder = 'أدخل الكود الوظيفي (سيتم تعبئة البيانات تلقائياً)';

                // إظهار حقل الاسم وإخفاء قائمة المقاولين
                personNameInput.style.display = 'block';
                personNameInput.readOnly = true;
                personNameInput.placeholder = 'سيتم التعبئة تلقائياً';
                personNameInput.value = '';
                personNameInput.required = true;
                if (contractorSelect) {
                    contractorSelect.style.display = 'none';
                    contractorSelect.required = false;
                }

                // إظهار حقول الموظف
                if (employeePositionContainer) employeePositionContainer.style.display = 'block';
                if (employeeDepartmentContainer) employeeDepartmentContainer.style.display = 'block';
                
                // إخفاء حقول المقاول
                if (contractorFieldsContainer) contractorFieldsContainer.style.display = 'none';
                
                // إظهار حقول الموقع للموظف
                if (locationFieldsContainer) locationFieldsContainer.style.display = 'block';
                
                // تحميل خيارات الموقع للموظف
                this.loadLocationOptions('employee').then(() => {
                    const employeeLocationSelect = document.getElementById('violation-employee-location');
                    if (employeeLocationSelect) {
                        // إزالة المعالجات القديمة إن وجدت
                        const newSelect = employeeLocationSelect.cloneNode(true);
                        employeeLocationSelect.parentNode.replaceChild(newSelect, employeeLocationSelect);
                        const updatedSelect = document.getElementById('violation-employee-location');
                        if (updatedSelect) {
                            updatedSelect.addEventListener('change', (e) => {
                                const selectedSiteId = e.target.value;
                                this.loadPlaceOptions(selectedSiteId, '', 'employee');
                            });
                        }
                    }
                });

                // تحديث التسمية
                if (personNameLabel) personNameLabel.textContent = 'اسم الموظف *';

                // تعيل البحث بالكود الوظيي
                if (typeof EmployeeHelper !== 'undefined' && employeeCodeInput && employeeCodeInput.parentNode) {
                    try {
                    // إزالة المعالجات القديمة
                    const newCodeInput = employeeCodeInput.cloneNode(true);
                    employeeCodeInput.parentNode.replaceChild(newCodeInput, employeeCodeInput);

                        // الحصول على العنصر الجديد
                        const updatedCodeInput = document.getElementById('violation-employee-code');
                        if (updatedCodeInput) {
                    EmployeeHelper.setupEmployeeCodeSearch('violation-employee-code', 'violation-person-name', (employee) => {
                        if (employee) {
                            const nameField = document.getElementById('violation-person-name');
                                    const positionField = document.getElementById('violation-employee-position');
                                    const departmentField = document.getElementById('violation-employee-department');
                            if (nameField) nameField.value = employee.name || '';
                                    if (positionField) positionField.value = employee.position || employee.jobTitle || '';
                                    if (departmentField) departmentField.value = employee.department || employee.section || '';
                        }
                    });
                        }
                    } catch (error) {
                        Utils.safeError('خطأ في إعداد البحث بالكود الوظيفي:', error);
                        // محاولة بدون replaceChild
                        if (employeeCodeInput) {
                            EmployeeHelper.setupEmployeeCodeSearch('violation-employee-code', 'violation-person-name', (employee) => {
                                if (employee) {
                                    const nameField = document.getElementById('violation-person-name');
                                    const positionField = document.getElementById('violation-employee-position');
                                    const departmentField = document.getElementById('violation-employee-department');
                                    if (nameField) nameField.value = employee.name || '';
                                    if (positionField) positionField.value = employee.position || employee.jobTitle || '';
                                    if (departmentField) departmentField.value = employee.department || employee.section || '';
                                }
                            });
                        }
                    }
                }
            } else {
                // إخاء حقل الكود الوظيي
                employeeCodeContainer.style.display = 'none';
                employeeCodeInput.required = false;
                employeeCodeInput.value = '';

                // إظهار قائمة المقاولين وإخفاء حقل الاسم
                personNameInput.style.display = 'none';
                personNameInput.required = false;
                personNameInput.value = '';
                if (contractorSelect) {
                    contractorSelect.style.display = 'block';
                    contractorSelect.required = true;
                }

                // إخفاء حقول الموظف
                if (employeePositionContainer) employeePositionContainer.style.display = 'none';
                if (employeeDepartmentContainer) employeeDepartmentContainer.style.display = 'none';
                
                // إظهار حقول المقاول
                if (contractorFieldsContainer) contractorFieldsContainer.style.display = 'block';
                
                // تحميل خيارات الموقع للمقاول
                this.loadLocationOptions('contractor').then(() => {
                    const contractorLocationSelect = document.getElementById('violation-contractor-location');
                    if (contractorLocationSelect) {
                        // إزالة المعالجات القديمة إن وجدت
                        const newSelect = contractorLocationSelect.cloneNode(true);
                        contractorLocationSelect.parentNode.replaceChild(newSelect, contractorLocationSelect);
                        const updatedSelect = document.getElementById('violation-contractor-location');
                        if (updatedSelect) {
                            updatedSelect.addEventListener('change', (e) => {
                                const selectedSiteId = e.target.value;
                                this.loadPlaceOptions(selectedSiteId, '', 'contractor');
                            });
                        }
                    }
                });
                
                // إخفاء حقول الموقع للموظف (لأن المقاول له حقول موقع خاصة به)
                if (locationFieldsContainer) locationFieldsContainer.style.display = 'none';

                // تحديث التسمية
                if (personNameLabel) personNameLabel.textContent = 'اسم المقاول *';
            }
        });

        // تفعيل البحث عند تحديث النموذج إذا كان موظف
        if (typeof EmployeeHelper !== 'undefined' && violationData?.employeeName && employeeCodeInput && employeeCodeInput.parentNode) {
            try {
            // إزالة المعالجات القديمة
            const newCodeInput = employeeCodeInput.cloneNode(true);
            employeeCodeInput.parentNode.replaceChild(newCodeInput, employeeCodeInput);

                // الحصول على العنصر الجديد
                const updatedCodeInput = document.getElementById('violation-employee-code');
                if (updatedCodeInput) {
            EmployeeHelper.setupEmployeeCodeSearch('violation-employee-code', 'violation-person-name', (employee) => {
                if (employee) {
                    const nameField = document.getElementById('violation-person-name');
                            const positionField = document.getElementById('violation-employee-position');
                            const departmentField = document.getElementById('violation-employee-department');
                    if (nameField) nameField.value = employee.name || '';
                            if (positionField) positionField.value = employee.position || employee.jobTitle || '';
                            if (departmentField) departmentField.value = employee.department || employee.section || '';
                }
            });
                }
            } catch (error) {
                Utils.safeError('خطأ في إعداد البحث بالكود الوظيفي:', error);
                // محاولة بدون replaceChild
                if (employeeCodeInput) {
                    EmployeeHelper.setupEmployeeCodeSearch('violation-employee-code', 'violation-person-name', (employee) => {
                        if (employee) {
                            const nameField = document.getElementById('violation-person-name');
                            const positionField = document.getElementById('violation-employee-position');
                            const departmentField = document.getElementById('violation-employee-department');
                            if (nameField) nameField.value = employee.name || '';
                            if (positionField) positionField.value = employee.position || employee.jobTitle || '';
                            if (departmentField) departmentField.value = employee.department || employee.section || '';
                        }
                    });
                }
            }
        }

        // تحميل قائمة المواقع حسب نوع الشخص (افتراضي: موظف)
        const initialPersonType = violationData?.employeeName ? 'employee' : (violationData?.contractorName ? 'contractor' : 'employee');
        // تحميل خيارات الموقع للموظف (الافتراضي) والمقاول
        setTimeout(async () => {
            await this.loadLocationOptions('employee');
            await this.loadLocationOptions('contractor');
            
            // إعداد event listeners للموقع والأماكن للموظف
            const employeeLocationSelect = document.getElementById('violation-employee-location');
            const employeePlaceSelect = document.getElementById('violation-employee-place');
            if (employeeLocationSelect && employeePlaceSelect) {
                // إزالة المعالجات القديمة إن وجدت
                const newLocationSelect = employeeLocationSelect.cloneNode(true);
                employeeLocationSelect.parentNode.replaceChild(newLocationSelect, employeeLocationSelect);
                const newPlaceSelect = employeePlaceSelect.cloneNode(true);
                employeePlaceSelect.parentNode.replaceChild(newPlaceSelect, employeePlaceSelect);
                
                // إعادة الحصول على العناصر
                const updatedLocationSelect = document.getElementById('violation-employee-location');
                const updatedPlaceSelect = document.getElementById('violation-employee-place');
                if (updatedLocationSelect) {
                    updatedLocationSelect.addEventListener('change', (e) => {
                        const selectedSiteId = e.target.value;
                        this.loadPlaceOptions(selectedSiteId, '', 'employee');
                    });
                }
            }
            
            // إعداد event listeners للموقع والأماكن للمقاول
            const contractorLocationSelect = document.getElementById('violation-contractor-location');
            const contractorPlaceSelect = document.getElementById('violation-contractor-place');
            if (contractorLocationSelect && contractorPlaceSelect) {
                // إزالة المعالجات القديمة إن وجدت
                const newLocationSelect = contractorLocationSelect.cloneNode(true);
                contractorLocationSelect.parentNode.replaceChild(newLocationSelect, contractorLocationSelect);
                const newPlaceSelect = contractorPlaceSelect.cloneNode(true);
                contractorPlaceSelect.parentNode.replaceChild(newPlaceSelect, contractorPlaceSelect);
                
                // إعادة الحصول على العناصر
                const updatedLocationSelect = document.getElementById('violation-contractor-location');
                const updatedPlaceSelect = document.getElementById('violation-contractor-place');
                if (updatedLocationSelect) {
                    updatedLocationSelect.addEventListener('change', (e) => {
                        const selectedSiteId = e.target.value;
                        this.loadPlaceOptions(selectedSiteId, '', 'contractor');
                    });
                }
            }
            
            // إذا كان النوع الافتراضي هو موظف، تأكد من إعداد حقول الموظف
            if (initialPersonType === 'employee' && personTypeSelect.value === 'employee') {
                // إعداد البحث بالكود الوظيفي للموظف
                if (typeof EmployeeHelper !== 'undefined') {
                    const codeInput = document.getElementById('violation-employee-code');
                    if (codeInput) {
                        try {
                            EmployeeHelper.setupEmployeeCodeSearch('violation-employee-code', 'violation-person-name', (employee) => {
                                if (employee) {
                                    const nameField = document.getElementById('violation-person-name');
                                    const positionField = document.getElementById('violation-employee-position');
                                    const departmentField = document.getElementById('violation-employee-department');
                                    if (nameField) nameField.value = employee.name || '';
                                    if (positionField) positionField.value = employee.position || employee.jobTitle || '';
                                    if (departmentField) departmentField.value = employee.department || employee.section || '';
                                }
                            });
                        } catch (error) {
                            Utils.safeError('خطأ في إعداد البحث بالكود الوظيفي:', error);
                        }
                    }
                }
            }
        }, 100);

        // تعيين القيم إذا كان التعديل (سيتم إعداد event listeners في setTimeout)
        if (violationData?.violationLocation) {
            setTimeout(() => {
                if (violationData?.employeeName) {
                    const employeeLocationSelect = document.getElementById('violation-employee-location');
                    if (employeeLocationSelect) {
                        employeeLocationSelect.value = violationData.violationLocation;
                        if (violationData.violationLocation) {
                            this.loadPlaceOptions(violationData.violationLocation, violationData.violationPlace, 'employee');
                        }
                    }
                } else if (violationData?.contractorName) {
                    const contractorLocationSelect = document.getElementById('violation-contractor-location');
                    if (contractorLocationSelect) {
                        contractorLocationSelect.value = violationData.violationLocation;
                        if (violationData.violationLocation) {
                            this.loadPlaceOptions(violationData.violationLocation, violationData.violationPlace, 'contractor');
                        }
                    }
                }
            }, 200);
        }

        // Setup photo preview
        const photoInput = document.getElementById('violation-photo-input');
        const photoPreview = document.getElementById('violation-photo-preview');
        const photoImg = document.getElementById('violation-photo-img');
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

        // الحصول على النموذج وزر الإرسال
        const form = modal.querySelector('#violation-form');
        const submitBtn = modal.querySelector('#violation-submit-btn') || form?.querySelector('button[type="submit"]');
        
        if (!form || !submitBtn) {
            console.error('❌ النموذج أو زر الإرسال غير موجود');
            Notification.error('خطأ في تحميل النموذج. يرجى إعادة المحاولة.');
            return;
        }
        
        console.log('✅ تم العثور على النموذج وزر الإرسال');
        
        // ========== كود جديد بسيط ونظيف ==========
        
        // معالج النقر على زر التسجيل
        const handleSubmit = async (e) => {
            // منع السلوك الافتراضي للنموذج
            if (e) {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
            }
            
            // منع النقر المزدوج
            if (submitBtn.disabled) {
                console.log('⚠️ النموذج قيد المعالجة...');
                return;
            }
            
            console.log('🔵 بدء تسجيل المخالفة...');
            
            // تعطيل الزر لمنع النقر المزدوج
            const btn = submitBtn;
            const originalText = btn.innerHTML;
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin ml-2"></i> جاري الحفظ...';
            
            try {
                // جمع البيانات من النموذج
                const personType = document.getElementById('violation-person-type')?.value;
                const violationDate = document.getElementById('violation-date')?.value;
                const violationTime = document.getElementById('violation-time')?.value;
                const violationType = document.getElementById('violation-type')?.value;
                const severity = document.getElementById('violation-severity')?.value;
                const status = document.getElementById('violation-status')?.value;
                const actionTaken = document.getElementById('violation-action')?.value.trim() || '';
                
                // التحقق من البيانات الإلزامية
                const missing = [];
                if (!personType) missing.push('نوع المخالفة (موظف/مقاول)');
                if (!violationDate) missing.push('تاريخ المخالفة');
                if (!violationTime) missing.push('وقت المخالفة');
                if (!violationType) missing.push('نوع المخالفة');
                if (!severity) missing.push('شدة المخالفة');
                if (!status) missing.push('حالة المخالفة');
                
                // التحقق من بيانات الشخص
                let personName = '';
                let contractorId = '';
                if (personType === 'employee') {
                    const code = document.getElementById('violation-employee-code')?.value.trim();
                    personName = document.getElementById('violation-person-name')?.value.trim();
                    if (!code) missing.push('الكود الوظيفي');
                    if (!personName) missing.push('اسم الموظف');
                } else if (personType === 'contractor') {
                    const contractorSelect = document.getElementById('violation-contractor-select');
                    if (!contractorSelect || !contractorSelect.value) {
                        missing.push('اسم المقاول');
                    } else {
                        personName = contractorSelect.value;
                        const selectedOption = contractorSelect.options[contractorSelect.selectedIndex];
                        contractorId = selectedOption?.dataset.contractorId || '';
                    }
                }
                
                // التحقق من الموقع ومكان المخالفة
                let location = '';
                let place = '';
                if (personType === 'employee') {
                    location = document.getElementById('violation-employee-location')?.value;
                    place = document.getElementById('violation-employee-place')?.value;
                } else if (personType === 'contractor') {
                    location = document.getElementById('violation-contractor-location')?.value;
                    place = document.getElementById('violation-contractor-place')?.value;
                }
                if (!location) missing.push('الموقع');
                if (!place) missing.push('مكان المخالفة');
                
                // إذا كانت هناك حقول ناقصة
                if (missing.length > 0) {
                    const message = `يرجى استكمال البيانات الإلزامية التالية قبل التسجيل:\n\n${missing.map(f => '• ' + f).join('\n')}`;
                    Notification.error(message, { duration: 6000 });
                    btn.disabled = false;
                    btn.innerHTML = originalText;
                    
                    // إبراز الحقول الناقصة
                    missing.forEach(field => {
                        let inputId = '';
                        if (field.includes('الكود الوظيفي')) inputId = 'violation-employee-code';
                        else if (field.includes('اسم الموظف')) inputId = 'violation-person-name';
                        else if (field.includes('اسم المقاول')) inputId = 'violation-contractor-select';
                        else if (field.includes('تاريخ')) inputId = 'violation-date';
                        else if (field.includes('وقت')) inputId = 'violation-time';
                        else if (field.includes('نوع المخالفة')) inputId = 'violation-type';
                        else if (field.includes('الشدة')) inputId = 'violation-severity';
                        else if (field.includes('الحالة')) inputId = 'violation-status';
                        else if (field.includes('الموقع')) inputId = personType === 'employee' ? 'violation-employee-location' : 'violation-contractor-location';
                        else if (field.includes('مكان المخالفة')) inputId = personType === 'employee' ? 'violation-employee-place' : 'violation-contractor-place';
                        
                        if (inputId) {
                            const input = document.getElementById(inputId);
                            if (input) {
                                input.classList.add('border-red-500', 'ring-2', 'ring-red-300');
                                input.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                setTimeout(() => {
                                    input.classList.remove('border-red-500', 'ring-2', 'ring-red-300');
                                }, 3000);
                            }
                        }
                    });
                    return;
                }
                
                // معالجة الصورة
                let photo = violationData?.photo || '';
                const photoInput = document.getElementById('violation-photo-input');
                if (photoInput?.files.length > 0) {
                    const file = photoInput.files[0];
                    if (file.size > 2 * 1024 * 1024) {
                        Notification.error('حجم الصورة كبير جداً. الحد الأقصى 2MB');
                        btn.disabled = false;
                        btn.innerHTML = originalText;
                        return;
                    }
                    try {
                        photo = await Violations.convertImageToBase64(file);
                    } catch (err) {
                        console.warn('خطأ في تحويل الصورة:', err);
                    }
                }
                
                // رفع الصورة إلى Google Drive
                if (photo && photo.startsWith('data:')) {
                    try {
                        const uploadResult = await GoogleIntegration.uploadFileToDrive?.(
                            photo,
                            `violation_${violationData?.id || Utils.generateId('VIOLATION')}_${Date.now()}.jpg`,
                            'image/jpeg',
                            'Violations'
                        );
                        if (uploadResult?.success) {
                            photo = uploadResult.directLink || uploadResult.shareableLink || photo;
                        }
                    } catch (err) {
                        console.warn('خطأ في رفع الصورة:', err);
                    }
                }
                
                // إنشاء كائن البيانات
                const violationTypeSelect = document.getElementById('violation-type');
                const violationTypeOption = violationTypeSelect?.selectedOptions?.[0];
                const violationTypeId = violationTypeOption?.getAttribute('data-type-id') || '';
                
                const violationDateTime = violationDate && violationTime 
                    ? new Date(`${violationDate}T${violationTime}`).toISOString()
                    : new Date().toISOString();
                
                const formData = {
                    id: violationData?.id || Utils.generateId('VIOLATION'),
                    isoCode: generateISOCode('VIOL', AppState.appData.violations || []),
                    employeeId: personType === 'employee' ? Utils.generateId('EMP') : '',
                    employeeName: personType === 'employee' ? personName : '',
                    employeeCode: personType === 'employee' ? document.getElementById('violation-employee-code')?.value.trim() || '' : '',
                    employeeNumber: personType === 'employee' ? document.getElementById('violation-employee-code')?.value.trim() || '' : '',
                    employeePosition: personType === 'employee' ? document.getElementById('violation-employee-position')?.value.trim() || '' : '',
                    employeeDepartment: personType === 'employee' ? document.getElementById('violation-employee-department')?.value.trim() || '' : '',
                    contractorId: personType === 'contractor' ? contractorId : '',
                    contractorName: personType === 'contractor' ? personName : '',
                    contractorWorker: personType === 'contractor' ? document.getElementById('violation-contractor-worker')?.value.trim() || '' : '',
                    contractorPosition: personType === 'contractor' ? document.getElementById('violation-contractor-position')?.value.trim() || '' : '',
                    contractorDepartment: personType === 'contractor' ? document.getElementById('violation-contractor-department')?.value.trim() || '' : '',
                    violationTypeId: violationTypeId,
                    violationType: violationType,
                    violationDate: violationDateTime,
                    violationTime: violationTime,
                    violationLocation: location,
                    violationPlace: place,
                    severity: severity,
                    actionTaken: actionTaken,
                    status: status,
                    photo: photo,
                    createdAt: violationData?.createdAt || new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                };
                
                // حفظ البيانات
                Loading.show();
                
                // حفظ في AppState
                if (!AppState.appData.violations) {
                    AppState.appData.violations = [];
                }
                
                if (isEdit && violationData?.id) {
                    const index = AppState.appData.violations.findIndex(v => v.id === violationData.id);
                    if (index !== -1) {
                        AppState.appData.violations[index] = formData;
                    } else {
                        AppState.appData.violations.push(formData);
                    }
                } else {
                    AppState.appData.violations.push(formData);
                }
                
                // حفظ محلياً
                if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                    window.DataManager.save();
                }
                
                // حفظ في Google Sheets
                try {
                    await GoogleIntegration.autoSave('Violations', AppState.appData.violations);
                } catch (err) {
                    console.warn('خطأ في حفظ Google Sheets:', err);
                    Notification.warning('تم الحفظ محلياً لكن فشل الحفظ في Google Sheets');
                }
                
                Loading.hide();
                Notification.success(`تم ${isEdit ? 'تحديث' : 'تسجيل'} المخالفة بنجاح`);
                
                // إغلاق النموذج وإعادة تحميل القائمة
                setTimeout(() => {
                    modal.remove();
                    if (typeof Violations !== 'undefined' && Violations.load) {
                        Violations.load();
                    }
                }, 500);
                
            } catch (error) {
                Loading.hide();
                console.error('❌ خطأ في حفظ المخالفة:', error);
                Notification.error('حدث خطأ أثناء حفظ المخالفة: ' + (error.message || error.toString()));
                btn.disabled = false;
                btn.innerHTML = originalText;
            }
        };
        
        // ربط معالج الأحداث - نستخدم submit فقط لتجنب التنفيذ المزدوج
        form.addEventListener('submit', handleSubmit, { once: false });
        
        // إزالة أي معالجات قديمة للزر
        const newSubmitBtn = submitBtn.cloneNode(true);
        submitBtn.parentNode.replaceChild(newSubmitBtn, submitBtn);
        const updatedSubmitBtn = modal.querySelector('#violation-submit-btn') || modal.querySelector('button[type="submit"]');
        
        // ربط معالج click كنسخة احتياطية (مع منع السلوك الافتراضي)
        if (updatedSubmitBtn) {
            updatedSubmitBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (updatedSubmitBtn.disabled) return;
                handleSubmit(e);
            });
        }
        
        // إغلاق النموذج عند النقر خارجه
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
        
        // إغلاق النموذج عند الضغط على ESC
        const handleEscape = (e) => {
            if (e.key === 'Escape' && document.body.contains(modal)) {
                modal.remove();
                document.removeEventListener('keydown', handleEscape);
            }
        };
        document.addEventListener('keydown', handleEscape);
        
        console.log('✅ تم ربط معالج الأحداث بنجاح');
    },

    getSiteOptions() {
        try {
            // محاولة الحصول من Permissions.formSettingsState
            if (typeof Permissions !== 'undefined' && Permissions.formSettingsState && Permissions.formSettingsState.sites) {
                return Permissions.formSettingsState.sites.map(site => ({
                    id: site.id,
                    name: site.name
                }));
            }

            // محاولة الحصول من AppState.appData.observationSites
            if (Array.isArray(AppState.appData?.observationSites) && AppState.appData.observationSites.length > 0) {
                return AppState.appData.observationSites.map(site => ({
                    id: site.id || site.siteId || Utils.generateId('SITE'),
                    name: site.name || site.title || site.label || 'موقع غير محدد'
                }));
            }

            // محاولة الحصول من DailyObservations
            if (typeof DailyObservations !== 'undefined' && Array.isArray(DailyObservations.DEFAULT_SITES)) {
                return DailyObservations.DEFAULT_SITES.map((site, index) => ({
                    id: site.id || site.siteId || Utils.generateId('SITE'),
                    name: site.name || site.title || site.label || `موقع ${index + 1}`
                }));
            }

            return [];
        } catch (error) {
            Utils.safeWarn('⚠️ خطأ في الحصول على قائمة المواقع:', error);
            return [];
        }
    },

    getPlaceOptions(siteId) {
        try {
            if (!siteId) return [];

            const sites = this.getSiteOptions();
            const selectedSite = sites.find(s => s.id === siteId);
            if (!selectedSite) return [];

            // محاولة الحصول من Permissions.formSettingsState
            if (typeof Permissions !== 'undefined' && Permissions.formSettingsState && Permissions.formSettingsState.sites) {
                const site = Permissions.formSettingsState.sites.find(s => s.id === siteId);
                if (site && Array.isArray(site.places)) {
                    return site.places.map(place => ({
                        id: place.id || place.placeId || Utils.generateId('PLACE'),
                        name: place.name || place.placeName || 'مكان غير محدد'
                    }));
                }
            }

            // محاولة الحصول من AppState.appData.observationSites
            if (Array.isArray(AppState.appData?.observationSites)) {
                const site = AppState.appData.observationSites.find(s => 
                    (s.id === siteId) || (s.siteId === siteId) || (s.name === siteId)
                );
                if (site) {
                    const placesSource = Array.isArray(site.places)
                        ? site.places
                        : Array.isArray(site.locations)
                            ? site.locations
                            : Array.isArray(site.children)
                                ? site.children
                                : Array.isArray(site.areas)
                                    ? site.areas
                                    : [];
                    return placesSource.map((place, idx) => ({
                        id: place.id || place.placeId || place.value || Utils.generateId('PLACE'),
                        name: place.name || place.placeName || place.title || place.label || place.locationName || `مكان ${idx + 1}`
                    }));
                }
            }

            return [];
        } catch (error) {
            Utils.safeWarn('⚠️ خطأ في الحصول على قائمة الأماكن:', error);
            return [];
        }
    },

    async loadLocationOptions(personType = 'employee') {
        try {
            // التأكد من تحميل إعدادات النماذج
            if (typeof Permissions !== 'undefined' && typeof Permissions.ensureFormSettingsState === 'function') {
                await Permissions.ensureFormSettingsState();
            }

            const sites = this.getSiteOptions();
            const locationSelectId = personType === 'employee' ? 'violation-employee-location' : 'violation-contractor-location';
            const locationSelect = document.getElementById(locationSelectId);
            
            if (!locationSelect) return;

            locationSelect.innerHTML = '<option value="">-- اختر الموقع --</option>';

            if (sites && sites.length > 0) {
                sites.forEach(site => {
                    const option = document.createElement('option');
                    option.value = site.id;
                    option.textContent = site.name;
                    locationSelect.appendChild(option);
                });
            }
        } catch (error) {
            Utils.safeError('❌ خطأ في تحميل المواقع:', error);
        }
    },

    loadPlaceOptions(siteId, selectedPlaceId = '', personType = 'employee') {
        try {
            const placeSelectId = personType === 'employee' ? 'violation-employee-place' : 'violation-contractor-place';
            const placeSelect = document.getElementById(placeSelectId);
            if (!placeSelect) return;

            placeSelect.innerHTML = '<option value="">-- اختر مكان المخالفة --</option>';

            if (!siteId) {
                return;
            }

            const places = this.getPlaceOptions(siteId);
            if (places && places.length > 0) {
                places.forEach(place => {
                    const option = document.createElement('option');
                    option.value = place.id;
                    option.textContent = place.name;
                    if (selectedPlaceId && (place.id === selectedPlaceId || place.name === selectedPlaceId)) {
                        option.selected = true;
                    }
                    placeSelect.appendChild(option);
                });
            }
        } catch (error) {
            Utils.safeError('❌ خطأ في تحميل الأماكن:', error);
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

    async viewViolation(id) {
        const violation = AppState.appData.violations.find(v => v.id === id);
        if (!violation) return;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل المخالفة</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="text-sm font-semibold text-gray-600">اسم المخالف:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(violation.employeeName || violation.contractorName || '')}</p>
                            </div>
                            ${violation.employeeCode ? `
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الكود الوظيفي:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(violation.employeeCode || violation.employeeNumber || '')}</p>
                            </div>
                            ` : ''}
                            <div>
                                <label class="text-sm font-semibold text-gray-600">نوع المخالفة:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(violation.violationType || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">تاريخ المخالفة:</label>
                                <p class="text-gray-800">${violation.violationDate ? Utils.formatDate(violation.violationDate) : '-'}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الشدة:</label>
                                <span class="badge badge-${violation.severity === 'عالية' ? 'danger' : violation.severity === 'متوسطة' ? 'warning' : 'info'}">
                                    ${violation.severity || '-'}
                                </span>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الحالة:</label>
                                <span class="badge badge-${violation.status === 'محلول' ? 'success' : 'warning'}">
                                    ${violation.status || '-'}
                                </span>
                            </div>
                            <div class="col-span-2">
                                <label class="text-sm font-semibold text-gray-600">الإجراء المتخذ:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(violation.actionTaken || '')}</p>
                            </div>
                            ${violation.photo ? `
                            <div class="col-span-2">
                                <label class="text-sm font-semibold text-gray-600">صورة المخالفة:</label>
                                <img src="${violation.photo}" alt="صورة المخالفة" class="w-full max-w-md h-64 object-cover rounded border mt-2">
                            </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-primary" onclick="Violations.exportPDF('${violation.id}'); this.closest('.modal-overlay').remove();">
                        <i class="fas fa-file-pdf ml-2"></i>تصدير PDF
                    </button>
                    <button class="btn-primary" onclick="Violations.showViolationForm(${JSON.stringify(violation).replace(/"/g, '&quot;')}); this.closest('.modal-overlay').remove();">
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
        const violation = AppState.appData.violations.find(v => v.id === id);
        if (!violation) {
            Notification.error('المخالفة غير موجودة');
            return;
        }

        try {
            Loading.show();

            const companyLogo = (typeof AppState !== 'undefined' && AppState.companyLogo) ? AppState.companyLogo : '';
            const companySettings = (typeof AppState !== 'undefined' && AppState.companySettings)
                ? AppState.companySettings
                : { name: DEFAULT_COMPANY_NAME, address: '', phone: '', email: '' };
            const qrCodeData = `${window.location.origin}/violation/${violation.id}`;
            const qrCode = typeof QRCode !== 'undefined' ? QRCode.generate(qrCodeData, 100) : null;
            const formCode = violation.isoCode || `VIOL-${violation.id?.substring(0, 8) || 'UNKNOWN'}`;

            const htmlContent = FormHeader.generatePDFHTML(
                formCode,
                'تقرير مخالفة',
                `
                <table>
                    <tr><th>كود ISO</th><td>${Utils.escapeHTML(violation.isoCode || '')}</td></tr>
                    <tr><th>اسم المخالف</th><td>${Utils.escapeHTML(violation.employeeName || violation.contractorName || '')}</td></tr>
                    ${violation.employeeCode ? `<tr><th>الكود الوظيفي</th><td>${Utils.escapeHTML(violation.employeeCode || violation.employeeNumber || '')}</td></tr>` : ''}
                    <tr><th>نوع المخالفة</th><td>${Utils.escapeHTML(violation.violationType || '')}</td></tr>
                    <tr><th>تاريخ المخالفة</th><td>${violation.violationDate ? Utils.formatDate(violation.violationDate) : '-'}</td></tr>
                    <tr><th>الشدة</th><td>${Utils.escapeHTML(violation.severity || '')}</td></tr>
                    <tr><th>الحالة</th><td>${Utils.escapeHTML(violation.status || '')}</td></tr>
                    <tr><th>الإجراء المتخذ</th><td>${Utils.escapeHTML(violation.actionTaken || '')}</td></tr>
                </table>
                ${violation.photo ? `
                    <div class="section-title">صورة المخالفة:</div>
                    <div style="text-align: center; margin: 20px 0;">
                        <img src="${violation.photo}" alt="صورة المخالفة" style="max-width: 100%; max-height: 400px; border: 1px solid #ddd; border-radius: 8px;">
                    </div>
                ` : ''}
                `,
                false, // لا QR في الرأس
                true,  // QR في الوتر
                { version: '1.0' },
                violation.createdAt,
                violation.updatedAt
            );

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
            Utils.safeError('خطأ في تصدير PDF:', error);
            Notification.error('فشل في تصدير PDF: ' + error.message);
        }
    }
};

const CONTRACTOR_EVALUATION_DEFAULT_ITEMS = [
    'يلتزم المقاول بالقوانين والتشريعات والمتطلبات الأخرى',
    'يلتزم جميع العاملين بالمشروع بجميع التعليمات والمتطلبات الخاصة بالموقع',
    'توفر العمالة المدربة والمؤهلة',
    'توفر مشرف مؤهل طوال فترة تنفيذ المشروع (للأعمال التي تتجاوز أسبوع عمل)',
    'توفر مهمات الوقاية الشخصية الخاصة بالعاملين بحالة جيدة',
    'توفر المعدات المناسبة لأداء العمل وتحقق اشتراطات السلامة',
    'توفر أجهزة الإطفاء المناسبة (نوعًا وحجمًا) طبقًا للتعاقد',
    'يلتزم المقاول باستخراج تصاريح العمل اللازمة واعتمادها من إدارة السلامة',
    'الالتزام بقواعد التخزين الآمن وتخزين المواد والمعدات في الأماكن المخصصة',
    'الحفاظ على النظافة والتخلص الآمن من المخلفات',
    'الإبلاغ الفوري عن أي حادث واتخاذ الإجراءات لمنع تكراره',
    'الالتزام بتنفيذ المشروع طبقًا للمخطط الزمني المعتمد',
    'سرعة التواصل بين المقاول أو من يمثله وإدارة المشروع',
    'سرعة الاستجابة لملاحظات مسؤولي السلامة بالموقع',
    'الرأي العام للمشرف علي المقاول / الإدارة المعنية / مدير المشروع'
];

const APPROVED_ENTITY_STATUS_OPTIONS = {
    approved: 'معتمد',
    under_review: 'تحت المراجعة',
    rejected: 'مرفوض'
};

const APPROVED_ENTITY_TYPE_OPTIONS = {
    contractor: 'مقاول',
    supplier: 'مورد'
};

// الاشتراطات الافتراضية لاعتماد المقاولين
const CONTRACTOR_APPROVAL_REQUIREMENTS_DEFAULT = [
    {
        id: 'req_1',
        label: 'تقديم ملف السلامة الخاص بالشركة (HSE Profile)',
        type: 'document', // document, checkbox, text
        required: true,
        order: 1
    },
    {
        id: 'req_2',
        label: 'تقديم شهادات تدريب العاملين على أعمال الموقع',
        type: 'document',
        required: true,
        order: 2
    },
    {
        id: 'req_3',
        label: 'تقديم سجل الحوادث وآخر 12 شهر (Incident Log)',
        type: 'document',
        required: true,
        order: 3
    },
    {
        id: 'req_4',
        label: 'وجود خطة الطوارئ الخاصة بالمقاول',
        type: 'document',
        required: true,
        order: 4
    },
    {
        id: 'req_5',
        label: 'تقديم تراخيص العمل أو السجل التجاري',
        type: 'document',
        required: true,
        order: 5
    },
    {
        id: 'req_6',
        label: 'تقديم تقييم المخاطر لنوع العمل المطلوب (Risk Assessment)',
        type: 'document',
        required: true,
        order: 6
    },
    {
        id: 'req_7',
        label: 'توفير مسؤول سلامة معتمد للمشروع',
        type: 'text',
        required: true,
        order: 7
    },
    {
        id: 'req_8',
        label: 'التأكد من التزام الجهة باستخدام معدات الوقاية',
        type: 'checkbox',
        required: true,
        order: 8
    },
    {
        id: 'req_9',
        label: 'توفير شهادات معايرة للمعدات المستخدمة إذا كانت مطلوبة',
        type: 'document',
        required: false,
        order: 9
    }
];

// ===== Contractors Module (إدارة المقاولين) =====
// Export module to global scope
if (typeof window !== 'undefined') {
    window.Violations = Violations;
}