/**
 * Incidents Module
 * ØªÙ… Ø§Ø³ØªØ®Ø±Ø§Ø¬Ù‡ Ù…Ù† app-modules.js
 */
// ===== Incidents Module (الحوادث) =====
const Incidents = {
    currentEditId: null,
    currentAttachments: [],
    reportPreviewModalId: 'incident-report-preview-modal',
    lastRenderedSignature: '',

    getThreeYearConfig() {
        const currentYear = new Date().getFullYear();
        const earliestYear = currentYear - 2;
        return {
            currentYear,
            earliestYear,
            years: [currentYear, currentYear - 1, currentYear - 2]
        };
    },

    getIncidentDateValue(incident = {}) {
        const possibleDates = [
            incident.date,
            incident.incidentDate,
            incident.createdAt,
            incident.updatedAt
        ];

        for (const value of possibleDates) {
            if (!value) continue;
            const date = new Date(value);
            if (!Number.isNaN(date.getTime())) {
                return date;
            }
        }
        return null;
    },

    normalizeSeverity(value) {
        const severity = (value || '').toString().trim().toLowerCase();
        if (!severity) return 'other';

        if (['عالية', 'high', 'حرجة', 'critical'].includes(severity)) return 'high';
        if (['متوسطة', 'medium', 'moderate'].includes(severity)) return 'medium';
        if (['منخفضة', 'low', 'minor'].includes(severity)) return 'low';
        return 'other';
    },

    normalizeStatus(value) {
        const status = (value || '').toString().trim().toLowerCase();
        if (!status) return 'other';

        if (['مغلق', 'محلول', 'تم الاغلاق', 'تم الإغلاق', 'closed', 'resolved'].includes(status)) return 'closed';
        if (['قيد التحقيق', 'investigation', 'under investigation', 'in progress', 'قيد المتابعة'].includes(status)) return 'investigating';
        if (['مفتوح', 'open', 'new'].includes(status)) return 'open';
        return 'other';
    },

    getThreeYearIncidents() {
        const data = AppState?.appData?.incidents || [];
        const { earliestYear, currentYear } = this.getThreeYearConfig();

        return data.map((incident) => {
            const date = this.getIncidentDateValue(incident);
            if (!date) return null;
            const year = date.getFullYear();
            if (year < earliestYear || year > currentYear) return null;
            return {
                incident,
                date,
                year
            };
        }).filter(Boolean).sort((a, b) => b.date - a.date);
    },

    buildYearlyStats(collection = []) {
        const { years } = this.getThreeYearConfig();

        const stats = years.map((year) => {
            const yearItems = collection.filter((item) => item.year === year);
            const total = yearItems.length;

            const severityBuckets = { high: 0, medium: 0, low: 0, other: 0 };
            const statusBuckets = { open: 0, investigating: 0, closed: 0, other: 0 };

            yearItems.forEach(({ incident }) => {
                const severityKey = this.normalizeSeverity(incident?.severity);
                severityBuckets[severityKey] = (severityBuckets[severityKey] || 0) + 1;

                const statusKey = this.normalizeStatus(incident?.status);
                statusBuckets[statusKey] = (statusBuckets[statusKey] || 0) + 1;
            });

            const closed = statusBuckets.closed || 0;
            const closureRate = total > 0 ? parseFloat(((closed / total) * 100).toFixed(1)) : 0;

            return {
                year,
                total,
                closed,
                open: statusBuckets.open || 0,
                investigating: statusBuckets.investigating || 0,
                severity: severityBuckets,
                closureRate,
                improvementVsPrevious: null
            };
        });

        stats.forEach((entry, index) => {
            const previous = stats[index + 1];
            if (!previous || previous.total === 0) {
                entry.improvementVsPrevious = null;
            } else {
                const rate = ((previous.total - entry.total) / previous.total) * 100;
                entry.improvementVsPrevious = parseFloat(rate.toFixed(1));
            }
        });

        return stats;
    },

    buildThreeYearAnalytics() {
        const incidents = this.getThreeYearIncidents();
        const yearlyStats = this.buildYearlyStats(incidents);
        const { earliestYear, currentYear } = this.getThreeYearConfig();

        const totals = {
            totalIncidents: incidents.length,
            closedIncidents: incidents.filter(({ incident }) => this.normalizeStatus(incident?.status) === 'closed').length
        };

        totals.closureRate = totals.totalIncidents > 0
            ? parseFloat(((totals.closedIncidents / totals.totalIncidents) * 100).toFixed(1))
            : 0;

        totals.averagePerYear = parseFloat((totals.totalIncidents / 3).toFixed(1));
        totals.rangeLabel = `${earliestYear} - ${currentYear}`;

        const severityTotals = incidents.reduce((acc, { incident }) => {
            const key = this.normalizeSeverity(incident?.severity);
            acc[key] = (acc[key] || 0) + 1;
            return acc;
        }, { high: 0, medium: 0, low: 0, other: 0 });

        const currentImprovement = yearlyStats.length > 0 ? yearlyStats[0].improvementVsPrevious : null;

        return {
            incidents,
            yearlyStats,
            totals,
            severityTotals,
            currentImprovement
        };
    },

    formatImprovementValue(value) {
        if (value === null || Number.isNaN(value)) {
            return {
                label: 'غير متاح',
                className: 'text-gray-500',
                value: null
            };
        }

        if (value === 0) {
            return {
                label: '0%',
                className: 'text-gray-600',
                value: 0
            };
        }

        const formatted = `${value > 0 ? '+' : ''}${Math.abs(value).toFixed(1)}%`;
        return {
            label: formatted,
            className: value > 0 ? 'text-green-600' : 'text-red-600',
            value
        };
    },

    // ======= بيانات سجل الحوادث =======
    registryData: [],
    registryCurrentTab: 'registry', // 'registry' أو 'manual-entry'
    
    /**
     * تهيئة وتحميل بيانات السجل
     */
    initRegistry() {
        try {
            // تحميل من AppState
            if (AppState.appData && AppState.appData.incidentsRegistry) {
                this.registryData = AppState.appData.incidentsRegistry;
                return;
            }
            // تحميل من localStorage
            const savedData = localStorage.getItem('hse_incidents_registry');
            if (savedData) {
                this.registryData = JSON.parse(savedData);
                if (!AppState.appData) AppState.appData = {};
                AppState.appData.incidentsRegistry = this.registryData;
            } else {
                this.registryData = [];
            }
        } catch (error) {
            Utils.safeError('❌ خطأ في تحميل بيانات سجل الحوادث:', error);
            this.registryData = [];
        }
    },
    
    /**
     * حفظ بيانات السجل
     */
    async saveRegistryData() {
        try {
            if (!AppState.appData) AppState.appData = {};
            AppState.appData.incidentsRegistry = this.registryData;
            localStorage.setItem('hse_incidents_registry', Utils.safeStringify(this.registryData));
            
            // المزامنة مع Google Sheets
            if (typeof GoogleIntegration !== 'undefined' && GoogleIntegration.autoSave) {
                await GoogleIntegration.autoSave('IncidentsRegistry', this.registryData);
            }
            return true;
        } catch (error) {
            Utils.safeError('❌ خطأ في حفظ بيانات السجل:', error);
            return false;
        }
    },
    
    /**
     * توليد رقم تسلسلي للسجل
     */
    generateRegistrySequentialNumber() {
        const currentYear = new Date().getFullYear();
        const yearRecords = this.registryData.filter(r => {
            if (!r.incidentDate) return false;
            const recordYear = new Date(r.incidentDate).getFullYear();
            return recordYear === currentYear;
        });
        return yearRecords.length + 1;
    },
    
    /**
     * حساب إجمالي أيام الإجازة من تاريخ بداية الإجازة حتى تاريخ العودة للعمل
     */
    calculateTotalLeaveDays(leaveStartDate, returnToWorkDate) {
        if (!leaveStartDate || !returnToWorkDate) return 0;
        try {
            const start = new Date(leaveStartDate);
            const end = new Date(returnToWorkDate);
            
            if (isNaN(start.getTime()) || isNaN(end.getTime())) {
                return 0;
            }
            
            if (end < start) {
                return 0;
            }
            
            // حساب الفرق بالأيام (شامل تاريخ البدء وتاريخ العودة)
            const diffTime = end - start;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
            return diffDays;
        } catch (error) {
            Utils.safeError('خطأ في حساب أيام الإجازة:', error);
            return 0;
        }
    },
    
    /**
     * الحصول على بيانات الموظف من كود الموظف
     */
    getEmployeeByCode(employeeCode) {
        if (!employeeCode) return null;
        try {
            const employees = AppState?.appData?.employees || [];
            const normalizedCode = String(employeeCode).trim().toLowerCase();
            
            const employee = employees.find(emp => {
                if (!emp) return false;
                // البحث في جميع الحقول الممكنة
                const codeFields = [
                    emp.employeeCode,
                    emp.employeeNumber,
                    emp.sapId,
                    emp.id,
                    emp.code,
                    emp.cardId
                ].filter(Boolean).map(f => String(f).trim().toLowerCase());
                
                return codeFields.some(field => field === normalizedCode);
            });
            
            return employee || null;
        } catch (error) {
            Utils.safeError('خطأ في البحث عن الموظف:', error);
            return null;
        }
    },
    
    /**
     * تحديد اسم اليوم
     */
    getDayName(date) {
        const days = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        return days[date.getDay()];
    },
    
    /**
     * تحديد الوردية من الوقت
     */
    determineShift(time) {
        if (!time) return 'أولى';
        try {
            const hour = parseInt(time.split(':')[0]);
            if (hour >= 6 && hour < 14) return 'أولى';
            if (hour >= 14 && hour < 22) return 'ثانية';
            return 'ثالثة';
        } catch {
            return 'أولى';
        }
    },
    
    /**
     * استخراج الجزء المصاب من الوصف
     */
    extractInjuredPart(description) {
        // يمكن تحسين هذا لاحقاً باستخدام AI أو قواعد محددة
        return 'غير محدد';
    },
    
    /**
     * استخراج المعدة المتسببة من الوصف
     */
    extractEquipmentCause(description) {
        // يمكن تحسين هذا لاحقاً باستخدام AI أو قواعد محددة
        return 'غير محدد';
    },
    
    /**
     * إنشاء سجل جديد من حادث
     */
    createRegistryEntry(incident) {
        if (!incident || !incident.id) return null;
        
        const sequentialNumber = this.generateRegistrySequentialNumber();
        const incidentDate = incident.date ? new Date(incident.date) : new Date();
        const incidentTime = incident.date ? new Date(incident.date).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }) : '';
        const incidentDay = this.getDayName(incidentDate);
        
        // الحصول على بيانات الموظف
        let employeeCode = incident.affectedCode || incident.employeeCode || '';
        let employeeName = incident.affectedName || '';
        let employeeJob = incident.affectedJobTitle || '';
        let employeeDepartment = incident.affectedDepartment || '';
        
        if (employeeCode) {
            const employee = this.getEmployeeByCode(employeeCode);
            if (employee) {
                employeeName = employee.name || employeeName;
                employeeJob = employee.job || employeeJob;
                employeeDepartment = employee.department || employeeDepartment;
            }
        }
        
        // تعيين تواريخ الإجازة (افتراضي: تاريخ الحادث)
        const leaveStartDate = incident.leaveStartDate || incidentDate.toISOString().split('T')[0];
        const returnToWorkDate = incident.returnToWorkDate || incidentDate.toISOString().split('T')[0];
        
        // حساب إجمالي أيام الإجازة من تاريخ بداية الإجازة حتى تاريخ العودة
        const totalLeaveDays = this.calculateTotalLeaveDays(leaveStartDate, returnToWorkDate);
        
        return {
            id: Utils.generateId('INCR'),
            sequentialNumber: sequentialNumber,
            incidentId: incident.id,
            factory: incident.siteName || incident.location || 'غير محدد',
            incidentLocation: incident.sublocationName || incident.sublocation || incident.location || 'غير محدد',
            incidentDate: incidentDate.toISOString(),
            incidentDay: incidentDay,
            incidentTime: incidentTime,
            shift: this.determineShift(incidentTime),
            employeeCode: employeeCode,
            employeeName: employeeName,
            employeeJob: employeeJob,
            employeeDepartment: employeeDepartment,
            incidentDetails: incident.description || 'غير محدد',
            injuredPart: this.extractInjuredPart(incident.description || ''),
            equipmentCause: this.extractEquipmentCause(incident.description || ''),
            leaveStartDate: leaveStartDate,
            returnToWorkDate: returnToWorkDate,
            totalLeaveDays: totalLeaveDays,
            status: incident.status === 'مغلق' ? 'مغلق' : 'مفتوح',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
    },
    
    /**
     * إضافة حادث للسجل (يُستدعى تلقائياً)
     */
    async addToRegistry(incident) {
        const existingEntry = this.registryData.find(r => r.incidentId === incident.id);
        if (existingEntry) {
            return this.updateRegistryEntry(incident);
        }
        const entry = this.createRegistryEntry(incident);
        if (entry) {
            this.registryData.push(entry);
            await this.saveRegistryData();
            Utils.safeLog(`✅ تم تسجيل الحادث #${entry.sequentialNumber} في السجل`);
        }
    },
    
    /**
     * تحديث سجل حادث
     */
    async updateRegistryEntry(incident) {
        const entryIndex = this.registryData.findIndex(r => r.incidentId === incident.id);
        if (entryIndex === -1) {
            return this.addToRegistry(incident);
        }
        
        const entry = this.registryData[entryIndex];
        const incidentDate = incident.date ? new Date(incident.date) : new Date();
        const incidentTime = incident.date ? new Date(incident.date).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }) : '';
        
        // الحصول على بيانات الموظف
        let employeeCode = incident.affectedCode || incident.employeeCode || entry.employeeCode;
        let employeeName = incident.affectedName || entry.employeeName;
        let employeeJob = incident.affectedJobTitle || entry.employeeJob;
        let employeeDepartment = incident.affectedDepartment || entry.employeeDepartment;
        
        if (employeeCode) {
            const employee = this.getEmployeeByCode(employeeCode);
            if (employee) {
                employeeName = employee.name || employeeName;
                employeeJob = employee.job || employeeJob;
                employeeDepartment = employee.department || employeeDepartment;
            }
        }
        
        // تحديث البيانات
        entry.factory = incident.siteName || incident.location || entry.factory;
        entry.incidentLocation = incident.sublocationName || incident.sublocation || incident.location || entry.incidentLocation;
        entry.incidentDate = incidentDate.toISOString();
        entry.incidentDay = this.getDayName(incidentDate);
        entry.incidentTime = incidentTime;
        entry.shift = this.determineShift(incidentTime);
        entry.employeeCode = employeeCode;
        entry.employeeName = employeeName;
        entry.employeeJob = employeeJob;
        entry.employeeDepartment = employeeDepartment;
        entry.incidentDetails = incident.description || entry.incidentDetails;
        entry.injuredPart = this.extractInjuredPart(incident.description || '');
        entry.equipmentCause = this.extractEquipmentCause(incident.description || '');
        
        // تحديث تواريخ الإجازة إذا كانت متوفرة في الحادث، وإلا نستخدم القيم الموجودة أو القيم الافتراضية
        const leaveStartDate = incident.leaveStartDate || entry.leaveStartDate || incidentDate.toISOString().split('T')[0];
        const returnToWorkDate = incident.returnToWorkDate || entry.returnToWorkDate || incidentDate.toISOString().split('T')[0];
        entry.leaveStartDate = leaveStartDate;
        entry.returnToWorkDate = returnToWorkDate;
        
        // حساب إجمالي أيام الإجازة من تاريخ بداية الإجازة حتى تاريخ العودة
        entry.totalLeaveDays = this.calculateTotalLeaveDays(leaveStartDate, returnToWorkDate);
        entry.status = incident.status === 'مغلق' ? 'مغلق' : 'مفتوح';
        entry.updatedAt = new Date().toISOString();
        
        this.registryData[entryIndex] = entry;
        await this.saveRegistryData();
    },
    
    /**
     * حذف سجل حادث
     */
    async removeFromRegistry(incidentId) {
        const entryIndex = this.registryData.findIndex(r => r.incidentId === incidentId);
        if (entryIndex !== -1) {
            this.registryData.splice(entryIndex, 1);
            await this.saveRegistryData();
        }
    },
    
    /**
     * مزامنة السجل مع الحوادث الموجودة
     */
    async syncRegistryWithIncidents() {
        try {
            if (!AppState || !AppState.appData) {
                Utils.safeWarn('AppState غير متاح للمزامنة');
                return;
            }
            const incidents = AppState.appData.incidents || [];
            if (!Array.isArray(incidents)) {
                Utils.safeWarn('قائمة الحوادث غير صحيحة');
                return;
            }
            
            // مزامنة محدودة لتجنب التعطيل
            const maxSync = 50; // حد أقصى 50 حادث في المرة الواحدة
            const incidentsToSync = incidents.slice(0, maxSync);
            
            for (const incident of incidentsToSync) {
                if (!incident || !incident.id) continue;
                try {
                    const existingEntry = this.registryData.find(r => r.incidentId === incident.id);
                    if (!existingEntry) {
                        await this.addToRegistry(incident);
                    } else {
                        await this.updateRegistryEntry(incident);
                    }
                } catch (incidentError) {
                    Utils.safeWarn(`خطأ في مزامنة حادث ${incident.id}:`, incidentError);
                    continue;
                }
            }
            
            if (incidents.length > maxSync) {
                Utils.safeLog(`تمت مزامنة ${maxSync} من ${incidents.length} حادث`);
            }
        } catch (error) {
            Utils.safeError('خطأ في مزامنة السجل:', error);
        }
    },

    currentTab: 'annual-log',

    async load() {
        try {
            const section = document.getElementById('incidents-section');
            if (!section) {
                Utils.safeError(' قسم incidents-section غير موجود!');
                return;
            }
            Utils.safeLog('✅ مديول Incidents يكتب في قسم: incidents-section');
            
            // تهيئة بيانات السجل
            try {
                this.initRegistry();
            } catch (error) {
                Utils.safeError('خطأ في تهيئة السجل:', error);
                // المتابعة حتى لو فشلت التهيئة
                this.registryData = [];
            }
            
            // مزامنة السجل مع الحوادث الموجودة (في الخلفية لتجنب تعطيل التحميل)
            setTimeout(() => {
                this.syncRegistryWithIncidents().catch(error => {
                    Utils.safeError('خطأ في مزامنة السجل:', error);
                });
            }, 100);

            // عرض المحتوى
            let mainViewContent = '';
            try {
                mainViewContent = await this.renderMainView();
            } catch (error) {
                Utils.safeError('خطأ في عرض الواجهة الرئيسية:', error);
                mainViewContent = '<div class="content-card"><div class="card-body"><p class="text-red-500">حدث خطأ في تحميل الواجهة. يرجى تحديث الصفحة.</p></div></div>';
            }

            section.innerHTML = `
                <div class="section-header">
                    <div class="flex items-center justify-between">
                        <div>
                            <h1 class="section-title">
                                <i class="fas fa-exclamation-triangle ml-3"></i>
                                إدارة الحوادث
                            </h1>
                            <p class="section-subtitle">تسجيل ومتابعة حوادث السلامة المهنية</p>
                        </div>
                        <div class="flex items-center gap-2">
                            <button id="add-incident-notification-btn" class="btn-secondary">
                                <i class="fas fa-bell ml-2"></i>
                                إخطار عن حادث
                            </button>
                            <button id="add-incident-btn" class="btn-primary">
                                <i class="fas fa-plus ml-2"></i>
                                تسجيل حادث جديد
                            </button>
                        </div>
                    </div>
                </div>
                <div id="incidents-content" class="mt-6">
                    ${mainViewContent}
                </div>
            `;

            // إعداد المستمعين
            try {
                this.setupEventListeners();
                this.switchTab(this.currentTab);
            } catch (error) {
                Utils.safeError('خطأ في إعداد المستمعين:', error);
            }
        } catch (error) {
            Utils.safeError('خطأ فادح في تحميل مديول الحوادث:', error);
            const section = document.getElementById('incidents-section');
            if (section) {
                section.innerHTML = `
                    <div class="content-card">
                        <div class="card-body">
                            <div class="text-center py-8">
                                <i class="fas fa-exclamation-triangle text-4xl text-red-500 mb-4"></i>
                                <h2 class="text-xl font-bold text-gray-800 mb-2">حدث خطأ في تحميل مديول الحوادث</h2>
                                <p class="text-gray-600 mb-4">${error.message || 'خطأ غير معروف'}</p>
                                <button onclick="location.reload()" class="btn-primary">
                                    <i class="fas fa-sync ml-2"></i>
                                    إعادة تحميل الصفحة
                                </button>
                            </div>
                        </div>
                    </div>
                `;
            }
        }
    },

    async renderMainView() {
        return `
            <div class="tabs-container">
                <div class="tabs-nav">
                    <button class="tab-btn active" data-tab="annual-log" onclick="Incidents.switchTab('annual-log')">
                        <i class="fas fa-calendar-alt"></i>
                        سجل الحوادث السنوي
                    </button>
                    <button class="tab-btn" data-tab="detailed-log" onclick="Incidents.switchTab('detailed-log')">
                        <i class="fas fa-clipboard-list"></i>
                        سجل الحوادث التفصيلي
                    </button>
                    <button class="tab-btn" data-tab="incidents-list" onclick="Incidents.switchTab('incidents-list')">
                        <i class="fas fa-list"></i>
                        قائمة الحوادث
                    </button>
                    <button class="tab-btn" data-tab="analysis" onclick="Incidents.switchTab('analysis')">
                        <i class="fas fa-chart-line"></i>
                        تحليل الحوادث
                    </button>
                    <button class="tab-btn" data-tab="registry" onclick="Incidents.switchTab('registry')">
                        <i class="fas fa-clipboard-list"></i>
                        سجل الحوادث
                    </button>
                </div>
            </div>
            <div id="incidents-tab-content" class="mt-6">
                ${await this.renderTabContent('annual-log')}
            </div>
        `;
    },

    async switchTab(tabName) {
        this.currentTab = tabName;
        
        // Update tab buttons
        document.querySelectorAll('.tabs-nav .tab-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.tab === tabName) {
                btn.classList.add('active');
            }
        });

        // Render tab content
        const contentContainer = document.getElementById('incidents-tab-content');
        if (contentContainer) {
            contentContainer.innerHTML = await this.renderTabContent(tabName);
            this.setupTabEventListeners(tabName);
        }
    },

    async renderTabContent(tabName) {
        try {
            switch (tabName) {
                case 'annual-log':
                    return await this.renderAnnualLogTab();
                case 'detailed-log':
                    return await this.renderDetailedLogTab();
                case 'incidents-list':
                    return await this.renderIncidentsListTab();
                case 'analysis':
                    return await this.renderAnalysisTab();
                case 'registry':
                    return await this.renderRegistryTab();
                default:
                    return await this.renderAnnualLogTab();
            }
        } catch (error) {
            Utils.safeError(`خطأ في عرض محتوى التبويب ${tabName}:`, error);
            return `
                <div class="content-card">
                    <div class="card-body">
                        <div class="text-center py-8">
                            <i class="fas fa-exclamation-triangle text-4xl text-red-500 mb-4"></i>
                            <h2 class="text-xl font-bold text-gray-800 mb-2">حدث خطأ في تحميل المحتوى</h2>
                            <p class="text-gray-600">${error.message || 'خطأ غير معروف'}</p>
                        </div>
                    </div>
                </div>
            `;
        }
    },

    async renderAnnualLogTab() {
        const analytics = this.buildThreeYearAnalytics();
        const { yearlyStats, totals, severityTotals } = analytics;
        const improvementInfo = this.formatImprovementValue(analytics.currentImprovement);
        const hasIncidents = totals.totalIncidents > 0;

        const yearlyRows = yearlyStats.map((stat) => {
            const improvement = this.formatImprovementValue(stat.improvementVsPrevious);
            return `
                <tr>
                    <td>${stat.year}</td>
                    <td>${stat.total}</td>
                    <td>${stat.closed}</td>
                    <td>${stat.closureRate.toFixed(1)}%</td>
                    <td>
                        <div class="space-y-1 text-xs">
                            <div><span class="inline-block w-2 h-2 rounded-full bg-red-500 ml-1"></span>عالية: ${stat.severity.high}</div>
                            <div><span class="inline-block w-2 h-2 rounded-full bg-yellow-500 ml-1"></span>متوسطة: ${stat.severity.medium}</div>
                            <div><span class="inline-block w-2 h-2 rounded-full bg-blue-500 ml-1"></span>منخفضة: ${stat.severity.low}</div>
                            <div><span class="inline-block w-2 h-2 rounded-full bg-gray-500 ml-1"></span>أخرى: ${stat.severity.other}</div>
                        </div>
                    </td>
                    <td>
                        <span class="font-semibold ${improvement.className}">${improvement.label}</span>
                    </td>
                </tr>
            `;
        }).join('');

        const yearlyTableBody = hasIncidents
            ? yearlyRows
            : '<tr><td colspan="6" class="text-center text-gray-500 py-6">لا توجد بيانات مسجلة لآخر ٣ سنوات.</td></tr>';

        return `
            <div class="content-card">
                <div class="card-header">
                    <div class="flex items-center justify-between gap-3 flex-wrap">
                        <h2 class="card-title">
                            <i class="fas fa-calendar-alt ml-2"></i>
                            سجل الحوادث السنوي (آخر ٣ سنوات)
                        </h2>
                        <div class="flex items-center gap-2">
                            <button id="incidents-report-preview" class="btn-secondary">
                                <i class="fas fa-eye ml-2"></i>
                                معاينة التقرير
                            </button>
                            <button class="btn-primary" data-incidents-export="pdf">
                                <i class="fas fa-file-pdf ml-2"></i>
                                PDF
                            </button>
                            <button class="btn-primary" data-incidents-export="excel">
                                <i class="fas fa-file-excel ml-2"></i>
                                Excel
                            </button>
                        </div>
                    </div>
                </div>
                <div class="card-body">
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                        <div class="border border-gray-200 rounded-lg p-4 bg-white">
                            <p class="text-xs text-gray-500 mb-1">إجمالي الحوادث</p>
                            <p class="text-3xl font-bold text-gray-900">${totals.totalIncidents}</p>
                            <p class="text-xs text-gray-400 mt-1">الفترة: ${totals.rangeLabel}</p>
                        </div>
                        <div class="border border-gray-200 rounded-lg p-4 bg-white">
                            <p class="text-xs text-gray-500 mb-1">معدل الإغلاق</p>
                            <p class="text-3xl font-bold text-green-600">${totals.closureRate.toFixed(1)}%</p>
                            <p class="text-xs text-gray-400 mt-1">عدد الحوادث المغلقة: ${totals.closedIncidents}</p>
                        </div>
                        <div class="border border-gray-200 rounded-lg p-4 bg-white">
                            <p class="text-xs text-gray-500 mb-1">معدل التحسين عن العام السابق</p>
                            <p class="text-3xl font-bold ${improvementInfo.className}">${improvementInfo.label}</p>
                            <p class="text-xs text-gray-400 mt-1">يعتمد على مقارنة ${yearlyStats[0]?.year || ''} مع ${yearlyStats[1]?.year || ''}</p>
                        </div>
                    </div>
                    <div class="table-wrapper" style="overflow-x: auto;">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>السنة</th>
                                    <th>إجمالي الحوادث</th>
                                    <th>الحوادث المغلقة</th>
                                    <th>معدل الإغلاق</th>
                                    <th>توزيع الشدة</th>
                                    <th>معدل التحسين</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${yearlyTableBody}
                            </tbody>
                        </table>
                    </div>
                    <p class="text-xs text-gray-500 mt-3">
                        * يتم احتساب معدل التحسين بناءً على انخفاض عدد الحوادث الإجمالي مقارنة بالعام السابق (زيادة العدد تعني تراجع الأداء).
                    </p>
                </div>
            </div>
        `;
    },

    async renderDetailedLogTab() {
        const analytics = this.buildThreeYearAnalytics();
        const formatDate = (date) => {
            if (!date) return '-';
            try {
                if (typeof Utils !== 'undefined') {
                    if (typeof Utils.formatDateTime === 'function') {
                        return Utils.formatDateTime(date instanceof Date ? date.toISOString() : date);
                    }
                    if (typeof Utils.formatDate === 'function') {
                        return Utils.formatDate(date instanceof Date ? date.toISOString() : date);
                    }
                }
            } catch (error) {
                // تجاهل أي أخطاء تنسيق
            }
            const parsed = date instanceof Date ? date : new Date(date);
            if (Number.isNaN(parsed.getTime())) return '-';
            return parsed.toLocaleDateString('ar-SA');
        };

        const incidentRows = analytics.incidents.map(({ incident, date, year }) => {
            const severityClass = this.getSeverityBadgeClass(incident?.severity);
            const statusClass = this.getStatusBadgeClass(incident?.status);
            const incidentId = incident?.id || '';
            const actionsCell = incidentId ? `
                <div class="flex items-center gap-2 justify-end">
                    <button onclick="Incidents.viewIncident('${incidentId}')" class="btn-icon btn-icon-info" title="معاينة">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button onclick="Incidents.exportPDF('${incidentId}')" class="btn-icon btn-icon-primary" title="طباعة / PDF">
                        <i class="fas fa-print"></i>
                    </button>
                </div>
            ` : '<span class="text-xs text-gray-400">غير متاح</span>';
            return `
                <tr>
                    <td>${year}</td>
                    <td>${formatDate(date)}</td>
                    <td>${Utils.escapeHTML(incident?.title || '-')}</td>
                    <td>${Utils.escapeHTML(incident?.location || '-')}</td>
                    <td>
                        <span class="badge badge-${severityClass}">
                            ${Utils.escapeHTML(incident?.severity || '-')}
                        </span>
                    </td>
                    <td>
                        <span class="badge badge-${statusClass}">
                            ${Utils.escapeHTML(incident?.status || '-')}
                        </span>
                    </td>
                    <td>${actionsCell}</td>
                </tr>
            `;
        }).join('');

        const incidentTableBody = analytics.incidents.length === 0
            ? '<tr><td colspan="7" class="text-center text-gray-500 py-6">لا توجد حوادث مسجلة خلال آخر ٣ سنوات.</td></tr>'
            : incidentRows;

        return `
            <div class="content-card">
                <div class="card-header">
                    <div class="flex items-center justify-between">
                        <h2 class="card-title">
                            <i class="fas fa-clipboard-list ml-2"></i>
                            سجل الحوادث التفصيلي (آخر ٣ سنوات)
                        </h2>
                        <span class="text-xs text-gray-500">
                            ${analytics.incidents.length} حادث خلال الفترة
                        </span>
                    </div>
                </div>
                <div class="card-body">
                    <div class="table-wrapper" style="overflow-x: auto;">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>السنة</th>
                                    <th>التاريخ</th>
                                    <th>العنوان</th>
                                    <th>الموقع</th>
                                    <th>الشدة</th>
                                    <th>الحالة</th>
                                    <th>الإجراءات</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${incidentTableBody}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    },

    async renderIncidentsListTab() {
        return `
            <div class="content-card">
                <div class="card-header">
                    <div class="flex items-center justify-between">
                        <h2 class="card-title">
                            <i class="fas fa-list ml-2"></i>
                            قائمة الحوادث
                        </h2>
                        <div class="flex items-center gap-4">
                            <input 
                                type="text" 
                                id="incidents-search" 
                                class="form-input" 
                                style="max-width: 300px;"
                                placeholder="البحث..."
                            >
                            <select id="incidents-filter-status" class="form-input" style="max-width: 200px;">
                                <option value="">جميع الحالات</option>
                                <option value="مفتوح">مفتوح</option>
                                <option value="قيد التحقيق">قيد التحقيق</option>
                                <option value="مغلق">مغلق</option>
                            </select>
                        </div>
                    </div>
                </div>
                <div class="card-body">
                    <div id="incidents-table-container">
                        <div class="empty-state">
                            <i class="fas fa-spinner fa-spin text-4xl text-gray-300 mb-4"></i>
                            <p class="text-gray-500">جاري التحميل...</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    async renderAnalysisTab() {
        // Get analysis settings from backend or use defaults
        const analysisSettings = await this.getAnalysisSettings();
        
        return `
            <div class="space-y-6">
                <div class="content-card">
                    <div class="card-header">
                        <div class="flex items-center justify-between">
                            <h2 class="card-title">
                                <i class="fas fa-chart-line ml-2"></i>
                                تحليل الحوادث
                            </h2>
                            ${this.isAdmin() ? `
                                <button id="edit-analysis-settings-btn" class="btn-secondary">
                                    <i class="fas fa-cog ml-2"></i>
                                    إعدادات التحليل
                                </button>
                            ` : ''}
                        </div>
                    </div>
                    <div class="card-body">
                        <div id="incident-analysis-content">
                            ${this.renderAnalysisContent(analysisSettings)}
                        </div>
                    </div>
                </div>
            </div>
        `;
    },
    
    /**
     * عرض تبويب سجل الحوادث
     */
    async renderRegistryTab() {
        try {
            return this.renderRegistryContent();
        } catch (error) {
            Utils.safeError('خطأ في عرض تبويب السجل:', error);
            return `
                <div class="content-card">
                    <div class="card-body">
                        <div class="text-center py-8">
                            <i class="fas fa-exclamation-triangle text-4xl text-red-500 mb-4"></i>
                            <h2 class="text-xl font-bold text-gray-800 mb-2">حدث خطأ في تحميل سجل الحوادث</h2>
                            <p class="text-gray-600">${error.message || 'خطأ غير معروف'}</p>
                        </div>
                    </div>
                </div>
            `;
        }
    },
    
    /**
     * عرض محتوى سجل الحوادث
     */
    renderRegistryContent() {
        const totalCount = this.registryData.length;
        const openCount = this.registryData.filter(r => r.status === 'مفتوح').length;
        const closedCount = this.registryData.filter(r => r.status === 'مغلق').length;
        
        return `
            <!-- أزرار التصدير والإدخال -->
            <div class="flex justify-between items-center gap-2 mb-4">
                <button id="incidents-registry-add-manual" class="btn-success">
                    <i class="fas fa-plus-circle ml-2"></i>
                    إضافة حادث / Add Incident
                </button>
                <div class="flex gap-2">
                    <button id="incidents-registry-export-excel" class="btn-secondary">
                        <i class="fas fa-file-excel ml-2"></i>
                        تصدير Excel
                    </button>
                    <button id="incidents-registry-export-pdf" class="btn-primary">
                        <i class="fas fa-file-pdf ml-2"></i>
                        تصدير PDF
                    </button>
                </div>
            </div>
            
            <!-- بطاقات الإحصائيات -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div class="kpi-card kpi-info">
                    <div class="kpi-icon"><i class="fas fa-list-ol"></i></div>
                    <div class="kpi-content">
                        <h3 class="kpi-label">إجمالي السجلات</h3>
                        <p class="kpi-value">${totalCount}</p>
                    </div>
                </div>
                <div class="kpi-card kpi-primary">
                    <div class="kpi-icon"><i class="fas fa-folder-open"></i></div>
                    <div class="kpi-content">
                        <h3 class="kpi-label">حوادث مفتوحة</h3>
                        <p class="kpi-value">${openCount}</p>
                    </div>
                </div>
                <div class="kpi-card kpi-success">
                    <div class="kpi-icon"><i class="fas fa-check-circle"></i></div>
                    <div class="kpi-content">
                        <h3 class="kpi-label">حوادث مغلقة</h3>
                        <p class="kpi-value">${closedCount}</p>
                    </div>
                </div>
            </div>
            
            <!-- فلاتر البحث -->
            <div class="content-card mb-4">
                <div class="card-body">
                    <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-search ml-2"></i>بحث
                            </label>
                            <input type="text" id="incidents-registry-search" class="form-input" placeholder="ابحث برقم السجل أو اسم الموظف...">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-filter ml-2"></i>الحالة
                            </label>
                            <select id="incidents-registry-filter-status" class="form-input">
                                <option value="">جميع الحالات</option>
                                <option value="مفتوح">مفتوح</option>
                                <option value="مغلق">مغلق</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-calendar ml-2"></i>من تاريخ
                            </label>
                            <input type="date" id="incidents-registry-filter-date-from" class="form-input">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-calendar ml-2"></i>إلى تاريخ
                            </label>
                            <input type="date" id="incidents-registry-filter-date-to" class="form-input">
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- جدول السجل -->
            <div class="content-card">
                <div class="card-header">
                    <h2 class="card-title">
                        <i class="fas fa-table ml-2"></i>
                        جدول سجل الحوادث (${totalCount} سجل)
                    </h2>
                </div>
                <div class="card-body">
                    <div class="table-responsive">
                        ${this.renderRegistryTable()}
                    </div>
                </div>
            </div>
        `;
    },
    
    /**
     * عرض جدول السجل
     */
    renderRegistryTable() {
        if (this.registryData.length === 0) {
            return `
                <div class="empty-state">
                    <i class="fas fa-clipboard-list text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">لا توجد سجلات حتى الآن</p>
                    <p class="text-sm text-gray-400 mt-2">سيتم إضافة السجلات تلقائياً عند إنشاء حوادث جديدة</p>
                </div>
            `;
        }
        
        const sortedData = [...this.registryData].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        
        const formatDate = (dateStr) => {
            if (!dateStr) return '-';
            try {
                const date = new Date(dateStr);
                return date.toLocaleDateString('ar-SA');
            } catch {
                return '-';
            }
        };
        
        let tableHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>مسلسل</th>
                        <th>المصنع</th>
                        <th>مكان الحادث</th>
                        <th>تاريخ الحادث</th>
                        <th>يوم الحادث</th>
                        <th>وقت الحادث</th>
                        <th>الوردية</th>
                        <th>كود الموظف</th>
                        <th>اسم الموظف</th>
                        <th>الوظيفة</th>
                        <th>الإدارة / القسم</th>
                        <th>تفاصيل الحادث</th>
                        <th>الجزء المصاب</th>
                        <th>المعدة المتسببة</th>
                        <th>إجمالي أيام الإجازة</th>
                        <th>الإجراءات</th>
                    </tr>
                </thead>
                <tbody>
        `;
        
        sortedData.forEach(entry => {
            const statusClass = entry.status === 'مفتوح' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800';
            
            tableHTML += `
                <tr>
                    <td>${entry.sequentialNumber || '-'}</td>
                    <td>${Utils.escapeHTML(entry.factory || '-')}</td>
                    <td>${Utils.escapeHTML(entry.incidentLocation || '-')}</td>
                    <td>${formatDate(entry.incidentDate)}</td>
                    <td>${Utils.escapeHTML(entry.incidentDay || '-')}</td>
                    <td>${Utils.escapeHTML(entry.incidentTime || '-')}</td>
                    <td>${Utils.escapeHTML(entry.shift || '-')}</td>
                    <td>${Utils.escapeHTML(entry.employeeCode || '-')}</td>
                    <td>${Utils.escapeHTML(entry.employeeName || '-')}</td>
                    <td>${Utils.escapeHTML(entry.employeeJob || '-')}</td>
                    <td>${Utils.escapeHTML(entry.employeeDepartment || '-')}</td>
                    <td>${Utils.escapeHTML((entry.incidentDetails || '-').substring(0, 50))}${(entry.incidentDetails || '').length > 50 ? '...' : ''}</td>
                    <td>${Utils.escapeHTML(entry.injuredPart || '-')}</td>
                    <td>${Utils.escapeHTML(entry.equipmentCause || '-')}</td>
                    <td>${entry.totalLeaveDays || 0} يوم</td>
                    <td>
                        <div class="flex items-center gap-2">
                            <button onclick="Incidents.viewRegistryEntry('${entry.id}')" class="btn-icon btn-icon-info" title="عرض التفاصيل">
                                <i class="fas fa-eye"></i>
                            </button>
                            ${entry.incidentId ? `
                                <button onclick="Incidents.viewIncident('${entry.incidentId}')" class="btn-icon btn-icon-primary" title="عرض الحادث">
                                    <i class="fas fa-exclamation-triangle"></i>
                                </button>
                            ` : ''}
                        </div>
                    </td>
                </tr>
            `;
        });
        
        tableHTML += `
                </tbody>
            </table>
        `;
        
        return tableHTML;
    },
    
    /**
     * عرض تفاصيل سجل
     */
    viewRegistryEntry(entryId) {
        const entry = this.registryData.find(r => r.id === entryId);
        if (!entry) {
            Notification.error('السجل غير موجود');
            return;
        }
        
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل سجل الحادث #${entry.sequentialNumber}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="grid grid-cols-2 gap-4">
                        <div><strong>المسلسل:</strong> ${entry.sequentialNumber}</div>
                        <div><strong>المصنع:</strong> ${Utils.escapeHTML(entry.factory || '-')}</div>
                        <div><strong>مكان الحادث:</strong> ${Utils.escapeHTML(entry.incidentLocation || '-')}</div>
                        <div><strong>تاريخ الحادث:</strong> ${entry.incidentDate ? new Date(entry.incidentDate).toLocaleDateString('ar-SA') : '-'}</div>
                        <div><strong>يوم الحادث:</strong> ${Utils.escapeHTML(entry.incidentDay || '-')}</div>
                        <div><strong>وقت الحادث:</strong> ${Utils.escapeHTML(entry.incidentTime || '-')}</div>
                        <div><strong>الوردية:</strong> ${Utils.escapeHTML(entry.shift || '-')}</div>
                        <div><strong>كود الموظف:</strong> ${Utils.escapeHTML(entry.employeeCode || '-')}</div>
                        <div><strong>اسم الموظف:</strong> ${Utils.escapeHTML(entry.employeeName || '-')}</div>
                        <div><strong>الوظيفة:</strong> ${Utils.escapeHTML(entry.employeeJob || '-')}</div>
                        <div><strong>الإدارة / القسم:</strong> ${Utils.escapeHTML(entry.employeeDepartment || '-')}</div>
                        <div class="col-span-2"><strong>تفاصيل الحادث:</strong> ${Utils.escapeHTML(entry.incidentDetails || '-')}</div>
                        <div><strong>الجزء المصاب:</strong> ${Utils.escapeHTML(entry.injuredPart || '-')}</div>
                        <div><strong>المعدة المتسببة:</strong> ${Utils.escapeHTML(entry.equipmentCause || '-')}</div>
                        <div><strong>تاريخ بداية الإجازة:</strong> ${entry.leaveStartDate ? new Date(entry.leaveStartDate + 'T00:00:00').toLocaleDateString('ar-SA') : '-'}</div>
                        <div><strong>تاريخ العودة للعمل:</strong> ${entry.returnToWorkDate ? new Date(entry.returnToWorkDate + 'T00:00:00').toLocaleDateString('ar-SA') : '-'}</div>
                        <div><strong>إجمالي أيام الإجازة:</strong> ${entry.totalLeaveDays || 0} يوم</div>
                        <div><strong>الحالة:</strong> <span class="badge badge-${entry.status === 'مفتوح' ? 'primary' : 'success'}">${entry.status}</span></div>
                    </div>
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
    
    /**
     * عرض نموذج الإدخال اليدوي
     */
    showManualEntryForm() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px; max-height: 90vh; overflow-y: auto;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-plus-circle ml-2"></i>
                        إضافة حادث يدوي / Add Incident
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="incident-registry-manual-form" class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-hashtag ml-2"></i>
                                    المسلسل التلقائي
                                </label>
                                <input type="text" id="manual-sequential-number" class="form-input" readonly style="background-color: #f3f4f6; font-weight: bold;" value="${this.generateRegistrySequentialNumber()}">
                                <p class="text-xs text-gray-500 mt-1">يتم توليده تلقائياً</p>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    المصنع *
                                </label>
                                <select id="manual-factory" class="form-input" required>
                                    <option value="">اختر المصنع</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    مكان الحادث بالمصنع *
                                </label>
                                <select id="manual-incident-location" class="form-input" required>
                                    <option value="">اختر المكان</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    تاريخ الحادث *
                                </label>
                                <input type="date" id="manual-incident-date" class="form-input" required value="${new Date().toISOString().split('T')[0]}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-calendar-day ml-2"></i>
                                    يوم الحادث
                                </label>
                                <input type="text" id="manual-incident-day" class="form-input" readonly style="background-color: #f3f4f6; font-weight: bold;">
                                <p class="text-xs text-gray-500 mt-1">يتم حسابه تلقائياً من التاريخ</p>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    وقت الحادث *
                                </label>
                                <input type="time" id="manual-incident-time" class="form-input" required>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    الوردية *
                                </label>
                                <select id="manual-shift" class="form-input" required>
                                    <option value="">اختر الوردية</option>
                                    <option value="أولى">أولى</option>
                                    <option value="ثانية">ثانية</option>
                                    <option value="ثالثة">ثالثة</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    كود الموظف *
                                </label>
                                <input type="text" id="manual-employee-code" class="form-input" required placeholder="أدخل كود الموظف" autocomplete="off">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    اسم الموظف *
                                </label>
                                <input type="text" id="manual-employee-name" class="form-input" required readonly style="background-color: #f3f4f6;">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    الوظيفة
                                </label>
                                <input type="text" id="manual-employee-job" class="form-input" readonly style="background-color: #f3f4f6;">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    الإدارة / القسم
                                </label>
                                <input type="text" id="manual-employee-department" class="form-input" readonly style="background-color: #f3f4f6;">
                            </div>
                            <div class="col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    تفاصيل الحادث *
                                </label>
                                <textarea id="manual-incident-details" class="form-input" rows="3" required placeholder="وصف تفصيلي للحادث"></textarea>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    الجزء المصاب
                                </label>
                                <input type="text" id="manual-injured-part" class="form-input" placeholder="مثال: اليد اليمنى">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    المعدة المتسببة في الإصابة
                                </label>
                                <input type="text" id="manual-equipment-cause" class="form-input" placeholder="مثال: آلة القطع">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-calendar-alt ml-2"></i>
                                    تاريخ بداية الإجازة *
                                </label>
                                <input type="date" id="manual-leave-start-date" class="form-input" required>
                                <p class="text-xs text-gray-500 mt-1">يتم تعبئته تلقائياً من تاريخ الحادث</p>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-calendar-check ml-2"></i>
                                    تاريخ العودة للعمل *
                                </label>
                                <input type="date" id="manual-return-to-work-date" class="form-input" required>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-calendar-check ml-2"></i>
                                    إجمالي أيام الإجازة
                                </label>
                                <input type="text" id="manual-total-leave-days" class="form-input" readonly style="background-color: #f3f4f6; font-weight: bold; font-size: 1.1rem;" value="0 يوم">
                                <p class="text-xs text-gray-500 mt-1">يتم حسابه تلقائياً من تاريخ بداية الإجازة حتى تاريخ العودة</p>
                            </div>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                    <button type="button" class="btn-primary" onclick="Incidents.submitManualEntry()">
                        <i class="fas fa-save ml-2"></i>
                        حفظ
                    </button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // ملء قوائم المصانع والأماكن
        this.populateManualFormOptions(modal);
        
        // ربط البحث عن الموظف
        const employeeCodeInput = modal.querySelector('#manual-employee-code');
        if (employeeCodeInput) {
            employeeCodeInput.addEventListener('blur', () => {
                this.loadEmployeeDataForManual(modal);
            });
            // إضافة مستمع للبحث أثناء الكتابة
            employeeCodeInput.addEventListener('input', () => {
                if (employeeCodeInput.value.trim().length >= 3) {
                    this.loadEmployeeDataForManual(modal);
                }
            });
        }
        
        // ربط تغيير المصنع لتحديث الأماكن
        const factorySelect = modal.querySelector('#manual-factory');
        if (factorySelect) {
            factorySelect.addEventListener('change', () => {
                this.updateManualFormPlaces(modal);
            });
        }
        
        // ربط تغيير التاريخ لحساب يوم الحادث تلقائياً
        const dateInput = modal.querySelector('#manual-incident-date');
        const dayInput = modal.querySelector('#manual-incident-day');
        if (dateInput && dayInput) {
            // حساب اليوم عند فتح النموذج
            const updateDay = () => {
                if (dateInput.value) {
                    try {
                        const date = new Date(dateInput.value + 'T00:00:00');
                        if (!isNaN(date.getTime())) {
                            const dayName = this.getDayName(date);
                            dayInput.value = dayName;
                        }
                    } catch (e) {
                        dayInput.value = '';
                    }
                } else {
                    dayInput.value = '';
                }
            };
            
            dateInput.addEventListener('change', updateDay);
            // حساب اليوم عند فتح النموذج
            setTimeout(updateDay, 100);
        }
        
        // ربط تغيير الوقت لحساب الوردية تلقائياً
        const timeInput = modal.querySelector('#manual-incident-time');
        const shiftSelect = modal.querySelector('#manual-shift');
        const leaveStartDateInput = modal.querySelector('#manual-leave-start-date');
        const returnToWorkDateInput = modal.querySelector('#manual-return-to-work-date');
        const totalLeaveDaysInput = modal.querySelector('#manual-total-leave-days');
        
        // دالة حساب إجمالي أيام الإجازة من تاريخ البدء حتى تاريخ العودة
        const updateTotalLeaveDays = () => {
            if (leaveStartDateInput && returnToWorkDateInput && totalLeaveDaysInput) {
                const startDate = leaveStartDateInput.value;
                const returnDate = returnToWorkDateInput.value;
                
                if (startDate && returnDate) {
                    try {
                        const start = new Date(startDate);
                        const end = new Date(returnDate);
                        
                        if (end >= start) {
                            // حساب الفرق بالأيام (شامل تاريخ البدء وتاريخ العودة)
                            const diffTime = end - start;
                            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
                            totalLeaveDaysInput.value = `${diffDays} يوم`;
                        } else {
                            totalLeaveDaysInput.value = '0 يوم';
                        }
                    } catch (e) {
                        totalLeaveDaysInput.value = '0 يوم';
                    }
                } else {
                    totalLeaveDaysInput.value = '0 يوم';
                }
            }
        };
        
        // تعيين تاريخ بداية الإجازة من تاريخ الحادث عند تغيير تاريخ الحادث
        if (dateInput && leaveStartDateInput) {
            const updateLeaveStartDate = () => {
                if (dateInput.value) {
                    leaveStartDateInput.value = dateInput.value;
                    // تحديث حساب أيام الإجازة
                    updateTotalLeaveDays();
                }
            };
            
            dateInput.addEventListener('change', updateLeaveStartDate);
            // تعيين القيمة عند فتح النموذج
            setTimeout(updateLeaveStartDate, 100);
        }
        
        // تحديث حساب أيام الإجازة عند تغيير التواريخ
        if (leaveStartDateInput) {
            leaveStartDateInput.addEventListener('change', updateTotalLeaveDays);
        }
        
        if (returnToWorkDateInput) {
            returnToWorkDateInput.addEventListener('change', updateTotalLeaveDays);
        }
        
        if (timeInput && shiftSelect) {
            timeInput.addEventListener('change', () => {
                if (timeInput.value) {
                    const shift = this.determineShift(timeInput.value);
                    shiftSelect.value = shift;
                }
            });
        }
        
        // تحديث حساب أيام الإجازة عند فتح النموذج
        setTimeout(updateTotalLeaveDays, 150);
        
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },
    
    /**
     * ملء خيارات النموذج اليدوي
     */
    populateManualFormOptions(modal) {
        const factorySelect = modal.querySelector('#manual-factory');
        const locationSelect = modal.querySelector('#manual-incident-location');
        
        if (!factorySelect || !locationSelect) return;
        
        // الحصول على قائمة المصانع
        const sites = this.getSiteOptions();
        sites.forEach(site => {
            const option = document.createElement('option');
            option.value = site.id;
            option.textContent = site.name;
            factorySelect.appendChild(option);
        });
    },
    
    /**
     * تحديث قائمة الأماكن عند تغيير المصنع
     */
    updateManualFormPlaces(modal) {
        const factorySelect = modal.querySelector('#manual-factory');
        const locationSelect = modal.querySelector('#manual-incident-location');
        
        if (!factorySelect || !locationSelect) return;
        
        const siteId = factorySelect.value;
        locationSelect.innerHTML = '<option value="">اختر المكان</option>';
        
        if (siteId) {
            const places = this.getPlaceOptions(siteId);
            places.forEach(place => {
                const option = document.createElement('option');
                option.value = place.id;
                option.textContent = place.name;
                locationSelect.appendChild(option);
            });
        }
    },
    
    /**
     * تحميل بيانات الموظف في النموذج اليدوي
     */
    loadEmployeeDataForManual(modal) {
        const codeInput = modal.querySelector('#manual-employee-code');
        const nameInput = modal.querySelector('#manual-employee-name');
        const jobInput = modal.querySelector('#manual-employee-job');
        const deptInput = modal.querySelector('#manual-employee-department');
        
        if (!codeInput || !nameInput) return;
        
        const employeeCode = codeInput.value.trim();
        if (!employeeCode) {
            nameInput.value = '';
            if (jobInput) jobInput.value = '';
            if (deptInput) deptInput.value = '';
            return;
        }
        
        const employee = this.getEmployeeByCode(employeeCode);
        if (employee) {
            nameInput.value = employee.name || employee.fullName || '';
            // البحث عن الوظيفة في حقول مختلفة
            if (jobInput) {
                jobInput.value = employee.job || 
                                 employee.position || 
                                 employee.jobTitle || 
                                 employee.title || 
                                 '';
            }
            // البحث عن القسم في حقول مختلفة
            if (deptInput) {
                deptInput.value = employee.department || 
                                  employee.section || 
                                  employee.division || 
                                  '';
            }
        } else {
            nameInput.value = '';
            if (jobInput) jobInput.value = '';
            if (deptInput) deptInput.value = '';
            // إزالة الإشعار عند الكتابة (يظهر فقط عند blur)
            if (document.activeElement !== codeInput) {
                Notification.warning('لم يتم العثور على موظف بهذا الكود');
            }
        }
    },
    
    /**
     * حفظ الإدخال اليدوي
     */
    async submitManualEntry() {
        const modal = document.querySelector('.modal-overlay');
        if (!modal) return;
        
        const form = modal.querySelector('#incident-registry-manual-form');
        if (!form) return;
        
        const factorySelect = modal.querySelector('#manual-factory');
        const locationSelect = modal.querySelector('#manual-incident-location');
        const dateInput = modal.querySelector('#manual-incident-date');
        const timeInput = modal.querySelector('#manual-incident-time');
        const shiftSelect = modal.querySelector('#manual-shift');
        const employeeCodeInput = modal.querySelector('#manual-employee-code');
        const employeeNameInput = modal.querySelector('#manual-employee-name');
        const employeeJobInput = modal.querySelector('#manual-employee-job');
        const employeeDeptInput = modal.querySelector('#manual-employee-department');
        const detailsInput = modal.querySelector('#manual-incident-details');
        const injuredPartInput = modal.querySelector('#manual-injured-part');
        const equipmentCauseInput = modal.querySelector('#manual-equipment-cause');
        const leaveStartDateInput = modal.querySelector('#manual-leave-start-date');
        const returnToWorkDateInput = modal.querySelector('#manual-return-to-work-date');
        
        // التحقق من الحقول المطلوبة
        if (!factorySelect.value || !locationSelect.value || !dateInput.value || !timeInput.value || 
            !shiftSelect.value || !employeeCodeInput.value || !employeeNameInput.value || !detailsInput.value ||
            !leaveStartDateInput.value || !returnToWorkDateInput.value) {
            Notification.error('يرجى ملء جميع الحقول المطلوبة');
            return;
        }
        
        // التحقق من أن تاريخ العودة للعمل بعد تاريخ بداية الإجازة
        if (returnToWorkDateInput.value && leaveStartDateInput.value) {
            const startDate = new Date(leaveStartDateInput.value);
            const returnDate = new Date(returnToWorkDateInput.value);
            if (returnDate < startDate) {
                Notification.error('تاريخ العودة للعمل يجب أن يكون بعد تاريخ بداية الإجازة');
                return;
            }
        }
        
        // إنشاء سجل جديد
        const sequentialNumberInput = modal.querySelector('#manual-sequential-number');
        const sequentialNumber = sequentialNumberInput ? parseInt(sequentialNumberInput.value) || this.generateRegistrySequentialNumber() : this.generateRegistrySequentialNumber();
        const factoryName = factorySelect.options[factorySelect.selectedIndex]?.text || factorySelect.value;
        const locationName = locationSelect.options[locationSelect.selectedIndex]?.text || locationSelect.value;
        const incidentDateTime = new Date(dateInput.value + 'T' + timeInput.value);
        const dayInput = modal.querySelector('#manual-incident-day');
        const incidentDay = dayInput?.value || this.getDayName(incidentDateTime);
        
        // حساب إجمالي أيام الإجازة من تاريخ بداية الإجازة حتى تاريخ العودة للعمل
        const totalLeaveDays = this.calculateTotalLeaveDays(leaveStartDateInput.value, returnToWorkDateInput.value);
        
        const entry = {
            id: Utils.generateId('INCR'),
            sequentialNumber: sequentialNumber,
            incidentId: null, // لا يوجد حادث مرتبط
            factory: factoryName,
            incidentLocation: locationName,
            incidentDate: incidentDateTime.toISOString(),
            incidentDay: incidentDay,
            incidentTime: timeInput.value,
            shift: shiftSelect.value,
            employeeCode: employeeCodeInput.value.trim(),
            employeeName: employeeNameInput.value.trim(),
            employeeJob: employeeJobInput?.value.trim() || '',
            employeeDepartment: employeeDeptInput?.value.trim() || '',
            incidentDetails: detailsInput.value.trim(),
            injuredPart: injuredPartInput?.value.trim() || 'غير محدد',
            equipmentCause: equipmentCauseInput?.value.trim() || 'غير محدد',
            leaveStartDate: leaveStartDateInput.value,
            returnToWorkDate: returnToWorkDateInput.value,
            totalLeaveDays: totalLeaveDays,
            status: 'مفتوح',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        Loading.show('جاري الحفظ...');
        try {
            this.registryData.push(entry);
            await this.saveRegistryData();
            
            Loading.hide();
            Notification.success('تم إضافة الحادث بنجاح');
            modal.remove();
            
            // تحديث عرض السجل إذا كان مفتوحاً
            if (this.currentTab === 'registry') {
                const contentContainer = document.getElementById('incidents-tab-content');
                if (contentContainer) {
                    contentContainer.innerHTML = await this.renderRegistryTab();
                    this.setupEventListeners();
                }
            }
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ أثناء الحفظ: ' + error.message);
            Utils.safeError('خطأ في حفظ الإدخال اليدوي:', error);
        }
    },
    
    /**
     * تطبيق فلاتر السجل
     */
    applyRegistryFilters() {
        const searchTerm = document.getElementById('incidents-registry-search')?.value.toLowerCase() || '';
        const statusFilter = document.getElementById('incidents-registry-filter-status')?.value || '';
        const dateFrom = document.getElementById('incidents-registry-filter-date-from')?.value || '';
        const dateTo = document.getElementById('incidents-registry-filter-date-to')?.value || '';
        
        let filtered = [...this.registryData];
        
        if (searchTerm) {
            filtered = filtered.filter(entry =>
                (entry.sequentialNumber?.toString().includes(searchTerm)) ||
                (entry.employeeName?.toLowerCase().includes(searchTerm)) ||
                (entry.employeeCode?.toLowerCase().includes(searchTerm)) ||
                (entry.factory?.toLowerCase().includes(searchTerm)) ||
                (entry.incidentLocation?.toLowerCase().includes(searchTerm))
            );
        }
        
        if (statusFilter) {
            filtered = filtered.filter(entry => entry.status === statusFilter);
        }
        
        if (dateFrom) {
            filtered = filtered.filter(entry => {
                if (!entry.incidentDate) return false;
                const entryDate = new Date(entry.incidentDate).toISOString().split('T')[0];
                return entryDate >= dateFrom;
            });
        }
        
        if (dateTo) {
            filtered = filtered.filter(entry => {
                if (!entry.incidentDate) return false;
                const entryDate = new Date(entry.incidentDate).toISOString().split('T')[0];
                return entryDate <= dateTo;
            });
        }
        
        // تحديث الجدول
        this.renderFilteredRegistryTable(filtered);
    },
    
    /**
     * عرض جدول السجل المفلتر
     */
    renderFilteredRegistryTable(filteredData) {
        const tableContainer = document.querySelector('#incidents-tab-content .table-responsive');
        if (!tableContainer) return;
        
        if (filteredData.length === 0) {
            tableContainer.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-search text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">لا توجد نتائج للبحث</p>
                </div>
            `;
            return;
        }
        
        const formatDate = (dateStr) => {
            if (!dateStr) return '-';
            try {
                const date = new Date(dateStr);
                return date.toLocaleDateString('ar-SA');
            } catch {
                return '-';
            }
        };
        
        let tableHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>مسلسل</th>
                        <th>المصنع</th>
                        <th>مكان الحادث</th>
                        <th>تاريخ الحادث</th>
                        <th>يوم الحادث</th>
                        <th>وقت الحادث</th>
                        <th>الوردية</th>
                        <th>كود الموظف</th>
                        <th>اسم الموظف</th>
                        <th>الوظيفة</th>
                        <th>الإدارة / القسم</th>
                        <th>تفاصيل الحادث</th>
                        <th>الجزء المصاب</th>
                        <th>المعدة المتسببة</th>
                        <th>إجمالي أيام الإجازة</th>
                        <th>الإجراءات</th>
                    </tr>
                </thead>
                <tbody>
        `;
        
        filteredData.forEach(entry => {
            tableHTML += `
                <tr>
                    <td>${entry.sequentialNumber || '-'}</td>
                    <td>${Utils.escapeHTML(entry.factory || '-')}</td>
                    <td>${Utils.escapeHTML(entry.incidentLocation || '-')}</td>
                    <td>${formatDate(entry.incidentDate)}</td>
                    <td>${Utils.escapeHTML(entry.incidentDay || '-')}</td>
                    <td>${Utils.escapeHTML(entry.incidentTime || '-')}</td>
                    <td>${Utils.escapeHTML(entry.shift || '-')}</td>
                    <td>${Utils.escapeHTML(entry.employeeCode || '-')}</td>
                    <td>${Utils.escapeHTML(entry.employeeName || '-')}</td>
                    <td>${Utils.escapeHTML(entry.employeeJob || '-')}</td>
                    <td>${Utils.escapeHTML(entry.employeeDepartment || '-')}</td>
                    <td>${Utils.escapeHTML((entry.incidentDetails || '-').substring(0, 50))}${(entry.incidentDetails || '').length > 50 ? '...' : ''}</td>
                    <td>${Utils.escapeHTML(entry.injuredPart || '-')}</td>
                    <td>${Utils.escapeHTML(entry.equipmentCause || '-')}</td>
                    <td>${entry.totalLeaveDays || 0} يوم</td>
                    <td>
                        <div class="flex items-center gap-2">
                            <button onclick="Incidents.viewRegistryEntry('${entry.id}')" class="btn-icon btn-icon-info" title="عرض التفاصيل">
                                <i class="fas fa-eye"></i>
                            </button>
                            ${entry.incidentId ? `
                                <button onclick="Incidents.viewIncident('${entry.incidentId}')" class="btn-icon btn-icon-primary" title="عرض الحادث">
                                    <i class="fas fa-exclamation-triangle"></i>
                                </button>
                            ` : ''}
                        </div>
                    </td>
                </tr>
            `;
        });
        
        tableHTML += `
                </tbody>
            </table>
        `;
        
        tableContainer.innerHTML = tableHTML;
    },
    
    /**
     * تصدير السجل إلى Excel
     */
    exportRegistryToExcel() {
        try {
            const data = this.registryData;
            if (data.length === 0) {
                Notification.warning('لا توجد بيانات للتصدير');
                return;
            }
            
            let csvContent = '\ufeff'; // BOM for UTF-8
            csvContent += 'مسلسل,المصنع,مكان الحادث,تاريخ الحادث,يوم الحادث,وقت الحادث,الوردية,كود الموظف,اسم الموظف,الوظيفة,الإدارة / القسم,تفاصيل الحادث,الجزء المصاب,المعدة المتسببة,إجمالي أيام الإجازة\n';
            
            data.forEach(entry => {
                const row = [
                    entry.sequentialNumber || '',
                    entry.factory || '',
                    entry.incidentLocation || '',
                    entry.incidentDate ? new Date(entry.incidentDate).toLocaleDateString('ar-SA') : '',
                    entry.incidentDay || '',
                    entry.incidentTime || '',
                    entry.shift || '',
                    entry.employeeCode || '',
                    entry.employeeName || '',
                    entry.employeeJob || '',
                    entry.employeeDepartment || '',
                    (entry.incidentDetails || '').replace(/,/g, ';'),
                    entry.injuredPart || '',
                    entry.equipmentCause || '',
                    entry.totalLeaveDays || 0
                ];
                csvContent += row.join(',') + '\n';
            });
            
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `سجل_الحوادث_${new Date().toISOString().split('T')[0]}.csv`;
            document.body.appendChild(link);
            link.click();
            setTimeout(() => {
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
            }, 0);
            
            Notification.success('تم تصدير السجل بنجاح');
        } catch (error) {
            Notification.error('حدث خطأ أثناء التصدير: ' + error.message);
            Utils.safeError('خطأ في تصدير السجل:', error);
        }
    },
    
    /**
     * تصدير السجل إلى PDF
     */
    exportRegistryToPDF() {
        try {
            const data = this.registryData;
            if (data.length === 0) {
                Notification.warning('لا توجد بيانات للتصدير');
                return;
            }
            
            // استخدام نفس آلية تصدير PDF للحوادث
            const content = this.buildRegistryPDFContent(data);
            const htmlContent = `
                <html>
                    <head>
                        <meta charset="UTF-8">
                        <style>
                            body { font-family: 'Tahoma', Arial, sans-serif; direction: rtl; text-align: right; padding: 20px; }
                            table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 12px; }
                            th, td { border: 1px solid #ddd; padding: 8px; text-align: right; }
                            th { background-color: #f2f2f2; font-weight: bold; }
                            tr:nth-child(even) { background-color: #f9f9f9; }
                        </style>
                    </head>
                    <body>
                        <h1>سجل الحوادث</h1>
                        <p>تاريخ التصدير: ${new Date().toLocaleDateString('ar-SA')}</p>
                        ${content}
                    </body>
                </html>
            `;
            
            const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const printWindow = window.open(url, '_blank');
            
            if (printWindow) {
                printWindow.onload = () => {
                    setTimeout(() => {
                        printWindow.print();
                        setTimeout(() => {
                            URL.revokeObjectURL(url);
                            Notification.success('تم تجهيز التقرير للطباعة/الحفظ كـ PDF');
                        }, 500);
                    }, 300);
                };
            } else {
                Notification.error('تعذر فتح نافذة التصدير. يرجى السماح بالنوافذ المنبثقة.');
            }
        } catch (error) {
            Notification.error('حدث خطأ أثناء التصدير: ' + error.message);
            Utils.safeError('خطأ في تصدير السجل:', error);
        }
    },
    
    /**
     * بناء محتوى PDF للسجل
     */
    buildRegistryPDFContent(data) {
        const formatDate = (dateStr) => {
            if (!dateStr) return '-';
            try {
                return new Date(dateStr).toLocaleDateString('ar-SA');
            } catch {
                return '-';
            }
        };
        
        let tableRows = '';
        data.forEach(entry => {
            tableRows += `
                <tr>
                    <td>${entry.sequentialNumber || '-'}</td>
                    <td>${entry.factory || '-'}</td>
                    <td>${entry.incidentLocation || '-'}</td>
                    <td>${formatDate(entry.incidentDate)}</td>
                    <td>${entry.incidentDay || '-'}</td>
                    <td>${entry.incidentTime || '-'}</td>
                    <td>${entry.shift || '-'}</td>
                    <td>${entry.employeeCode || '-'}</td>
                    <td>${entry.employeeName || '-'}</td>
                    <td>${entry.employeeJob || '-'}</td>
                    <td>${entry.employeeDepartment || '-'}</td>
                    <td>${(entry.incidentDetails || '-').substring(0, 100)}</td>
                    <td>${entry.injuredPart || '-'}</td>
                    <td>${entry.equipmentCause || '-'}</td>
                    <td>${entry.totalLeaveDays || 0}</td>
                </tr>
            `;
        });
        
        return `
            <table>
                <thead>
                    <tr>
                        <th>مسلسل</th>
                        <th>المصنع</th>
                        <th>مكان الحادث</th>
                        <th>تاريخ الحادث</th>
                        <th>يوم الحادث</th>
                        <th>وقت الحادث</th>
                        <th>الوردية</th>
                        <th>كود الموظف</th>
                        <th>اسم الموظف</th>
                        <th>الوظيفة</th>
                        <th>الإدارة / القسم</th>
                        <th>تفاصيل الحادث</th>
                        <th>الجزء المصاب</th>
                        <th>المعدة المتسببة</th>
                        <th>إجمالي أيام الإجازة</th>
                    </tr>
                </thead>
                <tbody>
                    ${tableRows}
                </tbody>
            </table>
        `;
    },

    renderAnalysisContent(settings) {
        const analytics = this.buildThreeYearAnalytics();
        const { yearlyStats, totals, severityTotals } = analytics;
        
        // Render based on admin settings
        const enabledSections = settings?.enabledSections || ['summary', 'trends', 'severity', 'department'];
        
        let content = '';
        
        if (enabledSections.includes('summary')) {
            content += `
                <div class="mb-6">
                    <h3 class="text-lg font-semibold mb-4">ملخص عام</h3>
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div class="border border-gray-200 rounded-lg p-4">
                            <p class="text-sm text-gray-600 mb-2">إجمالي الحوادث</p>
                            <p class="text-2xl font-bold">${totals.totalIncidents}</p>
                        </div>
                        <div class="border border-gray-200 rounded-lg p-4">
                            <p class="text-sm text-gray-600 mb-2">معدل الإغلاق</p>
                            <p class="text-2xl font-bold text-green-600">${totals.closureRate.toFixed(1)}%</p>
                        </div>
                        <div class="border border-gray-200 rounded-lg p-4">
                            <p class="text-sm text-gray-600 mb-2">متوسط سنوي</p>
                            <p class="text-2xl font-bold">${totals.averagePerYear.toFixed(1)}</p>
                        </div>
                    </div>
                </div>
            `;
        }
        
        if (enabledSections.includes('trends')) {
            content += `
                <div class="mb-6">
                    <h3 class="text-lg font-semibold mb-4">الاتجاهات</h3>
                    <div class="table-wrapper">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>السنة</th>
                                    <th>عدد الحوادث</th>
                                    <th>الحوادث المغلقة</th>
                                    <th>معدل الإغلاق</th>
                                    <th>التغيير</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${yearlyStats.map((stat, index) => {
                                    const prevStat = yearlyStats[index + 1];
                                    const change = prevStat ? ((stat.total - prevStat.total) / prevStat.total * 100).toFixed(1) : '-';
                                    const changeClass = change !== '-' ? (change > 0 ? 'text-red-600' : 'text-green-600') : '';
                                    return `
                                        <tr>
                                            <td>${stat.year}</td>
                                            <td>${stat.total}</td>
                                            <td>${stat.closed}</td>
                                            <td>${stat.closureRate.toFixed(1)}%</td>
                                            <td class="${changeClass}">${change !== '-' ? (change > 0 ? '+' : '') + change + '%' : '-'}</td>
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        }
        
        if (enabledSections.includes('severity')) {
            content += `
                <div class="mb-6">
                    <h3 class="text-lg font-semibold mb-4">توزيع الحوادث حسب الشدة</h3>
                    <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div class="border border-red-200 rounded-lg p-4 bg-red-50">
                            <p class="text-sm text-red-700 mb-1">عالية</p>
                            <p class="text-2xl font-bold text-red-600">${severityTotals.high || 0}</p>
                        </div>
                        <div class="border border-yellow-200 rounded-lg p-4 bg-yellow-50">
                            <p class="text-sm text-yellow-700 mb-1">متوسطة</p>
                            <p class="text-2xl font-bold text-yellow-600">${severityTotals.medium || 0}</p>
                        </div>
                        <div class="border border-blue-200 rounded-lg p-4 bg-blue-50">
                            <p class="text-sm text-blue-700 mb-1">منخفضة</p>
                            <p class="text-2xl font-bold text-blue-600">${severityTotals.low || 0}</p>
                        </div>
                        <div class="border border-gray-200 rounded-lg p-4 bg-gray-50">
                            <p class="text-sm text-gray-700 mb-1">أخرى</p>
                            <p class="text-2xl font-bold text-gray-600">${severityTotals.other || 0}</p>
                        </div>
                    </div>
                </div>
            `;
        }
        
        if (enabledSections.includes('department')) {
            // Group by department
            const departmentStats = {};
            analytics.incidents.forEach(({ incident }) => {
                const dept = incident?.department || 'غير محدد';
                departmentStats[dept] = (departmentStats[dept] || 0) + 1;
            });
            
            const deptRows = Object.entries(departmentStats)
                .sort((a, b) => b[1] - a[1])
                .map(([dept, count]) => `
                    <tr>
                        <td>${Utils.escapeHTML(dept)}</td>
                        <td>${count}</td>
                        <td>${totals.totalIncidents > 0 ? ((count / totals.totalIncidents) * 100).toFixed(1) : '0.0'}%</td>
                    </tr>
                `).join('');
            
            content += `
                <div class="mb-6">
                    <h3 class="text-lg font-semibold mb-4">توزيع الحوادث حسب الإدارة</h3>
                    <div class="table-wrapper">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>الإدارة</th>
                                    <th>عدد الحوادث</th>
                                    <th>النسبة</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${deptRows || '<tr><td colspan="3" class="text-center text-gray-500">لا توجد بيانات</td></tr>'}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        }
        
        if (enabledSections.includes('location')) {
            // Group by location
            const locationStats = {};
            analytics.incidents.forEach(({ incident }) => {
                const loc = incident?.location || 'غير محدد';
                locationStats[loc] = (locationStats[loc] || 0) + 1;
            });
            
            const locRows = Object.entries(locationStats)
                .sort((a, b) => b[1] - a[1])
                .map(([loc, count]) => `
                    <tr>
                        <td>${Utils.escapeHTML(loc)}</td>
                        <td>${count}</td>
                        <td>${totals.totalIncidents > 0 ? ((count / totals.totalIncidents) * 100).toFixed(1) : '0.0'}%</td>
                    </tr>
                `).join('');
            
            content += `
                <div class="mb-6">
                    <h3 class="text-lg font-semibold mb-4">توزيع الحوادث حسب الموقع</h3>
                    <div class="table-wrapper">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>الموقع</th>
                                    <th>عدد الحوادث</th>
                                    <th>النسبة</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${locRows || '<tr><td colspan="3" class="text-center text-gray-500">لا توجد بيانات</td></tr>'}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        }
        
        return content || '<p class="text-gray-500 text-center py-8">لا توجد أقسام تحليل مفعلة حالياً.</p>';
    },

    async getAnalysisSettings() {
        try {
            if (typeof GoogleIntegration !== 'undefined' && GoogleIntegration.callAppsScript) {
                const result = await GoogleIntegration.callAppsScript('getIncidentAnalysisSettings');
                if (result && result.success) {
                    return result.data || {};
                }
            }
        } catch (error) {
            Utils.safeWarn('⚠️ خطأ في جلب إعدادات التحليل:', error);
        }
        
        // Fallback: try local storage
        try {
            const localSettings = localStorage.getItem('incident_analysis_settings');
            if (localSettings) {
                return JSON.parse(localSettings);
            }
        } catch (e) {
            // Ignore
        }
        
        // Default settings
        return {
            enabledSections: ['summary', 'trends', 'severity', 'department']
        };
    },

    isAdmin() {
        if (typeof Permissions !== 'undefined' && typeof Permissions.isCurrentUserAdmin === 'function') {
            return Permissions.isCurrentUserAdmin();
        }
        return (AppState.currentUser?.role || '').toLowerCase() === 'admin';
    },

    setupTabEventListeners(tabName) {
        if (tabName === 'incidents-list') {
            this.loadIncidentsList();
        } else if (tabName === 'analysis') {
            // Setup analysis tab event listeners
            const editSettingsBtn = document.getElementById('edit-analysis-settings-btn');
            if (editSettingsBtn) {
                editSettingsBtn.addEventListener('click', () => this.showAnalysisSettingsModal());
            }
        } else if (tabName === 'registry') {
            // Setup registry tab event listeners
            setTimeout(() => {
                const registryAddBtn = document.getElementById('incidents-registry-add-manual');
                if (registryAddBtn && !registryAddBtn.dataset.listenerAdded) {
                    registryAddBtn.addEventListener('click', () => this.showManualEntryForm());
                    registryAddBtn.dataset.listenerAdded = 'true';
                }
                
                const registrySearch = document.getElementById('incidents-registry-search');
                const registryFilterStatus = document.getElementById('incidents-registry-filter-status');
                const registryFilterDateFrom = document.getElementById('incidents-registry-filter-date-from');
                const registryFilterDateTo = document.getElementById('incidents-registry-filter-date-to');
                
                if (registrySearch && !registrySearch.dataset.listenerAdded) {
                    registrySearch.addEventListener('input', () => this.applyRegistryFilters());
                    registrySearch.dataset.listenerAdded = 'true';
                }
                if (registryFilterStatus && !registryFilterStatus.dataset.listenerAdded) {
                    registryFilterStatus.addEventListener('change', () => this.applyRegistryFilters());
                    registryFilterStatus.dataset.listenerAdded = 'true';
                }
                if (registryFilterDateFrom && !registryFilterDateFrom.dataset.listenerAdded) {
                    registryFilterDateFrom.addEventListener('change', () => this.applyRegistryFilters());
                    registryFilterDateFrom.dataset.listenerAdded = 'true';
                }
                if (registryFilterDateTo && !registryFilterDateTo.dataset.listenerAdded) {
                    registryFilterDateTo.addEventListener('change', () => this.applyRegistryFilters());
                    registryFilterDateTo.dataset.listenerAdded = 'true';
                }
                
                const registryExportExcel = document.getElementById('incidents-registry-export-excel');
                const registryExportPDF = document.getElementById('incidents-registry-export-pdf');
                if (registryExportExcel && !registryExportExcel.dataset.listenerAdded) {
                    registryExportExcel.addEventListener('click', () => this.exportRegistryToExcel());
                    registryExportExcel.dataset.listenerAdded = 'true';
                }
                if (registryExportPDF && !registryExportPDF.dataset.listenerAdded) {
                    registryExportPDF.addEventListener('click', () => this.exportRegistryToPDF());
                    registryExportPDF.dataset.listenerAdded = 'true';
                }
            }, 100);
        } else if (tabName === 'annual-log' || tabName === 'detailed-log') {
            // Setup export buttons for annual and detailed logs
            const previewBtn = document.getElementById('incidents-report-preview');
            if (previewBtn) {
                previewBtn.addEventListener('click', () => this.openReportPreview());
            }

            document.querySelectorAll('[data-incidents-export]').forEach((btn) => {
                const format = btn.getAttribute('data-incidents-export');
                btn.addEventListener('click', () => this.exportIncidentsReport(format));
            });
        }
    },

    async showAnalysisSettingsModal() {
        if (!this.isAdmin()) {
            Notification.error('ليس لديك صلاحية لتعديل إعدادات التحليل');
            return;
        }

        const currentSettings = await this.getAnalysisSettings();
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-cog ml-2"></i>
                        إعدادات تحليل الحوادث
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="analysis-settings-form" class="space-y-6">
                        <div>
                            <h3 class="text-base font-semibold text-gray-700 mb-4">الأقسام المعروضة</h3>
                            <p class="text-sm text-gray-600 mb-4">اختر الأقسام التي تريد عرضها في تبويب تحليل الحوادث:</p>
                            <div class="space-y-3">
                                <label class="flex items-center gap-3 cursor-pointer">
                                    <input type="checkbox" name="enabledSections" value="summary" 
                                        ${(currentSettings.enabledSections || []).includes('summary') ? 'checked' : ''}
                                        class="form-checkbox">
                                    <div>
                                        <span class="font-medium">ملخص عام</span>
                                        <p class="text-xs text-gray-500">عرض إجمالي الحوادث، معدل الإغلاق، والمتوسط السنوي</p>
                                    </div>
                                </label>
                                <label class="flex items-center gap-3 cursor-pointer">
                                    <input type="checkbox" name="enabledSections" value="trends" 
                                        ${(currentSettings.enabledSections || []).includes('trends') ? 'checked' : ''}
                                        class="form-checkbox">
                                    <div>
                                        <span class="font-medium">الاتجاهات</span>
                                        <p class="text-xs text-gray-500">عرض اتجاهات الحوادث على مر السنين</p>
                                    </div>
                                </label>
                                <label class="flex items-center gap-3 cursor-pointer">
                                    <input type="checkbox" name="enabledSections" value="severity" 
                                        ${(currentSettings.enabledSections || []).includes('severity') ? 'checked' : ''}
                                        class="form-checkbox">
                                    <div>
                                        <span class="font-medium">توزيع الشدة</span>
                                        <p class="text-xs text-gray-500">عرض توزيع الحوادث حسب الشدة (عالية، متوسطة، منخفضة)</p>
                                    </div>
                                </label>
                                <label class="flex items-center gap-3 cursor-pointer">
                                    <input type="checkbox" name="enabledSections" value="department" 
                                        ${(currentSettings.enabledSections || []).includes('department') ? 'checked' : ''}
                                        class="form-checkbox">
                                    <div>
                                        <span class="font-medium">توزيع الإدارات</span>
                                        <p class="text-xs text-gray-500">عرض توزيع الحوادث حسب الإدارة</p>
                                    </div>
                                </label>
                                <label class="flex items-center gap-3 cursor-pointer">
                                    <input type="checkbox" name="enabledSections" value="location" 
                                        ${(currentSettings.enabledSections || []).includes('location') ? 'checked' : ''}
                                        class="form-checkbox">
                                    <div>
                                        <span class="font-medium">توزيع المواقع</span>
                                        <p class="text-xs text-gray-500">عرض توزيع الحوادث حسب الموقع</p>
                                    </div>
                                </label>
                            </div>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                    <button class="btn-primary" onclick="Incidents.saveAnalysisSettings(); this.closest('.modal-overlay').remove();">
                        <i class="fas fa-save ml-2"></i>
                        حفظ الإعدادات
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async saveAnalysisSettings() {
        if (!this.isAdmin()) {
            Notification.error('ليس لديك صلاحية لتعديل إعدادات التحليل');
            return;
        }

        const form = document.getElementById('analysis-settings-form');
        if (!form) return;

        const checkboxes = form.querySelectorAll('input[name="enabledSections"]:checked');
        const enabledSections = Array.from(checkboxes).map(cb => cb.value);

        const settings = {
            enabledSections: enabledSections.length > 0 ? enabledSections : ['summary', 'trends', 'severity', 'department'],
            updatedAt: new Date().toISOString(),
            updatedBy: AppState.currentUser?.email || AppState.currentUser?.name || 'Unknown'
        };

        try {
            Loading.show();
            if (typeof GoogleIntegration !== 'undefined' && GoogleIntegration.callAppsScript) {
                const result = await GoogleIntegration.callAppsScript('saveIncidentAnalysisSettings', { settings });
                if (result && result.success) {
                    Notification.success('تم حفظ إعدادات التحليل بنجاح');
                    // Refresh analysis tab
                    if (this.currentTab === 'analysis') {
                        const contentContainer = document.getElementById('incidents-tab-content');
                        if (contentContainer) {
                            contentContainer.innerHTML = await this.renderTabContent('analysis');
                            this.setupTabEventListeners('analysis');
                        }
                    }
                } else {
                    Notification.error(result?.message || 'فشل حفظ الإعدادات');
                }
            } else {
                // Fallback: save to local storage
                localStorage.setItem('incident_analysis_settings', JSON.stringify(settings));
                Notification.success('تم حفظ الإعدادات محلياً');
                if (this.currentTab === 'analysis') {
                    const contentContainer = document.getElementById('incidents-tab-content');
                    if (contentContainer) {
                        contentContainer.innerHTML = await this.renderTabContent('analysis');
                        this.setupTabEventListeners('analysis');
                    }
                }
            }
            Loading.hide();
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في حفظ إعدادات التحليل:', error);
            Notification.error('حدث خطأ أثناء حفظ الإعدادات');
        }
    },

    renderAnalytics() {
        const analytics = this.buildThreeYearAnalytics();
        const { yearlyStats, totals, severityTotals } = analytics;
        const improvementInfo = this.formatImprovementValue(analytics.currentImprovement);
        const hasIncidents = totals.totalIncidents > 0;
        const formatDate = (date) => {
            if (!date) return '-';
            try {
                if (typeof Utils !== 'undefined') {
                    if (typeof Utils.formatDateTime === 'function') {
                        return Utils.formatDateTime(date instanceof Date ? date.toISOString() : date);
                    }
                    if (typeof Utils.formatDate === 'function') {
                        return Utils.formatDate(date instanceof Date ? date.toISOString() : date);
                    }
                }
            } catch (error) {
                // تجاهل أي أخطاء تنسيق
            }
            const parsed = date instanceof Date ? date : new Date(date);
            if (Number.isNaN(parsed.getTime())) return '-';
            return parsed.toLocaleDateString('ar-SA');
        };

        const severityChips = [
            { label: 'عالية', value: severityTotals.high || 0, color: 'bg-red-100 text-red-700 border-red-200' },
            { label: 'متوسطة', value: severityTotals.medium || 0, color: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
            { label: 'منخفضة', value: severityTotals.low || 0, color: 'bg-blue-100 text-blue-700 border-blue-200' },
            { label: 'أخرى', value: severityTotals.other || 0, color: 'bg-gray-100 text-gray-700 border-gray-200' }
        ].filter(chip => chip.value > 0 || hasIncidents);

        const severityChipsContent = severityChips.length > 0
            ? severityChips.map(chip => `
                <span class="px-3 py-1 text-xs font-medium border rounded-full ${chip.color}">
                    ${chip.label}: ${chip.value}
                </span>
            `).join('')
            : '<span class="text-xs text-gray-500">لا توجد بيانات متاحة.</span>';

        const incidentSampleLimit = 20;
        const incidentRows = analytics.incidents.slice(0, incidentSampleLimit).map(({ incident, date, year }) => {
            const severityClass = this.getSeverityBadgeClass(incident?.severity);
            const statusClass = this.getStatusBadgeClass(incident?.status);
            const incidentId = incident?.id || '';
            const actionsCell = incidentId ? `
                <div class="flex items-center gap-2 justify-end">
                    <button onclick="Incidents.viewIncident('${incidentId}')" class="btn-icon btn-icon-info" title="معاينة">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button onclick="Incidents.exportPDF('${incidentId}')" class="btn-icon btn-icon-primary" title="طباعة / PDF">
                        <i class="fas fa-print"></i>
                    </button>
                </div>
            ` : '<span class="text-xs text-gray-400">غير متاح</span>';
            return `
                <tr>
                    <td>${year}</td>
                    <td>${formatDate(date)}</td>
                    <td>${Utils.escapeHTML(incident?.title || '-')}</td>
                    <td>${Utils.escapeHTML(incident?.location || '-')}</td>
                    <td>
                        <span class="badge badge-${severityClass}">
                            ${Utils.escapeHTML(incident?.severity || '-')}
                        </span>
                    </td>
                    <td>
                        <span class="badge badge-${statusClass}">
                            ${Utils.escapeHTML(incident?.status || '-')}
                        </span>
                    </td>
                    <td>${actionsCell}</td>
                </tr>
            `;
        }).join('');

        const incidentTableBody = analytics.incidents.length === 0
            ? '<tr><td colspan="7" class="text-center text-gray-500 py-6">لا توجد حوادث مسجلة خلال آخر ٣ سنوات.</td></tr>'
            : incidentRows;

        const yearlyRows = yearlyStats.map((stat) => {
            const improvement = this.formatImprovementValue(stat.improvementVsPrevious);
            return `
                <tr>
                    <td>${stat.year}</td>
                    <td>${stat.total}</td>
                    <td>${stat.closed}</td>
                    <td>${stat.closureRate.toFixed(1)}%</td>
                    <td>
                        <div class="space-y-1 text-xs">
                            <div><span class="inline-block w-2 h-2 rounded-full bg-red-500 ml-1"></span>عالية: ${stat.severity.high}</div>
                            <div><span class="inline-block w-2 h-2 rounded-full bg-yellow-500 ml-1"></span>متوسطة: ${stat.severity.medium}</div>
                            <div><span class="inline-block w-2 h-2 rounded-full bg-blue-500 ml-1"></span>منخفضة: ${stat.severity.low}</div>
                            <div><span class="inline-block w-2 h-2 rounded-full bg-gray-500 ml-1"></span>أخرى: ${stat.severity.other}</div>
                        </div>
                    </td>
                    <td>
                        <span class="font-semibold ${improvement.className}">${improvement.label}</span>
                    </td>
                </tr>
            `;
        }).join('');

        const yearlyTableBody = hasIncidents
            ? yearlyRows
            : '<tr><td colspan="6" class="text-center text-gray-500 py-6">لا توجد بيانات مسجلة لآخر ٣ سنوات.</td></tr>';

        return `
            <div class="space-y-6">
                <div class="content-card">
                    <div class="card-header">
                        <div class="flex items-center justify-between gap-3 flex-wrap">
                            <h2 class="card-title">
                                <i class="fas fa-chart-column ml-2"></i>
                                ملخص الأداء لآخر ٣ سنوات
                            </h2>
                            <div class="flex items-center gap-2">
                                <button id="incidents-report-preview" class="btn-secondary">
                                    <i class="fas fa-eye ml-2"></i>
                                    معاينة التقرير
                                </button>
                                <button class="btn-primary" data-incidents-export="pdf">
                                    <i class="fas fa-file-pdf ml-2"></i>
                                    PDF
                                </button>
                                <button class="btn-primary" data-incidents-export="excel">
                                    <i class="fas fa-file-excel ml-2"></i>
                                    Excel
                                </button>
                            </div>
                        </div>
                    </div>
                    <div class="card-body">
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div class="border border-gray-200 rounded-lg p-4 bg-white">
                                <p class="text-xs text-gray-500 mb-1">إجمالي الحوادث</p>
                                <p class="text-3xl font-bold text-gray-900">${totals.totalIncidents}</p>
                                <p class="text-xs text-gray-400 mt-1">الفترة: ${totals.rangeLabel}</p>
                            </div>
                            <div class="border border-gray-200 rounded-lg p-4 bg-white">
                                <p class="text-xs text-gray-500 mb-1">معدل الإغلاق</p>
                                <p class="text-3xl font-bold text-green-600">${totals.closureRate.toFixed(1)}%</p>
                                <p class="text-xs text-gray-400 mt-1">عدد الحوادث المغلقة: ${totals.closedIncidents}</p>
                            </div>
                            <div class="border border-gray-200 rounded-lg p-4 bg-white">
                                <p class="text-xs text-gray-500 mb-1">معدل التحسين عن العام السابق</p>
                                <p class="text-3xl font-bold ${improvementInfo.className}">${improvementInfo.label}</p>
                                <p class="text-xs text-gray-400 mt-1">يعتمد على مقارنة ${yearlyStats[0]?.year || ''} مع ${yearlyStats[1]?.year || ''}</p>
                            </div>
                        </div>
                        <div class="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div class="border border-gray-200 rounded-lg p-4 bg-gray-50">
                                <p class="text-xs text-gray-500 mb-1">متوسط الحوادث السنوي</p>
                                <p class="text-2xl font-semibold text-gray-800">${totals.averagePerYear.toFixed(1)}</p>
                                <p class="text-xs text-gray-500 mt-1">يتم احتساب المتوسط على أساس ٣ سنوات.</p>
                            </div>
                            <div class="border border-gray-200 rounded-lg p-4 bg-gray-50">
                                <p class="text-xs text-gray-500 mb-2">توزيع الحوادث حسب الشدة</p>
                                <div class="flex flex-wrap gap-2">
                                    ${severityChipsContent}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="content-card">
                    <div class="card-header">
                        <h2 class="card-title">
                            <i class="fas fa-calendar-alt ml-2"></i>
                            سجل الحوادث السنوي (آخر ٣ سنوات)
                        </h2>
                    </div>
                    <div class="card-body">
                        <div class="table-wrapper" style="overflow-x: auto;">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>السنة</th>
                                        <th>إجمالي الحوادث</th>
                                        <th>الحوادث المغلقة</th>
                                        <th>معدل الإغلاق</th>
                                        <th>توزيع الشدة</th>
                                        <th>معدل التحسين</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${yearlyTableBody}
                                </tbody>
                            </table>
                        </div>
                        <p class="text-xs text-gray-500 mt-3">
                            * يتم احتساب معدل التحسين بناءً على انخفاض عدد الحوادث الإجمالي مقارنة بالعام السابق (زيادة العدد تعني تراجع الأداء).
                        </p>
                    </div>
                </div>
                <div class="content-card">
                    <div class="card-header">
                        <div class="flex items-center justify-between">
                            <h2 class="card-title">
                                <i class="fas fa-clipboard-list ml-2"></i>
                                سجل الحوادث التفصيلي (آخر ٣ سنوات)
                            </h2>
                            <span class="text-xs text-gray-500">
                                ${analytics.incidents.length} حادث خلال الفترة
                            </span>
                        </div>
                    </div>
                    <div class="card-body">
                        <div class="table-wrapper" style="overflow-x: auto;">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>السنة</th>
                                        <th>التاريخ</th>
                                        <th>العنوان</th>
                                        <th>الموقع</th>
                                        <th>الشدة</th>
                                        <th>الحالة</th>
                                        <th>الإجراءات</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${incidentTableBody}
                                </tbody>
                            </table>
                        </div>
                        ${analytics.incidents.length > incidentSampleLimit ? `
                            <p class="text-xs text-gray-500 mt-3">
                                * تم عرض أول ${incidentSampleLimit} حوادث فقط. يمكنك الرجوع لقائمة الحوادث الكاملة للاطلاع على جميع التفاصيل.
                            </p>
                        ` : ''}
                    </div>
                </div>
            </div>
        `;
    },

    refreshAnalytics() {
        const container = document.getElementById('incident-analytics-wrapper');
        if (container) {
            container.innerHTML = this.renderAnalytics();
        }
    },

    buildReportContent() {
        const analytics = this.buildThreeYearAnalytics();
        const { yearlyStats, totals, severityTotals } = analytics;
        const improvementInfo = this.formatImprovementValue(analytics.currentImprovement);
        const escape = (value = '') => {
            const str = value == null ? '' : String(value);
            if (typeof Utils !== 'undefined' && typeof Utils.escapeHTML === 'function') {
                return Utils.escapeHTML(str);
            }
            const div = document.createElement('div');
            div.textContent = str;
            return div.innerHTML;
        };
        const formatDate = (date) => {
            if (!date) return '-';
            try {
                if (typeof Utils !== 'undefined') {
                    if (typeof Utils.formatDateTime === 'function') {
                        return Utils.formatDateTime(date instanceof Date ? date.toISOString() : date);
                    }
                    if (typeof Utils.formatDate === 'function') {
                        return Utils.formatDate(date instanceof Date ? date.toISOString() : date);
                    }
                }
            } catch (error) { }
            const parsed = date instanceof Date ? date : new Date(date);
            if (Number.isNaN(parsed.getTime())) return '-';
            return parsed.toLocaleDateString('ar-SA');
        };

        const headerSection = `
            <h1 style="font-size: 20px; margin-bottom: 8px;">تقرير الحوادث - آخر ٣ سنوات</h1>
            <p style="color: #6b7280; margin-bottom: 16px;">
                الفترة: ${totals.rangeLabel} • تم التوليد في ${formatDate(new Date())}
            </p>
        `;

        const summarySection = `
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
                <thead>
                    <tr style="background: #f9fafb;">
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">المؤشر</th>
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">القيمة</th>
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">تفاصيل</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">إجمالي الحوادث</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">${totals.totalIncidents}</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">عدد الحوادث المسجلة خلال الفترة المحددة</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">معدل الإغلاق</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">${totals.closureRate.toFixed(1)}%</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">الحوادث المغلقة: ${totals.closedIncidents}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">متوسط الحوادث السنوي</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">${totals.averagePerYear.toFixed(1)}</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">محسوب على أساس ثلاث سنوات</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">معدل التحسين (آخر سنة)</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">${improvementInfo.label}</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">${improvementInfo.value === null ? 'لا توجد بيانات للمقارنة' : improvementInfo.value > 0 ? 'انخفاض في عدد الحوادث مقارنة بالعام السابق' : 'زيادة في عدد الحوادث مقارنة بالعام السابق'}</td>
                    </tr>
                </tbody>
            </table>
        `;

        const severitySection = `
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
                <thead>
                    <tr style="background: #f3f4f6;">
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">الشدة</th>
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">عدد الحوادث</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">عالية</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">${severityTotals.high || 0}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">متوسطة</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">${severityTotals.medium || 0}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">منخفضة</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">${severityTotals.low || 0}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">أخرى</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">${severityTotals.other || 0}</td>
                    </tr>
                </tbody>
            </table>
        `;

        const yearlyRows = yearlyStats.map((stat) => {
            const improvement = this.formatImprovementValue(stat.improvementVsPrevious);
            return `
                <tr>
                    <td style="padding: 8px; border: 1px solid #e5e7eb;">${stat.year}</td>
                    <td style="padding: 8px; border: 1px solid #e5e7eb;">${stat.total}</td>
                    <td style="padding: 8px; border: 1px solid #e5e7eb;">${stat.closed}</td>
                    <td style="padding: 8px; border: 1px solid #e5e7eb;">${stat.closureRate.toFixed(1)}%</td>
                    <td style="padding: 8px; border: 1px solid #e5e7eb;">
                        عالية: ${stat.severity.high} • متوسطة: ${stat.severity.medium} • منخفضة: ${stat.severity.low} • أخرى: ${stat.severity.other}
                    </td>
                    <td style="padding: 8px; border: 1px solid #e5e7eb;">
                        ${improvement.label}
                    </td>
                </tr>
            `;
        }).join('');

        const yearlySection = `
            <h2 style="font-size: 16px; margin: 24px 0 12px;">ملخص سنوي</h2>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
                <thead>
                    <tr style="background: #f9fafb;">
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">السنة</th>
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">إجمالي الحوادث</th>
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">الحوادث المغلقة</th>
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">معدل الإغلاق</th>
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">توزيع الشدة</th>
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">معدل التحسين</th>
                    </tr>
                </thead>
                <tbody>
                    ${yearlyRows || '<tr><td colspan="6" style="text-align:center; padding: 12px; border: 1px solid #e5e7eb; color: #6b7280;">لا توجد بيانات سنوية متاحة.</td></tr>'}
                </tbody>
            </table>
        `;

        const incidentsRows = analytics.incidents.map(({ incident, date, year }) => `
            <tr>
                <td style="padding: 8px; border: 1px solid #e5e7eb;">${year}</td>
                <td style="padding: 8px; border: 1px solid #e5e7eb;">${formatDate(date)}</td>
                <td style="padding: 8px; border: 1px solid #e5e7eb;">${escape(incident?.title || '-')}</td>
                <td style="padding: 8px; border: 1px solid #e5e7eb;">${escape(incident?.location || '-')}</td>
                <td style="padding: 8px; border: 1px solid #e5e7eb;">${escape(incident?.severity || '-')}</td>
                <td style="padding: 8px; border: 1px solid #e5e7eb;">${escape(incident?.status || '-')}</td>
            </tr>
        `).join('');

        const detailsSection = `
            <h2 style="font-size: 16px; margin: 24px 0 12px;">السجل التفصيلي</h2>
            <table style="width: 100%; border-collapse: collapse;">
                <thead>
                    <tr style="background: #f3f4f6;">
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">السنة</th>
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">التاريخ</th>
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">العنوان</th>
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">الموقع</th>
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">الشدة</th>
                        <th style="text-align: right; padding: 8px; border: 1px solid #e5e7eb;">الحالة</th>
                    </tr>
                </thead>
                <tbody>
                    ${incidentsRows || '<tr><td colspan="6" style="text-align:center; padding: 12px; border: 1px solid #e5e7eb; color: #6b7280;">لا توجد حوادث مسجلة في السنوات الثلاث الماضية.</td></tr>'}
                </tbody>
            </table>
        `;

        return {
            headerSection,
            summarySection,
            severitySection,
            yearlySection,
            detailsSection
        };
    },

    openReportPreview() {
        const existingModal = document.getElementById(this.reportPreviewModalId);
        if (existingModal) existingModal.remove();

        const sections = this.buildReportContent();
        const modal = document.createElement('div');
        modal.id = this.reportPreviewModalId;
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header">
                    <h2 class="modal-title">معاينة تقرير الحوادث</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body" style="max-height: 70vh; overflow-y: auto;">
                    <div class="prose prose-sm" style="direction: rtl; text-align: right;">
                        ${sections.headerSection}
                        ${sections.summarySection}
                        ${sections.severitySection}
                        ${sections.yearlySection}
                        ${sections.detailsSection}
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-primary" onclick="Incidents.exportIncidentsReport('pdf'); this.closest('.modal-overlay').remove();">
                        <i class="fas fa-file-pdf ml-2"></i>تصدير PDF
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    exportIncidentsReport(format = 'pdf') {
        const sections = this.buildReportContent();
        const content = `
            ${sections.headerSection}
            ${sections.summarySection}
            ${sections.severitySection}
            ${sections.yearlySection}
            ${sections.detailsSection}
        `;

        const filenameBase = `incidents-report-${new Date().toISOString().slice(0, 10)}`;

        if (format === 'pdf') {
            const styles = `
                <style>
                    body { font-family: 'Tahoma', Arial, sans-serif; direction: rtl; text-align: right; color: #111827; margin: 24px; }
                    h1, h2 { color: #1f2937; }
                    table { border-collapse: collapse; width: 100%; margin-bottom: 16px; }
                    th, td { border: 1px solid #e5e7eb; padding: 8px; font-size: 13px; }
                    thead th { background-color: #f9fafb; font-weight: 600; }
                    tbody tr:nth-child(even) { background-color: #f9fafb; }
                </style>
            `;

            const htmlContent = typeof FormHeader !== 'undefined' && FormHeader.generatePDFHTML
                ? FormHeader.generatePDFHTML('INCIDENTS-REPORT', 'تقرير الحوادث - آخر ٣ سنوات', content, false, true, { version: '1.0' }, new Date().toISOString(), new Date().toISOString())
                : `<html><head>${styles}</head><body>${content}</body></html>`;

            const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const printWindow = window.open(url, '_blank');

            if (printWindow) {
                printWindow.onload = () => {
                    setTimeout(() => {
                        printWindow.print();
                        setTimeout(() => {
                            URL.revokeObjectURL(url);
                            Notification.success('تم تجهيز التقرير للطباعة/الحفظ كـ PDF');
                        }, 500);
                    }, 300);
                };
            } else {
                Notification.error('تعذر فتح نافذة التصدير. يرجى السماح بالنوافذ المنبثقة.');
            }
            return;
        }

        if (format === 'excel') {
            const excelContent = `
                <html xmlns:o="urn:schemas-microsoft-com:office:office"
                      xmlns:x="urn:schemas-microsoft-com:office:excel"
                      xmlns="http://www.w3.org/TR/REC-html40">
                    <head>
                        <!--[if gte mso 9]><xml>
                        <x:ExcelWorkbook>
                            <x:ExcelWorksheets>
                                <x:ExcelWorksheet>
                                    <x:Name>Incidents</x:Name>
                                    <x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
                                </x:ExcelWorksheet>
                            </x:ExcelWorksheets>
                        </x:ExcelWorkbook>
                        </xml><![endif]-->
                    </head>
                    <body>
                        ${content}
                    </body>
                </html>
            `;

            const blob = new Blob(['\ufeff', excelContent], { type: 'application/vnd.ms-excel;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `${filenameBase}.xls`;
            document.body.appendChild(link);
            link.click();
            setTimeout(() => {
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
            }, 0);
            Notification.success('تم تصدير التقرير بصيغة Excel');
            return;
        }

        Notification.error('صيغة التصدير غير مدعومة.');
    },

    async renderList() {
        return `
            <div class="content-card">
                <div class="card-header">
                    <div class="flex items-center justify-between">
                        <h2 class="card-title">
                            <i class="fas fa-list ml-2"></i>
                            قائمة الحوادث
                        </h2>
                        <div class="flex items-center gap-4">
                            <input 
                                type="text" 
                                id="incidents-search" 
                                class="form-input" 
                                style="max-width: 300px;"
                                placeholder="البحث..."
                            >
                            <select id="incidents-filter-status" class="form-input" style="max-width: 200px;">
                                <option value="">جميع الحالات</option>
                                <option value="مفتوح">متوح</option>
                                <option value="قيد التحقيق">قيد التحقيق</option>
                                <option value="مغلق">مغلق</option>
                            </select>
                        </div>
                    </div>
                </div>
                <div class="card-body">
                    <div id="incidents-table-container">
                        <div class="empty-state">
                            <i class="fas fa-spinner fa-spin text-4xl text-gray-300 mb-4"></i>
                            <p class="text-gray-500">جاري التحميل...</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    async loadIncidentsList() {
        const container = document.getElementById('incidents-table-container');
        if (!container) return;

        const incidents = (AppState.appData.incidents || []).filter((item) => item && typeof item === 'object');
        const signature = incidents.map((item) => `${item?.id || 'NA'}-${item?.updatedAt || item?.createdAt || 'NA'}`).join('|');
        if (this.lastRenderedSignature === signature && container.dataset.renderSignature === signature) {
            this.refreshAnalytics();
            return;
        }
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-spinner fa-spin text-3xl text-gray-300 mb-3"></i>
                <p class="text-gray-500">جاري تحديث السجل...</p>
            </div>
        `;
        await new Promise((resolve) => {
            if (typeof requestIdleCallback === 'function') {
                requestIdleCallback(() => resolve(), { timeout: 200 });
            } else if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(() => resolve());
            } else {
                setTimeout(() => resolve(), 0);
            }
        });

        if (incidents.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-exclamation-triangle text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">لا توجد حوادث مسجلة</p>
                    <button id="add-incident-empty-btn" class="btn-primary mt-4">
                        <i class="fas fa-plus ml-2"></i>
                        تسجيل حادث جديد
                    </button>
                </div>
            `;
            container.dataset.renderSignature = signature;
            this.lastRenderedSignature = signature;
            this.refreshAnalytics();
            return;
        }

        let tableHTML = '';
        try {
            tableHTML = `
                <div class="table-wrapper" style="overflow-x: auto;">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>العنوان</th>
                                <th>الموقع</th>
                                <th>التاريخ</th>
                                <th>الشدة</th>
                                <th>نوع الحادث</th>
                                <th>المبلغ</th>
                                <th>الأطراف المتأثرة</th>
                                <th>الحالة</th>
                                <th>حالة الاعتماد</th>
                                <th>الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${incidents.map((incident) => {
                const id = incident?.id || '';
                return `
                                    <tr>
                                        <td>${Utils.escapeHTML(incident?.title || '')}</td>
                                        <td>${Utils.escapeHTML(incident?.location || '')}</td>
                                        <td>${incident?.date ? Utils.formatDate(incident.date) : '-'}</td>
                                        <td>
                                            <span class="badge badge-${this.getSeverityBadgeClass(incident?.severity)}">
                                                ${incident?.severity || '-'}
                                            </span>
                                        </td>
                                        <td>${Utils.escapeHTML(incident?.incidentType || '-')}</td>
                                        <td>
                                            ${Utils.escapeHTML(incident?.affectedName || incident?.reportedBy || '-')}
                                            ${incident?.affectedType ? `<div class="text-xs text-gray-500">${Utils.escapeHTML(incident.affectedType || '')}</div>` : ''}
                                            ${incident?.employeeCode ? `<div class="text-xs text-gray-400">${Utils.escapeHTML(incident.employeeCode || '')}</div>` : ''}
                                        </td>
                                        <td>
                                            <span class="badge badge-${this.getStatusBadgeClass(incident?.status)}">
                                                ${incident?.status || '-'}
                                            </span>
                                        </td>
                                        <td>
                                            ${this.renderWorkflowStatusBadge(incident)}
                                        </td>
                                        <td>
                                            <div class="flex items-center gap-2 flex-wrap">
                                                <button onclick="Incidents.viewIncident('${id}')" class="btn-icon btn-icon-info" title="عرض">
                                                    <i class="fas fa-eye"></i>
                                                </button>
                                                <button onclick="Incidents.editIncident('${id}')" class="btn-icon btn-icon-primary" title="تعديل">
                                                    <i class="fas fa-edit"></i>
                                                </button>
                                                <button onclick="Incidents.manageWorkflow('${id}')" class="btn-icon btn-icon-warning" title="إدارة التدفق">
                                                    <i class="fas fa-project-diagram"></i>
                                                </button>
                                                <button onclick="Incidents.exportPDF('${id}')" class="btn-icon btn-icon-secondary" title="تصدير / طباعة">
                                                    <i class="fas fa-print"></i>
                                                </button>
                                                <button onclick="Incidents.deleteIncident('${id}')" class="btn-icon btn-icon-danger" title="حذف">
                                                    <i class="fas fa-trash"></i>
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
        } catch (error) {
            Utils.safeError('⚠️ تعذر توليد جدول الحوادث:', error);
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-exclamation-circle text-4xl text-red-400 mb-4"></i>
                    <p class="text-gray-500">حدث خطأ أثناء تحميل السجل. يرجى إعادة المحاولة.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = tableHTML;
        container.dataset.renderSignature = signature;
        this.lastRenderedSignature = signature;
        this.refreshAnalytics();
    },

    getSeverityBadgeClass(severity) {
        const classes = {
            'عالية': 'danger',
            'متوسطة': 'warning',
            'منخفضة': 'info'
        };
        return classes[severity] || 'secondary';
    },

    getStatusBadgeClass(status) {
        const classes = {
            'مفتوح': 'danger',
            'قيد التحقيق': 'warning',
            'مغلق': 'success'
        };
        return classes[status] || 'secondary';
    },

    renderWorkflowStatusBadge(incident) {
        // التحقق من وجود Workflow في البيانات
        if (!AppState.appData.workflows) {
            return '<span class="badge badge-secondary">مسودة</span>';
        }
        
        // البحث عن workflow مرتبط بهذا الحادث
        const workflow = AppState.appData.workflows.find(w => 
            w.module === 'incidents' && w.recordId === incident.id
        );
        
        if (!workflow) {
            return '<span class="badge badge-secondary">مسودة</span>';
        }

        const statusLabel = Workflow.getStatusLabel(workflow);
        let badgeClass = 'secondary';
        switch (workflow.status) {
            case Workflow.STATUSES.DRAFT:
                badgeClass = 'secondary';
                break;
            case Workflow.STATUSES.IN_REVIEW:
                badgeClass = 'info';
                break;
            case Workflow.STATUSES.AWAITING_APPROVAL:
                badgeClass = 'warning';
                break;
            case Workflow.STATUSES.APPROVED:
                badgeClass = 'success';
                break;
            case Workflow.STATUSES.REJECTED:
                badgeClass = 'danger';
                break;
            default:
                badgeClass = 'secondary';
        }

        return `<span class="badge badge-${badgeClass}">${Utils.escapeHTML(statusLabel)}</span>`;
    },

    setupEventListeners() {
        setTimeout(() => {
            const addBtn = document.getElementById('add-incident-btn');
            const addEmptyBtn = document.getElementById('add-incident-empty-btn');
            const addNotificationBtn = document.getElementById('add-incident-notification-btn');

            if (addBtn) addBtn.addEventListener('click', () => this.showForm());
            if (addEmptyBtn) addEmptyBtn.addEventListener('click', () => this.showForm());
            if (addNotificationBtn) addNotificationBtn.addEventListener('click', () => this.showNotificationForm());

            // تطبيق الصلاحيات
            this.applyPermissions();

            const searchInput = document.getElementById('incidents-search');
            const filterStatus = document.getElementById('incidents-filter-status');

            if (searchInput) searchInput.addEventListener('input', (e) => this.filterIncidents(e.target.value, filterStatus?.value));
            if (filterStatus) filterStatus.addEventListener('change', (e) => this.filterIncidents(searchInput?.value, e.target.value));

            const form = document.getElementById('incident-form');
            if (form) form.addEventListener('submit', (e) => this.handleSubmit(e));
            const cancelBtn = document.getElementById('cancel-incident-btn');
            if (cancelBtn) cancelBtn.addEventListener('click', () => this.switchTab('incidents-list'));

            const addActionPlanBtn = document.getElementById('add-action-plan-row');
            if (addActionPlanBtn) addActionPlanBtn.addEventListener('click', () => this.addActionPlanRow());

            const affectedTypeSelect = document.getElementById('incident-affected-type');
            if (affectedTypeSelect) {
                affectedTypeSelect.addEventListener('change', (e) => this.handleAffectedTypeChange(e.target.value));
                this.handleAffectedTypeChange(affectedTypeSelect.value);
            }

            const attachmentsInput = document.getElementById('incident-attachments-input');
            if (attachmentsInput) {
                attachmentsInput.addEventListener('change', (e) => this.handleAttachmentsChange(e.target.files));
            }

            // Bind cloud upload buttons
            const availableServices = CloudStorageIntegration?.getAvailableServices() || [];
            availableServices.forEach(service => {
                const cloudBtn = document.getElementById(`incident-cloud-upload-${service}`);
                if (cloudBtn) {
                    cloudBtn.addEventListener('click', () => this.handleCloudUpload('incident', service));
                }
            });

            const previewBtn = document.getElementById('incidents-report-preview');
            if (previewBtn) previewBtn.addEventListener('click', () => this.openReportPreview());

            document.querySelectorAll('[data-incidents-export]').forEach((btn) => {
                const format = btn.getAttribute('data-incidents-export');
                btn.addEventListener('click', () => this.exportIncidentsReport(format));
            });
            
            // Event listeners للسجل
            const registryAddBtn = document.getElementById('incidents-registry-add-manual');
            if (registryAddBtn) {
                registryAddBtn.addEventListener('click', () => this.showManualEntryForm());
            }
            
            const registrySearch = document.getElementById('incidents-registry-search');
            const registryFilterStatus = document.getElementById('incidents-registry-filter-status');
            const registryFilterDateFrom = document.getElementById('incidents-registry-filter-date-from');
            const registryFilterDateTo = document.getElementById('incidents-registry-filter-date-to');
            
            if (registrySearch) {
                registrySearch.addEventListener('input', () => this.applyRegistryFilters());
            }
            if (registryFilterStatus) {
                registryFilterStatus.addEventListener('change', () => this.applyRegistryFilters());
            }
            if (registryFilterDateFrom) {
                registryFilterDateFrom.addEventListener('change', () => this.applyRegistryFilters());
            }
            if (registryFilterDateTo) {
                registryFilterDateTo.addEventListener('change', () => this.applyRegistryFilters());
            }
            
            const registryExportExcel = document.getElementById('incidents-registry-export-excel');
            const registryExportPDF = document.getElementById('incidents-registry-export-pdf');
            if (registryExportExcel) {
                registryExportExcel.addEventListener('click', () => this.exportRegistryToExcel());
            }
            if (registryExportPDF) {
                registryExportPDF.addEventListener('click', () => this.exportRegistryToPDF());
            }
        }, 100);
    },

    async showForm(incidentData = null) {
        this.currentEditId = incidentData?.id || null;
        const attachments = Array.isArray(incidentData?.attachments) ? incidentData.attachments : [];
        this.currentAttachments = attachments
            .map(att => this.normalizeAttachment(att))
            .filter(Boolean);
        const content = document.getElementById('incidents-content');
        if (!content) return;

        content.innerHTML = await this.renderForm(incidentData);
        this.setupEventListeners();
        this.populateActionPlanRows(incidentData?.actionPlan || []);
        this.renderAttachmentsList();
        this.setupAffectedAutocomplete(incidentData);
    },

    async renderForm(incidentData = null) {
        const isEdit = !!incidentData;
        const isoCode = incidentData?.isoCode || this.generateISOCode('INC');
        const companyLogo = (typeof AppState !== 'undefined' && AppState.companyLogo) ? AppState.companyLogo : '';

        // استدعاء renderCloudStorageUploadButtons قبل template literal
        const cloudStorageButtons = this.renderCloudStorageUploadButtons ? this.renderCloudStorageUploadButtons('incident') : '';

        return `
            <div class="content-card">
                ${companyLogo ? `
                    <div class="mb-4 pb-4 border-b" style="direction: ltr; text-align: left;">
                        <img src="${companyLogo}" alt="شعار الشركة" style="max-height: 60px; max-width: 150px;">
                    </div>
                ` : ''}
                <div class="card-header">
                    <h2 class="card-title">
                        <i class="fas fa-${isEdit ? 'edit' : 'plus-circle'} ml-2"></i>
                        ${isEdit ? 'تعديل حادث' : 'تسجيل حادث جديد'}
                    </h2>
                </div>
                <div class="card-body">
                    <form id="incident-form" class="space-y-6">
                        <div class="grid grid-cols-2 gap-6">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-id-card ml-2"></i>
                                    الكود الوظيفي للمبلغ *
                                </label>
                                <input 
                                    type="text" 
                                    id="incident-employee-code" 
                                    required
                                    class="form-input"
                                    value="${incidentData?.employeeCode || incidentData?.employeeNumber || ''}"
                                    placeholder="الكود الوظيفي"
                                >
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-code ml-2"></i>
                                    كود ISO *
                                </label>
                                <input 
                                    type="text" 
                                    id="incident-iso-code" 
                                    class="form-input"
                                    value="${isoCode}"
                                    readonly
                                    style="background-color: #f3f4f6;"
                                >
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-heading ml-2"></i>
                                    العنوان *
                                </label>
                                <input 
                                    type="text" 
                                    id="incident-title" 
                                    required
                                    class="form-input"
                                    value="${incidentData?.title || ''}"
                                    placeholder="عنوان الحادث"
                                >
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-map-marker-alt ml-2"></i>
                                    الموقع *
                                </label>
                                <select 
                                    id="incident-location" 
                                    required
                                    class="form-input"
                                >
                                    <option value="">اختر الموقع</option>
                                </select>
                                <input 
                                    type="text" 
                                    id="incident-location-custom" 
                                    class="form-input mt-2 hidden"
                                    placeholder="أدخل الموقع يدوياً"
                                >
                                <button type="button" id="incident-location-toggle" class="btn-link text-xs mt-1 text-blue-600">
                                    <i class="fas fa-edit ml-1"></i>إدخال موقع مخصص
                                </button>
                            </div>
                            <div id="incident-sublocation-wrapper" style="display: none;">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-map-pin ml-2"></i>
                                    المكان الفرعي
                                </label>
                                <select 
                                    id="incident-sublocation" 
                                    class="form-input"
                                >
                                    <option value="">اختر المكان الفرعي</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-calendar ml-2"></i>
                                    التاريخ *
                                </label>
                                <input 
                                    type="datetime-local" 
                                    id="incident-date" 
                                    required
                                    class="form-input"
                                    value="${incidentData?.date ? new Date(incidentData.date).toISOString().slice(0, 16) : ''}"
                                >
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-exclamation-circle ml-2"></i>
                                    الشدة *
                                </label>
                                <select id="incident-severity" required class="form-input">
                                    <option value="">اختر الشدة</option>
                                    <option value="عالية" ${incidentData?.severity === 'عالية' ? 'selected' : ''}>عالية</option>
                                    <option value="متوسطة" ${incidentData?.severity === 'متوسطة' ? 'selected' : ''}>متوسطة</option>
                                    <option value="منخفضة" ${incidentData?.severity === 'منخفضة' ? 'selected' : ''}>منخفضة</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-layer-group ml-2"></i>
                                    نوع الحادث *
                                </label>
                                <select id="incident-type" required class="form-input">
                                    <option value="">اختر نوع الحادث</option>
                                    <option value="إصابة عمل" ${incidentData?.incidentType === 'إصابة عمل' ? 'selected' : ''}>إصابة عمل</option>
                                    <option value="حادث معدات" ${incidentData?.incidentType === 'حادث معدات' ? 'selected' : ''}>حادث معدات</option>
                                    <option value="أضرار ممتلكات" ${incidentData?.incidentType === 'أضرار ممتلكات' ? 'selected' : ''}>أضرار ممتلكات</option>
                                    <option value="حادث بيئي" ${incidentData?.incidentType === 'حادث بيئي' ? 'selected' : ''}>حادث بيئي</option>
                                    <option value="آخر" ${incidentData?.incidentType === 'آخر' ? 'selected' : ''}>آخر</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-info-circle ml-2"></i>
                                    الحالة *
                                </label>
                                <select id="incident-status" required class="form-input">
                                    <option value="">اختر الحالة</option>
                                    <option value="مفتوح" ${incidentData?.status === 'مفتوح' ? 'selected' : ''}>مفتوح</option>
                                    <option value="قيد التحقيق" ${incidentData?.status === 'قيد التحقيق' ? 'selected' : ''}>قيد التحقيق</option>
                                    <option value="مغلق" ${incidentData?.status === 'مغلق' ? 'selected' : ''}>مغلق</option>
                                </select>
                            </div>
                            <div class="col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-user ml-2"></i>
                                    المبلغ (اسم الموظف) *
                                </label>
                                <div class="relative">
                                    <input 
                                        type="text" 
                                        id="incident-reported-by" 
                                        required
                                        class="form-input"
                                        value="${incidentData?.reportedBy || ''}"
                                        placeholder="ابحث بالاسم أو الكود الوظيفي"
                                        autocomplete="off"
                                    >
                                    <div id="incident-reported-dropdown" class="absolute z-50 hidden w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto"></div>
                                </div>
                            </div>
                            <div class="col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-align-right ml-2"></i>
                                    الوصف *
                                </label>
                                <textarea 
                                    id="incident-description" 
                                    required
                                    class="form-input" 
                                    rows="4"
                                    placeholder="وصف تفصيلي للحادث"
                                >${incidentData?.description || ''}</textarea>
                            </div>
                        </div>

                        <div class="border-t pt-4">
                            <h3 class="text-base font-semibold text-gray-700 mb-4">
                                <i class="fas fa-users ml-2"></i>
                                بيانات الطرف المتضرر
                            </h3>
                            <div class="grid grid-cols-2 gap-6">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">النوع *</label>
                                    <select id="incident-affected-type" class="form-input">
                                        <option value="employee" ${incidentData?.affectedType === 'employee' ? 'selected' : ''}>موظف</option>
                                        <option value="contractor" ${incidentData?.affectedType === 'contractor' ? 'selected' : ''}>مقاول</option>
                                        <option value="visitor" ${incidentData?.affectedType === 'visitor' ? 'selected' : ''}>زائر</option>
                                        <option value="other" ${incidentData?.affectedType === 'other' ? 'selected' : ''}>طرف آخر</option>
                                    </select>
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">الكود الوظيفي</label>
                                    <input type="text" id="incident-affected-code" class="form-input" value="${incidentData?.affectedCode || ''}" placeholder="اكتب الكود عند اختيار موظف" autocomplete="off">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">اسم الطرف المتضرر *</label>
                                    <input type="text" id="incident-affected-name" required class="form-input" value="${incidentData?.affectedName || ''}" placeholder="اسم الطرف المتضرر">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">المسمى الوظيفي</label>
                                    <input type="text" id="incident-affected-job" class="form-input" value="${incidentData?.affectedJobTitle || ''}" placeholder="المسمى الوظيفي">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">القسم / الإدارة</label>
                                    <input type="text" id="incident-affected-department" class="form-input" value="${incidentData?.affectedDepartment || ''}" placeholder="القسم أو الإدارة">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">بيانات التواصل</label>
                                    <input type="text" id="incident-affected-contact" class="form-input" value="${incidentData?.affectedContact || ''}" placeholder="رقم الهاتف أو البريد الإلكتروني">
                                </div>
                            </div>
                        </div>

                        <div class="border-t pt-4">
                            <h3 class="text-base font-semibold text-gray-700 mb-4">
                                <i class="fas fa-project-diagram ml-2"></i>
                                تحليل الأسباب والإجراءات
                            </h3>
                            <div class="grid grid-cols-2 gap-6">
                                <div class="col-span-2">
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">الأسباب الجذرية *</label>
                                    <textarea id="incident-root-cause" required class="form-input" rows="4" placeholder="حدد الأسباب الرئيسية للحادث">${incidentData?.rootCause || ''}</textarea>
                                </div>
                                <div class="col-span-2">
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">الإجراءات التصحيحية الورية</label>
                                    <textarea id="incident-corrective-action" class="form-input" rows="3" placeholder="وص الإجراءات التصحيحية التي تم اتخاذها">${incidentData?.correctiveAction || ''}</textarea>
                                </div>
                                <div class="col-span-2">
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">الإجراءات الوقائية</label>
                                    <textarea id="incident-preventive-action" class="form-input" rows="3" placeholder="تدابير منع التكرار">${incidentData?.preventiveAction || ''}</textarea>
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ الإغلاق المخطط</label>
                                    <input type="date" id="incident-closure-date" class="form-input" value="${incidentData?.closureDate ? new Date(incidentData.closureDate).toISOString().slice(0, 10) : ''}">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">الجهة / الشخص المسؤول</label>
                                    <input type="text" id="incident-action-owner" class="form-input" value="${incidentData?.actionOwner || ''}" placeholder="اسم المسؤول عن المتابعة">
                                </div>
                            </div>
                        </div>

                        <div class="border-t pt-4">
                            <div class="flex items-center justify-between mb-3">
                                <h3 class="text-base font-semibold text-gray-700">
                                    <i class="fas fa-clipboard-check ml-2"></i>
                                    خطة الإجراءات التصحيحية والوقائية
                                </h3>
                                <button type="button" id="add-action-plan-row" class="btn-secondary">
                                    <i class="fas fa-plus ml-2"></i>
                                    إضافة إجراء
                                </button>
                            </div>
                            <div class="table-wrapper" style="overflow-x: auto;">
                                <table class="data-table">
                                    <thead>
                                        <tr>
                                            <th>نوع الإجراء</th>
                                            <th>وصف الإجراء</th>
                                            <th>المسؤول</th>
                                            <th>تاريخ الاستحقاق</th>
                                            <th>تاريخ الإغلاق</th>
                                            <th>الحالة</th>
                                            <th>الإجراءات</th>
                                        </tr>
                                    </thead>
                                    <tbody id="incident-action-plan-body"></tbody>
                                </table>
                            </div>
                            <p class="text-xs text-gray-500 mt-2">تمثل كل خطة مساراً العمل ويتم تسجيلها في سجل التدقيق.</p>
                        </div>

                        <div class="border-t pt-4">
                            <h3 class="text-base font-semibold text-gray-700 mb-4">
                                <i class="fas fa-paperclip ml-2"></i>
                                المرفقات والدعم البصري
                            </h3>
                            <div class="grid grid-cols-2 gap-6">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-upload ml-2"></i>
                                        تحميل مرفقات إضافية
                                    </label>
                                    <input type="file" id="incident-attachments-input" class="form-input" accept=".png,.jpg,.jpeg,.pdf,.doc,.docx,.xls,.xlsx" multiple>
                                    <p class="text-xs text-gray-500 mt-2">الحد الأقصى لحجم كل ملف 5MB.</p>
                                    ${cloudStorageButtons}
                                    <div id="incident-attachments-list" class="mt-3 space-y-2"></div>
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-image ml-2"></i>
                                        صورة توضيحية (غير إلزامي)
                                    </label>
                                    <input type="file" id="incident-image-input" accept="image/*" class="form-input">
                                    <div id="incident-image-preview" class="mt-2 ${incidentData?.image ? '' : 'hidden'}">
                                        <img src="${incidentData?.image || ''}" alt="صورة الحادث" class="w-48 h-48 object-cover rounded border mt-2" id="incident-image-img">
                                        <button type="button" onclick="document.getElementById('incident-image-input').value=''; document.getElementById('incident-image-preview').classList.add('hidden');" class="mt-1 text-xs text-red-600">حذ الصورة</button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="flex items-center justify-end gap-4 pt-4 border-t">
                            <button type="button" id="cancel-incident-btn" class="btn-secondary">
                                إلغاء
                            </button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>
                                ${isEdit ? 'حفظ التعديلات' : 'تسجيل الحادث'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        // Setup employee autocomplete and location dropdown
        setTimeout(() => {
            // حفظ المرجع إلى this لتجنب مشاكل السياق
            const self = this;
            
            // ربط كود المبلغ عن الحادث بقاعدة بيانات الموظفين
            if (typeof EmployeeHelper !== 'undefined') {
                // ربط حقل الكود الوظيفي
                EmployeeHelper.setupEmployeeCodeSearch('incident-employee-code', 'incident-reported-by', (employee) => {
                    if (employee) {
                        const codeInput = document.getElementById('incident-employee-code');
                        const nameInput = document.getElementById('incident-reported-by');
                        if (codeInput) codeInput.value = employee.code || employee.employeeNumber || employee.sapId || '';
                        if (nameInput) nameInput.value = employee.name || employee.fullName || '';
                    }
                });

                // ربط حقل الاسم
                EmployeeHelper.setupAutocomplete('incident-reported-by', (employee) => {
                    if (employee) {
                        const codeInput = document.getElementById('incident-employee-code');
                        if (codeInput) codeInput.value = employee.code || employee.employeeNumber || employee.sapId || '';
                    }
                });
            }

            // ربط حقل الموقع بقائمة المواقع من إعدادات النماذج
            const locationSelect = document.getElementById('incident-location');
            const locationCustomInput = document.getElementById('incident-location-custom');
            const locationToggleBtn = document.getElementById('incident-location-toggle');
            const sublocationWrapper = document.getElementById('incident-sublocation-wrapper');
            const sublocationSelect = document.getElementById('incident-sublocation');

            // دالة لتحديث قائمة الأماكن الفرعية
            const updateSublocationOptions = (siteId) => {
                if (!sublocationSelect || !sublocationWrapper) return;
                
                // مسح القائمة الحالية
                sublocationSelect.innerHTML = '<option value="">اختر المكان الفرعي</option>';
                
                if (!siteId) {
                    sublocationWrapper.style.display = 'none';
                    return;
                }

                // الحصول على الأماكن الفرعية للموقع المحدد
                const placeOptions = self.getPlaceOptions(siteId);
                
                if (placeOptions && placeOptions.length > 0) {
                    placeOptions.forEach(place => {
                        const option = document.createElement('option');
                        option.value = place.id;
                        option.textContent = place.name;
                        // التحقق من البيانات المحفوظة
                        if (incidentData?.sublocationId === place.id || 
                            incidentData?.sublocation === place.id ||
                            (incidentData?.sublocationName === place.name)) {
                            option.selected = true;
                        }
                        sublocationSelect.appendChild(option);
                    });
                    sublocationWrapper.style.display = 'block';
                } else {
                    sublocationWrapper.style.display = 'none';
                }
            };

            if (locationSelect) {
                // التأكد من تحميل إعدادات النماذج
                const loadSites = async () => {
                    try {
                        if (typeof Permissions !== 'undefined' && typeof Permissions.ensureFormSettingsState === 'function') {
                            await Permissions.ensureFormSettingsState();
                        }
                        
                        // الحصول على المواقع من إعدادات النماذج
                        const sites = self.getSiteOptions();
                        
                        Utils.safeLog('Incidents: عدد المواقع المحملة:', sites.length);
                        
                        // إضافة المواقع إلى القائمة المنسدلة
                        if (sites && sites.length > 0) {
                            sites.forEach(site => {
                                const option = document.createElement('option');
                                option.value = site.id;
                                option.textContent = site.name;
                                // التحقق من البيانات المحفوظة
                                if (incidentData?.siteId === site.id || 
                                    incidentData?.location === site.id ||
                                    (incidentData?.siteName === site.name) ||
                                    (incidentData?.location === site.name)) {
                                    option.selected = true;
                                    // تحديث قائمة الأماكن الفرعية عند التحميل
                                    setTimeout(() => updateSublocationOptions(site.id), 100);
                                }
                                locationSelect.appendChild(option);
                            });
                        } else {
                            Utils.safeWarn('⚠️ Incidents: لا توجد مواقع متاحة في إعدادات النماذج');
                        }
                    } catch (error) {
                        Utils.safeError('❌ خطأ في تحميل المواقع:', error);
                    }
                };
                
                // استدعاء الدالة مباشرة
                loadSites().then(() => {
                    // إذا كان الموقع موجوداً في البيانات ولكن غير موجود في القائمة
                    const sites = self.getSiteOptions();
                    if (incidentData?.location && !sites.find(s => s.id === incidentData.location || s.name === incidentData.location)) {
                        const customOption = document.createElement('option');
                        customOption.value = incidentData.location;
                        customOption.textContent = incidentData.location + ' (مخصص)';
                        customOption.selected = true;
                        locationSelect.appendChild(customOption);
                        sublocationWrapper.style.display = 'none';
                    }
                }).catch(error => {
                    Utils.safeError('❌ خطأ في معالجة المواقع:', error);
                });

                // إضافة event listener لتحديث الأماكن الفرعية عند تغيير الموقع
                locationSelect.addEventListener('change', (e) => {
                    const selectedSiteId = e.target.value;
                    updateSublocationOptions(selectedSiteId);
                });

                // تبديل بين القائمة المنسدلة والإدخال اليدوي
                if (locationToggleBtn && locationCustomInput) {
                    locationToggleBtn.addEventListener('click', () => {
                        if (locationCustomInput.classList.contains('hidden')) {
                            locationCustomInput.classList.remove('hidden');
                            locationSelect.classList.add('hidden');
                            sublocationWrapper.style.display = 'none';
                            locationToggleBtn.innerHTML = '<i class="fas fa-list ml-1"></i>استخدام القائمة';
                            if (locationSelect.value) {
                                locationCustomInput.value = locationSelect.options[locationSelect.selectedIndex]?.text || locationSelect.value;
                            }
                        } else {
                            locationCustomInput.classList.add('hidden');
                            locationSelect.classList.remove('hidden');
                            locationToggleBtn.innerHTML = '<i class="fas fa-edit ml-1"></i>إدخال موقع مخصص';
                            if (locationCustomInput.value) {
                                // البحث عن الموقع في القائمة
                                const matchingOption = Array.from(locationSelect.options).find(opt => 
                                    opt.text === locationCustomInput.value || opt.value === locationCustomInput.value
                                );
                                if (matchingOption) {
                                    locationSelect.value = matchingOption.value;
                                    updateSublocationOptions(matchingOption.value);
                                } else {
                                    // إضافة كخيار مخصص
                                    const customOption = document.createElement('option');
                                    customOption.value = locationCustomInput.value;
                                    customOption.textContent = locationCustomInput.value + ' (مخصص)';
                                    locationSelect.appendChild(customOption);
                                    locationSelect.value = customOption.value;
                                    sublocationWrapper.style.display = 'none';
                                }
                            }
                        }
                    });
                }
            }

            // Setup image preview
            const imageInput = document.getElementById('incident-image-input');
            const imagePreview = document.getElementById('incident-image-preview');
            const imageImg = document.getElementById('incident-image-img');
            if (imageInput && imagePreview && imageImg) {
                imageInput.addEventListener('change', async (e) => {
                    const file = e.target.files[0];
                    if (file) {
                        if (file.size > 5 * 1024 * 1024) {
                            Notification.error('حجم الصورة كبير جداً. الحد الأقصى 5MB');
                            imageInput.value = '';
                            return;
                        }
                        const reader = new FileReader();
                        reader.onload = (e) => {
                            imageImg.src = e.target.result;
                            imagePreview.classList.remove('hidden');
                        };
                        reader.readAsDataURL(file);
                    }
                });
            }
        }, 100);
    },

    generateISOCode(prefix) {
        const year = new Date().getFullYear();
        const month = String(new Date().getMonth() + 1).padStart(2, '0');
        const count = (AppState.appData.incidents || []).length + 1;
        return `${prefix}-${year}${month}-${String(count).padStart(4, '0')}`;
    },

    async convertImageToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    },

    async handleSubmit(e) {
        e.preventDefault();

        const employeeCode = document.getElementById('incident-employee-code').value.trim();
        const reportedBy = document.getElementById('incident-reported-by').value.trim();

        // معالجة الصورة
        let imageBase64 = this.currentEditId
            ? (AppState.appData.incidents.find(i => i.id === this.currentEditId)?.image || '')
            : '';
        const imageInput = document.getElementById('incident-image-input');
        if (imageInput && imageInput.files.length > 0) {
            const file = imageInput.files[0];
            if (file.size > 5 * 1024 * 1024) {
                Notification.error('حجم الصورة كبير جداً. الحد الأقصى 5MB');
                return;
            }
            try {
                imageBase64 = await this.convertImageToBase64(file);
            } catch (error) {
                Notification.error('شل تحميل الصورة: ' + error.message);
                return;
            }
        }

        // الحصول على الموقع والمكان الفرعي (من القائمة المنسدلة أو الإدخال اليدوي)
        const locationSelect = document.getElementById('incident-location');
        const locationCustomInput = document.getElementById('incident-location-custom');
        const sublocationSelect = document.getElementById('incident-sublocation');
        
        let location = '';
        let siteId = '';
        let siteName = '';
        let sublocation = '';
        let sublocationId = '';
        let sublocationName = '';
        
        if (locationCustomInput && !locationCustomInput.classList.contains('hidden') && locationCustomInput.value.trim()) {
            // استخدام الإدخال اليدوي
            location = locationCustomInput.value.trim();
            siteName = location;
        } else if (locationSelect && locationSelect.value) {
            // استخدام القائمة المنسدلة
            siteId = locationSelect.value;
            siteName = locationSelect.options[locationSelect.selectedIndex]?.text || siteId;
            location = siteName;
            
            // الحصول على المكان الفرعي إذا كان محدداً
            if (sublocationSelect && sublocationSelect.value) {
                sublocationId = sublocationSelect.value;
                sublocationName = sublocationSelect.options[sublocationSelect.selectedIndex]?.text || sublocationId;
                sublocation = sublocationName;
            }
        }

        // جمع بيانات الطرف المتضرر
        const affectedType = document.getElementById('incident-affected-type')?.value || 'employee';
        const affectedCode = document.getElementById('incident-affected-code')?.value.trim() || '';
        const affectedName = document.getElementById('incident-affected-name')?.value.trim() || '';
        const affectedJob = document.getElementById('incident-affected-job')?.value.trim() || '';
        const affectedDept = document.getElementById('incident-affected-department')?.value.trim() || '';
        const affectedContact = document.getElementById('incident-affected-contact')?.value.trim() || '';

        // جمع خطة الإجراءات
        const actionPlan = this.collectActionPlanRows();

        // جمع المرفقات (مع معالجة الصور للرفع إلى Google Drive)
        let attachments = [...(this.currentAttachments || [])];

        const formData = {
            id: this.currentEditId || Utils.generateId('INCIDENT'),
            isoCode: document.getElementById('incident-iso-code').value.trim(),
            title: document.getElementById('incident-title').value.trim(),
            location: location,
            siteId: siteId,
            siteName: siteName,
            sublocation: sublocation,
            sublocationId: sublocationId,
            sublocationName: sublocationName,
            date: new Date(document.getElementById('incident-date').value).toISOString(),
            severity: document.getElementById('incident-severity').value,
            incidentType: document.getElementById('incident-type')?.value || '',
            reportedBy: reportedBy,
            employeeCode: employeeCode,
            employeeNumber: employeeCode,
            status: document.getElementById('incident-status').value,
            description: document.getElementById('incident-description').value.trim(),
            rootCause: document.getElementById('incident-root-cause')?.value.trim() || '',
            correctiveAction: document.getElementById('incident-corrective-action')?.value.trim() || '',
            preventiveAction: document.getElementById('incident-preventive-action')?.value.trim() || '',
            actionPlan: actionPlan,
            affectedType: affectedType,
            affectedCode: affectedCode,
            affectedName: affectedName,
            affectedJobTitle: affectedJob,
            affectedDepartment: affectedDept,
            affectedContact: affectedContact,
            image: imageBase64,
            attachments: attachments,
            closureDate: document.getElementById('incident-closure-date')?.value || null,
            actionOwner: document.getElementById('incident-action-owner')?.value.trim() || '',
            createdAt: this.currentEditId
                ? AppState.appData.incidents.find(i => i.id === this.currentEditId)?.createdAt
                : new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            createdBy: AppState.currentUser ? {
                id: AppState.currentUser.id || '',
                name: AppState.currentUser.name || AppState.currentUser.displayName || '',
                email: AppState.currentUser.email || ''
            } : null
        };

        if (!formData.title || !formData.location || !formData.severity || !formData.status) {
            Notification.error('يرجى ملء جميع الحقول المطلوبة');
            return;
        }

        Loading.show('جاري حفظ البيانات...');
        try {
            // حفظ البيانات أولاً (حفظ سريع)
            if (this.currentEditId) {
                const index = AppState.appData.incidents.findIndex(i => i.id === this.currentEditId);
                if (index !== -1) {
                    AppState.appData.incidents[index] = formData;
                }
                Notification.success('تم تحديث الحادث بنجاح');
            } else {
                AppState.appData.incidents.push(formData);
                Notification.success('تم تسجيل الحادث بنجاح');
            }

            // حفظ البيانات باستخدام window.DataManager
            if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                window.DataManager.save();
            } else {
                Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
            }

            // تحديث Dashboard
            if (typeof Dashboard !== 'undefined' && Dashboard.refreshIncidents) {
                Dashboard.refreshIncidents();
            }

            // إضافة/تحديث السجل
            if (this.currentEditId) {
                await this.updateRegistryEntry(formData);
            } else {
                await this.addToRegistry(formData);
            }

            // إغلاق النموذج فوراً
            Loading.hide();
            this.switchTab('incidents-list');

            // معالجة الملفات والإجراءات الإضافية في الخلفية (بدون تعطيل واجهة المستخدم)
            this.processIncidentBackgroundTasks(formData).catch(error => {
                Utils.safeError('خطأ في معالجة المهام الخلفية:', error);
            });

        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في حفظ الحادث:', error);
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    // معالجة المهام الخلفية بعد حفظ الحادث
    async processIncidentBackgroundTasks(formData) {
        try {
            // معالجة المرفقات ورفع الصور إلى Google Drive
            let needsUpdate = false;
            
            if (formData.attachments && Array.isArray(formData.attachments) && formData.attachments.length > 0) {
                try {
                    Utils.safeLog('Incidents: قبل processAttachments - عدد المرفقات: ' + formData.attachments.length);
                    const processedAttachments = await GoogleIntegration.processAttachments?.(
                        formData.attachments,
                        'Incidents'
                    ) || formData.attachments;
                    
                    if (JSON.stringify(processedAttachments) !== JSON.stringify(formData.attachments)) {
                        formData.attachments = processedAttachments;
                        needsUpdate = true;
                        Utils.safeLog('Incidents: تم معالجة المرفقات بنجاح');
                    }
                } catch (uploadError) {
                    Utils.safeError('خطأ في رفع المرفقات:', uploadError);
                }
            }

            // معالجة الصورة الرئيسية ورفعها إلى Google Drive
            if (formData.image && typeof formData.image === 'string' && formData.image.startsWith('data:')) {
                try {
                    const uploadResult = await GoogleIntegration.uploadFileToDrive?.(
                        formData.image,
                        `incident_${formData.id}_${Date.now()}.jpg`,
                        'image/jpeg',
                        'Incidents'
                    );
                    if (uploadResult && uploadResult.success) {
                        formData.image = uploadResult.directLink || uploadResult.shareableLink || formData.image;
                        needsUpdate = true;
                        Utils.safeLog('Incidents: تم رفع الصورة بنجاح');
                    }
                } catch (imageError) {
                    Utils.safeError('خطأ في رفع الصورة:', imageError);
                }
            }

            // تحديث البيانات في حالة معالجة الملفات
            if (needsUpdate) {
                const index = AppState.appData.incidents.findIndex(i => i.id === formData.id);
                if (index !== -1) {
                    AppState.appData.incidents[index] = formData;
                }
                
                // حفظ البيانات المحدثة
                if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                    window.DataManager.save();
                }
            }

            // حفظ تلقائي في Google Sheets
            await GoogleIntegration.autoSave('Incidents', AppState.appData.incidents);

            // إنشاء إجراءات تلقائية في Action Tracking إذا كانت هناك إجراءات في خطة الإجراءات
            if (formData.actionPlan && Array.isArray(formData.actionPlan) && formData.actionPlan.length > 0) {
                for (const action of formData.actionPlan) {
                    if (action.description && action.owner) {
                        try {
                            await GoogleIntegration.sendToAppsScript?.('createActionFromModule', {
                                sourceModule: 'Incidents',
                                sourceId: formData.id,
                                sourceData: {
                                    date: formData.date,
                                    description: action.description,
                                    correctiveAction: action.description,
                                    department: formData.affectedDepartment || '',
                                    location: formData.location || '',
                                    siteId: formData.siteId || '',
                                    siteName: formData.siteName || '',
                                    sublocation: formData.sublocation || '',
                                    sublocationId: formData.sublocationId || '',
                                    sublocationName: formData.sublocationName || '',
                                    severity: formData.severity || 'Medium',
                                    reportedBy: formData.reportedBy || '',
                                    owner: action.owner,
                                    dueDate: action.dueDate,
                                    actionType: action.actionType === 'preventive' ? 'Preventive' : 'Corrective',
                                    createdBy: formData.createdBy?.name || 'System',
                                    ...formData
                                }
                            });
                        } catch (actionError) {
                            Utils.safeError('خطأ في إنشاء إجراء تلقائي:', actionError);
                        }
                    }
                }
            }

            Utils.safeLog('Incidents: تم إكمال المهام الخلفية بنجاح');
        } catch (error) {
            Utils.safeError('خطأ في معالجة المهام الخلفية:', error);
        }
    },

    async showList() {
        this.currentEditId = null;
        const content = document.getElementById('incidents-content');
        if (content) {
            content.innerHTML = await this.renderMainView();
            this.setupEventListeners();
            this.loadIncidentsList();
        }
    },

    // نموذج إخطار عن حادث
    async showNotificationForm() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        const notificationNumber = `NOT-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}-${String((AppState.appData.incidentNotifications || []).length + 1).padStart(4, '0')}`;

        modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-bell ml-2"></i>
                        إخطار عن حادث
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="incident-notification-form" class="space-y-6">
                        <div class="grid grid-cols-2 gap-6">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">رقم الإخطار *</label>
                                <input type="text" id="notification-number" class="form-input" value="${notificationNumber}" readonly style="background-color: #f3f4f6;">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ ووقت الحادث *</label>
                                <input type="datetime-local" id="notification-date" class="form-input" required value="${new Date().toISOString().slice(0, 16)}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">مكان الحادث *</label>
                                <select id="notification-location" class="form-input" required>
                                    <option value="">اختر الموقع</option>
                                </select>
                            </div>
                            <div id="notification-sublocation-wrapper" style="display: none;">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-map-pin ml-2"></i>
                                    المكان الفرعي
                                </label>
                                <select id="notification-sublocation" class="form-input">
                                    <option value="">اختر المكان الفرعي</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الإدارة *</label>
                                <input type="text" id="notification-department" class="form-input" required placeholder="اسم الإدارة">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">نوع الحادث *</label>
                                <select id="notification-incident-type" class="form-input" required>
                                    <option value="">اختر نوع الحادث</option>
                                    <option value="إصابة عمل">إصابة عمل</option>
                                    <option value="حادث معدات">حادث معدات</option>
                                    <option value="أضرار ممتلكات">أضرار ممتلكات</option>
                                    <option value="حادث بيئي">حادث بيئي</option>
                                    <option value="آخر">آخر</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الإصابات</label>
                                <input type="text" id="notification-injuries" class="form-input" placeholder="وصف الإصابات إن وجدت">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الخسائر</label>
                                <input type="text" id="notification-losses" class="form-input" placeholder="وصف الخسائر إن وجدت">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الإجراءات المتخذة</label>
                                <textarea id="notification-actions" class="form-input" rows="3" placeholder="وصف الإجراءات المتخذة"></textarea>
                            </div>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">وصف مختصر للحادث *</label>
                            <textarea id="notification-description" class="form-input" rows="4" required placeholder="وصف مختصر للحادث"></textarea>
                        </div>
                        <div class="grid grid-cols-2 gap-6">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">اسم معد الإخطار *</label>
                                <input type="text" id="notification-reporter-name" class="form-input" required placeholder="اسم معد الإخطار">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">كود معد الإخطار</label>
                                <input type="text" id="notification-reporter-code" class="form-input" placeholder="الكود الوظيفي">
                            </div>
                        </div>
                        <div class="flex items-center justify-end gap-4 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">
                                إلغاء
                            </button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-paper-plane ml-2"></i>
                                إرسال الإخطار
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // ربط المواقع
        setTimeout(() => {
            const locationSelect = document.getElementById('notification-location');
            const sublocationWrapper = document.getElementById('notification-sublocation-wrapper');
            const sublocationSelect = document.getElementById('notification-sublocation');
            
            // دالة لتحديث قائمة الأماكن الفرعية
            const updateSublocationOptions = (siteId) => {
                if (!sublocationSelect || !sublocationWrapper) return;
                
                // مسح القائمة الحالية
                sublocationSelect.innerHTML = '<option value="">اختر المكان الفرعي</option>';
                
                if (!siteId) {
                    sublocationWrapper.style.display = 'none';
                    return;
                }

                // الحصول على الأماكن الفرعية للموقع المحدد
                const placeOptions = this.getPlaceOptions(siteId);
                
                if (placeOptions && placeOptions.length > 0) {
                    placeOptions.forEach(place => {
                        const option = document.createElement('option');
                        option.value = place.id;
                        option.textContent = place.name;
                        sublocationSelect.appendChild(option);
                    });
                    sublocationWrapper.style.display = 'block';
                } else {
                    sublocationWrapper.style.display = 'none';
                }
            };
            
            if (locationSelect) {
                // التأكد من تحميل إعدادات النماذج
                if (typeof Permissions !== 'undefined' && typeof Permissions.ensureFormSettingsState === 'function') {
                    Permissions.ensureFormSettingsState().then(() => {
                        // الحصول على المواقع من إعدادات النماذج
                        const sites = this.getSiteOptions();
                        
                        // إضافة المواقع إلى القائمة المنسدلة
                        sites.forEach(site => {
                            const option = document.createElement('option');
                            option.value = site.id;
                            option.textContent = site.name;
                            locationSelect.appendChild(option);
                        });
                    });
                } else {
                    // الحصول على المواقع من إعدادات النماذج
                    const sites = this.getSiteOptions();
                    
                    // إضافة المواقع إلى القائمة المنسدلة
                    sites.forEach(site => {
                        const option = document.createElement('option');
                        option.value = site.id;
                        option.textContent = site.name;
                        locationSelect.appendChild(option);
                    });
                }
                
                // إضافة event listener لتحديث الأماكن الفرعية عند تغيير الموقع
                locationSelect.addEventListener('change', (e) => {
                    const selectedSiteId = e.target.value;
                    updateSublocationOptions(selectedSiteId);
                });
            }

            // ربط كود معد الإخطار
            if (typeof EmployeeHelper !== 'undefined') {
                EmployeeHelper.setupEmployeeCodeSearch('notification-reporter-code', 'notification-reporter-name', (employee) => {
                    if (employee) {
                        const codeInput = document.getElementById('notification-reporter-code');
                        const nameInput = document.getElementById('notification-reporter-name');
                        if (codeInput) codeInput.value = employee.code || employee.employeeNumber || employee.sapId || '';
                        if (nameInput) nameInput.value = employee.name || employee.fullName || '';
                    }
                });
            }
        }, 100);

        // معالجة إرسال النموذج
        modal.querySelector('#incident-notification-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.handleNotificationSubmit(modal, notificationNumber);
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async handleNotificationSubmit(modal, notificationNumber) {
        try {
            Loading.show('جاري إرسال الإخطار...');

            // الحصول على بيانات الموقع والمكان الفرعي
            const locationSelect = document.getElementById('notification-location');
            const sublocationSelect = document.getElementById('notification-sublocation');
            
            const siteId = locationSelect?.value || '';
            const siteName = locationSelect?.options[locationSelect?.selectedIndex]?.text || siteId;
            const sublocationId = sublocationSelect?.value || '';
            const sublocationName = sublocationSelect?.options[sublocationSelect?.selectedIndex]?.text || sublocationId;
            
            const notificationData = {
                id: Utils.generateId('NOTIF'),
                notificationNumber: notificationNumber,
                date: new Date(document.getElementById('notification-date').value).toISOString(),
                location: siteName || siteId,
                siteId: siteId,
                siteName: siteName,
                sublocation: sublocationName || sublocationId,
                sublocationId: sublocationId,
                sublocationName: sublocationName,
                department: document.getElementById('notification-department').value,
                incidentType: document.getElementById('notification-incident-type').value,
                description: document.getElementById('notification-description').value,
                injuries: document.getElementById('notification-injuries').value || '',
                losses: document.getElementById('notification-losses').value || '',
                actions: document.getElementById('notification-actions').value || '',
                reporterName: document.getElementById('notification-reporter-name').value,
                reporterCode: document.getElementById('notification-reporter-code').value || '',
                createdAt: new Date().toISOString(),
                createdBy: AppState.currentUser ? {
                    id: AppState.currentUser.id || '',
                    name: AppState.currentUser.name || AppState.currentUser.displayName || '',
                    email: AppState.currentUser.email || ''
                } : null
            };

            // حفظ الإخطار في Google Sheets
            if (!AppState.appData.incidentNotifications) {
                AppState.appData.incidentNotifications = [];
            }
            AppState.appData.incidentNotifications.push(notificationData);
            
            // إنشاء تحقيق تلقائي (Prefilled)
            const investigationData = {
                id: Utils.generateId('INVEST'),
                notificationId: notificationData.id,
                notificationNumber: notificationNumber,
                title: `تحقيق في حادث - ${notificationData.incidentType}`,
                location: notificationData.location,
                siteId: notificationData.siteId,
                siteName: notificationData.siteName,
                sublocation: notificationData.sublocation,
                sublocationId: notificationData.sublocationId,
                sublocationName: notificationData.sublocationName,
                date: notificationData.date,
                department: notificationData.department,
                incidentType: notificationData.incidentType,
                description: notificationData.description,
                injuries: notificationData.injuries,
                losses: notificationData.losses,
                initialActions: notificationData.actions,
                reportedBy: notificationData.reporterName,
                employeeCode: notificationData.reporterCode,
                status: 'قيد التحقيق',
                severity: 'متوسطة',
                rootCause: '',
                correctiveAction: '',
                preventiveAction: '',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                createdBy: notificationData.createdBy
            };

            if (!AppState.appData.incidents) {
                AppState.appData.incidents = [];
            }
            AppState.appData.incidents.push(investigationData);
            
            // حفظ البيانات باستخدام window.DataManager
            if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                window.DataManager.save();
            } else {
                Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
            }

            // تحديث Dashboard
            if (typeof Dashboard !== 'undefined' && Dashboard.refreshIncidents) {
                Dashboard.refreshIncidents();
            }

            // إغلاق النموذج فوراً
            Loading.hide();
            Notification.success('تم إرسال الإخطار وإنشاء تحقيق تلقائي بنجاح');
            modal.remove();

            // معالجة المهام الخلفية بدون تعطيل واجهة المستخدم
            this.processNotificationBackgroundTasks(notificationData, investigationData).catch(error => {
                Utils.safeError('خطأ في معالجة المهام الخلفية:', error);
            });

            // فتح نموذج التحقيق للمستخدم
            setTimeout(() => {
                this.editIncident(investigationData.id);
            }, 500);

        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في إرسال الإخطار:', error);
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    // معالجة المهام الخلفية بعد حفظ الإخطار
    async processNotificationBackgroundTasks(notificationData, investigationData) {
        try {
            // حفظ في Google Sheets
            await GoogleIntegration.autoSave('IncidentNotifications', AppState.appData.incidentNotifications);

            // إضافة التحقيق إلى Google Sheets
            await GoogleIntegration.sendRequest({
                action: 'addIncident',
                data: investigationData
            });

            // إنشاء Action Record تلقائي
            if (notificationData.actions) {
                try {
                    await GoogleIntegration.sendToAppsScript?.('createActionFromModule', {
                        sourceModule: 'IncidentNotification',
                        sourceId: notificationData.id,
                        sourceData: {
                            date: notificationData.date,
                            description: notificationData.description,
                            correctiveAction: notificationData.actions,
                            department: notificationData.department,
                            location: notificationData.location,
                            siteId: notificationData.siteId,
                            siteName: notificationData.siteName,
                            sublocation: notificationData.sublocation,
                            sublocationId: notificationData.sublocationId,
                            sublocationName: notificationData.sublocationName,
                            severity: 'Medium',
                            reportedBy: notificationData.reporterName,
                            createdBy: notificationData.createdBy?.name || 'System',
                            ...notificationData
                        }
                    });
                } catch (actionError) {
                    Utils.safeError('خطأ في إنشاء Action Record:', actionError);
                }
            }

            Utils.safeLog('Incidents: تم إكمال المهام الخلفية للإخطار بنجاح');
        } catch (error) {
            Utils.safeError('خطأ في معالجة المهام الخلفية للإخطار:', error);
        }
    },

    async editIncident(id) {
        // التحقق من الصلاحيات
        const isAdmin = AppState.currentUser?.role === 'admin' ||
            (AppState.currentUser?.permissions && (
                AppState.currentUser.permissions.admin === true ||
                AppState.currentUser.permissions['manage-modules'] === true
            ));

        if (!isAdmin) {
            Notification.error('ليس لديك صلاحية لتعديل الحوادث. يجب أن تكون مدير النظام.');
            return;
        }

        const incident = AppState.appData.incidents.find(i => i.id === id);
        if (incident) await this.showForm(incident);
    },

    async viewIncident(id) {
        const incident = AppState.appData.incidents.find(i => i.id === id);
        if (!incident) return;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل الحادث</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="text-sm font-semibold text-gray-600">كود ISO:</label>
                                <p class="text-gray-800 font-mono">${Utils.escapeHTML(incident.isoCode || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">العنوان:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(incident.title || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الموقع:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(incident.location || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">التاريخ:</label>
                                <p class="text-gray-800">${incident.date ? Utils.formatDate(incident.date) : '-'}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الشدة:</label>
                                <span class="badge badge-${this.getSeverityBadgeClass(incident.severity)}">
                                    ${incident.severity || '-'}
                                </span>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">المبلغ:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(incident.reportedBy || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الكود الوظيفي:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(incident.employeeCode || incident.employeeNumber || '-')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الحالة:</label>
                                <span class="badge badge-${this.getStatusBadgeClass(incident.status)}">
                                    ${incident.status || '-'}
                                </span>
                            </div>
                            <div class="col-span-2">
                                <label class="text-sm font-semibold text-gray-600">الوصف:</label>
                                <p class="text-gray-800 whitespace-pre-wrap">${Utils.escapeHTML(incident.description || '')}</p>
                            </div>
                            ${incident.image ? `
                            <div class="col-span-2">
                                <label class="text-sm font-semibold text-gray-600">صورة توضيحية:</label>
                                <div class="mt-2">
                                    <img src="${incident.image}" alt="صورة الحادث" class="max-w-full h-auto rounded border" style="max-height: 400px;">
                                </div>
                            </div>
                            ` : ''}
                            ${incident.correctiveAction ? `
                            <div class="col-span-2">
                                <label class="text-sm font-semibold text-gray-600">الخطة التصحيحية:</label>
                                <p class="text-gray-800 whitespace-pre-wrap bg-gray-50 p-4 rounded border">${Utils.escapeHTML(incident.correctiveAction || '')}</p>
                            </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-secondary" onclick="Incidents.exportPDF('${incident.id}');">
                        <i class="fas fa-file-pdf ml-2"></i>تصدير PDF
                    </button>
                    <button class="btn-primary" onclick="Incidents.editIncident('${incident.id}'); this.closest('.modal-overlay').remove();">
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

    async deleteIncident(id) {
        // التحقق من الصلاحيات
        const isAdmin = AppState.currentUser?.role === 'admin' ||
            (AppState.currentUser?.permissions && (
                AppState.currentUser.permissions.admin === true ||
                AppState.currentUser.permissions['manage-modules'] === true
            ));

        if (!isAdmin) {
            Notification.error('ليس لديك صلاحية لحذف الحوادث. يجب أن تكون مدير النظام.');
            return;
        }

        if (!confirm('هل أنت متأكد من حذف هذا الحادث؟')) return;
        Loading.show();
        try {
            const deletedIncident = AppState.appData.incidents.find(i => i.id === id);
            AppState.appData.incidents = (AppState.appData.incidents || []).filter(i => i.id !== id);
            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }

            // حذف من Google Sheets
            if (deletedIncident) {
                await GoogleIntegration.sendRequest({
                    action: 'deleteIncident',
                    data: { incidentId: id }
                });
            }

            // حذف من السجل
            if (deletedIncident) {
                await this.removeFromRegistry(id);
            }

            // تحديث Dashboard
            if (typeof Dashboard !== 'undefined' && Dashboard.refreshIncidents) {
                Dashboard.refreshIncidents();
            }

            Loading.hide();
            Notification.success('تم حذف الحادث بنجاح');
            this.loadIncidentsList();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async exportPDF(id) {
        const incident = AppState.appData.incidents.find(i => i.id === id);
        if (!incident) {
            Notification.error('الحادث غير موجود');
            return;
        }

        try {
            Loading.show();

            const formCode = incident.isoCode || incident.id?.substring(0, 12) || 'INCIDENT-UNKNOWN';
            const formTitle = 'تقرير الحادث';

            // جمع الصور من attachments و image (حد أقصى صورتين)
            const images = [];
            if (incident.attachments && Array.isArray(incident.attachments)) {
                incident.attachments.forEach(att => {
                    if (images.length < 2 && att && (att.type?.startsWith('image/') || att.name?.match(/\.(jpg|jpeg|png|gif)$/i))) {
                        const imgSrc = att.directLink || att.shareableLink || att.cloudLink?.url || att.data || '';
                        if (imgSrc) images.push(imgSrc);
                    }
                });
            }
            if (images.length < 2 && incident.image) {
                const imgSrc = incident.image.startsWith('http') ? incident.image : incident.image;
                if (imgSrc) images.push(imgSrc);
            }

            // بناء قسم الصور بشكل منسق (مربعات) - حد أقصى صورتين
            let imagesSection = '';
            if (images.length > 0) {
                const maxImages = Math.min(images.length, 2); // حد أقصى صورتين
                const imageContainerStyle = 'display: inline-block; width: 48%; max-width: 350px; margin: 1%; vertical-align: top; text-align: center;';
                const imageFrameStyle = 'width: 100%; height: 300px; border: 3px solid #003865; border-radius: 12px; padding: 8px; background: #f8f9fa; box-shadow: 0 4px 8px rgba(0,0,0,0.1); display: flex; align-items: center; justify-content: center; overflow: hidden;';
                const imageStyle = 'max-width: 100%; max-height: 100%; object-fit: contain; border-radius: 8px;';
                imagesSection = `
                    <div class="section-title" style="margin-top: 30px; margin-bottom: 20px; font-weight: bold; font-size: 18px; color: #003865; border-bottom: 2px solid #003865; padding-bottom: 10px;">الصور المرفقة:</div>
                    <div style="text-align: center; margin: 20px 0; direction: rtl; display: flex; flex-wrap: wrap; justify-content: center; gap: 20px;">
                        ${images.slice(0, maxImages).map((img, idx) => `
                            <div style="${imageContainerStyle}">
                                <div style="${imageFrameStyle}">
                                    <img src="${img}" alt="صورة ${idx + 1}" style="${imageStyle}" onerror="this.parentElement.innerHTML='<div style=\\'color: #999; font-size: 14px;\\'>فشل تحميل الصورة</div>';">
                                </div>
                                <div style="margin-top: 10px; font-size: 13px; color: #555; font-weight: 600;">صورة ${idx + 1}</div>
                            </div>
                        `).join('')}
                    </div>
                `;
            }

            // بناء خطة الإجراءات
            let actionPlanSection = '';
            if (incident.actionPlan && Array.isArray(incident.actionPlan) && incident.actionPlan.length > 0) {
                const actionRows = incident.actionPlan.map(action => `
                    <tr>
                        <td style="padding: 8px; border: 1px solid #ddd;">${Utils.escapeHTML(action.actionType === 'corrective' ? 'إجراء تصحيحي' : 'إجراء وقائي')}</td>
                        <td style="padding: 8px; border: 1px solid #ddd;">${Utils.escapeHTML(action.description || '')}</td>
                        <td style="padding: 8px; border: 1px solid #ddd;">${Utils.escapeHTML(action.owner || '')}</td>
                        <td style="padding: 8px; border: 1px solid #ddd;">${action.dueDate ? Utils.formatDate(action.dueDate) : ''}</td>
                        <td style="padding: 8px; border: 1px solid #ddd;">${action.closedDate ? Utils.formatDate(action.closedDate) : ''}</td>
                        <td style="padding: 8px; border: 1px solid #ddd;">${Utils.escapeHTML(action.status === 'completed' ? 'تم إنجازه' : action.status === 'in_progress' ? 'تحت التنفيذ' : 'جار')}</td>
                    </tr>
                `).join('');
                actionPlanSection = `
                    <div class="section-title" style="margin-top: 30px; margin-bottom: 15px; font-weight: bold; font-size: 16px;">خطة الإجراءات التصحيحية والوقائية:</div>
                    <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
                        <thead>
                            <tr style="background-color: #f5f5f5;">
                                <th style="padding: 10px; border: 1px solid #ddd; text-align: right;">نوع الإجراء</th>
                                <th style="padding: 10px; border: 1px solid #ddd; text-align: right;">وصف الإجراء</th>
                                <th style="padding: 10px; border: 1px solid #ddd; text-align: right;">المسؤول</th>
                                <th style="padding: 10px; border: 1px solid #ddd; text-align: right;">تاريخ الاستحقاق</th>
                                <th style="padding: 10px; border: 1px solid #ddd; text-align: right;">تاريخ الإغلاق</th>
                                <th style="padding: 10px; border: 1px solid #ddd; text-align: right;">الحالة</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${actionRows}
                        </tbody>
                    </table>
                `;
            }

            const content = `
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
                    <tr><th style="padding: 8px; border: 1px solid #ddd; background-color: #f5f5f5; text-align: right;">كود ISO</th><td style="padding: 8px; border: 1px solid #ddd;">${Utils.escapeHTML(incident.isoCode || 'N/A')}</td></tr>
                    <tr><th style="padding: 8px; border: 1px solid #ddd; background-color: #f5f5f5; text-align: right;">العنوان</th><td style="padding: 8px; border: 1px solid #ddd;">${Utils.escapeHTML(incident.title || 'N/A')}</td></tr>
                    <tr><th style="padding: 8px; border: 1px solid #ddd; background-color: #f5f5f5; text-align: right;">الموقع</th><td style="padding: 8px; border: 1px solid #ddd;">${Utils.escapeHTML(incident.location || 'N/A')}</td></tr>
                    <tr><th style="padding: 8px; border: 1px solid #ddd; background-color: #f5f5f5; text-align: right;">التاريخ</th><td style="padding: 8px; border: 1px solid #ddd;">${incident.date ? Utils.formatDate(incident.date) : 'N/A'}</td></tr>
                    <tr><th style="padding: 8px; border: 1px solid #ddd; background-color: #f5f5f5; text-align: right;">الشدة</th><td style="padding: 8px; border: 1px solid #ddd;">${Utils.escapeHTML(incident.severity || 'N/A')}</td></tr>
                    <tr><th style="padding: 8px; border: 1px solid #ddd; background-color: #f5f5f5; text-align: right;">المبلغ</th><td style="padding: 8px; border: 1px solid #ddd;">${Utils.escapeHTML(incident.reportedBy || 'N/A')}</td></tr>
                    <tr><th style="padding: 8px; border: 1px solid #ddd; background-color: #f5f5f5; text-align: right;">الكود الوظيفي</th><td style="padding: 8px; border: 1px solid #ddd;">${Utils.escapeHTML(incident.employeeCode || incident.employeeNumber || 'N/A')}</td></tr>
                    <tr><th style="padding: 8px; border: 1px solid #ddd; background-color: #f5f5f5; text-align: right;">الحالة</th><td style="padding: 8px; border: 1px solid #ddd;">${Utils.escapeHTML(incident.status || 'N/A')}</td></tr>
                    ${incident.affectedName ? `<tr><th style="padding: 8px; border: 1px solid #ddd; background-color: #f5f5f5; text-align: right;">الطرف المتضرر</th><td style="padding: 8px; border: 1px solid #ddd;">${Utils.escapeHTML(incident.affectedName || 'N/A')}</td></tr>` : ''}
                    ${incident.incidentType ? `<tr><th style="padding: 8px; border: 1px solid #ddd; background-color: #f5f5f5; text-align: right;">نوع الحادث</th><td style="padding: 8px; border: 1px solid #ddd;">${Utils.escapeHTML(incident.incidentType || 'N/A')}</td></tr>` : ''}
                </table>
                <div class="section-title" style="margin-top: 20px; margin-bottom: 10px; font-weight: bold; font-size: 16px;">الوصف:</div>
                <div class="description" style="padding: 15px; background-color: #f9f9f9; border: 1px solid #ddd; border-radius: 4px; margin-bottom: 20px; white-space: pre-wrap;">${Utils.escapeHTML(incident.description || 'N/A')}</div>
                ${incident.rootCause ? `
                <div class="section-title" style="margin-top: 20px; margin-bottom: 10px; font-weight: bold; font-size: 16px;">الأسباب الجذرية:</div>
                <div class="description" style="padding: 15px; background-color: #f9f9f9; border: 1px solid #ddd; border-radius: 4px; margin-bottom: 20px; white-space: pre-wrap;">${Utils.escapeHTML(incident.rootCause || '')}</div>
                ` : ''}
                ${incident.correctiveAction ? `
                <div class="section-title" style="margin-top: 20px; margin-bottom: 10px; font-weight: bold; font-size: 16px;">الإجراءات التصحيحية الفورية:</div>
                <div class="description" style="padding: 15px; background-color: #f9f9f9; border: 1px solid #ddd; border-radius: 4px; margin-bottom: 20px; white-space: pre-wrap;">${Utils.escapeHTML(incident.correctiveAction || '')}</div>
                ` : ''}
                ${incident.preventiveAction ? `
                <div class="section-title" style="margin-top: 20px; margin-bottom: 10px; font-weight: bold; font-size: 16px;">الإجراءات الوقائية:</div>
                <div class="description" style="padding: 15px; background-color: #f9f9f9; border: 1px solid #ddd; border-radius: 4px; margin-bottom: 20px; white-space: pre-wrap;">${Utils.escapeHTML(incident.preventiveAction || '')}</div>
                ` : ''}
                ${actionPlanSection}
                ${imagesSection}
            `;

            const htmlContent = typeof FormHeader !== 'undefined' && FormHeader.generatePDFHTML
                ? FormHeader.generatePDFHTML(formCode, formTitle, content, false, true, { version: '1.0' }, incident.createdAt, incident.updatedAt)
                : `<html><head><style>body { font-family: 'Tahoma', Arial, sans-serif; direction: rtl; text-align: right; padding: 20px; } @media print { body { margin: 0; padding: 15px; } }</style></head><body>${content}</body></html>`;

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
                            Notification.success('تم تجهيز التقرير للطباعة/الحفظ كـ PDF');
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

    // تطبيق نظام الصلاحيات
    applyPermissions() {
        const isAdmin = AppState.currentUser?.role === 'admin' ||
            (AppState.currentUser?.permissions && (
                AppState.currentUser.permissions.admin === true ||
                AppState.currentUser.permissions['manage-modules'] === true
            ));

        // إخفاء/تعطيل عناصر للمستخدمين العاديين
        if (!isAdmin) {
            // إخفاء أزرار التعديل والحذف من الجدول
            document.querySelectorAll('[onclick*="editIncident"], [onclick*="deleteIncident"]').forEach(btn => {
                btn.style.display = 'none';
            });

            // تعطيل تعديل إعدادات المواقع (يتم التحقق في Backend أيضاً)
            const locationToggleBtn = document.getElementById('incident-location-toggle');
            if (locationToggleBtn) {
                locationToggleBtn.style.display = 'none';
            }
        } else {
            // إظهار جميع العناصر للمدير
            document.querySelectorAll('[onclick*="editIncident"], [onclick*="deleteIncident"]').forEach(btn => {
                btn.style.display = '';
            });
        }

        // التحقق من صلاحيات إضافة الإجراءات
        const addActionBtn = document.getElementById('add-action-plan-row');
        if (addActionBtn) {
            const canAddActions = isAdmin ||
                (AppState.currentUser?.permissions &&
                    AppState.currentUser.permissions['incidents-add-actions'] === true);
            if (!canAddActions) {
                addActionBtn.disabled = true;
                addActionBtn.title = 'ليس لديك صلاحية لإضافة إجراءات';
            }
        }
    },

    filterIncidents(searchTerm = '', statusFilter = '') {
        const incidents = AppState.appData.incidents || [];
        let filtered = incidents;

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(incident =>
                incident.title?.toLowerCase().includes(term) ||
                incident.location?.toLowerCase().includes(term) ||
                incident.reportedBy?.toLowerCase().includes(term) ||
                incident.isoCode?.toLowerCase().includes(term)
            );
        }

        if (statusFilter) {
            filtered = filtered.filter(incident => incident.status === statusFilter);
        }

        const tbody = document.querySelector('#incidents-table-container tbody');
        if (tbody) {
            tbody.innerHTML = filtered.length === 0 ?
                '<tr><td colspan="10" class="text-center text-gray-500 py-8">لا توجد نتائج</td></tr>' :
                filtered.map(incident => `
                    <tr>
                        <td>${Utils.escapeHTML(incident.title || '')}</td>
                        <td>${Utils.escapeHTML(incident.location || '')}</td>
                        <td>${incident.date ? Utils.formatDate(incident.date) : '-'}</td>
                        <td>
                            <span class="badge badge-${this.getSeverityBadgeClass(incident.severity)}">
                                ${incident.severity || '-'}
                            </span>
                        </td>
                        <td>${Utils.escapeHTML(incident.incidentType || '-')}</td>
                        <td>
                            ${Utils.escapeHTML(incident.affectedName || incident.reportedBy || '-')}
                            ${incident.affectedType ? `<div class="text-xs text-gray-500">${Utils.escapeHTML(incident.affectedType || '')}</div>` : ''}
                            ${incident.employeeCode ? `<div class="text-xs text-gray-400">${Utils.escapeHTML(incident.employeeCode || '')}</div>` : ''}
                        </td>
                        <td>
                            <span class="badge badge-${this.getStatusBadgeClass(incident.status)}">
                                ${incident.status || '-'}
                            </span>
                        </td>
                        <td>${this.renderWorkflowStatusBadge(incident)}</td>
                        <td>
                            <div class="flex items-center gap-2">
                                <button onclick="Incidents.viewIncident('${incident.id}')" class="btn-icon btn-icon-info">
                                    <i class="fas fa-eye"></i>
                                </button>
                                <button onclick="Incidents.editIncident('${incident.id}')" class="btn-icon btn-icon-primary">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button onclick="Incidents.manageWorkflow('${incident.id}')" class="btn-icon btn-icon-warning">
                                    <i class="fas fa-project-diagram"></i>
                                </button>
                                <button onclick="Incidents.deleteIncident('${incident.id}')" class="btn-icon btn-icon-danger">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        </td>
                    </tr>
                `).join('');
        }
    },

    setupAffectedAutocomplete(incidentData = null) {
        setTimeout(() => {
            if (typeof EmployeeHelper !== 'undefined') {
                EmployeeHelper.setupEmployeeCodeSearch('incident-affected-code', 'incident-affected-name', (employee) => {
                    if (!employee) return;
                    const nameInput = document.getElementById('incident-affected-name');
                    const jobInput = document.getElementById('incident-affected-job');
                    const deptInput = document.getElementById('incident-affected-department');
                    const contactInput = document.getElementById('incident-affected-contact');
                    const affectedTypeSelect = document.getElementById('incident-affected-type');

                    if (affectedTypeSelect) affectedTypeSelect.value = 'employee';
                    if (nameInput) nameInput.value = employee.name || employee.fullName || '';
                    if (jobInput) jobInput.value = employee.position || employee.jobTitle || '';
                    if (deptInput) deptInput.value = employee.department || employee.section || '';
                    if (contactInput) {
                        contactInput.value = employee.phone || employee.mobile || employee.email || '';
                    }
                });

                EmployeeHelper.setupAutocomplete('incident-affected-name', (employee) => {
                    if (!employee) return;
                    const codeInput = document.getElementById('incident-affected-code');
                    const jobInput = document.getElementById('incident-affected-job');
                    const deptInput = document.getElementById('incident-affected-department');
                    const contactInput = document.getElementById('incident-affected-contact');
                    const affectedTypeSelect = document.getElementById('incident-affected-type');

                    if (affectedTypeSelect) affectedTypeSelect.value = 'employee';
                    if (codeInput) codeInput.value = employee.code || '';
                    if (jobInput) jobInput.value = employee.position || employee.jobTitle || '';
                    if (deptInput) deptInput.value = employee.department || employee.section || '';
                    if (contactInput) {
                        contactInput.value = employee.phone || employee.mobile || employee.email || '';
                    }
                });
            }

            const initialType = incidentData?.affectedType || 'employee';
            this.handleAffectedTypeChange(initialType);
        }, 200);
    },

    handleAffectedTypeChange(selectedType = 'employee') {
        const codeInput = document.getElementById('incident-affected-code');
        const nameInput = document.getElementById('incident-affected-name');
        const jobInput = document.getElementById('incident-affected-job');
        const deptInput = document.getElementById('incident-affected-department');
        const contactInput = document.getElementById('incident-affected-contact');

        if (!nameInput) return;

        if (selectedType === 'employee') {
            if (codeInput) {
                codeInput.disabled = false;
                codeInput.placeholder = 'ادخل الكود الوظيفي';
            }
            nameInput.readOnly = true;
            if (jobInput) jobInput.readOnly = true;
            if (deptInput) deptInput.readOnly = true;
        } else {
            if (codeInput) {
                codeInput.disabled = true;
                codeInput.value = '';
                codeInput.placeholder = 'لا يتطلب كوداً';
            }
            nameInput.readOnly = false;
            if (jobInput) jobInput.readOnly = false;
            if (deptInput) deptInput.readOnly = false;
        }

        if (selectedType !== 'employee') {
            if (jobInput && !jobInput.value) jobInput.value = '';
            if (deptInput && !deptInput.value) deptInput.value = '';
            if (contactInput && !contactInput.value) contactInput.value = '';
        }
    },

    populateActionPlanRows(plan = []) {
        const tbody = document.getElementById('incident-action-plan-body');
        if (!tbody) return;

        tbody.innerHTML = '';

        if (!Array.isArray(plan) || plan.length === 0) {
            this.addActionPlanRow();
            return;
        }

        plan.forEach(item => this.addActionPlanRow(item));
    },

    addActionPlanRow(data = {}) {
        const tbody = document.getElementById('incident-action-plan-body');
        if (!tbody) return;

        const rowId = data.id || Utils.generateId('ACTPLAN');
        const tr = document.createElement('tr');
        tr.className = 'incident-action-row';
        tr.setAttribute('data-row-id', rowId);
        tr.innerHTML = `
            <td style="padding: 8px;">
                <select class="form-input" name="action-type" style="width: 100%;">
                    <option value="corrective" ${data.actionType === 'corrective' ? 'selected' : ''}>إجراء تصحيحي</option>
                    <option value="preventive" ${data.actionType === 'preventive' ? 'selected' : ''}>إجراء وقائي</option>
                </select>
            </td>
            <td style="padding: 8px;">
                <input type="text" class="form-input" name="action-description" value="${Utils.escapeHTML(data.description || '')}" placeholder="وصف الإجراء" style="width: 100%;">
            </td>
            <td style="padding: 8px;">
                <input type="text" class="form-input" name="action-owner" value="${Utils.escapeHTML(data.owner || '')}" placeholder="اسم المسؤول" style="width: 100%;">
            </td>
            <td style="padding: 8px;">
                <input type="date" class="form-input" name="action-due" value="${data.dueDate ? new Date(data.dueDate).toISOString().slice(0, 10) : ''}" style="width: 100%;">
            </td>
            <td style="padding: 8px;">
                <input type="date" class="form-input" name="action-closed" value="${data.closedDate ? new Date(data.closedDate).toISOString().slice(0, 10) : ''}" style="width: 100%;">
            </td>
            <td style="padding: 8px;">
                <select class="form-input" name="action-status" style="width: 100%;">
                    <option value="pending" ${data.status === 'pending' ? 'selected' : ''}>جار</option>
                    <option value="in_progress" ${data.status === 'in_progress' ? 'selected' : ''}>تحت التنفيذ</option>
                    <option value="completed" ${data.status === 'completed' ? 'selected' : ''}>تم إنجازه</option>
                </select>
            </td>
            <td style="padding: 8px; text-align: center;">
                <div class="flex items-center justify-center gap-2">
                    <button type="button" class="btn-icon btn-icon-primary" data-edit-action="${rowId}" title="تعديل">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button type="button" class="btn-icon btn-icon-danger" data-remove-action="${rowId}" title="حذف">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            </td>
        `;

        tbody.appendChild(tr);

        const removeBtn = tr.querySelector(`[data-remove-action="${rowId}"]`);
        if (removeBtn) {
            removeBtn.addEventListener('click', () => this.removeActionPlanRow(rowId));
        }

        // التأكد من أن الصف الجديد يظهر بشكل صحيح
        tr.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },

    removeActionPlanRow(rowId) {
        const tbody = document.getElementById('incident-action-plan-body');
        if (!tbody) return;

        const rows = tbody.querySelectorAll('.incident-action-row');
        if (rows.length <= 1) {
            Notification.warning('لا يمكن حذف الصف الأخير من خطة الإجراءات.');
            return;
        }

        const row = tbody.querySelector(`.incident-action-row[data-row-id="${rowId}"]`);
        if (row) {
            row.remove();
        }
    },

    collectActionPlanRows() {
        const rows = Array.from(document.querySelectorAll('#incident-action-plan-body .incident-action-row'));
        return rows.map(row => {
            const id = row.getAttribute('data-row-id') || Utils.generateId('ACTPLAN');
            const type = row.querySelector('[name="action-type"]')?.value || 'corrective';
            const description = row.querySelector('[name="action-description"]')?.value?.trim() || '';
            const owner = row.querySelector('[name="action-owner"]')?.value?.trim() || '';
            const dueDate = row.querySelector('[name="action-due"]')?.value || '';
            const closedDate = row.querySelector('[name="action-closed"]')?.value || '';
            const status = row.querySelector('[name="action-status"]')?.value || 'pending';

            return {
                id,
                actionType: type,
                description,
                owner,
                dueDate: dueDate ? new Date(dueDate).toISOString() : null,
                closedDate: closedDate ? new Date(closedDate).toISOString() : null,
                status,
                updatedAt: new Date().toISOString()
            };
        }).filter(item => item.description || item.owner || item.dueDate);
    },

    async handleAttachmentsChange(fileList) {
        if (!fileList || fileList.length === 0) return;

        const files = Array.from(fileList);
        const validFiles = [];

        for (const file of files) {
            if (file.size > 5 * 1024 * 1024) {
                Notification.error(`الملف ${file.name} يتجاوز الحد الأقصى (5MB)`);
                continue;
            }
            validFiles.push(file);
        }

        if (validFiles.length === 0) {
            return;
        }

        Loading.show('جاري معالجة المرفقات...');
        try {
            for (const file of validFiles) {
                const base64 = await this.readFileAsBase64(file);
                const attachment = this.normalizeAttachment({
                    id: Utils.generateId('ATT'),
                    name: file.name,
                    type: file.type,
                    data: base64,
                    size: Math.round(file.size / 1024)
                });
                this.currentAttachments.push(attachment);
            }
            this.renderAttachmentsList();
            const input = document.getElementById('incident-attachments-input');
            if (input) input.value = '';
        } catch (error) {
            Notification.error('فشل تحميل المرفقات: ' + error.message);
        } finally {
            Loading.hide();
        }
    },

    async readFileAsBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = (err) => reject(err);
            reader.readAsDataURL(file);
        });
    },

    normalizeAttachment(attachment) {
        if (!attachment) return null;
        const data = attachment.data || attachment.base64 || '';
        const size = attachment.size || (data ? Math.round((data.length * 3) / 4 / 1024) : 0);
        return {
            id: attachment.id || Utils.generateId('ATT'),
            name: attachment.name || 'attachment',
            type: attachment.type || 'application/octet-stream',
            data,
            size,
            createdAt: attachment.createdAt || new Date().toISOString()
        };
    },

    renderCloudStorageUploadButtons(prefix) {
        const availableServices = CloudStorageIntegration?.getAvailableServices() || [];
        if (availableServices.length === 0) {
            return '';
        }

        return `
            <div class="mt-3 mb-3 p-2 bg-blue-50 border border-blue-200 rounded">
                <label class="block text-xs font-semibold text-gray-700 mb-2">
                    <i class="fas fa-cloud ml-1"></i>
                    رفع إلى التخزين السحابي
                </label>
                <div class="flex items-center gap-2 flex-wrap">
                    ${availableServices.map(service => `
                        <button type="button" 
                                class="btn-secondary text-xs px-2 py-1" 
                                id="${prefix}-cloud-upload-${service}"
                                data-service="${service}"
                                title="رفع إلى ${CloudStorageIntegration.getServiceName(service)}">
                            <i class="fas fa-cloud-upload-alt ml-1"></i>
                            ${CloudStorageIntegration.getServiceName(service)}
                        </button>
                    `).join('')}
                </div>
            </div>
        `;
    },

    async handleCloudUpload(prefix, service) {
        const input = document.getElementById(`${prefix}-attachments-input`);
        if (!input || !input.files || input.files.length === 0) {
            Notification.warning('يرجى اختيار ملف أولاً');
            return;
        }

        const file = input.files[0];
        try {
            const result = await CloudStorageIntegration.uploadFile(service, file, file.name);

            // Add cloud link to attachments
            const attachment = {
                id: Utils.generateId('ATT'),
                name: file.name,
                type: file.type,
                size: Math.round(file.size / 1024),
                cloudLink: {
                    id: result.id,
                    url: result.url,
                    service: result.service,
                    fileName: result.fileName,
                    uploadedAt: result.uploadedAt
                },
                isCloud: true,
                createdAt: new Date().toISOString()
            };

            if (!this.currentAttachments) {
                this.currentAttachments = [];
            }
            this.currentAttachments.push(attachment);
            this.renderAttachmentsList();
            input.value = '';

            Notification.success(`تم رفع الملف إلى ${CloudStorageIntegration.getServiceName(service)} بنجاح`);
        } catch (error) {
            Utils.safeError('Cloud upload error:', error);
            Notification.error(error.message || 'فشل رفع الملف إلى السحابة');
        }
    },

    renderAttachmentsList() {
        const container = document.getElementById('incident-attachments-list');
        if (!container) return;

        if (!this.currentAttachments || this.currentAttachments.length === 0) {
            container.innerHTML = '<p class="text-sm text-gray-500">لا توجد مرفقات مضافة.</p>';
            return;
        }

        container.innerHTML = this.currentAttachments.map((attachment, index) => {
            const isCloud = attachment.cloudLink || attachment.isCloud;
            const cloudBadge = isCloud ? `
                <span class="badge badge-info text-xs">
                    <i class="fas fa-cloud ml-1"></i>
                    ${CloudStorageIntegration?.getServiceName(attachment.cloudLink?.service) || 'سحابي'}
                </span>
            ` : '';

            return `
                <div class="flex items-center justify-between bg-gray-50 border border-gray-200 rounded px-3 py-2" data-attachment-index="${index}">
                    <div class="flex items-center gap-2">
                        <i class="fas ${isCloud ? 'fa-cloud' : 'fa-paperclip'} text-blue-500"></i>
                        <div>
                            <div class="flex items-center gap-2">
                                <div class="text-sm font-medium text-gray-700">${Utils.escapeHTML(attachment.name || 'attachment')}</div>
                                ${cloudBadge}
                            </div>
                            <div class="text-xs text-gray-500">
                                ${attachment.size || 0} KB
                                ${isCloud && attachment.cloudLink?.url ? `
                                    <a href="${attachment.cloudLink.url}" target="_blank" class="text-blue-600 hover:underline mr-2">
                                        <i class="fas fa-external-link-alt ml-1"></i>فتح
                                    </a>
                                ` : ''}
                            </div>
                        </div>
                    </div>
                    <div class="flex items-center gap-2">
                        ${isCloud ? `
                            <button type="button" class="btn-icon btn-icon-info" title="تحميل من السحابة" data-attachment-cloud-download="${index}">
                                <i class="fas fa-cloud-download-alt"></i>
                            </button>
                        ` : ''}
                        <button type="button" class="btn-icon btn-icon-success" title="تحميل" data-attachment-download="${index}">
                            <i class="fas fa-download"></i>
                        </button>
                        <button type="button" class="btn-icon btn-icon-danger" title="حذف" data-attachment-remove="${index}">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        container.querySelectorAll('[data-attachment-remove]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(btn.getAttribute('data-attachment-remove'), 10);
                this.removeAttachment(idx);
            });
        });

        container.querySelectorAll('[data-attachment-download]').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.getAttribute('data-attachment-download'), 10);
                this.downloadAttachment(idx);
            });
        });

        container.querySelectorAll('[data-attachment-cloud-download]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const idx = parseInt(btn.getAttribute('data-attachment-cloud-download'), 10);
                const attachment = this.currentAttachments?.[idx];
                if (attachment && attachment.cloudLink) {
                    try {
                        await CloudStorageIntegration.downloadFile(attachment.cloudLink);
                        Notification.success('تم تحميل الملف بنجاح');
                    } catch (error) {
                        Notification.error(error.message || 'فشل تحميل الملف من السحابة');
                    }
                }
            });
        });
    },

    removeAttachment(index) {
        if (!this.currentAttachments) return;
        this.currentAttachments.splice(index, 1);
        this.renderAttachmentsList();
    },

    downloadAttachment(index) {
        const attachment = this.currentAttachments?.[index];
        if (!attachment || !attachment.data) return;

        const link = document.createElement('a');
        link.href = attachment.data;
        link.download = attachment.name || `attachment-${index + 1}`;
        document.body.appendChild(link);
        link.click();
        setTimeout(() => link.remove(), 0);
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
    }
};
// Export module to global scope
if (typeof window !== 'undefined') {
    window.Incidents = Incidents;
}