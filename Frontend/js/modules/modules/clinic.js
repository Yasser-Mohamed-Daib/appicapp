/**
 * Clinic Module
 * ØªÙ… Ø§Ø³ØªØ®Ø±Ø§Ø¬Ù‡ Ù…Ù† app-modules.js
 */
const Clinic = {
    state: {
        activeTab: 'medications',
        activeVisitType: 'employees',
        filters: {
            medications: { search: '', status: 'all', dateFrom: '', dateTo: '' },
            sickLeave: { search: '', department: '', dateFrom: '', dateTo: '' },
            injuries: { search: '', status: 'all', department: '', dateFrom: '', dateTo: '' }
        },
        currentInjuryAttachments: [],
        medicationAlertsNotified: new Set(),
        initialized: false
    },

    calculateMedicationStatus(record) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const expiryDate = record.expiryDate ? new Date(record.expiryDate) : null;
        let status = 'ساري';
        let daysRemaining = null;

        if (expiryDate && !Number.isNaN(expiryDate.getTime())) {
            expiryDate.setHours(0, 0, 0, 0);
            const diffTime = expiryDate.getTime() - today.getTime();
            daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            if (daysRemaining < 0) {
                status = 'منتهي';
            } else if (daysRemaining <= 30) {
                status = 'قريب الانتهاء';
            }
        }

        return {
            status,
            daysRemaining
        };
    },

    getMedicationStatusClasses(status) {
        if (status === 'منتهي') {
            return 'bg-red-100 text-red-700';
        }
        if (status === 'قريب الانتهاء') {
            return 'bg-yellow-100 text-yellow-700';
        }
        return 'bg-green-100 text-green-700';
    },

    getMedicationStatusHint(info = {}) {
        if (!info || info.daysRemaining === null || info.daysRemaining === undefined) {
            return 'لم يتم تحديد تاريخ انتهاء الصلاحية للدواء';
        }
        if (info.daysRemaining < 0) {
            return 'انتهت صلاحية الدواء، يرجى اتخاذ الإجراء المناسب فوراً';
        }
        if (info.daysRemaining === 0) {
            return 'ينتهي الدواء اليوم، يرجى استخدامه أو التخلص منه حسب الإجراءات المعتمدة';
        }
        if (info.daysRemaining <= 30) {
            return `تبقى ${info.daysRemaining} يوم${info.daysRemaining === 1 ? '' : 'اً'} على انتهاء الصلاحية`;
        }
        return `الصلاحية سارية، يتبقى ${info.daysRemaining} يومًا تقريبًا`;
    },

    getInjuryStatusBadgeClass(status) {
        if (status === 'تم الشفاء') return 'badge-success';
        if (status === 'مغلق') return 'badge-info';
        return 'badge-warning';
    },

    viewInjuryRecord(id) {
        const record = this.getInjuries().find((item) => item.id === id);
        if (!record) {
            Notification?.error?.('تعذر العثور على سجل الإصابة');
            return;
        }

        const name = record.employeeName || record.personName || '';
        const department = record.department || record.employeeDepartment || '—';
        const status = record.status || 'قيد المتابعة';
        const attachments = Array.isArray(record.attachments) ? record.attachments : [];

        const attachmentsHtml = attachments.length
            ? attachments.map((attachment, index) => `
                <div class="flex items-center justify-between bg-gray-50 border border-gray-200 rounded px-3 py-2">
                    <div class="flex items-center gap-2">
                        <i class="fas fa-paperclip text-blue-500"></i>
                        <div>
                            <div class="text-sm font-medium text-gray-700">${Utils.escapeHTML(attachment.name || `ملف ${index + 1}`)}</div>
                            <div class="text-xs text-gray-500">${attachment.size || 0} KB</div>
                        </div>
                    </div>
                    <a href="${attachment.data}" download="${Utils.escapeHTML(attachment.name || `attachment-${index + 1}`)}" class="btn-icon btn-icon-primary" title="تحميل">
                        <i class="fas fa-download"></i>
                    </a>
                </div>
            `).join('')
            : '<p class="text-sm text-gray-500">لا توجد مرفقات للحالة.</p>';

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 760px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل الإصابة الطبية</h2>
                    <button type="button" class="modal-close">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body space-y-4">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="text-sm font-semibold text-gray-600">اسم المصاب</label>
                            <p class="text-gray-800">${Utils.escapeHTML(name)}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">الإدارة / القسم</label>
                            <p class="text-gray-800">${Utils.escapeHTML(department)}</p>
                        </div>
                        ${record.employeeCode ? `
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الكود الوظيفي</label>
                                <p class="text-gray-800">${Utils.escapeHTML(record.employeeCode)}</p>
                            </div>
                        ` : ''}
                        <div>
                            <label class="text-sm font-semibold text-gray-600">تاريخ الإصابة</label>
                            <p class="text-gray-800">${this.formatDate(record.injuryDate, true)}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">نوع الإصابة</label>
                            <p class="text-gray-800">${Utils.escapeHTML(record.injuryType || '')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">الحالة</label>
                            <p class="text-gray-800">
                                <span class="badge ${this.getInjuryStatusBadgeClass(status)}">${Utils.escapeHTML(status)}</span>
                            </p>
                        </div>
                        <div class="md:col-span-2">
                            <label class="text-sm font-semibold text-gray-600">مكان الإصابة</label>
                            <p class="text-gray-800">${Utils.escapeHTML(record.injuryLocation || '')}</p>
                        </div>
                        <div class="md:col-span-2">
                            <label class="text-sm font-semibold text-gray-600">وصف الإصابة</label>
                            <p class="text-gray-800 whitespace-pre-line">${Utils.escapeHTML(record.injuryDescription || '')}</p>
                        </div>
                        ${record.actionsTaken ? `
                            <div class="md:col-span-2">
                                <label class="text-sm font-semibold text-gray-600">الإجراءات المتخذة</label>
                                <p class="text-gray-800 whitespace-pre-line">${Utils.escapeHTML(record.actionsTaken || '')}</p>
                            </div>
                        ` : ''}
                        ${record.treatment ? `
                            <div class="md:col-span-2">
                                <label class="text-sm font-semibold text-gray-600">العلاج</label>
                                <p class="text-gray-800 whitespace-pre-line">${Utils.escapeHTML(record.treatment || '')}</p>
                            </div>
                        ` : ''}
                    </div>
                    <div>
                        <label class="text-sm font-semibold text-gray-600 mb-2 block">المرفقات</label>
                        <div class="space-y-2">
                            ${attachmentsHtml}
                        </div>
                    </div>
                    <div class="text-sm text-gray-500 border-t pt-3">
                        ${record.createdBy?.name ? `تم التسجيل بواسطة: ${Utils.escapeHTML(record.createdBy.name)}` : ''}
                        ${record.createdAt ? `<span class="ml-2">بتاريخ ${this.formatDate(record.createdAt, true)}</span>` : ''}
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary modal-close-btn">إغلاق</button>
                    <button type="button" class="btn-primary modal-edit-btn">
                        <i class="fas fa-edit ml-2"></i>تعديل
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        const closeModal = () => modal.remove();

        modal.querySelectorAll('.modal-close, .modal-close-btn').forEach((btn) => btn.addEventListener('click', closeModal));
        modal.querySelector('.modal-edit-btn')?.addEventListener('click', () => {
            closeModal();
            this.showInjuryForm(record);
        });
        modal.addEventListener('click', (event) => {
            if (event.target === modal) closeModal();
        });
    },

    editInjury(id) {
        const record = this.getInjuries().find((item) => item.id === id);
        if (!record) {
            Notification?.error?.('تعذر العثور على السجل المطلوب');
            return;
        }
        this.showInjuryForm(record);
    },

    exportInjuriesToExcel() {
        const injuries = this.getFilteredInjuries();
        if (injuries.length === 0) {
            Notification?.info?.('لا توجد بيانات لتصديرها');
            return;
        }
        if (typeof XLSX === 'undefined') {
            Notification?.error?.('مكتبة Excel غير متوفرة');
            return;
        }

        const excelData = injuries.map((item) => ({
            'اسم المصاب': item.employeeName || item.personName || '',
            'القسم': item.department || item.employeeDepartment || '',
            'تاريخ الإصابة': this.formatDate(item.injuryDate, true),
            'نوع الإصابة': item.injuryType || '',
            'مكان الإصابة': item.injuryLocation || '',
            'الحالة': item.status || '',
            'عدد المرفقات': Array.isArray(item.attachments) ? item.attachments.length : 0,
            'الإجراءات المتخذة': item.actionsTaken || '',
            'العلاج': item.treatment || ''
        }));

        const workbook = XLSX.utils.book_new();
        const worksheet = XLSX.utils.json_to_sheet(excelData);
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Injuries');
        const fileName = `Clinic_Injuries_${new Date().toISOString().slice(0, 10)}.xlsx`;
        XLSX.writeFile(workbook, fileName);
    },

    exportInjuriesToPDF() {
        const injuries = this.getFilteredInjuries();
        if (injuries.length === 0) {
            Notification?.info?.('لا توجد بيانات لتصديرها');
            return;
        }

        const rows = injuries.map((item) => `
            <tr>
                <td>${Utils.escapeHTML(item.employeeName || item.personName || '')}</td>
                <td>${Utils.escapeHTML(item.department || item.employeeDepartment || '')}</td>
                <td>${this.formatDate(item.injuryDate, true)}</td>
                <td>${Utils.escapeHTML(item.injuryType || '')}</td>
                <td>${Utils.escapeHTML(item.status || '')}</td>
                <td>${Array.isArray(item.attachments) ? item.attachments.length : 0}</td>
            </tr>
        `).join('');

        const content = `
            <table>
                <thead>
                    <tr>
                        <th>اسم المصاب</th>
                        <th>الإدارة / القسم</th>
                        <th>تاريخ الإصابة</th>
                        <th>نوع الإصابة</th>
                        <th>الحالة</th>
                        <th>عدد المرفقات</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows}
                </tbody>
            </table>
        `;

        const formCode = `INJURIES-REPORT-${new Date().toISOString().slice(0, 10)}`;
        const htmlContent = typeof FormHeader !== 'undefined' && FormHeader.generatePDFHTML
            ? FormHeader.generatePDFHTML(formCode, 'تقرير الإصابات الطبية', content, false, true)
            : `<html><body>${content}</body></html>`;

        try {
            const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const printWindow = window.open(url, '_blank');
            if (printWindow) {
                printWindow.onload = () => {
                    setTimeout(() => {
                        printWindow.print();
                        setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }, 400);
                };
            } else {
                Notification?.error?.('يرجى السماح للنوافذ المنبثقة لتصدير PDF');
            }
        } catch (error) {
            Utils.safeError('فشل تصدير تقرير الإصابات الطبية:', error);
            Notification?.error?.('تعذر تصدير تقرير الإصابات الطبية');
        }
    },

    normalizeMedicationRecord(record = {}) {
        const id = record.id || Utils.generateId('MED');
        const name = record.name || record.medicationName || '';
        const type = record.type || record.medicationType || record.category || '';
        const purchaseDate = record.purchaseDate || record.buyDate || record.createdAt || new Date().toISOString();
        const expiryDate = record.expiryDate || record.endDate || '';
        const quantityAdded = typeof record.quantityAdded === 'number'
            ? record.quantityAdded
            : typeof record.initialQuantity === 'number'
                ? record.initialQuantity
                : typeof record.quantity === 'number'
                    ? record.quantity
                    : 0;
        const remainingQuantity = typeof record.remainingQuantity === 'number'
            ? record.remainingQuantity
            : typeof record.quantityRemaining === 'number'
                ? record.quantityRemaining
                : typeof record.quantity === 'number'
                    ? record.quantity
                    : 0;
        const location = record.location || record.storageLocation || '';
        const createdAt = record.createdAt || new Date().toISOString();
        const updatedAt = record.updatedAt || createdAt;
        const createdBy = record.createdBy || this.getCurrentUserSummary(record.createdBy);
        const createdById = record.createdById || createdBy?.id || AppState.currentUser?.id || '';
        const notes = record.notes || record.description || '';
        const usage = record.usage || '';
        const statusInfo = this.calculateMedicationStatus({ expiryDate });

        return {
            id,
            name,
            type,
            usage,
            purchaseDate,
            expiryDate,
            quantityAdded,
            remainingQuantity,
            location,
            notes,
            createdBy,
            createdById,
            createdAt,
            updatedAt,
            status: record.status || statusInfo.status,
            daysRemaining: record.daysRemaining !== undefined ? record.daysRemaining : statusInfo.daysRemaining
        };
    },

    normalizeSickLeaveRecord(record = {}) {
        const id = record.id || Utils.generateId('SICK_LEAVE');
        const personType = record.personType || 'employee';
        const startDate = record.startDate ? new Date(record.startDate).toISOString() : new Date().toISOString();
        const endDate = record.endDate ? new Date(record.endDate).toISOString() : startDate;
        const createdAt = record.createdAt || new Date().toISOString();
        const updatedAt = record.updatedAt || createdAt;
        const createdBy = record.createdBy || this.getCurrentUserSummary(record.createdBy);
        const createdById = record.createdById || createdBy?.id || AppState.currentUser?.id || '';

        const daysCount = this.calculateSickLeaveDays(startDate, endDate);

        return {
            id,
            personType,
            employeeName: record.employeeName || record.personName || '',
            employeeCode: record.employeeCode || record.employeeNumber || '',
            employeeNumber: record.employeeNumber || record.employeeCode || '',
            employeePosition: record.employeePosition || record.position || '',
            employeeDepartment: record.employeeDepartment || record.department || '',
            reason: record.reason || '',
            medicalNotes: record.medicalNotes || record.notes || '',
            treatingDoctor: record.treatingDoctor || record.doctor || '',
            startDate,
            endDate,
            daysCount,
            createdBy,
            createdById,
            createdAt,
            updatedAt
        };
    },

    normalizeInjuryRecord(record = {}) {
        const id = record.id || Utils.generateId('INJURY');
        const personType = record.personType || 'employee';
        const injuryDate = record.injuryDate ? new Date(record.injuryDate).toISOString() : new Date().toISOString();
        const createdAt = record.createdAt || new Date().toISOString();
        const updatedAt = record.updatedAt || createdAt;
        const createdBy = record.createdBy || this.getCurrentUserSummary(record.createdBy);
        const createdById = record.createdById || createdBy?.id || AppState.currentUser?.id || '';

        const attachments = Array.isArray(record.attachments)
            ? record.attachments.map((attachment) => this.normalizeAttachment(attachment)).filter(Boolean)
            : [];

        return {
            id,
            personType,
            employeeName: record.employeeName || record.personName || '',
            employeeCode: record.employeeCode || record.employeeNumber || '',
            employeeNumber: record.employeeNumber || record.employeeCode || '',
            employeeDepartment: record.employeeDepartment || record.department || '',
            department: record.department || record.employeeDepartment || '',
            injuryDate,
            injuryType: record.injuryType || record.type || '',
            injuryLocation: record.injuryLocation || record.location || '',
            injuryDescription: record.injuryDescription || record.description || '',
            actionsTaken: record.actionsTaken || record.actions || '',
            treatment: record.treatment || '',
            status: record.status || 'قيد المتابعة',
            attachments,
            createdBy,
            createdById,
            createdAt,
            updatedAt
        };
    },

    normalizeAttachment(attachment) {
        if (!attachment) return null;
        const data = attachment.data || attachment.base64 || '';
        if (!data) return null;
        const size = attachment.size || Math.round((data.length * 3) / 4 / 1024);
        return {
            id: attachment.id || Utils.generateId('ATT'),
            name: attachment.name || attachment.fileName || 'attachment',
            type: attachment.type || attachment.mimeType || 'application/octet-stream',
            data,
            size,
            uploadedAt: attachment.uploadedAt || new Date().toISOString()
        };
    },

    calculateSickLeaveDays(startISO, endISO) {
        try {
            const startDate = new Date(startISO);
            const endDate = new Date(endISO);
            if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
                return 1;
            }
            const diff = endDate.getTime() - startDate.getTime();
            return diff >= 0 ? Math.floor(diff / (1000 * 60 * 60 * 24)) + 1 : 1;
        } catch {
            return 1;
        }
    },

    formatDate(dateISO, withTime = false) {
        if (!dateISO) return '-';
        try {
            if (withTime) {
                return Utils.formatDateTime(dateISO);
            }
            return Utils.formatDate(dateISO);
        } catch {
            return '-';
        }
    },

    getMedications() {
        // محاولة الحصول من medications أولاً، ثم clinicMedications، ثم clinicInventory
        if (Array.isArray(AppState.appData?.medications) && AppState.appData.medications.length > 0) {
            return AppState.appData.medications;
        }
        if (Array.isArray(AppState.appData?.clinicMedications) && AppState.appData.clinicMedications.length > 0) {
            return AppState.appData.clinicMedications;
        }
        if (Array.isArray(AppState.appData?.clinicInventory) && AppState.appData.clinicInventory.length > 0) {
            return AppState.appData.clinicInventory;
        }
        return [];
    },

    getSickLeaves() {
        return Array.isArray(AppState.appData?.sickLeave) ? AppState.appData.sickLeave : [];
    },

    getInjuries() {
        return Array.isArray(AppState.appData?.injuries) ? AppState.appData.injuries : [];
    },

    getExpiringMedications() {
        return this.getMedications().filter((item) => item.status === 'قريب الانتهاء' || item.status === 'منتهي');
    },

    /**
     * التأكد من وجود البيانات
     */
    ensureDataStructure() {
        if (!AppState.appData.clinicMedications) {
            AppState.appData.clinicMedications = [];
        }
        if (!AppState.appData.injuries) {
            AppState.appData.injuries = [];
        }
        if (!AppState.appData.sickLeave) {
            AppState.appData.sickLeave = [];
        }
        if (!AppState.appData.clinicVisits) {
            AppState.appData.clinicVisits = [];
        }
        if (!AppState.appData.clinicSupplyRequests) {
            AppState.appData.clinicSupplyRequests = [];
        }
    },


    notifyMedicationAlerts() {
        const alerts = this.getExpiringMedications();
        alerts.forEach((med) => {
            if (!this.state.medicationAlertsNotified.has(med.id)) {
                if (med.status === 'منتهي') {
                    Notification?.error?.(`انتهت صلاحية الدواء ${Utils.escapeHTML(med.name || '')}`);
                } else {
                    Notification?.warning?.(`الدواء ${Utils.escapeHTML(med.name || '')} سينتهي خلال ${med.daysRemaining ?? 0} يوم`);
                }
                this.state.medicationAlertsNotified.add(med.id);
            }
        });
    },

    getFilteredMedications() {
        const filters = this.state.filters.medications || {};
        const searchTerm = (filters.search || '').toLowerCase();
        const fromDate = filters.dateFrom ? new Date(filters.dateFrom) : null;
        const toDate = filters.dateTo ? new Date(filters.dateTo) : null;
        const statusFilter = filters.status || 'all';

        return this.getMedications().filter((item) => {
            const matchesSearch = !searchTerm
                || (item.name && item.name.toLowerCase().includes(searchTerm))
                || (item.type && item.type.toLowerCase().includes(searchTerm))
                || (item.location && item.location.toLowerCase().includes(searchTerm));

            if (!matchesSearch) return false;

            if (statusFilter !== 'all' && item.status !== statusFilter) {
                return false;
            }

            if (fromDate) {
                const purchaseDate = item.purchaseDate ? new Date(item.purchaseDate) : null;
                if (!purchaseDate || purchaseDate < fromDate) {
                    return false;
                }
            }

            if (toDate) {
                const purchaseDate = item.purchaseDate ? new Date(item.purchaseDate) : null;
                if (!purchaseDate || purchaseDate > toDate) {
                    return false;
                }
            }

            return true;
        });
    },

    getFilteredSickLeaves() {
        const filters = this.state.filters.sickLeave || {};
        const searchTerm = (filters.search || '').toLowerCase();
        const departmentFilter = filters.department || '';
        const fromDate = filters.dateFrom ? new Date(filters.dateFrom) : null;
        const toDate = filters.dateTo ? new Date(filters.dateTo) : null;

        return this.getSickLeaves().filter((item) => {
            const matchesSearch = !searchTerm
                || (item.employeeName && item.employeeName.toLowerCase().includes(searchTerm))
                || (item.personName && item.personName.toLowerCase().includes(searchTerm))
                || (item.employeeDepartment && item.employeeDepartment.toLowerCase().includes(searchTerm));

            if (!matchesSearch) return false;

            if (departmentFilter && item.employeeDepartment !== departmentFilter) {
                return false;
            }

            const startDate = item.startDate ? new Date(item.startDate) : null;
            if (fromDate && (!startDate || startDate < fromDate)) {
                return false;
            }

            if (toDate && (!startDate || startDate > toDate)) {
                return false;
            }

            return true;
        });
    },

    getFilteredInjuries() {
        const filters = this.state.filters.injuries || {};
        const searchTerm = (filters.search || '').toLowerCase();
        const statusFilter = filters.status || 'all';
        const departmentFilter = filters.department || '';
        const fromDate = filters.dateFrom ? new Date(filters.dateFrom) : null;
        const toDate = filters.dateTo ? new Date(filters.dateTo) : null;

        return this.getInjuries().filter((item) => {
            const matchesSearch = !searchTerm
                || (item.employeeName && item.employeeName.toLowerCase().includes(searchTerm))
                || (item.employeeCode && item.employeeCode.toLowerCase().includes(searchTerm))
                || (item.injuryType && item.injuryType.toLowerCase().includes(searchTerm));

            if (!matchesSearch) return false;

            if (statusFilter !== 'all' && item.status !== statusFilter) {
                return false;
            }

            if (departmentFilter && item.department !== departmentFilter) {
                return false;
            }

            const injuryDate = item.injuryDate ? new Date(item.injuryDate) : null;
            if (fromDate && (!injuryDate || injuryDate < fromDate)) {
                return false;
            }

            if (toDate && (!injuryDate || injuryDate > toDate)) {
                return false;
            }

            return true;
        });
    },

    renderEmptyState(message) {
        return `
            <div class="empty-state">
                <i class="fas fa-folder-open text-4xl text-gray-300 mb-4"></i>
                <p class="text-gray-500">${Utils.escapeHTML(message || 'لا توجد بيانات')}</p>
            </div>
        `;
    },

    getClinicDepartments() {
        const departments = new Set();
        (AppState.appData?.employees || []).forEach((employee) => {
            const value = (employee?.department || '').trim();
            if (value) departments.add(value);
        });
        (AppState.appData?.sickLeave || []).forEach((leave) => {
            const value = (leave?.employeeDepartment || leave?.department || '').trim();
            if (value) departments.add(value);
        });
        (AppState.appData?.injuries || []).forEach((injury) => {
            const value = (injury?.employeeDepartment || injury?.department || '').trim();
            if (value) departments.add(value);
        });
        return Array.from(departments).sort((a, b) => a.localeCompare(b, 'ar'));
    },

    getMedicationBadgeClass(status) {
        if (status === 'منتهي') return 'badge-danger';
        if (status === 'قريب الانتهاء') return 'badge-warning';
        return 'badge-success';
    },

    renderTabNavigation() {
        const buttons = document.querySelectorAll('.clinic-tab-btn');
        buttons.forEach((btn) => {
            const tab = btn.getAttribute('data-tab');
            if (tab === this.state.activeTab) {
                btn.classList.remove('btn-secondary');
                btn.classList.add('btn-primary');
            } else {
                btn.classList.remove('btn-primary');
                btn.classList.add('btn-secondary');
            }
        });
    },

    bindTabEvents() {
        const buttons = document.querySelectorAll('.clinic-tab-btn');
        buttons.forEach((btn) => {
            btn.addEventListener('click', () => {
                const tab = btn.getAttribute('data-tab');
                if (!tab || tab === this.state.activeTab) return;
                this.state.activeTab = tab;
                this.renderTabNavigation();
                this.renderActiveTabContent();
            });
        });
    },

    renderActiveTabContent() {
        const active = this.state.activeTab || 'medications';
        const panels = document.querySelectorAll('.clinic-tab-panel');
        panels.forEach((panel) => {
            const panelKey = panel.getAttribute('data-tab-panel');
            panel.style.display = panelKey === active ? 'block' : 'none';
        });

        if (active === 'medications') {
            this.renderMedicationsTab();
        } else if (active === 'sickLeave') {
            this.renderSickLeaveTab();
        } else if (active === 'injuries') {
            this.renderInjuriesTab();
        } else if (active === 'visits') {
            this.renderVisitsTab();
        } else if (active === 'approvals') {
            this.renderApprovalsTab();
        } else if (active === 'dispensed-medications') {
            this.renderDispensedMedicationsTab();
        } else if (active === 'analytics') {
            this.renderAnalyticsTab();
        } else if (active === 'supply-request') {
            this.renderSupplyRequestTab();
        }
    },

    renderMedicationsTab() {
        const panel = document.querySelector('.clinic-tab-panel[data-tab-panel="medications"]');
        if (!panel) return;

        const filters = this.state.filters.medications || {};
        const medications = this.getFilteredMedications();

        const rows = medications.map((item) => {
            const status = item.status || 'ساري';
            const purchase = this.formatDate(item.purchaseDate);
            const expiry = item.expiryDate ? this.formatDate(item.expiryDate) : '—';
            const days = item.daysRemaining !== undefined && item.daysRemaining !== null ? item.daysRemaining : '—';
            const rowClass = this.getMedicationRowClass(status);
            
            // حساب الرصيد والمنصرف
            const quantityAdded = item.quantityAdded ?? item.quantity ?? 0;
            const remainingQuantity = item.remainingQuantity ?? item.quantity ?? 0;
            const dispensed = Math.max(0, quantityAdded - remainingQuantity);
            const usage = item.usage || item.notes || '—';
            
            return `
                <tr class="${rowClass}">
                    <td>${Utils.escapeHTML(item.name || '')}</td>
                    <td>${Utils.escapeHTML(item.type || '')}</td>
                    <td>${Utils.escapeHTML(usage)}</td>
                    <td>${purchase}</td>
                    <td>${expiry}</td>
                    <td>
                        <span class="badge ${this.getMedicationBadgeClass(status)}">${Utils.escapeHTML(status)}</span>
                    </td>
                    <td>${days}</td>
                    <td class="text-center font-semibold">${remainingQuantity}</td>
                    <td class="text-center font-semibold text-blue-600">${dispensed}</td>
                    <td class="text-center">
                        <div class="flex items-center justify-center gap-2">
                            <button type="button" class="btn-icon btn-icon-primary" data-action="view-medication" data-id="${Utils.escapeHTML(item.id || '')}">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button type="button" class="btn-icon btn-icon-warning" data-action="edit-medication" data-id="${Utils.escapeHTML(item.id || '')}">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button type="button" class="btn-icon btn-icon-danger" data-action="delete-medication" data-id="${Utils.escapeHTML(item.id || '')}">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        const tableHtml = medications.length
            ? `
                <div class="table-wrapper" style="overflow-x: auto;">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>اسم الدواء</th>
                                <th>نوع الدواء</th>
                                <th>الاستخدام</th>
                                <th>تاريخ الشراء</th>
                                <th>تاريخ انتهاء الصلاحية</th>
                                <th>الحالة</th>
                                <th>عدد الأيام المتبقية</th>
                                <th class="text-center">الرصيد</th>
                                <th class="text-center">المنصرف</th>
                                <th class="text-center">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows}
                        </tbody>
                    </table>
                </div>
            `
            : this.renderEmptyState('لا توجد أدوية مسجلة في السجل.');

        panel.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div class="flex flex-wrap items-center gap-2">
                    <div class="relative">
                        <input type="text" id="medications-search" class="form-input pr-10" placeholder="بحث بالاسم أو النوع" value="${Utils.escapeHTML(filters.search || '')}">
                        <i class="fas fa-search absolute top-3 right-3 text-gray-400"></i>
                    </div>
                    <select id="medications-status" class="form-input">
                        <option value="all" ${filters.status === 'all' ? 'selected' : ''}>جميع الحالات</option>
                        <option value="ساري" ${filters.status === 'ساري' ? 'selected' : ''}>ساري</option>
                        <option value="قريب الانتهاء" ${filters.status === 'قريب الانتهاء' ? 'selected' : ''}>قريب الانتهاء</option>
                        <option value="منتهي" ${filters.status === 'منتهي' ? 'selected' : ''}>منتهي</option>
                    </select>
                    <input type="date" id="medications-date-from" class="form-input" value="${filters.dateFrom || ''}" title="من تاريخ الشراء">
                    <input type="date" id="medications-date-to" class="form-input" value="${filters.dateTo || ''}" title="إلى تاريخ الشراء">
                </div>
                <div class="flex items-center gap-2">
                    <button type="button" class="btn-secondary" id="medications-export-pdf-btn">
                        <i class="fas fa-file-pdf ml-2"></i>تصدير PDF
                    </button>
                    <button type="button" class="btn-success" id="medications-export-excel-btn">
                        <i class="fas fa-file-excel ml-2"></i>تصدير Excel
                    </button>
                    <button type="button" class="btn-primary" id="medications-add-btn">
                        <i class="fas fa-plus ml-2"></i>إضافة جديد
                    </button>
                </div>
            </div>
            ${tableHtml}
        `;

        this.bindMedicationsTabEvents(panel);
    },

    bindMedicationsTabEvents(panel) {
        const searchInput = panel.querySelector('#medications-search');
        const statusSelect = panel.querySelector('#medications-status');
        const dateFromInput = panel.querySelector('#medications-date-from');
        const dateToInput = panel.querySelector('#medications-date-to');
        const addBtn = panel.querySelector('#medications-add-btn');
        const exportPdfBtn = panel.querySelector('#medications-export-pdf-btn');
        const exportExcelBtn = panel.querySelector('#medications-export-excel-btn');

        if (searchInput) {
            searchInput.addEventListener('input', (event) => {
                this.state.filters.medications.search = event.target.value.trim();
                this.renderMedicationsTab();
            });
        }

        if (statusSelect) {
            statusSelect.addEventListener('change', (event) => {
                this.state.filters.medications.status = event.target.value;
                this.renderMedicationsTab();
            });
        }

        if (dateFromInput) {
            dateFromInput.addEventListener('change', (event) => {
                this.state.filters.medications.dateFrom = event.target.value;
                this.renderMedicationsTab();
            });
        }

        if (dateToInput) {
            dateToInput.addEventListener('change', (event) => {
                this.state.filters.medications.dateTo = event.target.value;
                this.renderMedicationsTab();
            });
        }

        if (addBtn) {
            addBtn.addEventListener('click', () => this.showMedicationForm());
        }

        if (exportPdfBtn) {
            exportPdfBtn.addEventListener('click', () => this.exportMedicationsToPDF());
        }

        if (exportExcelBtn) {
            exportExcelBtn.addEventListener('click', () => this.exportMedicationsToExcel());
        }

        panel.querySelectorAll('[data-action="view-medication"]').forEach((btn) => {
            btn.addEventListener('click', () => this.viewMedication(btn.getAttribute('data-id')));
        });
        panel.querySelectorAll('[data-action="edit-medication"]').forEach((btn) => {
            btn.addEventListener('click', () => this.editMedication(btn.getAttribute('data-id')));
        });
        panel.querySelectorAll('[data-action="delete-medication"]').forEach((btn) => {
            btn.addEventListener('click', () => this.deleteMedication(btn.getAttribute('data-id')));
        });
    },

    viewMedication(id) {
        const record = this.getMedications().find((item) => item.id === id);
        if (!record) {
            Notification?.error?.('تعذر العثور على الدواء المحدد');
            return;
        }

        const status = record.status || 'ساري';
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';

        modal.innerHTML = `
            <div class="modal-content" style="max-width: 720px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل الدواء</h2>
                    <button type="button" class="modal-close">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body space-y-4">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="text-sm font-semibold text-gray-600">اسم الدواء</label>
                            <p class="text-gray-800">${Utils.escapeHTML(record.name || '')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">نوع الدواء</label>
                            <p class="text-gray-800">${Utils.escapeHTML(record.type || '')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">الاستخدام</label>
                            <p class="text-gray-800">${Utils.escapeHTML(record.usage || record.notes || '—')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">تاريخ الشراء</label>
                            <p class="text-gray-800">${this.formatDate(record.purchaseDate)}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">تاريخ انتهاء الصلاحية</label>
                            <p class="text-gray-800">${record.expiryDate ? this.formatDate(record.expiryDate) : '—'}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">الكمية المضافة</label>
                            <p class="text-gray-800">${record.quantityAdded ?? record.quantity ?? 0}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">الرصيد</label>
                            <p class="text-gray-800 font-semibold">${record.remainingQuantity ?? record.quantity ?? 0}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">المنصرف</label>
                            <p class="text-gray-800 font-semibold text-blue-600">${Math.max(0, (record.quantityAdded ?? record.quantity ?? 0) - (record.remainingQuantity ?? record.quantity ?? 0))}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">موقع التخزين</label>
                            <p class="text-gray-800">${Utils.escapeHTML(record.location || '—')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">الحالة</label>
                            <p class="text-gray-800">
                                <span class="badge ${this.getMedicationBadgeClass(status)}">${Utils.escapeHTML(status)}</span>
                                ${record.daysRemaining !== undefined && record.daysRemaining !== null
                ? `<span class="text-xs text-gray-500 ml-2">(تبقى ${record.daysRemaining} يوم)</span>`
                : ''}
                            </p>
                        </div>
                    </div>
                    ${record.notes ? `
                        <div>
                            <label class="text-sm font-semibold text-gray-600">ملاحظات</label>
                            <p class="text-gray-800 whitespace-pre-line">${Utils.escapeHTML(record.notes || '')}</p>
                        </div>
                    ` : ''}
                    <div class="text-sm text-gray-500 border-t pt-3">
                        ${record.createdBy?.name ? `تم التسجيل بواسطة: ${Utils.escapeHTML(record.createdBy.name)}` : ''}
                        ${record.createdAt ? `<span class="ml-2">بتاريخ ${this.formatDate(record.createdAt, true)}</span>` : ''}
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary modal-close-btn">إغلاق</button>
                    <button type="button" class="btn-primary modal-edit-btn">
                        <i class="fas fa-edit ml-2"></i>تعديل
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        const closeModal = () => modal.remove();

        modal.querySelectorAll('.modal-close, .modal-close-btn').forEach((btn) => {
            btn.addEventListener('click', closeModal);
        });
        modal.querySelector('.modal-edit-btn')?.addEventListener('click', () => {
            closeModal();
            this.showMedicationForm(record);
        });
        modal.addEventListener('click', (event) => {
            if (event.target === modal) closeModal();
        });
    },

    editMedication(id) {
        const record = this.getMedications().find((item) => item.id === id);
        if (!record) {
            Notification?.error?.('تعذر العثور على الدواء المطلوب تعديله');
            return;
        }
        this.showMedicationForm(record);
    },

    async deleteMedication(id) {
        const record = this.getMedications().find((item) => item.id === id);
        if (!record) {
            Notification?.error?.('تعذر العثور على الدواء المطلوب حذفه');
            return;
        }

        // التحقق من صلاحيات المستخدم
        const isAdmin = this.isCurrentUserAdmin();
        
        if (isAdmin) {
            // المدير يمكنه الحذف مباشرة
            const confirmed = confirm(`هل أنت متأكد من حذف الدواء "${Utils.escapeHTML(record.name || '')}"؟\n\nهذه العملية لا يمكن التراجع عنها.`);
            if (!confirmed) return;

            Loading.show();
            try {
                // حذف من AppState
                AppState.appData.medications = (AppState.appData.medications || []).filter(m => m.id !== id);
                AppState.appData.clinicMedications = (AppState.appData.clinicMedications || []).filter(m => m.id !== id);
                AppState.appData.clinicInventory = (AppState.appData.clinicInventory || []).filter(m => m.id !== id);

                // حفظ البيانات محلياً
                if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                    window.DataManager.save();
                }

                // حذف من Google Sheets
                await GoogleIntegration.sendRequest({
                    action: 'deleteMedication',
                    data: { medicationId: id }
                });

                Loading.hide();
                Notification.success('تم حذف الدواء بنجاح');
                
                // إعادة عرض الجدول
                this.renderMedicationsTab();
                
                // إطلاق حدث لإشعار نظام المزامنة اللحظية
                document.dispatchEvent(new CustomEvent('data-saved', {
                    detail: {
                        module: 'medications',
                        action: 'حذف',
                        data: { id: id }
                    }
                }));
            } catch (error) {
                Loading.hide();
                Utils.safeError('خطأ في حذف الدواء:', error);
                Notification.error('تعذر حذف الدواء: ' + (error.message || 'حدث خطأ غير معروف'));
            }
        } else {
            // المستخدم العادي يرسل طلب موافقة
            const confirmed = confirm(`سيتم إرسال طلب حذف الدواء "${Utils.escapeHTML(record.name || '')}" إلى مدير النظام للموافقة.\n\nهل تريد المتابعة؟`);
            if (!confirmed) return;

            Loading.show();
            try {
                // إنشاء طلب موافقة
                const requestData = {
                    medicationId: id,
                    medicationData: record,
                    requestedBy: {
                        id: AppState.currentUser?.id || '',
                        name: AppState.currentUser?.name || '',
                        email: AppState.currentUser?.email || '',
                        role: AppState.currentUser?.role || ''
                    },
                    requestedById: AppState.currentUser?.id || '',
                    reason: 'طلب حذف دواء'
                };

                const result = await GoogleIntegration.sendRequest({
                    action: 'addMedicationDeletionRequest',
                    data: requestData
                });

                if (result && result.success) {
                    Loading.hide();
                    Notification.success('تم إرسال طلب الحذف إلى مدير النظام للموافقة');
                    
                    // إرسال إشعار للمدير
                    this.notifyAdminAboutDeletionRequest(record);
                    
                    // تحديث تبويب طلبات الموافقة إذا كان مفتوحاً
                    if (this.state.activeTab === 'approvals') {
                        setTimeout(() => {
                            this.renderApprovalsTab();
                        }, 500);
                    }
                    
                    // تحديث قائمة الأدوية
                    this.renderMedicationsTab();
                } else {
                    throw new Error(result.message || 'فشل إرسال الطلب');
                }
            } catch (error) {
                Loading.hide();
                Utils.safeError('خطأ في إرسال طلب الحذف:', error);
                Notification.error('تعذر إرسال طلب الحذف: ' + (error.message || 'حدث خطأ غير معروف'));
            }
        }
    },

    /**
     * التحقق من أن المستخدم الحالي هو مدير
     */
    isCurrentUserAdmin() {
        if (typeof Permissions !== 'undefined' && typeof Permissions.isCurrentUserAdmin === 'function') {
            return Permissions.isCurrentUserAdmin();
        }
        const userRole = (AppState.currentUser?.role || '').toLowerCase();
        return userRole === 'admin' || userRole === 'مدير';
    },

    /**
     * إرسال إشعار للمدير عند طلب حذف دواء
     */
    async notifyAdminAboutDeletionRequest(medication) {
        try {
            // الحصول على جميع المستخدمين المدراء
            const usersResult = await GoogleIntegration.sendRequest({
                action: 'readFromSheet',
                data: { sheetName: 'Users' }
            });

            if (usersResult && usersResult.success && Array.isArray(usersResult.data)) {
                const admins = usersResult.data.filter(user => {
                    const role = (user.role || '').toLowerCase();
                    return role === 'admin' || role === 'مدير';
                });

                // إرسال إشعار لكل مدير
                for (const admin of admins) {
                    if (admin.id) {
                        await GoogleIntegration.sendRequest({
                            action: 'addNotification',
                            data: {
                                userId: admin.id,
                                title: 'طلب موافقة على حذف دواء',
                                message: `طلب ${AppState.currentUser?.name || 'مستخدم'} الموافقة على حذف الدواء "${medication.name || ''}"`,
                                type: 'approval_request',
                                priority: 'high',
                                link: '#clinic-approvals',
                                data: {
                                    module: 'clinic',
                                    action: 'medication_deletion',
                                    medicationId: medication.id
                                }
                            }
                        }).catch(error => {
                            Utils.safeWarn('فشل إرسال الإشعار للمدير:', error);
                        });
                    }
                }
            }
        } catch (error) {
            Utils.safeWarn('خطأ في إرسال الإشعارات:', error);
        }
    },

    /**
     * إرسال إشعار للمدير عند طلب احتياج
     */
    async notifyAdminAboutSupplyRequest(request) {
        try {
            // الحصول على جميع المستخدمين المدراء
            const usersResult = await GoogleIntegration.sendRequest({
                action: 'readFromSheet',
                data: { sheetName: 'Users' }
            });

            if (usersResult && usersResult.success && Array.isArray(usersResult.data)) {
                const admins = usersResult.data.filter(user => {
                    const role = (user.role || '').toLowerCase();
                    return role === 'admin' || role === 'مدير';
                });

                const typeLabel = {
                    'medication': 'أدوية',
                    'equipment': 'أجهزة طبية',
                    'supplies': 'مستلزمات طبية',
                    'other': 'أخرى'
                }[request.type] || request.type || 'غير محدد';

                // إرسال إشعار لكل مدير
                for (const admin of admins) {
                    if (admin.id) {
                        await GoogleIntegration.sendRequest({
                            action: 'addNotification',
                            data: {
                                userId: admin.id,
                                title: 'طلب موافقة على احتياج',
                                message: `طلب ${AppState.currentUser?.name || 'مستخدم'} الموافقة على ${typeLabel}: "${request.itemName || ''}"`,
                                type: 'approval_request',
                                priority: request.priority === 'urgent' ? 'high' : 'normal',
                                link: '#clinic-approvals',
                                data: {
                                    module: 'clinic',
                                    action: 'supply_request',
                                    requestId: request.id
                                }
                            }
                        }).catch(error => {
                            Utils.safeWarn('فشل إرسال الإشعار للمدير:', error);
                        });
                    }
                }
            }
        } catch (error) {
            Utils.safeWarn('خطأ في إرسال الإشعارات:', error);
        }
    },

    exportMedicationsToExcel() {
        const medications = this.getFilteredMedications();
        if (medications.length === 0) {
            Notification?.info?.('لا توجد بيانات لتصديرها');
            return;
        }
        if (typeof XLSX === 'undefined') {
            Notification?.error?.('مكتبة Excel غير متوفرة');
            return;
        }

        const excelData = medications.map((item) => {
            const quantityAdded = item.quantityAdded ?? item.quantity ?? 0;
            const remainingQuantity = item.remainingQuantity ?? item.quantity ?? 0;
            const dispensed = Math.max(0, quantityAdded - remainingQuantity);
            return {
                'اسم الدواء': item.name || '',
                'نوع الدواء': item.type || '',
                'الاستخدام': item.usage || item.notes || '',
                'تاريخ الشراء': item.purchaseDate ? this.formatDate(item.purchaseDate) : '',
                'تاريخ انتهاء الصلاحية': item.expiryDate ? this.formatDate(item.expiryDate) : '',
                'الحالة': item.status || 'ساري',
                'عدد الأيام المتبقية': item.daysRemaining ?? '',
                'الرصيد': remainingQuantity,
                'المنصرف': dispensed
            };
        });

        const workbook = XLSX.utils.book_new();
        const worksheet = XLSX.utils.json_to_sheet(excelData);
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Medications');
        const fileName = `Clinic_Medications_${new Date().toISOString().slice(0, 10)}.xlsx`;
        XLSX.writeFile(workbook, fileName);
    },

    exportMedicationsToPDF() {
        const medications = this.getFilteredMedications();
        if (medications.length === 0) {
            Notification?.info?.('لا توجد بيانات لتصديرها');
            return;
        }

        const rows = medications.map((item) => {
            const quantityAdded = item.quantityAdded ?? item.quantity ?? 0;
            const remainingQuantity = item.remainingQuantity ?? item.quantity ?? 0;
            const dispensed = Math.max(0, quantityAdded - remainingQuantity);
            return `
            <tr>
                <td>${Utils.escapeHTML(item.name || '')}</td>
                <td>${Utils.escapeHTML(item.type || '')}</td>
                <td>${Utils.escapeHTML(item.usage || item.notes || '—')}</td>
                <td>${this.formatDate(item.purchaseDate)}</td>
                <td>${item.expiryDate ? this.formatDate(item.expiryDate) : '—'}</td>
                <td>${Utils.escapeHTML(item.status || 'ساري')}</td>
                <td>${item.daysRemaining ?? '—'}</td>
                <td class="text-center">${remainingQuantity}</td>
                <td class="text-center">${dispensed}</td>
            </tr>
        `;
        }).join('');

        const content = `
            <table>
                <thead>
                    <tr>
                        <th>اسم الدواء</th>
                        <th>نوع الدواء</th>
                        <th>الاستخدام</th>
                        <th>تاريخ الشراء</th>
                        <th>تاريخ انتهاء الصلاحية</th>
                        <th>الحالة</th>
                        <th>عدد الأيام المتبقية</th>
                        <th>الرصيد</th>
                        <th>المنصرف</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows}
                </tbody>
            </table>
        `;

        const formCode = `CLINIC-MED-${new Date().toISOString().slice(0, 10)}`;
        const htmlContent = typeof FormHeader !== 'undefined' && FormHeader.generatePDFHTML
            ? FormHeader.generatePDFHTML(formCode, 'سجل الأدوية', content, false, true)
            : `<html><body>${content}</body></html>`;

        try {
            const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const printWindow = window.open(url, '_blank');
            if (printWindow) {
                printWindow.onload = () => {
                    setTimeout(() => {
                        printWindow.print();
                        setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }, 400);
                };
            } else {
                Notification?.error?.('يرجى السماح للنوافذ المنبثقة لتصدير PDF');
            }
        } catch (error) {
            Utils.safeError('فشل تصدير سجل الأدوية:', error);
            Notification?.error?.('تعذر تصدير سجل الأدوية');
        }
    },

    renderSickLeaveTab() {
        const panel = document.querySelector('.clinic-tab-panel[data-tab-panel="sickLeave"]');
        if (!panel) return;

        const filters = this.state.filters.sickLeave || {};
        const leaves = this.getFilteredSickLeaves();
        const departments = this.getClinicDepartments();

        const rows = leaves.map((item) => {
            const name = item.employeeName || item.personName || '';
            const department = item.employeeDepartment || '—';
            const start = this.formatDate(item.startDate);
            const end = this.formatDate(item.endDate);
            const days = item.daysCount ?? this.calculateSickLeaveDays(item.startDate, item.endDate);
            const doctor = item.treatingDoctor || '—';
            return `
                <tr>
                    <td>${Utils.escapeHTML(name)}</td>
                    <td>${Utils.escapeHTML(department)}</td>
                    <td>${start}</td>
                    <td>${end}</td>
                    <td>${days}</td>
                    <td>${Utils.escapeHTML(doctor)}</td>
                    <td class="text-center">
                        <div class="flex items-center justify-center gap-2">
                            <button type="button" class="btn-icon btn-icon-primary" data-action="view-sick-leave" data-id="${Utils.escapeHTML(item.id || '')}">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button type="button" class="btn-icon btn-icon-warning" data-action="edit-sick-leave" data-id="${Utils.escapeHTML(item.id || '')}">
                                <i class="fas fa-edit"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        const tableHtml = leaves.length
            ? `
                <div class="table-wrapper" style="overflow-x: auto;">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>اسم الموظف</th>
                                <th>القسم / الإدارة</th>
                                <th>تاريخ البداية</th>
                                <th>تاريخ النهاية</th>
                                <th>عدد الأيام</th>
                                <th>الطبيب المعالج</th>
                                <th class="text-center">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows}
                        </tbody>
                    </table>
                </div>
            `
            : this.renderEmptyState('لا توجد إجازات مرضية مسجلة.');

        panel.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div class="flex flex-wrap items-center gap-2">
                    <div class="relative">
                        <input type="text" id="sick-leave-search" class="form-input pr-10" placeholder="بحث بالاسم أو القسم" value="${Utils.escapeHTML(filters.search || '')}">
                        <i class="fas fa-search absolute top-3 right-3 text-gray-400"></i>
                    </div>
                    <select id="sick-leave-department" class="form-input">
                        <option value="">جميع الإدارات</option>
                        ${departments.map((department) => `
                            <option value="${Utils.escapeHTML(department)}" ${filters.department === department ? 'selected' : ''}>${Utils.escapeHTML(department)}</option>
                        `).join('')}
                    </select>
                    <input type="date" id="sick-leave-date-from" class="form-input" value="${filters.dateFrom || ''}" title="من تاريخ">
                    <input type="date" id="sick-leave-date-to" class="form-input" value="${filters.dateTo || ''}" title="إلى تاريخ">
                </div>
                <div class="flex items-center gap-2">
                    <button type="button" class="btn-secondary" id="sick-leave-export-pdf-btn">
                        <i class="fas fa-file-pdf ml-2"></i>تصدير PDF
                    </button>
                    <button type="button" class="btn-success" id="sick-leave-export-excel-btn">
                        <i class="fas fa-file-excel ml-2"></i>تصدير Excel
                    </button>
                    <button type="button" class="btn-primary" id="sick-leave-add-btn">
                        <i class="fas fa-plus ml-2"></i>إضافة جديد
                    </button>
                </div>
            </div>
            ${tableHtml}
        `;

        this.bindSickLeaveTabEvents(panel);
    },

    bindSickLeaveTabEvents(panel) {
        const searchInput = panel.querySelector('#sick-leave-search');
        const departmentSelect = panel.querySelector('#sick-leave-department');
        const dateFromInput = panel.querySelector('#sick-leave-date-from');
        const dateToInput = panel.querySelector('#sick-leave-date-to');
        const addBtn = panel.querySelector('#sick-leave-add-btn');
        const exportPdfBtn = panel.querySelector('#sick-leave-export-pdf-btn');
        const exportExcelBtn = panel.querySelector('#sick-leave-export-excel-btn');

        if (searchInput) {
            searchInput.addEventListener('input', (event) => {
                this.state.filters.sickLeave.search = event.target.value.trim();
                this.renderSickLeaveTab();
            });
        }

        if (departmentSelect) {
            departmentSelect.addEventListener('change', (event) => {
                this.state.filters.sickLeave.department = event.target.value;
                this.renderSickLeaveTab();
            });
        }

        if (dateFromInput) {
            dateFromInput.addEventListener('change', (event) => {
                this.state.filters.sickLeave.dateFrom = event.target.value;
                this.renderSickLeaveTab();
            });
        }

        if (dateToInput) {
            dateToInput.addEventListener('change', (event) => {
                this.state.filters.sickLeave.dateTo = event.target.value;
                this.renderSickLeaveTab();
            });
        }

        addBtn?.addEventListener('click', () => this.showSickLeaveForm());
        exportPdfBtn?.addEventListener('click', () => this.exportSickLeaveToPDF());
        exportExcelBtn?.addEventListener('click', () => this.exportSickLeaveToExcel());

        panel.querySelectorAll('[data-action="view-sick-leave"]').forEach((btn) => {
            btn.addEventListener('click', () => this.viewSickLeaveRecord(btn.getAttribute('data-id')));
        });
        panel.querySelectorAll('[data-action="edit-sick-leave"]').forEach((btn) => {
            btn.addEventListener('click', () => this.editSickLeave(btn.getAttribute('data-id')));
        });
    },

    viewSickLeaveRecord(id) {
        const record = this.getSickLeaves().find((item) => item.id === id);
        if (!record) {
            Notification?.error?.('تعذر العثور على الإجازة المرضية المطلوبة');
            return;
        }

        const name = record.employeeName || record.personName || '';
        const department = record.employeeDepartment || '—';
        const start = this.formatDate(record.startDate);
        const end = this.formatDate(record.endDate);
        const days = record.daysCount ?? this.calculateSickLeaveDays(record.startDate, record.endDate);
        const doctor = record.treatingDoctor || '—';

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 740px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل الإجازة المرضية</h2>
                    <button type="button" class="modal-close">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body space-y-4">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="text-sm font-semibold text-gray-600">الاسم</label>
                            <p class="text-gray-800">${Utils.escapeHTML(name)}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">القسم / الإدارة</label>
                            <p class="text-gray-800">${Utils.escapeHTML(department)}</p>
                        </div>
                        ${record.employeeCode ? `
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الكود الوظيفي</label>
                                <p class="text-gray-800">${Utils.escapeHTML(record.employeeCode)}</p>
                            </div>
                        ` : ''}
                        <div>
                            <label class="text-sm font-semibold text-gray-600">الطبيب المعالج</label>
                            <p class="text-gray-800">${Utils.escapeHTML(doctor)}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">تاريخ البداية</label>
                            <p class="text-gray-800">${start}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">تاريخ النهاية</label>
                            <p class="text-gray-800">${end}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">عدد الأيام</label>
                            <p class="text-gray-800">${days}</p>
                        </div>
                    </div>
                    <div>
                        <label class="text-sm font-semibold text-gray-600">سبب الإجازة</label>
                        <p class="text-gray-800 whitespace-pre-line">${Utils.escapeHTML(record.reason || '')}</p>
                    </div>
                    ${record.medicalNotes ? `
                        <div>
                            <label class="text-sm font-semibold text-gray-600">ملاحظات طبية</label>
                            <p class="text-gray-800 whitespace-pre-line">${Utils.escapeHTML(record.medicalNotes || '')}</p>
                        </div>
                    ` : ''}
                    <div class="text-sm text-gray-500 border-t pt-3">
                        ${record.createdBy?.name ? `تم التسجيل بواسطة: ${Utils.escapeHTML(record.createdBy.name)}` : ''}
                        ${record.createdAt ? `<span class="ml-2">بتاريخ ${this.formatDate(record.createdAt, true)}</span>` : ''}
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary modal-close-btn">إغلاق</button>
                    <button type="button" class="btn-secondary modal-print-btn">
                        <i class="fas fa-print ml-2"></i>طباعة
                    </button>
                    <button type="button" class="btn-primary modal-edit-btn">
                        <i class="fas fa-edit ml-2"></i>تعديل
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        const closeModal = () => modal.remove();

        modal.querySelectorAll('.modal-close, .modal-close-btn').forEach((btn) => btn.addEventListener('click', closeModal));
        modal.querySelector('.modal-edit-btn')?.addEventListener('click', () => {
            closeModal();
            this.showSickLeaveForm(record);
        });
        modal.querySelector('.modal-print-btn')?.addEventListener('click', () => this.printSickLeaveRecord(record.id));
        modal.addEventListener('click', (event) => {
            if (event.target === modal) closeModal();
        });
    },

    editSickLeave(id) {
        const record = this.getSickLeaves().find((item) => item.id === id);
        if (!record) {
            Notification?.error?.('تعذر العثور على الإجازة المرضية');
            return;
        }
        this.showSickLeaveForm(record);
    },

    printSickLeaveRecord(id) {
        const record = this.getSickLeaves().find((item) => item.id === id);
        if (!record) {
            Notification?.error?.('تعذر العثور على الإجازة المرضية للطباعة');
            return;
        }

        const name = record.employeeName || record.personName || '';
        const department = record.employeeDepartment || '—';
        const doctor = record.treatingDoctor || '—';
        const days = record.daysCount ?? this.calculateSickLeaveDays(record.startDate, record.endDate);

        const content = `
            <table>
                <tr><th>الاسم</th><td>${Utils.escapeHTML(name)}</td></tr>
                <tr><th>القسم / الإدارة</th><td>${Utils.escapeHTML(department)}</td></tr>
                ${record.employeeCode ? `<tr><th>الكود الوظيفي</th><td>${Utils.escapeHTML(record.employeeCode)}</td></tr>` : ''}
                <tr><th>تاريخ البداية</th><td>${this.formatDate(record.startDate)}</td></tr>
                <tr><th>تاريخ النهاية</th><td>${this.formatDate(record.endDate)}</td></tr>
                <tr><th>عدد الأيام</th><td>${days}</td></tr>
                <tr><th>الطبيب المعالج</th><td>${Utils.escapeHTML(doctor)}</td></tr>
            </table>
            <div class="section-title">سبب الإجازة</div>
            <div class="description">${Utils.escapeHTML(record.reason || '')}</div>
            ${record.medicalNotes ? `
                <div class="section-title">ملاحظات طبية</div>
                <div class="description">${Utils.escapeHTML(record.medicalNotes || '')}</div>
            ` : ''}
        `;

        const formCode = `SICK-LEAVE-${record.id}`;
        const htmlContent = typeof FormHeader !== 'undefined' && FormHeader.generatePDFHTML
            ? FormHeader.generatePDFHTML(formCode, 'نموذج إجازة مرضية', content, false, true, {}, record.createdAt, record.updatedAt)
            : `<html><body>${content}</body></html>`;

        try {
            const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const printWindow = window.open(url, '_blank');
            if (printWindow) {
                printWindow.onload = () => {
                    setTimeout(() => {
                        printWindow.print();
                        setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }, 400);
                };
            } else {
                Notification?.error?.('يرجى السماح للنوافذ المنبثقة للطباعة');
            }
        } catch (error) {
            Utils.safeError('فشل طباعة الإجازة المرضية:', error);
            Notification?.error?.('تعذر طباعة الإجازة المرضية');
        }
    },

    exportSickLeaveToExcel() {
        const leaves = this.getFilteredSickLeaves();
        if (leaves.length === 0) {
            Notification?.info?.('لا توجد بيانات لتصديرها');
            return;
        }
        if (typeof XLSX === 'undefined') {
            Notification?.error?.('مكتبة Excel غير متوفرة');
            return;
        }

        const excelData = leaves.map((item) => ({
            'الاسم': item.employeeName || item.personName || '',
            'القسم': item.employeeDepartment || '',
            'تاريخ البداية': this.formatDate(item.startDate),
            'تاريخ النهاية': this.formatDate(item.endDate),
            'عدد الأيام': item.daysCount ?? this.calculateSickLeaveDays(item.startDate, item.endDate),
            'الطبيب المعالج': item.treatingDoctor || '',
            'السبب': item.reason || '',
            'ملاحظات طبية': item.medicalNotes || ''
        }));

        const workbook = XLSX.utils.book_new();
        const worksheet = XLSX.utils.json_to_sheet(excelData);
        XLSX.utils.book_append_sheet(workbook, worksheet, 'SickLeave');
        const fileName = `Clinic_SickLeave_${new Date().toISOString().slice(0, 10)}.xlsx`;
        XLSX.writeFile(workbook, fileName);
    },

    exportSickLeaveToPDF() {
        const leaves = this.getFilteredSickLeaves();
        if (leaves.length === 0) {
            Notification?.info?.('لا توجد بيانات لتصديرها');
            return;
        }

        const rows = leaves.map((item) => `
            <tr>
                <td>${Utils.escapeHTML(item.employeeName || item.personName || '')}</td>
                <td>${Utils.escapeHTML(item.employeeDepartment || '')}</td>
                <td>${this.formatDate(item.startDate)}</td>
                <td>${this.formatDate(item.endDate)}</td>
                <td>${item.daysCount ?? this.calculateSickLeaveDays(item.startDate, item.endDate)}</td>
                <td>${Utils.escapeHTML(item.treatingDoctor || '')}</td>
            </tr>
        `).join('');

        const content = `
            <table>
                <thead>
                    <tr>
                        <th>الاسم</th>
                        <th>القسم</th>
                        <th>تاريخ البداية</th>
                        <th>تاريخ النهاية</th>
                        <th>عدد الأيام</th>
                        <th>الطبيب المعالج</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows}
                </tbody>
            </table>
        `;

        const formCode = `SICK-LEAVE-REPORT-${new Date().toISOString().slice(0, 10)}`;
        const htmlContent = typeof FormHeader !== 'undefined' && FormHeader.generatePDFHTML
            ? FormHeader.generatePDFHTML(formCode, 'تقرير الإجازات المرضية', content, false, true)
            : `<html><body>${content}</body></html>`;

        try {
            const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const printWindow = window.open(url, '_blank');
            if (printWindow) {
                printWindow.onload = () => {
                    setTimeout(() => {
                        printWindow.print();
                        setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }, 400);
                };
            } else {
                Notification?.error?.('يرجى السماح للنوافذ المنبثقة لتصدير PDF');
            }
        } catch (error) {
            Utils.safeError('فشل تصدير تقرير الإجازات المرضية:', error);
            Notification?.error?.('تعذر تصدير تقرير الإجازات المرضية');
        }
    },

    renderInjuriesTab() {
        const panel = document.querySelector('.clinic-tab-panel[data-tab-panel="injuries"]');
        if (!panel) return;

        const filters = this.state.filters.injuries || {};
        const injuries = this.getFilteredInjuries();
        const departments = this.getClinicDepartments();

        const rows = injuries.map((item) => {
            const name = item.employeeName || item.personName || '';
            const department = item.department || item.employeeDepartment || '—';
            const date = this.formatDate(item.injuryDate, true);
            const status = item.status || 'قيد المتابعة';
            const attachmentsCount = Array.isArray(item.attachments) ? item.attachments.length : 0;
            return `
                <tr>
                    <td>${Utils.escapeHTML(name)}</td>
                    <td>${Utils.escapeHTML(department)}</td>
                    <td>${date}</td>
                    <td>${Utils.escapeHTML(item.injuryType || '')}</td>
                    <td>
                        <span class="badge ${this.getInjuryStatusBadgeClass(status)}">${Utils.escapeHTML(status)}</span>
                    </td>
                    <td class="text-center">${attachmentsCount}</td>
                    <td class="text-center">
                        <div class="flex items-center justify-center gap-2">
                            <button type="button" class="btn-icon btn-icon-primary" data-action="view-injury" data-id="${Utils.escapeHTML(item.id || '')}">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button type="button" class="btn-icon btn-icon-warning" data-action="edit-injury" data-id="${Utils.escapeHTML(item.id || '')}">
                                <i class="fas fa-edit"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        const tableHtml = injuries.length
            ? `
                <div class="table-wrapper" style="overflow-x: auto;">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>اسم المصاب</th>
                                <th>الإدارة / القسم</th>
                                <th>تاريخ الإصابة</th>
                                <th>نوع الإصابة</th>
                                <th>الحالة</th>
                                <th>عدد المرفقات</th>
                                <th class="text-center">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows}
                        </tbody>
                    </table>
                </div>
            `
            : this.renderEmptyState('لا توجد إصابات طبية مسجلة.');

        panel.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div class="flex flex-wrap items-center gap-2">
                    <div class="relative">
                        <input type="text" id="injuries-search" class="form-input pr-10" placeholder="بحث بالاسم أو الكود أو نوع الإصابة" value="${Utils.escapeHTML(filters.search || '')}">
                        <i class="fas fa-search absolute top-3 right-3 text-gray-400"></i>
                    </div>
                    <select id="injuries-status" class="form-input">
                        <option value="all" ${filters.status === 'all' ? 'selected' : ''}>جميع الحالات</option>
                        <option value="قيد المتابعة" ${filters.status === 'قيد المتابعة' ? 'selected' : ''}>قيد المتابعة</option>
                        <option value="تم الشفاء" ${filters.status === 'تم الشفاء' ? 'selected' : ''}>تم الشفاء</option>
                        <option value="مغلق" ${filters.status === 'مغلق' ? 'selected' : ''}>مغلق</option>
                    </select>
                    <select id="injuries-department" class="form-input">
                        <option value="">جميع الإدارات</option>
                        ${departments.map((department) => `
                            <option value="${Utils.escapeHTML(department)}" ${filters.department === department ? 'selected' : ''}>${Utils.escapeHTML(department)}</option>
                        `).join('')}
                    </select>
                    <input type="date" id="injuries-date-from" class="form-input" value="${filters.dateFrom || ''}" title="من تاريخ">
                    <input type="date" id="injuries-date-to" class="form-input" value="${filters.dateTo || ''}" title="إلى تاريخ">
                </div>
                <div class="flex items-center gap-2">
                    <button type="button" class="btn-secondary" id="injuries-export-pdf-btn">
                        <i class="fas fa-file-pdf ml-2"></i>تصدير PDF
                    </button>
                    <button type="button" class="btn-success" id="injuries-export-excel-btn">
                        <i class="fas fa-file-excel ml-2"></i>تصدير Excel
                    </button>
                    <button type="button" class="btn-primary" id="injuries-add-btn">
                        <i class="fas fa-plus ml-2"></i>إضافة جديد
                    </button>
                </div>
            </div>
            ${tableHtml}
        `;

        this.bindInjuriesTabEvents(panel);
    },

    bindInjuriesTabEvents(panel) {
        const searchInput = panel.querySelector('#injuries-search');
        const statusSelect = panel.querySelector('#injuries-status');
        const departmentSelect = panel.querySelector('#injuries-department');
        const dateFromInput = panel.querySelector('#injuries-date-from');
        const dateToInput = panel.querySelector('#injuries-date-to');
        const addBtn = panel.querySelector('#injuries-add-btn');
        const exportPdfBtn = panel.querySelector('#injuries-export-pdf-btn');
        const exportExcelBtn = panel.querySelector('#injuries-export-excel-btn');

        if (searchInput) {
            searchInput.addEventListener('input', (event) => {
                this.state.filters.injuries.search = event.target.value.trim();
                this.renderInjuriesTab();
            });
        }

        if (statusSelect) {
            statusSelect.addEventListener('change', (event) => {
                this.state.filters.injuries.status = event.target.value;
                this.renderInjuriesTab();
            });
        }

        if (departmentSelect) {
            departmentSelect.addEventListener('change', (event) => {
                this.state.filters.injuries.department = event.target.value;
                this.renderInjuriesTab();
            });
        }

        if (dateFromInput) {
            dateFromInput.addEventListener('change', (event) => {
                this.state.filters.injuries.dateFrom = event.target.value;
                this.renderInjuriesTab();
            });
        }

        if (dateToInput) {
            dateToInput.addEventListener('change', (event) => {
                this.state.filters.injuries.dateTo = event.target.value;
                this.renderInjuriesTab();
            });
        }

        addBtn?.addEventListener('click', () => this.showInjuryForm());
        exportPdfBtn?.addEventListener('click', () => this.exportInjuriesToPDF());
        exportExcelBtn?.addEventListener('click', () => this.exportInjuriesToExcel());

        panel.querySelectorAll('[data-action="view-injury"]').forEach((btn) => {
            btn.addEventListener('click', () => this.viewInjuryRecord(btn.getAttribute('data-id')));
        });
        panel.querySelectorAll('[data-action="edit-injury"]').forEach((btn) => {
            btn.addEventListener('click', () => this.editInjury(btn.getAttribute('data-id')));
        });
    },

    // ===== قسم تحليل بيانات المترددين على العيادة =====
    
    /**
     * جمع وتحليل بيانات المترددين على العيادة
     */
    analyzeClinicVisitsData() {
        const visits = AppState.appData.clinicVisits || [];
        const sickLeaves = AppState.appData.sickLeave || [];
        const injuries = AppState.appData.injuries || [];

        // دمج جميع البيانات في مصدر واحد للتحليل
        const allRecords = [
            ...visits.map(v => ({
                type: 'زيارة',
                personType: v.personType === 'contractor' ? 'مقاول' : 'موظف',
                name: v.employeeName || v.contractorName || v.externalName || '',
                jobTitle: v.employeePosition || v.position || '-',
                location: v.employeeLocation || v.workArea || '-',
                department: v.employeeDepartment || v.department || '-',
                diagnosis: v.diagnosis || '-',
                date: v.visitDate || v.createdAt
            })),
            ...sickLeaves.map(s => ({
                type: 'إجازة مرضية',
                personType: s.personType === 'contractor' ? 'مقاول' : 'موظف',
                name: s.employeeName || s.personName || '',
                jobTitle: s.employeePosition || '-',
                location: '-',
                department: s.employeeDepartment || s.department || '-',
                diagnosis: s.reason || '-',
                date: s.startDate || s.createdAt
            })),
            ...injuries.map(i => ({
                type: 'إصابة',
                personType: i.personType === 'contractor' ? 'مقاول' : 'موظف',
                name: i.employeeName || i.personName || '',
                jobTitle: '-',
                location: i.injuryLocation || '-',
                department: i.employeeDepartment || i.department || '-',
                diagnosis: i.injuryType || '-',
                date: i.injuryDate || i.createdAt
            }))
        ];

        // التحليل حسب الوظيفة (Job Title)
        const byJobTitle = {};
        allRecords.forEach(record => {
            const key = record.jobTitle;
            if (!byJobTitle[key]) {
                byJobTitle[key] = { total: 0, employees: 0, contractors: 0, visits: 0, sickLeaves: 0, injuries: 0 };
            }
            byJobTitle[key].total++;
            if (record.personType === 'موظف') byJobTitle[key].employees++;
            if (record.personType === 'مقاول') byJobTitle[key].contractors++;
            if (record.type === 'زيارة') byJobTitle[key].visits++;
            if (record.type === 'إجازة مرضية') byJobTitle[key].sickLeaves++;
            if (record.type === 'إصابة') byJobTitle[key].injuries++;
        });

        // التحليل حسب مكان العمل (Location)
        const byLocation = {};
        allRecords.forEach(record => {
            const key = record.location;
            if (!byLocation[key]) {
                byLocation[key] = { total: 0, employees: 0, contractors: 0, visits: 0, sickLeaves: 0, injuries: 0 };
            }
            byLocation[key].total++;
            if (record.personType === 'موظف') byLocation[key].employees++;
            if (record.personType === 'مقاول') byLocation[key].contractors++;
            if (record.type === 'زيارة') byLocation[key].visits++;
            if (record.type === 'إجازة مرضية') byLocation[key].sickLeaves++;
            if (record.type === 'إصابة') byLocation[key].injuries++;
        });

        // التحليل حسب الإدارة (Department)
        const byDepartment = {};
        allRecords.forEach(record => {
            const key = record.department;
            if (!byDepartment[key]) {
                byDepartment[key] = { total: 0, employees: 0, contractors: 0, visits: 0, sickLeaves: 0, injuries: 0 };
            }
            byDepartment[key].total++;
            if (record.personType === 'موظف') byDepartment[key].employees++;
            if (record.personType === 'مقاول') byDepartment[key].contractors++;
            if (record.type === 'زيارة') byDepartment[key].visits++;
            if (record.type === 'إجازة مرضية') byDepartment[key].sickLeaves++;
            if (record.type === 'إصابة') byDepartment[key].injuries++;
        });

        // التحليل حسب التشخيص (Diagnosis)
        const byDiagnosis = {};
        allRecords.forEach(record => {
            const key = record.diagnosis;
            if (!byDiagnosis[key]) {
                byDiagnosis[key] = { total: 0, employees: 0, contractors: 0, visits: 0, sickLeaves: 0, injuries: 0 };
            }
            byDiagnosis[key].total++;
            if (record.personType === 'موظف') byDiagnosis[key].employees++;
            if (record.personType === 'مقاول') byDiagnosis[key].contractors++;
            if (record.type === 'زيارة') byDiagnosis[key].visits++;
            if (record.type === 'إجازة مرضية') byDiagnosis[key].sickLeaves++;
            if (record.type === 'إصابة') byDiagnosis[key].injuries++;
        });

        return {
            totalRecords: allRecords.length,
            totalEmployees: allRecords.filter(r => r.personType === 'موظف').length,
            totalContractors: allRecords.filter(r => r.personType === 'مقاول').length,
            totalVisits: visits.length,
            totalSickLeaves: sickLeaves.length,
            totalInjuries: injuries.length,
            byJobTitle: Object.entries(byJobTitle).sort((a, b) => b[1].total - a[1].total),
            byLocation: Object.entries(byLocation).sort((a, b) => b[1].total - a[1].total),
            byDepartment: Object.entries(byDepartment).sort((a, b) => b[1].total - a[1].total),
            byDiagnosis: Object.entries(byDiagnosis).sort((a, b) => b[1].total - a[1].total)
        };
    },

    /**
     * عرض قسم التحليل داخل تبويب "سجل التردد"
     */
    renderAnalyticsInsideVisitsTab(panel) {
        if (!panel) return;

        const analytics = this.analyzeClinicVisitsData();

        // إنشاء جداول التحليل
        const createAnalysisTable = (title, data, iconClass) => {
            if (!data || data.length === 0) {
                return `
                    <div class="content-card mb-4">
                        <div class="card-header">
                            <h3 class="card-title"><i class="${iconClass} ml-2"></i>${title}</h3>
                        </div>
                        <div class="card-body">
                            <p class="text-gray-500 text-center py-4">لا توجد بيانات متاحة</p>
                        </div>
                    </div>
                `;
            }

            const rows = data.map(([key, stats]) => `
                <tr>
                    <td class="font-semibold">${Utils.escapeHTML(key)}</td>
                    <td class="text-center font-bold text-blue-600">${stats.total}</td>
                    <td class="text-center">${stats.employees}</td>
                    <td class="text-center">${stats.contractors}</td>
                    <td class="text-center text-green-600">${stats.visits}</td>
                    <td class="text-center text-yellow-600">${stats.sickLeaves}</td>
                    <td class="text-center text-red-600">${stats.injuries}</td>
                </tr>
            `).join('');

            return `
                <div class="content-card mb-4">
                    <div class="card-header">
                        <h3 class="card-title"><i class="${iconClass} ml-2"></i>${title}</h3>
                    </div>
                    <div class="card-body">
                        <div class="table-wrapper" style="overflow-x: auto;">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>${title}</th>
                                        <th class="text-center">الإجمالي</th>
                                        <th class="text-center">موظفين</th>
                                        <th class="text-center">مقاولين</th>
                                        <th class="text-center">زيارات</th>
                                        <th class="text-center">إجازات مرضية</th>
                                        <th class="text-center">إصابات</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${rows}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            `;
        };

        const content = `
            <div class="space-y-4">
                <!-- ملخص عام -->
                <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
                    <div class="content-card">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-users text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">إجمالي السجلات</p>
                                <p class="text-2xl font-bold text-gray-900">${analytics.totalRecords}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-green-100 text-green-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-user-tie text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">موظفين</p>
                                <p class="text-2xl font-bold text-gray-900">${analytics.totalEmployees}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-hard-hat text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">مقاولين</p>
                                <p class="text-2xl font-bold text-gray-900">${analytics.totalContractors}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-teal-100 text-teal-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-hospital-user text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">زيارات العيادة</p>
                                <p class="text-2xl font-bold text-gray-900">${analytics.totalVisits}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-yellow-100 text-yellow-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-notes-medical text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">إجازات مرضية</p>
                                <p class="text-2xl font-bold text-gray-900">${analytics.totalSickLeaves}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-user-injured text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">إصابات</p>
                                <p class="text-2xl font-bold text-gray-900">${analytics.totalInjuries}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- أزرار التصدير -->
                <div class="flex justify-end gap-2 mb-4">
                    <button type="button" class="btn-secondary" id="visits-analytics-export-pdf-btn">
                        <i class="fas fa-file-pdf ml-2"></i>تصدير PDF
                    </button>
                    <button type="button" class="btn-success" id="visits-analytics-export-excel-btn">
                        <i class="fas fa-file-excel ml-2"></i>تصدير Excel
                    </button>
                </div>

                <!-- التحليل حسب الوظيفة -->
                ${createAnalysisTable('التحليل حسب الوظيفة', analytics.byJobTitle, 'fas fa-briefcase')}

                <!-- التحليل حسب مكان العمل -->
                ${createAnalysisTable('التحليل حسب مكان العمل', analytics.byLocation, 'fas fa-map-marker-alt')}

                <!-- التحليل حسب الإدارة -->
                ${createAnalysisTable('التحليل حسب الإدارة', analytics.byDepartment, 'fas fa-building')}

                <!-- التحليل حسب التشخيص -->
                ${createAnalysisTable('التحليل حسب التشخيص', analytics.byDiagnosis, 'fas fa-stethoscope')}
            </div>
        `;

        // الحفاظ على الرأس والأزرار الموجودة وإضافة المحتوى
        const existingHeader = panel.querySelector('.flex.flex-wrap.items-center.justify-between.gap-3.mb-4');
        const existingTabs = panel.querySelector('.flex.border-b.border-gray-200');
        
        // إنشاء container للتحليل
        const analyticsContainer = document.createElement('div');
        analyticsContainer.id = 'visits-analytics-content';
        analyticsContainer.innerHTML = content;
        
        // تنظيف المحتوى القديم مع الحفاظ على الرأس والتبويبات
        const oldContent = panel.querySelector('#visits-analytics-content');
        if (oldContent) oldContent.remove();
        
        // إضافة المحتوى بعد التبويبات
        if (existingTabs) {
            existingTabs.insertAdjacentElement('afterend', analyticsContainer);
        } else {
            panel.appendChild(analyticsContainer);
        }

        // ربط أحداث التصدير
        const exportPdfBtn = analyticsContainer.querySelector('#visits-analytics-export-pdf-btn');
        const exportExcelBtn = analyticsContainer.querySelector('#visits-analytics-export-excel-btn');
        
        exportPdfBtn?.addEventListener('click', () => this.exportAnalyticsToPDF());
        exportExcelBtn?.addEventListener('click', () => this.exportAnalyticsToExcel());
    },

    /**
     * عرض قسم تحليل بيانات المترددين
     */
    renderAnalyticsTab() {
        const panel = document.querySelector('.clinic-tab-panel[data-tab-panel="analytics"]');
        if (!panel) return;

        const analytics = this.analyzeClinicVisitsData();

        // إنشاء جداول التحليل
        const createAnalysisTable = (title, data, iconClass) => {
            if (!data || data.length === 0) {
                return `
                    <div class="content-card mb-4">
                        <div class="card-header">
                            <h3 class="card-title"><i class="${iconClass} ml-2"></i>${title}</h3>
                        </div>
                        <div class="card-body">
                            <p class="text-gray-500 text-center py-4">لا توجد بيانات متاحة</p>
                        </div>
                    </div>
                `;
            }

            const rows = data.map(([key, stats]) => `
                <tr>
                    <td class="font-semibold">${Utils.escapeHTML(key)}</td>
                    <td class="text-center font-bold text-blue-600">${stats.total}</td>
                    <td class="text-center">${stats.employees}</td>
                    <td class="text-center">${stats.contractors}</td>
                    <td class="text-center text-green-600">${stats.visits}</td>
                    <td class="text-center text-yellow-600">${stats.sickLeaves}</td>
                    <td class="text-center text-red-600">${stats.injuries}</td>
                </tr>
            `).join('');

            return `
                <div class="content-card mb-4">
                    <div class="card-header">
                        <h3 class="card-title"><i class="${iconClass} ml-2"></i>${title}</h3>
                    </div>
                    <div class="card-body">
                        <div class="table-wrapper" style="overflow-x: auto;">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>${title}</th>
                                        <th class="text-center">الإجمالي</th>
                                        <th class="text-center">موظفين</th>
                                        <th class="text-center">مقاولين</th>
                                        <th class="text-center">زيارات</th>
                                        <th class="text-center">إجازات مرضية</th>
                                        <th class="text-center">إصابات</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${rows}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            `;
        };

        panel.innerHTML = `
            <div class="space-y-4">
                <!-- ملخص عام -->
                <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
                    <div class="content-card">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-users text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">إجمالي السجلات</p>
                                <p class="text-2xl font-bold text-gray-900">${analytics.totalRecords}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-green-100 text-green-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-user-tie text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">موظفين</p>
                                <p class="text-2xl font-bold text-gray-900">${analytics.totalEmployees}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-hard-hat text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">مقاولين</p>
                                <p class="text-2xl font-bold text-gray-900">${analytics.totalContractors}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-teal-100 text-teal-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-hospital-user text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">زيارات العيادة</p>
                                <p class="text-2xl font-bold text-gray-900">${analytics.totalVisits}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-yellow-100 text-yellow-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-notes-medical text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">إجازات مرضية</p>
                                <p class="text-2xl font-bold text-gray-900">${analytics.totalSickLeaves}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-user-injured text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">إصابات</p>
                                <p class="text-2xl font-bold text-gray-900">${analytics.totalInjuries}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- أزرار التصدير -->
                <div class="flex justify-end gap-2 mb-4">
                    <button type="button" class="btn-secondary" id="analytics-export-pdf-btn">
                        <i class="fas fa-file-pdf ml-2"></i>تصدير PDF
                    </button>
                    <button type="button" class="btn-success" id="analytics-export-excel-btn">
                        <i class="fas fa-file-excel ml-2"></i>تصدير Excel
                    </button>
                </div>

                <!-- التحليل حسب الوظيفة -->
                ${createAnalysisTable('التحليل حسب الوظيفة', analytics.byJobTitle, 'fas fa-briefcase')}

                <!-- التحليل حسب مكان العمل -->
                ${createAnalysisTable('التحليل حسب مكان العمل', analytics.byLocation, 'fas fa-map-marker-alt')}

                <!-- التحليل حسب الإدارة -->
                ${createAnalysisTable('التحليل حسب الإدارة', analytics.byDepartment, 'fas fa-building')}

                <!-- التحليل حسب التشخيص -->
                ${createAnalysisTable('التحليل حسب التشخيص', analytics.byDiagnosis, 'fas fa-stethoscope')}
            </div>
        `;

        this.bindAnalyticsTabEvents(panel);
    },

    /**
     * ربط أحداث قسم التحليلات
     */
    bindAnalyticsTabEvents(panel) {
        const exportPdfBtn = panel.querySelector('#analytics-export-pdf-btn');
        const exportExcelBtn = panel.querySelector('#analytics-export-excel-btn');

        exportPdfBtn?.addEventListener('click', () => this.exportAnalyticsToPDF());
        exportExcelBtn?.addEventListener('click', () => this.exportAnalyticsToExcel());
    },

    /**
     * تصدير التحليلات إلى Excel
     */
    exportAnalyticsToExcel() {
        if (typeof XLSX === 'undefined') {
            Notification?.error?.('مكتبة Excel غير متوفرة');
            return;
        }

        const analytics = this.analyzeClinicVisitsData();
        const workbook = XLSX.utils.book_new();

        // ملخص عام
        const summaryData = [
            ['نوع البيانات', 'العدد'],
            ['إجمالي السجلات', analytics.totalRecords],
            ['موظفين', analytics.totalEmployees],
            ['مقاولين', analytics.totalContractors],
            ['زيارات العيادة', analytics.totalVisits],
            ['إجازات مرضية', analytics.totalSickLeaves],
            ['إصابات', analytics.totalInjuries]
        ];
        const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
        XLSX.utils.book_append_sheet(workbook, summarySheet, 'ملخص عام');

        // دالة مساعدة لإنشاء ورقة من البيانات
        const createSheet = (data, title) => {
            const sheetData = [
                [title, 'الإجمالي', 'موظفين', 'مقاولين', 'زيارات', 'إجازات مرضية', 'إصابات']
            ];
            data.forEach(([key, stats]) => {
                sheetData.push([
                    key,
                    stats.total,
                    stats.employees,
                    stats.contractors,
                    stats.visits,
                    stats.sickLeaves,
                    stats.injuries
                ]);
            });
            return XLSX.utils.aoa_to_sheet(sheetData);
        };

        // إضافة الأوراق
        XLSX.utils.book_append_sheet(workbook, createSheet(analytics.byJobTitle, 'الوظيفة'), 'حسب الوظيفة');
        XLSX.utils.book_append_sheet(workbook, createSheet(analytics.byLocation, 'المكان'), 'حسب المكان');
        XLSX.utils.book_append_sheet(workbook, createSheet(analytics.byDepartment, 'الإدارة'), 'حسب الإدارة');
        XLSX.utils.book_append_sheet(workbook, createSheet(analytics.byDiagnosis, 'التشخيص'), 'حسب التشخيص');

        const fileName = `Clinic_Analytics_${new Date().toISOString().slice(0, 10)}.xlsx`;
        XLSX.writeFile(workbook, fileName);
        Notification?.success?.('تم تصدير التحليلات بنجاح');
    },

    /**
     * تصدير التحليلات إلى PDF
     */
    exportAnalyticsToPDF() {
        const analytics = this.analyzeClinicVisitsData();

        // دالة مساعدة لإنشاء جدول HTML
        const createTable = (title, data) => {
            if (!data || data.length === 0) return '';
            
            const rows = data.map(([key, stats]) => `
                <tr>
                    <td>${Utils.escapeHTML(key)}</td>
                    <td class="text-center">${stats.total}</td>
                    <td class="text-center">${stats.employees}</td>
                    <td class="text-center">${stats.contractors}</td>
                    <td class="text-center">${stats.visits}</td>
                    <td class="text-center">${stats.sickLeaves}</td>
                    <td class="text-center">${stats.injuries}</td>
                </tr>
            `).join('');

            return `
                <div class="section-title">${title}</div>
                <table>
                    <thead>
                        <tr>
                            <th>${title}</th>
                            <th class="text-center">الإجمالي</th>
                            <th class="text-center">موظفين</th>
                            <th class="text-center">مقاولين</th>
                            <th class="text-center">زيارات</th>
                            <th class="text-center">إجازات مرضية</th>
                            <th class="text-center">إصابات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows}
                    </tbody>
                </table>
            `;
        };

        const content = `
            <div class="section-title">ملخص عام</div>
            <table>
                <tbody>
                    <tr><th>إجمالي السجلات</th><td>${analytics.totalRecords}</td></tr>
                    <tr><th>موظفين</th><td>${analytics.totalEmployees}</td></tr>
                    <tr><th>مقاولين</th><td>${analytics.totalContractors}</td></tr>
                    <tr><th>زيارات العيادة</th><td>${analytics.totalVisits}</td></tr>
                    <tr><th>إجازات مرضية</th><td>${analytics.totalSickLeaves}</td></tr>
                    <tr><th>إصابات</th><td>${analytics.totalInjuries}</td></tr>
                </tbody>
            </table>
            
            ${createTable('التحليل حسب الوظيفة', analytics.byJobTitle)}
            ${createTable('التحليل حسب مكان العمل', analytics.byLocation)}
            ${createTable('التحليل حسب الإدارة', analytics.byDepartment)}
            ${createTable('التحليل حسب التشخيص', analytics.byDiagnosis)}
        `;

        const formCode = `CLINIC-ANALYTICS-${new Date().toISOString().slice(0, 10)}`;
        const htmlContent = typeof FormHeader !== 'undefined' && FormHeader.generatePDFHTML
            ? FormHeader.generatePDFHTML(formCode, 'تحليل بيانات المترددين على العيادة الطبية', content, false, true)
            : `<html><body>${content}</body></html>`;

        try {
            const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const printWindow = window.open(url, '_blank');
            if (printWindow) {
                printWindow.onload = () => {
                    setTimeout(() => {
                        printWindow.print();
                        setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }, 400);
                };
                Notification?.success?.('جاري تحضير ملف PDF للطباعة...');
            } else {
                Notification?.error?.('يرجى السماح للنوافذ المنبثقة لتصدير PDF');
            }
        } catch (error) {
            Utils.safeError('فشل تصدير تحليلات العيادة:', error);
            Notification?.error?.('تعذر تصدير التحليلات');
        }
    },

    renderVisitsTab() {
        const panel = document.querySelector('.clinic-tab-panel[data-tab-panel="visits"]');
        if (!panel) return;

        this.ensureData();
        
        // الحصول على التبويب النشط (موظفين أو مقاولين أو تحليل)
        const activeVisitType = this.state.activeVisitType || 'employees';
        const isAdmin = this.isCurrentUserAdmin();
        
        const allVisits = (AppState.appData.clinicVisits || []).slice().reverse();
        
        // فلترة الزيارات حسب النوع
        const employeeVisits = allVisits.filter(v => v.personType === 'employee' || !v.personType);
        const contractorVisits = allVisits.filter(v => v.personType === 'contractor' || v.personType === 'external');
        
        const visits = activeVisitType === 'employees' ? employeeVisits : contractorVisits;
        
        // إذا كان التبويب النشط هو "تحليل" والمستخدم مدير، نعرض قسم التحليل
        if (activeVisitType === 'analytics' && isAdmin) {
            this.renderAnalyticsInsideVisitsTab(panel);
            return;
        }
        
        const rows = visits.map((visit) => {
            const employeeCode = visit.employeeCode || visit.employeeNumber || '-';
            const employeeName = visit.employeeName || visit.contractorName || visit.externalName || '';
            const workerName = visit.contractorWorkerName ? ` (${Utils.escapeHTML(visit.contractorWorkerName)})` : '';
            const position = visit.employeePosition || '-';
            const location = visit.employeeLocation || visit.workArea || '-';
            const entryTime = visit.visitDate ? Utils.formatDateTime(visit.visitDate) : '-';
            const exitTime = visit.exitDate ? Utils.formatDateTime(visit.exitDate) : '<span class="text-xs text-gray-500">لم يتم تسجيله</span>';
            const totalTime = this.calculateTotalTime(visit.visitDate, visit.exitDate);
            const reason = visit.reason || '';
            const diagnosis = visit.diagnosis || '';
            const treatment = visit.treatment || '';
            
            // عرض الأدوية المنصرفة
            const medications = visit.medications && Array.isArray(visit.medications) && visit.medications.length > 0
                ? visit.medications.map(m => `${Utils.escapeHTML(m.medicationName || '')} (${m.quantity || 1})`).join('، ')
                : '-';

            return `
                <tr>
                    <td>${Utils.escapeHTML(employeeCode)}</td>
                    <td>
                        <div class="font-medium text-gray-900">${Utils.escapeHTML(employeeName)}${workerName}</div>
                    </td>
                    <td>${Utils.escapeHTML(position)}</td>
                    <td>${Utils.escapeHTML(location)}</td>
                    <td>${Utils.escapeHTML(entryTime)}</td>
                    <td>${exitTime}</td>
                    <td>${totalTime}</td>
                    <td>${Utils.escapeHTML(reason)}</td>
                    <td>${Utils.escapeHTML(diagnosis)}</td>
                    <td>${Utils.escapeHTML(treatment)}</td>
                    <td><div style="max-width: 200px; overflow-wrap: break-word;">${medications}</div></td>
                    <td class="text-center">
                        <div class="flex items-center justify-center gap-2">
                            <button type="button" class="btn-icon btn-icon-primary" data-action="view-visit" data-id="${Utils.escapeHTML(visit.id || '')}" title="عرض التفاصيل">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button type="button" class="btn-icon btn-icon-warning" data-action="edit-visit" data-id="${Utils.escapeHTML(visit.id || '')}" title="تعديل الزيارة">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button type="button" class="btn-icon btn-icon-success" data-action="export-visit-pdf" data-id="${Utils.escapeHTML(visit.id || '')}" title="تصدير التقرير">
                                <i class="fas fa-file-pdf"></i>
                            </button>
                            <button type="button" class="btn-icon btn-icon-danger" data-action="delete-visit" data-id="${Utils.escapeHTML(visit.id || '')}" title="حذف الزيارة">
                                <i class="fas fa-trash-alt"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        const tableHtml = visits.length
            ? `
                <div class="table-wrapper" style="overflow-x: auto;">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>الكود الوظيفي</th>
                                <th>الاسم</th>
                                <th>الوظيفة</th>
                                <th>مكان العمل</th>
                                <th>وقت الدخول</th>
                                <th>وقت الخروج</th>
                                <th>إجمالي الوقت</th>
                                <th>السبب</th>
                                <th>التشخيص</th>
                                <th>الإجراء</th>
                                <th>الأدوية المنصرفة</th>
                                <th class="text-center">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows}
                        </tbody>
                    </table>
                </div>
            `
            : this.renderEmptyState(activeVisitType === 'employees' ? 'لا توجد زيارات موظفين مسجلة.' : 'لا توجد زيارات مقاولين مسجلة.');

        panel.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div class="flex items-center gap-2">
                    <h3 class="text-lg font-semibold">سجل التردد على العيادة</h3>
                </div>
                <div class="flex gap-2">
                    <button type="button" id="visits-add-btn" class="btn-primary">
                        <i class="fas fa-plus ml-2"></i>
                        تسجيل زيارة
                    </button>
                    <button type="button" id="visits-export-pdf-btn" class="btn-secondary">
                        <i class="fas fa-file-pdf ml-2"></i>
                        تصدير PDF
                    </button>
                </div>
            </div>
            
            <!-- تبويبات منفصلة للموظفين والمقاولين والتحليل -->
            <div class="mb-4">
                <div class="flex border-b border-gray-200">
                    <button type="button" 
                        class="visit-type-tab px-6 py-3 font-medium transition-colors ${activeVisitType === 'employees' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-gray-700'}"
                        data-visit-type="employees">
                        <i class="fas fa-user-tie ml-2"></i>
                        الموظفين
                        <span class="badge ${activeVisitType === 'employees' ? 'badge-primary' : 'badge-secondary'} mr-2">${employeeVisits.length}</span>
                    </button>
                    <button type="button" 
                        class="visit-type-tab px-6 py-3 font-medium transition-colors ${activeVisitType === 'contractors' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-gray-700'}"
                        data-visit-type="contractors">
                        <i class="fas fa-hard-hat ml-2"></i>
                        المقاولين
                        <span class="badge ${activeVisitType === 'contractors' ? 'badge-primary' : 'badge-secondary'} mr-2">${contractorVisits.length}</span>
                    </button>
                    ${isAdmin ? `
                    <button type="button" 
                        class="visit-type-tab px-6 py-3 font-medium transition-colors ${activeVisitType === 'analytics' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-gray-700'}"
                        data-visit-type="analytics">
                        <i class="fas fa-chart-bar ml-2"></i>
                        تحليل البيانات
                    </button>
                    ` : ''}
                </div>
            </div>
            
            ${activeVisitType !== 'analytics' ? tableHtml : ''}
        `;

        this.bindVisitsTabEvents(panel);
    },

    calculateTotalTime(visitDate, exitDate) {
        if (!visitDate || !exitDate) return '-';
        try {
            const entry = visitDate instanceof Date ? visitDate : new Date(visitDate);
            const exit = exitDate instanceof Date ? exitDate : new Date(exitDate);

            if (isNaN(entry.getTime()) || isNaN(exit.getTime())) {
                return '-';
            }

            const diffMs = exit.getTime() - entry.getTime();
            if (diffMs < 0) return '-';

            const totalMinutes = Math.floor(diffMs / (1000 * 60));
            const hours = Math.floor(totalMinutes / 60);
            const minutes = totalMinutes % 60;

            if (hours > 0 && minutes > 0) {
                return `${hours} ساعة ${minutes} دقيقة`;
            } else if (hours > 0) {
                return `${hours} ساعة`;
            } else if (minutes > 0) {
                return `${minutes} دقيقة`;
            } else {
                return 'أقل من دقيقة';
            }
        } catch (e) {
            Utils.safeError('خطأ في حساب الوقت:', e);
            return '-';
        }
    },

    bindVisitsTabEvents(panel) {
        const addBtn = panel.querySelector('#visits-add-btn');
        const exportPdfBtn = panel.querySelector('#visits-export-pdf-btn');

        addBtn?.addEventListener('click', () => this.showVisitForm());
        exportPdfBtn?.addEventListener('click', () => this.exportVisitsToPDF());

        // معالجة نقر تبويبات الموظفين والمقاولين
        panel.querySelectorAll('.visit-type-tab').forEach((tab) => {
            tab.addEventListener('click', () => {
                const visitType = tab.getAttribute('data-visit-type');
                this.state.activeVisitType = visitType;
                this.renderVisitsTab();
            });
        });

        panel.querySelectorAll('[data-action="view-visit"]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const visitId = btn.getAttribute('data-id');
                const visit = (AppState.appData.clinicVisits || []).find(v => v.id === visitId);
                if (visit) {
                    this.viewVisitDetails(visit);
                }
            });
        });

        panel.querySelectorAll('[data-action="edit-visit"]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const visitId = btn.getAttribute('data-id');
                const visit = (AppState.appData.clinicVisits || []).find(v => v.id === visitId);
                if (visit) {
                    this.showVisitForm(visit);
                }
            });
        });

        panel.querySelectorAll('[data-action="export-visit-pdf"]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const visitId = btn.getAttribute('data-id');
                const visit = (AppState.appData.clinicVisits || []).find(v => v.id === visitId);
                if (visit) {
                    this.exportVisitToPDF(visit);
                }
            });
        });

        panel.querySelectorAll('[data-action="delete-visit"]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const visitId = btn.getAttribute('data-id');
                this.deleteVisit(visitId);
            });
        });
    },

    viewVisitDetails(visit) {
        if (!visit) return;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل الزيارة</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="grid grid-cols-2 gap-4 mb-4">
                        <div>
                            <label class="text-sm font-semibold text-gray-700">الكود الوظيفي</label>
                            <p class="text-gray-900">${Utils.escapeHTML(visit.employeeCode || visit.employeeNumber || '-')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-700">الاسم</label>
                            <p class="text-gray-900">${Utils.escapeHTML(visit.employeeName || visit.contractorName || visit.externalName || '-')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-700">الوظيفة</label>
                            <p class="text-gray-900">${Utils.escapeHTML(visit.employeePosition || '-')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-700">مكان العمل</label>
                            <p class="text-gray-900">${Utils.escapeHTML(visit.employeeLocation || visit.workArea || '-')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-700">وقت الدخول</label>
                            <p class="text-gray-900">${visit.visitDate ? Utils.formatDateTime(visit.visitDate) : '-'}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-700">وقت الخروج</label>
                            <p class="text-gray-900">${visit.exitDate ? Utils.formatDateTime(visit.exitDate) : 'لم يتم تسجيله'}</p>
                        </div>
                    </div>
                    <div class="mb-4">
                        <label class="text-sm font-semibold text-gray-700">السبب</label>
                        <p class="text-gray-900">${Utils.escapeHTML(visit.reason || '-')}</p>
                    </div>
                    <div class="mb-4">
                        <label class="text-sm font-semibold text-gray-700">التشخيص</label>
                        <p class="text-gray-900">${Utils.escapeHTML(visit.diagnosis || '-')}</p>
                    </div>
                    <div class="mb-4">
                        <label class="text-sm font-semibold text-gray-700">الإجراء / العلاج</label>
                        <p class="text-gray-900">${Utils.escapeHTML(visit.treatment || '-')}</p>
                    </div>
                    ${visit.medications && Array.isArray(visit.medications) && visit.medications.length > 0 ? `
                        <div class="mb-4">
                            <label class="text-sm font-semibold text-gray-700">الأدوية المنصرفة</label>
                            <div class="space-y-2 mt-2">
                                ${visit.medications.map(med => `
                                    <div class="flex items-center justify-between bg-gray-50 border border-gray-200 rounded px-3 py-2">
                                        <span class="font-medium text-gray-900">${Utils.escapeHTML(med.medicationName || '')}</span>
                                        <span class="text-sm text-gray-600">الكمية: ${med.quantity || 1}</span>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    ` : ''}
                    ${visit.notes ? `
                        <div class="mb-4">
                            <label class="text-sm font-semibold text-gray-700">ملاحظات</label>
                            <p class="text-gray-900">${Utils.escapeHTML(visit.notes)}</p>
                        </div>
                    ` : ''}
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        modal.addEventListener('click', (event) => {
            if (event.target === modal) {
                modal.remove();
            }
        });
    },

    async deleteVisit(visitId) {
        if (!visitId) {
            Notification.error('معرف الزيارة غير صحيح');
            return;
        }

        const visit = (AppState.appData.clinicVisits || []).find(v => v.id === visitId);
        if (!visit) {
            Notification.error('الزيارة غير موجودة');
            return;
        }

        const employeeName = visit.employeeName || visit.contractorName || visit.externalName || 'غير محدد';
        const visitDate = visit.visitDate ? Utils.formatDateTime(visit.visitDate) : 'غير محدد';

        const confirmed = await Utils.confirmDialog(
            'حذف الزيارة',
            `هل أنت متأكد من حذف زيارة "${employeeName}" بتاريخ ${visitDate}؟\n\nهذا الإجراء لا يمكن التراجع عنه.`,
            'حذف',
            'إلغاء'
        );

        if (!confirmed) return;

        Loading.show('جاري حذف الزيارة...');

        try {
            // حذف الزيارة من البيانات المحلية
            AppState.appData.clinicVisits = (AppState.appData.clinicVisits || []).filter(v => v.id !== visitId);

            // حفظ البيانات محلياً
            if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                window.DataManager.save();
            }

            // حفظ في Google Sheets
            if (AppState.googleConfig?.appsScript?.enabled) {
                try {
                    await GoogleIntegration.sendRequest({
                        action: 'deleteClinicVisit',
                        data: { visitId }
                    });
                } catch (error) {
                    Utils.safeWarn('⚠️ فشل حذف الزيارة من Google Sheets، سيتم المحاولة لاحقاً:', error);
                    await GoogleIntegration.autoSave('ClinicVisits', AppState.appData.clinicVisits);
                }
            }

            Loading.hide();
            Notification.success('تم حذف الزيارة بنجاح');
            
            // تحديث الواجهة
            this.renderVisitsTab();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ أثناء حذف الزيارة: ' + error.message);
            Utils.safeError('خطأ في حذف الزيارة:', error);
        }
    },

    exportVisitsToPDF() {
        this.ensureData();
        const activeVisitType = this.state.activeVisitType || 'employees';
        const allVisits = (AppState.appData.clinicVisits || []).slice().reverse();
        
        // فلترة الزيارات حسب النوع
        const employeeVisits = allVisits.filter(v => v.personType === 'employee' || !v.personType);
        const contractorVisits = allVisits.filter(v => v.personType === 'contractor' || v.personType === 'external');
        
        const visits = activeVisitType === 'employees' ? employeeVisits : contractorVisits;
        
        if (visits.length === 0) {
            Notification.warning('لا توجد زيارات للتصدير');
            return;
        }

        try {
            const tableRows = visits.map(visit => {
                const employeeCode = visit.employeeCode || visit.employeeNumber || '-';
                const employeeName = visit.employeeName || visit.contractorName || visit.externalName || '';
                const workerName = visit.contractorWorkerName ? ` (${visit.contractorWorkerName})` : '';
                const position = visit.employeePosition || '-';
                const location = visit.employeeLocation || visit.workArea || '-';
                const entryTime = visit.visitDate ? Utils.formatDateTime(visit.visitDate) : '-';
                const exitTime = visit.exitDate ? Utils.formatDateTime(visit.exitDate) : 'لم يتم تسجيله';
                const totalTime = this.calculateTotalTime(visit.visitDate, visit.exitDate);
                const reason = visit.reason || '';
                const diagnosis = visit.diagnosis || '';
                const procedure = visit.treatment || '';
                
                // عرض الأدوية المنصرفة
                const medications = visit.medications && Array.isArray(visit.medications) && visit.medications.length > 0
                    ? visit.medications.map(m => `${Utils.escapeHTML(m.medicationName || '')} (${m.quantity || 1})`).join('، ')
                    : '-';

                return `
                    <tr>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(employeeCode)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(employeeName)}${Utils.escapeHTML(workerName)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(position)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(location)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(entryTime)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(exitTime)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(totalTime)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(reason)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(diagnosis)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(procedure)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right; font-size: 9px;">${medications}</td>
                    </tr>
                `;
            }).join('');

            const visitTypeLabel = activeVisitType === 'employees' ? 'الموظفين' : 'المقاولين';
            const formCode = `CLINIC-VISITS-${activeVisitType.toUpperCase()}-${new Date().toISOString().slice(0, 10)}`;
            const formTitle = `سجلات زيارات ${visitTypeLabel} - العيادة الطبية`;

            const content = `
                <div style="margin-bottom: 20px;">
                    <h2 style="text-align: center; color: #1f2937; margin-bottom: 15px;">سجلات زيارات ${visitTypeLabel} - العيادة الطبية</h2>
                    <p style="text-align: center; color: #6b7280; font-size: 14px;">
                        إجمالي عدد الزيارات: ${visits.length}
                    </p>
                </div>
                <table style="width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 10px;">
                    <thead>
                        <tr style="background-color: #f3f4f6;">
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">الكود الوظيفي</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">الاسم</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">الوظيفة</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">مكان العمل</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">وقت الدخول</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">وقت الخروج</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">اجمالي الوقت</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">السبب</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">التشخيص</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">الاجراء</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">الأدوية المنصرفة</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${tableRows}
                    </tbody>
                </table>
            `;

            const htmlContent = typeof FormHeader !== 'undefined' && FormHeader.generatePDFHTML
                ? FormHeader.generatePDFHTML(formCode, formTitle, content, false, true, { source: 'ClinicVisits' }, new Date().toISOString(), new Date().toISOString())
                : `<html dir="rtl" lang="ar"><head><meta charset="UTF-8"><title>${formTitle}</title></head><body>${content}</body></html>`;

            const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const printWindow = window.open(url, '_blank');

            if (printWindow) {
                printWindow.onload = () => {
                    setTimeout(() => {
                        printWindow.print();
                        Notification.success('تم تحضير السجلات للطباعة/الحفظ كـ PDF');
                    }, 250);
                };
            } else {
                Notification.error('يرجى السماح بالنوافذ المنبثقة لتصدير PDF');
            }
        } catch (error) {
            Utils.safeError('خطأ في تصدير PDF:', error);
            Notification.error('فشل تصدير PDF: ' + error.message);
        }
    },

    getMedicationRowClass(status) {
        if (status === 'منتهي') {
            return 'bg-red-50';
        }
        if (status === 'قريب الانتهاء') {
            return 'bg-yellow-50';
        }
        return 'bg-green-50';
    },

    ensureData() {
        const data = AppState.appData || {};

        if (!Array.isArray(data.clinicVisits)) data.clinicVisits = [];
        if (!Array.isArray(data.clinicInventory)) data.clinicInventory = [];
        if (!Array.isArray(data.clinicMedications)) {
            data.clinicMedications = Array.isArray(data.clinicInventory) ? data.clinicInventory : [];
        }
        if (!Array.isArray(data.sickLeave)) data.sickLeave = [];
        if (!Array.isArray(data.injuries)) data.injuries = [];
        if (!Array.isArray(data.clinicSupplyRequests)) data.clinicSupplyRequests = [];

        let medicationsChanged = false;
        data.clinicMedications = data.clinicMedications.map((item) => {
            const normalized = this.normalizeMedicationRecord(item);
            const statusInfo = this.calculateMedicationStatus(normalized);
            if (normalized.status !== statusInfo.status || normalized.daysRemaining !== statusInfo.daysRemaining) {
                medicationsChanged = true;
                normalized.status = statusInfo.status;
                normalized.daysRemaining = statusInfo.daysRemaining;
            }
            return normalized;
        });
        data.clinicInventory = data.clinicMedications;
        data.sickLeave = data.sickLeave.map((item) => this.normalizeSickLeaveRecord(item));
        data.injuries = data.injuries.map((item) => this.normalizeInjuryRecord(item));

        AppState.appData = data;
        if (medicationsChanged && typeof DataManager !== 'undefined' && DataManager.save) {
            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        }
    },

    ensureFilterDefaults() {
        if (!this.state) {
            this.state = {
                activeTab: 'medications',
                filters: {}
            };
        }

        if (!this.state.activeTab) {
            this.state.activeTab = 'medications';
        }

        const defaultFilters = {
            medications: { search: '', status: 'all', dateFrom: '', dateTo: '' },
            sickLeave: { search: '', department: '', dateFrom: '', dateTo: '' },
            injuries: { search: '', status: 'all', department: '', dateFrom: '', dateTo: '' }
        };

        this.state.filters = this.state.filters || {};

        Object.keys(defaultFilters).forEach((key) => {
            this.state.filters[key] = Object.assign({}, defaultFilters[key], this.state.filters[key] || {});
        });

        if (!Array.isArray(this.state.currentInjuryAttachments)) {
            this.state.currentInjuryAttachments = [];
        }
    },

    getCurrentUserSummary(fallback = null) {
        if (fallback && typeof fallback === 'object' && (fallback.name || fallback.id)) {
            return fallback;
        }
        if (!AppState.currentUser) {
            return {
                id: '',
                name: 'النظام',
                email: '',
                role: ''
            };
        }
        return {
            id: AppState.currentUser.id || '',
            name: AppState.currentUser.name || '',
            email: AppState.currentUser.email || '',
            role: AppState.currentUser.role || ''
        };
    },

    async load() {
        this.ensureData();
        const section = document.getElementById('clinic-section');
        if (!section) {
            Utils.safeError(' قسم clinic-section غير موجود!');
            return;
        }
        Utils.safeLog('✅ مديول Clinic يكتب ي قسم: clinic-section');

        // تحميل البيانات من Google Sheets
        Loading.show();
        try {
            // تحميل الزيارات
            const visitsResult = await GoogleIntegration.sendRequest({
                action: 'getAllClinicVisits',
                data: {}
            });
            if (visitsResult && visitsResult.success && Array.isArray(visitsResult.data)) {
                AppState.appData.clinicVisits = visitsResult.data;
                Utils.safeLog(`✅ تم تحميل ${visitsResult.data.length} زيارة من Google Sheets`);
            }

            // تحميل الأدوية
            const medicationsResult = await GoogleIntegration.sendRequest({
                action: 'getAllMedications',
                data: {}
            });
            if (medicationsResult && medicationsResult.success && Array.isArray(medicationsResult.data)) {
                AppState.appData.medications = medicationsResult.data;
                AppState.appData.clinicMedications = medicationsResult.data;
                AppState.appData.clinicInventory = medicationsResult.data;
                Utils.safeLog(`✅ تم تحميل ${medicationsResult.data.length} دواء من Google Sheets`);
            }

            // تحميل الإجازات المرضية
            const sickLeaveResult = await GoogleIntegration.sendRequest({
                action: 'getAllSickLeaves',
                data: {}
            });
            if (sickLeaveResult && sickLeaveResult.success && Array.isArray(sickLeaveResult.data)) {
                AppState.appData.sickLeave = sickLeaveResult.data;
                Utils.safeLog(`✅ تم تحميل ${sickLeaveResult.data.length} إجازة مرضية من Google Sheets`);
            }

            // تحميل الإصابات
            const injuriesResult = await GoogleIntegration.sendRequest({
                action: 'getAllInjuries',
                data: {}
            });
            if (injuriesResult && injuriesResult.success && Array.isArray(injuriesResult.data)) {
                AppState.appData.injuries = injuriesResult.data;
                Utils.safeLog(`✅ تم تحميل ${injuriesResult.data.length} إصابة من Google Sheets`);
            }

            // حفظ البيانات محلياً
            if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                window.DataManager.save();
            }
        } catch (error) {
            Utils.safeError('❌ خطأ في تحميل بيانات العيادة من Google Sheets:', error);
            Notification.warning('حدث خطأ في تحميل بعض البيانات. سيتم استخدام البيانات المحلية.');
        } finally {
            Loading.hide();
        }

        this.ensureData();
        this.ensureFilterDefaults();
        // إعادة ضبط تنبيهات الأدوية عند كل إعادة تحميل للواجهة
        this.state.medicationAlertsNotified = new Set();
        section.innerHTML = `
            <div class="section-header">
                <div class="flex items-center justify-between">
                    <div>
                        <h1 class="section-title">
                            <i class="fas fa-hospital ml-3"></i>
                            نظام العيادة الطبية
                        </h1>
                        <p class="section-subtitle">إدارة السجلات الطبية والدوائية داخل المنشأة</p>
                    </div>
                    <div class="flex gap-2">
                        <button id="add-visit-btn" class="btn-primary">
                            <i class="fas fa-plus ml-2"></i>
                            إضافة زيارة للعيادة
                        </button>
                    </div>
                </div>
            </div>
            <div class="mt-6 space-y-6">
                <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                    <div class="content-card">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-user-injured text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">إجمالي الزيارات</p>
                                <p class="text-2xl font-bold text-gray-900" id="total-visits">${AppState.appData.clinicVisits.length}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-green-100 text-green-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-pills text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">سجل الأدوية</p>
                                <p class="text-2xl font-bold text-gray-900" id="total-medications">${this.getMedications().length}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-yellow-100 text-yellow-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-notes-medical text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">الإجازات المرضية</p>
                                <p class="text-2xl font-bold text-gray-900" id="total-sick-leave">${this.getSickLeaves().length}</p>
                            </div>
                        </div>
                    </div>
                    <div class="content-card">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shadow-sm">
                                <i class="fas fa-briefcase-medical text-2xl"></i>
                            </div>
                            <div>
                                <p class="text-sm text-gray-500">الإصابات الطبية</p>
                                <p class="text-2xl font-bold text-gray-900" id="total-injuries">${this.getInjuries().length}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="content-card">
                    <div class="card-header">
                        <h2 class="card-title"><i class="fas fa-list ml-2"></i>الزيارات الأخيرة</h2>
                    </div>
                    <div class="card-body">
                        <div id="clinic-visits-list">
                            ${await this.renderVisitsList()}
                        </div>
                    </div>
                </div>

                <div class="content-card" id="clinic-records-card">
                    <div class="card-header">
                        <h2 class="card-title">
                            <i class="fas fa-clinic-medical ml-2"></i>
                            سجلات العيادة التفصيلية
                        </h2>
                    </div>
                    <div class="card-body">
                        <div id="clinic-tab-nav" class="flex flex-wrap gap-2 mb-4">
                            <button type="button" class="btn-secondary clinic-tab-btn" data-tab="medications">
                                <i class="fas fa-pills ml-2"></i>الأدوية
                            </button>
                            <button type="button" class="btn-secondary clinic-tab-btn" data-tab="sickLeave">
                                <i class="fas fa-notes-medical ml-2"></i>الإجازات المرضية
                            </button>
                            <button type="button" class="btn-secondary clinic-tab-btn" data-tab="injuries">
                                <i class="fas fa-user-injured ml-2"></i>الإصابات الطبية
                            </button>
                            ${this.isCurrentUserAdmin() ? `
                            <button type="button" class="btn-secondary clinic-tab-btn" data-tab="dispensed-medications">
                                <i class="fas fa-prescription-bottle-alt ml-2"></i>سجل الأدوية المنصرفة
                            </button>
                            <button type="button" class="btn-secondary clinic-tab-btn" data-tab="analytics">
                                <i class="fas fa-chart-bar ml-2"></i>تحليل بيانات المترددين
                            </button>
                            ` : ''}
                            <button type="button" class="btn-secondary clinic-tab-btn" data-tab="supply-request">
                                <i class="fas fa-shopping-cart ml-2"></i>إرسال طلب احتياجات
                            </button>
                        </div>
                        <div id="clinic-tab-panels">
                            <div class="clinic-tab-panel" data-tab-panel="medications"></div>
                            <div class="clinic-tab-panel" data-tab-panel="sickLeave"></div>
                            <div class="clinic-tab-panel" data-tab-panel="injuries"></div>
                            ${this.isCurrentUserAdmin() ? `
                            <div class="clinic-tab-panel" data-tab-panel="dispensed-medications"></div>
                            <div class="clinic-tab-panel" data-tab-panel="analytics"></div>
                            ` : ''}
                            <div class="clinic-tab-panel" data-tab-panel="supply-request"></div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        this.renderTabNavigation();
        this.renderActiveTabContent();
        this.bindTabEvents();
        this.setupEventListeners();
        this.notifyMedicationAlerts();
    },

    getMonthlyVisits() {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        return AppState.appData.clinicVisits.filter(v => {
            const visitDate = new Date(v.visitDate || v.createdAt);
            return visitDate >= startOfMonth;
        }).length;
    },

    calculateTotalTime(visitDate, exitDate) {
        if (!visitDate || !exitDate) return '-';
        try {
            // تحويل التواريخ إلى كائنات Date
            const entry = visitDate instanceof Date ? visitDate : new Date(visitDate);
            const exit = exitDate instanceof Date ? exitDate : new Date(exitDate);

            // التحقق من صحة التواريخ
            if (isNaN(entry.getTime()) || isNaN(exit.getTime())) {
                return '-';
            }

            // حساب الفرق بالمللي ثانية
            const diffMs = exit.getTime() - entry.getTime();

            // التحقق من أن الفرق موجب
            if (diffMs < 0) {
                return '-';
            }

            // حساب الساعات والدقائق
            const totalMinutes = Math.floor(diffMs / (1000 * 60));
            const hours = Math.floor(totalMinutes / 60);
            const minutes = totalMinutes % 60;

            // إرجاع النتيجة بصيغة مناسبة
            if (hours > 0 && minutes > 0) {
                return `${hours} ساعة ${minutes} دقيقة`;
            } else if (hours > 0) {
                return `${hours} ساعة`;
            } else if (minutes > 0) {
                return `${minutes} دقيقة`;
            } else {
                return 'أقل من دقيقة';
            }
        } catch (e) {
            Utils.safeError('خطأ في حساب الوقت:', e, { visitDate, exitDate });
            return '-';
        }
    },

    async renderVisitsList() {
        const visits = AppState.appData.clinicVisits.slice(-10).reverse();
        if (visits.length === 0) {
            return '<div class="empty-state"><p class="text-gray-500">لا توجد زيارات مسجلة</p></div>';
        }
        return `
            <div class="mb-4 flex gap-2 justify-end">
                <button onclick="Clinic.printVisitsList()" class="btn-secondary">
                    <i class="fas fa-print ml-2"></i>طباعة
                </button>
                <button onclick="Clinic.exportVisitsToPDF()" class="btn-secondary">
                    <i class="fas fa-file-pdf ml-2"></i>تصدير PDF
                </button>
            </div>
            <div class="overflow-x-auto">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>الكود الوظيفي</th>
                            <th>الاسم</th>
                            <th>الوظيفة</th>
                            <th>مكان العمل</th>
                            <th>وقت الدخول</th>
                            <th>وقت الخروج</th>
                            <th>اجمالي الوقت</th>
                            <th>السبب</th>
                            <th>التشخيص</th>
                            <th>الاجراء</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${visits.map(visit => {
            const employeeCode = visit.employeeCode || visit.employeeNumber || '-';
            const employeeName = visit.employeeName || visit.contractorName || visit.externalName || '';
            const workerName = visit.contractorWorkerName ? ` (${Utils.escapeHTML(visit.contractorWorkerName)})` : '';
            const position = visit.employeePosition || '-';
            const location = visit.employeeLocation || visit.workArea || '-';
            const entryTime = visit.visitDate ? Utils.escapeHTML(Utils.formatDateTime(visit.visitDate)) : '-';
            const exitTime = visit.exitDate ? Utils.escapeHTML(Utils.formatDateTime(visit.exitDate)) : '<span class="text-xs text-gray-500">لم يتم تسجيله</span>';
            const totalTime = Clinic.calculateTotalTime(visit.visitDate, visit.exitDate);
            const reason = Utils.escapeHTML(visit.reason || '');
            const diagnosis = Utils.escapeHTML(visit.diagnosis || '');
            const procedure = Utils.escapeHTML(visit.treatment || '');

            return `
                                <tr>
                                    <td>${Utils.escapeHTML(employeeCode)}</td>
                                    <td>
                                        <div class="font-medium text-gray-900">${Utils.escapeHTML(employeeName)}${workerName}</div>
                                    </td>
                                    <td>${Utils.escapeHTML(position)}</td>
                                    <td>${Utils.escapeHTML(location)}</td>
                                    <td>${entryTime}</td>
                                    <td>${exitTime}</td>
                                    <td>${totalTime}</td>
                                    <td>${reason}</td>
                                    <td>${diagnosis}</td>
                                    <td>${procedure}</td>
                                    <td>
                                        <button onclick="Clinic.viewVisit('${visit.id}')" class="btn-icon btn-icon-primary">
                                            <i class="fas fa-eye"></i>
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

    setupEventListeners() {
        setTimeout(() => {
            const addVisitBtn = document.getElementById('add-visit-btn');
            if (addVisitBtn) addVisitBtn.addEventListener('click', () => this.showVisitForm());
        }, 100);
    },

    /**
     * تحميل قائمة المقاولين في select
     */
    loadContractorsIntoSelect(selectElement) {
        if (!selectElement) return;
        
        // الحصول على قائمة المقاولين من موديول Contractors أو AppState
        let contractors = [];
        
        // محاولة الحصول من موديول Contractors أولاً
        if (typeof Contractors !== 'undefined' && typeof Contractors.getApprovedOptions === 'function') {
            try {
                const approved = Contractors.getApprovedOptions(false);
                if (approved && approved.length > 0) {
                    contractors = approved.map(item => ({
                        id: item.id,
                        name: item.name,
                        serviceType: item.serviceType || '',
                        licenseNumber: item.licenseNumber || ''
                    }));
                }
            } catch (error) {
                Utils.safeWarn('⚠️ خطأ في الحصول على المقاولين المعتمدة:', error);
            }
        }
        
        // إذا لم توجد مقاولين معتمدة، استخدم جميع المقاولين من AppState
        if (contractors.length === 0) {
            const allContractors = AppState.appData.contractors || [];
            contractors = allContractors
                .filter(c => c && (c.name || c.company || c.contractorName)) // تصفية المقاولين الفارغين
                .slice()
                .sort((a, b) => {
                    const nameA = (a.name || a.company || a.contractorName || '').toLowerCase();
                    const nameB = (b.name || b.company || b.contractorName || '').toLowerCase();
                    return nameA.localeCompare(nameB, 'ar', { sensitivity: 'base' });
                })
                .map(contractor => ({
                    id: contractor.id,
                    name: contractor.name || contractor.company || contractor.contractorName || 'غير معروف',
                    serviceType: contractor.serviceType || '',
                    licenseNumber: contractor.licenseNumber || contractor.contractNumber || ''
                }));
        }
        
        // حفظ القيمة الحالية
        const currentValue = selectElement.value;
        
        // مسح الخيارات الحالية (باستثناء الخيار الأول)
        selectElement.innerHTML = '<option value="">-- اختر المقاول --</option>';
        
        // إضافة المقاولين
        contractors.forEach(contractor => {
            const option = document.createElement('option');
            option.value = contractor.name || contractor.id;
            option.textContent = contractor.name || 'غير معروف';
            if (contractor.serviceType) {
                option.textContent += ` - ${contractor.serviceType}`;
            }
            option.dataset.contractorId = contractor.id;
            selectElement.appendChild(option);
        });
        
        // استعادة القيمة إذا كانت موجودة
        if (currentValue) {
            selectElement.value = currentValue;
        }
        
        // إضافة معالج لتحديث حقل الاسم عند اختيار مقاول
        selectElement.addEventListener('change', () => {
            const nameInput = document.getElementById('visit-employee-name');
            if (nameInput && selectElement.value) {
                nameInput.value = selectElement.value;
            }
        });
    },

    handlePersonTypeChange() {
        const personType = document.getElementById('visit-person-type').value;
        const codeContainer = document.getElementById('visit-employee-code-container');
        const codeInput = document.getElementById('visit-employee-code');
        const nameInput = document.getElementById('visit-employee-name');
        const nameLabel = document.getElementById('visit-employee-name-label');
        const positionContainer = document.getElementById('visit-employee-position-container');
        const departmentContainer = document.getElementById('visit-employee-department-container');
        const locationContainer = document.getElementById('visit-employee-location-container');
        const locationInput = document.getElementById('visit-employee-location');
        const contractorWorkerContainer = document.getElementById('visit-contractor-worker-container');
        const contractorWorkerInput = document.getElementById('visit-contractor-worker');
        const contractorWorkerLabel = document.getElementById('visit-contractor-worker-label');
        const contractorPositionContainer = document.getElementById('visit-contractor-position-container');
        const contractorPositionInput = document.getElementById('visit-contractor-position');
        const workAreaContainer = document.getElementById('visit-work-area-container');
        const workAreaInput = document.getElementById('visit-work-area');

        // إظهار/إخفاء حقل الكود الوظيفي قط عند اختيار موظف
        if (codeContainer) {
            codeContainer.style.display = personType === 'employee' ? 'block' : 'none';
        }

        // تفعيل/تعطيل حقل الكود الوظيفي
        if (codeInput) {
            if (personType === 'employee') {
                codeInput.disabled = false;
                codeInput.required = true;
                codeInput.placeholder = 'أدخل الكود الوظيفي (سيتم تعبئة البيانات تلقائياً)';
            } else {
                codeInput.disabled = true;
                codeInput.required = false;
                codeInput.value = '';
                codeInput.placeholder = '';
            }
        }

        // إظهار/إخفاء حقول الوظية والإدارة وموقع العمل قط عند اختيار موظ
        if (positionContainer) {
            positionContainer.style.display = personType === 'employee' ? 'block' : 'none';
        }
        if (departmentContainer) {
            departmentContainer.style.display = personType === 'employee' ? 'block' : 'none';
        }
        if (locationContainer) {
            locationContainer.style.display = personType === 'employee' ? 'block' : 'none';
        }
        if (contractorWorkerContainer) {
            contractorWorkerContainer.style.display = personType === 'contractor' || personType === 'external' ? 'block' : 'none';
        }
        if (contractorPositionContainer) {
            contractorPositionContainer.style.display = personType === 'contractor' || personType === 'external' ? 'block' : 'none';
        }
        if (workAreaContainer) {
            workAreaContainer.style.display = personType === 'contractor' || personType === 'external' ? 'block' : 'none';
        }

        // تحديث نص التسمية
        if (nameLabel) {
            nameLabel.textContent = `اسم ${personType === 'employee' ? 'الموظف' : personType === 'contractor' ? 'المقاول' : 'الجهة'} *`;
        }

        // التعامل مع حقل الاسم - عند موظف: input readonly، عند مقاول: select من قائمة المقاولين، عند عمالة خارجية: input يدوي
        const contractorNameSelect = document.getElementById('visit-contractor-name-select');
        
            if (personType === 'employee') {
            if (nameInput) {
                nameInput.readOnly = true;
                nameInput.placeholder = 'سيتم التعبئة تلقائياً';
                nameInput.value = '';
                nameInput.style.display = 'block';
                nameInput.required = true;
            }
            if (contractorNameSelect) {
                contractorNameSelect.style.display = 'none';
                contractorNameSelect.required = false;
            }
        } else if (personType === 'contractor') {
            // إظهار select المقاولين وإخفاء input
            if (nameInput) {
                nameInput.style.display = 'none';
                nameInput.required = false;
                nameInput.value = '';
            }
            if (contractorNameSelect) {
                contractorNameSelect.style.display = 'block';
                contractorNameSelect.required = true;
                
                // ملء قائمة المقاولين
                Clinic.loadContractorsIntoSelect(contractorNameSelect);
            }
            } else {
            // عمالة خارجية - input يدوي
            if (nameInput) {
                nameInput.readOnly = false;
                nameInput.placeholder = 'أدخل اسم الجهة أو الشركة الخارجية';
                nameInput.value = '';
                nameInput.style.display = 'block';
                nameInput.required = true;
            }
            if (contractorNameSelect) {
                contractorNameSelect.style.display = 'none';
                contractorNameSelect.required = false;
            }
        }

        // مسح الحقول التلقائية عند تغيير النوع
        const positionInput = document.getElementById('visit-employee-position');
        const departmentInput = document.getElementById('visit-employee-department');

        if (locationInput) {
            locationInput.required = personType === 'employee';
            if (personType !== 'employee') {
                locationInput.value = '';
            }
        }

        if (contractorWorkerInput) {
            if (personType === 'contractor' || personType === 'external') {
                contractorWorkerInput.required = true;
                contractorWorkerInput.placeholder = personType === 'contractor'
                    ? 'أدخل اسم الموظف التابع للمقاول'
                    : 'أدخل اسم العامل الخارجي';
            } else {
                contractorWorkerInput.required = false;
                contractorWorkerInput.value = '';
                contractorWorkerInput.placeholder = '';
            }
        }

        if (contractorWorkerLabel) {
            contractorWorkerLabel.textContent = personType === 'contractor'
                ? 'اسم الموظف التابع للمقاول *'
                : personType === 'external'
                    ? 'اسم العامل الخارجي *'
                    : 'اسم الموظف التابع';
        }

        if (contractorPositionInput) {
            if (personType === 'contractor' || personType === 'external') {
                contractorPositionInput.required = true;
                contractorPositionInput.placeholder = 'أدخل الوظيفة يدوياً';
            } else {
                contractorPositionInput.required = false;
                contractorPositionInput.value = '';
                contractorPositionInput.placeholder = '';
            }
        }

        if (workAreaInput) {
            workAreaInput.required = personType === 'contractor' || personType === 'external';
            if (personType === 'contractor' || personType === 'external') {
                workAreaInput.placeholder = 'حدد موقع أو منطقة العمل الحالية';
            } else {
                workAreaInput.placeholder = '';
                workAreaInput.value = '';
            }
        }

        if (positionInput) positionInput.value = '';
        if (departmentInput) departmentInput.value = '';

        // فتح البحث بالكود الوظيفي فقط عند اختيار موظف
        if (personType === 'employee' && typeof EmployeeHelper !== 'undefined' && codeInput) {
            // إزالة المعالجات القديمة
            const newCodeInput = codeInput.cloneNode(true);
            codeInput.parentNode.replaceChild(newCodeInput, codeInput);

            // تفعيل البحث بالكود الوظيفي
            EmployeeHelper.setupEmployeeCodeSearch('visit-employee-code', 'visit-employee-name', (employee) => {
                if (employee) {
                    const nameField = document.getElementById('visit-employee-name');
                    const positionField = document.getElementById('visit-employee-position');
                    const departmentField = document.getElementById('visit-employee-department');

                    if (nameField) nameField.value = employee.name || '';
                    if (positionField) positionField.value = employee.position || '';
                    if (departmentField) departmentField.value = employee.department || '';

                    // تحميل سجل الزيارات السابقة
                    const historyTableBody = document.getElementById('visit-history-tbody');
                    if (historyTableBody) {
                        const code = document.getElementById('visit-employee-code')?.value.trim();
                        if (code) {
                            const visits = (AppState.appData.clinicVisits || []).filter(v =>
                                v.personType === 'employee' &&
                                (v.employeeCode === code || v.employeeNumber === code)
                            ).sort((a, b) => new Date(b.visitDate || b.createdAt) - new Date(a.visitDate || a.createdAt)).slice(0, 10);

                            if (visits.length === 0) {
                                historyTableBody.innerHTML = '<tr><td colspan="6" class="text-center text-gray-500 py-4">لا توجد زيارات سابقة</td></tr>';
                            } else {
                                historyTableBody.innerHTML = visits.map(v => `
                                    <tr>
                                        <td>${v.visitDate ? Utils.escapeHTML(Utils.formatDateTime(v.visitDate)) : '-'}</td>
                                        <td>${v.exitDate ? Utils.escapeHTML(Utils.formatDateTime(v.exitDate)) : '-'}</td>
                                        <td>${Utils.escapeHTML(v.reason || '-')}</td>
                                        <td>${Utils.escapeHTML(v.diagnosis || '-')}</td>
                                        <td>${Utils.escapeHTML(v.treatment || '-')}</td>
                                        <td>${Utils.escapeHTML(v.employeeLocation || v.workArea || '-')}</td>
                                    </tr>
                                `).join('');
                            }
                        }
                    }
                }
            });
        }
    },

    async showSickLeaveForm(record = null) {
        this.ensureData();
        const isEdit = !!record;
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';

        const personType = record?.personType || 'employee';
        const startDateValue = record?.startDate ? new Date(record.startDate).toISOString().slice(0, 10) : '';
        const endDateValue = record?.endDate ? new Date(record.endDate).toISOString().slice(0, 10) : '';
        const employeeName = record?.employeeName || record?.personName || '';
        const department = record?.employeeDepartment || record?.department || '';
        const position = record?.employeePosition || record?.position || '';
        const employeeCode = record?.employeeCode || record?.employeeNumber || '';

        modal.innerHTML = `
            <div class="modal-content" style="max-width: 860px;">
                <div class="modal-header">
                    <h2 class="modal-title">${isEdit ? 'تعديل إجازة مرضية' : 'تسجيل إجازة مرضية جديدة'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="sick-leave-form" class="space-y-5">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">نوع الشخص *</label>
                                <select id="sick-leave-person-type" required class="form-input">
                                    <option value="employee" ${personType === 'employee' ? 'selected' : ''}>موظف</option>
                                    <option value="contractor" ${personType === 'contractor' ? 'selected' : ''}>مقاول</option>
                                    <option value="external" ${personType === 'external' ? 'selected' : ''}>عمالة خارجية</option>
                                </select>
                            </div>
                            <div id="sick-leave-code-container">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الكود الوظيفي</label>
                                <input type="text" id="sick-leave-employee-code" class="form-input" value="${Utils.escapeHTML(employeeCode)}"
                                    placeholder="أدخل الكود الوظيفي">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2" id="sick-leave-name-label">اسم الموظف *</label>
                                <div class="relative">
                                    <input type="text" id="sick-leave-name" required class="form-input" value="${Utils.escapeHTML(employeeName)}" placeholder="سيتم تعبئة الاسم تلقائياً">
                                    <div id="sick-leave-dropdown" class="absolute z-50 hidden w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto"></div>
                                </div>
                            </div>
                            <div id="sick-leave-position-container">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الوظيفة</label>
                                <input type="text" id="sick-leave-position" class="form-input" value="${Utils.escapeHTML(position)}" placeholder="سيتم تعبئة الوظيفة تلقائياً">
                            </div>
                            <div id="sick-leave-department-container">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">القسم / الإدارة</label>
                                <input type="text" id="sick-leave-department" class="form-input" value="${Utils.escapeHTML(department)}" placeholder="سيتم تعبئة القسم تلقائياً">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ بداية الإجازة *</label>
                                <input type="date" id="sick-leave-start-date" required class="form-input" value="${startDateValue}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ نهاية الإجازة *</label>
                                <input type="date" id="sick-leave-end-date" required class="form-input" value="${endDateValue}">
                            </div>
                            <div class="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 flex flex-col justify-center">
                                <span class="text-sm font-semibold text-blue-700">عدد الأيام</span>
                                <span id="sick-leave-days" class="text-xl font-bold text-blue-800 mt-2">${record?.daysCount ? `${record.daysCount} يوم` : '—'}</span>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الطبيب المعالج</label>
                                <input type="text" id="sick-leave-doctor" class="form-input" placeholder="اسم الطبيب المعالج" value="${Utils.escapeHTML(record?.treatingDoctor || '')}">
                            </div>
                        </div>
                        <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">سبب الإجازة *</label>
                            <textarea id="sick-leave-reason" required class="form-input" rows="3" placeholder="سبب الإجازة المرضية">${Utils.escapeHTML(record?.reason || '')}</textarea>
                            </div>
                        <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">ملاحظات طبية</label>
                            <textarea id="sick-leave-notes" class="form-input" rows="3" placeholder="ملاحظات طبية إضافية">${Utils.escapeHTML(record?.medicalNotes || '')}</textarea>
                            </div>
                        <div class="flex items-center justify-end gap-3 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>${isEdit ? 'حفظ التعديلات' : 'تسجيل الإجازة'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const form = modal.querySelector('#sick-leave-form');
        const personTypeSelect = form.querySelector('#sick-leave-person-type');
        const codeInput = form.querySelector('#sick-leave-employee-code');
        const nameInput = form.querySelector('#sick-leave-name');
        const positionInput = form.querySelector('#sick-leave-position');
        const departmentInput = form.querySelector('#sick-leave-department');
        const positionContainer = form.querySelector('#sick-leave-position-container');
        const departmentContainer = form.querySelector('#sick-leave-department-container');
        const codeContainer = form.querySelector('#sick-leave-code-container');
        const nameLabel = form.querySelector('#sick-leave-name-label');
        const dropdown = form.querySelector('#sick-leave-dropdown');
        const startInput = form.querySelector('#sick-leave-start-date');
        const endInput = form.querySelector('#sick-leave-end-date');
        const daysChip = form.querySelector('#sick-leave-days');

        const updateDaysCount = () => {
            if (!startInput.value || !endInput.value) {
                daysChip.textContent = '—';
                return;
            }
            const startISO = new Date(startInput.value).toISOString();
            const endISO = new Date(endInput.value).toISOString();
            const days = this.calculateSickLeaveDays(startISO, endISO);
            daysChip.textContent = `${days} يوم`;
        };

        startInput.addEventListener('change', updateDaysCount);
        endInput.addEventListener('change', updateDaysCount);
        if (startInput.value && endInput.value) {
            updateDaysCount();
        }

        const clearEmployeeFields = () => {
            if (nameInput) nameInput.value = '';
            if (positionInput) positionInput.value = '';
            if (departmentInput) departmentInput.value = '';
            if (codeInput) codeInput.value = '';
        };

        const applyEmployeeDetails = (employee) => {
            if (!employee) {
                clearEmployeeFields();
                return;
            }
            const primaryCode = EmployeeHelper.getPrimaryCode(employee);
            if (codeInput && primaryCode) {
                codeInput.value = primaryCode;
            }
            if (nameInput) nameInput.value = employee.name || '';
            if (positionInput) positionInput.value = employee.position || employee.jobTitle || '';
            if (departmentInput) departmentInput.value = employee.department || employee.unit || employee.section || '';
        };

        const attachEmployeeHandlers = () => {
            if (!codeInput || !nameInput || typeof EmployeeHelper === 'undefined') return;
            EmployeeHelper.setupEmployeeCodeSearch('sick-leave-employee-code', 'sick-leave-name', (employee) => {
                if (employee) {
                    applyEmployeeDetails(employee);
                } else {
                    clearEmployeeFields();
                }
            });
            EmployeeHelper.setupAutocomplete('sick-leave-name', (employee) => {
                if (employee) {
                    applyEmployeeDetails(employee);
                }
            });
        };

        const toggleUiForPersonType = (type, reset = false) => {
            const isEmployee = type === 'employee';
            if (codeContainer) {
                codeContainer.style.display = isEmployee ? 'block' : 'none';
            }
            if (positionContainer) {
                positionContainer.style.display = isEmployee ? 'block' : 'none';
            }
            if (departmentContainer) {
                departmentContainer.style.display = isEmployee ? 'block' : 'none';
            }
            if (nameLabel) {
                nameLabel.textContent = `اسم ${isEmployee ? 'الموظف' : type === 'contractor' ? 'المقاول' : 'العامل'} *`;
            }

            if (codeInput) {
                codeInput.disabled = !isEmployee;
                codeInput.required = isEmployee;
                codeInput.placeholder = isEmployee ? 'أدخل الكود الوظيفي' : 'رقم التعريف (اختياري)';
                if (!isEmployee && reset) {
                    codeInput.value = '';
                }
            }

            if (nameInput) {
                nameInput.readOnly = isEmployee;
                nameInput.placeholder = isEmployee ? 'سيتم تعبئة الاسم تلقائياً' : `أدخل اسم ${type === 'contractor' ? 'المقاول' : 'العامل'}`;
                if (isEmployee && reset) {
                    nameInput.value = '';
                }
            }

            if (!isEmployee && reset) {
                if (positionInput) positionInput.value = '';
                if (departmentInput) departmentInput.value = '';
            }

            if (dropdown) {
                dropdown.classList.add('hidden');
                dropdown.innerHTML = '';
            }

            if (isEmployee) {
                attachEmployeeHandlers();
            }
        };

        toggleUiForPersonType(personType, false);
        if (personType === 'employee' && typeof EmployeeHelper !== 'undefined' && employeeCode) {
            const existingEmployee = EmployeeHelper.findByTerm(employeeCode);
            if (existingEmployee) {
                applyEmployeeDetails(existingEmployee);
            }
        }

        personTypeSelect.addEventListener('change', () => {
            toggleUiForPersonType(personTypeSelect.value, true);
            if (personTypeSelect.value === 'employee' && codeInput) {
                codeInput.focus();
            }
        });

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            const currentType = personTypeSelect.value;
            const isEmployee = currentType === 'employee';

            if (!startInput.value || !endInput.value) {
                Notification.warning('يرجى تحديد تاريخ بداية ونهاية الإجازة');
                return;
            }

            const startISO = new Date(startInput.value).toISOString();
            const endISO = new Date(endInput.value).toISOString();
            const daysCount = this.calculateSickLeaveDays(startISO, endISO);
            const createdAt = record?.createdAt || new Date().toISOString();
            const createdBy = record?.createdBy || this.getCurrentUserSummary();

            const payload = this.normalizeSickLeaveRecord({
                id: record?.id || Utils.generateId('SICK_LEAVE'),
                personType: currentType,
                employeeName: isEmployee ? nameInput.value.trim() : null,
                employeeCode: isEmployee ? (codeInput?.value.trim() || '') : null,
                employeeNumber: isEmployee ? (codeInput?.value.trim() || '') : null,
                employeePosition: isEmployee ? (positionInput?.value.trim() || '') : null,
                employeeDepartment: isEmployee ? (departmentInput?.value.trim() || '') : null,
                personName: !isEmployee ? nameInput.value.trim() : null,
                startDate: startISO,
                endDate: endISO,
                daysCount,
                reason: form.querySelector('#sick-leave-reason').value.trim(),
                medicalNotes: form.querySelector('#sick-leave-notes').value.trim(),
                treatingDoctor: form.querySelector('#sick-leave-doctor').value.trim(),
                createdAt,
                createdBy,
                createdById: createdBy?.id || AppState.currentUser?.id || '',
                updatedAt: new Date().toISOString()
            });

            Loading.show();
            try {
                // حفظ البيانات محلياً أولاً
                const sickLeaves = AppState.appData.sickLeave || [];
                if (isEdit) {
                    const index = sickLeaves.findIndex((item) => item.id === payload.id);
                    if (index !== -1) {
                        sickLeaves[index] = payload;
                    } else {
                        sickLeaves.push(payload);
                    }
                } else {
                    sickLeaves.push(payload);
                }
                
                AppState.appData.sickLeave = sickLeaves;
                
                // حفظ البيانات محلياً
                if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                    window.DataManager.save();
                }

                // إغلاق النموذج وإظهار رسالة النجاح فوراً
                Loading.hide();
                Notification.success(isEdit ? 'تم تحديث الإجازة المرضية بنجاح' : 'تم تسجيل الإجازة المرضية بنجاح');
                modal.remove();
                
                // تحديث واجهة المستخدم فقط بدون إعادة تحميل كامل
                setTimeout(() => {
                    const panel = document.querySelector('.clinic-tab-panel[data-tab-panel="sickLeave"]');
                    if (panel && this.state.activeTab === 'sickLeave') {
                        this.renderSickLeaveTab();
                    }
                    
                    // تحديث الإحصائيات
                    const totalSickLeaveEl = document.querySelector('#total-sick-leave');
                    if (totalSickLeaveEl) {
                        totalSickLeaveEl.textContent = sickLeaves.length;
                    }
                }, 100);

                // المزامنة مع Google Sheets في الخلفية
                (async () => {
                    try {
                        if (isEdit) {
                            await GoogleIntegration.sendRequest({
                                action: 'updateSickLeave',
                                data: { leaveId: payload.id, updateData: payload }
                            });
                        } else {
                            await GoogleIntegration.sendRequest({
                                action: 'addSickLeave',
                                data: payload
                            });
                        }
                    } catch (syncError) {
                        Utils.safeWarn('⚠️ خطأ في المزامنة مع Google Sheets:', syncError);
                    }
                })();
                
            } catch (error) {
                Loading.hide();
                Notification.error('حدث خطأ أثناء حفظ الإجازة المرضية: ' + error.message);
            }
        });

        modal.addEventListener('click', (event) => {
            if (event.target === modal) modal.remove();
        });
    },

    async showInjuryForm(record = null) {
        Utils.safeLog('🔷 تم استدعاء showInjuryForm - بدء فتح النموذج...');
        this.ensureData();
        const isEdit = !!record;
        const self = this; // حفظ reference لـ this
        this.state.currentInjuryAttachments = Array.isArray(record?.attachments)
            ? record.attachments.map((attachment) => this.normalizeAttachment(attachment)).filter(Boolean)
            : [];

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';

        const personType = record?.personType || 'employee';
        const injuryDateValue = record?.injuryDate ? new Date(record.injuryDate).toISOString().slice(0, 16) : '';
        const nameValue = record?.employeeName || record?.personName || '';
        const codeValue = record?.employeeCode || record?.employeeNumber || '';
        const departmentValue = record?.employeeDepartment || record?.department || '';
        const statusValue = record?.status || 'قيد المتابعة';

        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header">
                    <h2 class="modal-title">${isEdit ? 'تعديل إصابة طبية' : 'تسجيل إصابة طبية جديدة'}</h2>
                    <button type="button" class="modal-close">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="injury-form" class="space-y-5">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">نوع الشخص *</label>
                                <select id="injury-person-type" required class="form-input">
                                    <option value="employee" ${personType === 'employee' ? 'selected' : ''}>موظف</option>
                                    <option value="contractor" ${personType === 'contractor' ? 'selected' : ''}>مقاول</option>
                                    <option value="external" ${personType === 'external' ? 'selected' : ''}>عمالة خارجية</option>
                                </select>
                            </div>
                            <div id="injury-code-container">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الكود الوظيفي</label>
                                <input type="text" id="injury-employee-code" class="form-input" value="${Utils.escapeHTML(codeValue)}" placeholder="الكود أو رقم الهوية">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2" id="injury-name-label">اسم الموظف *</label>
                                <div class="relative">
                                    <input type="text" id="injury-name" required class="form-input" value="${Utils.escapeHTML(nameValue)}" placeholder="سيتم تعبئة الاسم تلقائياً">
                                    <div id="injury-dropdown" class="absolute z-50 hidden w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto"></div>
                                </div>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الإدارة / القسم</label>
                                <input type="text" id="injury-department" class="form-input" value="${Utils.escapeHTML(departmentValue)}" placeholder="قسم/إدارة المصاب">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ الإصابة *</label>
                                <input type="datetime-local" id="injury-date" required class="form-input" value="${injuryDateValue}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">حالة الإصابة *</label>
                                <select id="injury-status" required class="form-input">
                                    <option value="قيد المتابعة" ${statusValue === 'قيد المتابعة' ? 'selected' : ''}>قيد المتابعة</option>
                                    <option value="تم الشفاء" ${statusValue === 'تم الشفاء' ? 'selected' : ''}>تم الشفاء</option>
                                    <option value="مغلق" ${statusValue === 'مغلق' ? 'selected' : ''}>مغلق</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">نوع الإصابة *</label>
                                <select id="injury-type" required class="form-input">
                                    <option value="">اختر نوع الإصابة</option>
                                    <option value="جرح" ${record?.injuryType === 'جرح' ? 'selected' : ''}>جرح</option>
                                    <option value="كسر" ${record?.injuryType === 'كسر' ? 'selected' : ''}>كسر</option>
                                    <option value="حروق" ${record?.injuryType === 'حروق' ? 'selected' : ''}>حروق</option>
                                    <option value="إصابة بالغة" ${record?.injuryType === 'إصابة بالغة' ? 'selected' : ''}>إصابة بالغة</option>
                                    <option value="التواء" ${record?.injuryType === 'التواء' ? 'selected' : ''}>التواء</option>
                                    <option value="أخرى" ${record?.injuryType === 'أخرى' ? 'selected' : ''}>أخرى</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">مكان الإصابة *</label>
                                <input type="text" id="injury-location" required class="form-input" value="${Utils.escapeHTML(record?.injuryLocation || '')}" placeholder="حدد مكان الإصابة">
                            </div>
                        </div>
                        <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">وصف الإصابة *</label>
                            <textarea id="injury-description" required class="form-input" rows="3" placeholder="وصف تفصيلي للحادث">${Utils.escapeHTML(record?.injuryDescription || '')}</textarea>
                            </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الإجراءات المتخذة</label>
                                <textarea id="injury-actions" class="form-input" rows="3" placeholder="الإجراءات الفورية أو الخطط العلاجية">${Utils.escapeHTML(record?.actionsTaken || '')}</textarea>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">العلاج</label>
                                <textarea id="injury-treatment" class="form-input" rows="3" placeholder="العلاج الموصوف">${Utils.escapeHTML(record?.treatment || '')}</textarea>
                            </div>
                        </div>
                        <div class="space-y-3">
                            <label class="block text-sm font-semibold text-gray-700">مرفقات الحالة</label>
                            <div class="flex items-center gap-3">
                                <input type="file" id="injury-attachments-input" class="form-input" accept=".png,.jpg,.jpeg,.pdf" multiple>
                                <span class="text-xs text-gray-500">الحد الأقصى للملف الواحد 5MB</span>
                            </div>
                            <div id="injury-attachments-preview" class="space-y-2"></div>
                        </div>
                        <div class="flex items-center justify-end gap-3 pt-4 border-t">
                            <button type="button" class="btn-secondary" id="injury-cancel-btn">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>${isEdit ? 'حفظ التعديلات' : 'تسجيل الإصابة'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const form = modal.querySelector('#injury-form');
        const personTypeSelect = form.querySelector('#injury-person-type');
        const injuryNameInput = form.querySelector('#injury-name');
        const injuryCodeInput = form.querySelector('#injury-employee-code');
        const injuryCodeContainer = form.querySelector('#injury-code-container');
        const injuryNameLabel = form.querySelector('#injury-name-label');
        const departmentInput = form.querySelector('#injury-department');
        const dropdown = form.querySelector('#injury-dropdown');
        const attachmentsInput = form.querySelector('#injury-attachments-input');
        const closeBtn = modal.querySelector('.modal-close');
        const cancelBtn = form.querySelector('#injury-cancel-btn');

        const applyInjuryEmployee = (employee) => {
            if (!employee) return;
            if (injuryNameInput) injuryNameInput.value = employee.name || '';
            if (injuryCodeInput) {
                const primaryCode = EmployeeHelper.getPrimaryCode(employee);
                if (primaryCode) {
                    injuryCodeInput.value = primaryCode;
                }
            }
            if (departmentInput) {
                departmentInput.value = employee.department || employee.unit || employee.section || departmentInput.value;
            }
        };

        const attachInjuryEmployeeHandlers = () => {
            if (!injuryCodeInput || !injuryNameInput || typeof EmployeeHelper === 'undefined') return;
            EmployeeHelper.setupEmployeeCodeSearch('injury-employee-code', 'injury-name', (employee) => {
                if (employee) {
                    applyInjuryEmployee(employee);
                }
            });
            EmployeeHelper.setupAutocomplete('injury-name', (employee) => {
                if (employee) {
                    applyInjuryEmployee(employee);
                }
            });
        };

        const toggleInjuryPersonType = (type, reset = false) => {
            const isEmployee = type === 'employee';
            if (injuryCodeContainer) {
                injuryCodeContainer.style.display = isEmployee ? 'block' : 'none';
            }
            if (injuryCodeInput) {
                injuryCodeInput.required = isEmployee;
                injuryCodeInput.disabled = !isEmployee;
                injuryCodeInput.placeholder = isEmployee ? 'أدخل الكود الوظيفي' : 'رقم التعريف (اختياري)';
                if (!isEmployee && reset) {
                    injuryCodeInput.value = '';
                }
            }
            if (injuryNameLabel) {
                injuryNameLabel.textContent = `اسم ${isEmployee ? 'الموظف' : type === 'contractor' ? 'المقاول' : 'العامل'} *`;
            }
            if (injuryNameInput) {
                injuryNameInput.readOnly = isEmployee;
                injuryNameInput.placeholder = isEmployee ? 'سيتم تعبئة الاسم تلقائياً' : `أدخل اسم ${type === 'contractor' ? 'المقاول' : 'العامل'}`;
                if (reset && !isEmployee) {
                    injuryNameInput.value = '';
                }
            }
            if (!isEmployee && reset && departmentInput) {
                departmentInput.value = '';
            }
            if (dropdown) {
                dropdown.classList.add('hidden');
                dropdown.innerHTML = '';
            }
            if (isEmployee) {
                attachInjuryEmployeeHandlers();
            }
        };

        toggleInjuryPersonType(personType, false);
        if (personType === 'employee' && typeof EmployeeHelper !== 'undefined' && codeValue) {
            const employee = EmployeeHelper.findByTerm(codeValue);
            if (employee) {
                applyInjuryEmployee(employee);
            }
        }

        personTypeSelect.addEventListener('change', () => {
            toggleInjuryPersonType(personTypeSelect.value, true);
        });

        attachmentsInput?.addEventListener('change', async (event) => {
            await self.handleInjuryAttachmentsChange(event.target.files);
        });

        // Render attachments preview if exists
        if (typeof self.renderInjuryAttachmentsPreview === 'function') {
            self.renderInjuryAttachmentsPreview();
        } else {
            Utils.safeWarn('⚠️ renderInjuryAttachmentsPreview غير موجودة');
        }

        const resetStateAndClose = () => {
            self.state.currentInjuryAttachments = [];
            modal.remove();
        };

        closeBtn?.addEventListener('click', resetStateAndClose);
        cancelBtn?.addEventListener('click', resetStateAndClose);

        Utils.safeLog('🔷 تم إضافة event listener للنموذج...');
        form.addEventListener('submit', async (event) => {
            Utils.safeLog('🔴 تم الضغط على زر الحفظ! بدء المعالجة...');
            try {
                event.preventDefault();
                event.stopPropagation();
                event.stopImmediatePropagation();
                
                Utils.safeLog('🔄 بدء معالجة نموذج الإصابة...');
                
                const currentType = personTypeSelect.value;
                const isEmployee = currentType === 'employee';
                const injuryDateInput = form.querySelector('#injury-date');
                if (!injuryDateInput.value) {
                    Notification.warning('يرجى تحديد تاريخ الإصابة');
                    return;
                }

                const injuryISO = new Date(injuryDateInput.value).toISOString();
                const createdAt = record?.createdAt || new Date().toISOString();
                const createdBy = record?.createdBy || self.getCurrentUserSummary();
                const departmentValueFinal = departmentInput?.value.trim() || '';

                const payload = self.normalizeInjuryRecord({
                    id: record?.id || Utils.generateId('INJURY'),
                    personType: currentType,
                    employeeName: isEmployee ? injuryNameInput.value.trim() : null,
                    employeeCode: isEmployee ? (injuryCodeInput?.value.trim() || '') : null,
                    employeeNumber: isEmployee ? (injuryCodeInput?.value.trim() || '') : null,
                    personName: !isEmployee ? injuryNameInput.value.trim() : null,
                    employeeDepartment: departmentValueFinal,
                    department: departmentValueFinal,
                    injuryDate: injuryISO,
                    injuryType: form.querySelector('#injury-type').value,
                    injuryLocation: form.querySelector('#injury-location').value.trim(),
                    injuryDescription: form.querySelector('#injury-description').value.trim(),
                    actionsTaken: form.querySelector('#injury-actions').value.trim(),
                    treatment: form.querySelector('#injury-treatment').value.trim(),
                    status: form.querySelector('#injury-status').value,
                    attachments: self.state.currentInjuryAttachments.map((attachment) => ({ ...attachment })),
                    createdAt,
                    createdBy,
                    createdById: createdBy?.id || AppState.currentUser?.id || '',
                    updatedAt: new Date().toISOString()
                });

                Utils.safeLog('✅ تم إنشاء payload بنجاح:', payload);

                Loading.show();
                
                // حفظ البيانات محلياً أولاً
                const injuries = AppState.appData.injuries || [];
                if (isEdit) {
                    const index = injuries.findIndex((item) => item.id === payload.id);
                    if (index !== -1) {
                        injuries[index] = payload;
                    } else {
                        injuries.push(payload);
                    }
                } else {
                    injuries.push(payload);
                }
                
                AppState.appData.injuries = injuries;
                
                // حفظ البيانات محلياً
                if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                    window.DataManager.save();
                }
                
                Utils.safeLog('✅ تم حفظ البيانات محلياً');

                // إغلاق النموذج وإظهار رسالة النجاح فوراً
                Loading.hide();
                Notification.success(isEdit ? 'تم تحديث بيانات الإصابة بنجاح' : 'تم تسجيل الإصابة بنجاح');
                resetStateAndClose();
                
                Utils.safeLog('✅ تم إغلاق النموذج بنجاح');
                
                // تحديث واجهة المستخدم فقط بدون إعادة تحميل كامل
                setTimeout(() => {
                    try {
                        Utils.safeLog('✅ محاولة تحديث واجهة الإصابات...');
                        const panel = document.querySelector('.clinic-tab-panel[data-tab-panel="injuries"]');
                        if (panel && self.state.activeTab === 'injuries') {
                            Utils.safeLog('✅ تم العثور على panel، سيتم تحديثه');
                            self.renderInjuriesTab();
                        }
                        
                        // تحديث الإحصائيات
                        const totalInjuriesEl = document.querySelector('#total-injuries');
                        if (totalInjuriesEl) {
                            totalInjuriesEl.textContent = injuries.length;
                        }
                    } catch (renderError) {
                        Utils.safeWarn('⚠️ فشل تحديث واجهة الإصابات:', renderError);
                    }
                }, 100);

                // المزامنة مع Google Sheets في الخلفية
                (async () => {
                    try {
                        if (isEdit) {
                            await GoogleIntegration.sendRequest({
                                action: 'updateInjury',
                                data: { injuryId: payload.id, updateData: payload }
                            });
                            Utils.safeLog('✅ تم حفظ البيانات في Google Sheets (تحديث)');
                        } else {
                            await GoogleIntegration.sendRequest({
                                action: 'addInjury',
                                data: payload
                            });
                            Utils.safeLog('✅ تم حفظ البيانات في Google Sheets (إضافة)');
                        }
                    } catch (syncError) {
                        Utils.safeWarn('⚠️ خطأ في المزامنة مع Google Sheets:', syncError);
                    }
                })();
                
            } catch (error) {
                Loading.hide();
                Utils.safeError('❌ خطأ عام في حفظ بيانات الإصابة:', error);
                Notification.error('حدث خطأ أثناء حفظ بيانات الإصابة: ' + error.message);
            }
        });

        modal.addEventListener('click', (event) => {
            if (event.target === modal) {
                self.state.currentInjuryAttachments = [];
                modal.remove();
            }
        });
    },

    async showVisitForm(visitData = null) {
        this.ensureData();
        const isEdit = !!visitData;
        const content = document.getElementById('clinic-section');
        if (!content) return;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px;">
                <div class="modal-header">
                    <h2 class="modal-title">${isEdit ? 'تعديل زيارة' : 'تسجيل زيارة جديدة'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="visit-form" class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">نوع الشخص *</label>
                                <select id="visit-person-type" required class="form-input" onchange="Clinic.handlePersonTypeChange()">
                                    <option value="employee" ${visitData?.personType === 'employee' || !visitData ? 'selected' : ''}>موظف</option>
                                    <option value="contractor" ${visitData?.personType === 'contractor' ? 'selected' : ''}>مقاول</option>
                                    <option value="external" ${visitData?.personType === 'external' ? 'selected' : ''}>عمالة خارجية</option>
                                </select>
                            </div>
                            <div id="visit-employee-code-container" style="display: ${visitData?.personType === 'employee' || !visitData ? 'block' : 'none'};">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الكود الوظيفي / الرقم الوظيفي *</label>
                                <input type="text" id="visit-employee-code" class="form-input"
                                    value="${visitData?.employeeCode || visitData?.employeeNumber || ''}" 
                                    placeholder="أدخل الكود الوظيفي (سيتم تعبئة البيانات تلقائياً)"
                                    ${visitData?.personType === 'employee' || !visitData ? 'required' : 'disabled'}>
                            </div>
                            <div id="visit-employee-name-container">
                                <label class="block text-sm font-semibold text-gray-700 mb-2" id="visit-employee-name-label">اسم الموظف *</label>
                                <input type="text" id="visit-employee-name" required class="form-input"
                                    value="${visitData?.employeeName || ''}" 
                                    placeholder="${visitData?.personType === 'employee' || !visitData ? 'سيتم التعبئة تلقائياً' : visitData?.personType === 'contractor' ? 'أدخل اسم المقاول' : 'أدخل اسم العامل'}"
                                    ${visitData?.personType === 'employee' || !visitData ? 'readonly' : ''}
                                    style="display: ${visitData?.personType === 'contractor' ? 'none' : 'block'};">
                                <select id="visit-contractor-name-select" required class="form-input"
                                    style="display: ${visitData?.personType === 'contractor' ? 'block' : 'none'};">
                                    <option value="">-- اختر المقاول --</option>
                                </select>
                            </div>
                            <div id="visit-employee-position-container" style="display: ${visitData?.personType === 'employee' || !visitData ? 'block' : 'none'};">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الوظيفة</label>
                                <input type="text" id="visit-employee-position" class="form-input" readonly placeholder="سيتم التعبئة تلقائياً"
                                    value="${visitData?.employeePosition || ''}">
                            </div>
                            <div id="visit-employee-department-container" style="display: ${visitData?.personType === 'employee' || !visitData ? 'block' : 'none'};">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">القسم/الإدارة</label>
                                <input type="text" id="visit-employee-department" class="form-input" readonly placeholder="سيتم التعبئة تلقائياً"
                                    value="${visitData?.employeeDepartment || ''}">
                            </div>
                            <div id="visit-employee-location-container" style="display: ${visitData?.personType === 'employee' || !visitData ? 'block' : 'none'};">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">مكان العمل *</label>
                                <input type="text" id="visit-employee-location" class="form-input" 
                                    value="${visitData?.employeeLocation || ''}" 
                                    placeholder="أدخل مكان العمل يدوياً" required>
                            </div>
                            <div id="visit-contractor-worker-container" style="display: ${visitData?.personType === 'contractor' || visitData?.personType === 'external' ? 'block' : 'none'};">
                                <label id="visit-contractor-worker-label" class="block text-sm font-semibold text-gray-700 mb-2">اسم الموظف التابع للمقاول *</label>
                                <input type="text" id="visit-contractor-worker" class="form-input"
                                    value="${visitData?.contractorWorkerName || ''}" placeholder="أدخل اسم العامل التابع للمقاول"
                                    ${visitData?.personType === 'contractor' || visitData?.personType === 'external' ? 'required' : ''}>
                            </div>
                            <div id="visit-contractor-position-container" style="display: ${visitData?.personType === 'contractor' || visitData?.personType === 'external' ? 'block' : 'none'};">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الوظيفة *</label>
                                <input type="text" id="visit-contractor-position" class="form-input"
                                    value="${visitData?.contractorPosition || visitData?.employeePosition || ''}" 
                                    placeholder="أدخل الوظيفة يدوياً"
                                    ${visitData?.personType === 'contractor' || visitData?.personType === 'external' ? 'required' : ''}>
                            </div>
                            <div id="visit-work-area-container" style="display: ${visitData?.personType === 'contractor' || visitData?.personType === 'external' ? 'block' : 'none'};">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">منطقة / موقع العمل *</label>
                                <input type="text" id="visit-work-area" class="form-input"
                                    value="${visitData?.workArea || ''}" placeholder="حدد منطقة أو موقع العمل"
                                    ${visitData?.personType === 'contractor' || visitData?.personType === 'external' ? 'required' : ''}>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">وقت الدخول *</label>
                                <input type="datetime-local" id="visit-date" required class="form-input"
                                    value="${visitData?.visitDate ? new Date(visitData.visitDate).toISOString().slice(0, 16) : ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">وقت الخروج</label>
                                <input type="datetime-local" id="visit-exit-date" class="form-input"
                                    value="${visitData?.exitDate ? new Date(visitData.exitDate).toISOString().slice(0, 16) : ''}">
                            </div>
                            <div class="col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">سبب الزيارة *</label>
                                <input type="text" id="visit-reason" required class="form-input"
                                    value="${visitData?.reason || ''}" placeholder="سبب الزيارة">
                            </div>
                            <div class="col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">التشخيص</label>
                                <textarea id="visit-diagnosis" class="form-input" rows="3"
                                    placeholder="التشخيص">${visitData?.diagnosis || ''}</textarea>
                            </div>
                            <div class="col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">العلاج</label>
                                <textarea id="visit-treatment" class="form-input" rows="3"
                                    placeholder="العلاج الموصوف">${visitData?.treatment || ''}</textarea>
                            </div>
                            <div class="col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">صرف الأدوية</label>
                                <div id="visit-medications-container" class="space-y-2">
                                    <div class="flex gap-2 items-end">
                                        <div class="flex-1">
                                            <select id="visit-medication-select" class="form-input">
                                                <option value="">-- اختر الدواء --</option>
                                            </select>
                                        </div>
                                        <div style="width: 120px;">
                                            <input type="number" id="visit-medication-quantity" class="form-input" min="1" placeholder="الكمية" value="1">
                                        </div>
                                        <button type="button" class="btn-secondary" id="visit-add-medication-btn">
                                            <i class="fas fa-plus ml-1"></i>إضافة
                                        </button>
                                    </div>
                                    <div id="visit-medications-list" class="space-y-2 mt-2">
                                        ${visitData?.medications && Array.isArray(visitData.medications) ? visitData.medications.map((med, idx) => `
                                            <div class="flex items-center justify-between bg-gray-50 border border-gray-200 rounded px-3 py-2" data-med-id="${med.medicationId || ''}">
                                                <div>
                                                    <span class="font-medium">${Utils.escapeHTML(med.medicationName || '')}</span>
                                                    <span class="text-sm text-gray-600 mr-2">× ${med.quantity || 1}</span>
                                                </div>
                                                <button type="button" class="btn-icon btn-icon-danger btn-xs" data-remove-med="${idx}">
                                                    <i class="fas fa-times"></i>
                                                </button>
                                            </div>
                                        `).join('') : ''}
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        <!-- جدول بيانات الزيارات السابقة (بنفس التصميم المعماري) -->
                        ${visitData?.personType === 'employee' || !visitData ? `
                        <div class="mt-6 pt-6 border-t">
                            <h3 class="text-lg font-bold text-gray-800 mb-4">
                                <i class="fas fa-history ml-2"></i>
                                سجل الزيارات السابقة
                            </h3>
                            <div class="bg-gray-50 border border-gray-200 rounded-lg p-4">
                                <div class="overflow-x-auto">
                                    <table class="data-table w-full" id="visit-history-table">
                                        <thead>
                                            <tr>
                                                <th>وقت الدخول</th>
                                                <th>وقت الخروج</th>
                                                <th>السبب</th>
                                                <th>التشخيص</th>
                                                <th>العلاج</th>
                                                <th>مكان العمل</th>
                                            </tr>
                                        </thead>
                                        <tbody id="visit-history-tbody">
                                            <tr>
                                                <td colspan="6" class="text-center text-gray-500 py-4">جاري تحميل البيانات...</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                        ` : ''}
                        
                        <div class="flex items-center justify-end gap-4 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>${isEdit ? 'حفظ التعديلات' : 'تسجيل الزيارة'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        // تحميل سجل الزيارات السابقة إذا كان موظف
        setTimeout(() => {
            const personTypeSelect = document.getElementById('visit-person-type');
            const codeInput = document.getElementById('visit-employee-code');
            const historyTableBody = document.getElementById('visit-history-tbody');

            const loadVisitHistory = () => {
                if (!historyTableBody) return;
                const personType = personTypeSelect?.value || 'employee';
                const code = codeInput?.value.trim();

                if (personType !== 'employee' || !code) {
                    historyTableBody.innerHTML = '<tr><td colspan="6" class="text-center text-gray-500 py-4">لا توجد بيانات</td></tr>';
                    return;
                }

                const visits = (AppState.appData.clinicVisits || []).filter(v =>
                    v.personType === 'employee' &&
                    (v.employeeCode === code || v.employeeNumber === code)
                ).sort((a, b) => new Date(b.visitDate || b.createdAt) - new Date(a.visitDate || a.createdAt)).slice(0, 10);

                if (visits.length === 0) {
                    historyTableBody.innerHTML = '<tr><td colspan="6" class="text-center text-gray-500 py-4">لا توجد زيارات سابقة</td></tr>';
                } else {
                    historyTableBody.innerHTML = visits.map(v => `
                        <tr>
                            <td>${v.visitDate ? Utils.escapeHTML(Utils.formatDateTime(v.visitDate)) : '-'}</td>
                            <td>${v.exitDate ? Utils.escapeHTML(Utils.formatDateTime(v.exitDate)) : '-'}</td>
                            <td>${Utils.escapeHTML(v.reason || '-')}</td>
                            <td>${Utils.escapeHTML(v.diagnosis || '-')}</td>
                            <td>${Utils.escapeHTML(v.treatment || '-')}</td>
                            <td>${Utils.escapeHTML(v.employeeLocation || v.workArea || '-')}</td>
                        </tr>
                    `).join('');
                }
            };

            if (codeInput && historyTableBody) {
                codeInput.addEventListener('blur', loadVisitHistory);
                codeInput.addEventListener('input', () => {
                    if (codeInput.value.trim().length >= 3) {
                        loadVisitHistory();
                    }
                });
            }

            if (personTypeSelect) {
                personTypeSelect.addEventListener('change', () => {
                    const historySection = document.querySelector('#visit-history-table')?.closest('.mt-6');
                    if (historySection) {
                        historySection.style.display = personTypeSelect.value === 'employee' ? 'block' : 'none';
                    }
                    if (personTypeSelect.value === 'employee') {
                        loadVisitHistory();
                    }
                });
            }

            // تحميل التاريخ عند تحميل النموذج للتعديل
            if (visitData && visitData.employeeCode) {
                loadVisitHistory();
            }

            // تحميل قائمة المقاولين إذا كان النوع مقاول
            if (visitData?.personType === 'contractor') {
                const contractorSelect = document.getElementById('visit-contractor-name-select');
                if (contractorSelect) {
                    Clinic.loadContractorsIntoSelect(contractorSelect);
                    // تعيين القيمة الحالية إذا كانت موجودة
                    if (visitData.employeeName || visitData.contractorName) {
                        contractorSelect.value = visitData.employeeName || visitData.contractorName || '';
                    }
                }
            }

            if (typeof Clinic.handlePersonTypeChange === 'function') {
                Clinic.handlePersonTypeChange();
            }

            // تحميل قائمة الأدوية المتاحة
            const medicationSelect = document.getElementById('visit-medication-select');
            const medicationsList = document.getElementById('visit-medications-list');
            const addMedicationBtn = document.getElementById('visit-add-medication-btn');
            const medicationQuantityInput = document.getElementById('visit-medication-quantity');
            
            let selectedMedications = visitData?.medications && Array.isArray(visitData.medications) 
                ? [...visitData.medications] 
                : [];

            const loadMedicationsIntoSelect = () => {
                if (!medicationSelect) return;
                const medications = this.getMedications().filter(m => {
                    const remaining = m.remainingQuantity ?? m.quantity ?? 0;
                    return remaining > 0;
                });
                
                medicationSelect.innerHTML = '<option value="">-- اختر الدواء --</option>' +
                    medications.map(m => {
                        const remaining = m.remainingQuantity ?? m.quantity ?? 0;
                        const alreadySelected = selectedMedications.some(sm => sm.medicationId === m.id);
                        return `<option value="${m.id}" ${alreadySelected ? 'disabled' : ''} data-remaining="${remaining}">
                            ${Utils.escapeHTML(m.name || '')} (متوفر: ${remaining})
                        </option>`;
                    }).join('');
            };

            const renderMedicationsList = () => {
                if (!medicationsList) return;
                if (selectedMedications.length === 0) {
                    medicationsList.innerHTML = '';
                    return;
                }
                medicationsList.innerHTML = selectedMedications.map((med, idx) => {
                    const medication = this.getMedications().find(m => m.id === med.medicationId);
                    return `
                        <div class="flex items-center justify-between bg-gray-50 border border-gray-200 rounded px-3 py-2" data-med-id="${med.medicationId || ''}">
                            <div>
                                <span class="font-medium">${Utils.escapeHTML(med.medicationName || medication?.name || '')}</span>
                                <span class="text-sm text-gray-600 mr-2">× ${med.quantity || 1}</span>
                            </div>
                            <button type="button" class="btn-icon btn-icon-danger btn-xs" data-remove-med="${idx}">
                                <i class="fas fa-times"></i>
                            </button>
                        </div>
                    `;
                }).join('');

                // ربط أحداث الحذف
                medicationsList.querySelectorAll('[data-remove-med]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const idx = parseInt(btn.getAttribute('data-remove-med'), 10);
                        selectedMedications.splice(idx, 1);
                        renderMedicationsList();
                        loadMedicationsIntoSelect();
                    });
                });
            };

            if (addMedicationBtn && medicationSelect && medicationQuantityInput) {
                addMedicationBtn.addEventListener('click', () => {
                    const medicationId = medicationSelect.value;
                    const quantity = parseInt(medicationQuantityInput.value, 10) || 1;
                    
                    if (!medicationId) {
                        Notification.warning('يرجى اختيار دواء');
                        return;
                    }

                    const medication = this.getMedications().find(m => m.id === medicationId);
                    if (!medication) {
                        Notification.error('الدواء المحدد غير موجود');
                        return;
                    }

                    const remaining = medication.remainingQuantity ?? medication.quantity ?? 0;
                    const alreadySelectedQty = selectedMedications
                        .filter(sm => sm.medicationId === medicationId)
                        .reduce((sum, sm) => sum + (sm.quantity || 0), 0);
                    
                    if (alreadySelectedQty + quantity > remaining) {
                        Notification.error(`الكمية المتاحة غير كافية. المتوفر: ${remaining - alreadySelectedQty}`);
                        return;
                    }

                    selectedMedications.push({
                        medicationId: medicationId,
                        medicationName: medication.name || '',
                        quantity: quantity
                    });

                    medicationQuantityInput.value = '1';
                    medicationSelect.value = '';
                    renderMedicationsList();
                    loadMedicationsIntoSelect();
                });
            }

            loadMedicationsIntoSelect();
            renderMedicationsList();
        }, 300);

        const form = modal.querySelector('#visit-form');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const personType = document.getElementById('visit-person-type').value;
            const entryValue = document.getElementById('visit-date').value;
            const exitValue = document.getElementById('visit-exit-date').value;
            const contractorWorkerValue = document.getElementById('visit-contractor-worker')?.value.trim() || '';
            const workAreaValue = personType === 'employee'
                ? document.getElementById('visit-employee-location')?.value.trim() || ''
                : document.getElementById('visit-work-area')?.value.trim() || '';
            const contractorPositionValue = personType === 'contractor' || personType === 'external'
                ? document.getElementById('visit-contractor-position')?.value.trim() || ''
                : null;

            // الحصول على اسم المقاول من select أو input حسب النوع
            let personName = '';
            if (personType === 'contractor') {
                const contractorSelect = document.getElementById('visit-contractor-name-select');
                personName = contractorSelect ? contractorSelect.value.trim() : document.getElementById('visit-employee-name').value.trim();
            } else {
                personName = document.getElementById('visit-employee-name').value.trim();
            }

            // الحصول على الأدوية المختارة من DOM
            const medicationsListContainer = document.getElementById('visit-medications-list');
            const selectedMedicationsData = [];
            if (medicationsListContainer) {
                medicationsListContainer.querySelectorAll('[data-med-id]').forEach(item => {
                    const medicationId = item.getAttribute('data-med-id');
                    if (!medicationId) return;
                    
                    const quantityText = item.textContent.match(/×\s*(\d+)/);
                    const quantity = quantityText ? parseInt(quantityText[1], 10) : 1;
                    const medicationNameEl = item.querySelector('.font-medium');
                    const medicationName = medicationNameEl ? medicationNameEl.textContent.trim() : '';
                    
                    selectedMedicationsData.push({
                        medicationId: medicationId,
                        medicationName: medicationName,
                        quantity: quantity
                    });
                });
            }

            const formData = {
                id: visitData?.id || Utils.generateId('CLINIC_VISIT'),
                personType: personType,
                employeeName: personName,
                employeeCode: personType === 'employee' ? document.getElementById('visit-employee-code').value.trim() : null,
                employeeNumber: personType === 'employee' ? document.getElementById('visit-employee-code').value.trim() : null,
                employeePosition: personType === 'employee' ? document.getElementById('visit-employee-position')?.value.trim() || '' : (contractorPositionValue || null),
                contractorPosition: contractorPositionValue || null,
                employeeDepartment: personType === 'employee' ? document.getElementById('visit-employee-department')?.value.trim() || '' : null,
                employeeLocation: personType === 'employee' ? workAreaValue : null,
                contractorName: personType === 'contractor' ? document.getElementById('visit-employee-name').value.trim() : null,
                contractorWorkerName: personType === 'contractor' || personType === 'external' ? contractorWorkerValue : null,
                externalName: personType === 'external' ? document.getElementById('visit-employee-name').value.trim() : null,
                workArea: workAreaValue || null,
                visitDate: entryValue ? new Date(entryValue).toISOString() : null,
                exitDate: exitValue ? new Date(exitValue).toISOString() : null,
                reason: document.getElementById('visit-reason').value.trim(),
                diagnosis: document.getElementById('visit-diagnosis').value.trim(),
                treatment: document.getElementById('visit-treatment').value.trim(),
                medications: selectedMedicationsData.length > 0 ? selectedMedicationsData : null,
                createdAt: visitData?.createdAt || new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            Loading.show();
            try {
                // حفظ البيانات محلياً أولاً
                if (isEdit) {
                    const index = AppState.appData.clinicVisits.findIndex(v => v.id === visitData.id);
                    if (index !== -1) {
                        AppState.appData.clinicVisits[index] = formData;
                    }
                } else {
                    AppState.appData.clinicVisits.push(formData);
                }

                // خصم الكمية من رصيد الأدوية عند إضافة زيارة جديدة فقط
                if (!isEdit && selectedMedicationsData.length > 0) {
                    const medications = this.getMedications();
                    for (const med of selectedMedicationsData) {
                        const medication = medications.find(m => m.id === med.medicationId);
                        if (medication) {
                            // حساب الرصيد الحالي قبل الخصم
                            const currentRemaining = medication.remainingQuantity ?? medication.quantity ?? 0;
                            
                            // التأكد من وجود quantityAdded (الكمية الأصلية المضافة)
                            // إذا لم يكن موجوداً، نستخدم quantity أو remainingQuantity الحالي كقيمة أولية
                            // هذا يضمن أن المنصرف سيتم حسابه بشكل صحيح
                            if (typeof medication.quantityAdded !== 'number' || medication.quantityAdded === 0) {
                                // إذا لم يكن quantityAdded موجوداً، نستخدم quantity أو remainingQuantity الحالي
                                // لكن يجب أن يكون quantityAdded >= remainingQuantity لضمان حساب صحيح للمنصرف
                                medication.quantityAdded = Math.max(
                                    medication.quantity ?? 0,
                                    currentRemaining
                                );
                            }
                            
                            // خصم الكمية من الرصيد
                            const newRemaining = Math.max(0, currentRemaining - med.quantity);
                            
                            // تحديث الرصيد مع الحفاظ على quantityAdded (الكمية الأصلية)
                            medication.remainingQuantity = newRemaining;
                            
                            const medIndex = medications.findIndex(m => m.id === medication.id);
                            if (medIndex !== -1) {
                                medications[medIndex].remainingQuantity = newRemaining;
                                // التأكد من الحفاظ على quantityAdded
                                medications[medIndex].quantityAdded = medication.quantityAdded;
                            }
                        }
                    }
                    
                    AppState.appData.medications = medications;
                    AppState.appData.clinicMedications = medications;
                    AppState.appData.clinicInventory = medications;
                }
                
                // حفظ البيانات محلياً
                if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                    window.DataManager.save();
                }

                // إغلاق النموذج وإظهار رسالة النجاح فوراً
                Loading.hide();
                Notification.success(`تم ${isEdit ? 'تحديث' : 'تسجيل'} الزيارة بنجاح`);
                modal.remove();
                
                // تحديث واجهة المستخدم فقط بدون إعادة تحميل كامل
                setTimeout(() => {
                    // تحديث تبويب الزيارات
                    const visitsPanel = document.querySelector('.clinic-tab-panel[data-tab-panel="visits"]');
                    if (visitsPanel && this.state.activeTab === 'visits') {
                        this.renderVisitsTab();
                    }
                    
                    // تحديث تبويب الأدوية دائماً بعد صرف دواء (لإظهار الرصيد والمنصرف المحدث)
                    // حتى لو لم يكن مفتوحاً، سيتم تحديثه عند فتحه
                    if (!isEdit && selectedMedicationsData.length > 0) {
                        const medicationsPanel = document.querySelector('.clinic-tab-panel[data-tab-panel="medications"]');
                        if (medicationsPanel) {
                            // إذا كان التبويب مفتوحاً، قم بتحديثه مباشرة
                            if (this.state.activeTab === 'medications') {
                                this.renderMedicationsTab();
                            }
                            // إذا لم يكن مفتوحاً، سيتم تحديثه تلقائياً عند فتحه لأن البيانات محدثة في AppState
                        }
                    }
                    
                    // تحديث تبويب الأدوية المنصرفة إذا كان مفتوحاً (لإظهار الدواء الجديد)
                    const dispensedPanel = document.querySelector('.clinic-tab-panel[data-tab-panel="dispensed-medications"]');
                    if (dispensedPanel && this.state.activeTab === 'dispensed-medications') {
                        this.renderDispensedMedicationsTab();
                    }
                    
                    // تحديث الإحصائيات
                    const totalVisitsEl = document.querySelector('#total-visits');
                    if (totalVisitsEl) {
                        totalVisitsEl.textContent = AppState.appData.clinicVisits.length;
                    }
                }, 100);

                // المزامنة مع Google Sheets في الخلفية
                (async () => {
                    try {
                        if (!isEdit && selectedMedicationsData.length > 0) {
                            const medications = this.getMedications();
                            for (const med of selectedMedicationsData) {
                                const medication = medications.find(m => m.id === med.medicationId);
                                if (medication) {
                                    // إرسال كل من remainingQuantity و quantityAdded للتأكد من تحديث المنصرف
                                    await GoogleIntegration.sendRequest({
                                        action: 'updateMedication',
                                        data: {
                                            medicationId: medication.id,
                                            updateData: { 
                                                remainingQuantity: medication.remainingQuantity,
                                                quantityAdded: medication.quantityAdded ?? medication.quantity ?? medication.remainingQuantity
                                            }
                                        }
                                    });
                                }
                            }
                            
                            // إطلاق حدث لتحديث واجهة الأدوية
                            document.dispatchEvent(new CustomEvent('data-saved', {
                                detail: {
                                    module: 'medications',
                                    action: 'تحديث',
                                    data: { updated: selectedMedicationsData.length }
                                }
                            }));
                        }

                        if (isEdit) {
                            await GoogleIntegration.sendRequest({
                                action: 'updateClinicVisit',
                                data: { visitId: visitData.id, updateData: formData }
                            });
                        } else {
                            await GoogleIntegration.sendRequest({
                                action: 'addClinicVisit',
                                data: formData
                            });
                        }
                        
                        // إطلاق حدث لإشعار نظام المزامنة اللحظية
                        document.dispatchEvent(new CustomEvent('data-saved', {
                            detail: {
                                module: 'clinicVisits',
                                action: isEdit ? 'تحديث' : 'إضافة',
                                data: formData
                            }
                        }));
                    } catch (syncError) {
                        Utils.safeWarn('⚠️ خطأ في المزامنة مع Google Sheets:', syncError);
                    }
                })();
                
            } catch (error) {
                Loading.hide();
                Notification.error('حدث خطأ: ' + error.message);
            }
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async showMedicationForm(record = null) {
        this.ensureData();
        const isEdit = !!record;
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';

        const safeValue = (value = '') => Utils.escapeHTML(value || '');
        const purchaseDateValue = record?.purchaseDate ? new Date(record.purchaseDate).toISOString().slice(0, 10) : '';
        const expiryDateValue = record?.expiryDate ? new Date(record.expiryDate).toISOString().slice(0, 10) : '';
        const statusInfo = this.calculateMedicationStatus(record || {});

        modal.innerHTML = `
            <div class="modal-content" style="max-width: 780px;">
                <div class="modal-header">
                    <h2 class="modal-title">${isEdit ? 'تعديل بيانات الدواء' : 'تسجيل دواء جديد'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="medication-form" class="space-y-5">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">اسم الدواء *</label>
                                <input type="text" id="med-name" required class="form-input" placeholder="اسم الدواء" value="${safeValue(record?.name || record?.medicationName)}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">نوع الدواء *</label>
                                <input type="text" id="med-type" required class="form-input" placeholder="حبوب، شراب، حقن..." value="${safeValue(record?.type || record?.medicationType)}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الاستخدام</label>
                                <input type="text" id="med-usage" class="form-input" placeholder="الاستخدام الطبي للدواء" value="${safeValue(record?.usage || record?.notes || '')}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ الشراء *</label>
                                <input type="date" id="med-purchase" required class="form-input" value="${purchaseDateValue}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ انتهاء الصلاحية</label>
                                <input type="date" id="med-expiry" class="form-input" value="${expiryDateValue}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الكمية المضافة *</label>
                                <input type="number" id="med-quantity" required class="form-input" min="0" placeholder="الكمية المضافة" value="${record?.quantityAdded ?? record?.quantity ?? 0}">
                        </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الكمية المتبقية *</label>
                                <input type="number" id="med-remaining" required class="form-input" min="0" placeholder="الكمية المتاحة" value="${record?.remainingQuantity ?? record?.quantity ?? 0}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">موقع التخزين</label>
                                <input type="text" id="med-location" class="form-input" placeholder="مثال: غرفة الأدوية" value="${safeValue(record?.location)}">
                            </div>
                            <div class="flex flex-col justify-center bg-gray-50 border border-gray-200 rounded-lg px-4 py-3">
                                <span class="text-sm font-semibold text-gray-700 mb-1">الحالة الحالية</span>
                                <span id="med-status-badge" class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium ${this.getMedicationStatusClasses(statusInfo.status)}">
                                    <i class="fas fa-info-circle"></i>
                                    ${statusInfo.status || 'ساري'}
                                </span>
                                <span id="med-status-hint" class="text-xs text-gray-500 mt-2">${this.getMedicationStatusHint(statusInfo)}</span>
                            </div>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">ملاحظات إضافية</label>
                            <textarea id="med-notes" class="form-input" rows="3" placeholder="أدخل أي ملاحظات أو تعليمات خاصة">${safeValue(record?.notes)}</textarea>
                        </div>
                        <div class="flex items-center justify-end gap-3 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>${isEdit ? 'حفظ التعديلات' : 'تسجيل الدواء'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const form = modal.querySelector('#medication-form');
        const purchaseInput = form.querySelector('#med-purchase');
        const expiryInput = form.querySelector('#med-expiry');
        const statusBadge = form.querySelector('#med-status-badge');
        const statusHint = form.querySelector('#med-status-hint');

        const updateStatusPreview = () => {
            const info = this.calculateMedicationStatus({ expiryDate: expiryInput.value ? new Date(expiryInput.value).toISOString() : null });
            statusBadge.className = `inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium ${this.getMedicationStatusClasses(info.status)}`;
            statusBadge.innerHTML = `<i class="fas fa-info-circle"></i>${info.status}`;
            statusHint.textContent = this.getMedicationStatusHint(info);
        };

        expiryInput?.addEventListener('change', updateStatusPreview);

        form.addEventListener('submit', async (event) => {
            event.preventDefault();

            const name = form.querySelector('#med-name').value.trim();
            const type = form.querySelector('#med-type').value.trim();
            const usage = form.querySelector('#med-usage')?.value.trim() || '';
            const purchaseDate = form.querySelector('#med-purchase').value;
            const expiry = form.querySelector('#med-expiry').value;
            const quantityAdded = parseInt(form.querySelector('#med-quantity').value, 10) || 0;
            const remainingQuantity = parseInt(form.querySelector('#med-remaining').value, 10) || 0;
            const location = form.querySelector('#med-location').value.trim();
            const notes = form.querySelector('#med-notes').value.trim();
            const createdAt = record?.createdAt || new Date().toISOString();
            const createdBy = record?.createdBy || this.getCurrentUserSummary();

            const purchaseISO = purchaseDate ? new Date(purchaseDate).toISOString() : new Date().toISOString();
            const expiryISO = expiry ? new Date(expiry).toISOString() : '';
            const statusInfoLatest = this.calculateMedicationStatus({ expiryDate: expiryISO });

            const payload = this.normalizeMedicationRecord({
                id: record?.id || Utils.generateId('MED'),
                name,
                type,
                usage: usage,
                purchaseDate: purchaseISO,
                expiryDate: expiryISO,
                quantityAdded,
                remainingQuantity,
                location,
                notes,
                createdAt,
                createdBy,
                createdById: createdBy?.id || AppState.currentUser?.id || '',
                updatedAt: new Date().toISOString(),
                status: statusInfoLatest.status,
                daysRemaining: statusInfoLatest.daysRemaining
            });

            Loading.show();
            try {
                // حفظ البيانات محلياً أولاً
                const medications = AppState.appData.medications || [];
                if (isEdit) {
                    const index = medications.findIndex((item) => item.id === payload.id);
                    if (index !== -1) {
                        medications[index] = payload;
                    } else {
                        medications.push(payload);
                    }
                } else {
                    medications.push(payload);
                }

                AppState.appData.medications = medications;
                AppState.appData.clinicMedications = medications;
                AppState.appData.clinicInventory = medications;

                // حفظ البيانات محلياً
                if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                    window.DataManager.save();
                }

                // إغلاق النموذج وإظهار رسالة النجاح فوراً
                Loading.hide();
                Notification.success(isEdit ? 'تم تحديث بيانات الدواء بنجاح' : 'تم تسجيل الدواء بنجاح');
                modal.remove();
                this.state.medicationAlertsNotified.delete(payload.id);
                
                // تحديث واجهة المستخدم فقط بدون إعادة تحميل كامل
                setTimeout(() => {
                    const panel = document.querySelector('.clinic-tab-panel[data-tab-panel="medications"]');
                    if (panel && this.state.activeTab === 'medications') {
                        this.renderMedicationsTab();
                    }
                    
                    // تحديث الإحصائيات
                    const totalMedsEl = document.querySelector('#total-medications');
                    if (totalMedsEl) {
                        totalMedsEl.textContent = medications.length;
                    }
                }, 100);

                // المزامنة مع Google Sheets في الخلفية
                (async () => {
                    try {
                        if (isEdit) {
                            await GoogleIntegration.sendRequest({
                                action: 'updateMedication',
                                data: { medicationId: payload.id, updateData: payload }
                            });
                        } else {
                            await GoogleIntegration.sendRequest({
                                action: 'addMedication',
                                data: payload
                            });
                        }
                        
                        // إطلاق حدث لإشعار نظام المزامنة اللحظية
                        document.dispatchEvent(new CustomEvent('data-saved', {
                            detail: {
                                module: 'medications',
                                action: isEdit ? 'تحديث' : 'إضافة',
                                data: payload
                            }
                        }));
                    } catch (syncError) {
                        Utils.safeWarn('⚠️ خطأ في المزامنة مع Google Sheets:', syncError);
                    }
                })();
                
            } catch (error) {
                Loading.hide();
                Notification.error('حدث خطأ: ' + error.message);
            }
        });

        modal.addEventListener('click', (event) => {
            if (event.target === modal) modal.remove();
        });
    },

    async viewVisit(id) {
        this.ensureData();
        const visit = AppState.appData.clinicVisits.find(v => v.id === id);
        if (!visit) return;
        const personTypeLabel = visit.personType === 'employee' ? 'موظف' : visit.personType === 'contractor' ? 'مقاول' : 'عمالة خارجية';
        const primaryNameLabel = visit.personType === 'employee' ? 'اسم الموظف' : visit.personType === 'contractor' ? 'اسم المقاول' : 'اسم الجهة';
        const primaryNameValue = visit.employeeName || visit.contractorName || visit.externalName || '';
        const workerNameSection = (visit.personType === 'contractor' || visit.personType === 'external') && visit.contractorWorkerName
            ? `
                <div class="col-span-2">
                    <label class="text-sm font-semibold text-gray-600">اسم الموظف التابع:</label>
                    <p class="text-gray-800">${Utils.escapeHTML(visit.contractorWorkerName)}</p>
                </div>
            `
            : '';
        const locationLabel = visit.personType === 'employee' ? 'مكان العمل' : 'منطقة / موقع العمل';
        const locationValue = visit.personType === 'employee' ? visit.employeeLocation : visit.workArea;
        const exitTimeDisplay = visit.exitDate
            ? Utils.escapeHTML(Utils.formatDateTime(visit.exitDate))
            : '<span class="text-xs text-gray-500">لم يتم تسجيل الخروج</span>';

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل الزيارة</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="text-sm font-semibold text-gray-600">نوع الشخص:</label>
                                <p class="text-gray-800"><span class="badge badge-info">${personTypeLabel}</span></p>
                            </div>
                            ${visit.personType === 'employee' && (visit.employeeCode || visit.employeeNumber) ? `
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الكود الوظيفي:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(visit.employeeCode || visit.employeeNumber || '')}</p>
                            </div>
                            ` : ''}
                            <div>
                                <label class="text-sm font-semibold text-gray-600">${primaryNameLabel}:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(primaryNameValue)}</p>
                            </div>
                            ${visit.personType === 'employee' && visit.employeePosition ? `
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الوظيفة:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(visit.employeePosition)}</p>
                            </div>
                            ` : ''}
                            <div>
                                <label class="text-sm font-semibold text-gray-600">وقت الدخول:</label>
                                <p class="text-gray-800">${visit.visitDate ? Utils.escapeHTML(Utils.formatDateTime(visit.visitDate)) : '-'}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">وقت الخروج:</label>
                                <p class="text-gray-800">${exitTimeDisplay}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">اجمالي الوقت:</label>
                                <p class="text-gray-800">${Clinic.calculateTotalTime(visit.visitDate, visit.exitDate)}</p>
                            </div>
                            ${workerNameSection}
                            <div class="col-span-2">
                                <label class="text-sm font-semibold text-gray-600">${locationLabel}:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(locationValue || '-')}</p>
                            </div>
                            <div class="col-span-2">
                                <label class="text-sm font-semibold text-gray-600">سبب الزيارة:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(visit.reason || '')}</p>
                            </div>
                            <div class="col-span-2">
                                <label class="text-sm font-semibold text-gray-600">التشخيص:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(visit.diagnosis || '')}</p>
                            </div>
                            <div class="col-span-2">
                                <label class="text-sm font-semibold text-gray-600">العلاج:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(visit.treatment || '')}</p>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-primary" onclick="Clinic.showVisitForm(${JSON.stringify(visit).replace(/"/g, '&quot;')}); this.closest('.modal-overlay').remove();">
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

    printVisitsList() {
        const visits = AppState.appData.clinicVisits.slice().reverse();
        if (visits.length === 0) {
            Notification.warning('لا توجد زيارات للطباعة');
            return;
        }

        const tableRows = visits.map(visit => {
            const employeeCode = visit.employeeCode || visit.employeeNumber || '-';
            const employeeName = visit.employeeName || visit.contractorName || visit.externalName || '';
            const workerName = visit.contractorWorkerName ? ` (${visit.contractorWorkerName})` : '';
            const position = visit.employeePosition || '-';
            const location = visit.employeeLocation || visit.workArea || '-';
            const entryTime = visit.visitDate ? Utils.formatDateTime(visit.visitDate) : '-';
            const exitTime = visit.exitDate ? Utils.formatDateTime(visit.exitDate) : 'لم يتم تسجيله';
            const totalTime = Clinic.calculateTotalTime(visit.visitDate, visit.exitDate);
            const reason = visit.reason || '';
            const diagnosis = visit.diagnosis || '';
            const procedure = visit.treatment || '';

            return `
                <tr>
                    <td>${employeeCode}</td>
                    <td>${employeeName}${workerName}</td>
                    <td>${position}</td>
                    <td>${location}</td>
                    <td>${entryTime}</td>
                    <td>${exitTime}</td>
                    <td>${totalTime}</td>
                    <td>${reason}</td>
                    <td>${diagnosis}</td>
                    <td>${procedure}</td>
                </tr>
            `;
        }).join('');

        const content = `
            <!DOCTYPE html>
            <html dir="rtl" lang="ar">
            <head>
                <meta charset="UTF-8">
                <title>سجلات الزيارة - العيادة الطبية</title>
                <style>
                    @media print {
                        @page { margin: 1cm; size: A4 landscape; }
                        body { margin: 0; padding: 0; }
                    }
                    body {
                        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                        direction: rtl;
                        padding: 20px;
                    }
                    h1 {
                        text-align: center;
                        color: #1f2937;
                        margin-bottom: 20px;
                        font-size: 24px;
                    }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                        margin-top: 20px;
                        font-size: 11px;
                    }
                    th, td {
                        border: 1px solid #d1d5db;
                        padding: 8px;
                        text-align: right;
                    }
                    th {
                        background-color: #f3f4f6;
                        font-weight: bold;
                        color: #1f2937;
                    }
                    tr:nth-child(even) {
                        background-color: #f9fafb;
                    }
                </style>
            </head>
            <body>
                <h1>سجلات الزيارة - العيادة الطبية</h1>
                <table>
                    <thead>
                        <tr>
                            <th>الكود الوظيفي</th>
                            <th>الاسم</th>
                            <th>الوظيفة</th>
                            <th>مكان العمل</th>
                            <th>وقت الدخول</th>
                            <th>وقت الخروج</th>
                            <th>اجمالي الوقت</th>
                            <th>السبب</th>
                            <th>التشخيص</th>
                            <th>الاجراء</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${tableRows}
                    </tbody>
                </table>
                <p style="text-align: center; margin-top: 20px; color: #6b7280; font-size: 12px;">
                    تاريخ الطباعة: ${Utils.formatDateTime(new Date())}
                </p>
            </body>
            </html>
        `;

        const printWindow = window.open('', '_blank');
        if (printWindow) {
            printWindow.document.write(content);
            printWindow.document.close();
            printWindow.onload = () => {
                setTimeout(() => {
                    printWindow.print();
                    Notification.success('تم تحضير السجلات للطباعة');
                }, 250);
            };
        }
    },

    async exportVisitsToPDF() {
        const visits = AppState.appData.clinicVisits.slice().reverse();
        if (visits.length === 0) {
            Notification.warning('لا توجد زيارات للتصدير');
            return;
        }

        try {
            const tableRows = visits.map(visit => {
                const employeeCode = visit.employeeCode || visit.employeeNumber || '-';
                const employeeName = visit.employeeName || visit.contractorName || visit.externalName || '';
                const workerName = visit.contractorWorkerName ? ` (${visit.contractorWorkerName})` : '';
                const position = visit.employeePosition || '-';
                const location = visit.employeeLocation || visit.workArea || '-';
                const entryTime = visit.visitDate ? Utils.formatDateTime(visit.visitDate) : '-';
                const exitTime = visit.exitDate ? Utils.formatDateTime(visit.exitDate) : 'لم يتم تسجيله';
                const totalTime = Clinic.calculateTotalTime(visit.visitDate, visit.exitDate);
                const reason = visit.reason || '';
                const diagnosis = visit.diagnosis || '';
                const procedure = visit.treatment || '';
                
                // عرض الأدوية المنصرفة
                const medications = visit.medications && Array.isArray(visit.medications) && visit.medications.length > 0
                    ? visit.medications.map(m => `${Utils.escapeHTML(m.medicationName || '')} (${m.quantity || 1})`).join('، ')
                    : '-';

                return `
                    <tr>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(employeeCode)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(employeeName)}${Utils.escapeHTML(workerName)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(position)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(location)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(entryTime)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(exitTime)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(totalTime)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(reason)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(diagnosis)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right;">${Utils.escapeHTML(procedure)}</td>
                        <td style="border: 1px solid #d1d5db; padding: 6px; text-align: right; font-size: 9px;">${medications}</td>
                    </tr>
                `;
            }).join('');

            const formCode = `CLINIC-VISITS-${new Date().toISOString().slice(0, 10)}`;
            const formTitle = 'سجلات الزيارة - العيادة الطبية';

            const content = `
                <div style="margin-bottom: 20px;">
                    <h2 style="text-align: center; color: #1f2937; margin-bottom: 15px;">سجلات الزيارة - العيادة الطبية</h2>
                    <p style="text-align: center; color: #6b7280; font-size: 14px;">
                        إجمالي عدد الزيارات: ${visits.length}
                    </p>
                </div>
                <table style="width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 10px;">
                    <thead>
                        <tr style="background-color: #f3f4f6;">
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">الكود الوظيفي</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">الاسم</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">الوظيفة</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">مكان العمل</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">وقت الدخول</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">وقت الخروج</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">اجمالي الوقت</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">السبب</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">التشخيص</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">الاجراء</th>
                            <th style="border: 1px solid #d1d5db; padding: 8px; text-align: right; font-weight: bold;">الأدوية المنصرفة</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${tableRows}
                    </tbody>
                </table>
            `;

            const htmlContent = typeof FormHeader !== 'undefined' && FormHeader.generatePDFHTML
                ? FormHeader.generatePDFHTML(formCode, formTitle, content, false, true, { source: 'ClinicVisits' }, new Date().toISOString(), new Date().toISOString())
                : `<html dir="rtl" lang="ar"><head><meta charset="UTF-8"><title>${formTitle}</title></head><body>${content}</body></html>`;

            const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const printWindow = window.open(url, '_blank');

            if (printWindow) {
                printWindow.onload = () => {
                    setTimeout(() => {
                        printWindow.print();
                        Notification.success('تم تحضير السجلات للطباعة/الحفظ كـ PDF');
                    }, 250);
                };
            } else {
                Notification.error('يرجى السماح بالنوافذ المنبثقة لتصدير PDF');
            }
        } catch (error) {
            Utils.safeError('خطأ في تصدير PDF:', error);
            Notification.error('فشل تصدير PDF: ' + error.message);
        }
    },

    /**
     * تصدير تقرير زيارة واحدة إلى PDF
     */
    async exportVisitToPDF(visit) {
        if (!visit) {
            Notification.warning('لا توجد بيانات الزيارة للتصدير');
            return;
        }

        try {
            const personTypeLabel = visit.personType === 'employee' ? 'موظف' : visit.personType === 'contractor' ? 'مقاول' : 'عمالة خارجية';
            const employeeCode = visit.employeeCode || visit.employeeNumber || '-';
            const employeeName = visit.employeeName || visit.contractorName || visit.externalName || '';
            const workerName = visit.contractorWorkerName ? ` (${visit.contractorWorkerName})` : '';
            const position = visit.employeePosition || visit.contractorPosition || '-';
            const location = visit.employeeLocation || visit.workArea || '-';
            const entryTime = visit.visitDate ? Utils.formatDateTime(visit.visitDate) : '-';
            const exitTime = visit.exitDate ? Utils.formatDateTime(visit.exitDate) : 'لم يتم تسجيله';
            const totalTime = this.calculateTotalTime(visit.visitDate, visit.exitDate);
            const reason = visit.reason || '';
            const diagnosis = visit.diagnosis || '';
            const treatment = visit.treatment || '';
            
            // عرض الأدوية المنصرفة
            const medications = visit.medications && Array.isArray(visit.medications) && visit.medications.length > 0
                ? visit.medications.map(m => `${Utils.escapeHTML(m.medicationName || '')} (${m.quantity || 1})`).join('، ')
                : 'لا توجد أدوية منصرفة';

            const formCode = `CLINIC-VISIT-${visit.id || new Date().toISOString().slice(0, 10)}`;
            const formTitle = 'تقرير زيارة العيادة الطبية';

            const content = `
                <div style="margin-bottom: 20px;">
                    <h2 style="text-align: center; color: #1f2937; margin-bottom: 15px;">تقرير زيارة العيادة الطبية</h2>
                </div>
                <table style="width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 12px;">
                    <tr>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right; font-weight: bold; background-color: #f3f4f6; width: 30%;">نوع الشخص</td>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right; width: 70%;">${Utils.escapeHTML(personTypeLabel)}</td>
                    </tr>
                    ${employeeCode !== '-' ? `
                    <tr>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right; font-weight: bold; background-color: #f3f4f6;">الكود الوظيفي</td>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right;">${Utils.escapeHTML(employeeCode)}</td>
                    </tr>
                    ` : ''}
                    <tr>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right; font-weight: bold; background-color: #f3f4f6;">الاسم</td>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right;">${Utils.escapeHTML(employeeName)}${Utils.escapeHTML(workerName)}</td>
                    </tr>
                    ${position !== '-' ? `
                    <tr>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right; font-weight: bold; background-color: #f3f4f6;">الوظيفة</td>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right;">${Utils.escapeHTML(position)}</td>
                    </tr>
                    ` : ''}
                    <tr>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right; font-weight: bold; background-color: #f3f4f6;">مكان العمل</td>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right;">${Utils.escapeHTML(location)}</td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right; font-weight: bold; background-color: #f3f4f6;">وقت الدخول</td>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right;">${Utils.escapeHTML(entryTime)}</td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right; font-weight: bold; background-color: #f3f4f6;">وقت الخروج</td>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right;">${Utils.escapeHTML(exitTime)}</td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right; font-weight: bold; background-color: #f3f4f6;">إجمالي الوقت</td>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right;">${Utils.escapeHTML(totalTime)}</td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right; font-weight: bold; background-color: #f3f4f6;">سبب الزيارة</td>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right;">${Utils.escapeHTML(reason)}</td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right; font-weight: bold; background-color: #f3f4f6;">التشخيص</td>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right;">${Utils.escapeHTML(diagnosis)}</td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right; font-weight: bold; background-color: #f3f4f6;">العلاج / الإجراء</td>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right;">${Utils.escapeHTML(treatment)}</td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right; font-weight: bold; background-color: #f3f4f6;">الأدوية المنصرفة</td>
                        <td style="border: 1px solid #d1d5db; padding: 10px; text-align: right;">${medications}</td>
                    </tr>
                </table>
            `;

            const htmlContent = typeof FormHeader !== 'undefined' && FormHeader.generatePDFHTML
                ? FormHeader.generatePDFHTML(formCode, formTitle, content, false, true, { source: 'ClinicVisit' }, visit.visitDate || visit.createdAt || new Date().toISOString(), visit.updatedAt || visit.createdAt || new Date().toISOString())
                : `<html dir="rtl" lang="ar"><head><meta charset="UTF-8"><title>${formTitle}</title></head><body>${content}</body></html>`;

            const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const printWindow = window.open(url, '_blank');

            if (printWindow) {
                printWindow.onload = () => {
                    setTimeout(() => {
                        printWindow.print();
                        Notification.success('تم تحضير التقرير للطباعة/الحفظ كـ PDF');
                    }, 250);
                };
            } else {
                Notification.error('يرجى السماح بالنوافذ المنبثقة لتصدير PDF');
            }
        } catch (error) {
            Utils.safeError('خطأ في تصدير تقرير الزيارة:', error);
            Notification.error('فشل تصدير التقرير: ' + error.message);
        }
    },

    /**
     * عرض tab طلبات الموافقة (للمدير فقط)
     */
    async renderApprovalsTab() {
        const panel = document.querySelector('.clinic-tab-panel[data-tab-panel="approvals"]');
        if (!panel) {
            Utils.safeError('❌ لوحة approvals غير موجودة');
            return;
        }

        // التحقق من صلاحيات المدير
        if (!this.isCurrentUserAdmin()) {
            panel.innerHTML = '<div class="text-center py-8 text-gray-500">هذا القسم متاح للمديرين فقط</div>';
            return;
        }

        panel.innerHTML = '<div class="text-center py-8"><i class="fas fa-spinner fa-spin text-3xl text-blue-600"></i><p class="mt-2">جاري التحميل...</p></div>';

        try {
            // تحميل طلبات الموافقة - حذف الأدوية
            const deletionResult = await GoogleIntegration.sendRequest({
                action: 'getAllMedicationDeletionRequests',
                data: { filters: {} }
            });

            // تحميل طلبات الموافقة - طلبات الاحتياج
            const supplyResult = await GoogleIntegration.sendRequest({
                action: 'getAllSupplyRequests',
                data: { filters: {} }
            });

            if (!deletionResult || !deletionResult.success) {
                Utils.safeError('❌ فشل تحميل طلبات حذف الأدوية:', deletionResult);
            }
            if (!supplyResult || !supplyResult.success) {
                Utils.safeError('❌ فشل تحميل طلبات الاحتياج:', supplyResult);
            }

            const deletionRequests = Array.isArray(deletionResult?.data) ? deletionResult.data : [];
            const supplyRequests = Array.isArray(supplyResult?.data) ? supplyResult.data : [];

            // إضافة نوع الطلب لكل طلب
            const allDeletionRequests = deletionRequests.map(r => ({ ...r, requestType: 'deletion' }));
            const allSupplyRequests = supplyRequests.map(r => ({ ...r, requestType: 'supply' }));

            // دمج الطلبات
            const allRequests = [...allDeletionRequests, ...allSupplyRequests];

            Utils.safeLog(`📋 تم تحميل ${allDeletionRequests.length} طلب حذف دواء و ${allSupplyRequests.length} طلب احتياج`);

            const pendingRequests = allRequests.filter(r => r.status === 'pending');
            const approvedRequests = allRequests.filter(r => r.status === 'approved');
            const rejectedRequests = allRequests.filter(r => r.status === 'rejected');

            // تحديث badge عدد الطلبات المعلقة
            const badge = document.getElementById('pending-approvals-badge');
            if (badge) {
                const totalPending = pendingRequests.length;
                if (totalPending > 0) {
                    badge.textContent = totalPending;
                    badge.style.display = 'inline-block';
                } else {
                    badge.style.display = 'none';
                }
            }

            panel.innerHTML = `
                <div class="content-card">
                    <div class="card-header">
                        <h2 class="card-title">
                            <i class="fas fa-check-circle ml-2"></i>
                            طلبات الموافقة
                        </h2>
                    </div>
                    <div class="card-body">
                        <!-- إحصائيات -->
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                            <div class="text-center p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                                <i class="fas fa-clock text-3xl text-yellow-600 mb-2"></i>
                                <p class="text-sm text-gray-600">طلبات معلقة</p>
                                <p class="text-2xl font-bold">${pendingRequests.length}</p>
                            </div>
                            <div class="text-center p-4 bg-green-50 rounded-lg border border-green-200">
                                <i class="fas fa-check text-3xl text-green-600 mb-2"></i>
                                <p class="text-sm text-gray-600">موافق عليها</p>
                                <p class="text-2xl font-bold">${approvedRequests.length}</p>
                            </div>
                            <div class="text-center p-4 bg-red-50 rounded-lg border border-red-200">
                                <i class="fas fa-times text-3xl text-red-600 mb-2"></i>
                                <p class="text-sm text-gray-600">مرفوضة</p>
                                <p class="text-2xl font-bold">${rejectedRequests.length}</p>
                            </div>
                        </div>

                        <!-- فلاتر -->
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تصفية حسب الحالة:</label>
                                <select id="approvals-status-filter" class="form-input">
                                    <option value="all">جميع الطلبات</option>
                                    <option value="pending" selected>طلبات معلقة</option>
                                    <option value="approved">موافق عليها</option>
                                    <option value="rejected">مرفوضة</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تصفية حسب النوع:</label>
                                <select id="approvals-type-filter" class="form-input">
                                    <option value="all">جميع الأنواع</option>
                                    <option value="deletion">طلبات حذف الأدوية</option>
                                    <option value="supply">طلبات الاحتياج</option>
                                </select>
                            </div>
                        </div>

                        <!-- جدول الطلبات -->
                        <div id="approvals-table-container">
                            ${this.renderApprovalsTable(pendingRequests)}
                        </div>
                    </div>
                </div>
            `;

            // ربط الأحداث
            const statusFilter = document.getElementById('approvals-status-filter');
            const typeFilter = document.getElementById('approvals-type-filter');

            const updateTable = () => {
                const status = statusFilter?.value || 'all';
                const type = typeFilter?.value || 'all';
                
                let filteredRequests = allRequests;
                
                if (status !== 'all') {
                    filteredRequests = filteredRequests.filter(r => r.status === status);
                }
                if (type !== 'all') {
                    filteredRequests = filteredRequests.filter(r => r.requestType === type);
                }
                
                document.getElementById('approvals-table-container').innerHTML = 
                    this.renderApprovalsTable(filteredRequests);
                this.bindApprovalsEvents();
            };

            if (statusFilter) {
                statusFilter.addEventListener('change', updateTable);
            }
            if (typeFilter) {
                typeFilter.addEventListener('change', updateTable);
            }

            this.bindApprovalsEvents();

        } catch (error) {
            Utils.safeError('خطأ في عرض طلبات الموافقة:', error);
            panel.innerHTML = '<div class="alert alert-error">حدث خطأ في تحميل البيانات</div>';
        }
    },

    renderApprovalsTable(requests) {
        if (!requests || requests.length === 0) {
            return '<div class="text-center py-8 text-gray-500">لا توجد طلبات</div>';
        }

        const rows = requests.map(request => {
            const requestType = request.requestType || 'deletion';
            const isDeletion = requestType === 'deletion';
            const isSupply = requestType === 'supply';
            
            let itemName = '-';
            let itemType = '-';
            let itemDetails = '';
            
            if (isDeletion) {
                const medication = request.medicationData || {};
                itemName = medication.name || '-';
                itemType = medication.type || '-';
                itemDetails = `الدواء: ${Utils.escapeHTML(itemName)}`;
            } else if (isSupply) {
                itemName = request.itemName || '-';
                const typeLabel = {
                    'medication': 'أدوية',
                    'equipment': 'أجهزة طبية',
                    'supplies': 'مستلزمات طبية',
                    'other': 'أخرى'
                }[request.type] || request.type || '-';
                itemType = typeLabel;
                itemDetails = `${typeLabel}: ${Utils.escapeHTML(itemName)} (${request.quantity || ''} ${Utils.escapeHTML(request.unit || '')})`;
            }
            
            const requestedBy = request.requestedBy || {};
            const statusBadge = this.getApprovalStatusBadge(request.status);
            const isPending = request.status === 'pending';
            const requestTypeBadge = isDeletion 
                ? '<span class="badge badge-info">حذف دواء</span>' 
                : '<span class="badge badge-primary">طلب احتياج</span>';

            return `
                <tr>
                    <td>${requestTypeBadge}</td>
                    <td>${Utils.escapeHTML(itemName)}</td>
                    <td>${Utils.escapeHTML(itemType)}</td>
                    <td>${Utils.escapeHTML(requestedBy.name || '-')}</td>
                    <td>${this.formatDate(request.createdAt || request.requestDate, true)}</td>
                    <td>${statusBadge}</td>
                    <td>
                        <div class="flex gap-2 justify-center">
                            ${isPending ? `
                                <button class="btn-icon btn-icon-success" data-action="approve-request" data-id="${request.id}" data-type="${requestType}" title="موافقة">
                                    <i class="fas fa-check"></i>
                                </button>
                                <button class="btn-icon btn-icon-danger" data-action="reject-request" data-id="${request.id}" data-type="${requestType}" title="رفض">
                                    <i class="fas fa-times"></i>
                                </button>
                            ` : ''}
                            <button class="btn-icon btn-icon-primary" data-action="view-request" data-id="${request.id}" data-type="${requestType}" title="عرض التفاصيل">
                                <i class="fas fa-eye"></i>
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
                            <th>نوع الطلب</th>
                            <th>اسم العنصر</th>
                            <th>النوع</th>
                            <th>مقدم الطلب</th>
                            <th>تاريخ الطلب</th>
                            <th>الحالة</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows}
                    </tbody>
                </table>
            </div>
        `;
    },

    getApprovalStatusBadge(status) {
        switch (status) {
            case 'pending':
                return '<span class="badge badge-warning">قيد الانتظار</span>';
            case 'approved':
                return '<span class="badge badge-success">موافق عليه</span>';
            case 'rejected':
                return '<span class="badge badge-danger">مرفوض</span>';
            default:
                return '<span class="badge badge-secondary">غير محدد</span>';
        }
    },

    bindApprovalsEvents() {
        document.querySelectorAll('[data-action="approve-request"]').forEach(btn => {
            btn.addEventListener('click', () => {
                const requestId = btn.getAttribute('data-id');
                const requestType = btn.getAttribute('data-type') || 'deletion';
                this.approveRequest(requestId, requestType);
            });
        });

        document.querySelectorAll('[data-action="reject-request"]').forEach(btn => {
            btn.addEventListener('click', () => {
                const requestId = btn.getAttribute('data-id');
                const requestType = btn.getAttribute('data-type') || 'deletion';
                this.rejectRequest(requestId, requestType);
            });
        });

        document.querySelectorAll('[data-action="view-request"]').forEach(btn => {
            btn.addEventListener('click', () => {
                const requestId = btn.getAttribute('data-id');
                const requestType = btn.getAttribute('data-type') || 'deletion';
                this.viewRequestDetails(requestId, requestType);
            });
        });
    },

    async approveRequest(requestId, requestType = 'deletion') {
        const isDeletion = requestType === 'deletion';
        const confirmMessage = isDeletion 
            ? 'هل أنت متأكد من الموافقة على حذف هذا الدواء؟\n\nسيتم حذف الدواء نهائياً من النظام.'
            : 'هل أنت متأكد من الموافقة على هذا الطلب؟';
        
        const confirmed = confirm(confirmMessage);
        if (!confirmed) return;

        Loading.show();
        try {
            const approverData = {
                id: AppState.currentUser?.id || '',
                name: AppState.currentUser?.name || '',
                email: AppState.currentUser?.email || '',
                role: AppState.currentUser?.role || ''
            };

            let result;
            if (isDeletion) {
                result = await GoogleIntegration.sendRequest({
                    action: 'approveMedicationDeletion',
                    data: {
                        requestId: requestId,
                        approverData: approverData
                    }
                });
            } else {
                result = await GoogleIntegration.sendRequest({
                    action: 'approveSupplyRequest',
                    data: {
                        requestId: requestId,
                        approverData: approverData
                    }
                });
            }

            if (result && result.success) {
                Loading.hide();
                const successMessage = isDeletion 
                    ? 'تمت الموافقة على الطلب وحذف الدواء بنجاح'
                    : 'تمت الموافقة على الطلب بنجاح';
                Notification.success(successMessage);
                
                // تحديث تبويبة طلبات الموافقة فقط بدون إعادة تحميل كامل
                setTimeout(() => {
                    this.renderApprovalsTab();
                }, 100);
                
                // تحديث البيانات في الخلفية (لطلبات الحذف فقط)
                if (isDeletion) {
                    (async () => {
                        try {
                            // تحديث قائمة الأدوية
                            const medicationsResult = await GoogleIntegration.sendRequest({
                                action: 'getAllMedications',
                                data: {}
                            });
                            if (medicationsResult && medicationsResult.success) {
                                AppState.appData.medications = medicationsResult.data;
                                AppState.appData.clinicMedications = medicationsResult.data;
                                AppState.appData.clinicInventory = medicationsResult.data;
                                
                                if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                                    window.DataManager.save();
                                }
                            }
                        } catch (syncError) {
                            Utils.safeWarn('⚠️ خطأ في تحديث البيانات في الخلفية:', syncError);
                        }
                    })();
                }
            } else {
                throw new Error(result.message || 'فشلت العملية');
            }
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في الموافقة على الطلب:', error);
            Notification.error('فشلت الموافقة: ' + (error.message || 'حدث خطأ'));
        }
    },

    async rejectRequest(requestId, requestType = 'deletion') {
        const reason = prompt('يرجى إدخال سبب الرفض (اختياري):');
        if (reason === null) return;

        Loading.show();
        try {
            const rejectorData = {
                id: AppState.currentUser?.id || '',
                name: AppState.currentUser?.name || '',
                email: AppState.currentUser?.email || '',
                role: AppState.currentUser?.role || ''
            };

            let result;
            if (requestType === 'deletion') {
                result = await GoogleIntegration.sendRequest({
                    action: 'rejectMedicationDeletion',
                    data: {
                        requestId: requestId,
                        rejectorData: rejectorData,
                        reason: reason || 'لم يتم تحديد سبب'
                    }
                });
            } else {
                result = await GoogleIntegration.sendRequest({
                    action: 'rejectSupplyRequest',
                    data: {
                        requestId: requestId,
                        rejectorData: rejectorData,
                        reason: reason || 'لم يتم تحديد سبب'
                    }
                });
            }

            if (result && result.success) {
                Loading.hide();
                Notification.success('تم رفض الطلب بنجاح');
                
                // تحديث تبويبة طلبات الموافقة فقط
                setTimeout(() => {
                    this.renderApprovalsTab();
                }, 100);
            } else {
                throw new Error(result.message || 'فشلت العملية');
            }
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في رفض الطلب:', error);
            Notification.error('فشل الرفض: ' + (error.message || 'حدث خطأ'));
        }
    },

    async viewRequestDetails(requestId, requestType = 'deletion') {
        try {
            let result;
            if (requestType === 'deletion') {
                result = await GoogleIntegration.sendRequest({
                    action: 'getAllMedicationDeletionRequests',
                    data: { filters: {} }
                });
            } else {
                result = await GoogleIntegration.sendRequest({
                    action: 'getAllSupplyRequests',
                    data: { filters: {} }
                });
            }

            if (!result || !result.success) {
                Notification.error('فشل تحميل تفاصيل الطلب');
                return;
            }

            const request = result.data.find(r => r.id === requestId);
            if (!request) {
                Notification.error('الطلب غير موجود');
                return;
            }

            const isDeletion = requestType === 'deletion';
            const requestedBy = request.requestedBy || {};
            const approvedBy = request.approvedBy || {};
            const rejectedBy = request.rejectedBy || {};

            let itemDetailsHTML = '';
            if (isDeletion) {
                const medication = request.medicationData || {};
                itemDetailsHTML = `
                    <div>
                        <h3 class="font-semibold text-lg mb-2">معلومات الدواء:</h3>
                        <div class="grid grid-cols-2 gap-3">
                            <div><strong>الاسم:</strong> ${Utils.escapeHTML(medication.name || '-')}</div>
                            <div><strong>النوع:</strong> ${Utils.escapeHTML(medication.type || '-')}</div>
                            <div><strong>الكمية:</strong> ${Utils.escapeHTML(medication.quantity || '-')}</div>
                            <div><strong>الموقع:</strong> ${Utils.escapeHTML(medication.location || '-')}</div>
                        </div>
                    </div>
                `;
            } else {
                const typeLabel = {
                    'medication': 'أدوية',
                    'equipment': 'أجهزة طبية',
                    'supplies': 'مستلزمات طبية',
                    'other': 'أخرى'
                }[request.type] || request.type || '-';
                const priorityLabel = {
                    'urgent': 'عاجلة',
                    'high': 'عالية',
                    'normal': 'عادية'
                }[request.priority] || 'عادية';
                
                itemDetailsHTML = `
                    <div>
                        <h3 class="font-semibold text-lg mb-2">معلومات الطلب:</h3>
                        <div class="grid grid-cols-2 gap-3">
                            <div><strong>نوع الطلب:</strong> ${Utils.escapeHTML(typeLabel)}</div>
                            <div><strong>اسم العنصر:</strong> ${Utils.escapeHTML(request.itemName || '-')}</div>
                            <div><strong>الكمية:</strong> ${request.quantity || '-'} ${Utils.escapeHTML(request.unit || '')}</div>
                            <div><strong>الأولوية:</strong> ${Utils.escapeHTML(priorityLabel)}</div>
                            ${request.notes ? `
                                <div class="col-span-2"><strong>ملاحظات:</strong> ${Utils.escapeHTML(request.notes)}</div>
                            ` : ''}
                        </div>
                    </div>
                `;
            }

            const modal = document.createElement('div');
            modal.className = 'modal-overlay';
            modal.innerHTML = `
                <div class="modal-content" style="max-width: 700px;">
                    <div class="modal-header">
                        <h2 class="modal-title">تفاصيل طلب الموافقة</h2>
                        <button class="modal-close"><i class="fas fa-times"></i></button>
                    </div>
                    <div class="modal-body">
                        <div class="space-y-4">
                            ${itemDetailsHTML}
                            <div>
                                <h3 class="font-semibold text-lg mb-2">معلومات مقدم الطلب:</h3>
                                <div class="grid grid-cols-2 gap-3">
                                    <div><strong>مقدم الطلب:</strong> ${Utils.escapeHTML(requestedBy.name || '-')}</div>
                                    <div><strong>تاريخ الطلب:</strong> ${this.formatDate(request.createdAt || request.requestDate, true)}</div>
                                    <div><strong>الحالة:</strong> ${this.getApprovalStatusBadge(request.status)}</div>
                                </div>
                            </div>
                            ${request.status === 'approved' ? `
                                <div>
                                    <h3 class="font-semibold text-lg mb-2">معلومات الموافقة:</h3>
                                    <div class="grid grid-cols-2 gap-3">
                                        <div><strong>تمت الموافقة بواسطة:</strong> ${Utils.escapeHTML(approvedBy.name || '-')}</div>
                                        <div><strong>تاريخ الموافقة:</strong> ${this.formatDate(request.approvedAt, true)}</div>
                                    </div>
                                </div>
                            ` : ''}
                            ${request.status === 'rejected' ? `
                                <div>
                                    <h3 class="font-semibold text-lg mb-2">معلومات الرفض:</h3>
                                    <div class="grid grid-cols-2 gap-3">
                                        <div><strong>تم الرفض بواسطة:</strong> ${Utils.escapeHTML(rejectedBy.name || '-')}</div>
                                        <div><strong>تاريخ الرفض:</strong> ${this.formatDate(request.rejectedAt, true)}</div>
                                        ${request.rejectionReason ? `
                                            <div class="col-span-2"><strong>سبب الرفض:</strong> ${Utils.escapeHTML(request.rejectionReason)}</div>
                                        ` : ''}
                                    </div>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn-secondary modal-close-btn">إغلاق</button>
                    </div>
                </div>
            `;

            document.body.appendChild(modal);

            modal.querySelectorAll('.modal-close, .modal-close-btn').forEach(btn => {
                btn.addEventListener('click', () => modal.remove());
            });

            modal.addEventListener('click', (e) => {
                if (e.target === modal) modal.remove();
            });

        } catch (error) {
            Utils.safeError('خطأ في عرض تفاصيل الطلب:', error);
            Notification.error('فشل تحميل التفاصيل');
        }
    },

    /**
     * تحميل بيانات العيادة من الخادم
     */
    async load() {
        Utils.safeLog('🔄 تحميل مديول العيادة...');
        
        try {
            // التأكد من هيكلية البيانات
            this.ensureData();
            
            // التحقق من البيانات المحفوظة محلياً
            const lastSync = localStorage.getItem('clinic_last_sync');
            const cacheAge = lastSync ? (Date.now() - parseInt(lastSync)) : Infinity;
            const CACHE_DURATION = 15 * 60 * 1000; // 15 دقيقة (تم تحسينها من 5 دقائق)
            
            // التحقق من وجود بيانات محلية
            const hasLocalData = this.hasValidLocalData();
            
            // التحقق من التحميل الأول
            const isFirstLoad = !this.state.initialized;
            
            // إذا كان التحميل الأول وليس هناك بيانات محلية، عرض شاشة التحميل
            if (isFirstLoad && !hasLocalData) {
                Utils.safeLog('🔄 التحميل الأول - عرض شاشة التحميل...');
                Loading.show('جاري تحميل بيانات العيادة...');
                
                // تحميل البيانات من Google Sheets
                await this.syncDataFromServer();
                
                // حفظ وقت آخر مزامنة
                localStorage.setItem('clinic_last_sync', Date.now().toString());
                
                // تعيين initialized كـ true بعد التحميل الأول
                this.state.initialized = true;
                
                // عرض الواجهة بالبيانات الجديدة
                this.renderUI();
                
                Utils.safeLog('✅ تم تحميل مديول العيادة بنجاح (التحميل الأول)');
                
                // إخفاء شاشة التحميل
                Loading.hide();
                return;
            }
            
            // في جميع الحالات الأخرى (تحميلات لاحقة)، عرض الواجهة فوراً
            Utils.safeLog('✅ عرض الواجهة بالبيانات المحفوظة محلياً');
            
            // عرض الواجهة فوراً بالبيانات المتوفرة
            this.renderUI();
            
            // إذا كانت البيانات موجودة والكاش ساري، مزامنة في الخلفية فقط
            if (hasLocalData && cacheAge < CACHE_DURATION) {
                Utils.safeLog('✅ الكاش ساري (عمر الكاش: ' + Math.round(cacheAge / 1000) + ' ثانية) - مزامنة في الخلفية');
                // تحديث البيانات في الخلفية بصمت
                this.syncDataInBackground();
            } else {
                // إذا انتهت صلاحية الكاش أو لا توجد بيانات، مزامنة فورية في الخلفية
                Utils.safeLog('🔄 الكاش منتهي أو لا توجد بيانات - مزامنة فورية في الخلفية');
                this.syncDataInBackground();
            }
            
            // تعيين initialized كـ true بعد أول تحميل ناجح
            if (!this.state.initialized) {
                this.state.initialized = true;
            }
            
        } catch (error) {
            Utils.safeError('❌ خطأ في تحميل مديول العيادة:', error);
            
            // في حالة الخطأ، عرض الواجهة بالبيانات المتوفرة (إن وجدت)
            if (this.hasValidLocalData()) {
                this.renderUI();
                Utils.safeLog('✅ تم عرض الواجهة بالبيانات المحلية رغم وجود خطأ');
            }
            
            // إظهار إشعار خطأ فقط في التحميل الأول
            if (!this.state.initialized) {
                Notification?.error?.('حدث خطأ أثناء تحميل بيانات العيادة');
            }
        } finally {
            // إخفاء شاشة التحميل دائماً (في حالة وجودها)
            Loading.hide();
        }
    },
    
    /**
     * التحقق من وجود بيانات محلية صالحة
     */
    hasValidLocalData() {
        const medications = AppState.appData.medications || AppState.appData.clinicMedications || [];
        const sickLeave = AppState.appData.sickLeave || [];
        const injuries = AppState.appData.injuries || [];
        const visits = AppState.appData.clinicVisits || [];
        
        // نعتبر البيانات صالحة إذا كان هناك على الأقل نوع واحد من البيانات
        return medications.length > 0 || sickLeave.length > 0 || injuries.length > 0 || visits.length > 0;
    },
    
    /**
     * مزامنة البيانات من الخادم
     */
    async syncDataFromServer() {
        const promises = [];
        const REQUEST_TIMEOUT = 10000; // 10 ثواني لكل طلب (تم تحسينها من 8 ثواني)
        const TOTAL_TIMEOUT = 20000; // 20 ثانية كحد أقصى لجميع الطلبات (تم تحسينها من 10 ثواني)
        
        // دالة مساعدة لإضافة timeout للطلب مع معالجة أفضل للأخطاء
        const requestWithTimeout = (promise, timeout, dataType) => {
            return Promise.race([
                promise,
                new Promise((_, reject) => 
                    setTimeout(() => reject(new Error(`Request timeout for ${dataType}`)), timeout)
                )
            ]);
        };
        
        // تحميل الأدوية
        promises.push(
            requestWithTimeout(
                GoogleIntegration.sendRequest({
                    action: 'getAllMedications',
                    data: {}
                }),
                REQUEST_TIMEOUT,
                'medications'
            )
            .then(result => {
                if (result && result.success && Array.isArray(result.data)) {
                    AppState.appData.medications = result.data;
                    AppState.appData.clinicMedications = result.data;
                    AppState.appData.clinicInventory = result.data;
                    Utils.safeLog(`✅ تم تحميل ${result.data.length} دواء`);
                }
            }).catch(error => {
                if (AppState.debugMode) {
                    Utils.safeWarn('⚠️ تعذر تحميل الأدوية:', error.message);
                }
            })
        );
        
        // تحميل الإجازات المرضية
        promises.push(
            requestWithTimeout(
                GoogleIntegration.sendRequest({
                    action: 'getAllSickLeaves',
                    data: {}
                }),
                REQUEST_TIMEOUT,
                'sickLeave'
            )
            .then(result => {
                if (result && result.success && Array.isArray(result.data)) {
                    AppState.appData.sickLeave = result.data;
                    Utils.safeLog(`✅ تم تحميل ${result.data.length} إجازة مرضية`);
                }
            }).catch(error => {
                if (AppState.debugMode) {
                    Utils.safeWarn('⚠️ تعذر تحميل الإجازات المرضية:', error.message);
                }
            })
        );
        
        // تحميل الإصابات
        promises.push(
            requestWithTimeout(
                GoogleIntegration.sendRequest({
                    action: 'getAllInjuries',
                    data: {}
                }),
                REQUEST_TIMEOUT,
                'injuries'
            )
            .then(result => {
                if (result && result.success && Array.isArray(result.data)) {
                    AppState.appData.injuries = result.data;
                    Utils.safeLog(`✅ تم تحميل ${result.data.length} إصابة`);
                }
            }).catch(error => {
                if (AppState.debugMode) {
                    Utils.safeWarn('⚠️ تعذر تحميل الإصابات:', error.message);
                }
            })
        );
        
        // تحميل سجل التردد على العيادة
        promises.push(
            requestWithTimeout(
                GoogleIntegration.sendRequest({
                    action: 'getAllClinicVisits',
                    data: {}
                }),
                REQUEST_TIMEOUT,
                'clinicVisits'
            )
            .then(result => {
                if (result && result.success && Array.isArray(result.data)) {
                    AppState.appData.clinicVisits = result.data;
                    Utils.safeLog(`✅ تم تحميل ${result.data.length} زيارة`);
                }
            }).catch(error => {
                if (AppState.debugMode) {
                    Utils.safeWarn('⚠️ تعذر تحميل سجل التردد:', error.message);
                }
            })
        );
        
        // انتظار انتهاء جميع الطلبات (مع حد أقصى محسّن)
        try {
            await Promise.race([
                Promise.allSettled(promises),
                new Promise(resolve => setTimeout(() => {
                    Utils.safeWarn('⚠️ انتهت مهلة انتظار تحميل البيانات');
                    resolve();
                }, TOTAL_TIMEOUT))
            ]);
        } catch (error) {
            Utils.safeWarn('⚠️ خطأ في مزامنة البيانات:', error.message);
        }
        
        // حفظ البيانات محلياً فقط إذا تم تحميل بيانات جديدة
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            try {
                window.DataManager.save();
            } catch (error) {
                if (AppState.debugMode) {
                    Utils.safeWarn('⚠️ تعذر حفظ البيانات محلياً:', error.message);
                }
            }
        }
    },
    
    /**
     * مزامنة البيانات في الخلفية بدون عرض شاشة تحميل
     */
    async syncDataInBackground() {
        try {
            Utils.safeLog('🔄 مزامنة بيانات العيادة في الخلفية...');
            
            // استخدام Promise.race لضمان عدم انتظار طويل
            await Promise.race([
                this.syncDataFromServer(),
                new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('Background sync timeout')), 15000)
                )
            ]);
            
            // حفظ وقت آخر مزامنة
            localStorage.setItem('clinic_last_sync', Date.now().toString());
            
            // تحديث الواجهة بصمت فقط إذا تغيرت البيانات
            const hasData = this.hasValidLocalData();
            if (hasData) {
                this.renderUI();
                Utils.safeLog('✅ تمت مزامنة بيانات العيادة في الخلفية');
            }
        } catch (error) {
            // تجاهل الأخطاء في المزامنة الخلفية (لا تؤثر على تجربة المستخدم)
            if (AppState.debugMode) {
                Utils.safeWarn('⚠️ خطأ في مزامنة البيانات في الخلفية:', error.message);
            }
            // في حالة الخطأ، نحتفظ بالبيانات المحلية الموجودة
            Utils.safeLog('ℹ️ تم الاحتفاظ بالبيانات المحلية');
        }
    },

    /**
     * تحديث البيانات من الخادم
     */
    async refresh() {
        Utils.safeLog('🔄 تحديث بيانات العيادة...');
        Notification?.info?.('جاري تحديث البيانات...');
        
        await this.load();
        
        Notification?.success?.('تم تحديث البيانات بنجاح');
    },

    /**
     * عرض واجهة المستخدم
     */
    renderUI() {
        const section = document.getElementById('clinic-section');
        if (!section) {
            Utils.safeError('❌ قسم clinic-section غير موجود!');
            return;
        }

        const medicationsCount = this.getMedications().length;
        const sickLeavesCount = this.getSickLeaves().length;
        const injuriesCount = this.getInjuries().length;
        const visitsCount = (AppState.appData.clinicVisits || []).length;
        const isAdmin = this.isCurrentUserAdmin();

        section.innerHTML = `
            <div class="section-header">
                <div class="flex items-center justify-between flex-wrap gap-3">
                    <div>
                        <h1 class="section-title">
                            <i class="fas fa-clinic-medical ml-3"></i>
                            نظام العيادة الطبية
                        </h1>
                        <p class="section-subtitle">إدارة الأدوية، الإجازات المرضية، الإصابات، وسجل التردد</p>
                    </div>
                    <div class="flex gap-2">
                        <button id="clinic-refresh-btn" class="btn-secondary" title="تحديث البيانات">
                            <i class="fas fa-sync-alt ml-2"></i>
                            تحديث
                        </button>
                    </div>
                </div>
            </div>

            <!-- إحصائيات سريعة -->
            <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
                <div class="content-card">
                    <div class="text-center">
                        <i class="fas fa-pills text-4xl text-blue-600 mb-2"></i>
                        <p class="text-sm text-gray-600">الأدوية</p>
                        <p class="text-2xl font-bold">${medicationsCount}</p>
                    </div>
                </div>
                <div class="content-card">
                    <div class="text-center">
                        <i class="fas fa-calendar-times text-4xl text-orange-600 mb-2"></i>
                        <p class="text-sm text-gray-600">الإجازات المرضية</p>
                        <p class="text-2xl font-bold">${sickLeavesCount}</p>
                    </div>
                </div>
                <div class="content-card">
                    <div class="text-center">
                        <i class="fas fa-user-injured text-4xl text-red-600 mb-2"></i>
                        <p class="text-sm text-gray-600">الإصابات</p>
                        <p class="text-2xl font-bold">${injuriesCount}</p>
                    </div>
                </div>
                <div class="content-card">
                    <div class="text-center">
                        <i class="fas fa-hospital text-4xl text-green-600 mb-2"></i>
                        <p class="text-sm text-gray-600">سجل التردد</p>
                        <p class="text-2xl font-bold">${visitsCount}</p>
                    </div>
                </div>
            </div>

            <!-- Tabs Navigation -->
            <div class="mt-6">
                <div class="clinic-tabs">
                    <button class="clinic-tab-btn ${this.state.activeTab === 'visits' ? 'active' : ''}" data-tab="visits">
                        <i class="fas fa-hospital ml-2"></i>
                        سجل التردد (${visitsCount})
                    </button>
                    <button class="clinic-tab-btn ${this.state.activeTab === 'medications' ? 'active' : ''}" data-tab="medications">
                        <i class="fas fa-pills ml-2"></i>
                        الأدوية (${medicationsCount})
                    </button>
                    <button class="clinic-tab-btn ${this.state.activeTab === 'sickLeave' ? 'active' : ''}" data-tab="sickLeave">
                        <i class="fas fa-calendar-times ml-2"></i>
                        الإجازات المرضية (${sickLeavesCount})
                    </button>
                    ${isAdmin ? `
                    <button class="clinic-tab-btn ${this.state.activeTab === 'dispensed-medications' ? 'active' : ''}" data-tab="dispensed-medications">
                        <i class="fas fa-prescription-bottle-alt ml-2"></i>
                        سجل الأدوية المنصرفة
                    </button>
                    ` : ''}
                    <button class="clinic-tab-btn ${this.state.activeTab === 'injuries' ? 'active' : ''}" data-tab="injuries">
                        <i class="fas fa-user-injured ml-2"></i>
                        الإصابات (${injuriesCount})
                    </button>
                    <button class="clinic-tab-btn ${this.state.activeTab === 'supply-request' ? 'active' : ''}" data-tab="supply-request">
                        <i class="fas fa-shopping-cart ml-2"></i>
                        إرسال طلب احتياجات
                    </button>
                    ${isAdmin ? `
                    <button class="clinic-tab-btn ${this.state.activeTab === 'approvals' ? 'active' : ''}" data-tab="approvals">
                        <i class="fas fa-check-circle ml-2"></i>
                        طلبات الموافقة
                        <span id="pending-approvals-badge" class="badge badge-danger mr-2" style="display: none;"></span>
                    </button>
                    ` : ''}
                </div>

                <!-- Tab Panels -->
                <div class="clinic-tab-panel ${this.state.activeTab === 'visits' ? 'active' : ''}" data-tab-panel="visits"></div>
                <div class="clinic-tab-panel ${this.state.activeTab === 'medications' ? 'active' : ''}" data-tab-panel="medications"></div>
                <div class="clinic-tab-panel ${this.state.activeTab === 'sickLeave' ? 'active' : ''}" data-tab-panel="sickLeave"></div>
                ${isAdmin ? `
                <div class="clinic-tab-panel ${this.state.activeTab === 'dispensed-medications' ? 'active' : ''}" data-tab-panel="dispensed-medications"></div>
                ` : ''}
                <div class="clinic-tab-panel ${this.state.activeTab === 'injuries' ? 'active' : ''}" data-tab-panel="injuries"></div>
                <div class="clinic-tab-panel ${this.state.activeTab === 'supply-request' ? 'active' : ''}" data-tab-panel="supply-request"></div>
                ${isAdmin ? `
                <div class="clinic-tab-panel ${this.state.activeTab === 'approvals' ? 'active' : ''}" data-tab-panel="approvals"></div>
                ` : ''}
            </div>
        `;

        // ربط الأحداث
        this.renderTabNavigation();
        this.renderActiveTabContent();
        this.bindTabEvents(); // إضافة ربط أحداث الأزرار

        // ربط زر التحديث
        const refreshBtn = document.getElementById('clinic-refresh-btn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => this.refresh());
        }
        
        // إضافة أيقونات التنقل مباشرة بعد renderUI
        // هذا يضمن ظهور الأيقونات حتى بعد استبدال innerHTML
        if (typeof UI !== 'undefined' && UI.addNavigationIconsAfterRender) {
            UI.addNavigationIconsAfterRender('clinic');
        } else if (typeof UI !== 'undefined' && UI.addNavigationIcons) {
            // Fallback للطريقة القديمة
            setTimeout(() => {
                UI.addNavigationIcons(section, 'clinic');
            }, 0);
            setTimeout(() => {
                UI.addNavigationIcons(section, 'clinic');
            }, 100);
        }
    },

    // ===== سجل الأدوية المنصرفة (للمدير فقط) =====
    
    renderDispensedMedicationsTab() {
        const panel = document.querySelector('.clinic-tab-panel[data-tab-panel="dispensed-medications"]');
        if (!panel) return;
        
        if (!this.isCurrentUserAdmin()) {
            panel.innerHTML = '<div class="text-center py-8 text-gray-500">هذا القسم متاح للمديرين فقط</div>';
            return;
        }

        this.ensureData();
        
        // جمع جميع الأدوية المنصرفة من سجل التردد
        const visits = AppState.appData.clinicVisits || [];
        const dispensedMedications = [];
        
        visits.forEach(visit => {
            if (visit.medications && Array.isArray(visit.medications) && visit.medications.length > 0) {
                visit.medications.forEach(med => {
                    dispensedMedications.push({
                        visitId: visit.id,
                        visitDate: visit.visitDate || visit.createdAt,
                        employeeName: visit.employeeName || visit.contractorName || visit.externalName || '',
                        employeeCode: visit.employeeCode || visit.employeeNumber || '',
                        employeeDepartment: visit.employeeDepartment || visit.department || '',
                        medicationName: med.medicationName || med.name || '',
                        quantity: med.quantity || 1,
                        unit: med.unit || 'وحدة',
                        notes: med.notes || ''
                    });
                });
            }
        });
        
        // ترتيب حسب التاريخ (الأحدث أولاً)
        dispensedMedications.sort((a, b) => {
            const dateA = new Date(a.visitDate);
            const dateB = new Date(b.visitDate);
            return dateB - dateA;
        });

        const rows = dispensedMedications.map(item => {
            const visitDate = this.formatDate(item.visitDate, true);
            const medicationInfo = this.getMedications().find(m => 
                m.name === item.medicationName || m.name?.toLowerCase() === item.medicationName?.toLowerCase()
            );
            const medicationType = medicationInfo?.type || '-';
            const medicationStatus = medicationInfo ? this.calculateMedicationStatus(medicationInfo) : null;
            const statusBadge = medicationStatus ? 
                `<span class="badge ${this.getMedicationStatusClasses(medicationStatus.status)}">${medicationStatus.status}</span>` : 
                '-';
            
            return `
                <tr>
                    <td>${this.formatDate(item.visitDate, true)}</td>
                    <td>${Utils.escapeHTML(item.employeeCode)}</td>
                    <td>${Utils.escapeHTML(item.employeeName)}</td>
                    <td>${Utils.escapeHTML(item.employeeDepartment)}</td>
                    <td>${Utils.escapeHTML(item.medicationName)}</td>
                    <td>${Utils.escapeHTML(medicationType)}</td>
                    <td class="text-center">${item.quantity} ${Utils.escapeHTML(item.unit)}</td>
                    <td class="text-center">${statusBadge}</td>
                    <td>${Utils.escapeHTML(item.notes || '-')}</td>
                    <td class="text-center">
                        <button type="button" class="btn-icon btn-icon-primary" data-action="view-visit" data-id="${Utils.escapeHTML(item.visitId || '')}" title="عرض الزيارة">
                            <i class="fas fa-eye"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

        const tableHtml = dispensedMedications.length
            ? `
                <div class="mb-4 flex items-center justify-between">
                    <h3 class="text-lg font-semibold">سجل الأدوية المنصرفة</h3>
                    <div class="flex gap-2">
                        <input type="text" id="dispensed-med-search" class="form-input" placeholder="بحث..." style="width: 250px;">
                        <button type="button" class="btn-secondary" id="export-dispensed-med-btn">
                            <i class="fas fa-file-excel ml-2"></i>تصدير Excel
                        </button>
                    </div>
                </div>
                <div class="table-wrapper" style="overflow-x: auto;">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>تاريخ الصرف</th>
                                <th>الكود الوظيفي</th>
                                <th>اسم المريض</th>
                                <th>الإدارة</th>
                                <th>اسم الدواء</th>
                                <th>نوع الدواء</th>
                                <th class="text-center">الكمية</th>
                                <th class="text-center">حالة الدواء</th>
                                <th>ملاحظات</th>
                                <th class="text-center">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows}
                        </tbody>
                    </table>
                </div>
            `
            : this.renderEmptyState('لا توجد أدوية منصرفة مسجلة.');

        panel.innerHTML = tableHtml;

        // ربط الأحداث
        const searchInput = panel.querySelector('#dispensed-med-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                const searchTerm = e.target.value.toLowerCase();
                const tableRows = panel.querySelectorAll('tbody tr');
                tableRows.forEach(row => {
                    const text = row.textContent.toLowerCase();
                    row.style.display = text.includes(searchTerm) ? '' : 'none';
                });
            });
        }

        const exportBtn = panel.querySelector('#export-dispensed-med-btn');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => this.exportDispensedMedicationsToExcel(dispensedMedications));
        }

        panel.querySelectorAll('[data-action="view-visit"]').forEach(btn => {
            btn.addEventListener('click', () => {
                const visitId = btn.getAttribute('data-id');
                if (visitId) {
                    this.viewVisit(visitId);
                }
            });
        });
    },

    exportDispensedMedicationsToExcel(medications) {
        if (!medications || medications.length === 0) {
            Notification?.warning?.('لا توجد بيانات للتصدير');
            return;
        }

        const data = medications.map((item, index) => ({
            'م': index + 1,
            'تاريخ الصرف': this.formatDate(item.visitDate, true),
            'الكود الوظيفي': item.employeeCode,
            'اسم المريض': item.employeeName,
            'الإدارة': item.employeeDepartment,
            'اسم الدواء': item.medicationName,
            'الكمية': item.quantity,
            'الوحدة': item.unit,
            'ملاحظات': item.notes || ''
        }));

        if (typeof Reports !== 'undefined' && Reports.exportToExcel) {
            Reports.exportToExcel(data, `سجل_الأدوية_المنصرفة_${new Date().toISOString().slice(0, 10)}`);
        } else {
            Notification?.error?.('وظيفة التصدير غير متاحة');
        }
    },

    // ===== إرسال طلب احتياجات (للمستخدمين) =====
    
    renderSupplyRequestTab() {
        const panel = document.querySelector('.clinic-tab-panel[data-tab-panel="supply-request"]');
        if (!panel) return;

        this.ensureData();
        
        if (!AppState.appData.clinicSupplyRequests) {
            AppState.appData.clinicSupplyRequests = [];
        }

        const userRequests = AppState.appData.clinicSupplyRequests.filter(req => 
            req.requestedBy?.id === AppState.currentUser?.id || 
            req.requestedBy?.email === AppState.currentUser?.email
        ).sort((a, b) => new Date(b.createdAt || b.requestDate) - new Date(a.createdAt || a.requestDate));

        const isAdmin = this.isCurrentUserAdmin();
        const allRequests = isAdmin ? 
            AppState.appData.clinicSupplyRequests.sort((a, b) => 
                new Date(b.createdAt || b.requestDate) - new Date(a.createdAt || a.requestDate)
            ) : 
            userRequests;

        panel.innerHTML = `
            <div class="space-y-6">
                <div class="content-card">
                    <div class="card-header">
                        <h2 class="card-title">
                            <i class="fas fa-shopping-cart ml-2"></i>
                            إرسال طلب احتياجات
                        </h2>
                    </div>
                    <div class="card-body">
                        <form id="supply-request-form" class="space-y-4">
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-tag ml-2"></i>
                                        نوع الطلب *
                                    </label>
                                    <select id="request-type" class="form-input" required>
                                        <option value="">اختر نوع الطلب</option>
                                        <option value="medication">أدوية</option>
                                        <option value="equipment">أجهزة طبية</option>
                                        <option value="supplies">مستلزمات طبية</option>
                                        <option value="other">أخرى</option>
                                    </select>
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-box ml-2"></i>
                                        اسم العنصر المطلوب *
                                    </label>
                                    <input type="text" id="item-name" class="form-input" placeholder="مثال: باراسيتامول 500 مجم" required>
                                </div>
                            </div>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-sort-numeric-up ml-2"></i>
                                        الكمية المطلوبة *
                                    </label>
                                    <input type="number" id="quantity" class="form-input" placeholder="مثال: 10" min="1" required>
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-ruler ml-2"></i>
                                        الوحدة
                                    </label>
                                    <input type="text" id="unit" class="form-input" placeholder="مثال: علبة، عبوة، قطعة">
                                </div>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-comment-alt ml-2"></i>
                                    ملاحظات / سبب الطلب
                                </label>
                                <textarea id="request-notes" class="form-textarea" rows="3" placeholder="اذكر سبب الحاجة لهذا العنصر..."></textarea>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-exclamation-triangle ml-2"></i>
                                    الأولوية
                                </label>
                                <select id="priority" class="form-input">
                                    <option value="normal">عادية</option>
                                    <option value="high">عالية</option>
                                    <option value="urgent">عاجلة</option>
                                </select>
                            </div>
                            <div class="flex gap-2">
                                <button type="submit" class="btn-primary">
                                    <i class="fas fa-paper-plane ml-2"></i>
                                    إرسال الطلب
                                </button>
                                <button type="reset" class="btn-secondary">
                                    <i class="fas fa-redo ml-2"></i>
                                    إعادة تعيين
                                </button>
                            </div>
                        </form>
                    </div>
                </div>

                <div class="content-card">
                    <div class="card-header">
                        <h2 class="card-title">
                            <i class="fas fa-list ml-2"></i>
                            ${isAdmin ? 'جميع طلبات الاحتياجات' : 'طلباتي'}
                        </h2>
                    </div>
                    <div class="card-body">
                        ${this.renderSupplyRequestsList(allRequests, isAdmin)}
                    </div>
                </div>
            </div>
        `;

        // ربط أحداث النموذج
        const form = panel.querySelector('#supply-request-form');
        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                this.submitSupplyRequest();
            });
        }

        // ربط أحداث الإجراءات
        panel.querySelectorAll('[data-action="view-request"]').forEach(btn => {
            btn.addEventListener('click', () => {
                const requestId = btn.getAttribute('data-id');
                this.viewSupplyRequest(requestId);
            });
        });

        panel.querySelectorAll('[data-action="update-status"]').forEach(btn => {
            btn.addEventListener('click', () => {
                const requestId = btn.getAttribute('data-id');
                const currentStatus = btn.getAttribute('data-status');
                this.updateSupplyRequestStatus(requestId, currentStatus);
            });
        });
    },

    renderSupplyRequestsList(requests, isAdmin) {
        if (!requests || requests.length === 0) {
            return '<p class="text-center text-gray-500 py-8">لا توجد طلبات</p>';
        }

        const rows = requests.map(request => {
            const requestDate = this.formatDate(request.createdAt || request.requestDate, true);
            const requestedBy = request.requestedBy?.name || request.requestedByName || 'غير معروف';
            const status = request.status || 'pending';
            const priority = request.priority || 'normal';
            
            const statusBadge = {
                'pending': '<span class="badge badge-warning">قيد الانتظار</span>',
                'approved': '<span class="badge badge-success">موافق عليه</span>',
                'rejected': '<span class="badge badge-danger">مرفوض</span>',
                'fulfilled': '<span class="badge badge-info">تم التنفيذ</span>'
            }[status] || '<span class="badge">غير محدد</span>';

            const priorityBadge = {
                'urgent': '<span class="badge badge-danger">عاجلة</span>',
                'high': '<span class="badge badge-warning">عالية</span>',
                'normal': '<span class="badge badge-info">عادية</span>'
            }[priority] || '<span class="badge">عادية</span>';

            const typeLabel = {
                'medication': 'أدوية',
                'equipment': 'أجهزة طبية',
                'supplies': 'مستلزمات طبية',
                'other': 'أخرى'
            }[request.type] || request.type || 'غير محدد';

            return `
                <tr>
                    <td>${this.formatDate(request.createdAt || request.requestDate, true)}</td>
                    <td>${Utils.escapeHTML(requestedBy)}</td>
                    <td>${Utils.escapeHTML(typeLabel)}</td>
                    <td>${Utils.escapeHTML(request.itemName || '')}</td>
                    <td class="text-center">${request.quantity || ''} ${Utils.escapeHTML(request.unit || '')}</td>
                    <td class="text-center">${priorityBadge}</td>
                    <td class="text-center">${statusBadge}</td>
                    <td class="text-center">
                        <div class="flex items-center justify-center gap-2">
                            <button type="button" class="btn-icon btn-icon-primary" data-action="view-request" data-id="${Utils.escapeHTML(request.id || '')}" title="عرض التفاصيل">
                                <i class="fas fa-eye"></i>
                            </button>
                            ${isAdmin && status === 'pending' ? `
                            <button type="button" class="btn-icon btn-icon-success" data-action="update-status" data-id="${Utils.escapeHTML(request.id || '')}" data-status="approved" title="موافقة">
                                <i class="fas fa-check"></i>
                            </button>
                            <button type="button" class="btn-icon btn-icon-danger" data-action="update-status" data-id="${Utils.escapeHTML(request.id || '')}" data-status="rejected" title="رفض">
                                <i class="fas fa-times"></i>
                            </button>
                            ` : ''}
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        return `
            <div class="table-wrapper" style="overflow-x: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>تاريخ الطلب</th>
                            <th>المقدم</th>
                            <th>نوع الطلب</th>
                            <th>اسم العنصر</th>
                            <th class="text-center">الكمية</th>
                            <th class="text-center">الأولوية</th>
                            <th class="text-center">الحالة</th>
                            <th class="text-center">الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows}
                    </tbody>
                </table>
            </div>
        `;
    },

    async submitSupplyRequest() {
        const type = document.getElementById('request-type')?.value;
        const itemName = document.getElementById('item-name')?.value?.trim();
        const quantity = parseInt(document.getElementById('quantity')?.value);
        const unit = document.getElementById('unit')?.value?.trim() || 'وحدة';
        const notes = document.getElementById('request-notes')?.value?.trim();
        const priority = document.getElementById('priority')?.value || 'normal';

        if (!type || !itemName || !quantity) {
            Notification?.error?.('يرجى ملء جميع الحقول المطلوبة');
            return;
        }

        Loading.show();
        try {
            const request = {
                id: `REQ-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                type,
                itemName,
                quantity,
                unit,
                notes,
                priority,
                status: 'pending',
                requestedBy: {
                    id: AppState.currentUser?.id,
                    name: AppState.currentUser?.name,
                    email: AppState.currentUser?.email
                },
                createdAt: new Date().toISOString(),
                requestDate: new Date().toISOString()
            };

            // حفظ في Google Sheets
            const result = await GoogleIntegration.sendRequest({
                action: 'addSupplyRequest',
                data: request
            });

            if (result && result.success) {
                // حفظ محلياً أيضاً
                if (!AppState.appData.clinicSupplyRequests) {
                    AppState.appData.clinicSupplyRequests = [];
                }
                AppState.appData.clinicSupplyRequests.push(request);

                // حفظ البيانات محلياً
                if (typeof DataManager !== 'undefined' && DataManager.save) {
                    DataManager.save();
                }

                Loading.hide();
                Notification.success('تم إرسال الطلب بنجاح');
                
                // إرسال إشعار للمدير
                this.notifyAdminAboutSupplyRequest(request);
                
                // إعادة تحميل التبويب
                this.renderSupplyRequestTab();
                
                // تحديث تبويب الموافقات إذا كان مفتوحاً
                if (this.state.activeTab === 'approvals') {
                    setTimeout(() => {
                        this.renderApprovalsTab();
                    }, 500);
                }
                
                // إعادة تعيين النموذج
                document.getElementById('supply-request-form')?.reset();
            } else {
                throw new Error(result?.message || 'فشل إرسال الطلب');
            }
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في إرسال طلب الاحتياج:', error);
            Notification.error('تعذر إرسال الطلب: ' + (error.message || 'حدث خطأ غير معروف'));
        }
    },

    viewSupplyRequest(requestId) {
        const request = AppState.appData.clinicSupplyRequests?.find(r => r.id === requestId);
        if (!request) {
            Notification?.error?.('تعذر العثور على الطلب');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل طلب الاحتياجات</h2>
                    <button type="button" class="modal-close">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body space-y-4">
                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <label class="text-sm font-semibold text-gray-600">تاريخ الطلب</label>
                            <p class="text-gray-800">${this.formatDate(request.createdAt || request.requestDate, true)}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">المقدم</label>
                            <p class="text-gray-800">${Utils.escapeHTML(request.requestedBy?.name || request.requestedByName || 'غير معروف')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">نوع الطلب</label>
                            <p class="text-gray-800">${Utils.escapeHTML({
                                'medication': 'أدوية',
                                'equipment': 'أجهزة طبية',
                                'supplies': 'مستلزمات طبية',
                                'other': 'أخرى'
                            }[request.type] || request.type || 'غير محدد')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">اسم العنصر</label>
                            <p class="text-gray-800">${Utils.escapeHTML(request.itemName || '')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">الكمية</label>
                            <p class="text-gray-800">${request.quantity || ''} ${Utils.escapeHTML(request.unit || '')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">الأولوية</label>
                            <p class="text-gray-800">${Utils.escapeHTML({
                                'urgent': 'عاجلة',
                                'high': 'عالية',
                                'normal': 'عادية'
                            }[request.priority] || 'عادية')}</p>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">الحالة</label>
                            <p class="text-gray-800">${Utils.escapeHTML({
                                'pending': 'قيد الانتظار',
                                'approved': 'موافق عليه',
                                'rejected': 'مرفوض',
                                'fulfilled': 'تم التنفيذ'
                            }[request.status] || 'غير محدد')}</p>
                        </div>
                    </div>
                    ${request.notes ? `
                    <div>
                        <label class="text-sm font-semibold text-gray-600">ملاحظات</label>
                        <p class="text-gray-800 whitespace-pre-line">${Utils.escapeHTML(request.notes)}</p>
                    </div>
                    ` : ''}
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary modal-close-btn">إغلاق</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        const closeModal = () => modal.remove();
        modal.querySelectorAll('.modal-close, .modal-close-btn').forEach(btn => btn.addEventListener('click', closeModal));
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    },

    updateSupplyRequestStatus(requestId, newStatus) {
        const request = AppState.appData.clinicSupplyRequests?.find(r => r.id === requestId);
        if (!request) {
            Notification?.error?.('تعذر العثور على الطلب');
            return;
        }

        request.status = newStatus;
        request.updatedAt = new Date().toISOString();
        request.updatedBy = {
            id: AppState.currentUser?.id,
            name: AppState.currentUser?.name,
            email: AppState.currentUser?.email
        };

        // حفظ البيانات
        if (typeof DataManager !== 'undefined' && DataManager.save) {
            DataManager.save();
        }

        const statusText = {
            'approved': 'موافق عليه',
            'rejected': 'مرفوض',
            'fulfilled': 'تم التنفيذ'
        }[newStatus] || newStatus;

        Notification?.success?.(`تم تحديث حالة الطلب إلى: ${statusText}`);
        
        // إعادة تحميل التبويب
        this.renderSupplyRequestTab();
    }
};
// Export module to global scope
if (typeof window !== 'undefined') {
    window.Clinic = Clinic;
}