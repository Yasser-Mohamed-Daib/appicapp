/**
 * Dashboard Module - موديول لوحة التحكم
 * تم استخراجه من app-modules.js لتحسين الأداء
 */

// ===== Dashboard Module =====
const Dashboard = {
    /**
     * تحميل لوحة التحكم
     */
    load() {
        this.updateKPIs();
        this.loadRecentActivities();
        this.loadUserTasksWidget();
        this.updateStats();
        this.loadReportsWidget();
        this.loadEmployeeReportWidget();
    },

    /**
     * تحميل قسم التقارير في Dashboard
     */
    loadReportsWidget() {
        const container = document.getElementById('dashboard-reports-widget');
        if (!container) return;

        const data = AppState.appData;
        // استخدام سجل الحوادث للحصول على العدد الدقيق لإجمالي الحوادث
        const registryData = (data.incidentsRegistry || []);
        const incidentsCount = (registryData && registryData.length > 0) 
            ? registryData.length 
            : (data.incidents || []).length;
        
        const stats = {
            incidents: incidentsCount,
            training: (data.training || []).length,
            ptw: (data.ptw || []).length,
            violations: (data.violations || []).length
        };
        const clinicMedications = data.clinicMedications || data.clinicInventory || [];
        const today = new Date();
        const expiringMedications = clinicMedications
            .filter((med) => {
                if (!med || !med.expiryDate) return false;
                const expiry = new Date(med.expiryDate);
                if (Number.isNaN(expiry.getTime())) return false;
                const diffDays = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
                return diffDays <= 30;
            })
            .sort((a, b) => {
                const aDate = new Date(a.expiryDate || 0);
                const bDate = new Date(b.expiryDate || 0);
                return aDate - bDate;
            });

        container.innerHTML = `
            <div class="content-card">
                <div class="card-header">
                    <h2 class="card-title">
                        <i class="fas fa-chart-bar ml-2"></i>
                        التقارير والإحصائيات
                    </h2>
                </div>
                <div class="card-body">
                    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                        <div class="text-center p-4 bg-red-50 rounded-lg">
                            <div class="text-3xl font-bold text-red-600 mb-2">${stats.incidents}</div>
                            <div class="text-sm text-gray-600">إجمالي الحوادث</div>
                        </div>
                        <div class="text-center p-4 bg-blue-50 rounded-lg">
                            <div class="text-3xl font-bold text-blue-600 mb-2">${stats.training}</div>
                            <div class="text-sm text-gray-600">برامج التدريب</div>
                        </div>
                        <div class="text-center p-4 bg-green-50 rounded-lg">
                            <div class="text-3xl font-bold text-green-600 mb-2">${stats.ptw}</div>
                            <div class="text-sm text-gray-600">تصاريح العمل</div>
                        </div>
                        <div class="text-center p-4 bg-yellow-50 rounded-lg">
                            <div class="text-3xl font-bold text-yellow-600 mb-2">${stats.violations}</div>
                            <div class="text-sm text-gray-600">المخالفات</div>
                        </div>
                        <div class="text-center p-4 bg-purple-50 rounded-lg">
                            <div class="text-3xl font-bold text-purple-600 mb-2">${expiringMedications.length}</div>
                            <div class="text-sm text-gray-600">أدوية تحتاج متابعة</div>
                        </div>
                    </div>
                    <div class="border-t pt-4">
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <button onclick="Reports.generateAndExport('incidents')" class="btn-secondary">
                                <i class="fas fa-file-pdf ml-2"></i>تقرير الحوادث
                            </button>
                            <button onclick="Reports.generateAndExport('training')" class="btn-secondary">
                                <i class="fas fa-file-pdf ml-2"></i>تقرير التدريب
                            </button>
                            <button onclick="Reports.generateAndExport('full')" class="btn-primary">
                                <i class="fas fa-file-pdf ml-2"></i>تقرير شامل
                            </button>
                        </div>
                    </div>
                    <div class="mt-6 border-t pt-4">
                        <h3 class="text-base font-semibold text-gray-800 mb-3 flex items-center gap-2">
                            <i class="fas fa-pills text-purple-500"></i>
                            تنبيهات صلاحية الأدوية
                        </h3>
                        ${expiringMedications.length === 0 ? `
                            <p class="text-sm text-gray-500">لا توجد أدوية منتهية أو قريبة الانتهاء خلال 30 يوماً.</p>
                        ` : `
                            <div class="space-y-2">
                                ${expiringMedications.slice(0, 5).map((med) => {
            const expiry = med.expiryDate ? new Date(med.expiryDate) : null;
            const diff = expiry ? Math.ceil((expiry - today) / (1000 * 60 * 60 * 24)) : null;
            const statusText = diff !== null
                ? (diff < 0 ? 'منتهية الصلاحية' : `يتبقى ${diff} يوم`)
                : 'تاريخ غير محدد';
            const badgeClass = diff !== null
                ? (diff < 0 ? 'badge-danger' : diff <= 30 ? 'badge-warning' : 'badge-success')
                : 'badge-secondary';
            return `
                                        <div class="flex items-center justify-between bg-purple-50 border border-purple-100 rounded px-3 py-2">
                                            <div>
                                                <div class="text-sm font-medium text-gray-800">${Utils.escapeHTML(med.name || '')}</div>
                                                <div class="text-xs text-gray-500">${med.expiryDate ? Utils.formatDate(med.expiryDate) : '—'}</div>
                                            </div>
                                            <span class="badge ${badgeClass}">${statusText}</span>
                                        </div>
                                    `;
        }).join('')}
                                ${expiringMedications.length > 5
                ? `<p class="text-xs text-gray-500">ويوجد ${expiringMedications.length - 5} أدوية أخرى تتطلب المتابعة.</p>`
                : ''}
                            </div>
                        `}
                    </div>
                </div>
            </div>
        `;
    },

    /**
     * تحميل قسم تقرير الموظف
     */
    loadEmployeeReportWidget() {
        const container = document.getElementById('employee-report-widget');
        if (!container) return;

        container.innerHTML = `
            <div class="content-card">
                <div class="card-header">
                    <h2 class="card-title">
                        <i class="fas fa-user-search ml-2"></i>
                        البحث بكود الموظف - تقرير شامل
                    </h2>
                </div>
                <div class="card-body">
                    <div class="mb-6">
                        <div class="flex items-center gap-4 mb-4">
                            <div class="flex-1">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-id-card ml-2"></i>
                                    الكود الوظيفي
                                </label>
                                <div class="relative">
                                    <input type="text" id="employee-code-search" class="form-input" 
                                        placeholder="أدخل الكود الوظيفي للموظف">
                                    <button id="search-employee-btn" class="absolute left-3 top-1/2 transform -translate-y-1/2 btn-primary">
                                        <i class="fas fa-search"></i>
                                    </button>
                                </div>
                            </div>
                            <div class="mt-6">
                                <button id="export-employee-report-btn" class="btn-success" disabled>
                                    <i class="fas fa-file-pdf ml-2"></i>تصدير التقرير PDF
                                </button>
                            </div>
                        </div>
                    </div>
                    <div id="employee-report-content" class="hidden">
                        <div id="employee-report-data"></div>
                    </div>
                </div>
            </div>
        `;

        const searchBtn = document.getElementById('search-employee-btn');
        const exportBtn = document.getElementById('export-employee-report-btn');
        const searchInput = document.getElementById('employee-code-search');

        if (searchBtn) {
            searchBtn.addEventListener('click', () => {
                const code = searchInput?.value.trim();
                if (code) {
                    this.generateEmployeeReport(code);
                } else {
                    Notification.warning('يرجى إدخال الكود الوظيفي');
                }
            });
        }

        if (searchInput) {
            searchInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    const code = searchInput.value.trim();
                    if (code) {
                        this.generateEmployeeReport(code);
                    }
                }
            });
        }

        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                const code = searchInput?.value.trim();
                if (code) {
                    this.exportEmployeeReportPDF(code);
                }
            });
        }
    },

    /**
     * توليد تقرير شامل للموظف
     */
    generateEmployeeReport(employeeCode) {
        const data = AppState.appData;
        // البحث بكود الموظ مع تحسين البحث
        let employee = null;
        const employees = data.employees || [];

        // البحث الدقيق أولاً
        employee = employees.find(emp =>
            emp.employeeNumber === employeeCode ||
            emp.sapId === employeeCode ||
            emp.id === employeeCode
        );

        // إذا لم يتم العثور، البحث الجزئي (يحتوي على)
        if (!employee) {
            employee = employees.find(emp => {
                const code = String(emp.employeeNumber || emp.sapId || emp.id || '').trim();
                const searchCode = String(employeeCode).trim();
                return code.includes(searchCode) || searchCode.includes(code);
            });
        }

        // إذا لم يتم العثور، البحث بالاسم (إذا كان الكود يحتوي على اسم)
        if (!employee && employeeCode.length > 3) {
            employee = employees.find(emp => {
                const name = String(emp.name || '').toLowerCase().trim();
                const searchTerm = String(employeeCode).toLowerCase().trim();
                return name.includes(searchTerm) || searchTerm.includes(name);
            });
        }

        if (!employee) {
            Notification.error('لم يتم العثور على الموظف بهذا الكود');
            const contentContainer = document.getElementById('employee-report-content');
            if (contentContainer) contentContainer.classList.add('hidden');
            return;
        }

        // دوال مساعدة للبحث بالاسم مع التأكد من نوع القيمة
        const employeeFullName = String(employee.name || '').trim();
        const employeeFirstName = employeeFullName.split(' ')[0]?.toLowerCase() || '';

        const matchesEmployeeName = (value) => {
            if (!employeeFirstName) return false;
            if (value === undefined || value === null) return false;

            let candidateName = '';
            if (typeof value === 'string') {
                candidateName = value;
            } else if (typeof value === 'object') {
                if (value.name) {
                    candidateName = value.name;
                } else if (value.label) {
                    candidateName = value.label;
                } else if (value.displayName) {
                    candidateName = value.displayName;
                } else {
                    candidateName = JSON.stringify(value);
                }
            } else {
                candidateName = String(value);
            }

            candidateName = String(candidateName).toLowerCase();
            return candidateName.includes(employeeFirstName);
        };

        // البحث عن جميع السجلات المتعلقة بالموظف
        const violations = (data.violations || []).filter(v =>
            v.employeeCode === employeeCode ||
            v.employeeNumber === employeeCode ||
            matchesEmployeeName(v.employeeName)
        );

        const sickLeave = (data.sickLeave || []).filter(s =>
            s.employeeCode === employeeCode ||
            s.employeeNumber === employeeCode ||
            matchesEmployeeName(s.employeeName)
        );

        const training = (data.training || []).filter(t => {
            if (t.participants && Array.isArray(t.participants)) {
                return t.participants.some(p =>
                    p.employeeCode === employeeCode ||
                    p.code === employeeCode ||
                    matchesEmployeeName(p.name)
                );
            }
            return false;
        });

        const ppe = (data.ppe || []).filter(p =>
            p.employeeCode === employeeCode ||
            p.employeeNumber === employeeCode ||
            matchesEmployeeName(p.employeeName)
        );

        const behaviorMonitoring = (data.behaviorMonitoring || []).filter(b =>
            b.employeeId === employeeCode ||
            b.employeeCode === employeeCode ||
            matchesEmployeeName(b.employeeName)
        );

        const clinicVisits = (data.clinicVisits || []).filter(c =>
            c.employeeCode === employeeCode ||
            c.employeeNumber === employeeCode ||
            matchesEmployeeName(c.employeeName)
        );

        const incidents = (data.incidents || []).filter(i =>
            i.employeeCode === employeeCode ||
            i.employeeNumber === employeeCode ||
            matchesEmployeeName(i.employeeName)
        );

        const reportContainer = document.getElementById('employee-report-data');
        const contentContainer = document.getElementById('employee-report-content');
        const exportBtn = document.getElementById('export-employee-report-btn');

        reportContainer.innerHTML = `
            <div class="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6">
                <div class="flex items-center justify-between mb-4">
                    <div>
                        <h3 class="text-xl font-bold text-gray-800 mb-2">
                            <i class="fas fa-user ml-2"></i>
                            ${Utils.escapeHTML(employee.name || '')}
                        </h3>
                        <p class="text-gray-600">
                            <i class="fas fa-id-card ml-2"></i>
                            الكود الوظيفي: <strong>${Utils.escapeHTML(employee.employeeNumber || employee.sapId || employeeCode)}</strong>
                        </p>
                        ${employee.department ? `<p class="text-gray-600 mt-1"><i class="fas fa-building ml-2"></i>القسم: ${Utils.escapeHTML(employee.department)}</p>` : ''}
                        ${employee.position ? `<p class="text-gray-600 mt-1"><i class="fas fa-briefcase ml-2"></i>المنصب: ${Utils.escapeHTML(employee.position)}</p>` : ''}
                    </div>
                    ${employee.photo ? `<img src="${employee.photo}" alt="صورة الموظف" class="w-24 h-24 rounded-full object-cover border-2 border-blue-500">` : ''}
                </div>
            </div>
            
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div class="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
                    <div class="text-3xl font-bold text-red-600 mb-2">${violations.length}</div>
                    <div class="text-sm text-gray-700 font-semibold">المخالفات</div>
                </div>
                <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
                    <div class="text-3xl font-bold text-blue-600 mb-2">${sickLeave.length}</div>
                    <div class="text-sm text-gray-700 font-semibold">الإجازات المرضية</div>
                </div>
                <div class="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
                    <div class="text-3xl font-bold text-green-600 mb-2">${training.length}</div>
                    <div class="text-sm text-gray-700 font-semibold">برامج التدريب</div>
                </div>
                <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-center">
                    <div class="text-3xl font-bold text-yellow-600 mb-2">${ppe.length}</div>
                    <div class="text-sm text-gray-700 font-semibold">مهمات الوقاية</div>
                </div>
                <div class="bg-purple-50 border border-purple-200 rounded-lg p-4 text-center">
                    <div class="text-3xl font-bold text-purple-600 mb-2">${behaviorMonitoring.length}</div>
                    <div class="text-sm text-gray-700 font-semibold">مراقبة السلوكيات</div>
                </div>
                <div class="bg-pink-50 border border-pink-200 rounded-lg p-4 text-center">
                    <div class="text-3xl font-bold text-pink-600 mb-2">${clinicVisits.length}</div>
                    <div class="text-sm text-gray-700 font-semibold">التردد على العيادة</div>
                </div>
                <div class="bg-orange-50 border border-orange-200 rounded-lg p-4 text-center">
                    <div class="text-3xl font-bold text-orange-600 mb-2">${incidents.length}</div>
                    <div class="text-sm text-gray-700 font-semibold">الحوادث</div>
                </div>
            </div>
            
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                ${violations.length > 0 ? `
                    <div class="content-card">
                        <div class="card-header">
                            <h3 class="card-title"><i class="fas fa-exclamation-circle ml-2"></i>المخالفات (${violations.length})</h3>
                        </div>
                        <div class="card-body">
                            <div class="space-y-3">
                                ${violations.slice(0, 5).map(v => `
                                    <div class="border rounded p-3">
                                        <div class="flex items-center justify-between mb-2">
                                            <span class="font-semibold">${Utils.escapeHTML(v.violationType || '')}</span>
                                            <span class="badge badge-${v.severity === 'عالية' ? 'danger' : 'warning'}">${v.severity || ''}</span>
                                        </div>
                                        <p class="text-sm text-gray-600">${Utils.escapeHTML((v.actionTaken || '').substring(0, 100))}</p>
                                        <p class="text-xs text-gray-500 mt-2">${v.violationDate ? Utils.formatDate(v.violationDate) : ''}</p>
                                    </div>
                                `).join('')}
                                ${violations.length > 5 ? `<p class="text-sm text-gray-500 text-center mt-2">و ${violations.length - 5} مخالفات أخرى...</p>` : ''}
                            </div>
                        </div>
                    </div>
                ` : ''}
                
                ${sickLeave.length > 0 ? `
                    <div class="content-card">
                        <div class="card-header">
                            <h3 class="card-title"><i class="fas fa-calendar-times ml-2"></i>الإجازات المرضية (${sickLeave.length})</h3>
                        </div>
                        <div class="card-body">
                            <div class="space-y-3">
                                ${sickLeave.slice(0, 5).map(s => `
                                    <div class="border rounded p-3">
                                        <div class="flex items-center justify-between mb-2">
                                            <span class="font-semibold">من ${s.startDate ? Utils.formatDate(s.startDate) : ''} إلى ${s.endDate ? Utils.formatDate(s.endDate) : ''}</span>
                                        </div>
                                        <p class="text-sm text-gray-600">${Utils.escapeHTML(s.reason || '')}</p>
                                        ${s.medicalNotes ? `<p class="text-xs text-gray-500 mt-2">${Utils.escapeHTML(s.medicalNotes)}</p>` : ''}
                                    </div>
                                `).join('')}
                                ${sickLeave.length > 5 ? `<p class="text-sm text-gray-500 text-center mt-2">و ${sickLeave.length - 5} إجازة أخرى...</p>` : ''}
                            </div>
                        </div>
                    </div>
                ` : ''}
                
                ${training.length > 0 ? `
                    <div class="content-card">
                        <div class="card-header">
                            <h3 class="card-title"><i class="fas fa-graduation-cap ml-2"></i>برامج التدريب (${training.length})</h3>
                        </div>
                        <div class="card-body">
                            <div class="space-y-3">
                                ${training.slice(0, 5).map(t => `
                                    <div class="border rounded p-3">
                                        <div class="flex items-center justify-between mb-2">
                                            <span class="font-semibold">${Utils.escapeHTML(t.name || '')}</span>
                                            <span class="badge badge-${t.status === 'مكتمل' ? 'success' : 'warning'}">${t.status || ''}</span>
                                        </div>
                                        <p class="text-sm text-gray-600">المدرب: ${Utils.escapeHTML(t.trainer || '')}</p>
                                        <p class="text-xs text-gray-500 mt-2">${t.startDate ? Utils.formatDate(t.startDate) : ''}</p>
                                    </div>
                                `).join('')}
                                ${training.length > 5 ? `<p class="text-sm text-gray-500 text-center mt-2">و ${training.length - 5} برنامج آخر...</p>` : ''}
                            </div>
                        </div>
                    </div>
                ` : ''}
                
                ${ppe.length > 0 ? `
                    <div class="content-card">
                        <div class="card-header">
                            <h3 class="card-title"><i class="fas fa-hard-hat ml-2"></i>مهمات الوقاية (${ppe.length})</h3>
                        </div>
                        <div class="card-body">
                            <div class="space-y-3">
                                ${ppe.slice(0, 5).map(p => `
                                    <div class="border rounded p-3">
                                        <div class="flex items-center justify-between mb-2">
                                            <span class="font-semibold">${Utils.escapeHTML(p.equipmentType || '')}</span>
                                            <span class="badge badge-success">${p.receiptNumber || p.id}</span>
                                        </div>
                                        <p class="text-sm text-gray-600">الكمية: ${p.quantity || 0}</p>
                                        <p class="text-xs text-gray-500 mt-2">تاريخ الاستلام: ${p.receiptDate ? Utils.formatDate(p.receiptDate) : ''}</p>
                                    </div>
                                `).join('')}
                                ${ppe.length > 5 ? `<p class="text-sm text-gray-500 text-center mt-2">و ${ppe.length - 5} استلام آخر...</p>` : ''}
                            </div>
                        </div>
                    </div>
                ` : ''}
                
                ${behaviorMonitoring.length > 0 ? `
                    <div class="content-card">
                        <div class="card-header">
                            <h3 class="card-title"><i class="fas fa-user-check ml-2"></i>مراقبة السلوكيات (${behaviorMonitoring.length})</h3>
                        </div>
                        <div class="card-body">
                            <div class="space-y-3">
                                ${behaviorMonitoring.slice(0, 5).map(b => `
                                    <div class="border rounded p-3">
                                        <div class="flex items-center justify-between mb-2">
                                            <span class="font-semibold">${Utils.escapeHTML(b.behaviorType || '')}</span>
                                            <span class="badge badge-${b.rating >= 4 ? 'success' : b.rating >= 3 ? 'warning' : 'danger'}">${b.rating || 0}/5</span>
                                        </div>
                                        <p class="text-sm text-gray-600">${Utils.escapeHTML((b.description || '').substring(0, 100))}</p>
                                        <p class="text-xs text-gray-500 mt-2">${b.date ? Utils.formatDate(b.date) : ''}</p>
                                    </div>
                                `).join('')}
                                ${behaviorMonitoring.length > 5 ? `<p class="text-sm text-gray-500 text-center mt-2">و ${behaviorMonitoring.length - 5} تسجيل آخر...</p>` : ''}
                            </div>
                        </div>
                    </div>
                ` : ''}
                
                ${clinicVisits.length > 0 ? `
                    <div class="content-card">
                        <div class="card-header">
                            <h3 class="card-title"><i class="fas fa-hospital ml-2"></i>التردد على العيادة (${clinicVisits.length})</h3>
                        </div>
                        <div class="card-body">
                            <div class="space-y-3">
                                ${clinicVisits.slice(0, 5).map(c => `
                                    <div class="border rounded p-3">
                                        <div class="flex items-center justify-between mb-2">
                                            <span class="font-semibold">${Utils.escapeHTML(c.reason || 'زيارة عادية')}</span>
                                        </div>
                                        ${c.diagnosis ? `<p class="text-sm text-gray-600">التشخيص: ${Utils.escapeHTML(c.diagnosis)}</p>` : ''}
                                        ${c.treatment ? `<p class="text-sm text-gray-600">العلاج: ${Utils.escapeHTML(c.treatment)}</p>` : ''}
                                        <p class="text-xs text-gray-500 mt-2">${c.visitDate ? Utils.formatDate(c.visitDate) : ''}</p>
                                    </div>
                                `).join('')}
                                ${clinicVisits.length > 5 ? `<p class="text-sm text-gray-500 text-center mt-2">و ${clinicVisits.length - 5} زيارة أخرى...</p>` : ''}
                            </div>
                        </div>
                    </div>
                ` : ''}
            </div>
        `;

        contentContainer.classList.remove('hidden');
        if (exportBtn) exportBtn.disabled = false;

        // حفظ بيانات التقرير للتصدير
        window.currentEmployeeReport = {
            employee,
            employeeCode,
            violations,
            sickLeave,
            training,
            ppe,
            behaviorMonitoring,
            clinicVisits,
            incidents
        };
    },

    /**
     * تصدير تقرير الموظف كـ PDF
     */
    async exportEmployeeReportPDF(employeeCode) {
        if (!window.currentEmployeeReport || window.currentEmployeeReport.employeeCode !== employeeCode) {
            this.generateEmployeeReport(employeeCode);
            await new Promise(resolve => setTimeout(resolve, 500));
        }

        const report = window.currentEmployeeReport;
        if (!report) {
            Notification.error('لا توجد بيانات تقرير');
            return;
        }

        try {
            Loading.show();

            const formCode = `EMP-REPORT-${employeeCode}-${new Date().toISOString().slice(0, 10)}`;
            const formTitle = `تقرير شامل للموظ: ${report.employee.name || ''}`;

            let content = `
                <table style="margin-bottom: 30px;">
                    <tr><th>الاسم</th><td>${Utils.escapeHTML(report.employee.name || '')}</td></tr>
                    <tr><th>الكود الوظيي</th><td>${Utils.escapeHTML(report.employee.employeeNumber || report.employee.sapId || employeeCode)}</td></tr>
                    ${report.employee.department ? `<tr><th>القسم</th><td>${Utils.escapeHTML(report.employee.department)}</td></tr>` : ''}
                    ${report.employee.position ? `<tr><th>المنصب</th><td>${Utils.escapeHTML(report.employee.position)}</td></tr>` : ''}
                </table>
                
                <div class="section-title">ملخص الإحصائيات</div>
                <table>
                    <tr><th>المخالفات</th><td>${report.violations.length}</td></tr>
                    <tr><th>الإجازات المرضية</th><td>${report.sickLeave.length}</td></tr>
                    <tr><th>برامج التدريب</th><td>${report.training.length}</td></tr>
                    <tr><th>مهمات الوقاية</th><td>${report.ppe.length}</td></tr>
                    <tr><th>مراقبة السلوكيات</th><td>${report.behaviorMonitoring.length}</td></tr>
                    <tr><th>التردد على العيادة</th><td>${report.clinicVisits.length}</td></tr>
                    <tr><th>الحوادث</th><td>${report.incidents.length}</td></tr>
                </table>
            `;

            if (report.violations.length > 0) {
                content += `
                    <div class="section-title">المخالفات (${report.violations.length})</div>
                    <table>
                        <tr>
                            <th>النوع</th>
                            <th>التاريخ</th>
                            <th>الشدة</th>
                            <th>الإجراء المتخذ</th>
                            <th>الحالة</th>
                        </tr>
                        ${report.violations.map(v => `
                            <tr>
                                <td>${Utils.escapeHTML(v.violationType || '')}</td>
                                <td>${v.violationDate ? Utils.formatDate(v.violationDate) : ''}</td>
                                <td>${Utils.escapeHTML(v.severity || '')}</td>
                                <td>${Utils.escapeHTML(v.actionTaken || '')}</td>
                                <td>${Utils.escapeHTML(v.status || '')}</td>
                            </tr>
                        `).join('')}
                    </table>
                `;
            }

            if (report.sickLeave.length > 0) {
                content += `
                    <div class="section-title">الإجازات المرضية (${report.sickLeave.length})</div>
                    <table>
                        <tr>
                            <th>من تاريخ</th>
                            <th>إلى تاريخ</th>
                            <th>السبب</th>
                            <th>الملاحظات الطبية</th>
                        </tr>
                        ${report.sickLeave.map(s => `
                            <tr>
                                <td>${s.startDate ? Utils.formatDate(s.startDate) : ''}</td>
                                <td>${s.endDate ? Utils.formatDate(s.endDate) : ''}</td>
                                <td>${Utils.escapeHTML(s.reason || '')}</td>
                                <td>${Utils.escapeHTML(s.medicalNotes || '')}</td>
                            </tr>
                        `).join('')}
                    </table>
                `;
            }

            if (report.training.length > 0) {
                content += `
                    <div class="section-title">برامج التدريب (${report.training.length})</div>
                    <table>
                        <tr>
                            <th>اسم البرنامج</th>
                            <th>المدرب</th>
                            <th>تاريخ البدء</th>
                            <th>الحالة</th>
                        </tr>
                        ${report.training.map(t => `
                            <tr>
                                <td>${Utils.escapeHTML(t.name || '')}</td>
                                <td>${Utils.escapeHTML(t.trainer || '')}</td>
                                <td>${t.startDate ? Utils.formatDate(t.startDate) : ''}</td>
                                <td>${Utils.escapeHTML(t.status || '')}</td>
                            </tr>
                        `).join('')}
                    </table>
                `;
            }

            if (report.ppe.length > 0) {
                content += `
                    <div class="section-title">مهمات الوقاية (${report.ppe.length})</div>
                    <table>
                        <tr>
                            <th>رقم الإيصال</th>
                            <th>نوع المعدة</th>
                            <th>الكمية</th>
                            <th>تاريخ الاستلام</th>
                            <th>الحالة</th>
                        </tr>
                        ${report.ppe.map(p => `
                            <tr>
                                <td>${Utils.escapeHTML(p.receiptNumber || p.id || '')}</td>
                                <td>${Utils.escapeHTML(p.equipmentType || '')}</td>
                                <td>${p.quantity || 0}</td>
                                <td>${p.receiptDate ? Utils.formatDate(p.receiptDate) : ''}</td>
                                <td>${Utils.escapeHTML(p.status || '')}</td>
                            </tr>
                        `).join('')}
                    </table>
                `;
            }

            if (report.behaviorMonitoring.length > 0) {
                content += `
                    <div class="section-title">مراقبة السلوكيات (${report.behaviorMonitoring.length})</div>
                    <table>
                        <tr>
                            <th>نوع السلوك</th>
                            <th>التقييم</th>
                            <th>التاريخ</th>
                            <th>الوصف</th>
                        </tr>
                        ${report.behaviorMonitoring.map(b => `
                            <tr>
                                <td>${Utils.escapeHTML(b.behaviorType || '')}</td>
                                <td>${b.rating || 0}/5</td>
                                <td>${b.date ? Utils.formatDate(b.date) : ''}</td>
                                <td>${Utils.escapeHTML(b.description || '')}</td>
                            </tr>
                        `).join('')}
                    </table>
                `;
            }

            if (report.clinicVisits.length > 0) {
                content += `
                    <div class="section-title">التردد على العيادة (${report.clinicVisits.length})</div>
                    <table>
                        <tr>
                            <th>تاريخ الزيارة</th>
                            <th>السبب</th>
                            <th>التشخيص</th>
                            <th>العلاج</th>
                        </tr>
                        ${report.clinicVisits.map(c => `
                            <tr>
                                <td>${c.visitDate ? Utils.formatDate(c.visitDate) : ''}</td>
                                <td>${Utils.escapeHTML(c.reason || '')}</td>
                                <td>${Utils.escapeHTML(c.diagnosis || '')}</td>
                                <td>${Utils.escapeHTML(c.treatment || '')}</td>
                            </tr>
                        `).join('')}
                    </table>
                `;
            }

            const htmlContent = typeof FormHeader !== 'undefined' && FormHeader.generatePDFHTML
                ? FormHeader.generatePDFHTML(formCode, formTitle, content, false, true)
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
                            Notification.success('تم تحضير التقرير للطباعة/الحفظ كـ PDF');
                        }, 1000);
                    }, 500);
                };
            } else {
                Loading.hide();
                Notification.error('يرجى السماح للنوافذ المنبثقة لعرض التقرير');
            }
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في تصدير PDF:', error);
            Notification.error('فشل تصدير PDF: ' + error.message);
        }
    },

    /**
     * تحديث مؤشرات الأداء
     */
    updateKPIs() {
        const data = AppState.appData;

        // التحقق من وجود البيانات قبل استخدام filter
        const incidents = data.incidents || [];
        const users = data.users || [];
        const ptw = data.ptw || [];
        const nearmiss = data.nearmiss || [];
        const training = data.training || [];
        const violations = data.violations || [];
        const clinicVisits = data.clinicVisits || [];
        const employees = data.employees || [];

        // تحديث KPIs الأساسية
        const totalIncidentsEl = document.getElementById('total-incidents');
        if (totalIncidentsEl) {
            // استخدام سجل الحوادث للحصول على العدد الدقيق
            const registryData = (data.incidentsRegistry || []);
            const totalIncidentsCount = (registryData && registryData.length > 0) 
                ? registryData.length 
                : incidents.length;
            totalIncidentsEl.textContent = totalIncidentsCount;
        }

        const activeUsersEl = document.getElementById('active-users');
        if (activeUsersEl) activeUsersEl.textContent = users.filter(u => u && u.active !== false).length;

        // تحديث كارت تصاريح العمل المفصل
        const openPTWCount = ptw.filter(p => {
            if (!p || !p.status) return false;
            const status = p.status.toLowerCase();
            return status === 'مفتوح' || 
                   status === 'قيد المراجعة' || 
                   status === 'قيد الانتظار' ||
                   status === 'open' ||
                   status === 'pending' ||
                   status === 'under review';
        }).length;
        
        const closedPTWCount = ptw.filter(p => {
            if (!p || !p.status) return false;
            const status = p.status.toLowerCase();
            return status === 'مغلق' || 
                   status === 'مكتمل' ||
                   status === 'منتهي' ||
                   status === 'closed' ||
                   status === 'completed' ||
                   status === 'finished';
        }).length;
        
        const totalPTWCount = ptw.length;
        
        // تحديث العناصر الجديدة
        const openPTWCountEl = document.getElementById('open-ptw-count');
        if (openPTWCountEl) openPTWCountEl.textContent = openPTWCount;
        
        const closedPTWCountEl = document.getElementById('closed-ptw-count');
        if (closedPTWCountEl) closedPTWCountEl.textContent = closedPTWCount;
        
        const totalPTWCountEl = document.getElementById('total-ptw-count');
        if (totalPTWCountEl) totalPTWCountEl.textContent = totalPTWCount;
        
        // الاحتفاظ بالتحديث القديم للتوافق مع الكود القديم
        const activePTWEl = document.getElementById('active-ptw');
        if (activePTWEl) activePTWEl.textContent = openPTWCount;

        // حساب معدل الامتثال بشكل أفضل
        const totalItems = incidents.length + nearmiss.length;
        const resolvedIncidents = incidents.filter(i => i && (i.status === 'مغلق' || i.status === 'محلول')).length;
        const resolvedNearMiss = nearmiss.filter(n => n && (n.correctiveProposed === false || n.status === 'مغلق' || n.status === 'محلول')).length;
        const resolvedItems = resolvedIncidents + resolvedNearMiss;
        const complianceRate = totalItems > 0 ? Math.round((resolvedItems / totalItems) * 100) : 100;
        const complianceRateEl = document.getElementById('compliance-rate');
        if (complianceRateEl) {
            complianceRateEl.textContent = `${complianceRate}%`;
            // إضافة لون حسب النسبة
            complianceRateEl.className = complianceRate >= 90 ? 'kpi-value text-green-600' :
                complianceRate >= 70 ? 'kpi-value text-yellow-600' : 'kpi-value text-red-600';
        }

        // تحديث KPIs إضاية إذا كانت موجودة
        const weekIncidentsEl = document.getElementById('week-incidents');
        const openPTWEl = document.getElementById('open-ptw');
        const completedTrainingEl = document.getElementById('completed-training');

        if (weekIncidentsEl) {
            const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
            // استخدام سجل الحوادث أولاً، ثم الحوادث كبديل
            const registryData = (data.incidentsRegistry || []);
            let weekIncidents = 0;
            
            if (registryData && registryData.length > 0) {
                weekIncidents = registryData.filter(r => {
                    if (!r || !r.incidentDate) return false;
                    const incidentDate = new Date(r.incidentDate || r.createdAt);
                    return incidentDate >= weekAgo;
                }).length;
            } else {
                weekIncidents = incidents.filter(i => i && new Date(i.createdAt || i.date) > weekAgo).length;
            }
            
            weekIncidentsEl.textContent = weekIncidents;
        }

        if (openPTWEl) {
            const openPTW = ptw.filter(p => p && (p.status === 'قيد المراجعة' || p.status === 'مفتوح' || p.status === 'قيد الانتظار')).length;
            openPTWEl.textContent = openPTW;
        }

        if (completedTrainingEl) {
            completedTrainingEl.textContent = training.filter(t => t && (t.status === 'مكتمل' || t.status === 'منتهي')).length;
        }

        // حساب عدد ساعات العمل
        const totalWorkHoursEl = document.getElementById('total-work-hours');
        if (totalWorkHoursEl) {
            const totalEmployees = employees.filter(e => e && e.active !== false).length || 200;
            const hoursPerDay = 8;
            const workDaysPerMonth = 22;
            const monthsPerYear = 12;
            const totalWorkHours = totalEmployees * hoursPerDay * workDaysPerMonth * monthsPerYear;

            // الحصول من الإعدادات إذا كان متاحاً
            const savedTotalHours = localStorage.getItem('hse_total_work_hours');
            const actualTotalHours = savedTotalHours ? parseFloat(savedTotalHours) : totalWorkHours;

            totalWorkHoursEl.textContent = actualTotalHours.toLocaleString('ar-SA');
        }

        // حساب إجمالي الأيام منذ آخر حادث (من سجل الحوادث - الأكثر دقة)
        const daysWithoutInjuryEl = document.getElementById('days-without-injury');
        if (daysWithoutInjuryEl) {
            // استخدام سجل الحوادث للحصول على البيانات الأكثر دقة
            const registryData = (AppState.appData && AppState.appData.incidentsRegistry) || [];
            
            // إذا كان السجل فارغاً، نستخدم الحوادث كبديل
            let allRecords = [];
            if (registryData && registryData.length > 0) {
                // استخدام بيانات السجل
                allRecords = registryData.filter(r => r && r.incidentDate);
            } else {
                // استخدام الحوادث كبديل
                allRecords = incidents.filter(i => i && (i.incidentDate || i.date || i.createdAt));
            }

            if (allRecords.length > 0) {
                // ترتيب السجلات حسب التاريخ (الأحدث أولاً)
                const sortedRecords = allRecords.sort((a, b) => {
                    const dateA = new Date(a.incidentDate || a.date || a.createdAt);
                    const dateB = new Date(b.incidentDate || b.date || b.createdAt);
                    return dateB - dateA;
                });

                // آخر حادث من السجل
                const lastIncidentDate = new Date(sortedRecords[0].incidentDate || sortedRecords[0].date || sortedRecords[0].createdAt);
                const today = new Date();
                today.setHours(0, 0, 0, 0); // إزالة الوقت للتأكد من الحساب الصحيح
                lastIncidentDate.setHours(0, 0, 0, 0);
                const daysDiff = Math.floor((today - lastIncidentDate) / (1000 * 60 * 60 * 24));
                daysWithoutInjuryEl.textContent = daysDiff >= 0 ? daysDiff : 0;
            } else {
                daysWithoutInjuryEl.textContent = 'N/A';
            }
        }

        // حساب مؤشرات السلامة (Safety Metrics) - استخدام بيانات السجل للحصول على دقة أعلى
        const registryData = (AppState.appData && AppState.appData.incidentsRegistry) || [];
        this.calculateSafetyMetrics(incidents, employees, registryData);
    },

    /**
     * حساب مؤشرات السلامة المهنية
     * LTI, TIR, FA, TRIR
     * يستخدم سجل الحوادث للحصول على دقة أعلى في الحسابات
     */
    calculateSafetyMetrics(incidents, employees, registryData = null) {
        // إجمالي ساعات العمل (يمكن تحديثه من الإعدادات)
        // افتراضياً: 200 موظف × 8 ساعات × 22 يوم عمل × 12 شهر = 4,224,000 ساعة سنوياً
        // أو يمكن حسابها بناءً على عدد الموظفين العلي
        const totalEmployees = employees.filter(e => e && e.active !== false).length || 200;
        const hoursPerDay = 8;
        const workDaysPerMonth = 22;
        const monthsPerYear = 12;
        const totalWorkHours = totalEmployees * hoursPerDay * workDaysPerMonth * monthsPerYear;

        // الحصول من الإعدادات إذا كان متاحاً
        const savedTotalHours = localStorage.getItem('hse_total_work_hours');
        const actualTotalHours = savedTotalHours ? parseFloat(savedTotalHours) : totalWorkHours;

        // حساب LTI (Lost Time Injury) - الحوادث التي تسببت في فقدان وقت العمل
        // نستخدم بيانات السجل للحصول على دقة أعلى في تحديد الحوادث التي تسببت في إجازة
        let ltiIncidents = 0;
        if (registryData && registryData.length > 0) {
            // استخدام بيانات السجل - الحوادث التي لها أيام إجازة > 0
            ltiIncidents = registryData.filter(entry => 
                entry && entry.totalLeaveDays && parseFloat(entry.totalLeaveDays) > 0
            ).length;
        } else {
            // استخدام بيانات الحوادث كبديل
            ltiIncidents = incidents.filter(i => i && (
                i.severity === 'عالية' ||
                i.severity === 'حرجة' ||
                i.severity === 'high' ||
                i.severity === 'critical' ||
                i.lostTime === true ||
                i.lostTimeDays > 0
            )).length;
        }

        // حساب TIR (Total Injury Rate) - معدل الإصابات الإجمالي
        // TIR = (عدد الحوادث / إجمالي الموظيفن) × 100
        // نستخدم عدد سجلات السجل إذا كان متوفراً
        const totalIncidentsCount = (registryData && registryData.length > 0) 
            ? registryData.length 
            : incidents.length;
        const tir = totalEmployees > 0 ? ((totalIncidentsCount / totalEmployees) * 100).toFixed(2) : '0.00';

        // حساب FA (Frequency Rate) - معدل التكرار
        // FA = (عدد الحوادث × 1,000,000) / إجمالي ساعات العمل
        const fa = actualTotalHours > 0 ? ((totalIncidentsCount * 1000000) / actualTotalHours).toFixed(2) : '0.00';

        // حساب TRIR (Total Recordable Injury Rate) - معدل الإصابات القابلة للتسجيل
        // TRIR = (عدد الإصابات القابلة للتسجيل × 200,000) / إجمالي ساعات العمل
        // نعتبر جميع الحوادث المسجلة في السجل هي قابلة للتسجيل
        const recordableInjuries = totalIncidentsCount;
        const trir = actualTotalHours > 0 ? ((recordableInjuries * 200000) / actualTotalHours).toFixed(2) : '0.00';

        // تحديث القيم في الواجهة
        const ltiEl = document.getElementById('lti-value');
        if (ltiEl) ltiEl.textContent = ltiIncidents;

        const tirEl = document.getElementById('tir-value');
        if (tirEl) tirEl.textContent = tir;

        const faEl = document.getElementById('fa-value');
        if (faEl) faEl.textContent = fa;

        const trirEl = document.getElementById('trir-value');
        if (trirEl) trirEl.textContent = trir;

        Utils.safeLog('📊 مؤشرات السلامة:', {
            LTI: ltiIncidents,
            TIR: tir,
            FA: fa,
            TRIR: trir,
            totalWorkHours: actualTotalHours,
            totalEmployees: totalEmployees,
            totalIncidents: totalIncidentsCount,
            usingRegistry: (registryData && registryData.length > 0)
        });
    },

    /**
     * تحديث بيانات الحوادث في Dashboard
     * يتم استدعاؤها عند إضافة/تحديث/حذف حادث
     */
    refreshIncidents() {
        this.updateKPIs();
    },

    /**
     * تحميل الأنشطة الأخيرة
     */
    loadRecentActivities() {
        const container = document.getElementById('recent-activities');
        if (!container) return;

        const activities = [];

        // جمع الأنشطة من جميع المصادر
        const incidents = AppState.appData.incidents || [];
        incidents.slice(-5).forEach(incident => {
            if (!incident) return;
            activities.push({
                type: 'incident',
                title: `تم تسجيل حادث: ${incident.type}`,
                time: this.getTimeAgo(incident.createdAt),
                icon: 'fa-exclamation-triangle',
                color: 'text-red-500'
            });
        });

        activities.sort((a, b) => new Date(b.time) - new Date(a.time));

        if (activities.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-inbox text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">لا توجد أنشطة حديثة</p>
                </div>
            `;
            return;
        }

        container.innerHTML = activities.slice(0, 5).map(activity => `
            <div class="activity-item">
                <div class="activity-icon ${activity.color} bg-gray-100">
                    <i class="fas ${activity.icon}"></i>
                        </div>
                <div class="activity-content">
                    <div class="activity-title">${activity.title}</div>
                    <div class="activity-time">${activity.time}</div>
                        </div>
                    </div>
                `).join('');
    },

    /**
     * تحميل مهام المستخدم في لوحة التحكم
     */
    async loadUserTasksWidget() {
        const container = document.getElementById('user-tasks-widget');
        if (!container) return;

        // الحصول على المستخدم الحالي
        const currentUser = AppState.currentUser;
        if (!currentUser) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-user-slash text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">لم يتم تسجيل الدخول</p>
                </div>
            `;
            return;
        }

        // عرض حالة التحميل
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-spinner fa-spin text-4xl text-gray-300 mb-4"></i>
                <p class="text-gray-500">جاري تحميل المهام...</p>
            </div>
        `;

        try {
            // الحصول على معرف المستخدم
            const userId = currentUser.id || currentUser.email;
            
            // جلب المهام من Backend API
            let userTasks = [];
            
            if (typeof GoogleIntegration !== 'undefined' && GoogleIntegration.sendToAppsScript) {
                const response = await GoogleIntegration.sendToAppsScript('getUserTasksByUserId', { 
                    userId: userId 
                });
                
                if (response && response.success && response.data) {
                    userTasks = Array.isArray(response.data) ? response.data : [];
                }
            }
            
            // إذا فشل جلب البيانات من Backend، نستخدم البيانات المحلية كبديل
            if (userTasks.length === 0) {
                const allTasks = AppState.appData.userTasks || [];
                const userId = currentUser.id || currentUser.email;
                
                // تصفية المهام الخاصة بالمستخدم الحالي
                userTasks = allTasks.filter(task => {
                    const taskUserId = task.userId || task.assignedTo || task.assignedUserId;
                    return taskUserId === userId || taskUserId === currentUser.email;
                });
            }

            // ترتيب المهام حسب الأولوية والتاريخ
            userTasks.sort((a, b) => {
            // أولاً: المهام غير المكتملة أولاً
            if (a.status !== 'مكتمل' && b.status === 'مكتمل') return -1;
            if (a.status === 'مكتمل' && b.status !== 'مكتمل') return 1;
            
            // ثانياً: حسب الأولوية
            const priorityOrder = { 'عالية': 3, 'متوسطة': 2, 'منخفضة': 1 };
            const aPriority = priorityOrder[a.priority] || 0;
            const bPriority = priorityOrder[b.priority] || 0;
            if (aPriority !== bPriority) return bPriority - aPriority;
            
            // ثالثاً: حسب تاريخ الاستحقاق
            if (a.dueDate && b.dueDate) {
                return new Date(a.dueDate) - new Date(b.dueDate);
            }
            if (a.dueDate) return -1;
            if (b.dueDate) return 1;
            
            // رابعاً: حسب تاريخ الإنشاء
            if (a.createdAt && b.createdAt) {
                return new Date(b.createdAt) - new Date(a.createdAt);
            }
                return 0;
            });

            // عرض أول 5 مهام
            const tasksToShow = userTasks.slice(0, 5);

            if (tasksToShow.length === 0) {
                container.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-tasks text-4xl text-gray-300 mb-4"></i>
                        <p class="text-gray-500">لا توجد مهام</p>
                    </div>
                `;
                return;
            }

            // تحديد الألوان والأيقونات حسب الحالة
            const getTaskStatusInfo = (status) => {
                switch (status) {
                    case 'مكتمل':
                    case 'مكتملة':
                    case 'completed':
                        return { icon: 'fa-check-circle', color: 'text-green-500', bgColor: 'bg-green-100' };
                    case 'قيد التنفيذ':
                    case 'في العمل':
                    case 'in-progress':
                        return { icon: 'fa-spinner', color: 'text-blue-500', bgColor: 'bg-blue-100' };
                    case 'معلقة':
                    case 'pending':
                        return { icon: 'fa-pause-circle', color: 'text-yellow-500', bgColor: 'bg-yellow-100' };
                    case 'ملغاة':
                    case 'cancelled':
                        return { icon: 'fa-times-circle', color: 'text-red-500', bgColor: 'bg-red-100' };
                    default:
                        return { icon: 'fa-circle', color: 'text-gray-500', bgColor: 'bg-gray-100' };
                }
            };

            // تحديد لون الأولوية
            const getPriorityColor = (priority) => {
                switch (priority) {
                    case 'عالية':
                    case 'high':
                        return 'text-red-600';
                    case 'متوسطة':
                    case 'medium':
                        return 'text-yellow-600';
                    case 'منخفضة':
                    case 'low':
                        return 'text-green-600';
                    default:
                        return 'text-gray-600';
                }
            };

            container.innerHTML = tasksToShow.map(task => {
                const statusInfo = getTaskStatusInfo(task.status);
                const priorityColor = getPriorityColor(task.priority);
                const dueDate = task.dueDate ? new Date(task.dueDate) : null;
                const isOverdue = dueDate && dueDate < new Date() && task.status !== 'مكتمل' && task.status !== 'مكتملة';
                
                // حساب الوقت المتبقي
                let timeInfo = '';
                if (dueDate) {
                    const now = new Date();
                    const diff = dueDate - now;
                    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
                    
                    if (isOverdue) {
                        timeInfo = `<span class="text-red-600 font-semibold">متأخرة ${Math.abs(days)} يوم</span>`;
                    } else if (days === 0) {
                        timeInfo = '<span class="text-orange-600 font-semibold">اليوم</span>';
                    } else if (days === 1) {
                        timeInfo = '<span class="text-yellow-600 font-semibold">غداً</span>';
                    } else if (days <= 7) {
                        timeInfo = `<span class="text-gray-600">خلال ${days} أيام</span>`;
                    } else {
                        timeInfo = `<span class="text-gray-500">${days} يوم متبقي</span>`;
                    }
                }

                return `
                    <div class="activity-item ${isOverdue ? 'border-r-4 border-red-500' : ''}" style="cursor: pointer;" onclick="UI.showSection('user-tasks')">
                        <div class="activity-icon ${statusInfo.color} ${statusInfo.bgColor}">
                            <i class="fas ${statusInfo.icon}"></i>
                        </div>
                        <div class="activity-content" style="flex: 1;">
                            <div class="activity-title" style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                                <span>${Utils.escapeHTML(task.title || task.taskTitle || 'مهمة بدون عنوان')}</span>
                                ${task.priority ? `<span class="text-xs px-2 py-1 rounded ${priorityColor} bg-gray-100">${Utils.escapeHTML(task.priority)}</span>` : ''}
                            </div>
                            <div class="activity-time" style="display: flex; flex-direction: column; gap: 4px; margin-top: 4px;">
                                ${task.status ? `<span class="text-xs ${statusInfo.color}">${Utils.escapeHTML(task.status)}</span>` : ''}
                                ${timeInfo ? `<span class="text-xs">${timeInfo}</span>` : ''}
                                ${task.description ? `<span class="text-xs text-gray-500 truncate" style="max-width: 300px;">${Utils.escapeHTML(task.description)}</span>` : ''}
                            </div>
                        </div>
                    </div>
                `;
            }).join('');

            // إضافة رابط لعرض جميع المهام
            if (userTasks.length > 5) {
                container.innerHTML += `
                    <div class="mt-4 pt-4 border-t text-center">
                        <a href="#user-tasks" class="text-sm text-blue-600 hover:text-blue-800" style="text-decoration: none;">
                            عرض جميع المهام (${userTasks.length}) <i class="fas fa-arrow-left mr-1"></i>
                        </a>
                    </div>
                `;
            }
        } catch (error) {
            Utils.safeError('خطأ في تحميل مهام المستخدم:', error);
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-exclamation-triangle text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">حدث خطأ أثناء تحميل المهام</p>
                    <p class="text-xs text-gray-400 mt-2">يرجى المحاولة مرة أخرى</p>
                </div>
            `;
        }
    },

    /**
     * تحديث الإحصائيات
     */
    updateStats() {
        const data = AppState.appData;
        const now = new Date();
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

        const incidents = data.incidents || [];
        const ptw = data.ptw || [];
        const training = data.training || [];

        const weekIncidents = incidents.filter(i => i && new Date(i.createdAt) > weekAgo).length;
        const openPTW = ptw.filter(p => p && (p.status === 'قيد المراجعة' || p.status === 'متوح')).length;

        document.getElementById('week-incidents').textContent = weekIncidents;
        document.getElementById('open-ptw').textContent = openPTW;
        document.getElementById('completed-training').textContent = training.filter(t => t && t.status === 'مكتمل').length;
    },

    /**
     * حساب الوقت المنقضي
     */
    getTimeAgo(date) {
        const now = new Date();
        const past = new Date(date);
        const diff = now - past;
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        if (minutes < 1) return 'الآن';
        if (minutes < 60) return `منذ ${minutes} دقيقة`;
        if (hours < 24) return `منذ ${hours} ساعة`;
        return `منذ ${days} يوم`;
    },

    /**
     * تحميل الرسوم البيانية التفاعلية
     */
    loadCharts() {
        const container = document.getElementById('dashboard-charts');
        if (!container) {
            // إنشاء قسم الرسوم البيانية إذا لم يكن موجوداً
            const dashboardSection = document.getElementById('dashboard-section');
            if (dashboardSection) {
                const chartsDiv = document.createElement('div');
                chartsDiv.id = 'dashboard-charts';
                chartsDiv.className = 'mt-6';
                dashboardSection.appendChild(chartsDiv);
            } else {
                return;
            }
        }

        const data = AppState.appData;
        const now = new Date();
        const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

        // بيانات الرسوم البيانية
        const incidentsData = (data.incidents || []).filter(i => new Date(i.createdAt || i.date) >= last30Days);
        const ptwData = (data.ptw || []).filter(p => new Date(p.createdAt || p.startDate) >= last30Days);
        const trainingData = (data.training || []).filter(t => new Date(t.createdAt || t.startDate) >= last30Days);

        // تجميع البيانات حسب التاريخ
        const incidentsByDate = {};
        const ptwByDate = {};
        const trainingByDate = {};

        incidentsData.forEach(i => {
            const date = new Date(i.createdAt || i.date).toLocaleDateString('ar-SA');
            incidentsByDate[date] = (incidentsByDate[date] || 0) + 1;
        });

        ptwData.forEach(p => {
            const date = new Date(p.createdAt || p.startDate).toLocaleDateString('ar-SA');
            ptwByDate[date] = (ptwByDate[date] || 0) + 1;
        });

        trainingData.forEach(t => {
            const date = new Date(t.createdAt || t.startDate).toLocaleDateString('ar-SA');
            trainingByDate[date] = (trainingByDate[date] || 0) + 1;
        });

        const chartsHTML = `
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div class="content-card">
                    <div class="card-header">
                        <h2 class="card-title">
                            <i class="fas fa-chart-line ml-2"></i>
                            الحوادث - آخر 30 يوم
                        </h2>
                    </div>
                    <div class="card-body">
                        <div class="chart-container" style="height: 250px; position: relative;">
                            <canvas id="incidents-chart"></canvas>
                        </div>
                    </div>
                </div>
                <div class="content-card">
                    <div class="card-header">
                        <h2 class="card-title">
                            <i class="fas fa-chart-pie ml-2"></i>
                            توزيع الحوادث حسب الخطورة
                        </h2>
                    </div>
                    <div class="card-body">
                        <div class="chart-container" style="height: 250px; position: relative;">
                            ${this.renderSeverityChart(data.incidents || [])}
                        </div>
                    </div>
                </div>
            </div>
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div class="content-card">
                    <div class="card-header">
                        <h2 class="card-title">
                            <i class="fas fa-chart-bar ml-2"></i>
                            تصاريح العمل - آخر 30 يوم
                        </h2>
                    </div>
                    <div class="card-body">
                        <div class="chart-container" style="height: 250px; position: relative;">
                            ${this.renderBarChart(ptwByDate, 'تصاريح العمل')}
                        </div>
                    </div>
                </div>
                <div class="content-card">
                    <div class="card-header">
                        <h2 class="card-title">
                            <i class="fas fa-chart-area ml-2"></i>
                            التدريب - آخر 30 يوم
                        </h2>
                    </div>
                    <div class="card-body">
                        <div class="chart-container" style="height: 250px; position: relative;">
                            ${this.renderBarChart(trainingByDate, 'برامج التدريب')}
                        </div>
                    </div>
                </div>
            </div>
        `;

        container.innerHTML = chartsHTML;

        // إنشاء رسم بياني تاعلي بسيط باستخدام CSS
        setTimeout(() => {
            this.renderSimpleCharts();
        }, 100);
    },

    renderSeverityChart(incidents) {
        const severityCount = {
            'عالي': 0,
            'متوسط': 0,
            'منخفض': 0
        };

        incidents.forEach(i => {
            const severity = i.severity || '';
            if (severity.includes('عالي') || severity.includes('عالية') || severity.includes('عالية جداً')) {
                severityCount['عالي']++;
            } else if (severity.includes('متوسط') || severity.includes('متوسطة')) {
                severityCount['متوسط']++;
            } else {
                severityCount['منخفض']++;
            }
        });

        const total = severityCount['عالي'] + severityCount['متوسط'] + severityCount['منخض'];
        if (total === 0) {
            return '<div class="empty-state"><p class="text-gray-500">لا توجد بيانات</p></div>';
        }

        const highPercent = (severityCount['عالي'] / total) * 100;
        const mediumPercent = (severityCount['متوسط'] / total) * 100;
        const lowPercent = (severityCount['منخفض'] / total) * 100;

        return `
            <div class="flex flex-col gap-4">
                <div class="space-y-2">
                    <div class="flex items-center justify-between">
                        <span class="text-sm font-semibold">عالي</span>
                        <span class="text-sm font-bold text-red-600">${severityCount['عالي']}</span>
                    </div>
                    <div class="w-full bg-gray-200 rounded-full h-4">
                        <div class="bg-red-600 h-4 rounded-full transition-all duration-500" style="width: ${highPercent}%"></div>
                    </div>
                </div>
                <div class="space-y-2">
                    <div class="flex items-center justify-between">
                        <span class="text-sm font-semibold">متوسط</span>
                        <span class="text-sm font-bold text-yellow-600">${severityCount['متوسط']}</span>
                    </div>
                    <div class="w-full bg-gray-200 rounded-full h-4">
                        <div class="bg-yellow-600 h-4 rounded-full transition-all duration-500" style="width: ${mediumPercent}%"></div>
                    </div>
                </div>
                <div class="space-y-2">
                    <div class="flex items-center justify-between">
                        <span class="text-sm font-semibold">منخفض</span>
                        <span class="text-sm font-bold text-green-600">${severityCount['منخفض']}</span>
                    </div>
                    <div class="w-full bg-gray-200 rounded-full h-4">
                        <div class="bg-green-600 h-4 rounded-full transition-all duration-500" style="width: ${lowPercent}%"></div>
                    </div>
                </div>
            </div>
        `;
    },

    renderBarChart(dataByDate, title) {
        const dates = Object.keys(dataByDate).sort();
        if (dates.length === 0) {
            return '<div class="empty-state"><p class="text-gray-500">لا توجد بيانات</p></div>';
        }

        const maxValue = Math.max(...Object.values(dataByDate), 1);

        return `
            <div class="space-y-2" style="height: 100%; display: flex; flex-direction: column; justify-content: flex-end;">
                ${dates.slice(-7).map(date => {
            const value = dataByDate[date] || 0;
            const percent = (value / maxValue) * 100;
            return `
                        <div class="flex items-end gap-2" style="height: 100%;">
                            <div class="flex-1 bg-gray-200 rounded-t" style="position: relative; height: 100%;">
                                <div class="bg-blue-500 rounded-t transition-all duration-500 hover:bg-blue-600" style="width: 100%; height: ${percent}%; position: absolute; bottom: 0;" title="${date}: ${value}"></div>
                            </div>
                            <span class="text-xs text-gray-600" style="writing-mode: vertical-rl; text-orientation: mixed;">${date.substring(0, 5)}</span>
                        </div>
                    `;
        }).join('')}
            </div>
        `;
    },

    renderSimpleCharts() {
        // يمكن إضافة مكتبة Chart.js هنا لرسوم بيانية أكثر تفصيلاً
        Utils.safeLog('الرسوم البيانية جاهزة');
    },

    /**
     * تحديث بيانات الحوادث في Dashboard
     * يتم استدعاؤها عند إضافة/تحديث/حذف حادث
     */
    refreshIncidents() {
        // تحديث KPIs التي تعتمد على بيانات الحوادث والسجل
        this.updateKPIs();
    }
};
// تصدير Dashboard للتوافق مع الكود القديم
if (typeof window !== "undefined") {
    window.Dashboard = window.Dashboard || Dashboard;
}
