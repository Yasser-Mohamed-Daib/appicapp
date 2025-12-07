/**
 * Training Module
 * ØªÙ… Ø§Ø³ØªØ®Ø±Ø§Ø¬Ù‡ Ù…Ù† app-modules.js
 */
// ===== Training Module =====
const Training = {
    currentEditId: null,

    ensureData() {
        const data = AppState.appData || {};
        if (!Array.isArray(data.training)) data.training = [];
        if (!Array.isArray(data.trainingSessions)) data.trainingSessions = [];
        if (!Array.isArray(data.trainingCertificates)) data.trainingCertificates = [];
        if (!Array.isArray(data.trainingAttendance)) data.trainingAttendance = [];
        if (!Array.isArray(data.contractorTrainings)) data.contractorTrainings = [];
        if (!data.employeeTrainingMatrix || typeof data.employeeTrainingMatrix !== 'object') {
            data.employeeTrainingMatrix = {};
        }
        AppState.appData = data;
    },

    async load() {
        this.ensureData();
        const section = document.getElementById('training-section');
        if (!section) {
            Utils.safeError(' قسم training-section غير موجود!');
            return;
        }
        Utils.safeLog('✅ مديول Training يكتب في قسم: training-section');

        section.innerHTML = `
            <div class="section-header">
                <div class="flex items-center justify-between">
                    <div>
                        <h1 class="section-title">
                            <i class="fas fa-graduation-cap ml-3"></i>
                            إدارة التدريبات
                        </h1>
                        <p class="section-subtitle">تسجيل ومتابعة برامج التدريب ومصفوفة التدريب للموظين</p>
                    </div>
                    <div class="flex gap-2">
                        <button id="view-annual-training-plan-btn" class="btn-secondary">
                            <i class="fas fa-calendar-check ml-2"></i>
                            الخطة التدريبية السنوية
                        </button>
                        <button id="view-training-matrix-btn" class="btn-secondary">
                            <i class="fas fa-table ml-2"></i>
                            مصفوفة التدريب
                        </button>
                        <button id="add-training-btn" class="btn-primary">
                            <i class="fas fa-plus ml-2"></i>
                            نموذج حضور تدريب
                        </button>
                    </div>
                </div>
            </div>
            <div id="training-content" class="mt-6">
                <style>
                    .tabs-container {
                        margin-bottom: 1.5rem;
                    }
                    .tabs-header {
                        display: flex;
                        gap: 0.5rem;
                        border-bottom: 2px solid #e5e7eb;
                        padding-bottom: 0;
                    }
                    .tab-btn {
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
                    .tab-btn:hover {
                        color: #3b82f6;
                        background-color: rgba(59, 130, 246, 0.05);
                    }
                    .tab-btn.active {
                        color: #3b82f6;
                        border-bottom-color: #3b82f6;
                        font-weight: 600;
                    }
                    .tab-btn i {
                        font-size: 14px;
                    }
                    @media (max-width: 768px) {
                        .tabs-header {
                            flex-wrap: wrap;
                            gap: 0.25rem;
                        }
                        .tab-btn {
                            padding: 0.625rem 1rem;
                            font-size: 0.875rem;
                        }
                    }
                </style>
                <div class="tabs-container mb-6">
                    <div class="tabs-header flex gap-2 border-b border-gray-200">
                        <button class="tab-btn active" data-tab="programs" onclick="Training.switchTab('programs')">
                            <i class="fas fa-list ml-2" style="font-size: 14px;"></i>
                            برامج التدريب
                        </button>
                        <button class="tab-btn" data-tab="contractors" onclick="Training.switchTab('contractors')">
                            <i class="fas fa-briefcase ml-2" style="font-size: 14px;"></i>
                            تدريبات المقاولين والشركات الخارجية
                        </button>
                        <button class="tab-btn" data-tab="attendance" onclick="Training.switchTab('attendance')">
                            <i class="fas fa-clipboard-check ml-2" style="font-size: 14px;"></i>
                            سجل التدريب للموظفين
                        </button>
                        <button class="tab-btn" data-tab="analysis" onclick="Training.switchTab('analysis')">
                            <i class="fas fa-chart-bar ml-2" style="font-size: 14px;"></i>
                            تحليل البيانات
                        </button>
                    </div>
                </div>
                <div id="training-tab-content">
                    ${await this.renderTabContent('programs')}
                </div>
            </div>
        `;
        this.setupEventListeners();
        this.loadTrainingList();
    },

    getStats() {
        this.ensureData();
        const trainings = AppState.appData.training || [];
        const now = new Date();

        let totalParticipants = 0;
        let upcomingCount = 0;
        let completedCount = 0;

        trainings.forEach(training => {
            const participantsCount = Array.isArray(training.participants)
                ? training.participants.length
                : Number(training.participantsCount || training.participants || 0);
            totalParticipants += Number.isFinite(participantsCount) ? participantsCount : 0;

            if (training.status === 'مكتمل') {
                completedCount += 1;
            }

            const startDate = training.startDate ? new Date(training.startDate) : null;
            if (training.status === 'مخطط' || (startDate && startDate >= now)) {
                upcomingCount += 1;
            }
        });

        return {
            totalTrainings: trainings.length,
            upcomingTrainings: upcomingCount,
            completedTrainings: completedCount,
            totalParticipants: totalParticipants
        };
    },

    async renderTabContent(tabName) {
        if (tabName === 'programs') {
            const stats = this.getStats();
            return `
                <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                    <div class="content-card h-full">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-graduation-cap text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">إجمالي البرامج</p>
                                <p class="text-2xl font-bold text-gray-900">${stats.totalTrainings}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card h-full">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-calendar-alt text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">برامج قادمة</p>
                                <p class="text-2xl font-bold text-gray-900">${stats.upcomingTrainings}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card h-full">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-green-100 text-green-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-check-circle text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">برامج مكتملة</p>
                                <p class="text-2xl font-bold text-gray-900">${stats.completedTrainings}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card h-full">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-users text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">إجمالي المشاركين</p>
                                <p class="text-2xl font-bold text-gray-900">${stats.totalParticipants}</p>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="content-card">
                    <div class="card-header">
                        <div class="flex items-center justify-between">
                            <h2 class="card-title"><i class="fas fa-list ml-2"></i>قائمة برامج التدريب</h2>
                            <div class="flex items-center gap-4">
                                <button id="export-training-pdf-btn" class="btn-secondary">
                                    <i class="fas fa-file-pdf ml-2" style="font-size: 14px;"></i>تقرير PDF
                                </button>
                                <button id="export-training-excel-btn" class="btn-success">
                                    <i class="fas fa-file-excel ml-2" style="font-size: 14px;"></i>تصدير Excel
                                </button>
                                <input type="text" id="training-search" class="form-input" style="max-width: 300px;" placeholder="البحث...">
                                <select id="training-filter-status" class="form-input" style="max-width: 200px;">
                                    <option value="">جميع الحالات</option>
                                    <option value="مخطط">مخطط</option>
                                    <option value="قيد التنفيذ">قيد التنفيذ</option>
                                    <option value="مكتمل">مكتمل</option>
                                    <option value="ملغي">ملغي</option>
                                </select>
                            </div>
                        </div>
                    </div>
                    <div class="card-body">
                        <div id="training-table-container">
                            <div class="empty-state">
                                <i class="fas fa-spinner fa-spin text-4xl text-gray-300 mb-4"></i>
                                <p class="text-gray-500">جاري التحميل...</p>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        } else if (tabName === 'contractors') {
            return `
                <div class="content-card">
                    <div class="card-header">
                        <div class="flex items-center justify-between">
                            <h2 class="card-title"><i class="fas fa-briefcase ml-2"></i>تدريبات المقاولين والشركات الخارجية</h2>
                            <div class="flex items-center gap-3">
                                <button id="export-contractor-training-pdf-btn" class="btn-secondary">
                                    <i class="fas fa-file-pdf ml-2" style="font-size: 14px;"></i>تقرير PDF
                                </button>
                                <button id="export-contractor-training-excel-btn" class="btn-success">
                                    <i class="fas fa-file-excel ml-2" style="font-size: 14px;"></i>تصدير Excel
                                </button>
                                <input type="text" id="contractor-training-search" class="form-input" style="max-width: 260px;" placeholder="بحث سريع (مقاول، موضوع، موقع)">
                                <button id="add-contractor-training-btn" class="btn-primary">
                                    <i class="fas fa-plus ml-2"></i>
                                    تسجيل تدريب للمقاولين
                                </button>
                            </div>
                        </div>
                    </div>
                    <div class="card-body" id="contractor-training-container">
                        ${await this.renderContractorTrainingSection()}
                    </div>
                </div>
            `;
        } else if (tabName === 'attendance') {
            return await this.renderAttendanceRegistry();
        } else if (tabName === 'analysis') {
            return await this.renderAnalysisTab();
        }
        return '';
    },

    async switchTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        const activeBtn = document.querySelector(`.tab-btn[data-tab="${tabName}"]`);
        if (activeBtn) activeBtn.classList.add('active');

        // Update content
        const content = document.getElementById('training-tab-content');
        if (content) {
            content.innerHTML = await this.renderTabContent(tabName);
            
            // Setup event listeners for the new content
            if (tabName === 'programs') {
                this.loadTrainingList();
            } else if (tabName === 'contractors') {
                // Contractor training list is already rendered
            } else if (tabName === 'attendance') {
                this.loadAttendanceRegistry();
            } else if (tabName === 'analysis') {
                this.renderAnalysisCharts();
            }
            
            this.setupEventListeners();
        }
    },

    async renderList() {
        // This function is kept for backward compatibility but now uses renderTabContent
        return await this.renderTabContent('programs');
    },

    async loadTrainingList() {
        this.ensureData();
        const container = document.getElementById('training-table-container');
        if (!container) return;
        const items = AppState.appData.training || [];

        if (items.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-graduation-cap text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">لا توجد برامج تدريبية</p>
                    <button id="add-training-empty-btn" class="btn-primary mt-4">
                        <i class="fas fa-plus ml-2"></i>
                        إضافة برنامج تدريبي
                    </button>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="table-wrapper" style="overflow-x: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>اسم البرنامج</th>
                            <th>نوع التدريب</th>
                            <th>المدرب</th>
                            <th>تاريخ البدء</th>
                            <th>عدد المشاركين</th>
                            <th>الحالة</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${items.map(item => {
            const statusText = item.status || '';
            const participantsCount = Array.isArray(item.participants)
                ? item.participants.length
                : Number(item.participantsCount || item.participants || 0);
            const isInProgress = /تنفي/.test(statusText);
            const badgeClass = statusText === 'مكتمل'
                ? 'success'
                : isInProgress
                    ? 'info'
                    : statusText === 'ملغي'
                        ? 'danger'
                        : 'warning';
            const startDateDisplay = item.startDate
                ? Utils.formatDate(item.startDate)
                : (item.date ? Utils.formatDate(item.date) : '-');
            const trainingTypeLabel = Utils.escapeHTML(item.trainingType || 'داخلي');
            const trainingTypeBadge = item.trainingType === 'خارجي' ? 'badge-warning' : 'badge-info';
            const displayStatus = statusText === 'قيد التنيذ' ? 'قيد التنفيذ' : (statusText || '-');

            return `
                                <tr>
                                    <td>
                                        <div class="font-semibold text-gray-900">${Utils.escapeHTML(item.name || '')}</div>
                                        ${item.location ? `<div class="text-xs text-gray-500 mt-1"><i class="fas fa-map-marker-alt ml-1"></i>${Utils.escapeHTML(item.location)}</div>` : ''}
                                    </td>
                                    <td><span class="badge ${trainingTypeBadge}">${trainingTypeLabel}</span></td>
                                    <td>${Utils.escapeHTML(item.trainer || '-')}</td>
                                    <td>${startDateDisplay}</td>
                                    <td><span class="badge badge-info">${participantsCount}</span></td>
                                    <td>
                                        <span class="badge badge-${badgeClass}">
                                            ${Utils.escapeHTML(displayStatus)}
                                        </span>
                                    </td>
                                    <td>
                                        <div class="flex items-center gap-2">
                                            <button onclick="Training.viewTraining('${item.id}')" class="btn-icon btn-icon-info" title="عرض التفاصيل">
                                                <i class="fas fa-eye" style="font-size: 14px;"></i>
                                            </button>
                                            <button onclick="Training.editTraining('${item.id}')" class="btn-icon btn-icon-primary" title="تعديل">
                                                <i class="fas fa-edit" style="font-size: 14px;"></i>
                                            </button>
                                            <button onclick="Training.printTraining('${item.id}')" class="btn-icon btn-icon-secondary" title="طباعة">
                                                <i class="fas fa-print" style="font-size: 14px;"></i>
                                            </button>
                                            <button onclick="Training.exportTraining('${item.id}')" class="btn-icon btn-icon-success" title="تصدير">
                                                <i class="fas fa-file-export" style="font-size: 14px;"></i>
                                            </button>
                                            <button onclick="Training.deleteTraining('${item.id}')" class="btn-icon btn-icon-danger" title="حذف">
                                                <i class="fas fa-trash" style="font-size: 14px;"></i>
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            `;
        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    },

    setupEventListeners() {
        setTimeout(() => {
            const addBtn = document.getElementById('add-training-btn');
            const addEmptyBtn = document.getElementById('add-training-empty-btn');
            if (addBtn) addBtn.addEventListener('click', () => this.showForm());
            if (addEmptyBtn) addEmptyBtn.addEventListener('click', () => this.showForm());
            const form = document.getElementById('training-form');
            if (form) form.addEventListener('submit', (e) => this.handleSubmit(e));

            // Export Excel button
            const exportExcelBtn = document.getElementById('export-training-excel-btn');
            if (exportExcelBtn) {
                exportExcelBtn.addEventListener('click', () => this.exportToExcel());
            }
            const exportPdfBtn = document.getElementById('export-training-pdf-btn');
            if (exportPdfBtn) {
                exportPdfBtn.addEventListener('click', () => this.showTrainingReportDialog());
            }

            // Search and filter
            const searchInput = document.getElementById('training-search');
            const statusFilter = document.getElementById('training-filter-status');

            if (searchInput) {
                searchInput.addEventListener('input', (e) => {
                    this.filterItems(e.target.value, statusFilter?.value || '');
                });
            }

            if (statusFilter) {
                statusFilter.addEventListener('change', (e) => {
                    this.filterItems(searchInput?.value || '', e.target.value);
                });
            }

            // View Training Matrix button
            const viewMatrixBtn = document.getElementById('view-training-matrix-btn');
            if (viewMatrixBtn) {
                viewMatrixBtn.addEventListener('click', () => this.showTrainingMatrix());
            }
            const viewPlanBtn = document.getElementById('view-annual-training-plan-btn');
            if (viewPlanBtn) {
                viewPlanBtn.addEventListener('click', () => this.showAnnualPlanModal());
            }
            const addContractorTrainingBtn = document.getElementById('add-contractor-training-btn');
            if (addContractorTrainingBtn) {
                addContractorTrainingBtn.addEventListener('click', () => this.openContractorTrainingForm());
            }
            const contractorTrainingSearch = document.getElementById('contractor-training-search');
            if (contractorTrainingSearch) {
                contractorTrainingSearch.addEventListener('input', (e) => this.filterContractorTraining(e.target.value));
            }
            const exportContractorExcelBtn = document.getElementById('export-contractor-training-excel-btn');
            if (exportContractorExcelBtn) {
                exportContractorExcelBtn.addEventListener('click', () => this.exportContractorTrainingExcel());
            }
            const exportContractorPdfBtn = document.getElementById('export-contractor-training-pdf-btn');
            if (exportContractorPdfBtn) {
                exportContractorPdfBtn.addEventListener('click', () => this.generateContractorTrainingReport());
            }
        }, 100);
    },

    /**
     * عرض مصوة التدريب لكل موظف بناءً على جدول قاعدة بيانات الموظفين
     */
    async showTrainingMatrix() {
        this.ensureData();
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 1400px; max-height: 90vh; overflow-y: auto;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-table ml-2"></i>
                        مصفوفة التدريب لكل موظف
                    </h2>
                    <div class="flex items-center gap-2 mr-auto">
                        <button class="btn-secondary btn-sm" id="manage-training-topics-btn">
                            <i class="fas fa-layer-group ml-2"></i>
                            موضوعات الوظائف
                        </button>
                        <button class="btn-secondary btn-sm" id="matrix-annual-plan-btn">
                            <i class="fas fa-calendar-check ml-2"></i>
                            الخطة السنوية
                        </button>
                    </div>
                    <button class="modal-close" id="training-matrix-close-btn">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="mb-4">
                        <div class="flex gap-2 items-center">
                            <input type="text" id="training-matrix-search" class="form-input" style="max-width: 400px;" 
                                placeholder="ابحث بالموظف (الكود أو الاسم أو الوظيفة)">
                        </div>
                    </div>
                    <div id="training-matrix-content">
                        ${await this.renderTrainingMatrix()}
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" id="training-matrix-close-footer-btn">إغلاق</button>
                    <button class="btn-primary" onclick="Training.exportTrainingMatrix()">
                        <i class="fas fa-file-excel ml-2"></i>تصدير Excel
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        // إغلاق سريع وموثوق
        const close = (e) => {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
            if (modal && modal.parentNode) {
                modal.remove();
            }
        };
        
        const closeBtn = modal.querySelector('#training-matrix-close-btn');
        if (closeBtn) {
            closeBtn.addEventListener('click', close, { once: true });
            closeBtn.addEventListener('click', close);
        }
        
        const closeFooterBtn = modal.querySelector('#training-matrix-close-footer-btn');
        if (closeFooterBtn) {
            closeFooterBtn.addEventListener('click', close, { once: true });
            closeFooterBtn.addEventListener('click', close);
        }

        // Setup search
        const searchInput = document.getElementById('training-matrix-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.filterTrainingMatrix(e.target.value.trim());
            });
        }
        modal.querySelector('#manage-training-topics-btn')?.addEventListener('click', () => this.openTrainingTopicsManager());
        modal.querySelector('#matrix-annual-plan-btn')?.addEventListener('click', () => this.showAnnualPlanModal());

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                close(e);
            }
        });
    },

    /**
     * عرض مصفوفة التدريب لكل موظف بناءً على جدول قاعدة بيانات الموظفين
     */
    async renderTrainingMatrix() {
        this.ensureData();
        const employees = AppState.appData.employees || [];
        const trainingMatrix = AppState.appData.employeeTrainingMatrix || {};

        if (employees.length === 0) {
            return `
                <div class="empty-state">
                    <i class="fas fa-table text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">لا توجد بيانات موظفين</p>
                </div>
            `;
        }

        return `
            <div class="table-wrapper" style="overflow-x: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>الكود الوظيفي</th>
                            <th>اسم الموظف</th>
                            <th>الوظيفة</th>
                            <th>القسم/الإدارة</th>
                            <th>عدد برامج التدريب</th>
                            <th>إجمالي ساعات التدريب</th>
                            <th>الموضوعات المطلوبة</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${employees.map(emp => {
            const code = emp.employeeNumber || emp.sapId || '';
            const trainings = trainingMatrix[code] || [];
            const totalHours = trainings.reduce((sum, t) => sum + (parseFloat(t.hours) || 0), 0);
            const internalTrainings = trainings.filter(t => t.trainingType === 'داخلي').length;
            const externalTrainings = trainings.filter(t => t.trainingType === 'خارجي').length;
            const requiredTopics = this.getRequiredTopicsForPosition(emp.position);
            const completedTopicsSet = this.getCompletedTopicsSet(trainings);
            const completedRequiredTopics = requiredTopics.filter(topicEntry => {
                const topicName = typeof topicEntry === 'string' ? topicEntry : topicEntry.topic;
                return topicName && completedTopicsSet.has(topicName.toLowerCase());
            }).length;

            return `
                                <tr data-code="${code}" data-name="${emp.name || ''}" data-position="${emp.position || ''}">
                                    <td><strong>${Utils.escapeHTML(code)}</strong></td>
                                    <td>${Utils.escapeHTML(emp.name || '')}</td>
                                    <td>${Utils.escapeHTML(emp.position || '-')}</td>
                                    <td>${Utils.escapeHTML(emp.department || '-')}</td>
                                    <td>
                                        <span class="badge badge-info">${trainings.length}</span>
                                        <span class="text-xs text-gray-500 mr-2">(داخلي: ${internalTrainings}, خارجي: ${externalTrainings})</span>
                                    </td>
                                    <td><strong>${totalHours.toFixed(2)}</strong> ساعة</td>
                                    <td>
                                        ${requiredTopics.length ? `
                                            <span class="badge ${completedRequiredTopics === requiredTopics.length ? 'badge-success' : 'badge-warning'}">
                                                ${completedRequiredTopics}/${requiredTopics.length}
                                            </span>
                                            <span class="text-xs text-gray-500 mr-2">موضوعات مطلوبة</span>
                                        ` : '<span class="text-xs text-gray-500">لا توجد موضوعات محددة</span>'}
                                    </td>
                                    <td>
                                        <div class="flex items-center gap-2">
                                            <button onclick="Training.viewEmployeeTrainingMatrix('${code}')" class="btn-icon btn-icon-info" title="عرض تفاصيل التدريب">
                                                <i class="fas fa-eye"></i>
                                            </button>
                                            <button onclick="Training.openQuickTrainingRegistration('${code}')" class="btn-icon btn-icon-primary" title="تسجيل تدريب جديد">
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
        `;
    },

    async refreshTrainingMatrix() {
        const container = document.getElementById('training-matrix-content');
        if (!container) return;
        container.innerHTML = await this.renderTrainingMatrix();
    },

    /**
     * تصفية مصفوفة التدريب
     */
    filterTrainingMatrix(searchTerm) {
        const tbody = document.querySelector('#training-matrix-content tbody');
        if (!tbody) return;

        const rows = tbody.querySelectorAll('tr[data-code]');
        rows.forEach(row => {
            const code = row.getAttribute('data-code') || '';
            const name = row.getAttribute('data-name') || '';
            const position = row.getAttribute('data-position') || '';
            const searchLower = searchTerm.toLowerCase();

            if (!searchTerm ||
                code.includes(searchTerm) ||
                name.toLowerCase().includes(searchLower) ||
                position.toLowerCase().includes(searchLower)) {
                row.style.display = '';
            } else {
                row.style.display = 'none';
            }
        });
    },

    /**
     * عرض تفاصيل التدريب لموظف محدد
     */
    async viewEmployeeTrainingMatrix(employeeCode) {
        const employees = AppState.appData.employees || [];
        const emp = employees.find(e => (e.employeeNumber || e.sapId) === employeeCode);

        if (!emp) {
            Notification.error('لم يتم العثور على الموظف');
            return;
        }

        const trainingMatrix = AppState.appData.employeeTrainingMatrix || {};
        const trainings = trainingMatrix[employeeCode] || [];
        const requiredTopics = this.getRequiredTopicsForPosition(emp.position);
        const completedTopicsSet = this.getCompletedTopicsSet(trainings);
        const currentYear = new Date().getFullYear();
        const annualPlan = this.getAnnualPlan(currentYear, { createIfMissing: false });
        const relevantPlanItems = (annualPlan?.items || []).filter(item => {
            if (item.targetType === 'contractors') return false;
            if (Array.isArray(item.targetRoles) && item.targetRoles.length) {
                return item.targetRoles.includes(emp.position);
            }
            return true;
        }) || [];

        const requiredTopicsRows = requiredTopics.map(topicEntry => {
            const topicName = typeof topicEntry === 'string' ? topicEntry : (topicEntry.topic || '');
            const isRequired = typeof topicEntry === 'object' ? topicEntry.required !== false : true;
            const recommendedHours = typeof topicEntry === 'object' ? (topicEntry.recommendedHours || '') : '';
            const freq = typeof topicEntry === 'object' ? (topicEntry.frequency || 'سنوي') : 'سنوي';
            const isCompleted = completedTopicsSet.has(topicName.toLowerCase());
            const planItem = relevantPlanItems.find(item =>
                item.topic === topicName || (Array.isArray(item.requiredTopics) && item.requiredTopics.includes(topicName))
            );
            const statusText = planItem?.status || (isCompleted ? 'مكتمل' : 'مخطط');
            const statusClass = statusText === 'مكتمل' ? 'badge-success'
                : statusText === 'قيد التنفيذ' ? 'badge-info'
                    : statusText === 'مؤجل' ? 'badge-warning'
                        : isCompleted ? 'badge-success' : 'badge-secondary';

            return `
                <tr>
                    <td>${Utils.escapeHTML(topicName)}</td>
                    <td>${freq}</td>
                    <td>${recommendedHours ? `${recommendedHours} ساعة` : '—'}</td>
                    <td>
                        <span class="badge ${statusClass}">${Utils.escapeHTML(statusText)}</span>
                        ${planItem?.plannedDate ? `<div class="text-xs text-gray-500 mt-1">موعد مخطط: ${Utils.formatDate(planItem.plannedDate)}</div>` : ''}
                    </td>
                    <td>${isRequired ? 'إلزامي' : 'اختياري'}</td>
                </tr>
            `;
        }).join('');

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 1000px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-graduation-cap ml-2"></i>
                        مصفوفة التدريب للموظف: ${Utils.escapeHTML(emp.name || '')}
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="mb-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الكود الوظيفي:</label>
                                <p class="text-gray-800 font-mono">${Utils.escapeHTML(employeeCode)}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الوظيفة:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(emp.position || '-')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">القسم/الإدارة:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(emp.department || '-')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">إجمالي برامج التدريب:</label>
                                <p class="text-gray-800 font-bold">${trainings.length}</p>
                            </div>
                        </div>
                    </div>
                    ${requiredTopics.length ? `
                        <div class="mt-6">
                            <h3 class="text-lg font-semibold text-gray-800 mb-3">
                                <i class="fas fa-list-check ml-2 text-blue-600"></i>
                                الموضوعات المطلوبة حسب وظيفة الموظف (${requiredTopics.length})
                            </h3>
                            <div class="table-wrapper">
                                <table class="data-table">
                                    <thead>
                                        <tr>
                                            <th>الموضوع</th>
                                            <th>التكرار الموصى به</th>
                                            <th>الساعات الموصى بها</th>
                                            <th>حالة التنفيذ</th>
                                            <th>الإلزام</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${requiredTopicsRows}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ` : ''}
                    ${trainings.length > 0 ? `
                        <div class="table-wrapper" style="overflow-x: auto;">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>اسم البرنامج</th>
                                        <th>نوع التدريب</th>
                                        <th>التاريخ</th>
                                        <th>المكان</th>
                                        <th>المدرب</th>
                                        <th>الساعات</th>
                                        <th>الحالة</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${trainings.sort((a, b) => {
            const dateA = new Date(a.trainingDate || a.trainingDate || 0);
            const dateB = new Date(b.trainingDate || b.trainingDate || 0);
            return dateB - dateA;
        }).map(t => `
                                        <tr>
                                            <td>${Utils.escapeHTML(t.trainingName || '')}</td>
                                            <td>
                                                <span class="badge badge-${t.trainingType === 'داخلي' ? 'info' : 'warning'}">
                                                    ${Utils.escapeHTML(t.trainingType || 'داخلي')}
                                                </span>
                                            </td>
                                            <td>${t.trainingDate ? Utils.formatDate(t.trainingDate) : '-'}</td>
                                            <td>${Utils.escapeHTML(t.location || '-')}</td>
                                            <td>${Utils.escapeHTML(t.trainer || '-')}</td>
                                            <td>${(parseFloat(t.hours) || 0).toFixed(2)} ساعة</td>
                                            <td>
                                                <span class="badge badge-${t.completed ? 'success' : /تنفي/.test(t.status || '') ? 'info' : 'warning'}">
                                                    ${Utils.escapeHTML(t.status === 'قيد التنيذ' ? 'قيد التنفيذ' : (t.status || 'مخطط'))}
                                                </span>
                                            </td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    ` : `
                        <div class="empty-state">
                            <i class="fas fa-graduation-cap text-4xl text-gray-300 mb-4"></i>
                            <p class="text-gray-500">لا توجد برامج تدريب مسجلة لهذا الموظ</p>
                        </div>
                    `}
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

    getRequiredTopicsForPosition(position) {
        if (!position) return [];
        this.ensureData();
        const topicsByRole = AppState.appData.trainingTopicsByRole || {};
        return Array.isArray(topicsByRole[position]) ? topicsByRole[position] : [];
    },

    getCompletedTopicsSet(trainings = []) {
        const completed = new Set();
        trainings.forEach(entry => {
            if (!entry) return;
            if (Array.isArray(entry.topics)) {
                entry.topics.forEach(topic => {
                    if (topic) completed.add(String(topic).toLowerCase());
                });
            }
            if (entry.trainingName) {
                completed.add(String(entry.trainingName).toLowerCase());
            }
        });
        return completed;
    },

    getSelectedOptionsFromElement(selectElement) {
        if (!selectElement) return [];
        return Array.from(selectElement.selectedOptions || []).map(option => option.value).filter(Boolean);
    },

    getUniquePositions() {
        this.ensureData();
        const employees = AppState.appData.employees || [];
        const positions = new Set();
        employees.forEach(emp => {
            if (emp.position) positions.add(emp.position);
        });
        return Array.from(positions).sort((a, b) => a.localeCompare(b));
    },

    openTrainingTopicsManager() {
        this.ensureData();
        const positions = this.getUniquePositions();
        if (!positions.length) {
            Notification.info('لا توجد وظائف مسجلة لربط الموضوعات التدريبية');
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px; max-height: 90vh; overflow-y: auto;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-layer-group ml-2"></i>
                        إدارة الموضوعات التدريبية حسب الوظيفة
                    </h2>
                    <button class="modal-close" title="إغلاق">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body space-y-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">اختر الوظيفة</label>
                            <select id="topics-position-select" class="form-input">
                                ${positions.map(position => `<option value="${Utils.escapeHTML(position)}">${Utils.escapeHTML(position)}</option>`).join('')}
                            </select>
                        </div>
                        <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-800">
                            <i class="fas fa-info-circle ml-2"></i>
                            يمكن ربط كل وظيفة بقائمة من الموضوعات التدريبية المطلوبة لتسهيل متابعة التنفيذ.
                        </div>
                    </div>
                    
                    <div id="topics-manager-content"></div>
                    
                    <div class="border-t pt-4">
                        <h3 class="text-lg font-semibold text-gray-800 mb-3">إضافة موضوع تدريبي جديد</h3>
                        <form id="topics-add-form" class="space-y-4">
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">اسم الموضوع *</label>
                                    <input type="text" id="topics-new-name" class="form-input" required placeholder="مثال: سلامة الغذاء">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">التكرار الموصى به</label>
                                    <select id="topics-new-frequency" class="form-input">
                                        <option value="سنوي">سنوي</option>
                                        <option value="نصف سنوي">نصف سنوي</option>
                                        <option value="ربع سنوي">ربع سنوي</option>
                                        <option value="عند الحاجة">عند الحاجة</option>
                                    </select>
                                </div>
                            </div>
                            
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">الساعات المطلوبة</label>
                                    <input type="number" id="topics-new-hours" class="form-input" min="0" step="0.5" placeholder="عدد الساعات">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">إلزامي؟</label>
                                    <select id="topics-new-required" class="form-input">
                                        <option value="yes" selected>نعم</option>
                                        <option value="no">لا</option>
                                    </select>
                                </div>
                            </div>
                            
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">ملاحظات</label>
                                <textarea id="topics-new-notes" class="form-input" rows="3" placeholder="تفاصيل إضافية حول الموضوع أو أهدافه"></textarea>
                            </div>
                            
                            <div class="flex justify-end">
                                <button type="submit" class="btn-primary">
                                    <i class="fas fa-plus ml-2"></i>
                                    إضافة الموضوع
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" data-action="close">إغلاق</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        const close = () => modal.remove();
        modal.querySelector('.modal-close')?.addEventListener('click', close);
        modal.querySelector('[data-action="close"]')?.addEventListener('click', close);
        modal.addEventListener('click', (event) => {
            if (event.target === modal) close();
        });

        const positionSelect = modal.querySelector('#topics-position-select');
        const contentContainer = modal.querySelector('#topics-manager-content');
        const render = () => {
            const position = positionSelect?.value;
            contentContainer.innerHTML = this.renderTrainingTopicsManagerContent(position);
            contentContainer.querySelectorAll('[data-action="delete-topic"]').forEach(button => {
                button.addEventListener('click', () => {
                    const topic = button.getAttribute('data-topic');
                    this.removeTrainingTopic(position, topic);
                    render();
                    this.refreshTrainingMatrix();
                });
            });
        };

        positionSelect?.addEventListener('change', render);
        render();

        modal.querySelector('#topics-add-form')?.addEventListener('submit', (event) => {
            event.preventDefault();
            const position = positionSelect?.value;
            if (!position) {
                Notification.warning('يرجى اختيار الوظيفة أولاً');
                return;
            }
            const name = modal.querySelector('#topics-new-name')?.value.trim();
            const frequency = modal.querySelector('#topics-new-frequency')?.value || 'سنوي';
            const hours = parseFloat(modal.querySelector('#topics-new-hours')?.value || '0');
            const required = modal.querySelector('#topics-new-required')?.value === 'yes';
            const notes = modal.querySelector('#topics-new-notes')?.value.trim();

            if (!name) {
                Notification.warning('يرجى إدخال اسم الموضوع التدريبي');
                return;
            }

            this.saveTrainingTopic(position, {
                topic: name,
                frequency,
                required,
                recommendedHours: hours > 0 ? hours : '',
                notes,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            });

            modal.querySelector('#topics-new-name').value = '';
            modal.querySelector('#topics-new-hours').value = '';
            modal.querySelector('#topics-new-notes').value = '';

            render();
            this.refreshTrainingMatrix();
        });
    },

    renderTrainingTopicsManagerContent(position) {
        if (!position) {
            return `<div class="text-center text-gray-500 py-6">يرجى اختيار وظيفة لاستعراض الموضوعات التدريبية المرتبطة بها.</div>`;
        }

        const topics = this.getRequiredTopicsForPosition(position);
        if (!topics.length) {
            return `
                <div class="rounded-lg border border-dashed border-gray-300 p-6 text-center text-gray-500">
                    لا توجد موضوعات محددة مسبقاً لهذه الوظيفة. يمكنك إضافة موضوع جديد من النموذج أدناه.
                </div>
            `;
        }

        return `
            <div class="overflow-x-auto">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>الموضوع</th>
                            <th>التكرار</th>
                            <th>الساعات الموصى بها</th>
                            <th>إلزامي</th>
                            <th>ملاحظات</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${topics.map(item => `
                            <tr>
                                <td>${Utils.escapeHTML(item.topic || '')}</td>
                                <td>${Utils.escapeHTML(item.frequency || 'سنوي')}</td>
                                <td>${item.recommendedHours ? `${item.recommendedHours} ساعة` : '—'}</td>
                                <td>
                                    <span class="badge ${item.required ? 'badge-success' : 'badge-secondary'}">
                                        ${item.required ? 'إلزامي' : 'اختياري'}
                                    </span>
                                </td>
                                <td>${Utils.escapeHTML(item.notes || '')}</td>
                                <td>
                                    <button class="btn-icon btn-icon-danger" data-action="delete-topic" data-topic="${Utils.escapeHTML(item.topic || '')}" title="حذف الموضوع">
                                        <i class="fas fa-trash"></i>
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    },

    saveTrainingTopic(position, topicEntry) {
        this.ensureData();
        if (!position || !topicEntry?.topic) return;

        if (!AppState.appData.trainingTopicsByRole[position]) {
            AppState.appData.trainingTopicsByRole[position] = [];
        }

        const topics = AppState.appData.trainingTopicsByRole[position];
        const exists = topics.some(item => (item.topic || '').toLowerCase() === topicEntry.topic.toLowerCase());
        if (exists) {
            Notification.warning('الموضوع مسجل بالفعل لهذه الوظيفة');
            return;
        }

        topics.push(topicEntry);
        AppState.appData.trainingTopicsByRole[position] = topics;
        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        Notification.success('تم إضافة الموضوع التدريبي للوظيفة');
    },

    removeTrainingTopic(position, topicName) {
        this.ensureData();
        if (!position || !topicName) return;
        const topics = AppState.appData.trainingTopicsByRole[position] || [];
        AppState.appData.trainingTopicsByRole[position] = topics.filter(item => (item.topic || '').toLowerCase() !== topicName.toLowerCase());
        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        Notification.success('تم حذف الموضوع التدريبي');
    },

    async renderContractorTrainingSection() {
        this.ensureData();
        const records = AppState.appData.contractorTrainings || [];
        const contractorOptions = this.getContractorOptions();
        const contractorMap = new Map(contractorOptions.map(contractor => [contractor.id, contractor.name || '']));
        if (contractorMap.size === 0) {
            const legacyContractors = AppState.appData.contractors || [];
            legacyContractors.forEach(contractor => {
                if (contractor?.id) {
                    contractorMap.set(contractor.id, contractor.name || contractor.company || contractor.contractorName || '');
                }
            });
        }

        const rowsHtml = records.length
            ? records
                .slice()
                .sort((a, b) => new Date(b.date || b.createdAt || 0) - new Date(a.date || a.createdAt || 0))
                .map(entry => {
                    const contractorName = contractorMap.get(entry.contractorId) || entry.contractorName || '—';
                    const sessionDate = entry.date ? Utils.formatDate(entry.date) : '—';
                    const trainer = Utils.escapeHTML(entry.trainer || entry.conductedBy || '—');
                    const topic = Utils.escapeHTML(entry.topic || entry.subject || '—');
                    const location = Utils.escapeHTML(entry.location || '—');
                    const subLocation = Utils.escapeHTML(entry.subLocation || entry.subSite || '—');
                    const traineesCount = Number(entry.traineesCount || entry.attendees || 0);
                    const durationMinutes = Number(entry.durationMinutes || entry.trainingMinutes || 0);
                    const totalHours = parseFloat(entry.totalHours || entry.trainingHours || 0);
                    const fromTime = entry.fromTime || '—';
                    const toTime = entry.toTime || '—';
                    const notes = Utils.escapeHTML(entry.notes || '');
                    const searchTokens = [
                        contractorName,
                        entry.contractorId || '',
                        topic,
                        trainer,
                        location,
                        subLocation,
                        sessionDate,
                        fromTime,
                        toTime,
                        notes
                    ].join(' ').toLowerCase();

                    return `
                        <tr data-training-id="${Utils.escapeHTML(entry.id || '')}" data-search="${Utils.escapeHTML(searchTokens)}">
                            <td>${sessionDate}</td>
                            <td>${topic}</td>
                            <td>${trainer}</td>
                            <td>${Utils.escapeHTML(contractorName)}</td>
                            <td class="text-center">
                                <span class="badge badge-info">${traineesCount}</span>
                            </td>
                            <td class="text-center">${fromTime}</td>
                            <td class="text-center">${toTime}</td>
                            <td class="text-center">${durationMinutes > 0 ? durationMinutes : '—'}</td>
                            <td class="text-center">${totalHours > 0 ? totalHours.toFixed(2) : '—'}</td>
                            <td>${location}</td>
                            <td>${subLocation}</td>
                            <td>${notes || '<span class="text-gray-400 text-xs">—</span>'}</td>
                            <td>
                                <div class="flex items-center gap-2">
                                    <button onclick="Training.viewContractorTraining('${entry.id}')" class="btn-icon btn-icon-info" title="عرض التفاصيل">
                                        <i class="fas fa-eye"></i>
                                    </button>
                                    <button onclick="Training.editContractorTraining('${entry.id}')" class="btn-icon btn-icon-primary" title="تعديل">
                                        <i class="fas fa-edit"></i>
                                    </button>
                                    <button onclick="Training.deleteContractorTraining('${entry.id}')" class="btn-icon btn-icon-danger" title="حذف">
                                        <i class="fas fa-trash"></i>
                                    </button>
                                </div>
                            </td>
                        </tr>
                    `;
                }).join('')
            : `<tr><td colspan="13" class="text-center text-gray-500 py-6">لا توجد سجلات تدريب للمقاولين حتى الآن.</td></tr>`;

        return `
            <div id="contractor-training-list" class="table-wrapper">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>التاريخ</th>
                            <th>الموضوع التدريبي</th>
                            <th>القائم بالتدريب</th>
                            <th>المقاول / الشركة</th>
                            <th>عدد المتدربين</th>
                            <th>من الساعة</th>
                            <th>إلى الساعة</th>
                            <th>المدة (دقائق)</th>
                            <th>ساعات التدريب الإجمالي</th>
                            <th>مكان التدريب</th>
                            <th>المكان الفرعي</th>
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

    async refreshContractorTrainingList() {
        const container = document.getElementById('contractor-training-container');
        if (!container) return;
        container.innerHTML = await this.renderContractorTrainingSection();
        this.filterContractorTraining(document.getElementById('contractor-training-search')?.value || '');
    },

    filterContractorTraining(searchTerm = '') {
        const normalized = searchTerm.trim().toLowerCase();
        const rows = document.querySelectorAll('#contractor-training-container tbody tr[data-training-id]');
        rows.forEach(row => {
            if (!normalized) {
                row.style.display = '';
                return;
            }
            const haystack = row.getAttribute('data-search') || '';
            row.style.display = haystack.includes(normalized) ? '' : 'none';
        });
    },

    getContractorOptions() {
        this.ensureData();
        if (typeof Contractors !== 'undefined' && typeof Contractors.getApprovedOptions === 'function') {
            const approved = Contractors.getApprovedOptions(false);
            if (approved.length > 0) {
                return approved.map(item => ({
                    id: item.id,
                    name: item.name,
                    serviceType: item.serviceType || '',
                    licenseNumber: item.licenseNumber || ''
                }));
            }
        }
        return (AppState.appData.contractors || []).slice().sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar', { sensitivity: 'base' })).map(contractor => ({
            id: contractor.id,
            name: contractor.name || contractor.company || contractor.contractorName || 'غير معروف',
            serviceType: contractor.serviceType || '',
            licenseNumber: contractor.licenseNumber || contractor.contractNumber || ''
        }));
    },

    // الحصول على قائمة المواقع من الإعدادات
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

    // الحصول على قائمة الأماكن الفرعية لموقع محدد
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
                        id: place.id,
                        name: place.name
                    }));
                }
            }

            // محاولة الحصول من AppState.appData.observationSites
            if (Array.isArray(AppState.appData?.observationSites)) {
                const site = AppState.appData.observationSites.find(s => (s.id || s.siteId) === siteId);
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

            // محاولة الحصول من DailyObservations
            if (typeof DailyObservations !== 'undefined' && Array.isArray(DailyObservations.DEFAULT_SITES)) {
                const site = DailyObservations.DEFAULT_SITES.find(s => (s.id || s.siteId) === siteId);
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

    // الحصول على قائمة فريق السلامة من الإعدادات
    getSafetyTeamOptions() {
        try {
            // محاولة الحصول من Permissions.formSettingsState
            if (typeof Permissions !== 'undefined' && Permissions.formSettingsState && Permissions.formSettingsState.safetyTeam) {
                return Array.isArray(Permissions.formSettingsState.safetyTeam)
                    ? Permissions.formSettingsState.safetyTeam.filter(Boolean)
                    : [];
            }

            // محاولة الحصول من AppState.companySettings
            const settings = AppState.companySettings || {};
            if (Array.isArray(settings.safetyTeam)) {
                return settings.safetyTeam.filter(Boolean);
            }
            if (Array.isArray(settings.safetyTeamMembers)) {
                return settings.safetyTeamMembers.filter(Boolean);
            }
            if (typeof settings.safetyTeam === 'string') {
                return settings.safetyTeam.split(/\n|,/).map(item => item.trim()).filter(Boolean);
            }

            // محاولة الحصول من AppState.appData.safetyTeam
            if (Array.isArray(AppState.appData?.safetyTeam)) {
                return AppState.appData.safetyTeam.map(member =>
                    typeof member === 'string' ? member : (member.name || member.fullName || '')
                ).filter(Boolean);
            }

            return [];
        } catch (error) {
            Utils.safeWarn('⚠️ خطأ في الحصول على قائمة فريق السلامة:', error);
            return [];
        }
    },

    openContractorTrainingForm(trainingId = null) {
        this.ensureData();
        const contractors = this.getContractorOptions();
        const contractorMap = new Map(contractors.map(contractor => [contractor.id, contractor.name || '']));
        const records = AppState.appData.contractorTrainings || [];
        const existing = trainingId ? records.find(record => record.id === trainingId) : null;
        const hasContractors = contractors.length > 0;
        const defaultDate = existing?.date ? new Date(existing.date).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-briefcase ml-2"></i>
                        ${existing ? 'تعديل تدريب مقاول' : 'تسجيل تدريب للمقاولين'}
                    </h2>
                    <button class="modal-close" title="إغلاق">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <form id="contractor-training-form">
                    <div class="modal-body space-y-5">
                        ${!hasContractors ? `
                            <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-sm text-yellow-800">
                                لا توجد جهات معتمدة حالياً. يرجى إضافة أو اعتماد المقاولين من خلال موديول المقاولين ليظهروا في هذه القائمة.
                            </div>
                        ` : ''}
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">التاريخ *</label>
                                <input type="date" id="contractor-training-date" class="form-input" required value="${defaultDate}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الموضوع التدريبي *</label>
                                <input type="text" id="contractor-training-topic" class="form-input" required placeholder="مثال: تدريب السلامة" value="${Utils.escapeHTML(existing?.topic || existing?.subject || '')}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">القائم بالتدريب *</label>
                                <select id="contractor-training-trainer" class="form-input" required>
                                    <option value="">اختر القائم بالتدريب</option>
                                    ${this.getSafetyTeamOptions().map(member => `
                                        <option value="${Utils.escapeHTML(member)}" ${existing && (existing.trainer === member || existing.conductedBy === member) ? 'selected' : ''}>
                                            ${Utils.escapeHTML(member)}
                                        </option>
                                    `).join('')}
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">المقاول / الشركة *</label>
                                <select id="contractor-training-contractor" class="form-input" required ${hasContractors ? '' : 'disabled'}>
                                    <option value="">اختر المقاول</option>
                                    ${contractors.map(contractor => `
                                        <option value="${Utils.escapeHTML(contractor.id || '')}" ${existing && existing.contractorId === contractor.id ? 'selected' : ''}>
                                            ${Utils.escapeHTML(contractor.name || 'بدون اسم')}
                                        </option>
                                    `).join('')}
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">عدد المتدربين *</label>
                                <input type="number" id="contractor-training-trainees" class="form-input" required min="1" value="${existing?.traineesCount || existing?.attendees || 10}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">من الساعة *</label>
                                <input type="time" id="contractor-training-from-time" class="form-input" required value="${existing?.fromTime || '09:00'}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">إلى الساعة *</label>
                                <input type="time" id="contractor-training-to-time" class="form-input" required value="${existing?.toTime || '10:00'}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">وقت التدريب (دقائق)</label>
                                <input type="number" id="contractor-training-duration" class="form-input" min="0" step="5" value="${existing?.durationMinutes || existing?.trainingMinutes || 60}" readonly>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">ساعات التدريب الإجمالي</label>
                                <input type="number" id="contractor-training-hours" class="form-input" min="0" step="0.25" value="${existing?.totalHours || existing?.trainingHours || ''}" readonly>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">مكان التدريب (الموقع) *</label>
                                <select id="contractor-training-location" class="form-input" required>
                                    <option value="">اختر الموقع</option>
                                    ${this.getSiteOptions().map(site => `
                                        <option value="${Utils.escapeHTML(site.id)}" ${existing && existing.location === site.id ? 'selected' : ''}>
                                            ${Utils.escapeHTML(site.name)}
                                        </option>
                                    `).join('')}
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">المكان الفرعي *</label>
                                <select id="contractor-training-sub-location" class="form-input" required>
                                    <option value="">اختر المكان الفرعي</option>
                                    ${this.getPlaceOptions(existing?.location || '').map(place => `
                                        <option value="${Utils.escapeHTML(place.id)}" ${existing && existing.subLocation === place.id ? 'selected' : ''}>
                                            ${Utils.escapeHTML(place.name)}
                                        </option>
                                    `).join('')}
                                </select>
                            </div>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">ملاحظات</label>
                            <textarea id="contractor-training-notes" class="form-input" rows="3" placeholder="ملاحظات إضافية">${Utils.escapeHTML(existing?.notes || '')}</textarea>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn-secondary" data-action="close">إلغاء</button>
                        <button type="submit" class="btn-primary" ${hasContractors ? '' : 'disabled'}>
                            <i class="fas fa-save ml-2"></i>
                            ${existing ? 'تحديث السجل' : 'حفظ التدريب'}
                        </button>
                    </div>
                </form>
            </div>
        `;

        document.body.appendChild(modal);
        const close = () => modal.remove();
        modal.querySelector('.modal-close')?.addEventListener('click', close);
        modal.querySelector('[data-action="close"]')?.addEventListener('click', close);
        modal.addEventListener('click', (event) => {
            if (event.target === modal) close();
        });

        // دالة لحساب مدة التدريب من الوقتين
        const calculateDuration = () => {
            const fromTimeInput = modal.querySelector('#contractor-training-from-time');
            const toTimeInput = modal.querySelector('#contractor-training-to-time');
            const durationInput = modal.querySelector('#contractor-training-duration');
            const traineesInput = modal.querySelector('#contractor-training-trainees');
            const totalHoursInput = modal.querySelector('#contractor-training-hours');

            if (!fromTimeInput || !toTimeInput || !durationInput || !traineesInput || !totalHoursInput) return;

            const fromTime = fromTimeInput.value;
            const toTime = toTimeInput.value;

            if (!fromTime || !toTime) {
                durationInput.value = '';
                totalHoursInput.value = '';
                return;
            }

            // حساب الفرق بالدقائق
            const fromParts = fromTime.split(':');
            const toParts = toTime.split(':');
            const fromMinutes = parseInt(fromParts[0], 10) * 60 + parseInt(fromParts[1], 10);
            const toMinutes = parseInt(toParts[0], 10) * 60 + parseInt(toParts[1], 10);

            let durationMinutes = toMinutes - fromMinutes;

            // التعامل مع الحالة التي يكون فيها الوقت عبر منتصف الليل
            if (durationMinutes < 0) {
                durationMinutes = (24 * 60) + durationMinutes; // إضافة 24 ساعة
            }

            // تحديث حقل المدة بالدقائق
            durationInput.value = durationMinutes > 0 ? durationMinutes : '';

            // حساب ساعات التدريب الإجمالي = عدد المتدربين × المدة بالدقائق / 60
            const traineesCount = parseInt(traineesInput.value || '0', 10);
            if (Number.isFinite(traineesCount) && traineesCount > 0 && durationMinutes > 0) {
                const totalHours = Number(((traineesCount * durationMinutes) / 60).toFixed(2));
                totalHoursInput.value = totalHours > 0 ? totalHours.toFixed(2) : '';
            } else {
                totalHoursInput.value = '';
            }
        };

        // إضافة event listeners لحساب المدة تلقائياً
        const fromTimeInput = modal.querySelector('#contractor-training-from-time');
        const toTimeInput = modal.querySelector('#contractor-training-to-time');
        const traineesInput = modal.querySelector('#contractor-training-trainees');

        if (fromTimeInput) {
            fromTimeInput.addEventListener('change', calculateDuration);
            fromTimeInput.addEventListener('input', calculateDuration);
        }
        if (toTimeInput) {
            toTimeInput.addEventListener('change', calculateDuration);
            toTimeInput.addEventListener('input', calculateDuration);
        }
        if (traineesInput) {
            traineesInput.addEventListener('change', calculateDuration);
            traineesInput.addEventListener('input', calculateDuration);
        }

        // حساب المدة عند فتح النموذج
        setTimeout(calculateDuration, 100);

        // معالج تحديث الأماكن الفرعية عند تغيير الموقع
        const locationSelect = modal.querySelector('#contractor-training-location');
        const placeSelect = modal.querySelector('#contractor-training-sub-location');

        if (locationSelect && placeSelect) {
            const updatePlaces = () => {
                const selectedSiteId = locationSelect.value;
                const places = this.getPlaceOptions(selectedSiteId);

                // حفظ القيمة الحالية
                const currentValue = placeSelect.value;

                // تحديث القائمة
                placeSelect.innerHTML = '<option value="">اختر المكان الفرعي</option>';
                places.forEach(place => {
                    const option = document.createElement('option');
                    option.value = place.id;
                    option.textContent = place.name;
                    if (place.id === currentValue) {
                        option.selected = true;
                    }
                    placeSelect.appendChild(option);
                });
            };

            locationSelect.addEventListener('change', updatePlaces);
        }

        modal.querySelector('#contractor-training-form')?.addEventListener('submit', async (event) => {
            event.preventDefault();
            try {
                const dateValue = modal.querySelector('#contractor-training-date')?.value;
                const topicValue = modal.querySelector('#contractor-training-topic')?.value.trim();
                const trainerValue = modal.querySelector('#contractor-training-trainer')?.value.trim();
                const contractorId = modal.querySelector('#contractor-training-contractor')?.value || '';
                const traineesCount = parseInt(modal.querySelector('#contractor-training-trainees')?.value || '0', 10);
                const fromTime = modal.querySelector('#contractor-training-from-time')?.value || '';
                const toTime = modal.querySelector('#contractor-training-to-time')?.value || '';
                const durationMinutes = parseInt(modal.querySelector('#contractor-training-duration')?.value || '0', 10);
                const totalHoursInput = modal.querySelector('#contractor-training-hours');
                const computedHours = totalHoursInput ? parseFloat(totalHoursInput.value || '0') : 0;
                const locationId = modal.querySelector('#contractor-training-location')?.value.trim();
                const placeId = modal.querySelector('#contractor-training-sub-location')?.value.trim();

                // الحصول على أسماء المواقع والأماكن
                const sites = this.getSiteOptions();
                const selectedSite = sites.find(s => s.id === locationId);
                const places = this.getPlaceOptions(locationId);
                const selectedPlace = places.find(p => p.id === placeId);

                const location = selectedSite ? selectedSite.name : '';
                const subLocation = selectedPlace ? selectedPlace.name : '';
                const notes = modal.querySelector('#contractor-training-notes')?.value.trim();

                if (!dateValue || !topicValue || !trainerValue || !contractorId || !Number.isFinite(traineesCount) || traineesCount <= 0 || !fromTime || !toTime) {
                    Notification.warning('يرجى استكمال الحقول الإلزامية للتدريب');
                    return;
                }

                const contractorName = contractorMap.get(contractorId) || 'غير محدد';
                const recordId = existing?.id || Utils.generateId('CTRTRAIN');
                const entry = {
                    id: recordId,
                    date: new Date(dateValue).toISOString(),
                    topic: topicValue,
                    trainer: trainerValue,
                    contractorId,
                    contractorName,
                    traineesCount,
                    fromTime,
                    toTime,
                    durationMinutes: Number.isFinite(durationMinutes) && durationMinutes > 0 ? durationMinutes : '',
                    totalHours: computedHours > 0 ? computedHours : '',
                    location,
                    subLocation,
                    notes,
                    createdAt: existing?.createdAt || new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                };

                const collection = AppState.appData.contractorTrainings;
                if (existing) {
                    const index = collection.findIndex(item => item.id === existing.id);
                    if (index !== -1) {
                        collection[index] = entry;
                    }
                } else {
                    collection.push(entry);
                }

                // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
                await Promise.allSettled([
                    GoogleIntegration.autoSave?.('ContractorTrainings', AppState.appData.contractorTrainings)
                ]);

                await this.refreshContractorTrainingList();
                Notification.success(existing ? 'تم تحديث سجل تدريب المقاول' : 'تم تسجيل تدريب المقاول بنجاح');
                close();
            } catch (error) {
                Utils.safeError('خطأ في حفظ تدريب المقاولين:', error);
                Notification.error('تعذر حفظ تدريب المقاول: ' + error.message);
            }
        });
    },

    // دوال CRUD لتدريبات المقاولين
    viewContractorTraining(trainingId) {
        this.ensureData();
        const records = AppState.appData.contractorTrainings || [];
        const training = records.find(r => r.id === trainingId);
        if (!training) {
            Notification.error('السجل غير موجود');
            return;
        }

        const contractorMap = new Map((this.getContractorOptions() || []).map(c => [c.id, c.name || '']));
        const contractorName = contractorMap.get(training.contractorId) || training.contractorName || 'غير محدد';

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-eye ml-2"></i>
                        عرض تفاصيل تدريب المقاول
                    </h2>
                    <button class="modal-close" title="إغلاق">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-1">التاريخ</label>
                                <p class="text-gray-900">${training.date ? Utils.formatDate(training.date) : '—'}</p>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-1">الموضوع التدريبي</label>
                                <p class="text-gray-900">${Utils.escapeHTML(training.topic || '—')}</p>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-1">القائم بالتدريب</label>
                                <p class="text-gray-900">${Utils.escapeHTML(training.trainer || '—')}</p>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-1">المقاول / الشركة</label>
                                <p class="text-gray-900">${Utils.escapeHTML(contractorName)}</p>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-1">عدد المتدربين</label>
                                <p class="text-gray-900">${training.traineesCount || '—'}</p>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-1">من الساعة</label>
                                <p class="text-gray-900">${training.fromTime || '—'}</p>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-1">إلى الساعة</label>
                                <p class="text-gray-900">${training.toTime || '—'}</p>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-1">المدة (دقائق)</label>
                                <p class="text-gray-900">${training.durationMinutes || '—'}</p>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-1">ساعات التدريب الإجمالي</label>
                                <p class="text-gray-900">${training.totalHours ? parseFloat(training.totalHours).toFixed(2) : '—'}</p>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-1">مكان التدريب</label>
                                <p class="text-gray-900">${Utils.escapeHTML(training.location || '—')}</p>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-1">المكان الفرعي</label>
                                <p class="text-gray-900">${Utils.escapeHTML(training.subLocation || '—')}</p>
                            </div>
                        </div>
                        ${training.notes ? `
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-1">ملاحظات</label>
                                <p class="text-gray-900 whitespace-pre-wrap">${Utils.escapeHTML(training.notes)}</p>
                            </div>
                        ` : ''}
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" data-action="close">إغلاق</button>
                    <button type="button" class="btn-primary" onclick="Training.editContractorTraining('${trainingId}'); this.closest('.modal-overlay').remove();">
                        <i class="fas fa-edit ml-2"></i>
                        تعديل
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        const close = () => modal.remove();
        modal.querySelector('.modal-close')?.addEventListener('click', close);
        modal.querySelector('[data-action="close"]')?.addEventListener('click', close);
        modal.addEventListener('click', (event) => {
            if (event.target === modal) close();
        });
    },

    editContractorTraining(trainingId) {
        this.openContractorTrainingForm(trainingId);
    },

    async deleteContractorTraining(trainingId) {
        this.ensureData();
        const records = AppState.appData.contractorTrainings || [];
        const training = records.find(r => r.id === trainingId);
        if (!training) {
            Notification.error('السجل غير موجود');
            return;
        }

        const contractorMap = new Map((this.getContractorOptions() || []).map(c => [c.id, c.name || '']));
        const contractorName = contractorMap.get(training.contractorId) || training.contractorName || 'غير محدد';

        if (!confirm(`هل أنت متأكد من حذف تدريب "${training.topic || ''}" للمقاول "${contractorName}"؟\n\nهذه العملية لا يمكن التراجع عنها.`)) {
            return;
        }

        try {
            const index = records.findIndex(r => r.id === trainingId);
            if (index !== -1) {
                records.splice(index, 1);
                // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
                await Promise.allSettled([
                    GoogleIntegration.autoSave?.('ContractorTrainings', AppState.appData.contractorTrainings)
                ]);
                await this.refreshContractorTrainingList();
                Notification.success('تم حذف سجل التدريب بنجاح');
            }
        } catch (error) {
            Utils.safeError('خطأ في حذف تدريب المقاول:', error);
            Notification.error('فشل حذف السجل: ' + error.message);
        }
    },

    exportContractorTrainingExcel() {
        this.ensureData();
        try {
            Loading.show();
            if (typeof XLSX === 'undefined') {
                Loading.hide();
                Notification.error('مكتبة SheetJS غير محمّلة. يرجى تحديث الصفحة أو تحميل المكتبة.');
                return;
            }
            const contractorMap = (typeof Contractors !== 'undefined' && typeof Contractors.getApprovedEntityMap === 'function')
                ? Contractors.getApprovedEntityMap(true)
                : new Map();
            if (contractorMap.size === 0) {
                const legacyContractors = AppState.appData.contractors || [];
                legacyContractors.forEach(contractor => {
                    contractorMap.set(contractor.id, { name: contractor.name || contractor.company || contractor.contractorName || '' });
                });
            }
            const records = AppState.appData.contractorTrainings || [];

            const data = records.map(entry => ({
                'التاريخ': entry.date ? Utils.formatDate(entry.date) : '',
                'الموضوع التدريبي': entry.topic || '',
                'القائم بالتدريب': entry.trainer || '',
                'المقاول / الشركة': (contractorMap.get(entry.contractorId)?.name) || contractorMap.get(entry.contractorId) || entry.contractorName || '',
                'عدد المتدربين': entry.traineesCount || '',
                'وقت التدريب (دقائق)': entry.durationMinutes || '',
                'ساعات التدريب الإجمالية': entry.totalHours || '',
                'مكان التدريب': entry.location || '',
                'المكان الفرعي': entry.subLocation || '',
                'ملاحظات': entry.notes || ''
            }));

            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.json_to_sheet(data);
            ws['!cols'] = [
                { wch: 14 },
                { wch: 28 },
                { wch: 22 },
                { wch: 24 },
                { wch: 12 },
                { wch: 14 },
                { wch: 20 },
                { wch: 24 },
                { wch: 20 },
                { wch: 40 }
            ];
            XLSX.utils.book_append_sheet(wb, ws, 'تدريبات المقاولين');
            const fileName = `تدريبات المقاولين_${new Date().toISOString().slice(0, 10)}.xlsx`;
            XLSX.writeFile(wb, fileName);
            Loading.hide();
            Notification.success('تم تصدير سجل تدريبات المقاولين بنجاح');
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في تصدير تدريبات المقاولين:', error);
            Notification.error('فشل تصدير تدريبات المقاولين: ' + error.message);
        }
    },

    async generateContractorTrainingReport() {
        this.ensureData();
        try {
            Loading.show();
            const records = (AppState.appData.contractorTrainings || []).slice().sort((a, b) => new Date(b.date || b.createdAt || 0) - new Date(a.date || a.createdAt || 0));
            const contractorMap = (typeof Contractors !== 'undefined' && typeof Contractors.getApprovedEntityMap === 'function')
                ? Contractors.getApprovedEntityMap(true)
                : new Map();
            if (contractorMap.size === 0) {
                const legacyContractors = AppState.appData.contractors || [];
                legacyContractors.forEach(contractor => {
                    contractorMap.set(contractor.id, { name: contractor.name || contractor.company || contractor.contractorName || '' });
                });
            }

            const totalPrograms = records.length;
            const totalTrainees = records.reduce((sum, entry) => sum + (parseInt(entry.traineesCount, 10) || 0), 0);
            const totalHours = records.reduce((sum, entry) => sum + (parseFloat(entry.totalHours) || 0), 0);

            const rowsHtml = records.map((entry, index) => `
                <tr>
                    <td>${index + 1}</td>
                    <td>${entry.date ? Utils.formatDate(entry.date) : '-'}</td>
                    <td>${Utils.escapeHTML(entry.topic || '')}</td>
                    <td>${Utils.escapeHTML(entry.trainer || '')}</td>
                    <td>${Utils.escapeHTML((contractorMap.get(entry.contractorId)?.name) || contractorMap.get(entry.contractorId) || entry.contractorName || '')}</td>
                    <td>${entry.traineesCount || '-'}</td>
                    <td>${entry.durationMinutes || '-'}</td>
                    <td>${entry.totalHours || '-'}</td>
                    <td>${Utils.escapeHTML(entry.location || '')}</td>
                    <td>${Utils.escapeHTML(entry.subLocation || '')}</td>
                </tr>
            `).join('');

            const content = `
                <div style="margin-bottom: 24px;">
                    <h2 style="font-size: 20px; margin-bottom: 12px;">ملخص تدريبات المقاولين</h2>
                    <div style="display: flex; flex-wrap: wrap; gap: 16px;">
                        <div style="flex: 1 1 200px; padding: 14px; border-radius: 10px; background: #EFF6FF; border: 1px solid #BFDBFE;">
                            <div style="font-size: 12px; color: #1D4ED8;">عدد البرامج</div>
                            <div style="font-size: 26px; font-weight: 700;">${totalPrograms}</div>
                        </div>
                        <div style="flex: 1 1 200px; padding: 14px; border-radius: 10px; background: #ECFDF5; border: 1px solid #BBF7D0;">
                            <div style="font-size: 12px; color: #047857;">إجمالي المتدربين</div>
                            <div style="font-size: 26px; font-weight: 700;">${totalTrainees}</div>
                        </div>
                        <div style="flex: 1 1 200px; padding: 14px; border-radius: 10px; background: #FDF2F8; border: 1px solid #FBCFE8;">
                            <div style="font-size: 12px; color: #BE185D;">إجمالي ساعات التدريب</div>
                            <div style="font-size: 26px; font-weight: 700;">${totalHours.toFixed(2)}</div>
                        </div>
                    </div>
                </div>
                <table style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr style="background: #1E3A8A; color: #fff;">
                            <th style="padding: 10px; border: 1px solid #E5E7EB;">#</th>
                            <th style="padding: 10px; border: 1px solid #E5E7EB;">التاريخ</th>
                            <th style="padding: 10px; border: 1px solid #E5E7EB;">الموضوع</th>
                            <th style="padding: 10px; border: 1px solid #E5E7EB;">المدرب</th>
                            <th style="padding: 10px; border: 1px solid #E5E7EB;">المقاول</th>
                            <th style="padding: 10px; border: 1px solid #E5E7EB;">عدد المتدربين</th>
                            <th style="padding: 10px; border: 1px solid #E5E7EB;">المدة (دقائق)</th>
                            <th style="padding: 10px; border: 1px solid #E5E7EB;">الساعات</th>
                            <th style="padding: 10px; border: 1px solid #E5E7EB;">المكان</th>
                            <th style="padding: 10px; border: 1px solid #E5E7EB;">المكان الفرعي</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml || `<tr><td colspan="10" style="padding: 16px; text-align: center; border: 1px solid #E5E7EB; color: #6B7280;">لا توجد سجلات متاحة</td></tr>`}
                    </tbody>
                </table>
            `;

            const formCode = `CONTRACTOR-TRAINING-${new Date().toISOString().slice(0, 10)}`;
            const htmlContent = typeof FormHeader !== 'undefined' && typeof FormHeader.generatePDFHTML === 'function'
                ? FormHeader.generatePDFHTML(formCode, 'تقرير تدريبات المقاولين', content, false, true, { source: 'ContractorTraining' }, new Date().toISOString(), new Date().toISOString())
                : `<html><body>${content}</body></html>`;

            const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const reportWindow = window.open(url, '_blank');
            if (reportWindow) {
                reportWindow.onload = () => {
                    try {
                        reportWindow.print();
                        setTimeout(() => URL.revokeObjectURL(url), 1000);
                    } catch (error) {
                        Utils.safeWarn('تعذر الطباعة التلقائية لتقرير المقاولين:', error);
                    }
                };
            } else {
                Notification.info('تم إنشاء التقرير. يرجى السماح بالنوافذ المنبثقة لعرضه.');
            }

            Loading.hide();
            Notification.success('تم إنشاء تقرير تدريبات المقاولين');
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في إنشاء تقرير تدريبات المقاولين:', error);
            Notification.error('تعذر إنشاء تقرير تدريبات المقاولين: ' + error.message);
        }
    },

    showAnnualPlanModal(initialYear = new Date().getFullYear()) {
        this.ensureData();
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 1100px; max-height: 92vh; overflow-y: auto;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-calendar-check ml-2"></i>
                        الخطة التدريبية السنوية
                    </h2>
                    <div class="flex items-center gap-2 mr-auto">
                        <button class="btn-icon btn-icon-secondary" id="annual-plan-prev-year" title="السنة السابقة">
                            <i class="fas fa-chevron-right"></i>
                        </button>
                        <input type="number" id="annual-plan-year" class="form-input" style="width: 120px;" value="${initialYear}">
                        <button class="btn-icon btn-icon-secondary" id="annual-plan-next-year" title="السنة التالية">
                            <i class="fas fa-chevron-left"></i>
                        </button>
                    </div>
                    <button class="modal-close" title="إغلاق">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body space-y-6" id="annual-plan-body"></div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" data-action="close">إغلاق</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        const close = (e) => {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
            if (modal && modal.parentNode) {
                modal.remove();
            }
        };
        
        // إغلاق سريع وموثوق
        const closeBtn = modal.querySelector('.modal-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', close, { once: true });
            closeBtn.addEventListener('click', close); // إضافة مرة أخرى للتأكد
        }
        
        const closeFooterBtn = modal.querySelector('[data-action="close"]');
        if (closeFooterBtn) {
            closeFooterBtn.addEventListener('click', close, { once: true });
            closeFooterBtn.addEventListener('click', close);
        }
        
        modal.addEventListener('click', (event) => {
            if (event.target === modal) {
                close(event);
            }
        });

        const yearInput = modal.querySelector('#annual-plan-year');
        const bodyContainer = modal.querySelector('#annual-plan-body');
        const render = () => {
            const year = parseInt(yearInput?.value, 10) || new Date().getFullYear();
            bodyContainer.innerHTML = this.renderAnnualPlanContent(year);
            this.bindAnnualPlanEvents(modal, year);
        };

        modal.querySelector('#annual-plan-prev-year')?.addEventListener('click', () => {
            yearInput.value = (parseInt(yearInput.value, 10) || initialYear) - 1;
            render();
        });
        modal.querySelector('#annual-plan-next-year')?.addEventListener('click', () => {
            yearInput.value = (parseInt(yearInput.value, 10) || initialYear) + 1;
            render();
        });
        yearInput?.addEventListener('change', render);

        render();
    },

    renderAnnualPlanContent(year) {
        const plan = this.getAnnualPlan(year, { createIfMissing: this.isCurrentUserAdmin() });
        if (!plan) {
            return `
                <div class="border border-dashed border-gray-300 rounded-lg p-6 text-center text-gray-500">
                    لم يتم إنشاء خطة تدريبية للسنة ${year} بعد.
                    ${this.isCurrentUserAdmin() ? '<div class="mt-3"><button class="btn-primary" id="create-annual-plan-btn"><i class="fas fa-plus ml-2"></i>إنشاء الخطة التدريبية للسنة</button></div>' : ''}
                </div>
            `;
        }

        const stats = this.getAnnualPlanStats(plan);

        return `
            <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div class="flex flex-wrap gap-4 items-center justify-between">
                    <div>
                        <h3 class="text-lg font-semibold text-blue-900">سنة الخطة: ${year}</h3>
                        <p class="text-sm text-blue-700">تم إنشاء الخطة بواسطة: ${Utils.escapeHTML(plan.createdBy?.name || 'غير معروف')} في ${Utils.formatDate(plan.createdAt)}</p>
                    </div>
                    ${this.isCurrentUserAdmin() ? `
                        <div>
                            <button class="btn-primary" id="add-annual-plan-item-btn">
                                <i class="fas fa-plus ml-2"></i>
                                إضافة عنصر للخطة
                            </button>
                        </div>
                    ` : ''}
                </div>
            </div>
            
            <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div class="content-card h-full">
                    <p class="text-sm text-gray-500">إجمالي العناصر</p>
                    <p class="text-2xl font-bold text-gray-900">${stats.total}</p>
                </div>
                <div class="content-card h-full">
                    <p class="text-sm text-gray-500">برامج مكتملة</p>
                    <p class="text-2xl font-bold text-green-600">${stats.completed}</p>
                </div>
                <div class="content-card h-full">
                    <p class="text-sm text-gray-500">قيد التنفيذ</p>
                    <p class="text-2xl font-bold text-blue-600">${stats.inProgress}</p>
                </div>
                <div class="content-card h-full">
                    <p class="text-sm text-gray-500">مؤجلة</p>
                    <p class="text-2xl font-bold text-yellow-600">${stats.delayed}</p>
                </div>
            </div>
            
            <div class="content-card">
                <div class="card-header">
                    <h3 class="card-title">
                        <i class="fas fa-clipboard-list ml-2"></i>
                        خطة التدريب التفصيلية (${plan.items.length} بند)
                    </h3>
                </div>
                <div class="card-body">
                    ${plan.items.length ? this.renderAnnualPlanTable(plan, year) : `
                        <div class="text-center text-gray-500 py-8">
                            لا توجد عناصر مسجلة ضمن الخطة الحالية.
                        </div>
                    `}
                </div>
            </div>
        `;
    },

    bindAnnualPlanEvents(modal, year) {
        const plan = this.getAnnualPlan(year, { createIfMissing: false });
        if (!plan) {
            modal.querySelector('#create-annual-plan-btn')?.addEventListener('click', () => {
                this.createAnnualPlan(year);
                modal.querySelector('#annual-plan-body').innerHTML = this.renderAnnualPlanContent(year);
                this.bindAnnualPlanEvents(modal, year);
            });
            return;
        }

        if (this.isCurrentUserAdmin()) {
            const rerender = () => {
                modal.querySelector('#annual-plan-body').innerHTML = this.renderAnnualPlanContent(year);
                this.bindAnnualPlanEvents(modal, year);
            };
            modal.querySelector('#add-annual-plan-item-btn')?.addEventListener('click', () => this.openAnnualPlanItemForm(year, null, rerender));
            modal.querySelectorAll('[data-action="delete-plan-item"]').forEach(button => {
                button.addEventListener('click', () => {
                    const itemId = button.getAttribute('data-item-id');
                    this.removeAnnualPlanItem(year, itemId);
                    rerender();
                });
            });
            modal.querySelectorAll('[data-action="edit-plan-item"]').forEach(button => {
                button.addEventListener('click', () => {
                    const itemId = button.getAttribute('data-item-id');
                    this.openAnnualPlanItemForm(year, itemId, rerender);
                });
            });
            modal.querySelectorAll('.plan-status-select').forEach(select => {
                select.addEventListener('change', (event) => {
                    const itemId = select.getAttribute('data-item-id');
                    this.updateAnnualPlanItemStatus(year, itemId, event.target.value);
                });
            });
            modal.querySelectorAll('.plan-training-link').forEach(select => {
                select.addEventListener('change', (event) => {
                    const itemId = select.getAttribute('data-item-id');
                    const trainingId = event.target.value;
                    this.linkTrainingToPlanItem(year, itemId, trainingId);
                    rerender();
                });
            });
        }
    },

    renderAnnualPlanTable(plan, year) {
        const trainings = AppState.appData.training || [];
        const trainingOptions = trainings
            .map(training => ({
                id: training.id,
                name: training.name || 'بدون عنوان',
                date: training.startDate || training.date || ''
            }))
            .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

        const renderTargets = (item) => {
            const parts = [];
            if (item.targetType === 'employees') {
                parts.push('الموظفون');
            } else if (item.targetType === 'contractors') {
                parts.push('المقاولون');
            } else {
                parts.push('الموظفون والمقاولون');
            }
            if (Array.isArray(item.targetRoles) && item.targetRoles.length) {
                parts.push(`الوظائف: ${item.targetRoles.map(r => Utils.escapeHTML(r)).join(', ')}`);
            }
            if (Array.isArray(item.targetContractors) && item.targetContractors.length) {
                parts.push(`المقاولون: ${item.targetContractors.map(c => Utils.escapeHTML(c)).join(', ')}`);
            }
            return parts.join(' — ');
        };

        const statusOptions = ['مخطط', 'قيد التنفيذ', 'مكتمل', 'مؤجل'];

        return `
            <div class="overflow-x-auto">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>الموضوع</th>
                            <th>التاريخ المخطط</th>
                            <th>الفئة المستهدفة</th>
                            <th>الحالة</th>
                            <th>ربط التدريب</th>
                            <th>ملاحظات</th>
                            ${this.isCurrentUserAdmin() ? '<th>الإجراءات</th>' : ''}
                        </tr>
                    </thead>
                    <tbody>
                        ${plan.items.sort((a, b) => (a.plannedDate || '').localeCompare(b.plannedDate || '')).map(item => `
                            <tr>
                                <td>
                                    <div class="font-semibold text-gray-900">${Utils.escapeHTML(item.topic || '')}</div>
                                    ${item.requiredTopics && item.requiredTopics.length ? `
                                        <div class="text-xs text-blue-600 mt-1">موضوعات: ${item.requiredTopics.map(topic => Utils.escapeHTML(topic)).join(', ')}</div>
                                    ` : ''}
                                </td>
                                <td>${item.plannedDate ? Utils.formatDate(item.plannedDate) : '—'}</td>
                                <td>${renderTargets(item)}</td>
                                <td>
                                    ${this.isCurrentUserAdmin() ? `
                                        <select class="form-input plan-status-select" data-item-id="${item.id}">
                                            ${statusOptions.map(status => `<option value="${status}" ${item.status === status ? 'selected' : ''}>${status}</option>`).join('')}
                                        </select>
                                    ` : `
                                        <span class="badge ${item.status === 'مكتمل' ? 'badge-success' :
                item.status === 'قيد التنفيذ' ? 'badge-info' :
                    item.status === 'مؤجل' ? 'badge-warning' : 'badge-secondary'
            }">${Utils.escapeHTML(item.status || 'مخطط')}</span>
                                    `}
                                </td>
                                <td>
                                    ${this.isCurrentUserAdmin() ? `
                                        <select class="form-input plan-training-link" data-item-id="${item.id}">
                                            <option value="">—</option>
                                            ${trainingOptions.map(option => `
                                                <option value="${option.id}" ${option.id === item.linkedTrainingId ? 'selected' : ''}>
                                                    ${Utils.escapeHTML(option.name)} (${option.date ? Utils.formatDate(option.date) : 'بدون تاريخ'})
                                                </option>
                                            `).join('')}
                                        </select>
                                    ` : `
                                        ${item.linkedTrainingId ? `<span class="text-sm text-blue-600">مرتبط بسجل تدريب</span>` : '<span class="text-xs text-gray-400">غير مرتبط</span>'}
                                    `}
                                </td>
                                <td>${Utils.escapeHTML(item.notes || '')}</td>
                                ${this.isCurrentUserAdmin() ? `
                                    <td>
                                        <div class="flex items-center gap-2">
                                            <button class="btn-icon btn-icon-primary" data-action="edit-plan-item" data-item-id="${item.id}" title="تعديل العنصر">
                                                <i class="fas fa-edit"></i>
                                            </button>
                                            <button class="btn-icon btn-icon-danger" data-action="delete-plan-item" data-item-id="${item.id}" title="حذف العنصر">
                                                <i class="fas fa-trash"></i>
                                            </button>
                                        </div>
                                    </td>
                                ` : ''}
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    },

    openAnnualPlanItemForm(year, itemId = null, onSave = null) {
        const plan = this.getAnnualPlan(year, { createIfMissing: true });
        const item = plan.items.find(i => i.id === itemId) || null;
        const positions = this.getUniquePositions();
        const contractors = (AppState.appData.contractors || []).map(contractor => contractor.name || contractor.company).filter(Boolean);
        const topics = this.getAllTrainingTopics();

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-calendar-plus ml-2"></i>
                        ${item ? 'تعديل عنصر الخطة' : 'إضافة عنصر جديد للخطة'}
                    </h2>
                    <button class="modal-close" title="إغلاق">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <form id="annual-plan-item-form">
                    <div class="modal-body space-y-5">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الموضوع التدريبي *</label>
                                <input type="text" id="plan-item-topic" class="form-input" required value="${Utils.escapeHTML(item?.topic || '')}" placeholder="عنوان البرنامج التدريبي">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">التاريخ المخطط *</label>
                                <input type="date" id="plan-item-date" class="form-input" required value="${item?.plannedDate ? new Date(item.plannedDate).toISOString().slice(0, 10) : ''}">
                            </div>
                        </div>
                        
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الفئة المستهدفة *</label>
                                <select id="plan-item-target-type" class="form-input" required>
                                    <option value="employees" ${item?.targetType === 'employees' ? 'selected' : ''}>الموظفون</option>
                                    <option value="contractors" ${item?.targetType === 'contractors' ? 'selected' : ''}>المقاولون</option>
                                    <option value="mixed" ${item?.targetType === 'mixed' ? 'selected' : ''}>الكل</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الحالة</label>
                                <select id="plan-item-status" class="form-input">
                                    <option value="مخطط" ${item?.status === 'مخطط' ? 'selected' : ''}>مخطط</option>
                                    <option value="قيد التنفيذ" ${item?.status === 'قيد التنفيذ' ? 'selected' : ''}>قيد التنفيذ</option>
                                    <option value="مكتمل" ${item?.status === 'مكتمل' ? 'selected' : ''}>مكتمل</option>
                                    <option value="مؤجل" ${item?.status === 'مؤجل' ? 'selected' : ''}>مؤجل</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">السنة</label>
                                <input type="text" class="form-input" value="${year}" disabled>
                            </div>
                        </div>
                        
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الوظائف المستهدفة</label>
                                <select id="plan-item-roles" class="form-input" multiple size="5">
                                    ${positions.map(position => `
                                        <option value="${Utils.escapeHTML(position)}" ${item?.targetRoles?.includes(position) ? 'selected' : ''}>${Utils.escapeHTML(position)}</option>
                                    `).join('')}
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">المقاولون المستهدفون</label>
                                <select id="plan-item-contractors" class="form-input" multiple size="5">
                                    ${contractors.map(name => `
                                        <option value="${Utils.escapeHTML(name)}" ${item?.targetContractors?.includes(name) ? 'selected' : ''}>${Utils.escapeHTML(name)}</option>
                                    `).join('')}
                                </select>
                            </div>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الموضوعات المرتبطة (اختياري)</label>
                            <select id="plan-item-topics" class="form-input" multiple size="5">
                                ${topics.map(topic => `
                                    <option value="${Utils.escapeHTML(topic)}" ${item?.requiredTopics?.includes(topic) ? 'selected' : ''}>${Utils.escapeHTML(topic)}</option>
                                `).join('')}
                            </select>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">ملاحظات</label>
                            <textarea id="plan-item-notes" class="form-input" rows="3" placeholder="تفاصيل إضافية أو أهداف البرنامج">${Utils.escapeHTML(item?.notes || '')}</textarea>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn-secondary" data-action="close">إلغاء</button>
                        <button type="submit" class="btn-primary">
                            <i class="fas fa-save ml-2"></i>
                            ${item ? 'حفظ التعديلات' : 'إضافة للخطة'}
                        </button>
                    </div>
                </form>
            </div>
        `;

        document.body.appendChild(modal);
        const close = () => modal.remove();
        modal.querySelector('.modal-close')?.addEventListener('click', close);
        modal.querySelector('[data-action="close"]')?.addEventListener('click', close);
        modal.addEventListener('click', (event) => {
            if (event.target === modal) close();
        });

        modal.querySelector('#annual-plan-item-form')?.addEventListener('submit', (event) => {
            event.preventDefault();
            const topic = modal.querySelector('#plan-item-topic')?.value.trim();
            const plannedDate = modal.querySelector('#plan-item-date')?.value;
            const targetType = modal.querySelector('#plan-item-target-type')?.value || 'employees';
            const status = modal.querySelector('#plan-item-status')?.value || 'مخطط';
            const targetRoles = this.getSelectedOptionsFromElement(modal.querySelector('#plan-item-roles'));
            const targetContractors = this.getSelectedOptionsFromElement(modal.querySelector('#plan-item-contractors'));
            const requiredTopics = this.getSelectedOptionsFromElement(modal.querySelector('#plan-item-topics'));
            const notes = modal.querySelector('#plan-item-notes')?.value.trim();

            if (!topic || !plannedDate) {
                Notification.warning('يرجى إدخال الموضوع والتاريخ المخطط');
                return;
            }

            const entry = {
                id: item?.id || Utils.generateId('PLANITEM'),
                topic,
                plannedDate: new Date(plannedDate).toISOString(),
                targetType,
                status,
                targetRoles,
                targetContractors,
                requiredTopics,
                notes,
                linkedTrainingId: item?.linkedTrainingId || '',
                createdAt: item?.createdAt || new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            this.upsertAnnualPlanItem(year, entry);
            Notification.success(item ? 'تم تحديث العنصر بنجاح' : 'تم إضافة العنصر إلى الخطة');
            close();
            if (typeof onSave === 'function') {
                onSave();
            }
        });
    },

    isCurrentUserAdmin() {
        if (typeof Permissions?.isCurrentUserAdmin === 'function') {
            return Permissions.isCurrentUserAdmin();
        }
        return (AppState.currentUser?.role || '').toLowerCase() === 'admin';
    },

    getAnnualPlan(year, { createIfMissing = false } = {}) {
        this.ensureData();
        if (!Array.isArray(AppState.appData.annualTrainingPlans)) {
            AppState.appData.annualTrainingPlans = [];
        }
        let plan = AppState.appData.annualTrainingPlans.find(p => p.year === year);
        if (!plan && createIfMissing && this.isCurrentUserAdmin()) {
            plan = this.createAnnualPlan(year);
        }
        return plan || null;
    },

    createAnnualPlan(year) {
        const plan = {
            id: `PLAN-${year}`,
            year,
            createdBy: {
                id: AppState.currentUser?.id || '',
                name: AppState.currentUser?.name || AppState.currentUser?.displayName || AppState.currentUser?.email || 'مسؤول النظام',
                email: AppState.currentUser?.email || ''
            },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            items: []
        };
        AppState.appData.annualTrainingPlans.push(plan);
        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        Notification.success(`تم إنشاء الخطة التدريبية للسنة ${year}`);
        return plan;
    },

    upsertAnnualPlanItem(year, entry) {
        const plan = this.getAnnualPlan(year, { createIfMissing: true });
        const index = plan.items.findIndex(i => i.id === entry.id);
        if (index >= 0) {
            plan.items[index] = entry;
        } else {
            plan.items.push(entry);
        }
        plan.updatedAt = new Date().toISOString();
        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
    },

    getAnnualPlanStats(plan) {
        return {
            total: plan.items.length,
            completed: plan.items.filter(item => item.status === 'مكتمل').length,
            inProgress: plan.items.filter(item => item.status === 'قيد التنفيذ').length,
            delayed: plan.items.filter(item => item.status === 'مؤجل').length
        };
    },

    updateAnnualPlanItemStatus(year, itemId, status) {
        const plan = this.getAnnualPlan(year, { createIfMissing: false });
        if (!plan) return;
        const item = plan.items.find(i => i.id === itemId);
        if (!item) return;
        item.status = status;
        item.updatedAt = new Date().toISOString();
        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        Notification.success('تم تحديث حالة العنصر');
    },

    linkTrainingToPlanItem(year, itemId, trainingId) {
        const plan = this.getAnnualPlan(year, { createIfMissing: false });
        if (!plan) return;
        const item = plan.items.find(i => i.id === itemId);
        if (!item) return;
        item.linkedTrainingId = trainingId || '';
        if (trainingId) {
            item.status = 'مكتمل';
        }
        item.updatedAt = new Date().toISOString();
        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        Notification.success('تم ربط العنصر بسجل التدريب');
    },

    removeAnnualPlanItem(year, itemId) {
        const plan = this.getAnnualPlan(year, { createIfMissing: false });
        if (!plan) return;
        plan.items = plan.items.filter(item => item.id !== itemId);
        plan.updatedAt = new Date().toISOString();
        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        Notification.success('تم حذف عنصر الخطة التدريبية');
    },

    openQuickTrainingRegistration(employeeCode) {
        this.ensureData();
        const employees = AppState.appData.employees || [];
        const employee = employees.find(emp => (emp.employeeNumber || emp.sapId) === employeeCode);
        if (!employee) {
            Notification.error('لم يتم العثور على الموظف المحدد');
            return;
        }

        const requiredTopics = this.getRequiredTopicsForPosition(employee.position);
        const topics = Array.from(new Set([
            ...requiredTopics.map(item => (typeof item === 'string' ? item : item.topic)),
            ...(this.getAllTrainingTopics() || [])
        ].filter(Boolean)));

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-plus-circle ml-2"></i>
                        تسجيل تدريب سريع للموظف: ${Utils.escapeHTML(employee.name || '')}
                    </h2>
                    <button class="modal-close" title="إغلاق">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <form id="quick-training-form">
                    <div class="modal-body space-y-5">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الموضوع التدريبي *</label>
                                <input type="text" id="quick-training-subject" class="form-input" required placeholder="أدخل عنوان البرنامج">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">نوع التدريب *</label>
                                <select id="quick-training-type" class="form-input" required>
                                    <option value="داخلي">داخلي</option>
                                    <option value="خارجي">خارجي</option>
                                    <option value="إلكتروني">إلكتروني</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">التاريخ *</label>
                                <input type="date" id="quick-training-date" class="form-input" required value="${new Date().toISOString().slice(0, 10)}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">المدرب / الجهة *</label>
                                <input type="text" id="quick-training-trainer" class="form-input" required placeholder="اسم المدرب أو الجهة">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الموقع</label>
                                <input type="text" id="quick-training-location" class="form-input" placeholder="موقع التدريب">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الحالة *</label>
                                <select id="quick-training-status" class="form-input" required>
                                    <option value="مكتمل" selected>مكتمل</option>
                                    <option value="قيد التنفيذ">قيد التنفيذ</option>
                                    <option value="مخطط">مخطط</option>
                                    <option value="مؤجل">مؤجل</option>
                                </select>
                            </div>
                        </div>
                        
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">وقت البداية</label>
                                <input type="time" id="quick-training-start-time" class="form-input">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">وقت النهاية</label>
                                <input type="time" id="quick-training-end-time" class="form-input">
                            </div>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الساعات التدريبية</label>
                            <div class="flex gap-3 items-center">
                                <input type="number" id="quick-training-hours" class="form-input" min="0" step="0.5" placeholder="عدد الساعات" value="2">
                                <span class="text-sm text-gray-500">ساعة</span>
                            </div>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                الموضوعات المرتبطة
                                <span class="text-xs text-gray-500 block">يمكن اختيار أكثر من موضوع لتحديث مصفوفة التدريب</span>
                            </label>
                            <select id="quick-training-topics" class="form-input" multiple size="5">
                                ${topics.map(topic => `<option value="${Utils.escapeHTML(topic)}">${Utils.escapeHTML(topic)}</option>`).join('')}
                            </select>
                        </div>
                        
                        <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-800">
                            <i class="fas fa-info-circle ml-2"></i>
                            سيتم إنشاء سجل تدريب جديد وربطه تلقائياً بمصفوفة التدريب الخاصة بالموظف.
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn-secondary" data-action="close">إلغاء</button>
                        <button type="submit" class="btn-primary">
                            <i class="fas fa-save ml-2"></i>
                            حفظ التدريب
                        </button>
                    </div>
                </form>
            </div>
        `;

        document.body.appendChild(modal);
        const close = () => modal.remove();
        modal.querySelector('.modal-close')?.addEventListener('click', close);
        modal.querySelector('[data-action="close"]')?.addEventListener('click', close);
        modal.addEventListener('click', (event) => {
            if (event.target === modal) close();
        });

        modal.querySelector('#quick-training-form')?.addEventListener('submit', async (event) => {
            event.preventDefault();
            try {
                const subject = modal.querySelector('#quick-training-subject')?.value.trim();
                const trainer = modal.querySelector('#quick-training-trainer')?.value.trim();
                const trainingType = modal.querySelector('#quick-training-type')?.value || 'داخلي';
                const dateValue = modal.querySelector('#quick-training-date')?.value;
                const location = modal.querySelector('#quick-training-location')?.value.trim();
                const status = modal.querySelector('#quick-training-status')?.value || 'مكتمل';
                const startTime = modal.querySelector('#quick-training-start-time')?.value;
                const endTime = modal.querySelector('#quick-training-end-time')?.value;
                const hoursValue = parseFloat(modal.querySelector('#quick-training-hours')?.value || '0');
                const topicsSelected = this.getSelectedOptionsFromElement(modal.querySelector('#quick-training-topics'));

                if (!subject || !trainer || !dateValue) {
                    Notification.warning('يرجى إدخال البيانات الأساسية للتدريب');
                    return;
                }

                let computedHours = hoursValue;
                if ((!computedHours || computedHours <= 0) && startTime && endTime) {
                    const start = new Date(`2000-01-01T${startTime}:00`);
                    const end = new Date(`2000-01-01T${endTime}:00`);
                    const diffMs = end - start;
                    if (diffMs > 0) {
                        computedHours = diffMs / (1000 * 60 * 60);
                    }
                }

                const trainingId = Utils.generateId('TRAINING');
                const isoDate = new Date(dateValue).toISOString();

                const participantEntry = {
                    name: employee.name || '',
                    code: employee.employeeNumber || employee.sapId || '',
                    employeeNumber: employee.employeeNumber || employee.sapId || '',
                    employeeCode: employee.employeeNumber || employee.employeeCode || '',
                    department: employee.department || '',
                    position: employee.position || '',
                    workLocation: employee.location || employee.workLocation || '',
                    type: 'employee',
                    personType: 'employee',
                    topics: topicsSelected
                };

                const trainingRecord = {
                    id: trainingId,
                    name: subject,
                    trainer: trainer,
                    trainingType: trainingType,
                    location: location || '',
                    date: isoDate,
                    startDate: isoDate,
                    startTime: startTime || '',
                    endTime: endTime || '',
                    status: status,
                    hours: computedHours > 0 ? computedHours.toFixed(2) : '',
                    participants: [participantEntry],
                    participantsCount: 1,
                    topics: topicsSelected,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                };

                AppState.appData.training.push(trainingRecord);
                this.syncEmployeeTrainingMatrix(trainingRecord);

                if (topicsSelected.length) {
                    const year = new Date(dateValue).getFullYear();
                    const plan = this.getAnnualPlan(year, { createIfMissing: false });
                    if (plan) {
                        const nowIso = new Date().toISOString();
                        topicsSelected.forEach(topicName => {
                            const planItem = plan.items.find(item => {
                                if (item.linkedTrainingId) return false;
                                const matchesTopic = item.topic === topicName || (Array.isArray(item.requiredTopics) && item.requiredTopics.includes(topicName));
                                if (!matchesTopic) return false;
                                if (Array.isArray(item.targetRoles) && item.targetRoles.length) {
                                    return item.targetRoles.includes(employee.position);
                                }
                                return item.targetType !== 'contractors';
                            });
                            if (planItem) {
                                planItem.linkedTrainingId = trainingId;
                                planItem.status = 'مكتمل';
                                planItem.updatedAt = nowIso;
                            }
                        });
                    }
                }

                // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
                await Promise.allSettled([
                    GoogleIntegration.autoSave?.('Training', AppState.appData.training),
                    GoogleIntegration.autoSave?.('EmployeeTrainingMatrix', AppState.appData.employeeTrainingMatrix)
                ]);

                await this.refreshTrainingMatrix();
                this.loadTrainingList();
                Notification.success('تم تسجيل التدريب بنجاح');
                close();
            } catch (error) {
                Utils.safeError('خطأ في تسجيل التدريب السريع:', error);
                Notification.error('تعذر تسجيل التدريب: ' + error.message);
            }
        });
    },

    /**
     * تصدير مصفوفة التدريب إلى Excel
     */
    async exportTrainingMatrix() {
        this.ensureData();
        try {
            Loading.show();

            if (typeof XLSX === 'undefined') {
                Loading.hide();
                Notification.error('مكتبة SheetJS غير محمّلة. يرجى تحديث البيانات');
                return;
            }

            const employees = AppState.appData.employees || [];
            const trainingMatrix = AppState.appData.employeeTrainingMatrix || {};

            const excelData = employees.map(emp => {
                const code = emp.employeeNumber || emp.sapId || '';
                const trainings = trainingMatrix[code] || [];
                const totalHours = trainings.reduce((sum, t) => sum + (parseFloat(t.hours) || 0), 0);
                const internalCount = trainings.filter(t => t.trainingType === 'داخلي').length;
                const externalCount = trainings.filter(t => t.trainingType === 'خارجي').length;

                return {
                    'الكود الوظيفي': code,
                    'اسم الموظف': emp.name || '',
                    'الوظيفة': emp.position || '',
                    'القسم/الإدارة': emp.department || '',
                    'عدد برامج التدريب': trainings.length,
                    'تدريب داخلي': internalCount,
                    'تدريب خارجي': externalCount,
                    'إجمالي ساعات التدريب': totalHours.toFixed(2)
                };
            });

            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.json_to_sheet(excelData);

            ws['!cols'] = [
                { wch: 15 }, // الكود الوظيفي
                { wch: 25 }, // اسم الموظف
                { wch: 20 }, // الوظيفة
                { wch: 20 }, // القسم/الإدارة
                { wch: 18 }, // عدد برامج التدريب
                { wch: 15 }, // تدريب داخلي
                { wch: 15 }, // تدريب خارجي
                { wch: 20 }  // إجمالي ساعات التدريب
            ];

            XLSX.utils.book_append_sheet(wb, ws, 'مصفوفة التدريب');

            const date = new Date().toISOString().slice(0, 10);
            const filename = `مصفوفة التدريب_${date}.xlsx`;

            XLSX.writeFile(wb, filename);

            Loading.hide();
            Notification.success('تم تصدير مصفوفة التدريب بنجاح');
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في تصدير مصفوفة التدريب:', error);
            Notification.error('فشل تصدير مصفوفة التدريب: ' + error.message);
        }
    },

    filterItems(searchTerm = '', statusFilter = '') {
        this.ensureData();
        const items = AppState.appData.training || [];
        let filtered = items;

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(item =>
                (item.name && item.name.toLowerCase().includes(term)) ||
                (item.trainer && item.trainer.toLowerCase().includes(term)) ||
                (Array.isArray(item.participants) && item.participants.some(p =>
                    (p.name && p.name.toLowerCase().includes(term)) ||
                    (p.code && p.code.includes(term))
                ))
            );
        }

        if (statusFilter) {
            filtered = filtered.filter(item => item.status === statusFilter);
        }

        const tbody = document.querySelector('#training-table-container tbody');
        if (tbody && filtered.length > 0) {
            tbody.innerHTML = filtered.map(item => `
                <tr>
                    <td>${Utils.escapeHTML(item.name || '')}</td>
                    <td>${Utils.escapeHTML(item.trainer || '')}</td>
                    <td>${item.startDate ? Utils.formatDate(item.startDate) : '-'}</td>
                    <td>${item.participants?.length || item.participantsCount || 0}</td>
                    <td>
                        <span class="badge badge-${item.status === 'مكتمل' ? 'success' : item.status === 'قيد التنيذ' ? 'info' : item.status === 'ملغي' ? 'danger' : 'warning'}">
                            ${item.status || '-'}
                        </span>
                    </td>
                    <td>
                        <div class="flex items-center gap-2">
                            <button onclick="Training.viewTraining('${item.id}')" class="btn-icon btn-icon-info">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button onclick="Training.editTraining('${item.id}')" class="btn-icon btn-icon-primary">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button onclick="Training.deleteTraining('${item.id}')" class="btn-icon btn-icon-danger">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `).join('');
        }
    },

    async exportToExcel() {
        this.ensureData();
        try {
            Loading.show();

            // Check if SheetJS is available
            if (typeof XLSX === 'undefined') {
                Loading.hide();
                Notification.error('مكتبة SheetJS غير محمّلة. يرجى تحديث الصحة');
                return;
            }

            const trainings = AppState.appData.training || [];

            // Prepare data for Excel
            const excelData = trainings.map(training => {
                const participants = Array.isArray(training.participants)
                    ? training.participants.map(p => `${p.name || ''} (${p.code || p.employeeNumber || ''})`).join('; ')
                    : '';

                return {
                    'اسم البرنامج': training.name || '',
                    'المدرب': training.trainer || '',
                    'تاريخ البدء': training.startDate ? Utils.formatDate(training.startDate) : '',
                    'عدد المشاركين': training.participants?.length || training.participantsCount || 0,
                    'قائمة المشاركين': participants,
                    'الحالة': training.status || '',
                    'تاريخ الإنشاء': training.createdAt ? Utils.formatDate(training.createdAt) : ''
                };
            });

            // Create workbook
            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.json_to_sheet(excelData);

            // Set column widths
            ws['!cols'] = [
                { wch: 30 }, // اسم البرنامج
                { wch: 20 }, // المدرب
                { wch: 15 }, // تاريخ البدء
                { wch: 15 }, // عدد المشاركين
                { wch: 50 }, // قائمة المشاركين
                { wch: 15 }, // الحالة
                { wch: 15 }  // تاريخ الإنشاء
            ];

            XLSX.utils.book_append_sheet(wb, ws, 'التدريبات');

            // Generate filename with date
            const date = new Date().toISOString().slice(0, 10);
            const filename = `سجل_التدريبات_${date}.xlsx`;

            // Export
            XLSX.writeFile(wb, filename);

            Loading.hide();
            Notification.success('تم تصدير سجل التدريبات بنجاح');
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ ي تصدير Excel:', error);
            Notification.error('شل تصدير Excel: ' + error.message);
        }
    },

    showTrainingReportDialog() {
        this.ensureData();
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';

        const employees = (AppState.appData.employees || []).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        const contractors = (AppState.appData.contractors || []).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        const topics = this.getAllTrainingTopics();

        const renderOptions = (items, getValue, getLabel) => {
            return items.map(item => `<option value="${Utils.escapeHTML(getValue(item))}">${Utils.escapeHTML(getLabel(item))}</option>`).join('');
        };

        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-file-pdf ml-2"></i>
                        تقرير التدريب (PDF)
                    </h2>
                    <button class="modal-close" title="إغلاق">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body space-y-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-calendar-alt ml-2"></i>
                                من تاريخ
                            </label>
                            <input type="date" id="training-report-start-date" class="form-input">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-calendar-alt ml-2"></i>
                                إلى تاريخ
                            </label>
                            <input type="date" id="training-report-end-date" class="form-input">
                        </div>
                    </div>
                    
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-users ml-2"></i>
                                الموظفون
                                <span class="text-xs text-gray-500 block">يمكن اختيار أكثر من موظف</span>
                            </label>
                            <select id="training-report-employees" class="form-input" multiple size="6">
                                ${renderOptions(employees, emp => emp.employeeNumber || emp.sapId || '', emp => `${emp.name || 'بدون اسم'}${emp.employeeNumber ? ' - ' + emp.employeeNumber : ''}`)}
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-people-arrows ml-2"></i>
                                المقاولون / الشركات الخارجية
                                <span class="text-xs text-gray-500 block">اختياري</span>
                            </label>
                            <select id="training-report-contractors" class="form-input" multiple size="6">
                                ${renderOptions(contractors, contractor => contractor.id || contractor.code || contractor.name || '', contractor => contractor.name || contractor.company || '—')}
                            </select>
                        </div>
                    </div>
                    
                    <div>
                        <label class="block text-sm font-semibold text-gray-700 mb-2">
                            <i class="fas fa-book-open ml-2"></i>
                            الموضوعات التدريبية
                            <span class="text-xs text-gray-500 block">حدد الموضوعات المطلوب تضمينها (اختياري)</span>
                        </label>
                        <select id="training-report-topics" class="form-input" multiple size="6">
                            ${topics.map(topic => `<option value="${Utils.escapeHTML(topic)}">${Utils.escapeHTML(topic)}</option>`).join('')}
                        </select>
                    </div>
                    
                    <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-800">
                        <i class="fas fa-info-circle ml-2"></i>
                        في حال ترك أي حقل فارغ، سيتم تضمين جميع القيم الخاصة به في التقرير (جميع الموظفين، جميع الموضوعات، …إلخ).
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" data-action="close">إلغاء</button>
                    <button type="button" class="btn-primary" id="generate-training-report-btn">
                        <i class="fas fa-file-export ml-2"></i>
                        إنشاء التقرير
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const close = () => modal.remove();
        modal.querySelector('.modal-close')?.addEventListener('click', close);
        modal.querySelector('[data-action="close"]')?.addEventListener('click', close);
        modal.addEventListener('click', (event) => {
            if (event.target === modal) close();
        });

        modal.querySelector('#generate-training-report-btn')?.addEventListener('click', async () => {
            const filters = {
                startDate: modal.querySelector('#training-report-start-date')?.value || '',
                endDate: modal.querySelector('#training-report-end-date')?.value || '',
                employees: this.getSelectedOptions('training-report-employees'),
                contractors: this.getSelectedOptions('training-report-contractors'),
                topics: this.getSelectedOptions('training-report-topics')
            };

            if (filters.startDate && filters.endDate && filters.startDate > filters.endDate) {
                Notification.warning('تاريخ البداية يجب أن يكون قبل تاريخ النهاية');
                return;
            }

            close();
            await this.generateTrainingPDFReport(filters);
        });
    },

    getSelectedOptions(selectId) {
        const select = document.getElementById(selectId);
        if (!select) return [];
        return Array.from(select.selectedOptions || []).map(option => option.value).filter(Boolean);
    },

    getAllTrainingTopics() {
        this.ensureData();
        const topics = new Set();
        const trainings = AppState.appData.training || [];
        trainings.forEach(training => {
            if (Array.isArray(training.topics)) {
                training.topics.forEach(topic => topic && topics.add(topic));
            }
            if (training.name) {
                topics.add(training.name);
            }
            if (training.subject) {
                topics.add(training.subject);
            }
        });
        const topicsByRole = AppState.appData.trainingTopicsByRole || {};
        Object.values(topicsByRole).forEach(topicList => {
            (topicList || []).forEach(item => item.topic && topics.add(item.topic));
        });
        return Array.from(topics).sort((a, b) => a.localeCompare(b));
    },

    async generateTrainingPDFReport(filters = {}) {
        this.ensureData();
        try {
            Loading.show();
            const trainings = AppState.appData.training || [];
            const filteredTrainings = this.filterTrainingsForReport(trainings, filters);

            const totalPrograms = filteredTrainings.length;
            const totalParticipants = filteredTrainings.reduce((acc, training) => acc + (training.participantsCount || (training.participants?.length || 0)), 0);
            const uniqueParticipants = new Set();
            filteredTrainings.forEach(training => {
                (training.participants || []).forEach(participant => {
                    if (participant?.code) uniqueParticipants.add(participant.code);
                    else if (participant?.name) uniqueParticipants.add(`${participant.name}-${participant.company || ''}`);
                });
            });

            const filtersSummary = this.renderTrainingReportFiltersSummary(filters);
            const rowsHtml = filteredTrainings.map((training, index) => this.renderTrainingReportRow(training, index + 1)).join('');
            const participantsBlocks = filteredTrainings.map(training => this.renderTrainingReportParticipantsBlock(training)).join('');

            const content = `
                <div style="margin-bottom: 24px;">
                    <h2 style="font-size: 20px; margin-bottom: 12px;">ملخص التقرير</h2>
                    ${filtersSummary}
                    <div style="display: flex; flex-wrap: wrap; gap: 16px; margin-top: 16px;">
                        <div style="flex: 1 1 200px; padding: 12px 16px; border-radius: 8px; background: #EFF6FF; border: 1px solid #BFDBFE;">
                            <div style="font-size: 12px; color: #1D4ED8; margin-bottom: 6px;">عدد البرامج</div>
                            <div style="font-size: 24px; font-weight: 700; color: #1E3A8A;">${totalPrograms}</div>
                        </div>
                        <div style="flex: 1 1 200px; padding: 12px 16px; border-radius: 8px; background: #ECFDF5; border: 1px solid #BBF7D0;">
                            <div style="font-size: 12px; color: #047857; margin-bottom: 6px;">إجمالي المشاركين</div>
                            <div style="font-size: 24px; font-weight: 700; color: #065F46;">${totalParticipants}</div>
                        </div>
                        <div style="flex: 1 1 200px; padding: 12px 16px; border-radius: 8px; background: #FEF3C7; border: 1px solid #FCD34D;">
                            <div style="font-size: 12px; color: #B45309; margin-bottom: 6px;">المشاركون المميزون</div>
                            <div style="font-size: 24px; font-weight: 700; color: #92400E;">${uniqueParticipants.size}</div>
                        </div>
                    </div>
                </div>
                ${isAdmin ? this.renderFormSettingsCard() : ''}
                
                <div style="margin-bottom: 24px;">
                    <h2 style="font-size: 20px; margin-bottom: 12px;">جدول البرامج التدريبية</h2>
                    <table style="width: 100%; border-collapse: collapse;">
                        <thead>
                            <tr style="background: #1E3A8A; color: #FFFFFF;">
                                <th style="padding: 10px; border: 1px solid #E5E7EB; text-align: center;">#</th>
                                <th style="padding: 10px; border: 1px solid #E5E7EB; text-align: right;">اسم البرنامج</th>
                                <th style="padding: 10px; border: 1px solid #E5E7EB; text-align: right;">التاريخ</th>
                                <th style="padding: 10px; border: 1px solid #E5E7EB; text-align: right;">المدرب</th>
                                <th style="padding: 10px; border: 1px solid #E5E7EB; text-align: right;">النوع</th>
                                <th style="padding: 10px; border: 1px solid #E5E7EB; text-align: right;">المكان</th>
                                <th style="padding: 10px; border: 1px solid #E5E7EB; text-align: center;">عدد المشاركين</th>
                                <th style="padding: 10px; border: 1px solid #E5E7EB; text-align: right;">الحالة</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsHtml || `<tr><td colspan="8" style="padding: 16px; border: 1px solid #E5E7EB; text-align: center; color: #6B7280;">لا توجد برامج مطابقة للمعايير المحددة</td></tr>`}
                        </tbody>
                    </table>
                </div>
                
                ${participantsBlocks}
            `;

            const formCode = `TRAINING-REPORT-${new Date().toISOString().slice(0, 10)}`;
            const htmlContent = typeof FormHeader !== 'undefined' && typeof FormHeader.generatePDFHTML === 'function'
                ? FormHeader.generatePDFHTML(formCode, 'تقرير التدريب', content, false, true, { filters }, filters.startDate || '', filters.endDate || '')
                : `<html><body>${content}</body></html>`;

            const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const reportWindow = window.open(url, '_blank');

            if (reportWindow) {
                reportWindow.onload = () => {
                    try {
                        reportWindow.print();
                        setTimeout(() => URL.revokeObjectURL(url), 1000);
                    } catch (error) {
                        Utils.safeError('تعذر طباعة التقرير تلقائياً:', error);
                    }
                };
            } else {
                Notification.info('تم إنشاء التقرير. يرجى السماح للنوافذ المنبثقة لعرضه.');
            }

            Loading.hide();
            Notification.success('تم إنشاء تقرير التدريب بنجاح');
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في إنشاء تقرير التدريب:', error);
            Notification.error('تعذر إنشاء تقرير التدريب: ' + error.message);
        }
    },

    filterTrainingsForReport(trainings, filters) {
        const startDate = filters.startDate ? new Date(filters.startDate + 'T00:00:00') : null;
        const endDate = filters.endDate ? new Date(filters.endDate + 'T23:59:59') : null;
        const selectedEmployees = new Set(filters.employees || []);
        const selectedContractors = new Set(filters.contractors || []);
        const selectedTopics = new Set((filters.topics || []).map(topic => topic.toLowerCase()));

        return trainings.filter(training => {
            const trainingDate = training.startDate || training.date || training.createdAt;
            const dateObj = trainingDate ? new Date(trainingDate) : null;
            if (startDate && dateObj && dateObj < startDate) return false;
            if (endDate && dateObj && dateObj > endDate) return false;

            if (selectedTopics.size) {
                const trainingTopics = new Set();
                if (Array.isArray(training.topics)) {
                    training.topics.forEach(topic => topic && trainingTopics.add(topic.toLowerCase()));
                }
                if (training.name) trainingTopics.add(training.name.toLowerCase());
                if (training.subject) trainingTopics.add(training.subject.toLowerCase());

                const hasTopic = Array.from(selectedTopics).some(topic => trainingTopics.has(topic));
                if (!hasTopic) return false;
            }

            const participants = training.participants || [];
            if (selectedEmployees.size) {
                const hasEmployee = participants.some(participant => {
                    const codes = [
                        participant.code,
                        participant.employeeNumber,
                        participant.employeeCode,
                        participant.sapId
                    ].filter(Boolean);
                    return codes.some(code => selectedEmployees.has(String(code)));
                });
                if (!hasEmployee) return false;
            }

            if (selectedContractors.size) {
                const hasContractor = participants.some(participant => {
                    if ((participant.type || participant.personType) === 'contractor') {
                        const identifiers = [
                            participant.company,
                            participant.contractorCompany,
                            participant.contractorName,
                            participant.contractorId,
                            participant.id
                        ].filter(Boolean);
                        return identifiers.some(identifier => selectedContractors.has(String(identifier)));
                    }
                    return false;
                });
                if (!hasContractor) return false;
            }

            return true;
        });
    },

    renderTrainingReportFiltersSummary(filters) {
        const summaryItems = [];
        if (filters.startDate || filters.endDate) {
            summaryItems.push(`<div>الفترة: ${filters.startDate ? Utils.formatDate(filters.startDate) : '—'} إلى ${filters.endDate ? Utils.formatDate(filters.endDate) : '—'}</div>`);
        }
        if ((filters.employees || []).length) {
            summaryItems.push(`<div>عدد الموظفين المحددين: ${(filters.employees || []).length}</div>`);
        }
        if ((filters.contractors || []).length) {
            summaryItems.push(`<div>عدد الجهات المتعاقدة المحددة: ${(filters.contractors || []).length}</div>`);
        }
        if ((filters.topics || []).length) {
            summaryItems.push(`<div>الموضوعات: ${(filters.topics || []).map(topic => Utils.escapeHTML(topic)).join('، ')}</div>`);
        }

        if (!summaryItems.length) {
            return `<div style="padding: 12px 16px; border-radius: 8px; background: #F9FAFB; border: 1px solid #E5E7EB; color: #374151; font-size: 14px;">
                تم تضمين جميع البيانات دون تصفية محددة.
            </div>`;
        }

        return `<div style="padding: 12px 16px; border-radius: 8px; background: #F9FAFB; border: 1px solid #E5E7EB; color: #374151; font-size: 14px;">
            ${summaryItems.join('')}
        </div>`;
    },

    renderTrainingReportRow(training, index) {
        const participantsCount = training.participantsCount || (training.participants?.length || 0);
        const statusText = training.status === 'قيد التنيذ' ? 'قيد التنفيذ' : (training.status || '-');
        return `
            <tr style="${index % 2 === 0 ? 'background: #F9FAFB;' : ''}">
                <td style="padding: 8px 10px; border: 1px solid #E5E7EB; text-align: center;">${index}</td>
                <td style="padding: 8px 10px; border: 1px solid #E5E7EB;">${Utils.escapeHTML(training.name || training.subject || '—')}</td>
                <td style="padding: 8px 10px; border: 1px solid #E5E7EB;">${training.startDate ? Utils.formatDate(training.startDate) : (training.date ? Utils.formatDate(training.date) : '—')}</td>
                <td style="padding: 8px 10px; border: 1px solid #E5E7EB;">${Utils.escapeHTML(training.trainer || '—')}</td>
                <td style="padding: 8px 10px; border: 1px solid #E5E7EB;">${Utils.escapeHTML(training.trainingType || 'داخلي')}</td>
                <td style="padding: 8px 10px; border: 1px solid #E5E7EB;">${Utils.escapeHTML(training.location || '—')}</td>
                <td style="padding: 8px 10px; border: 1px solid #E5E7EB; text-align: center;">${participantsCount}</td>
                <td style="padding: 8px 10px; border: 1px solid #E5E7EB;">${Utils.escapeHTML(statusText)}</td>
            </tr>
        `;
    },

    renderTrainingReportParticipantsBlock(training) {
        const participants = training.participants || [];
        if (!participants.length) return '';

        const participantsList = participants.map(participant => {
            const participantType = participant.type === 'contractor' || participant.personType === 'contractor'
                ? '<span style="color:#B45309;">مقاول</span>'
                : '<span style="color:#1D4ED8;">موظف</span>';
            const companyLabel = participant.company || participant.contractorCompany || '';
            const topicTags = (participant.topics || []).map(topic => `<span style="display:inline-block; background:#DBEAFE; color:#1D4ED8; padding:2px 8px; border-radius:12px; font-size:11px; margin-left:4px;">${Utils.escapeHTML(topic)}</span>`).join('');

            return `
                <li style="margin-bottom: 6px; padding-bottom: 6px; border-bottom: 1px solid #E5E7EB;">
                    <strong>${Utils.escapeHTML(participant.name || '—')}</strong>
                    <span style="color:#6B7280;">${participant.code ? ' • ' + Utils.escapeHTML(participant.code) : ''}</span>
                    <span style="margin-right: 8px;">${participantType}</span>
                    ${companyLabel ? `<span style="margin-right: 8px; color:#0F766E;">${Utils.escapeHTML(companyLabel)}</span>` : ''}
                    ${participant.position ? `<span style="margin-right: 8px; color:#2563EB;">${Utils.escapeHTML(participant.position)}</span>` : ''}
                    ${topicTags}
                </li>
            `;
        }).join('');

        return `
            <div style="page-break-inside: avoid; margin-bottom: 24px;">
                <h3 style="font-size: 18px; margin-bottom: 8px; color:#1E3A8A;">المشاركون في: ${Utils.escapeHTML(training.name || training.subject || '—')}</h3>
                <ul style="list-style: none; padding: 0; margin: 0;">
                    ${participantsList}
                </ul>
            </div>
        `;
    },

    async viewTraining(id) {
        this.ensureData();
        const training = AppState.appData.training.find(t => t.id === id);
        if (!training) {
            Notification.error('البرنامج غير موجود');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-graduation-cap ml-2"></i>
                        تفاصيل البرنامج: ${Utils.escapeHTML(training.name || '')}
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <label class="text-sm font-semibold text-gray-600">المدرب:</label>
                            <p class="text-gray-800">${Utils.escapeHTML(training.trainer || '')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">تاريخ البدء:</label>
                            <p class="text-gray-800">${training.startDate ? Utils.formatDate(training.startDate) : '-'}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">عدد المشاركين:</label>
                            <p class="text-gray-800">${training.participants?.length || training.participantsCount || 0}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">الحالة:</label>
                            <span class="badge badge-${training.status === 'مكتمل' ? 'success' : /تنفي/.test(training.status || '') ? 'info' : training.status === 'ملغي' ? 'danger' : 'warning'}">
                                ${Utils.escapeHTML(training.status === 'قيد التنيذ' ? 'قيد التنفيذ' : (training.status || '-'))}
                            </span>
                        </div>
                    </div>
                    ${training.participants && training.participants.length > 0 ? `
                        <div class="mt-4">
                            <label class="text-sm font-semibold text-gray-600">قائمة المشاركين:</label>
                            <div class="mt-2 space-y-2">
                                ${training.participants.map(p => `
                                    <div class="p-2 bg-gray-50 rounded">
                                        <strong>${Utils.escapeHTML(p.name || '')}</strong>
                                        <span class="text-sm text-gray-600"> - كود: ${Utils.escapeHTML(p.code || p.employeeNumber || '')}</span>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    ` : ''}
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

    async showForm(data = null) {
        this.ensureData();
        this.currentEditId = data?.id || null;
        const content = document.getElementById('training-content');
        if (!content) {
            Utils.safeError(' عنصر training-content غير موجود');
            Notification.error('حدث خطأ ي تحميل النموذج');
            return;
        }
        Utils.safeLog('✅ تم العثور على training-content، عرض النموذج');
        content.innerHTML = await this.renderForm(data);
        this.initializeFormInteractions();
        this.setupEventListeners();
        this.loadExistingParticipants(data?.participants || []);
    },

    async showList() {
        this.ensureData();
        this.currentEditId = null;
        const content = document.getElementById('training-content');
        if (content) {
            content.innerHTML = await this.renderList();
            this.setupEventListeners();
            this.loadTrainingList();
        }
    },

    async renderForm(data = null) {
        return `
            <div class="content-card" style="box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);">
                <div class="card-header" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 12px 12px 0 0; padding: 1.5rem;">
                    <h2 class="card-title" style="color: white; margin: 0;">
                        <i class="fas fa-${data ? 'edit' : 'clipboard-check'} ml-2"></i>
                        ${data ? 'تعديل نموذج حضور تدريب' : 'نموذج حضور تدريب'}
                    </h2>
                </div>
                <div class="card-body" style="padding: 2rem;">
                    <form id="training-form" class="space-y-6">
                        <!-- بيانات التدريب الأساسية -->
                        <div class="bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-6 mb-6 shadow-sm">
                            <div class="flex items-center gap-3 mb-5">
                                <div class="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                                    <i class="fas fa-clipboard-list text-white text-lg"></i>
                                </div>
                                <h3 class="text-xl font-bold text-gray-800" style="margin: 0;">
                                    بيانات التدريب الأساسية
                                </h3>
                            </div>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-tag ml-2 text-blue-600"></i>
                                        نوع التدريب *
                                    </label>
                                    <select id="training-type" required class="form-input" style="border: 2px solid #e5e7eb; transition: all 0.3s;"
                                        onfocus="this.style.borderColor='#3b82f6'; this.style.boxShadow='0 0 0 3px rgba(59, 130, 246, 0.1)';"
                                        onblur="this.style.borderColor='#e5e7eb'; this.style.boxShadow='none';">
                                        <option value="">اختر نوع التدريب</option>
                                        <option value="داخلي" ${data?.trainingType === 'داخلي' || (!data?.trainingType && !data) ? 'selected' : ''}>داخلي</option>
                                        <option value="خارجي" ${data?.trainingType === 'خارجي' ? 'selected' : ''}>خارجي</option>
                                    </select>
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-calendar ml-2 text-blue-600"></i>
                                        التاريخ *
                                    </label>
                                    <input type="date" id="training-startDate" required class="form-input" style="border: 2px solid #e5e7eb; transition: all 0.3s;"
                                        value="${data?.startDate ? new Date(data.startDate).toISOString().slice(0, 10) : ''}"
                                        onfocus="this.style.borderColor='#3b82f6'; this.style.boxShadow='0 0 0 3px rgba(59, 130, 246, 0.1)';"
                                        onblur="this.style.borderColor='#e5e7eb'; this.style.boxShadow='none';">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-industry ml-2 text-blue-600"></i>
                                        المصنع *
                                    </label>
                                    <select id="training-factory" required class="form-input" style="border: 2px solid #e5e7eb; transition: all 0.3s;"
                                        onfocus="this.style.borderColor='#3b82f6'; this.style.boxShadow='0 0 0 3px rgba(59, 130, 246, 0.1)';"
                                        onblur="this.style.borderColor='#e5e7eb'; this.style.boxShadow='none';">
                                        <option value="">اختر المصنع</option>
                                        ${this.getSiteOptions().map(site => `
                                            <option value="${site.id}" ${data?.factory === site.id || data?.factory === site.name ? 'selected' : ''}>${Utils.escapeHTML(site.name)}</option>
                                        `).join('')}
                                    </select>
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-map-marker-alt ml-2 text-blue-600"></i>
                                        مكان التدريب *
                                    </label>
                                    <select id="training-location" required class="form-input" style="border: 2px solid #e5e7eb; transition: all 0.3s;"
                                        onfocus="this.style.borderColor='#3b82f6'; this.style.boxShadow='0 0 0 3px rgba(59, 130, 246, 0.1)';"
                                        onblur="this.style.borderColor='#e5e7eb'; this.style.boxShadow='none';">
                                        <option value="">اختر مكان التدريب</option>
                                        ${this.getPlaceOptions(data?.factory || '').map(place => `
                                            <option value="${place.id}" ${data?.location === place.id || data?.location === place.name ? 'selected' : ''}>${Utils.escapeHTML(place.name)}</option>
                                        `).join('')}
                                    </select>
                                </div>
                                <div class="md:col-span-2">
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-book-open ml-2 text-blue-600"></i>
                                        موضوع المحاضرة *
                                    </label>
                                    <input type="text" id="training-name" required class="form-input" style="border: 2px solid #e5e7eb; transition: all 0.3s;"
                                        value="${data?.name || ''}" placeholder="أدخل موضوع المحاضرة"
                                        onfocus="this.style.borderColor='#3b82f6'; this.style.boxShadow='0 0 0 3px rgba(59, 130, 246, 0.1)';"
                                        onblur="this.style.borderColor='#e5e7eb'; this.style.boxShadow='none';">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-chalkboard-teacher ml-2 text-blue-600"></i>
                                        اسم المحاضر *
                                    </label>
                                    <input type="text" id="training-trainer" required class="form-input" style="border: 2px solid #e5e7eb; transition: all 0.3s;"
                                        value="${data?.trainer || ''}" placeholder="أدخل اسم المحاضر"
                                        onfocus="this.style.borderColor='#3b82f6'; this.style.boxShadow='0 0 0 3px rgba(59, 130, 246, 0.1)';"
                                        onblur="this.style.borderColor='#e5e7eb'; this.style.boxShadow='none';">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-clock ml-2 text-blue-600"></i>
                                        وقت البدء *
                                    </label>
                                    <input type="time" id="training-startTime" required class="form-input" style="border: 2px solid #e5e7eb; transition: all 0.3s;"
                                        value="${data?.startTime || ''}"
                                        onfocus="this.style.borderColor='#3b82f6'; this.style.boxShadow='0 0 0 3px rgba(59, 130, 246, 0.1)';"
                                        onblur="this.style.borderColor='#e5e7eb'; this.style.boxShadow='none';">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-clock ml-2 text-blue-600"></i>
                                        وقت الانتهاء *
                                    </label>
                                    <input type="time" id="training-endTime" required class="form-input" style="border: 2px solid #e5e7eb; transition: all 0.3s;"
                                        value="${data?.endTime || ''}"
                                        onfocus="this.style.borderColor='#3b82f6'; this.style.boxShadow='0 0 0 3px rgba(59, 130, 246, 0.1)';"
                                        onblur="this.style.borderColor='#e5e7eb'; this.style.boxShadow='none';">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-check-circle ml-2 text-blue-600"></i>
                                        حالة البرنامج *
                                    </label>
                                    <select id="training-status" required class="form-input" style="border: 2px solid #e5e7eb; transition: all 0.3s;"
                                        onfocus="this.style.borderColor='#3b82f6'; this.style.boxShadow='0 0 0 3px rgba(59, 130, 246, 0.1)';"
                                        onblur="this.style.borderColor='#e5e7eb'; this.style.boxShadow='none';">
                                        <option value="مخطط" ${data?.status === 'مخطط' || !data?.status ? 'selected' : ''}>مخطط</option>
                                        <option value="قيد التنفيذ" ${data?.status === 'قيد التنفيذ' ? 'selected' : ''}>قيد التنفيذ</option>
                                        <option value="مكتمل" ${data?.status === 'مكتمل' ? 'selected' : ''}>مكتمل</option>
                                        <option value="ملغي" ${data?.status === 'ملغي' ? 'selected' : ''}>ملغي</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                        
                        <!-- جدول المشاركين -->
                        <div class="bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl p-6 shadow-sm">
                            <div class="flex items-center gap-3 mb-5">
                                <div class="w-10 h-10 bg-green-600 rounded-lg flex items-center justify-center">
                                    <i class="fas fa-users text-white text-lg"></i>
                                </div>
                                <h3 class="text-xl font-bold text-gray-800" style="margin: 0;">
                                    إدارة المشاركين
                                </h3>
                            </div>
                            <div class="space-y-4">
                                <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
                                    <div>
                                        <label class="block text-sm font-semibold text-gray-700 mb-2">نوع المشارك *</label>
                                        <select id="training-participant-type" class="form-input">
                                            <option value="employee" selected>موظف</option>
                                            <option value="contractor">مقاول / عمالة خارجية</option>
                                        </select>
                                    </div>
                                    <div id="training-participant-code-wrapper" class="md:col-span-2">
                                        <label class="block text-sm font-semibold text-gray-700 mb-2">الكود الوظيفي</label>
                                        <div class="relative">
                                            <input type="text" id="training-participant-code" class="form-input pr-10" placeholder="أدخل الكود أو امسح الباركود" autocomplete="off">
                                            <button type="button" id="training-participant-search-btn" class="absolute inset-y-0 left-0 flex items-center justify-center w-10 text-gray-500 hover:text-gray-700" title="بحث">
                                                <i class="fas fa-search"></i>
                                            </button>
                                        </div>
                                        <p class="text-xs text-gray-500 mt-1" id="training-participant-code-hint">
                                            سيتم تعبئة بيانات الموظف تلقائياً في حال وجوده بقاعدة البيانات.
                                        </p>
                                    </div>
                                    <div id="training-participant-company-container" style="display: none;">
                                        <label class="block text-sm font-semibold text-gray-700 mb-2">اسم الشركة / الجهة *</label>
                                        <input type="text" id="training-participant-company" class="form-input" placeholder="أدخل اسم الشركة أو المقاول">
                                    </div>
                                </div>
                                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    <div>
                                        <label class="block text-sm font-semibold text-gray-700 mb-2">اسم المشارك *</label>
                                        <input type="text" id="training-participant-name" class="form-input" placeholder="أدخل الاسم بالكامل" autocomplete="off">
                                    </div>
                                    <div>
                                        <label class="block text-sm font-semibold text-gray-700 mb-2">الوظيفة</label>
                                        <input type="text" id="training-participant-position" class="form-input" placeholder="يتم تعبئتها تلقائياً عند اختيار الموظف">
                                    </div>
                                    <div>
                                        <label class="block text-sm font-semibold text-gray-700 mb-2">القسم/الإدارة</label>
                                        <input type="text" id="training-participant-department" class="form-input" placeholder="يتم تعبئتها تلقائياً عند اختيار الموظف">
                                    </div>
                                </div>
                                <div class="flex flex-wrap items-center gap-2 mb-4">
                                    <button type="button" id="clear-participant-btn" class="btn-secondary">
                                        <i class="fas fa-eraser ml-2"></i>مسح الحقول
                                    </button>
                                    <span class="text-xs text-gray-500">
                                        يمكن تعديل البيانات قبل الإضافة. لن يتم تكرار نفس المشارك أكثر من مرة.
                                    </span>
                                </div>

                                <div class="overflow-x-auto mb-4">
                                    <table class="data-table w-full">
                                        <thead>
                                            <tr>
                                                <th>الكود الوظيفي</th>
                                                <th>اسم المشارك</th>
                                                <th>النوع</th>
                                                <th>الشركة / الجهة</th>
                                                <th>الوظيفة</th>
                                                <th>القسم/الإدارة</th>
                                                <th>الإجراءات</th>
                                            </tr>
                                        </thead>
                                        <tbody id="training-participants-table-body">
                                            <tr class="participants-empty-row">
                                                <td colspan="7" class="text-center text-gray-500 py-4">لا يوجد مشاركين</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                                
                                <div class="flex flex-wrap items-center gap-2 pt-4 border-t border-green-200">
                                    <button type="button" id="add-participant-btn" class="btn-primary" style="padding: 0.75rem 1.5rem; font-weight: 600; border-radius: 8px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); box-shadow: 0 4px 6px -1px rgba(16, 185, 129, 0.3);">
                                        <i class="fas fa-user-plus ml-2"></i>إضافة للمشاركين
                                    </button>
                                    <span class="text-sm text-gray-600 font-medium" id="participants-count-display">
                                        عدد المشاركين: <span id="participants-count-number">0</span>
                                    </span>
                                </div>
                            </div>
                        </div>
                        
                        <!-- أزرار الإجراءات -->
                        <div class="flex items-center justify-end gap-4 pt-6 mt-6 border-t-2 border-gray-200">
                            <button type="button" onclick="Training.showList()" class="btn-secondary" style="padding: 0.875rem 2rem; font-weight: 600; border-radius: 8px;">
                                <i class="fas fa-times ml-2"></i>
                                إلغاء
                            </button>
                            <button type="submit" class="btn-primary" style="padding: 0.875rem 2rem; font-weight: 600; border-radius: 8px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); box-shadow: 0 4px 6px -1px rgba(102, 126, 234, 0.3);">
                                <i class="fas fa-save ml-2"></i>
                                ${data ? 'حفظ التعديلات' : 'إضافة البرنامج'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
    },

    initializeFormInteractions() {
        const module = this;
        const codeInput = document.getElementById('training-participant-code');
        const nameInput = document.getElementById('training-participant-name');
        const positionInput = document.getElementById('training-participant-position');
        const departmentInput = document.getElementById('training-participant-department');
        const typeSelect = document.getElementById('training-participant-type');
        const companyContainer = document.getElementById('training-participant-company-container');
        const companyInput = document.getElementById('training-participant-company');
        const codeHint = document.getElementById('training-participant-code-hint');
        const addBtn = document.getElementById('add-participant-btn');
        const clearBtn = document.getElementById('clear-participant-btn');
        const searchBtn = document.getElementById('training-participant-search-btn');
        
        // ربط المصنع بمكان التدريب
        const factorySelect = document.getElementById('training-factory');
        const locationSelect = document.getElementById('training-location');
        
        if (factorySelect && locationSelect) {
            factorySelect.addEventListener('change', function() {
                const factoryId = this.value;
                const places = module.getPlaceOptions(factoryId);
                
                // مسح الخيارات الحالية
                locationSelect.innerHTML = '<option value="">اختر مكان التدريب</option>';
                
                // إضافة الأماكن الجديدة
                places.forEach(place => {
                    const option = document.createElement('option');
                    option.value = place.id;
                    option.textContent = place.name;
                    locationSelect.appendChild(option);
                });
            });
        }

        const updateTypeUI = (focusCompany = false) => {
            const typeValue = typeSelect?.value || 'employee';
            const isEmployee = typeValue === 'employee';

            if (codeInput) {
                codeInput.disabled = false;
                codeInput.readOnly = false;
                codeInput.placeholder = isEmployee
                    ? 'أدخل الكود أو امسح الباركود'
                    : 'رقم / معرف (اختياري)';
            }

            if (searchBtn) {
                searchBtn.style.display = isEmployee ? 'flex' : 'none';
            }

            if (companyContainer) {
                companyContainer.style.display = isEmployee ? 'none' : 'block';
            }

            if (companyInput) {
                companyInput.required = !isEmployee;
                if (!isEmployee && focusCompany) {
                    companyInput.focus();
                }
            }

            if (codeHint) {
                codeHint.textContent = isEmployee
                    ? 'سيتم تعبئة بيانات الموظف تلقائياً في حال وجوده بقاعدة البيانات.'
                    : 'يمكن إدخال بيانات المشاركين من المقاولين أو العمالة الخارجية يدوياً.';
            }
        };

        module.updateParticipantTypeUI = (focusCompany = false) => updateTypeUI(focusCompany);

        if (typeSelect) {
            typeSelect.addEventListener('change', () => updateTypeUI(true));
            updateTypeUI(false);
        } else {
            updateTypeUI(false);
        }

        const handleEmployeeSelection = (employee) => {
            if (!employee) return;
            if (typeSelect && typeSelect.value !== 'employee') return;
            module.handleParticipantEmployee(employee);
        };

        if (typeof EmployeeHelper !== 'undefined') {
            if (typeof EmployeeHelper.setupEmployeeCodeSearch === 'function') {
                EmployeeHelper.setupEmployeeCodeSearch(
                    'training-participant-code',
                    'training-participant-name',
                    handleEmployeeSelection
                );
            }
            if (typeof EmployeeHelper.setupAutocomplete === 'function') {
                EmployeeHelper.setupAutocomplete('training-participant-name', handleEmployeeSelection);
            }
        }

        if (searchBtn) {
            searchBtn.addEventListener('click', () => {
                const typeValue = typeSelect?.value || 'employee';
                const codeValue = codeInput?.value.trim();
                if (typeValue !== 'employee') {
                    Notification.info('البحث متاح للموظفين فقط. يرجى إدخال بيانات المقاول يدوياً.');
                    return;
                }
                if (codeValue) {
                    module.lookupEmployeeByCode(codeValue);
                } else {
                    Notification.info('يرجى إدخال الكود الوظيفي للبحث');
                }
            });
        }

        if (addBtn) {
            addBtn.addEventListener('click', () => module.addParticipantFromInputs());
        }

        if (clearBtn) {
            clearBtn.addEventListener('click', () => module.clearParticipantInputs());
        }

        [codeInput, nameInput, positionInput, departmentInput, companyInput].forEach(input => {
            if (input) {
                input.addEventListener('keydown', (event) => {
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        module.addParticipantFromInputs();
                    }
                });
            }
        });

        module.updateParticipantsCount();
    },

    loadExistingParticipants(participants = []) {
        const tableBody = document.getElementById('training-participants-table-body');
        if (!tableBody) return;

        if (!Array.isArray(participants) || participants.length === 0) {
            tableBody.innerHTML = `
                <tr class="participants-empty-row">
                    <td colspan="7" class="text-center text-gray-500 py-4">لا يوجد مشاركين</td>
                </tr>
            `;
            this.updateParticipantsCount();
            return;
        }

        tableBody.innerHTML = '';
        participants.forEach(participant => {
            const rawCode = participant.code || participant.employeeNumber || '';
            const code = rawCode || this.generateParticipantCode(participant.name || participant.company || '');
            const employees = AppState.appData.employees || [];
            const employeeRecord = employees.find(e => (e.employeeNumber || e.sapId) === code);
            const participantType = participant.type === 'contractor' || participant.personType === 'contractor'
                ? 'contractor'
                : 'employee';
            const companyValue = participant.company || participant.contractorCompany || participant.contractorName || '';
            this.appendParticipantRow({
                code,
                name: participant.name || employeeRecord?.name || '',
                position: participant.position || employeeRecord?.position || '',
                department: participant.department || employeeRecord?.department || '',
                type: participantType,
                company: participantType === 'contractor' ? companyValue : ''
            }, { updateCount: false, silent: true });
        });
        this.updateParticipantsCount();
    },

    getParticipantInputValues() {
        const codeInput = document.getElementById('training-participant-code');
        const nameInput = document.getElementById('training-participant-name');
        const positionInput = document.getElementById('training-participant-position');
        const departmentInput = document.getElementById('training-participant-department');
        const typeSelect = document.getElementById('training-participant-type');
        const companyInput = document.getElementById('training-participant-company');

        return {
            code: codeInput?.value.trim() || '',
            name: nameInput?.value.trim() || '',
            position: positionInput?.value.trim() || '',
            department: departmentInput?.value.trim() || '',
            type: typeSelect?.value === 'contractor' ? 'contractor' : 'employee',
            company: companyInput?.value.trim() || ''
        };
    },

    clearParticipantInputs() {
        const fields = [
            'training-participant-code',
            'training-participant-name',
            'training-participant-position',
            'training-participant-department',
            'training-participant-company'
        ];
        fields.forEach(id => {
            const input = document.getElementById(id);
            if (input) input.value = '';
        });
        const typeSelect = document.getElementById('training-participant-type');
        if (typeSelect) {
            typeSelect.value = 'employee';
        }
        this.updateParticipantTypeUI?.();
        const codeInput = document.getElementById('training-participant-code');
        if (codeInput) codeInput.focus();
    },

    handleParticipantEmployee(employee, autoAdd = false) {
        if (!employee) return;
        const codeInput = document.getElementById('training-participant-code');
        const nameInput = document.getElementById('training-participant-name');
        const positionInput = document.getElementById('training-participant-position');
        const departmentInput = document.getElementById('training-participant-department');
        const typeSelect = document.getElementById('training-participant-type');
        const companyInput = document.getElementById('training-participant-company');

        if (typeSelect) {
            typeSelect.value = 'employee';
            this.updateParticipantTypeUI?.();
        }

        if (codeInput) codeInput.value = employee.employeeNumber || employee.sapId || '';
        if (nameInput) nameInput.value = employee.name || '';
        if (positionInput) positionInput.value = employee.position || employee.jobTitle || '';
        if (departmentInput) departmentInput.value = employee.department || employee.unit || '';
        if (companyInput) companyInput.value = '';

        if (autoAdd) {
            this.addParticipantFromInputs();
        }
    },

    generateParticipantCode(seed = '') {
        const normalized = seed ? seed.replace(/\s+/g, '-').replace(/[^A-Za-z0-9\-]/g, '').toUpperCase().slice(0, 8) : 'MANUAL';
        const uniquePart = Math.random().toString(36).substring(2, 6).toUpperCase();
        return `${normalized || 'MANUAL'}-${uniquePart}`;
    },

    lookupEmployeeByCode(code) {
        const searchTerm = String(code || '').trim();
        if (!searchTerm) {
            Notification.info('يرجى إدخال الكود الوظيفي للبحث');
            return;
        }
        let employee = null;
        if (typeof EmployeeHelper !== 'undefined' && typeof EmployeeHelper.findByTerm === 'function') {
            employee = EmployeeHelper.findByTerm(searchTerm);
        } else {
            const employees = AppState.appData.employees || [];
            const normalized = searchTerm.toLowerCase();
            employee = employees.find(emp => (emp.employeeNumber || emp.sapId || '').toLowerCase() === normalized) || null;
        }
        if (employee) {
            this.handleParticipantEmployee(employee);
            Notification.success('تم جلب بيانات المشارك من قاعدة الموظفين');
        } else {
            Notification.warning('لم يتم العثور على موظف بهذا الكود. يمكنك إدخال البيانات يدوياً.');
        }
    },

    lookupEmployeeByName(name) {
        const normalized = String(name || '').trim().toLowerCase();
        if (!normalized) {
            Notification.info('يرجى إدخال اسم المشارك للبحث');
            return;
        }
        let matches = [];
        if (typeof EmployeeHelper !== 'undefined' && typeof EmployeeHelper.findMatches === 'function') {
            matches = EmployeeHelper.findMatches(normalized, 5);
        } else {
            const employees = AppState.appData.employees || [];
            matches = employees.filter(emp => (emp.name || '').toLowerCase().includes(normalized));
        }

        if (matches.length === 1) {
            this.handleParticipantEmployee(matches[0]);
            Notification.success('تم جلب بيانات المشارك من قاعدة الموظفين');
        } else if (matches.length > 1) {
            Notification.info('تم العثور على أكثر من نتيجة. يرجى تحديد الكود بدقة.');
        } else {
            Notification.warning('لا توجد نتائج مطابقة. يمكنك إدخال البيانات يدوياً.');
        }
    },

    addParticipantFromInputs() {
        const participant = this.getParticipantInputValues();
        const isContractor = participant.type === 'contractor';

        if (!participant.name) {
            Notification.warning('يرجى إدخال اسم المشارك');
            const nameInput = document.getElementById('training-participant-name');
            nameInput?.focus();
            return;
        }

        if (isContractor && !participant.company) {
            Notification.warning('يرجى إدخال اسم الشركة أو الجهة للمشارك');
            const companyInput = document.getElementById('training-participant-company');
            companyInput?.focus();
            return;
        }

        if (!participant.code) {
            participant.code = this.generateParticipantCode(participant.name || participant.company || '');
            Notification.info(`تم إنشاء رقم مؤقت للمشارك: ${participant.code}`);
        }

        if (!isContractor) {
            participant.company = '';
        }

        const added = this.appendParticipantRow(participant);
        if (added) {
            this.clearParticipantInputs();
            Notification.success('تم إضافة المشارك إلى البرنامج التدريبي');
        }
    },

    appendParticipantRow(participant, options = {}) {
        const tableBody = document.getElementById('training-participants-table-body');
        if (!tableBody) {
            Notification.error('عنصر جدول المشاركين غير موجود');
            return false;
        }

        const updateCount = options.updateCount !== false;
        const silent = options.silent === true;

        const code = String(participant.code || '').trim();
        const name = String(participant.name || '').trim();
        const position = String(participant.position || '').trim();
        const department = String(participant.department || '').trim();
        const type = participant.type === 'contractor' ? 'contractor' : 'employee';
        const company = type === 'contractor' ? String(participant.company || '').trim() : '';
        const typeLabel = type === 'contractor' ? 'مقاول / عمالة خارجية' : 'موظف';
        const typeBadge = type === 'contractor' ? 'badge-warning' : 'badge-info';

        const exists = Array.from(tableBody.querySelectorAll('tr[data-code]'))
            .some(row => row.dataset.code === code);
        if (exists) {
            if (!silent) {
                Notification.warning('تمت إضافة هذا المشارك مسبقاً');
            }
            return false;
        }

        const row = document.createElement('tr');
        row.dataset.code = code;
        row.dataset.name = name;
        row.dataset.position = position;
        row.dataset.department = department;
        row.dataset.type = type;
        row.dataset.company = company;
        row.innerHTML = `
            <td>${Utils.escapeHTML(code)}</td>
            <td>${Utils.escapeHTML(name || '-')}</td>
            <td><span class="badge ${typeBadge}">${typeLabel}</span></td>
            <td>${Utils.escapeHTML(type === 'contractor' ? (company || '-') : '-')}</td>
            <td>${Utils.escapeHTML(position || '-')}</td>
            <td>${Utils.escapeHTML(department || '-')}</td>
            <td>
                <div class="flex items-center gap-2 justify-center">
                    <button type="button" onclick="Training.editParticipantFromRow(this)" class="btn-icon btn-icon-warning" title="تعديل">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button type="button" onclick="Training.removeParticipantRow(this)" class="btn-icon btn-icon-danger" title="حذف">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            </td>
        `;

        const emptyRow = tableBody.querySelector('.participants-empty-row');
        if (emptyRow) emptyRow.remove();

        tableBody.appendChild(row);

        if (updateCount) {
            this.updateParticipantsCount();
        }

        return true;
    },

    editParticipantFromRow(button) {
        const row = button.closest('tr');
        if (!row) return;

        const codeInput = document.getElementById('training-participant-code');
        const nameInput = document.getElementById('training-participant-name');
        const positionInput = document.getElementById('training-participant-position');
        const departmentInput = document.getElementById('training-participant-department');
        const typeSelect = document.getElementById('training-participant-type');
        const companyInput = document.getElementById('training-participant-company');

        if (codeInput) codeInput.value = row.dataset.code || '';
        if (nameInput) nameInput.value = row.dataset.name || '';
        if (positionInput) positionInput.value = row.dataset.position || '';
        if (departmentInput) departmentInput.value = row.dataset.department || '';
        if (typeSelect) {
            typeSelect.value = row.dataset.type === 'contractor' ? 'contractor' : 'employee';
            this.updateParticipantTypeUI?.(typeSelect.value === 'contractor');
        }
        if (companyInput) {
            companyInput.value = row.dataset.type === 'contractor' ? (row.dataset.company || '') : '';
        }

        row.remove();
        this.updateParticipantsCount();

        codeInput?.focus();
    },

    selectEmployee(code) {
        if (!code) {
            Notification.warning('يرجى إدخال الكود الوظيفي الصحيح');
            return;
        }
        this.lookupEmployeeByCode(code);
    },

    updateParticipantsCount() {
        const tableBody = document.getElementById('training-participants-table-body');
        const countInput = document.getElementById('training-participants');
        const countDisplay = document.getElementById('participants-count-number');
        
        if (!tableBody) return;

        const rows = tableBody.querySelectorAll('tr[data-code]');
        const count = rows.length;
        
        if (countInput) {
            countInput.value = count;
        }
        
        if (countDisplay) {
            countDisplay.textContent = count;
        }

        let emptyRow = tableBody.querySelector('.participants-empty-row');
        if (count === 0) {
            if (!emptyRow) {
                emptyRow = document.createElement('tr');
                emptyRow.className = 'participants-empty-row';
                emptyRow.innerHTML = `<td colspan="7" class="text-center text-gray-500 py-4">لا يوجد مشاركين</td>`;
                tableBody.appendChild(emptyRow);
            }
        } else if (emptyRow) {
            emptyRow.remove();
        }
    },

    removeParticipantRow(button) {
        const row = button.closest('tr');
        if (row) {
            row.remove();
            this.updateParticipantsCount();
        }
    },

    syncEmployeeTrainingMatrix(training) {
        this.ensureData();
        if (!AppState.appData.employeeTrainingMatrix || typeof AppState.appData.employeeTrainingMatrix !== 'object') {
            AppState.appData.employeeTrainingMatrix = {};
        }
        const matrix = AppState.appData.employeeTrainingMatrix;

        Object.keys(matrix).forEach(code => {
            matrix[code] = (matrix[code] || []).filter(entry => entry.trainingId !== training.id);
            if (matrix[code].length === 0) {
                delete matrix[code];
            }
        });

        (training.participants || []).forEach(participant => {
            const code = participant.code || participant.employeeNumber || '';
            if (!code) return;
            if (!matrix[code]) {
                matrix[code] = [];
            }
            matrix[code].push({
                trainingId: training.id,
                trainingName: training.name,
                trainingDate: training.startDate,
                trainingType: training.trainingType,
                status: training.status,
                completed: training.status === 'مكتمل',
                hours: parseFloat(training.hours) || 0,
                trainer: training.trainer || '',
                location: training.location || '',
                topics: Array.isArray(training.topics) ? training.topics : (training.name ? [training.name] : [])
            });
        });
    },

    async handleSubmit(e) {
        this.ensureData();
        e.preventDefault();

        // جمع قائمة المشاركين من الجدول مع جميع البيانات
        const participants = [];
        const tableBody = document.getElementById('training-participants-table-body');
        if (tableBody) {
            tableBody.querySelectorAll('tr[data-code]').forEach(row => {
                const code = row.getAttribute('data-code');
                const name = row.getAttribute('data-name');
                const position = row.getAttribute('data-position') || '';
                const department = row.getAttribute('data-department') || '';
                const type = row.getAttribute('data-type') || 'employee';
                const company = row.getAttribute('data-company') || '';
                const emp = (AppState.appData.employees || []).find(e => (e.employeeNumber || e.sapId) === code);

                participants.push({
                    name: name,
                    code: code,
                    employeeNumber: code,
                    employeeCode: code,
                    position: position || emp?.position || '',
                    department: department || emp?.department || '',
                    workLocation: emp?.workLocation || emp?.location || '',
                    type: type,
                    personType: type,
                    company: company || emp?.company || '',
                    contractorCompany: type === 'contractor' ? (company || '') : undefined,
                    contractorName: type === 'contractor' ? (name || '') : undefined
                });
            });
        }

        if (participants.length === 0) {
            Notification.error('يرجى إضافة مشارك واحد على الأقل');
            return;
        }

        // حساب ساعات التدريب من الوقت
        let trainingHours = 0;
        const startTime = document.getElementById('training-startTime')?.value;
        const endTime = document.getElementById('training-endTime')?.value;
        if (startTime && endTime) {
            try {
                const start = new Date(`2000-01-01T${startTime}:00`);
                const end = new Date(`2000-01-01T${endTime}:00`);
                if (end <= start) {
                    Notification.error('وقت نهاية التدريب يجب أن يكون بعد وقت البداية');
                    return;
                }
                trainingHours = (end - start) / (1000 * 60 * 60); // تحويل إلى ساعات
            } catch (e) {
                Notification.error('تعذر حساب مدة التدريب. يرجى التحقق من الأوقات المدخلة');
                return;
            }
        }

        const trainingId = this.currentEditId || Utils.generateId('TRAINING');
        const nameEl = document.getElementById('training-name');
        const trainerEl = document.getElementById('training-trainer');
        const typeEl = document.getElementById('training-type');
        const statusEl = document.getElementById('training-status');
        const startDateEl = document.getElementById('training-startDate');
        const locationEl = document.getElementById('training-location');
        const factoryEl = document.getElementById('training-factory');
        
        if (!nameEl || !trainerEl || !typeEl || !statusEl || !startDateEl || !locationEl || !factoryEl) {
            Notification.error('بعض الحقول المطلوبة غير موجودة. يرجى تحديث الصفحة والمحاولة مرة أخرى.');
            return;
        }
        
        // الحصول على أسماء المصنع ومكان التدريب
        const sites = this.getSiteOptions();
        const selectedFactory = sites.find(s => s.id === factoryEl.value);
        const places = this.getPlaceOptions(factoryEl.value);
        const selectedPlace = places.find(p => p.id === locationEl.value);
        
        const formData = {
            id: trainingId,
            name: nameEl.value.trim(),
            trainer: trainerEl.value.trim(),
            trainingType: typeEl.value || 'داخلي', // نوع التدريب (داخلي/خارجي)
            date: document.getElementById('training-date')?.value || startDateEl.value,
            factory: factoryEl.value,
            factoryName: selectedFactory ? selectedFactory.name : '',
            location: locationEl.value,
            locationName: selectedPlace ? selectedPlace.name : '',
            startTime: startTime || '',
            endTime: endTime || '',
            hours: trainingHours > 0 ? trainingHours.toFixed(2) : '',
            startDate: new Date(startDateEl.value).toISOString(),
            participants: participants,
            participantsCount: participants.length || parseInt(document.getElementById('training-participants')?.value) || 0,
            status: statusEl.value || 'مخطط',
            createdAt: this.currentEditId ? AppState.appData.training.find(t => t.id === this.currentEditId)?.createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        Loading.show();
        try {
            if (this.currentEditId) {
                const index = AppState.appData.training.findIndex(t => t.id === this.currentEditId);
                if (index !== -1) {
                    AppState.appData.training[index] = formData;
                    Notification.success('تم تحديث البرنامج التدريبي بنجاح');
                }
            } else {
                AppState.appData.training.push(formData);
                Notification.success('تم إضافة البرنامج التدريبي بنجاح');
            }

            this.syncEmployeeTrainingMatrix(formData);
            
            // مزامنة سجل التدريب للموظفين
            this.syncAttendanceRegistry(formData);

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            // حفظ تلقائي في Google Sheets
            await Promise.allSettled([
                GoogleIntegration.autoSave('Training', AppState.appData.training),
                GoogleIntegration.autoSave('EmployeeTrainingMatrix', AppState.appData.employeeTrainingMatrix)
            ]);
            Loading.hide();
            this.showList();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async editTraining(id) {
        this.currentEditId = id;
        const item = AppState.appData.training.find(i => i.id === id);
        if (item) await this.showForm(item);
    },

    async deleteTraining(id) {
        if (!confirm('هل أنت متأكد من حذف هذا البرنامج؟')) return;
        Loading.show();
        try {
            AppState.appData.training = AppState.appData.training.filter(i => i.id !== id);
            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            Loading.hide();
            Notification.success('تم حذف البرنامج بنجاح');
            this.loadTrainingList();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async printTraining(id) {
        this.ensureData();
        const training = AppState.appData.training.find(t => t.id === id);
        if (!training) {
            Notification.error('البرنامج غير موجود');
            return;
        }

        try {
            const participants = Array.isArray(training.participants)
                ? training.participants.map(p => `${p.name || ''} (${p.code || p.employeeNumber || ''})`).join('<br>')
                : (training.participantsCount || 0);

            const printContent = `
                <!DOCTYPE html>
                <html lang="ar" dir="rtl">
                <head>
                    <meta charset="UTF-8">
                    <title>برنامج تدريبي - ${Utils.escapeHTML(training.name || '')}</title>
                    <style>
                        @page { size: A4; margin: 20mm; }
                        body {
                            font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif;
                            direction: rtl;
                            padding: 20px;
                            color: #1f2937;
                        }
                        .header {
                            text-align: center;
                            border-bottom: 3px solid #003865;
                            padding-bottom: 20px;
                            margin-bottom: 30px;
                        }
                        .header h1 {
                            color: #003865;
                            margin: 0;
                            font-size: 24px;
                        }
                        .info-section {
                            margin-bottom: 25px;
                        }
                        .info-row {
                            display: flex;
                            justify-content: space-between;
                            padding: 10px 0;
                            border-bottom: 1px solid #e5e7eb;
                        }
                        .info-label {
                            font-weight: bold;
                            color: #4b5563;
                        }
                        .info-value {
                            color: #1f2937;
                        }
                        .participants-section {
                            margin-top: 30px;
                        }
                        .participants-list {
                            margin-top: 15px;
                        }
                        .footer {
                            margin-top: 40px;
                            text-align: center;
                            color: #6b7280;
                            font-size: 12px;
                        }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <h1>${Utils.escapeHTML(training.name || 'برنامج تدريبي')}</h1>
                    </div>
                    <div class="info-section">
                        <div class="info-row">
                            <span class="info-label">المدرب:</span>
                            <span class="info-value">${Utils.escapeHTML(training.trainer || '-')}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">تاريخ البدء:</span>
                            <span class="info-value">${training.startDate ? Utils.formatDate(training.startDate) : '-'}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">نوع التدريب:</span>
                            <span class="info-value">${Utils.escapeHTML(training.trainingType || 'داخلي')}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">عدد المشاركين:</span>
                            <span class="info-value">${Array.isArray(training.participants) ? training.participants.length : (training.participantsCount || 0)}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">الحالة:</span>
                            <span class="info-value">${Utils.escapeHTML(training.status || '-')}</span>
                        </div>
                        ${training.location ? `
                        <div class="info-row">
                            <span class="info-label">المكان:</span>
                            <span class="info-value">${Utils.escapeHTML(training.location)}</span>
                        </div>
                        ` : ''}
                    </div>
                    ${Array.isArray(training.participants) && training.participants.length > 0 ? `
                    <div class="participants-section">
                        <h3 style="color: #003865; border-bottom: 2px solid #003865; padding-bottom: 10px;">قائمة المشاركين</h3>
                        <div class="participants-list">
                            ${training.participants.map(p => `
                                <div style="padding: 8px 0; border-bottom: 1px solid #e5e7eb;">
                                    <strong>${Utils.escapeHTML(p.name || '')}</strong>
                                    <span style="color: #6b7280;"> - كود: ${Utils.escapeHTML(p.code || p.employeeNumber || '')}</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                    ` : ''}
                    <div class="footer">
                        <p>تم الطباعة في: ${Utils.formatDateTime(new Date().toISOString())}</p>
                    </div>
                </body>
                </html>
            `;

            const printWindow = window.open('', '_blank');
            printWindow.document.write(printContent);
            printWindow.document.close();
            printWindow.onload = () => {
                printWindow.print();
            };
        } catch (error) {
            Utils.safeError('خطأ في الطباعة:', error);
            Notification.error('حدث خطأ أثناء الطباعة: ' + error.message);
        }
    },

    async exportTraining(id) {
        this.ensureData();
        const training = AppState.appData.training.find(t => t.id === id);
        if (!training) {
            Notification.error('البرنامج غير موجود');
            return;
        }

        try {
            Loading.show();

            if (typeof XLSX === 'undefined') {
                Loading.hide();
                Notification.error('مكتبة SheetJS غير محمّلة. يرجى تحديث الصفحة');
                return;
            }

            const participants = Array.isArray(training.participants)
                ? training.participants.map(p => ({
                    'اسم المشارك': p.name || '',
                    'الكود': p.code || p.employeeNumber || ''
                }))
                : [];

            const excelData = [{
                'اسم البرنامج': training.name || '',
                'المدرب': training.trainer || '',
                'تاريخ البدء': training.startDate ? Utils.formatDate(training.startDate) : '',
                'نوع التدريب': training.trainingType || 'داخلي',
                'عدد المشاركين': Array.isArray(training.participants) ? training.participants.length : (training.participantsCount || 0),
                'الحالة': training.status || '',
                'المكان': training.location || '',
                'تاريخ الإنشاء': training.createdAt ? Utils.formatDate(training.createdAt) : ''
            }];

            const wb = XLSX.utils.book_new();
            const ws1 = XLSX.utils.json_to_sheet(excelData);
            ws1['!cols'] = [
                { wch: 30 }, { wch: 20 }, { wch: 15 }, { wch: 15 }, 
                { wch: 15 }, { wch: 15 }, { wch: 30 }, { wch: 15 }
            ];
            XLSX.utils.book_append_sheet(wb, ws1, 'بيانات البرنامج');

            if (participants.length > 0) {
                const ws2 = XLSX.utils.json_to_sheet(participants);
                ws2['!cols'] = [{ wch: 30 }, { wch: 20 }];
                XLSX.utils.book_append_sheet(wb, ws2, 'المشاركون');
            }

            const date = new Date().toISOString().slice(0, 10);
            const filename = `برنامج_تدريبي_${Utils.escapeHTML(training.name || 'تدريب').replace(/[^\w\s]/g, '_')}_${date}.xlsx`;
            XLSX.writeFile(wb, filename);

            Loading.hide();
            Notification.success('تم تصدير البرنامج التدريبي بنجاح');
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في التصدير:', error);
            Notification.error('فشل التصدير: ' + error.message);
        }
    },

    async renderAnalysisTab() {
        this.ensureData();
        const trainings = AppState.appData.training || [];
        const contractorTrainings = AppState.appData.contractorTrainings || [];
        
        // Calculate statistics
        const stats = this.getStats();
        const contractorStats = {
            total: contractorTrainings.length,
            totalParticipants: contractorTrainings.reduce((sum, t) => sum + (Number(t.traineesCount || t.attendees || 0)), 0),
            totalHours: contractorTrainings.reduce((sum, t) => sum + (parseFloat(t.totalHours || t.trainingHours || 0)), 0)
        };

        // Group by month
        const monthlyData = {};
        trainings.forEach(t => {
            if (t.startDate) {
                const date = new Date(t.startDate);
                const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                monthlyData[monthKey] = (monthlyData[monthKey] || 0) + 1;
            }
        });

        // Group by status
        const statusData = {};
        trainings.forEach(t => {
            const status = t.status || 'غير محدد';
            statusData[status] = (statusData[status] || 0) + 1;
        });

        // Group by type
        const typeData = {};
        trainings.forEach(t => {
            const type = t.trainingType || 'داخلي';
            typeData[type] = (typeData[type] || 0) + 1;
        });

        return `
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div class="content-card">
                    <div class="flex items-center gap-4">
                        <div class="w-12 h-12 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shadow-sm">
                            <i class="fas fa-graduation-cap text-2xl"></i>
                        </div>
                        <div>
                            <p class="text-sm text-gray-500">إجمالي البرامج</p>
                            <p class="text-2xl font-bold text-gray-900">${stats.totalTrainings}</p>
                        </div>
                    </div>
                </div>
                <div class="content-card">
                    <div class="flex items-center gap-4">
                        <div class="w-12 h-12 rounded-xl bg-green-100 text-green-600 flex items-center justify-center shadow-sm">
                            <i class="fas fa-check-circle text-2xl"></i>
                        </div>
                        <div>
                            <p class="text-sm text-gray-500">برامج مكتملة</p>
                            <p class="text-2xl font-bold text-gray-900">${stats.completedTrainings}</p>
                        </div>
                    </div>
                </div>
                <div class="content-card">
                    <div class="flex items-center gap-4">
                        <div class="w-12 h-12 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center shadow-sm">
                            <i class="fas fa-users text-2xl"></i>
                        </div>
                        <div>
                            <p class="text-sm text-gray-500">إجمالي المشاركين</p>
                            <p class="text-2xl font-bold text-gray-900">${stats.totalParticipants}</p>
                        </div>
                    </div>
                </div>
                <div class="content-card">
                    <div class="flex items-center gap-4">
                        <div class="w-12 h-12 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shadow-sm">
                            <i class="fas fa-briefcase text-2xl"></i>
                        </div>
                        <div>
                            <p class="text-sm text-gray-500">تدريبات المقاولين</p>
                            <p class="text-2xl font-bold text-gray-900">${contractorStats.total}</p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div class="content-card">
                    <div class="card-header">
                        <h3 class="card-title"><i class="fas fa-chart-pie ml-2"></i>التوزيع حسب الحالة</h3>
                    </div>
                    <div class="card-body">
                        <div id="status-chart-container" style="height: 300px;">
                            <canvas id="status-chart"></canvas>
                        </div>
                    </div>
                </div>
                <div class="content-card">
                    <div class="card-header">
                        <h3 class="card-title"><i class="fas fa-chart-bar ml-2"></i>التوزيع حسب النوع</h3>
                    </div>
                    <div class="card-body">
                        <div id="type-chart-container" style="height: 300px;">
                            <canvas id="type-chart"></canvas>
                        </div>
                    </div>
                </div>
            </div>

            <div class="content-card">
                <div class="card-header">
                    <h3 class="card-title"><i class="fas fa-chart-line ml-2"></i>التوزيع الشهري</h3>
                </div>
                <div class="card-body">
                    <div id="monthly-chart-container" style="height: 400px;">
                        <canvas id="monthly-chart"></canvas>
                    </div>
                </div>
            </div>

            <div class="content-card mt-6">
                <div class="card-header">
                    <h3 class="card-title"><i class="fas fa-table ml-2"></i>ملخص الإحصائيات</h3>
                </div>
                <div class="card-body">
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div class="p-4 bg-blue-50 rounded-lg">
                            <p class="text-sm text-gray-600 mb-2">إجمالي ساعات تدريب المقاولين</p>
                            <p class="text-2xl font-bold text-blue-600">${contractorStats.totalHours.toFixed(2)}</p>
                        </div>
                        <div class="p-4 bg-green-50 rounded-lg">
                            <p class="text-sm text-gray-600 mb-2">إجمالي متدربي المقاولين</p>
                            <p class="text-2xl font-bold text-green-600">${contractorStats.totalParticipants}</p>
                        </div>
                        <div class="p-4 bg-purple-50 rounded-lg">
                            <p class="text-sm text-gray-600 mb-2">متوسط المشاركين لكل برنامج</p>
                            <p class="text-2xl font-bold text-purple-600">${stats.totalTrainings > 0 ? (stats.totalParticipants / stats.totalTrainings).toFixed(1) : 0}</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    renderAnalysisCharts() {
        // Wait a bit for DOM to be ready
        setTimeout(() => {
            this.ensureData();
            const trainings = AppState.appData.training || [];

            if (typeof Chart === 'undefined') {
                // If Chart.js is not available, show a message
                const containers = ['status-chart-container', 'type-chart-container', 'monthly-chart-container'];
                containers.forEach(containerId => {
                    const container = document.getElementById(containerId);
                    if (container) {
                        container.innerHTML = '<div class="text-center text-gray-500 py-8"><i class="fas fa-chart-bar text-4xl mb-4"></i><p>مكتبة الرسوم البيانية غير متاحة</p></div>';
                    }
                });
                return;
            }

            // Status chart
            const statusData = {};
            trainings.forEach(t => {
                const status = t.status || 'غير محدد';
                statusData[status] = (statusData[status] || 0) + 1;
            });

            const statusCtx = document.getElementById('status-chart');
            if (statusCtx && Object.keys(statusData).length > 0) {
                new Chart(statusCtx, {
                    type: 'pie',
                    data: {
                        labels: Object.keys(statusData),
                        datasets: [{
                            data: Object.values(statusData),
                            backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                position: 'bottom'
                            }
                        }
                    }
                });
            } else if (statusCtx) {
                statusCtx.parentElement.innerHTML = '<div class="text-center text-gray-500 py-8"><p>لا توجد بيانات للعرض</p></div>';
            }

            // Type chart
            const typeData = {};
            trainings.forEach(t => {
                const type = t.trainingType || 'داخلي';
                typeData[type] = (typeData[type] || 0) + 1;
            });

            const typeCtx = document.getElementById('type-chart');
            if (typeCtx && Object.keys(typeData).length > 0) {
                new Chart(typeCtx, {
                    type: 'bar',
                    data: {
                        labels: Object.keys(typeData),
                        datasets: [{
                            label: 'عدد البرامج',
                            data: Object.values(typeData),
                            backgroundColor: '#3b82f6'
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                display: false
                            }
                        },
                        scales: {
                            y: {
                                beginAtZero: true
                            }
                        }
                    }
                });
            } else if (typeCtx) {
                typeCtx.parentElement.innerHTML = '<div class="text-center text-gray-500 py-8"><p>لا توجد بيانات للعرض</p></div>';
            }

            // Monthly chart
            const monthlyData = {};
            trainings.forEach(t => {
                if (t.startDate) {
                    const date = new Date(t.startDate);
                    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                    monthlyData[monthKey] = (monthlyData[monthKey] || 0) + 1;
                }
            });

            const sortedMonths = Object.keys(monthlyData).sort();
            const monthlyCtx = document.getElementById('monthly-chart');
            if (monthlyCtx && sortedMonths.length > 0) {
                new Chart(monthlyCtx, {
                    type: 'line',
                    data: {
                        labels: sortedMonths,
                        datasets: [{
                            label: 'عدد البرامج',
                            data: sortedMonths.map(m => monthlyData[m]),
                            borderColor: '#3b82f6',
                            backgroundColor: 'rgba(59, 130, 246, 0.1)',
                            tension: 0.4
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                display: true
                            }
                        },
                        scales: {
                            y: {
                                beginAtZero: true
                            }
                        }
                    }
                });
            } else if (monthlyCtx) {
                monthlyCtx.parentElement.innerHTML = '<div class="text-center text-gray-500 py-8"><p>لا توجد بيانات للعرض</p></div>';
            }
        }, 300);
    },
    
    /**
     * عرض سجل التدريب للموظفين
     */
    async renderAttendanceRegistry() {
        return `
            <div class="content-card">
                <div class="card-header">
                    <div class="flex items-center justify-between">
                        <h2 class="card-title"><i class="fas fa-clipboard-check ml-2"></i>سجل التدريب للموظفين</h2>
                        <div class="flex items-center gap-2">
                            <button id="attendance-registry-import-excel" class="btn-secondary">
                                <i class="fas fa-file-import ml-2"></i>
                                استيراد Excel
                            </button>
                            <button id="attendance-registry-export-excel" class="btn-secondary">
                                <i class="fas fa-file-excel ml-2"></i>
                                تصدير Excel
                            </button>
                            <button id="attendance-registry-export-pdf" class="btn-primary">
                                <i class="fas fa-file-pdf ml-2"></i>
                                تصدير PDF
                            </button>
                        </div>
                    </div>
                </div>
                <div class="card-body">
                    <div class="mb-4 flex items-center gap-4">
                        <input type="text" id="attendance-registry-search" class="form-input" style="max-width: 300px;" placeholder="البحث...">
                        <select id="attendance-registry-filter-factory" class="form-input" style="max-width: 200px;">
                            <option value="">جميع المصانع</option>
                            ${this.getSiteOptions().map(site => `
                                <option value="${site.id}">${Utils.escapeHTML(site.name)}</option>
                            `).join('')}
                        </select>
                    </div>
                    <div class="table-responsive">
                        <table class="data-table" id="attendance-registry-table">
                            <thead>
                                <tr>
                                    <th>م</th>
                                    <th>التاريخ</th>
                                    <th>نوع التدريب</th>
                                    <th>المصنع</th>
                                    <th>الكود</th>
                                    <th>الاسم</th>
                                    <th>الوظيفة</th>
                                    <th>الإدارة</th>
                                    <th>موضوع المحاضرة</th>
                                    <th>اسم المحاضر</th>
                                    <th>وقت البدء</th>
                                    <th>وقت الانتهاء</th>
                                    <th>إجمالي ساعات التدريب</th>
                                </tr>
                            </thead>
                            <tbody id="attendance-registry-table-body">
                                <tr>
                                    <td colspan="13" class="text-center text-gray-500 py-4">جاري التحميل...</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    },
    
    /**
     * تحميل سجل التدريب للموظفين
     */
    loadAttendanceRegistry() {
        this.ensureData();
        const container = document.getElementById('attendance-registry-table-body');
        if (!container) return;
        
        // مزامنة السجل مع التدريبات
        this.syncAllAttendanceRegistry();
        
        const registry = AppState.appData.trainingAttendance || [];
        
        if (registry.length === 0) {
            container.innerHTML = `
                <tr>
                    <td colspan="13" class="text-center text-gray-500 py-6">لا توجد سجلات تدريب حتى الآن</td>
                </tr>
            `;
            return;
        }
        
        // تطبيق الفلاتر
        const searchTerm = (document.getElementById('attendance-registry-search')?.value || '').toLowerCase();
        const filterFactory = document.getElementById('attendance-registry-filter-factory')?.value || '';
        
        const filtered = registry.filter(record => {
            const matchesSearch = !searchTerm || 
                (record.employeeName || '').toLowerCase().includes(searchTerm) ||
                (record.employeeCode || '').toLowerCase().includes(searchTerm) ||
                (record.topic || '').toLowerCase().includes(searchTerm) ||
                (record.trainer || '').toLowerCase().includes(searchTerm);
            
            const matchesFactory = !filterFactory || record.factory === filterFactory || record.factoryName === filterFactory;
            
            return matchesSearch && matchesFactory;
        });
        
        container.innerHTML = filtered.map((record, index) => {
            const date = record.date ? Utils.formatDate(record.date) : '-';
            const startTime = record.startTime || '-';
            const endTime = record.endTime || '-';
            const totalHours = record.totalHours || record.hours || '0';
            
            return `
                <tr>
                    <td>${index + 1}</td>
                    <td>${date}</td>
                    <td>${Utils.escapeHTML(record.trainingType || 'داخلي')}</td>
                    <td>${Utils.escapeHTML(record.factoryName || record.factory || '-')}</td>
                    <td>${Utils.escapeHTML(record.employeeCode || '-')}</td>
                    <td>${Utils.escapeHTML(record.employeeName || '-')}</td>
                    <td>${Utils.escapeHTML(record.position || '-')}</td>
                    <td>${Utils.escapeHTML(record.department || '-')}</td>
                    <td>${Utils.escapeHTML(record.topic || '-')}</td>
                    <td>${Utils.escapeHTML(record.trainer || '-')}</td>
                    <td>${startTime}</td>
                    <td>${endTime}</td>
                    <td>${totalHours} ساعة</td>
                </tr>
            `;
        }).join('');
        
        // إعداد المستمعين
        this.setupAttendanceRegistryListeners();
    },
    
    /**
     * إعداد مستمعي أحداث سجل التدريب
     */
    setupAttendanceRegistryListeners() {
        // البحث
        const searchInput = document.getElementById('attendance-registry-search');
        if (searchInput) {
            searchInput.oninput = () => this.loadAttendanceRegistry();
        }
        
        // فلتر المصنع
        const filterFactory = document.getElementById('attendance-registry-filter-factory');
        if (filterFactory) {
            filterFactory.onchange = () => this.loadAttendanceRegistry();
        }
        
        // استيراد Excel
        const importBtn = document.getElementById('attendance-registry-import-excel');
        if (importBtn) {
            importBtn.onclick = () => this.showImportAttendanceExcelModal();
        }
        
        // تصدير Excel
        const exportExcelBtn = document.getElementById('attendance-registry-export-excel');
        if (exportExcelBtn) {
            exportExcelBtn.onclick = () => this.exportAttendanceRegistryToExcel();
        }
        
        // تصدير PDF
        const exportPdfBtn = document.getElementById('attendance-registry-export-pdf');
        if (exportPdfBtn) {
            exportPdfBtn.onclick = () => this.exportAttendanceRegistryToPDF();
        }
    },
    
    /**
     * مزامنة سجل التدريب مع برنامج تدريبي
     */
    syncAttendanceRegistry(training) {
        if (!training || !training.participants || !Array.isArray(training.participants)) return;
        
        this.ensureData();
        if (!Array.isArray(AppState.appData.trainingAttendance)) {
            AppState.appData.trainingAttendance = [];
        }
        
        training.participants.forEach(participant => {
            // التحقق من عدم وجود سجل مكرر
            const existing = AppState.appData.trainingAttendance.find(r => 
                r.trainingId === training.id && 
                r.employeeCode === (participant.code || participant.employeeCode)
            );
            
            if (existing) {
                // تحديث السجل الموجود
                existing.date = training.startDate || training.date;
                existing.trainingType = training.trainingType || 'داخلي';
                existing.factory = training.factory;
                existing.factoryName = training.factoryName;
                existing.employeeCode = participant.code || participant.employeeCode || participant.employeeNumber;
                existing.employeeName = participant.name;
                existing.position = participant.position;
                existing.department = participant.department;
                existing.topic = training.name;
                existing.trainer = training.trainer;
                existing.startTime = training.startTime;
                existing.endTime = training.endTime;
                existing.totalHours = training.hours || this.calculateTrainingHours(training.startTime, training.endTime);
                existing.updatedAt = new Date().toISOString();
            } else {
                // إضافة سجل جديد
                const record = {
                    id: Utils.generateId('ATT'),
                    trainingId: training.id,
                    date: training.startDate || training.date,
                    trainingType: training.trainingType || 'داخلي',
                    factory: training.factory,
                    factoryName: training.factoryName,
                    employeeCode: participant.code || participant.employeeCode || participant.employeeNumber,
                    employeeName: participant.name,
                    position: participant.position,
                    department: participant.department,
                    topic: training.name,
                    trainer: training.trainer,
                    startTime: training.startTime,
                    endTime: training.endTime,
                    totalHours: training.hours || this.calculateTrainingHours(training.startTime, training.endTime),
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                };
                AppState.appData.trainingAttendance.push(record);
            }
        });
    },
    
    /**
     * مزامنة جميع سجلات التدريب
     */
    syncAllAttendanceRegistry() {
        const trainings = AppState.appData.training || [];
        trainings.forEach(training => {
            this.syncAttendanceRegistry(training);
        });
    },
    
    /**
     * حساب ساعات التدريب
     */
    calculateTrainingHours(startTime, endTime) {
        if (!startTime || !endTime) return '0';
        try {
            const start = new Date(`2000-01-01T${startTime}:00`);
            const end = new Date(`2000-01-01T${endTime}:00`);
            if (end <= start) return '0';
            const hours = (end - start) / (1000 * 60 * 60);
            return hours.toFixed(2);
        } catch (e) {
            return '0';
        }
    },
    
    /**
     * تصدير سجل التدريب إلى Excel
     */
    async exportAttendanceRegistryToExcel() {
        try {
            this.ensureData();
            const registry = AppState.appData.trainingAttendance || [];
            
            if (registry.length === 0) {
                Notification.warning('لا توجد بيانات للتصدير');
                return;
            }
            
            if (typeof XLSX === 'undefined') {
                Notification.error('مكتبة Excel غير متوفرة. يرجى التأكد من تحميل المكتبة.');
                return;
            }
            
            Loading.show('جاري تصدير البيانات...');
            
            const data = registry.map((record, index) => ({
                'م': index + 1,
                'التاريخ': record.date ? Utils.formatDate(record.date) : '',
                'نوع التدريب': record.trainingType || 'داخلي',
                'المصنع': record.factoryName || record.factory || '',
                'الكود': record.employeeCode || '',
                'الاسم': record.employeeName || '',
                'الوظيفة': record.position || '',
                'الإدارة': record.department || '',
                'موضوع المحاضرة': record.topic || '',
                'اسم المحاضر': record.trainer || '',
                'وقت البدء': record.startTime || '',
                'وقت الانتهاء': record.endTime || '',
                'إجمالي ساعات التدريب': record.totalHours || '0'
            }));
            
            const ws = XLSX.utils.json_to_sheet(data);
            
            // تعيين عرض الأعمدة
            ws['!cols'] = [
                { wch: 5 },   // م
                { wch: 12 },  // التاريخ
                { wch: 12 },  // نوع التدريب
                { wch: 15 },  // المصنع
                { wch: 12 },  // الكود
                { wch: 20 },  // الاسم
                { wch: 15 },  // الوظيفة
                { wch: 15 },  // الإدارة
                { wch: 25 },  // موضوع المحاضرة
                { wch: 15 },  // اسم المحاضر
                { wch: 10 },  // وقت البدء
                { wch: 10 },  // وقت الانتهاء
                { wch: 15 }   // إجمالي ساعات التدريب
            ];
            
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'سجل التدريب');
            
            const fileName = `سجل_التدريب_للموظفين_${new Date().toISOString().split('T')[0]}.xlsx`;
            XLSX.writeFile(wb, fileName);
            
            Loading.hide();
            Notification.success(`تم تصدير ${registry.length} سجل إلى Excel بنجاح`);
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في تصدير Excel:', error);
            Notification.error('فشل تصدير Excel: ' + (error.message || 'خطأ غير معروف'));
        }
    },
    
    /**
     * تصدير سجل التدريب إلى PDF
     */
    async exportAttendanceRegistryToPDF() {
        try {
            this.ensureData();
            const registry = AppState.appData.trainingAttendance || [];
            
            if (registry.length === 0) {
                Notification.warning('لا توجد بيانات للتصدير');
                return;
            }
            
            if (typeof window.jspdf === 'undefined' || typeof window.jspdf.jsPDF === 'undefined') {
                Notification.error('مكتبة PDF غير متوفرة. يرجى التأكد من تحميل المكتبة.');
                return;
            }
            
            Loading.show('جاري تصدير PDF...');
            
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('l', 'mm', 'a4');
            
            // العنوان
            doc.setFontSize(18);
            doc.text('سجل التدريب للموظفين', doc.internal.pageSize.getWidth() / 2, 15, { align: 'center' });
            
            // معلومات التقرير
            doc.setFontSize(10);
            doc.text(`تاريخ الإصدار: ${new Date().toLocaleDateString('ar-EG')}`, doc.internal.pageSize.getWidth() / 2, 22, { align: 'center' });
            doc.text(`عدد السجلات: ${registry.length}`, doc.internal.pageSize.getWidth() / 2, 27, { align: 'center' });
            
            // إعداد البيانات
            const headers = ['م', 'التاريخ', 'نوع التدريب', 'المصنع', 'الكود', 'الاسم', 'الوظيفة', 'الإدارة', 'موضوع المحاضرة', 'اسم المحاضر', 'وقت البدء', 'وقت الانتهاء', 'إجمالي الساعات'];
            const rows = registry.map((record, index) => [
                index + 1,
                record.date ? Utils.formatDate(record.date) : '',
                record.trainingType || 'داخلي',
                (record.factoryName || record.factory || '').substring(0, 15),
                record.employeeCode || '',
                (record.employeeName || '').substring(0, 20),
                (record.position || '').substring(0, 15),
                (record.department || '').substring(0, 15),
                (record.topic || '').substring(0, 25),
                (record.trainer || '').substring(0, 15),
                record.startTime || '',
                record.endTime || '',
                (record.totalHours || '0') + ' ساعة'
            ]);
            
            // إضافة الجدول
            if (typeof doc.autoTable !== 'undefined') {
                doc.autoTable({
                    head: [headers],
                    body: rows,
                    startY: 35,
                    styles: { 
                        fontSize: 7, 
                        cellPadding: 1.5, 
                        halign: 'center',
                        font: 'Arial'
                    },
                    headStyles: { 
                        fillColor: [59, 130, 246], 
                        textColor: 255, 
                        fontStyle: 'bold',
                        fontSize: 7
                    },
                    alternateRowStyles: { fillColor: [245, 247, 250] },
                    margin: { top: 35, right: 10, bottom: 10, left: 10 },
                    tableWidth: 'wrap'
                });
            } else {
                // Fallback: إضافة البيانات كـ text
                let yPos = 35;
                rows.forEach((row, index) => {
                    if (yPos > doc.internal.pageSize.getHeight() - 20) {
                        doc.addPage();
                        yPos = 20;
                    }
                    doc.setFontSize(7);
                    doc.text(row.join(' | '), 10, yPos);
                    yPos += 7;
                });
            }
            
            const fileName = `سجل_التدريب_للموظفين_${new Date().toISOString().split('T')[0]}.pdf`;
            doc.save(fileName);
            
            Loading.hide();
            Notification.success(`تم تصدير ${registry.length} سجل إلى PDF بنجاح`);
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في تصدير PDF:', error);
            Notification.error('فشل تصدير PDF: ' + (error.message || 'خطأ غير معروف'));
        }
    },
    
    /**
     * عرض نافذة استيراد Excel
     */
    showImportAttendanceExcelModal() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px;">
                <div class="modal-header">
                    <h2 class="modal-title"><i class="fas fa-file-import ml-2"></i>استيراد سجل التدريب من ملف Excel</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body space-y-4">
                    <div class="bg-blue-50 border border-blue-200 rounded p-4">
                        <p class="text-sm text-blue-800 mb-2"><strong>تعليمات الاستيراد:</strong></p>
                        <p class="text-sm text-blue-700">يجب أن يحتوي ملف Excel على الأعمدة التالية:</p>
                        <ul class="text-sm text-blue-700 list-disc mr-6 mt-2 space-y-1">
                            <li>التاريخ / Date</li>
                            <li>نوع التدريب / Training Type</li>
                            <li>المصنع / Factory</li>
                            <li>الكود / Employee Code</li>
                            <li>الاسم / Employee Name</li>
                            <li>الوظيفة / Position</li>
                            <li>الإدارة / Department</li>
                            <li>موضوع المحاضرة / Topic</li>
                            <li>اسم المحاضر / Trainer</li>
                            <li>وقت البدء / Start Time</li>
                            <li>وقت الانتهاء / End Time</li>
                            <li>إجمالي ساعات التدريب / Total Hours</li>
                        </ul>
                    </div>
                    <div>
                        <label class="block text-sm font-semibold text-gray-700 mb-2">
                            <i class="fas fa-file-excel ml-2"></i>
                            اختر ملف Excel (.xlsx, .xls)
                        </label>
                        <input type="file" id="attendance-excel-file-input" accept=".xlsx,.xls" class="form-input">
                    </div>
                    <div id="attendance-import-preview" class="hidden">
                        <h3 class="text-sm font-semibold mb-2">معاينة البيانات (أول 5 صفوف):</h3>
                        <div class="max-h-60 overflow-auto border rounded">
                            <table class="data-table text-xs">
                                <thead id="attendance-preview-head"></thead>
                                <tbody id="attendance-preview-body"></tbody>
                            </table>
                        </div>
                        <p id="attendance-preview-count" class="text-sm text-gray-600 mt-2"></p>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                    <button id="attendance-import-confirm-btn" class="btn-primary" disabled>
                        <i class="fas fa-upload ml-2"></i>استيراد البيانات
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const fileInput = modal.querySelector('#attendance-excel-file-input');
        const confirmBtn = modal.querySelector('#attendance-import-confirm-btn');
        const previewContainer = modal.querySelector('#attendance-import-preview');
        const previewHead = modal.querySelector('#attendance-preview-head');
        const previewBody = modal.querySelector('#attendance-preview-body');
        const previewCount = modal.querySelector('#attendance-preview-count');

        let importedRows = [];

        const resetPreview = () => {
            importedRows = [];
            if (previewContainer) previewContainer.classList.add('hidden');
            if (previewHead) previewHead.innerHTML = '';
            if (previewBody) previewBody.innerHTML = '';
            if (previewCount) previewCount.textContent = '';
            if (confirmBtn) confirmBtn.disabled = true;
        };

        modal.addEventListener('click', (event) => {
            if (event.target === modal) {
                modal.remove();
            }
        });

        const handleFileChange = async (event) => {
            const file = event.target.files?.[0];
            resetPreview();
            if (!file) return;

            if (typeof XLSX === 'undefined') {
                Notification.error('مكتبة Excel غير متوفرة. يرجى التأكد من تحميل المكتبة.');
                return;
            }

            try {
                Loading.show('جاري قراءة الملف...');
                const data = await file.arrayBuffer();
                const workbook = XLSX.read(data, { type: 'array' });
                const sheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[sheetName];
                const jsonData = XLSX.utils.sheet_to_json(worksheet);

                if (jsonData.length === 0) {
                    Notification.error('الملف فارغ أو لا يحتوي على بيانات');
                    Loading.hide();
                    return;
                }

                importedRows = jsonData;

                // عرض المعاينة
                if (jsonData.length > 0) {
                    const headers = Object.keys(jsonData[0]);
                    previewHead.innerHTML = `<tr>${headers.map(h => `<th class="px-2 py-1">${Utils.escapeHTML(h)}</th>`).join('')}</tr>`;
                    previewBody.innerHTML = jsonData.slice(0, 5).map(row =>
                        `<tr>${headers.map(h => `<td class="px-2 py-1">${Utils.escapeHTML(String(row[h] || ''))}</td>`).join('')}</tr>`
                    ).join('');
                    previewCount.textContent = `إجمالي الصفوف: ${jsonData.length}`;
                    previewContainer.classList.remove('hidden');
                    confirmBtn.disabled = false;
                }

                Loading.hide();
            } catch (error) {
                Loading.hide();
                Utils.safeError('فشل قراءة ملف Excel:', error);
                Notification.error('فشل قراءة الملف: ' + (error.message || 'خطأ غير معروف'));
            }
        };

        if (fileInput) {
            fileInput.addEventListener('change', handleFileChange);
        }

        confirmBtn?.addEventListener('click', async () => {
            if (importedRows.length === 0) {
                Notification.warning('يرجى اختيار ملف يحتوي على بيانات قبل الاستيراد.');
                return;
            }
            await this.importAttendanceRegistryFromExcel(importedRows, modal);
        });
    },
    
    /**
     * استيراد البيانات من Excel إلى سجل التدريب
     */
    async importAttendanceRegistryFromExcel(rows, modal) {
        if (!rows || rows.length === 0) {
            Notification.error('لا توجد بيانات للاستيراد');
            return;
        }

        try {
            Loading.show('جاري استيراد البيانات...');
            this.ensureData();
            
            if (!Array.isArray(AppState.appData.trainingAttendance)) {
                AppState.appData.trainingAttendance = [];
            }
            
            let imported = 0;
            let updated = 0;
            let errors = 0;

            const columnMap = {
                date: ['التاريخ', 'Date', 'date', 'تاريخ'],
                trainingType: ['نوع التدريب', 'Training Type', 'trainingType', 'نوع'],
                factory: ['المصنع', 'Factory', 'factory', 'المصنع'],
                employeeCode: ['الكود', 'Employee Code', 'employeeCode', 'الكود', 'كود'],
                employeeName: ['الاسم', 'Employee Name', 'employeeName', 'الاسم', 'اسم'],
                position: ['الوظيفة', 'Position', 'position', 'الوظيفة'],
                department: ['الإدارة', 'Department', 'department', 'الإدارة'],
                topic: ['موضوع المحاضرة', 'Topic', 'topic', 'الموضوع'],
                trainer: ['اسم المحاضر', 'Trainer', 'trainer', 'المحاضر'],
                startTime: ['وقت البدء', 'Start Time', 'startTime', 'بدء'],
                endTime: ['وقت الانتهاء', 'End Time', 'endTime', 'انتهاء'],
                totalHours: ['إجمالي ساعات التدريب', 'Total Hours', 'totalHours', 'الساعات', 'ساعات']
            };

            const findColumn = (row, possibleNames) => {
                for (const key in row) {
                    const normalizedKey = String(key).trim();
                    for (const name of possibleNames) {
                        if (normalizedKey === name || normalizedKey.toLowerCase() === name.toLowerCase()) {
                            return row[key];
                        }
                    }
                }
                return null;
            };

            const parseDate = (dateValue) => {
                if (!dateValue) return null;
                if (dateValue instanceof Date) return dateValue.toISOString();
                if (typeof dateValue === 'string') {
                    const date = new Date(dateValue);
                    if (!isNaN(date.getTime())) return date.toISOString();
                }
                if (typeof dateValue === 'number') {
                    const excelEpoch = new Date(1899, 11, 30);
                    const date = new Date(excelEpoch.getTime() + dateValue * 24 * 60 * 60 * 1000);
                    if (!isNaN(date.getTime())) return date.toISOString();
                }
                return null;
            };

            for (const row of rows) {
                try {
                    const date = parseDate(findColumn(row, columnMap.date));
                    const trainingType = findColumn(row, columnMap.trainingType) || 'داخلي';
                    const factory = findColumn(row, columnMap.factory) || '';
                    const employeeCode = findColumn(row, columnMap.employeeCode) || '';
                    const employeeName = findColumn(row, columnMap.employeeName) || '';
                    
                    if (!employeeCode || !employeeName) {
                        errors++;
                        continue;
                    }
                    
                    // البحث عن سجل موجود
                    const existingIndex = AppState.appData.trainingAttendance.findIndex(r => 
                        r.employeeCode === employeeCode &&
                        r.date === date &&
                        r.topic === findColumn(row, columnMap.topic)
                    );
                    
                    const record = {
                        id: existingIndex >= 0 ? AppState.appData.trainingAttendance[existingIndex].id : Utils.generateId('ATT'),
                        trainingId: null,
                        date: date || new Date().toISOString(),
                        trainingType: trainingType,
                        factory: factory,
                        factoryName: factory,
                        employeeCode: employeeCode,
                        employeeName: employeeName,
                        position: findColumn(row, columnMap.position) || '',
                        department: findColumn(row, columnMap.department) || '',
                        topic: findColumn(row, columnMap.topic) || '',
                        trainer: findColumn(row, columnMap.trainer) || '',
                        startTime: findColumn(row, columnMap.startTime) || '',
                        endTime: findColumn(row, columnMap.endTime) || '',
                        totalHours: findColumn(row, columnMap.totalHours) || this.calculateTrainingHours(
                            findColumn(row, columnMap.startTime),
                            findColumn(row, columnMap.endTime)
                        ),
                        createdAt: existingIndex >= 0 ? AppState.appData.trainingAttendance[existingIndex].createdAt : new Date().toISOString(),
                        updatedAt: new Date().toISOString()
                    };
                    
                    if (existingIndex >= 0) {
                        AppState.appData.trainingAttendance[existingIndex] = record;
                        updated++;
                    } else {
                        AppState.appData.trainingAttendance.push(record);
                        imported++;
                    }
                } catch (error) {
                    errors++;
                    Utils.safeError('خطأ في معالجة صف:', error);
                }
            }

            // حفظ البيانات
            if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                await window.DataManager.save();
            }

            // تحديث الواجهة
            this.loadAttendanceRegistry();

            Loading.hide();
            if (modal && modal.parentNode) {
                modal.remove();
            }

            // رسالة النجاح
            const successMessage = `تم الاستيراد بنجاح!\n` +
                `- تم إضافة: ${imported} سجل\n` +
                `- تم تحديث: ${updated} سجل` +
                (errors > 0 ? `\n- تم تخطي: ${errors} صف بسبب أخطاء` : '');
            
            Notification.success(successMessage);
            
            // تحذير إذا كان هناك أخطاء كثيرة
            if (errors > 0 && errors > rows.length * 0.5) {
                Notification.warning('تم تخطي أكثر من 50% من الصفوف. يرجى التحقق من صحة البيانات في ملف Excel.');
            }
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في استيراد البيانات:', error);
            Notification.error('حدث خطأ أثناء الاستيراد: ' + (error.message || 'خطأ غير معروف'));
            if (modal && modal.parentNode) {
                modal.remove();
            }
        }
    }
};
// Export module to global scope
if (typeof window !== 'undefined') {
    window.Training = Training;
}