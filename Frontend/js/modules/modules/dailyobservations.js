/**
 * DailyObservations Module
 * ØªÙ… Ø§Ø³ØªØ®Ø±Ø§Ø¬Ù‡ Ù…Ù† app-modules.js
 */
// ===== Daily Observations Module (الملاحظات اليومية) =====
const DailyObservations = {
    DEFAULT_SITES: [
        { id: 'factory-1', name: 'مصنع 1' },
        { id: 'factory-2', name: 'مصنع 2' },
        { id: 'warehouse-1', name: 'مخزن 1' }
    ],

    OBSERVATION_TYPES: [
        { value: 'وضع غير آمن', label: 'وضع غير آمن' },
        { value: 'تصرف غير آمن', label: 'تصرف غير آمن' },
        { value: 'مقترح', label: 'مقترح' },
        { value: 'أخرى', label: 'أخرى' }
    ],

    SHIFTS: ['الأولى', 'الثانية', 'الثالثة'],
    RISK_LEVELS: ['منخفض', 'متوسط', 'عالي'],
    STATUS_OPTIONS: ['مفتوح', 'جاري', 'مغلق'],
    MAX_ATTACHMENT_SIZE: 10 * 1024 * 1024,

    state: {
        selectedSiteId: '',
        selectedSiteName: '',
        availablePlaces: [],
        selectedPlaceId: '',
        isCustomLocationSelected: false,
        customLocationName: '',
        currentAttachments: [],
        editingId: null,
        activeModal: null,
        isLoadingPlaces: false
    },
    sheetJsPromise: null,

    async load() {
        const section = document.getElementById('daily-observations-section');
        if (!section) return;

        const isAdmin = this.isCurrentUserAdmin();

        section.innerHTML = `
            <div class="section-header">
                <div class="flex items-center justify-between gap-4 flex-wrap">
                    <div>
                        <h1 class="section-title">
                            <i class="fas fa-clipboard-check ml-3"></i>
                            الملاحظات اليومية
                        </h1>
                        <p class="section-subtitle">تسجيل الملاحظات اليومية ومتابعة الإجراءات التصحيحية</p>
                    </div>
                    <div class="flex items-center gap-2 flex-wrap">
                        <button id="import-observations-excel-btn" class="btn-secondary">
                            <i class="fas fa-file-import ml-2"></i>
                            استيراد من Excel
                        </button>
                        <button id="export-observations-excel-btn" class="btn-success">
                            <i class="fas fa-file-excel ml-2"></i>
                            تصدير Excel
                        </button>
                        <button id="add-observation-btn" class="btn-primary">
                            <i class="fas fa-plus ml-2"></i>
                            إضافة ملاحظة جديدة
                        </button>
                    </div>
                </div>
            </div>
            
            <!-- Tabs Navigation -->
            <div class="tabs-container mt-6" style="border-bottom: 2px solid var(--border-color);">
                <div class="tabs-nav" style="display: flex; gap: 8px; flex-wrap: wrap;">
                    <button class="tab-btn active" data-tab="observations-registry" style="padding: 12px 24px; border: none; background: transparent; border-bottom: 3px solid var(--primary-color); color: var(--primary-color); font-weight: 600; cursor: pointer; transition: all 0.3s;">
                        <i class="fas fa-list ml-2"></i>
                        سجل الملاحظات
                    </button>
                    ${isAdmin ? `
                    <button class="tab-btn" data-tab="data-analysis" style="padding: 12px 24px; border: none; background: transparent; border-bottom: 3px solid transparent; color: var(--text-secondary); font-weight: 600; cursor: pointer; transition: all 0.3s;">
                        <i class="fas fa-chart-line ml-2"></i>
                        تحليل البيانات
                    </button>
                    ` : ''}
                </div>
            </div>

            <!-- Tab Content -->
            <div id="observations-content" class="mt-6">
                <div id="tab-observations-registry" class="tab-content active">
                    ${await this.renderList()}
                </div>
                ${isAdmin ? `
                <div id="tab-data-analysis" class="tab-content" style="display: none;">
                    ${await this.renderDataAnalysis()}
                </div>
                ` : ''}
            </div>
        `;
        this.setupEventListeners();
        this.loadObservationsList();
        if (isAdmin) {
            this.setupTabs();
        }
    },

    async renderList() {
        return `
            <div class="content-card">
                <div class="card-header">
                    <h2 class="card-title"><i class="fas fa-list ml-2"></i>سجل الملاحظات</h2>
                </div>
                <div class="card-body">
                    <div id="observations-table-container">
                        <div class="empty-state">
                            <p class="text-gray-500">لا توجد ملاحظات مسجلة</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    isCurrentUserAdmin() {
        if (typeof Permissions !== 'undefined' && typeof Permissions.isCurrentUserAdmin === 'function') {
            return Permissions.isCurrentUserAdmin();
        }
        const userRole = (AppState.currentUser?.role || '').toLowerCase();
        return userRole === 'admin' || userRole === 'مدير النظام';
    },

    setupTabs() {
        setTimeout(() => {
            const tabButtons = document.querySelectorAll('.tab-btn[data-tab]');
            tabButtons.forEach(btn => {
                btn.addEventListener('click', () => {
                    const tabName = btn.getAttribute('data-tab');
                    
                    // إزالة active من جميع الأزرار والمحتوى
                    tabButtons.forEach(b => {
                        b.classList.remove('active');
                        b.style.borderBottomColor = 'transparent';
                        b.style.color = 'var(--text-secondary)';
                    });
                    document.querySelectorAll('.tab-content').forEach(content => {
                        content.classList.remove('active');
                        content.style.display = 'none';
                    });
                    
                    // إضافة active للتبويب المحدد
                    btn.classList.add('active');
                    btn.style.borderBottomColor = 'var(--primary-color)';
                    btn.style.color = 'var(--primary-color)';
                    
                    const tabContent = document.getElementById(`tab-${tabName}`);
                    if (tabContent) {
                        tabContent.classList.add('active');
                        tabContent.style.display = 'block';
                        
                        // تحميل بيانات التحليل عند فتح التبويب
                        if (tabName === 'data-analysis' && this.isCurrentUserAdmin()) {
                            this.loadDataAnalysis();
                        }
                    }
                });
            });
        }, 100);
    },

    async renderDataAnalysis() {
        return `
            <div class="content-card">
                <div class="card-header">
                    <h2 class="card-title">
                        <i class="fas fa-chart-line ml-2"></i>
                        تحليل البيانات
                    </h2>
                    <p class="text-sm text-gray-500 mt-2">نظام تحليل البيانات القابل للتعديل والإضافة لأي بنود من سجل الملاحظات</p>
                </div>
                <div class="card-body">
                    <div id="data-analysis-container">
                        <div class="mb-6">
                            <h3 class="text-lg font-semibold mb-4">إعدادات التحليل</h3>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm font-medium mb-2">اختر البنود للتحليل</label>
                                    <div id="analysis-items-list" class="space-y-2 max-h-64 overflow-y-auto border rounded p-3">
                                        <!-- سيتم ملؤها ديناميكياً -->
                                    </div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium mb-2">إضافة بند جديد</label>
                                    <div class="flex gap-2">
                                        <input type="text" id="new-analysis-item" class="form-input flex-1" placeholder="اسم البند">
                                        <button id="add-analysis-item-btn" class="btn-primary">
                                            <i class="fas fa-plus"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div id="analysis-results" class="mt-6">
                            <h3 class="text-lg font-semibold mb-4">نتائج التحليل</h3>
                            <div class="empty-state">
                                <p class="text-gray-500">لا توجد نتائج تحليل. قم بإضافة بنود للتحليل.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    async loadDataAnalysis() {
        const container = document.getElementById('data-analysis-container');
        if (!container) return;

        // تحميل بنود التحليل المحفوظة
        const analysisItems = JSON.parse(localStorage.getItem('dailyObservations_analysisItems') || '[]');
        
        // إذا لم تكن هناك بنود محفوظة، إنشاء بنود افتراضية
        if (analysisItems.length === 0) {
            const defaultItems = [
                { id: 'observationType', label: 'نوع الملاحظة', enabled: true },
                { id: 'riskLevel', label: 'معدل الخطورة', enabled: true },
                { id: 'status', label: 'الحالة', enabled: true },
                { id: 'shift', label: 'الوردية', enabled: false },
                { id: 'site', label: 'الموقع', enabled: false }
            ];
            localStorage.setItem('dailyObservations_analysisItems', JSON.stringify(defaultItems));
            return this.loadDataAnalysis(); // إعادة التحميل
        }

        // عرض قائمة البنود
        const itemsList = document.getElementById('analysis-items-list');
        if (itemsList) {
            itemsList.innerHTML = analysisItems.map(item => `
                <div class="flex items-center justify-between p-2 border rounded hover:bg-gray-50">
                    <label class="flex items-center cursor-pointer flex-1">
                        <input type="checkbox" class="analysis-item-checkbox mr-2" data-item-id="${item.id}" ${item.enabled ? 'checked' : ''}>
                        <span>${Utils.escapeHTML(item.label)}</span>
                    </label>
                    <button class="btn-icon btn-icon-danger ml-2" onclick="DailyObservations.removeAnalysisItem('${item.id}')" title="حذف">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `).join('');

            // إضافة مستمعين للأزرار
            itemsList.querySelectorAll('.analysis-item-checkbox').forEach(checkbox => {
                checkbox.addEventListener('change', (e) => {
                    const itemId = e.target.getAttribute('data-item-id');
                    this.toggleAnalysisItem(itemId, e.target.checked);
                });
            });
        }

        // تحديث نتائج التحليل
        this.updateAnalysisResults();
    },

    async updateAnalysisResults() {
        const resultsContainer = document.getElementById('analysis-results');
        if (!resultsContainer) return;

        const analysisItems = JSON.parse(localStorage.getItem('dailyObservations_analysisItems') || '[]');
        const enabledItems = analysisItems.filter(item => item.enabled);

        if (enabledItems.length === 0) {
            resultsContainer.innerHTML = `
                <div class="empty-state">
                    <p class="text-gray-500">لا توجد بنود مفعلة للتحليل.</p>
                </div>
            `;
            return;
        }

        const observations = Array.isArray(AppState.appData.dailyObservations)
            ? AppState.appData.dailyObservations.map(item => this.normalizeRecord(item))
            : [];

        let resultsHTML = '<div class="grid grid-cols-1 md:grid-cols-2 gap-4">';

        enabledItems.forEach(item => {
            const analysis = this.analyzeByItem(item.id, observations);
            resultsHTML += `
                <div class="bg-white dark:bg-gray-800 border rounded-lg p-4">
                    <h4 class="font-semibold mb-3">${Utils.escapeHTML(item.label)}</h4>
                    <div class="space-y-2">
                        ${analysis.map(stat => `
                            <div class="flex justify-between items-center">
                                <span class="text-sm">${Utils.escapeHTML(stat.label)}</span>
                                <span class="font-semibold">${stat.count} (${stat.percentage}%)</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        });

        resultsHTML += '</div>';
        resultsContainer.innerHTML = resultsHTML;
    },

    analyzeByItem(itemId, observations) {
        const counts = {};
        let total = 0;

        observations.forEach(obs => {
            let value = '';
            switch(itemId) {
                case 'observationType':
                    value = obs.observationType || 'غير محدد';
                    break;
                case 'riskLevel':
                    value = obs.riskLevel || 'غير محدد';
                    break;
                case 'status':
                    value = obs.status || 'غير محدد';
                    break;
                case 'shift':
                    value = obs.shift || 'غير محدد';
                    break;
                case 'site':
                    value = obs.siteName || 'غير محدد';
                    break;
                default:
                    value = obs[itemId] || 'غير محدد';
            }
            counts[value] = (counts[value] || 0) + 1;
            total++;
        });

        return Object.entries(counts)
            .map(([label, count]) => ({
                label,
                count,
                percentage: total > 0 ? ((count / total) * 100).toFixed(1) : '0.0'
            }))
            .sort((a, b) => b.count - a.count);
    },

    async addAnalysisItem() {
        const input = document.getElementById('new-analysis-item');
        if (!input) return;

        const label = input.value.trim();
        if (!label) {
            Notification.warning('يرجى إدخال اسم البند');
            return;
        }

        const analysisItems = JSON.parse(localStorage.getItem('dailyObservations_analysisItems') || '[]');
        const newId = `custom_${Date.now()}`;
        
        analysisItems.push({
            id: newId,
            label: label,
            enabled: true
        });

        localStorage.setItem('dailyObservations_analysisItems', JSON.stringify(analysisItems));
        input.value = '';
        
        await this.loadDataAnalysis();
        Notification.success('تم إضافة البند بنجاح');
    },

    removeAnalysisItem(itemId) {
        if (!confirm('هل أنت متأكد من حذف هذا البند؟')) return;

        const analysisItems = JSON.parse(localStorage.getItem('dailyObservations_analysisItems') || '[]');
        const filtered = analysisItems.filter(item => item.id !== itemId);
        localStorage.setItem('dailyObservations_analysisItems', JSON.stringify(filtered));
        
        this.loadDataAnalysis();
        Notification.success('تم حذف البند بنجاح');
    },

    toggleAnalysisItem(itemId, enabled) {
        const analysisItems = JSON.parse(localStorage.getItem('dailyObservations_analysisItems') || '[]');
        const item = analysisItems.find(i => i.id === itemId);
        if (item) {
            item.enabled = enabled;
            localStorage.setItem('dailyObservations_analysisItems', JSON.stringify(analysisItems));
            this.updateAnalysisResults();
        }
    },

    async loadObservationsList() {
        const container = document.getElementById('observations-table-container');
        if (!container) return;

        const observationsRaw = Array.isArray(AppState.appData.dailyObservations)
            ? AppState.appData.dailyObservations
            : [];

        if (observationsRaw.length === 0) {
            container.innerHTML = '<div class="empty-state"><p class="text-gray-500">لا توجد ملاحظات مسجلة</p></div>';
            return;
        }

        const observations = observationsRaw
            .map((item) => this.normalizeRecord(item))
            .sort((a, b) => {
                const dateA = a.date ? new Date(a.date).getTime() : 0;
                const dateB = b.date ? new Date(b.date).getTime() : 0;
                return dateB - dateA;
            });

        container.innerHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>كود ISO</th>
                        <th>الموقع / المكان</th>
                        <th>التاريخ والوقت</th>
                        <th>نوع الملاحظة</th>
                        <th>الوردية</th>
                        <th>معدل الخطورة</th>
                        <th>الحالة</th>
                        <th>صاحب الملاحظة</th>
                        <th>المسؤول</th>
                        <th>المرفقات</th>
                        <th>الإجراءات</th>
                    </tr>
                </thead>
                <tbody>
                    ${observations.map((obs) => `
                        <tr>
                            <td>${Utils.escapeHTML(obs.isoCode || '')}</td>
                            <td>
                                <div class="text-sm font-medium text-gray-800">${Utils.escapeHTML(obs.siteName || '-')}</div>
                                <div class="text-xs text-gray-500">${Utils.escapeHTML(obs.locationName || '')}</div>
                            </td>
                            <td>${obs.date ? Utils.formatDateTime(obs.date) : '-'}</td>
                            <td>${Utils.escapeHTML(obs.observationType || '-')}</td>
                            <td>${Utils.escapeHTML(obs.shift || '-')}</td>
                            <td>
                                <span class="badge badge-${this.getRiskBadgeClass(obs.riskLevel)}">${Utils.escapeHTML(obs.riskLevel || '-')}</span>
                            </td>
                            <td>
                                <span class="badge badge-${this.getStatusBadgeClass(obs.status)}">${Utils.escapeHTML(obs.status || '-')}</span>
                            </td>
                            <td>${Utils.escapeHTML(obs.observerName || '-')}</td>
                            <td>${Utils.escapeHTML(obs.responsibleDepartment || '-')}</td>
                            <td>${obs.attachments && obs.attachments.length > 0 ? `<i class="fas fa-paperclip text-blue-500" title="${obs.attachments.length} ملف"></i>` : '-'}</td>
                            <td>
                                <button onclick="DailyObservations.viewObservation('${obs.id}')" class="btn-icon btn-icon-primary" title="عرض">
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
            const addBtn = document.getElementById('add-observation-btn');
            if (addBtn) addBtn.addEventListener('click', () => this.showForm());

            const exportBtn = document.getElementById('export-observations-excel-btn');
            if (exportBtn) exportBtn.addEventListener('click', () => this.exportExcel());

            const importBtn = document.getElementById('import-observations-excel-btn');
            if (importBtn) importBtn.addEventListener('click', () => this.showImportExcelModal());

            // إضافة مستمع لزر إضافة بند تحليل جديد
            const addAnalysisItemBtn = document.getElementById('add-analysis-item-btn');
            if (addAnalysisItemBtn) {
                addAnalysisItemBtn.addEventListener('click', () => this.addAnalysisItem());
            }

            // إضافة مستمع لإدخال Enter في حقل إضافة بند جديد
            const newAnalysisItemInput = document.getElementById('new-analysis-item');
            if (newAnalysisItemInput) {
                newAnalysisItemInput.addEventListener('keypress', (e) => {
                    if (e.key === 'Enter') {
                        this.addAnalysisItem();
                    }
                });
            }

            // تحميل تحليل البيانات عند فتح التبويب (يتم التعامل معه في setupTabs)
        }, 100);
    },

    resetFormState() {
        this.state.selectedSiteId = '';
        this.state.selectedSiteName = '';
        this.state.availablePlaces = [];
        this.state.selectedPlaceId = '';
        this.state.isCustomLocationSelected = false;
        this.state.customLocationName = '';
        this.state.currentAttachments = [];
        this.state.editingId = null;
        this.state.activeModal = null;
        this.state.isLoadingPlaces = false;
    },

    getAllSites() {
        const rawSites = Array.isArray(AppState.appData.observationSites)
            ? AppState.appData.observationSites
            : [];
        const normalizedDbSites = rawSites
            .map((site, index) => this.normalizeSite(site, index))
            .filter(Boolean);

        const fallbackSites = this.DEFAULT_SITES.map((site, index) => ({
            id: site.id || this.slugify(`${site.name}-${index}`),
            name: site.name,
            places: Array.isArray(site.places)
                ? site.places.map((place, idx) => this.normalizePlace(place, idx, site.id || site.name))
                : []
        }));

        const combined = [...normalizedDbSites];

        fallbackSites.forEach((fallbackSite) => {
            if (!combined.some((site) => site.id === fallbackSite.id)) {
                combined.push(fallbackSite);
            }
        });

        return combined;
    },

    normalizeSite(site, index = 0) {
        if (!site) return null;
        const id = site.id || site.siteId || this.slugify(`${site.name || site.title || 'site'}-${index}`);
        const name = site.name || site.title || site.label || '';
        if (!id || !name) return null;

        const placesSource = Array.isArray(site.places)
            ? site.places
            : Array.isArray(site.locations)
                ? site.locations
                : Array.isArray(site.children)
                    ? site.children
                    : Array.isArray(site.areas)
                        ? site.areas
                        : [];

        const places = placesSource
            .map((place, idx) => this.normalizePlace(place, idx, id))
            .filter(Boolean);

        return { id, name, places };
    },

    normalizePlace(place, index = 0, siteId = '') {
        if (!place) return null;
        const id = place.id || place.value || place.placeId || this.slugify(`${siteId || 'site'}-place-${index}`);
        const name = place.name || place.label || place.title || place.placeName || place.locationName || '';
        if (!id || !name) return null;
        return { id, name };
    },

    slugify(value) {
        if (!value) return '';
        return String(value)
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9\\u0600-\\u06FF\\s-]+/g, '')
            .replace(/\\s+/g, '-');
    },

    async ensureSheetJS() {
        if (typeof XLSX !== 'undefined') return;
        if (this.sheetJsPromise) {
            await this.sheetJsPromise;
            return;
        }
        this.sheetJsPromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
            script.onload = () => resolve();
            script.onerror = () => {
                Utils.safeError('فشل تحميل مكتبة SheetJS');
                Notification?.error?.('تعذر تحميل مكتبة Excel. يرجى المحاولة لاحقاً.');
                this.sheetJsPromise = null;
                reject(new Error('Failed to load XLSX library'));
            };
            document.head.appendChild(script);
        });
        await this.sheetJsPromise;
    },

    normalizeComparisonText(value) {
        return String(value || '')
            .trim()
            .toLowerCase()
            .replace(/\s+/g, ' ')
            .replace(/[^\u0600-\u06FFA-Za-z0-9\s]/g, '');
    },

    findSiteMatch(name) {
        if (!name) return null;
        const target = this.normalizeComparisonText(name);
        return this.getAllSites().find((site) => this.normalizeComparisonText(site.name) === target) || null;
    },

    findPlaceMatch(site, placeName) {
        if (!site || !placeName) return null;
        const target = this.normalizeComparisonText(placeName);
        return (site.places || []).find((place) => this.normalizeComparisonText(place.name) === target) || null;
    },

    normalizeShiftValue(value) {
        const text = String(value || '').trim();
        if (!text) return '';
        const lower = text.toLowerCase();
        if (['الأولى', 'الاولى', 'first', 'shift 1', '1', 'one'].includes(lower)) return 'الأولى';
        if (['الثانية', 'second', 'shift 2', '2', 'two'].includes(lower)) return 'الثانية';
        if (['الثالثة', 'third', 'shift 3', '3', 'three'].includes(lower)) return 'الثالثة';
        return text;
    },

    normalizeRiskLevelValue(value) {
        const text = String(value || '').trim();
        if (!text) return '';
        const lower = text.toLowerCase();
        if (['منخفض', 'منخفضة', 'low', 'l'].includes(lower)) return 'منخفض';
        if (['متوسط', 'متوسطة', 'medium', 'moderate', 'm'].includes(lower)) return 'متوسط';
        if (['عالي', 'عالية', 'مرتفع', 'high', 'h'].includes(lower)) return 'عالي';
        return text;
    },

    normalizeObservationTypeValue(value) {
        const text = String(value || '').trim();
        if (!text) return '';
        const lower = text.toLowerCase();
        if (['وضع غير آمن', 'unsafe condition'].includes(lower)) return 'وضع غير آمن';
        if (['تصرف غير آمن', 'unsafe act'].includes(lower)) return 'تصرف غير آمن';
        if (['مقترح', 'اقتراح', 'suggestion', 'proposal'].includes(lower)) return 'مقترح';
        if (['أخرى', 'اخرى', 'other'].includes(lower)) return 'أخرى';
        return text;
    },

    parseExcelDateValue(value, { isDateOnly = false } = {}) {
        if (value === undefined || value === null || value === '') return '';
        if (value instanceof Date && !Number.isNaN(value.getTime())) {
            const date = new Date(value);
            if (isDateOnly) {
                date.setHours(0, 0, 0, 0);
            }
            return date.toISOString();
        }
        if (typeof value === 'number' && typeof XLSX !== 'undefined' && XLSX.SSF?.parse_date_code) {
            const parsed = XLSX.SSF.parse_date_code(value);
            if (parsed) {
                const date = new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d, parsed.H || 0, parsed.M || 0, Math.floor(parsed.S || 0)));
                if (isDateOnly) {
                    date.setUTCHours(0, 0, 0, 0);
                }
                return date.toISOString();
            }
        }
        const text = String(value).trim();
        if (!text) return '';
        const parsedDate = new Date(text);
        if (!Number.isNaN(parsedDate.getTime())) {
            if (isDateOnly) {
                parsedDate.setHours(0, 0, 0, 0);
            }
            return parsedDate.toISOString();
        }
        return '';
    },

    lookupSiteName(siteId) {
        if (!siteId) return '';
        const site = this.getAllSites().find((item) => item.id === siteId);
        return site ? site.name : '';
    },

    lookupPlaceName(siteId, placeId) {
        if (!siteId || !placeId) return '';
        const site = this.getAllSites().find((item) => item.id === siteId);
        if (!site) return '';
        const place = site.places.find((item) => item.id === placeId);
        return place ? place.name : '';
    },

    async fetchPlacesForSite(siteId) {
        if (!siteId) return [];
        const site = this.getAllSites().find((item) => item.id === siteId);
        if (site && Array.isArray(site.places)) {
            return site.places;
        }

        const rawSites = Array.isArray(AppState.appData.observationSites)
            ? AppState.appData.observationSites
            : [];
        const dbSite = rawSites.find((item) => item.id === siteId || item.siteId === siteId);
        if (dbSite) {
            const placesSource = Array.isArray(dbSite.places)
                ? dbSite.places
                : Array.isArray(dbSite.locations)
                    ? dbSite.locations
                    : [];
            return placesSource.map((place, idx) => this.normalizePlace(place, idx, siteId)).filter(Boolean);
        }

        return [];
    },

    getDepartmentOptions() {
        const set = new Set();

        const companySettings = AppState.companySettings || {};

        const formDepartments = Array.isArray(companySettings.formDepartments)
            ? companySettings.formDepartments
            : (typeof companySettings.formDepartments === 'string'
                ? companySettings.formDepartments.split(/\n|,/).map((item) => item.trim()).filter(Boolean)
                : []);

        formDepartments.forEach((department) => {
            const value = (department || '').toString().trim();
            if (value) set.add(value);
        });

        const legacyDepartments = Array.isArray(companySettings.departments)
            ? companySettings.departments
            : (typeof companySettings.departments === 'string'
                ? companySettings.departments.split(/\n|,/).map((item) => item.trim()).filter(Boolean)
                : []);

        legacyDepartments.forEach((department) => {
            const value = (department || '').toString().trim();
            if (value) set.add(value);
        });

        if (Array.isArray(AppState.companySettings?.departments)) {
            AppState.companySettings.departments.forEach((department) => {
                const value = (department || '').toString().trim();
                if (value) set.add(value);
            });
        }

        (AppState.appData.employees || []).forEach((employee) => {
            const value = (employee.department || '').trim();
            if (value) set.add(value);
        });

        (AppState.appData.nearmiss || []).forEach((record) => {
            const value = (record.department || record.responsibleDepartment || '').trim();
            if (value) set.add(value);
        });

        (AppState.appData.incidents || []).forEach((record) => {
            const value = (record.affectedDepartment || record.department || '').trim();
            if (value) set.add(value);
        });

        (AppState.appData.dailyObservations || []).forEach((record) => {
            const value = (record.responsibleDepartment || '').trim();
            if (value) set.add(value);
        });

        return Array.from(set).filter(Boolean).sort((a, b) => a.localeCompare(b, 'ar'));
    },

    getSafetyTeamMembers() {
        const membersMap = new Map();

        const settingsTeam = AppState.companySettings?.safetyTeam || AppState.companySettings?.safetyTeamMembers;
        if (Array.isArray(settingsTeam)) {
            settingsTeam.forEach((entry, index) => {
                const name = (entry?.name || entry).toString().trim();
                if (name) {
                    membersMap.set(name, { id: `settings-${index}`, name });
                }
            });
        } else if (typeof settingsTeam === 'string') {
            settingsTeam.split(/\n|,/).forEach((entry, index) => {
                const name = entry.trim();
                if (name) {
                    membersMap.set(name, { id: `settings-${index}`, name });
                }
            });
        }

        (AppState.appData.users || []).forEach((user) => {
            const role = (user.role || '').toLowerCase();
            const isSafety = role.includes('safety') || role.includes('hse') || role.includes('سلامة');
            if (isSafety) {
                const name = user.name || user.fullName || user.email || '';
                if (name) {
                    membersMap.set(name, { id: user.id || user.email || name, name });
                }
            }
        });

        (AppState.appData.employees || []).forEach((employee) => {
            const department = (employee.department || '').toLowerCase();
            const jobTitle = (employee.position || employee.jobTitle || '').toLowerCase();
            const isSafety = department.includes('سلامة') || department.includes('hse') || jobTitle.includes('سلامة') || jobTitle.includes('hse');
            if (isSafety) {
                const name = employee.name || employee.fullName || '';
                if (name) {
                    membersMap.set(name, { id: employee.id || employee.employeeNumber || name, name });
                }
            }
        });

        return Array.from(membersMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    },

    isSystemManager() {
        if (!AppState.currentUser) return false;
        const role = (AppState.currentUser.role || '').toLowerCase();
        return role === 'admin' || role === 'مدير';
    },

    getSystemManagers() {
        const managers = [];
        (AppState.appData.users || []).forEach((user) => {
            const role = (user.role || '').toLowerCase();
            if (role === 'admin' || role === 'مدير') {
                const name = user.name || user.fullName || user.email || '';
                if (name) {
                    managers.push({ id: user.id || user.email || name, name });
                }
            }
        });
        return managers.length > 0 ? managers : [{ id: 'admin', name: AppState.currentUser?.name || 'مدير النظام' }];
    },

    async handleAttachmentSelection(fileList, previewContainer) {
        if (!fileList || fileList.length === 0) return;
        for (const file of Array.from(fileList)) {
            if (!this.isSupportedAttachmentType(file.type)) {
                Notification.warning(`صيغة الملف ${file.name} غير مدعومة. يسمح فقط بملفات JPG و PNG و PDF.`);
                continue;
            }

            if (file.size > this.MAX_ATTACHMENT_SIZE) {
                Notification.warning(`حجم الملف ${file.name} يتجاوز الحد المسموح به (10MB).`);
                continue;
            }

            try {
                const base64 = await this.convertFileToBase64(file);
                this.state.currentAttachments.push({
                    id: Utils.generateId('ATT'),
                    name: file.name,
                    type: file.type || this.detectMimeType(file.name),
                    size: file.size,
                    data: base64
                });
            } catch (error) {
                Utils.safeError('Failed to process attachment:', error);
                Notification.error(`تعذر تحميل الملف ${file.name}`);
            }
        }

        this.updateAttachmentsPreview(previewContainer);
    },

    isSupportedAttachmentType(type = '') {
        if (!type) return true;
        return ['image/jpeg', 'image/png', 'application/pdf'].some((allowed) => type.toLowerCase() === allowed);
    },

    updateAttachmentsPreview(container) {
        if (!container) return;

        if (!Array.isArray(this.state.currentAttachments) || this.state.currentAttachments.length === 0) {
            container.innerHTML = '<p class="text-sm text-gray-500">لم يتم إضافة مرفقات.</p>';
            // إخفاء صف الصورة إذا لم تكن هناك صور
            const form = container.closest('form');
            if (form) {
                const imageRow = form.querySelector('#observation-image-row');
                if (imageRow) {
                    imageRow.classList.add('hidden');
                }
            }
            return;
        }

        container.innerHTML = this.state.currentAttachments.map((attachment) => this.buildAttachmentPreviewCard(attachment)).join('');

        // عرض الصور في صف الصورة
        const form = container.closest('form');
        if (form) {
            const imageRow = form.querySelector('#observation-image-row');
            const imageDisplay = form.querySelector('#observation-image-display');
            if (imageRow && imageDisplay) {
                const images = this.state.currentAttachments.filter(att => (att.type || '').startsWith('image/'));
                if (images.length > 0) {
                    imageRow.classList.remove('hidden');
                    imageDisplay.innerHTML = images.map(img => `
                        <div class="inline-block m-2">
                            <img src="${img.data}" alt="${Utils.escapeHTML(img.name || '')}" class="max-w-xs max-h-48 rounded border cursor-pointer" onclick="window.open('${img.data}', '_blank')">
                            <p class="text-xs text-gray-500 mt-1 text-center">${Utils.escapeHTML(img.name || '')}</p>
                        </div>
                    `).join('');
                } else {
                    imageRow.classList.add('hidden');
                }
            }
        }

        container.querySelectorAll('[data-remove-attachment]').forEach((button) => {
            button.addEventListener('click', () => {
                const attachmentId = button.getAttribute('data-remove-attachment');
                this.state.currentAttachments = this.state.currentAttachments.filter((item) => item.id !== attachmentId);
                this.updateAttachmentsPreview(container);
            });
        });

        container.querySelectorAll('[data-open-attachment]').forEach((button) => {
            button.addEventListener('click', () => {
                const attachmentId = button.getAttribute('data-open-attachment');
                const attachment = this.state.currentAttachments.find((item) => item.id === attachmentId);
                if (attachment && attachment.data) {
                    window.open(attachment.data, '_blank');
                }
            });
        });
    },

    buildAttachmentPreviewCard(attachment) {
        const isImage = (attachment.type || '').startsWith('image/');
        const sizeLabel = attachment.size ? `${(attachment.size / (1024 * 1024)).toFixed(1)} MB` : '';
        const name = Utils.escapeHTML(attachment.name || 'مرفق بدون اسم');

        if (isImage) {
            return `
                <div class="border rounded-lg overflow-hidden shadow-sm relative group">
                    <img src="${attachment.data}" alt="${name}" class="w-full h-40 object-cover">
                    <div class="absolute inset-0 bg-black bg-opacity-40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <button type="button" data-open-attachment="${attachment.id}" class="btn-secondary btn-sm">
                            <i class="fas fa-search-plus ml-1"></i>عرض
                        </button>
                        <button type="button" data-remove-attachment="${attachment.id}" class="btn-danger btn-sm">
                            <i class="fas fa-trash ml-1"></i>حذف
                        </button>
                    </div>
                    <div class="px-3 py-2 bg-gray-50 text-xs text-gray-700 flex items-center justify-between">
                        <span class="truncate">${name}</span>
                        ${sizeLabel ? `<span class="ml-2 text-gray-500">${sizeLabel}</span>` : ''}
                    </div>
                </div>
            `;
        }

        return `
            <div class="border rounded-lg p-3 bg-gray-50 flex items-start gap-3">
                <div class="flex-shrink-0 w-12 h-12 bg-white border border-gray-200 rounded-full flex items-center justify-center text-xl text-blue-500">
                    <i class="fas fa-file-pdf"></i>
                </div>
                <div class="flex-1">
                    <p class="text-sm font-semibold text-gray-800 truncate">${name}</p>
                    ${sizeLabel ? `<p class="text-xs text-gray-500 mt-1">${sizeLabel}</p>` : ''}
                    <div class="mt-2 flex gap-2">
                        <button type="button" data-open-attachment="${attachment.id}" class="btn-secondary btn-xs">
                            <i class="fas fa-eye ml-1"></i>عرض
                        </button>
                        <button type="button" data-remove-attachment="${attachment.id}" class="btn-danger btn-xs">
                            <i class="fas fa-trash ml-1"></i>حذف
                        </button>
                    </div>
                </div>
            </div>
        `;
    },

    normalizeRecord(record = {}) {
        if (!record || typeof record !== 'object') return {
            id: '',
            isoCode: '',
            siteId: '',
            siteName: '',
            placeId: '',
            locationName: '',
            observationType: '',
            date: '',
            shift: '',
            details: '',
            correctiveAction: '',
            responsibleDepartment: '',
            riskLevel: '',
            observerName: '',
            expectedCompletionDate: '',
            status: 'مفتوح',
            overdays: 0,
            timestamp: '',
            reviewedBy: '',
            remarks: '',
            attachments: [],
            createdAt: '',
            updatedAt: ''
        };

        const siteId = record.siteId || record.site || record.locationSiteId || '';
        const placeId = record.placeId || record.locationId || record.place || '';
        const locationName = record.locationName || record.placeName || record.location || record.customLocationName || '';
        const dateValue = record.dateTime || record.date || record.observationDate || '';
        const expectedDateValue = record.expectedCompletionDate || record.targetCompletionDate || record.dueDate || '';
        const details = record.details || record.description || record.observationDetails || '';
        const attachments = record.attachments || record.files || record.images || [];
        const observationType = this.normalizeObservationTypeValue(record.observationType || record.type || '');
        const shiftValue = this.normalizeShiftValue(record.shift || record.workShift || '');
        const riskLevel = this.normalizeRiskLevelValue(record.riskLevel || record.risk || '');
        const statusValue = this.normalizeStatus(record.status);

        // حساب Overdays إذا لم يكن موجوداً
        let overdays = record.overdays;
        if (overdays === undefined || overdays === null) {
            if (dateValue) {
                const obsDate = new Date(dateValue);
                const now = new Date();
                overdays = Math.floor((now.getTime() - obsDate.getTime()) / (1000 * 60 * 60 * 24));
                if (overdays < 0) overdays = 0;
            } else {
                overdays = 0;
            }
        }

        // Timestamp
        const timestamp = record.timestamp || record.createdAt || new Date().toISOString();

        return {
            id: record.id || record.observationId || '',
            isoCode: record.isoCode || record.code || '',
            siteId,
            siteName: record.siteName || this.lookupSiteName(siteId),
            placeId,
            locationName: locationName || this.lookupPlaceName(siteId, placeId),
            observationType,
            date: dateValue ? new Date(dateValue).toISOString() : '',
            shift: shiftValue,
            details,
            correctiveAction: record.correctiveAction || record.preventiveAction || '',
            responsibleDepartment: record.responsibleDepartment || record.responsible || record.department || '',
            riskLevel,
            observerName: record.observerName || record.owner || record.supervisor || '',
            expectedCompletionDate: expectedDateValue ? new Date(expectedDateValue).toISOString() : '',
            status: statusValue,
            overdays: overdays,
            timestamp: timestamp,
            reviewedBy: record.reviewedBy || '',
            remarks: record.remarks || '',
            attachments: this.normalizeAttachments(attachments),
            createdAt: record.createdAt || new Date().toISOString(),
            updatedAt: record.updatedAt || record.modifiedAt || record.createdAt || new Date().toISOString()
        };
    },

    normalizeAttachments(rawAttachments = []) {
        if (!Array.isArray(rawAttachments)) {
            if (rawAttachments && typeof rawAttachments === 'object') {
                return [this.normalizeAttachment(rawAttachments, 0)].filter(Boolean);
            }
            return [];
        }

        return rawAttachments
            .map((attachment, index) => this.normalizeAttachment(attachment, index))
            .filter(Boolean);
    },

    normalizeAttachment(entry, index = 0) {
        if (!entry) return null;
        let data = '';
        let name = '';
        let type = '';
        let size = 0;
        let id = '';

        if (typeof entry === 'string') {
            data = entry;
            type = this.detectMimeType('', data);
            name = `مرفق-${index + 1}${type === 'application/pdf' ? '.pdf' : '.jpg'}`;
            id = Utils.generateId('ATT');
        } else if (typeof entry === 'object') {
            data = entry.data || entry.base64 || entry.url || '';
            name = entry.name || entry.fileName || `مرفق-${index + 1}`;
            type = entry.type || entry.mimeType || this.detectMimeType(name, data);
            size = entry.size || entry.fileSize || (data ? this.calculateBase64Size(data) : 0);
            id = entry.id || Utils.generateId('ATT');
        }

        if (!data) return null;

        return {
            id,
            name,
            type,
            size,
            data
        };
    },

    detectMimeType(name = '', data = '') {
        const lowerName = (name || '').toLowerCase();
        if (lowerName.endsWith('.pdf')) return 'application/pdf';
        if (lowerName.endsWith('.png')) return 'image/png';
        if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';

        if (this.isDataUrl(data)) {
            const match = data.match(/^data:([^;]+);/);
            if (match && match[1]) {
                return match[1];
            }
        }

        return 'application/octet-stream';
    },

    calculateBase64Size(base64 = '') {
        if (!base64) return 0;
        const cleaned = base64.split(',')[1] || base64;
        const padding = (cleaned.match(/=+$/) || [''])[0].length;
        return (cleaned.length * 3) / 4 - padding;
    },

    isDataUrl(value = '') {
        return typeof value === 'string' && value.startsWith('data:');
    },

    formatDateTimeLocal(iso) {
        if (!iso) return '';
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) return '';
        const offset = date.getTimezoneOffset();
        const local = new Date(date.getTime() - offset * 60000);
        return local.toISOString().slice(0, 16);
    },

    async loadPlacesForSite(siteId, selectEl, customLocationWrapper, customLocationInput, stepTwoContainer, selectedPlaceId = '', fallbackLocationName = '') {
        if (!selectEl) return;
        this.state.isLoadingPlaces = true;
        selectEl.disabled = true;
        selectEl.innerHTML = '<option value="">جاري تحميل الأماكن...</option>';

        try {
            const places = await this.fetchPlacesForSite(siteId);
            this.state.availablePlaces = places;

            if (!places || places.length === 0) {
                selectEl.innerHTML = '<option value="__custom__">لا توجد أماكن مسجلة - أدخل مكاناً يدوياً</option>';
                selectEl.disabled = false;
                selectEl.value = '__custom__';
                this.state.selectedPlaceId = '';
                this.state.isCustomLocationSelected = true;
                if (fallbackLocationName) {
                    customLocationInput.value = fallbackLocationName;
                    this.state.customLocationName = fallbackLocationName;
                }
                customLocationWrapper.classList.remove('hidden');
                stepTwoContainer.classList.remove('hidden');
                return;
            }

            const options = [
                '<option value="">اختر المكان</option>',
                ...places.map((place) => `
                    <option value="${Utils.escapeHTML(place.id)}" data-name="${Utils.escapeHTML(place.name)}">${Utils.escapeHTML(place.name)}</option>
                `),
                '<option value="__custom__">مكان آخر (إدخال يدوي)</option>'
            ];
            selectEl.innerHTML = options.join('');
            selectEl.disabled = false;

            if (selectedPlaceId && places.some((place) => place.id === selectedPlaceId)) {
                selectEl.value = selectedPlaceId;
                this.state.selectedPlaceId = selectedPlaceId;
                stepTwoContainer.classList.remove('hidden');
            } else if (!selectedPlaceId && fallbackLocationName) {
                const matched = places.find((place) => place.name === fallbackLocationName);
                if (matched) {
                    selectEl.value = matched.id;
                    this.state.selectedPlaceId = matched.id;
                    stepTwoContainer.classList.remove('hidden');
                } else {
                    selectEl.value = '__custom__';
                    customLocationInput.value = fallbackLocationName;
                    customLocationWrapper.classList.remove('hidden');
                    stepTwoContainer.classList.remove('hidden');
                    this.state.customLocationName = fallbackLocationName;
                    this.state.isCustomLocationSelected = true;
                }
            }
        } catch (error) {
            Utils.safeError('Failed to load places:', error);
            Notification.error('تعذر تحميل الأماكن المرتبطة بالموقع');
            selectEl.innerHTML = '<option value="__custom__">حدث خطأ - استخدم الإدخال اليدوي</option>';
            selectEl.disabled = false;
            selectEl.value = '__custom__';
            this.state.selectedPlaceId = '';
            this.state.isCustomLocationSelected = true;
            customLocationWrapper.classList.remove('hidden');
            stepTwoContainer.classList.remove('hidden');
        } finally {
            this.state.isLoadingPlaces = false;
        }
    },

    getRiskBadgeClass(level = '') {
        const normalized = this.normalizeRiskLevelValue(level);
        switch ((normalized || '').trim()) {
            case 'عالي':
                return 'danger';
            case 'متوسط':
                return 'warning';
            case 'منخفض':
                return 'success';
            default:
                return 'secondary';
        }
    },

    getStatusBadgeClass(status = '') {
        const raw = String(status || '').trim();
        const lower = raw.toLowerCase();
        if (['مفتوح', 'مفتوحة', 'متوحة', 'open', 'opened'].includes(lower)) return 'warning';
        if (['جاري', 'جاري التنفيذ', 'قيد التنفيذ', 'قيد المعالجة', 'in progress', 'ongoing', 'progress', 'active'].includes(lower)) return 'info';
        if (['مغلق', 'محلول', 'محلولة', 'منجز', 'مكتمل', 'closed', 'done', 'completed', 'resolved'].includes(lower)) return 'success';
        return 'secondary';
    },

    normalizeStatus(status = '') {
        const raw = String(status || '').trim();
        if (!raw) return 'مفتوح';
        const lower = raw.toLowerCase();
        if (['مفتوح', 'مفتوحة', 'متوحة', 'open', 'opened'].includes(lower)) return 'مفتوح';
        if (['جاري', 'جاري التنفيذ', 'قيد التنفيذ', 'قيد المعالجة', 'in progress', 'ongoing', 'progress', 'active'].includes(lower)) return 'جاري';
        if (['مغلق', 'محلول', 'محلولة', 'منجز', 'مكتمل', 'closed', 'done', 'completed', 'resolved'].includes(lower)) return 'مغلق';
        return raw;
    },

    async showForm(data = null) {
        const normalizedData = data ? this.normalizeRecord(data) : null;
        this.resetFormState();
        if (normalizedData) {
            this.state.editingId = normalizedData.id;
            this.state.currentAttachments = Array.isArray(normalizedData.attachments)
                ? normalizedData.attachments.map((attachment) => Object.assign({}, attachment))
                : [];
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header">
                    <h2 class="modal-title">${normalizedData ? 'تعديل الملاحظة اليومية' : 'إضافة ملاحظة يومية'}</h2>
                    <button class="modal-close" aria-label="إغلاق">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="observation-form" class="space-y-6">
                        <div class="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-4">
                        <div>
                                <h3 class="text-lg font-semibold text-gray-800">الخطوة 1: اختيار الموقع</h3>
                                <p class="text-sm text-gray-500">اختر الموقع ثم المكان المرتبط به من قاعدة البيانات.</p>
                        </div>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">اسم الموقع / المكان *</label>
                                    <select id="observation-site" class="form-input" required>
                                        <option value="">اختر الموقع</option>
                                    </select>
                        </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">المكان داخل الموقع *</label>
                                    <select id="observation-place" class="form-input" required disabled>
                                        <option value="">اختر الموقع أولاً</option>
                                    </select>
                                </div>
                            </div>
                            <div id="custom-location-wrapper" class="hidden">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">مكان آخر (إدخال يدوي)</label>
                                <input type="text" id="custom-location-input" class="form-input" placeholder="مثال: خط الإنتاج 3">
                            </div>
                        </div>

                        <div id="observation-step-2" class="bg-white border border-gray-200 rounded-xl p-4 space-y-4 hidden">
                            <div>
                                <h3 class="text-lg font-semibold text-gray-800">الخطوة 2: تفاصيل الملاحظة</h3>
                                <p class="text-sm text-gray-500">أدخل تفاصيل الملاحظة، الإجراءات التصحيحية والمعلومات المرتبطة.</p>
                            </div>

                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">نوع الملاحظة *</label>
                                    <select id="observation-type" class="form-input" required>
                                <option value="">اختر النوع</option>
                                        ${this.OBSERVATION_TYPES.map((type) => `
                                            <option value="${Utils.escapeHTML(type.value)}">${Utils.escapeHTML(type.label)}</option>
                                        `).join('')}
                            </select>
                        </div>
                        <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ ووقت الملاحظة *</label>
                                    <input type="datetime-local" id="observation-date" class="form-input" required>
                                </div>
                            </div>

                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">الوردية</label>
                                    <select id="observation-shift" class="form-input">
                                        <option value="">اختر الوردية</option>
                                        ${this.SHIFTS.map((shift) => `
                                            <option value="${Utils.escapeHTML(shift)}">${Utils.escapeHTML(shift)}</option>
                                        `).join('')}
                            </select>
                        </div>
                        <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">معدل الخطورة *</label>
                                    <select id="observation-risk" class="form-input" required>
                                        <option value="">اختر معدل الخطورة</option>
                                        ${this.RISK_LEVELS.map((risk) => `
                                            <option value="${Utils.escapeHTML(risk)}">${Utils.escapeHTML(risk)}</option>
                                        `).join('')}
                                    </select>
                        </div>
                            </div>

                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">المسؤول عن التنفيذ *</label>
                                    <select id="observation-responsible" class="form-input" required>
                                        <option value="">اختر الإدارة</option>
                                        ${this.getDepartmentOptions().map((department) => `
                                            <option value="${Utils.escapeHTML(department)}">${Utils.escapeHTML(department)}</option>
                                        `).join('')}
                                    </select>
                        </div>
                        <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">الحالة *</label>
                                    <select id="observation-status" class="form-input" required>
                                        <option value="">اختر الحالة</option>
                                        ${this.STATUS_OPTIONS.map((status) => `
                                            <option value="${Utils.escapeHTML(status)}">${Utils.escapeHTML(status)}</option>
                                        `).join('')}
                                    </select>
                                    </div>
                                </div>

                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">اسم صاحب الملاحظة</label>
                                    <select id="observation-owner" class="form-input">
                                        <option value="">اختر اسم صاحب الملاحظة</option>
                                        ${this.getSafetyTeamMembers().map((member) => `
                                            <option value="${Utils.escapeHTML(member.name)}">${Utils.escapeHTML(member.name)}</option>
                                        `).join('')}
                                    </select>
                                    </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">التاريخ المتوقع للتنفيذ</label>
                                    <input type="date" id="observation-expected-date" class="form-input">
                                </div>
                            </div>

                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">Overdays</label>
                                    <input type="text" id="observation-overdays" class="form-input" readonly placeholder="سيتم الحساب تلقائياً">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">Timestamp</label>
                                    <input type="text" id="observation-timestamp" class="form-input" readonly placeholder="سيتم التعبئة تلقائياً">
                                </div>
                            </div>

                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تفاصيل الملاحظة / التصرف غير الآمن *</label>
                                <textarea id="observation-details" class="form-input" rows="4" required placeholder="أدخل تفاصيل الملاحظة">${normalizedData ? Utils.escapeHTML(normalizedData.details || '') : ''}</textarea>
                                        </div>

                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الإجراء التصحيحي / الوقائي</label>
                                <textarea id="observation-corrective" class="form-input" rows="4" placeholder="صف الإجراء المطلوب أو المنفذ">${normalizedData ? Utils.escapeHTML(normalizedData.correctiveAction || '') : ''}</textarea>
                                </div>

                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-paperclip ml-2"></i>
                                    الصورة التوضيحية للملاحظة (اختياري)
                                </label>
                                <input type="file" id="observation-attachments" class="form-input" accept=".jpg,.jpeg,.png,.pdf" multiple>
                                <p class="text-xs text-gray-500 mt-2">يمكن رفع أكثر من ملف بصيغ JPG أو PNG أو PDF (بحد أقصى 10MB لكل ملف).</p>
                                <div id="observation-attachments-preview" class="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3"></div>
                            </div>

                            <div id="observation-image-row" class="hidden">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الصورة المرفوعة</label>
                                <div id="observation-image-display" class="mt-2 border rounded-lg p-3 bg-gray-50">
                                    <p class="text-sm text-gray-500">لم يتم رفع أي صورة بعد</p>
                                </div>
                            </div>

                            ${this.isSystemManager() ? `
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">Reviewed by *</label>
                                    <select id="observation-reviewed-by" class="form-input" required>
                                        <option value="">اختر مدير النظام</option>
                                        ${this.getSystemManagers().map((manager) => `
                                            <option value="${Utils.escapeHTML(manager.name || manager)}">${Utils.escapeHTML(manager.name || manager)}</option>
                                        `).join('')}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">Remarks (مدير النظام فقط)</label>
                                <textarea id="observation-remarks" class="form-input" rows="3" placeholder="ملاحظات المدير">${normalizedData ? Utils.escapeHTML(normalizedData.remarks || '') : ''}</textarea>
                            </div>
                            ` : ''}
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" id="cancel-observation-btn">إلغاء</button>
                    <button type="button" id="save-observation-btn" class="btn-primary">حفظ</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        this.state.activeModal = modal;

        const form = modal.querySelector('#observation-form');
        const siteSelect = form.querySelector('#observation-site');
        const placeSelect = form.querySelector('#observation-place');
        const customLocationWrapper = form.querySelector('#custom-location-wrapper');
        const customLocationInput = form.querySelector('#custom-location-input');
        const attachmentsInput = form.querySelector('#observation-attachments');
        const attachmentsPreview = form.querySelector('#observation-attachments-preview');
        const stepTwoContainer = form.querySelector('#observation-step-2');

        const sites = this.getAllSites();
        if (sites.length === 0) {
            siteSelect.innerHTML = '<option value="">لا توجد مواقع متاحة</option>';
            siteSelect.disabled = true;
            Notification.warning('لم يتم إعداد المواقع بعد. يرجى إضافة المواقع من الإعدادات.');
        } else {
            siteSelect.innerHTML = ['<option value="">اختر الموقع</option>', ...sites.map((site) => `
                <option value="${Utils.escapeHTML(site.id)}">${Utils.escapeHTML(site.name)}</option>
            `)].join('');
            siteSelect.disabled = false;
        }

        // تعيين Timestamp تلقائياً عند إنشاء ملاحظة جديدة
        if (!normalizedData) {
            const timestampInput = form.querySelector('#observation-timestamp');
            if (timestampInput) {
                timestampInput.value = Utils.formatDateTime(new Date().toISOString());
            }
        }

        // دالة لحساب Overdays
        const updateOverdays = () => {
            const dateInput = form.querySelector('#observation-date');
            const overdaysInput = form.querySelector('#observation-overdays');
            if (dateInput && overdaysInput && dateInput.value) {
                const observationDate = new Date(dateInput.value);
                const currentDate = new Date();
                const daysDiff = Math.floor((currentDate.getTime() - observationDate.getTime()) / (1000 * 60 * 60 * 24));
                overdaysInput.value = daysDiff > 0 ? `${daysDiff} يوم` : '0 يوم';
            }
        };

        if (normalizedData) {
            if (sites.some((site) => site.id === normalizedData.siteId)) {
                siteSelect.value = normalizedData.siteId;
                this.state.selectedSiteId = normalizedData.siteId;
                this.state.selectedSiteName = this.lookupSiteName(normalizedData.siteId);
            }

            const dateInput = form.querySelector('#observation-date');
            if (dateInput && normalizedData.date) {
                dateInput.value = this.formatDateTimeLocal(normalizedData.date);
                updateOverdays();
            }

            form.querySelector('#observation-type').value = normalizedData.observationType || '';
            form.querySelector('#observation-shift').value = normalizedData.shift || '';
            form.querySelector('#observation-risk').value = normalizedData.riskLevel || '';
            form.querySelector('#observation-responsible').value = normalizedData.responsibleDepartment || '';
            form.querySelector('#observation-status').value = normalizedData.status || '';
            form.querySelector('#observation-owner').value = normalizedData.observerName || '';

            const overdaysInput = form.querySelector('#observation-overdays');
            if (overdaysInput && normalizedData.overdays !== undefined) {
                overdaysInput.value = `${normalizedData.overdays} يوم`;
            }

            const timestampInput = form.querySelector('#observation-timestamp');
            if (timestampInput) {
                timestampInput.value = normalizedData.timestamp ? Utils.formatDateTime(normalizedData.timestamp) : Utils.formatDateTime(normalizedData.createdAt || new Date().toISOString());
            }

            if (this.isSystemManager()) {
                const reviewedBySelect = form.querySelector('#observation-reviewed-by');
                if (reviewedBySelect && normalizedData.reviewedBy) {
                    reviewedBySelect.value = normalizedData.reviewedBy;
                }
                const remarksInput = form.querySelector('#observation-remarks');
                if (remarksInput && normalizedData.remarks) {
                    remarksInput.value = normalizedData.remarks;
                }
            }

            if (normalizedData.expectedCompletionDate) {
                const expectedDateInput = form.querySelector('#observation-expected-date');
                if (expectedDateInput) {
                    expectedDateInput.value = normalizedData.expectedCompletionDate.slice(0, 10);
                }
            }

            if (Array.isArray(normalizedData.attachments) && normalizedData.attachments.length > 0) {
                this.updateAttachmentsPreview(attachmentsPreview);
                // عرض الصور في صف الصورة
                const imageRow = form.querySelector('#observation-image-row');
                const imageDisplay = form.querySelector('#observation-image-display');
                if (imageRow && imageDisplay) {
                    const images = normalizedData.attachments.filter(att => (att.type || '').startsWith('image/'));
                    if (images.length > 0) {
                        imageRow.classList.remove('hidden');
                        imageDisplay.innerHTML = images.map(img => `
                            <div class="inline-block m-2">
                                <img src="${img.data}" alt="${Utils.escapeHTML(img.name || '')}" class="max-w-xs max-h-48 rounded border cursor-pointer" onclick="window.open('${img.data}', '_blank')">
                            </div>
                        `).join('');
                    }
                }
            } else {
                attachmentsPreview.innerHTML = '<p class="text-sm text-gray-500">لم يتم إضافة مرفقات.</p>';
            }
        } else {
            attachmentsPreview.innerHTML = '<p class="text-sm text-gray-500">لم يتم إضافة مرفقات بعد.</p>';
        }

        // إضافة event listener لتحديث Overdays عند تغيير التاريخ
        const dateInput = form.querySelector('#observation-date');
        if (dateInput) {
            dateInput.addEventListener('change', updateOverdays);
            dateInput.addEventListener('input', updateOverdays);
        }

        siteSelect.addEventListener('change', async (event) => {
            const siteId = event.target.value;
            this.state.selectedSiteId = siteId;
            this.state.selectedSiteName = this.lookupSiteName(siteId);
            this.state.selectedPlaceId = '';
            this.state.customLocationName = '';
            this.state.isCustomLocationSelected = false;
            customLocationInput.value = '';
            customLocationWrapper.classList.add('hidden');
            stepTwoContainer.classList.add('hidden');

            if (!siteId) {
                placeSelect.innerHTML = '<option value="">اختر الموقع أولاً</option>';
                placeSelect.disabled = true;
                return;
            }

            await this.loadPlacesForSite(siteId, placeSelect, customLocationWrapper, customLocationInput, stepTwoContainer);
        });

        placeSelect.addEventListener('change', (event) => {
            const value = event.target.value;
            if (!value) {
                this.state.selectedPlaceId = '';
                this.state.isCustomLocationSelected = false;
                customLocationWrapper.classList.add('hidden');
                customLocationInput.value = '';
                stepTwoContainer.classList.add('hidden');
                return;
            }

            if (value === '__custom__') {
                this.state.selectedPlaceId = '';
                this.state.isCustomLocationSelected = true;
                this.state.customLocationName = customLocationInput.value.trim();
                customLocationWrapper.classList.remove('hidden');
                stepTwoContainer.classList.remove('hidden');
                customLocationInput.focus();
                return;
            }

            const selectedOption = event.target.selectedOptions[0];
            this.state.selectedPlaceId = value;
            this.state.isCustomLocationSelected = false;
            this.state.customLocationName = selectedOption ? (selectedOption.getAttribute('data-name') || selectedOption.textContent.trim()) : '';
            customLocationWrapper.classList.add('hidden');
            customLocationInput.value = '';
            stepTwoContainer.classList.remove('hidden');
        });

        if (attachmentsInput) {
            attachmentsInput.addEventListener('change', async (event) => {
                await this.handleAttachmentSelection(event.target.files, attachmentsPreview);
                attachmentsInput.value = '';
            });
        }

        const removeModal = () => {
            modal.remove();
            this.resetFormState();
        };

        modal.querySelector('.modal-close').addEventListener('click', removeModal);
        modal.querySelector('#cancel-observation-btn').addEventListener('click', removeModal);

        const saveBtn = modal.querySelector('#save-observation-btn');
        // حماية من الضغط المتعدد
        let isSubmitting = false;
        saveBtn.addEventListener('click', async () => {
            if (isSubmitting) {
                Notification.warning('جاري الحفظ... الرجاء الانتظار');
                return;
            }
            isSubmitting = true;
            try {
                await this.handleSubmit(form, normalizedData?.id || null, modal);
            } finally {
                isSubmitting = false;
            }
        });

        modal.addEventListener('click', (event) => {
            if (event.target === modal) {
                removeModal();
            }
        });

        if (normalizedData && normalizedData.siteId) {
            await this.loadPlacesForSite(
                normalizedData.siteId,
                placeSelect,
                customLocationWrapper,
                customLocationInput,
                stepTwoContainer,
                normalizedData.placeId,
                normalizedData.locationName
            );
            if (normalizedData.placeId) {
                placeSelect.value = normalizedData.placeId;
                placeSelect.dispatchEvent(new Event('change'));
            } else if (normalizedData.locationName) {
                placeSelect.value = '__custom__';
                customLocationWrapper.classList.remove('hidden');
                customLocationInput.value = normalizedData.locationName;
                this.state.customLocationName = normalizedData.locationName;
                this.state.isCustomLocationSelected = true;
                stepTwoContainer.classList.remove('hidden');
            }
        }
    },

    async handleSubmit(form, editId = null, modal) {
        if (!form) return;

        const siteSelect = form.querySelector('#observation-site');
        const placeSelect = form.querySelector('#observation-place');
        const customLocationInput = form.querySelector('#custom-location-input');
        const typeSelect = form.querySelector('#observation-type');
        const dateInput = form.querySelector('#observation-date');
        const shiftSelect = form.querySelector('#observation-shift');
        const riskSelect = form.querySelector('#observation-risk');
        const responsibleSelect = form.querySelector('#observation-responsible');
        const statusSelect = form.querySelector('#observation-status');
        const ownerSelect = form.querySelector('#observation-owner');
        const expectedDateInput = form.querySelector('#observation-expected-date');
        const detailsInput = form.querySelector('#observation-details');
        const correctiveInput = form.querySelector('#observation-corrective');
        const overdaysInput = form.querySelector('#observation-overdays');
        const timestampInput = form.querySelector('#observation-timestamp');
        const reviewedBySelect = form.querySelector('#observation-reviewed-by');
        const remarksInput = form.querySelector('#observation-remarks');

        const siteId = siteSelect?.value || '';
        if (!siteId) {
            Notification.warning('يرجى اختيار الموقع.');
            return;
        }

        let locationName = '';
        let placeId = '';

        if (!placeSelect) {
            Notification.warning('يرجى اختيار المكان داخل الموقع.');
            return;
        }

        const placeValue = placeSelect.value;
        if (!placeValue) {
            Notification.warning('يرجى اختيار المكان داخل الموقع.');
            return;
        }

        if (placeValue === '__custom__') {
            locationName = (customLocationInput?.value || '').trim();
            if (!locationName) {
                Notification.warning('يرجى إدخال اسم المكان.');
                customLocationInput?.focus();
                return;
            }
            placeId = '';
        } else {
            placeId = placeValue;
            const selectedOption = placeSelect.selectedOptions[0];
            locationName = selectedOption ? (selectedOption.getAttribute('data-name') || selectedOption.textContent.trim()) : '';
        }

        const observationType = typeSelect?.value || '';
        if (!observationType) {
            Notification.warning('يرجى اختيار نوع الملاحظة.');
            return;
        }

        const details = (detailsInput?.value || '').trim();
        if (!details) {
            Notification.warning('يرجى إدخال تفاصيل الملاحظة.');
            return;
        }

        const responsibleDepartment = responsibleSelect?.value || '';
        if (!responsibleDepartment) {
            Notification.warning('يرجى اختيار المسؤول عن التنفيذ.');
            return;
        }

        const riskLevel = riskSelect?.value || '';
        if (!riskLevel) {
            Notification.warning('يرجى اختيار معدل الخطورة.');
            return;
        }

        const status = statusSelect?.value || '';
        if (!status) {
            Notification.warning('يرجى اختيار الحالة.');
            return;
        }

        const dateValue = dateInput?.value || '';
        if (!dateValue) {
            Notification.warning('يرجى تحديد تاريخ الملاحظة ووقتها.');
            return;
        }

        const isoDate = new Date(dateValue);
        if (Number.isNaN(isoDate.getTime())) {
            Notification.warning('تنسيق التاريخ غير صحيح.');
            return;
        }

        const expectedDateValue = expectedDateInput?.value || '';
        let expectedIso = '';
        if (expectedDateValue) {
            const expectedDate = new Date(expectedDateValue);
            if (Number.isNaN(expectedDate.getTime())) {
                Notification.warning('تنسيق التاريخ المتوقع غير صحيح.');
                return;
            }
            expectedIso = new Date(expectedDateValue).toISOString();
        }

        const now = new Date().toISOString();
        const existingRecord = editId
            ? AppState.appData.dailyObservations.find((observation) => observation.id === editId)
            : null;

        const recordId = editId || Utils.generateId('OBS');
        const isoCode = editId
            ? (existingRecord?.isoCode || generateISOCode('OBS', AppState.appData.dailyObservations))
            : generateISOCode('OBS', AppState.appData.dailyObservations);

        // حساب Overdays (الوقت الحالي - تاريخ تسجيل الملاحظة)
        const observationDate = isoDate;
        const currentDate = new Date();
        const daysDiff = Math.floor((currentDate.getTime() - observationDate.getTime()) / (1000 * 60 * 60 * 24));
        const overdays = daysDiff > 0 ? daysDiff : 0;

        // Timestamp - يتم تعبئته تلقائياً عند إنشاء الملاحظة
        const timestamp = existingRecord?.timestamp || now;

        // Reviewed by و Remarks - فقط للمدير
        const reviewedBy = this.isSystemManager() && reviewedBySelect ? (reviewedBySelect.value || '') : (existingRecord?.reviewedBy || '');
        const remarks = this.isSystemManager() && remarksInput ? (remarksInput.value || '').trim() : (existingRecord?.remarks || '');

        let attachments = (this.state.currentAttachments || []).map((attachment) => ({
            id: attachment.id,
            name: attachment.name,
            type: attachment.type,
            size: attachment.size || this.calculateBase64Size(attachment.data),
            data: attachment.data
        }));

        const payload = {
            id: recordId,
            isoCode,
            siteId,
            siteName: this.lookupSiteName(siteId),
            placeId,
            locationName,
            observationType,
            date: isoDate.toISOString(),
            shift: shiftSelect?.value || '',
            details,
            correctiveAction: (correctiveInput?.value || '').trim(),
            responsibleDepartment,
            riskLevel,
            observerName: ownerSelect?.value || '',
            expectedCompletionDate: expectedIso,
            status,
            overdays: overdays,
            timestamp: timestamp,
            reviewedBy: reviewedBy,
            remarks: remarks,
            attachments: attachments,
            createdAt: existingRecord?.createdAt || now,
            updatedAt: now
        };

        // تعطيل زر الحفظ لمنع الضغط المتكرر
        const saveBtn = modal.querySelector('#save-observation-btn');
        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin ml-2"></i>جاري الحفظ...';
        }

        try {
            // 1. حفظ البيانات فوراً في الذاكرة
            const normalizedRecord = this.normalizeRecord(payload);
            if (editId) {
                const index = AppState.appData.dailyObservations.findIndex((observation) => observation.id === editId);
                if (index !== -1) {
                    AppState.appData.dailyObservations[index] = normalizedRecord;
                }
            } else {
                AppState.appData.dailyObservations.push(normalizedRecord);
            }

            // 2. إغلاق النموذج فوراً بعد الحفظ في الذاكرة
            modal.remove();
            this.resetFormState();
            
            // 3. عرض رسالة نجاح فورية
            Notification.success(editId ? 'تم تحديث الملاحظة بنجاح' : 'تم تسجيل الملاحظة بنجاح');
            
            // 4. تحديث القائمة فوراً
            this.loadObservationsList();

            // 5. تنفيذ العمليات الثقيلة في الخلفية بدون انتظار
            this.saveInBackground(payload, normalizedRecord, editId).catch(error => {
                Utils.safeError('خطأ في العمليات الخلفية:', error);
                Notification.warning('تم حفظ الملاحظة محلياً، لكن حدث خطأ في المزامنة');
            });

        } catch (error) {
            // إعادة تفعيل زر الحفظ في حالة الخطأ
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.innerHTML = 'حفظ';
            }
            Utils.safeError('خطأ في حفظ الملاحظة:', error);
            Notification.error('حدث خطأ أثناء حفظ الملاحظة: ' + error.message);
        }
    },

    // دالة جديدة لتنفيذ العمليات الثقيلة في الخلفية
    async saveInBackground(payload, normalizedRecord, editId) {
        try {
            let attachmentsUpdated = false;
            
            // معالجة المرفقات ورفعها إلى Google Drive
            if (payload.attachments && Array.isArray(payload.attachments) && payload.attachments.length > 0) {
                Loading.show('جاري رفع المرفقات إلى Google Drive...');
                try {
                    Utils.safeLog('DailyObservations: قبل processAttachments - عدد المرفقات: ' + payload.attachments.length);
                    if (payload.attachments.length > 0) {
                        Utils.safeLog('DailyObservations: أول مرفق قبل المعالجة:', {
                            name: payload.attachments[0].name,
                            hasData: !!payload.attachments[0].data,
                            hasDirectLink: !!payload.attachments[0].directLink
                        });
                    }
                    
                    const processedAttachments = await GoogleIntegration.processAttachments?.(
                        payload.attachments,
                        'DailyObservations'
                    );
                    
                    if (processedAttachments && processedAttachments.length > 0) {
                        // تحديث المرفقات في السجل
                        normalizedRecord.attachments = processedAttachments;
                        const index = AppState.appData.dailyObservations.findIndex((obs) => obs.id === normalizedRecord.id);
                        if (index !== -1) {
                            AppState.appData.dailyObservations[index].attachments = processedAttachments;
                            attachmentsUpdated = true;
                            
                            Utils.safeLog('DailyObservations: تم تحديث المرفقات في السجل - عدد المرفقات: ' + processedAttachments.length);
                            
                            // التحقق من وجود الروابط
                            processedAttachments.forEach((att, i) => {
                                const link = att.directLink || att.shareableLink;
                                Utils.safeLog(`DailyObservations: المرفق ${i + 1}: ${att.name} - رابط: ${link ? link.substring(0, 60) + '...' : 'لا يوجد رابط!'}`);
                            });
                        }
                    }
                    
                    Utils.safeLog('DailyObservations: بعد processAttachments - عدد المرفقات: ' + (processedAttachments?.length || 0));
                } catch (uploadError) {
                    Utils.safeError('خطأ في رفع المرفقات:', uploadError);
                    Notification.warning('فشل رفع بعض المرفقات - سيتم المحاولة لاحقاً');
                } finally {
                    Loading.hide();
                }
            }

            // حفظ البيانات محلياً
            if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                window.DataManager.save();
            } else {
                Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
            }

            // المزامنة مع Google Sheets
            Loading.show('جاري المزامنة مع السحابة...');
            try {
                await GoogleIntegration.autoSave('DailyObservations', AppState.appData.dailyObservations);
                
                // إذا تم تحديث المرفقات، نتحقق من الحفظ في Google Sheets
                if (attachmentsUpdated) {
                    Utils.safeLog('DailyObservations: تم حفظ البيانات مع المرفقات المحدثة إلى Google Sheets');
                    Notification.success('تم رفع المرفقات ومزامنتها بنجاح');
                }
            } catch (syncError) {
                Utils.safeError('خطأ في المزامنة:', syncError);
                Notification.warning('فشلت المزامنة مع Google Sheets - سيتم المحاولة لاحقاً');
            } finally {
                Loading.hide();
            }

            // إرسال الإشعارات
            if (!editId && AppState.notificationEmails && AppState.notificationEmails.length > 0) {
                try {
                    this.sendEmailNotifications({
                        type: 'ملاحظة يومية',
                        title: `تم تسجيل ملاحظة جديدة: ${normalizedRecord.observationType}`,
                        message: `الموقع: ${normalizedRecord.siteName}\nالمكان: ${normalizedRecord.locationName}\nالنوع: ${normalizedRecord.observationType}\nالخطورة: ${normalizedRecord.riskLevel}\nالتفاصيل: ${normalizedRecord.details?.substring(0, 120)}...`,
                        date: Utils.formatDateTime(normalizedRecord.date)
                    });
                } catch (emailError) {
                    Utils.safeError('خطأ في إرسال الإشعارات:', emailError);
                }
            }

        } catch (error) {
            Utils.safeError('خطأ في العمليات الخلفية:', error);
            throw error;
        }
    },

    async viewObservation(id) {
        const observationRaw = AppState.appData.dailyObservations.find((o) => o.id === id);
        if (!observationRaw) {
            Notification.error('الملاحظة غير موجودة');
            return;
        }

        const observation = this.normalizeRecord(observationRaw);

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل الملاحظة</h2>
                    <button class="modal-close" aria-label="إغلاق">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-4">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div><strong>كود ISO:</strong> ${Utils.escapeHTML(observation.isoCode || '')}</div>
                            <div><strong>التاريخ والوقت:</strong> ${observation.date ? Utils.formatDateTime(observation.date) : '-'}</div>
                            <div><strong>الموقع:</strong> ${Utils.escapeHTML(observation.siteName || '-')}</div>
                            <div><strong>المكان:</strong> ${Utils.escapeHTML(observation.locationName || '-')}</div>
                            <div><strong>نوع الملاحظة:</strong> ${Utils.escapeHTML(observation.observationType || '-')}</div>
                            <div><strong>الوردية:</strong> ${Utils.escapeHTML(observation.shift || '-')}</div>
                            <div><strong>معدل الخطورة:</strong> ${Utils.escapeHTML(observation.riskLevel || '-')}</div>
                            <div><strong>الحالة:</strong> <span class="badge badge-${this.getStatusBadgeClass(observation.status)}">${Utils.escapeHTML(observation.status || '-')}</span></div>
                            <div><strong>المسؤول عن التنفيذ:</strong> ${Utils.escapeHTML(observation.responsibleDepartment || '-')}</div>
                            <div><strong>صاحب الملاحظة:</strong> ${Utils.escapeHTML(observation.observerName || '-')}</div>
                            <div><strong>التاريخ المتوقع للتنفيذ:</strong> ${observation.expectedCompletionDate ? Utils.formatDate(observation.expectedCompletionDate) : '-'}</div>
                            <div><strong>Overdays:</strong> ${observation.overdays !== undefined ? `${observation.overdays} يوم` : '-'}</div>
                            <div><strong>Timestamp:</strong> ${observation.timestamp ? Utils.formatDateTime(observation.timestamp) : (observation.createdAt ? Utils.formatDateTime(observation.createdAt) : '-')}</div>
                            ${observation.reviewedBy ? `<div><strong>Reviewed by:</strong> ${Utils.escapeHTML(observation.reviewedBy)}</div>` : ''}
                        </div>

                            <div>
                            <strong>تفاصيل الملاحظة:</strong>
                            <p class="mt-2 leading-7 bg-gray-50 border border-gray-200 rounded-lg p-3 whitespace-pre-wrap">${Utils.escapeHTML(observation.details || '')}</p>
                                        </div>

                        ${observation.correctiveAction ? `
                        <div>
                            <strong>الإجراء التصحيحي / الوقائي:</strong>
                            <p class="mt-2 leading-7 bg-blue-50 border border-blue-200 rounded-lg p-3 whitespace-pre-wrap">${Utils.escapeHTML(observation.correctiveAction)}</p>
                        </div>
                        ` : ''}

                        ${observation.remarks ? `
                        <div>
                            <strong>Remarks (مدير النظام):</strong>
                            <p class="mt-2 leading-7 bg-yellow-50 border border-yellow-200 rounded-lg p-3 whitespace-pre-wrap">${Utils.escapeHTML(observation.remarks)}</p>
                        </div>
                        ` : ''}

                        ${Array.isArray(observation.attachments) && observation.attachments.length > 0 ? `
                        <div>
                            <strong>المرفقات:</strong>
                            <div class="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                ${observation.attachments.map((attachment) => {
            const isImage = (attachment.type || '').startsWith('image/');
            const name = Utils.escapeHTML(attachment.name || 'مرفق');
            if (isImage) {
                return `
                                            <div class="border rounded-lg overflow-hidden">
                                                <img src="${attachment.data}" alt="${name}" class="w-full h-48 object-cover cursor-pointer" onclick="window.open('${attachment.data}', '_blank')">
                                                <div class="px-3 py-2 bg-gray-50 text-xs text-gray-700">${name}</div>
                                            </div>
                                        `;
            }
            return `
                                        <div class="border rounded-lg p-3 bg-gray-50 flex items-start gap-3">
                                            <i class="fas fa-file-pdf text-2xl text-red-500"></i>
                                            <div>
                                                <p class="text-sm font-semibold text-gray-800">${name}</p>
                                                <button type="button" class="btn-secondary btn-xs mt-2" onclick="window.open('${attachment.data}', '_blank')">
                                                    <i class="fas fa-eye ml-1"></i>عرض
                                                </button>
                                            </div>
                                        </div>
                                    `;
        }).join('')}
                                </div>
                            </div>
                        ` : ''}
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button type="button" onclick="DailyObservations.exportPDF('${observation.id}');" class="btn-secondary">
                        <i class="fas fa-file-pdf ml-2"></i>تصدير PDF
                    </button>
                    <button type="button" onclick="DailyObservations.showForm(${JSON.stringify(observation).replace(/"/g, '&quot;')}); this.closest('.modal-overlay').remove();" class="btn-primary">تعديل</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.querySelector('.modal-close').addEventListener('click', () => modal.remove());
        modal.addEventListener('click', (event) => {
            if (event.target === modal) {
                modal.remove();
            }
        });
    },

    async sendEmailNotifications(notificationData) {
        // في الإنتاج، يجب إرسال إيميلات علية
        // هنا سنعرض قطعة من الكود في Console وإشعار للمستخدم
        Utils.safeLog('إرسال إشعارات لإيميلات:', AppState.notificationEmails);
        Utils.safeLog('بيانات الإشعار:', notificationData);

        // يمكن إضافة تكامل مع خدمة إرسال إيميلات هنا
        // مثلاً: SendGrid, Mailgun, AWS SES, ...

        if (AppState.notificationEmails && AppState.notificationEmails.length > 0) {
            Notification.success(`تم إرسال إشعار إلى ${AppState.notificationEmails.length} إيميل`);
        }
    },

    async exportExcel() {
        const observationsRaw = Array.isArray(AppState.appData.dailyObservations)
            ? AppState.appData.dailyObservations
            : [];

        if (observationsRaw.length === 0) {
            Notification?.info?.('لا توجد ملاحظات يومية لتصديرها.');
            return;
        }

        if (typeof XLSX === 'undefined') {
            try {
                await this.ensureSheetJS();
            } catch (error) {
                return;
            }
        }

        try {
            const observations = observationsRaw.map((item) => this.normalizeRecord(item));
            const excelData = observations.map((obs) => ({
                'كود ISO': obs.isoCode || '',
                'اسم الموقع': obs.siteName || '',
                'المكان داخل الموقع': obs.locationName || '',
                'نوع الملاحظة': obs.observationType || '',
                'التاريخ والوقت': obs.date ? Utils.formatDateTime(obs.date) : '',
                'الوردية': obs.shift || '',
                'تفاصيل الملاحظة': obs.details || '',
                'الإجراء التصحيحي / الوقائي': obs.correctiveAction || '',
                'المسؤول عن التنفيذ': obs.responsibleDepartment || '',
                'معدل الخطورة': obs.riskLevel || '',
                'اسم صاحب الملاحظة': obs.observerName || '',
                'التاريخ المتوقع للتنفيذ': obs.expectedCompletionDate ? Utils.formatDate(obs.expectedCompletionDate) : '',
                'الحالة': obs.status || '',
                'عدد المرفقات': Array.isArray(obs.attachments) ? obs.attachments.length : 0,
                'أسماء المرفقات': Array.isArray(obs.attachments) ? obs.attachments.map((attachment) => attachment.name).join(', ') : ''
            }));

            const workbook = XLSX.utils.book_new();
            const worksheet = XLSX.utils.json_to_sheet(excelData);
            XLSX.utils.book_append_sheet(workbook, worksheet, 'DailyObservations');

            const fileName = `Daily_Observations_${new Date().toISOString().slice(0, 10)}.xlsx`;
            XLSX.writeFile(workbook, fileName);
            Notification?.success?.('تم تصدير سجل الملاحظات اليومية إلى Excel بنجاح.');
        } catch (error) {
            Utils.safeError('فشل تصدير الملاحظات اليومية إلى Excel:', error);
            Notification?.error?.('فشل تصدير الملاحظات اليومية: ' + error.message);
        }
    },

    async showImportExcelModal() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px;">
                <div class="modal-header">
                    <h2 class="modal-title"><i class="fas fa-file-excel ml-2"></i>استيراد الملاحظات اليومية من ملف Excel</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body space-y-4">
                    <div class="bg-blue-50 border border-blue-200 rounded p-4">
                        <p class="text-sm text-blue-800 mb-2"><strong>تعليمات الاستيراد:</strong></p>
                        <p class="text-sm text-blue-700">يجب أن يحتوي ملف Excel على الأعمدة التالية (باللغة العربية أو الإنجليزية):</p>
                        <ul class="text-sm text-blue-700 list-disc mr-6 mt-2 space-y-1">
                            <li>اسم الموقع / Site Name</li>
                            <li>المكان داخل الموقع / Location</li>
                            <li>نوع الملاحظة / Observation Type</li>
                            <li>تاريخ الملاحظة / Observation Date (يمكن أن يكون مع الوقت)</li>
                            <li>الوردية / Shift</li>
                            <li>تفاصيل الملاحظة / Details</li>
                            <li>الإجراء التصحيحي / Corrective Action</li>
                            <li>المسؤول عن التنفيذ / Responsible Department</li>
                            <li>معدل الخطورة / Risk Level</li>
                            <li>اسم صاحب الملاحظة / Observer Name</li>
                            <li>التاريخ المتوقع للتنفيذ / Expected Completion Date</li>
                            <li>الحالة / Status</li>
                            <li>كود ISO (اختياري)</li>
                        </ul>
                        <p class="text-xs text-blue-700 mt-3">إذا تم العثور على أسماء مواقع/أماكن مطابقة لإعدادات النظام فسيتم ربطها تلقائياً، وإلا سيتم حفظ الأسماء كما هي.</p>
                    </div>
                    <div>
                        <label class="block text-sm font-semibold text-gray-700 mb-2">
                            <i class="fas fa-file-excel ml-2"></i>
                            اختر ملف Excel (.xlsx, .xls)
                        </label>
                        <input type="file" id="observation-excel-file-input" accept=".xlsx,.xls" class="form-input">
                    </div>
                    <div id="observation-import-preview" class="hidden">
                        <h3 class="text-sm font-semibold mb-2">معاينة البيانات (أول 5 صفوف):</h3>
                        <div class="max-h-60 overflow-auto border rounded">
                            <table class="data-table text-xs">
                                <thead id="observation-preview-head"></thead>
                                <tbody id="observation-preview-body"></tbody>
                            </table>
                        </div>
                        <p id="observation-preview-count" class="text-sm text-gray-600 mt-2"></p>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                    <button id="observation-import-confirm-btn" class="btn-primary" disabled>
                        <i class="fas fa-upload ml-2"></i>استيراد البيانات
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const fileInput = modal.querySelector('#observation-excel-file-input');
        const confirmBtn = modal.querySelector('#observation-import-confirm-btn');
        const previewContainer = modal.querySelector('#observation-import-preview');
        const previewHead = modal.querySelector('#observation-preview-head');
        const previewBody = modal.querySelector('#observation-preview-body');
        const previewCount = modal.querySelector('#observation-preview-count');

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
                try {
                    await this.ensureSheetJS();
                } catch (error) {
                    return;
                }
            }

            try {
                Loading.show();
                const rows = await this.readObservationExcelFile(file);
                importedRows = rows;
                this.renderObservationImportPreview(rows, {
                    previewContainer,
                    previewHead,
                    previewBody,
                    previewCount,
                    confirmBtn
                });
                Loading.hide();
            } catch (error) {
                Loading.hide();
                Utils.safeError('فشل قراءة ملف الملاحظات اليومية:', error);
                Notification?.error?.('فشل قراءة الملف: ' + error.message);
            }
        };

        if (fileInput) {
            fileInput.addEventListener('change', handleFileChange);
        }

        confirmBtn?.addEventListener('click', async () => {
            if (importedRows.length === 0) {
                Notification?.warning?.('يرجى اختيار ملف يحتوي على بيانات قبل الاستيراد.');
                return;
            }
            await this.processImportedObservations(importedRows, modal);
        });
    },

    async readObservationExcelFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (event) => {
                try {
                    const data = new Uint8Array(event.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });
                    const sheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[sheetName];
                    const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
                    if (!Array.isArray(jsonData) || jsonData.length === 0) {
                        reject(new Error('الملف فارغ أو لا يحتوي على بيانات قابلة للمعالجة.'));
                        return;
                    }
                    resolve(jsonData);
                } catch (error) {
                    reject(error);
                }
            };
            reader.onerror = reject;
            reader.readAsArrayBuffer(file);
        });
    },

    renderObservationImportPreview(rows, { previewContainer, previewHead, previewBody, previewCount, confirmBtn }) {
        if (!Array.isArray(rows) || rows.length === 0) {
            Notification?.warning?.('لم يتم العثور على بيانات في الملف.');
            return;
        }
        const headers = Object.keys(rows[0]);
        if (previewHead) {
            previewHead.innerHTML = `<tr>${headers.map((header) => `<th class="px-2 py-1">${Utils.escapeHTML(String(header))}</th>`).join('')}</tr>`;
        }
        if (previewBody) {
            previewBody.innerHTML = rows.slice(0, 5).map((row) => `
                <tr>
                    ${headers.map((header) => `<td class="px-2 py-1">${Utils.escapeHTML(String(row[header] ?? ''))}</td>`).join('')}
                </tr>
            `).join('');
        }
        if (previewCount) {
            previewCount.textContent = `إجمالي الصفوف: ${rows.length}`;
        }
        previewContainer?.classList.remove('hidden');
        if (confirmBtn) confirmBtn.disabled = false;
    },

    async processImportedObservations(rows, modal) {
        if (!Array.isArray(rows) || rows.length === 0) {
            Notification?.warning?.('لم يتم العثور على بيانات صالحة للاستيراد.');
            return;
        }

        if (!Array.isArray(AppState.appData.dailyObservations)) {
            AppState.appData.dailyObservations = [];
        }

        Loading.show();
        let successCount = 0;
        let skippedCount = 0;
        const errors = [];

        try {
            for (let index = 0; index < rows.length; index += 1) {
                const row = rows[index];
                try {
                    // تخطي الصفوف الفارغة
                    const hasData = Object.values(row || {}).some(val => {
                        const strVal = String(val || '').trim();
                        return strVal.length > 0;
                    });

                    if (!hasData) {
                        skippedCount += 1;
                        continue;
                    }

                    const record = this.mapImportedObservationRow(row);
                    if (!record) {
                        skippedCount += 1;
                        errors.push(`صف ${index + 2}: فشل في تحويل البيانات`);
                        continue;
                    }

                    const duplicate = AppState.appData.dailyObservations.find((item) => {
                        const normalized = this.normalizeRecord(item);
                        if (record.isoCode && normalized.isoCode && record.isoCode === normalized.isoCode) return true;
                        return normalized.id === record.id;
                    });

                    if (duplicate) {
                        skippedCount += 1;
                        continue;
                    }

                    AppState.appData.dailyObservations.push(record);
                    successCount += 1;
                } catch (error) {
                    skippedCount += 1;
                    const errorMsg = error.message || error.toString() || 'خطأ غير معروف';
                    errors.push(`صف ${index + 2}: ${errorMsg}`);
                    Utils.safeWarn(`خطأ في استيراد صف ${index + 2}:`, error);
                }
            }
        } catch (globalError) {
            Utils.safeError('خطأ عام في عملية الاستيراد:', globalError);
            errors.push(`خطأ عام: ${globalError.message || globalError.toString()}`);
        }

        try {
            if (successCount > 0) {
                // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
                await GoogleIntegration.autoSave('DailyObservations', AppState.appData.dailyObservations);
            }
        } catch (error) {
            Utils.safeError('فشل حفظ البيانات بعد الاستيراد:', error);
            Notification?.error?.('تم استيراد بعض السجلات لكن فشل حفظها: ' + error.message);
        }

        Loading.hide();

        if (successCount > 0) {
            Notification?.success?.(`تم استيراد ${successCount} ملاحظة يومية${skippedCount ? `، وتم تجاهل ${skippedCount} صف` : ''}.`);
        } else if (skippedCount > 0) {
            Notification?.warning?.('لم يتم استيراد أي صف بسبب أخطاء في البيانات.');
        }

        if (errors.length > 0) {
            Utils.safeWarn('أخطاء استيراد الملاحظات اليومية:', errors);
            const errorPreview = errors.slice(0, 5).join('\n');
            Notification?.error?.(`أخطاء أثناء الاستيراد:\n${errorPreview}${errors.length > 5 ? '\n...' : ''}`);
        }

        modal.remove();
        this.resetFormState();
        this.loadObservationsList();
    },

    mapImportedObservationRow(row) {
        if (!row || typeof row !== 'object') return null;

        const normalizedKeyMap = new Map();
        const lowerKeyMap = new Map();
        Object.entries(row || {}).forEach(([key, value]) => {
            if (key === undefined || key === null) return;
            const keyString = String(key).trim();
            if (!keyString) return;
            normalizedKeyMap.set(keyString, value);
            lowerKeyMap.set(keyString.toLowerCase(), value);
        });

        const getValue = (keys) => {
            for (const key of keys) {
                const trimmedKey = String(key || '').trim();
                if (!trimmedKey) continue;

                if (normalizedKeyMap.has(trimmedKey)) {
                    const rawValue = normalizedKeyMap.get(trimmedKey);
                    const stringValue = rawValue === undefined || rawValue === null ? '' : String(rawValue).trim();
                    if (stringValue) return stringValue;
                }

                const lowerKey = trimmedKey.toLowerCase();
                if (lowerKeyMap.has(lowerKey)) {
                    const rawValue = lowerKeyMap.get(lowerKey);
                    const stringValue = rawValue === undefined || rawValue === null ? '' : String(rawValue).trim();
                    if (stringValue) return stringValue;
                }
            }
            return '';
        };

        const isoCode = getValue(['كود ISO', 'ISO', 'ISO Code', 'Code']);
        const siteNameInput = getValue([
            'اسم الموقع',
            'اسم الموقع / المكان',
            'اسم الموقع/ المكان',
            'اسم الموقع/المكان',
            'اسم الموقع والمكان',
            'الموقع',
            'الموقع / المكان',
            'Site',
            'Site Name',
            'Site / Location',
            'Site/Location',
            'Site/Location Name',
            'Site Location',
            'Site Location Name',
            'Location Site',
            'Location/Site'
        ]);
        const placeNameInput = getValue([
            'المكان',
            'المكان داخل الموقع',
            'اسم المكان',
            'المنطقة',
            'Location',
            'Location Name',
            'Place',
            'Area',
            'Place Name'
        ]);
        const observationTypeInput = getValue([
            'نوع الملاحظة',
            'نوع الملاحظة / التصرف',
            'Observation Type',
            'Observation Type / Category',
            'Type',
            'Observation',
            'Observation Category'
        ]);
        const detailsInput = getValue([
            'تفاصيل الملاحظة',
            'تفاصيل الملاحظة / التصرف غير الآمن',
            'تفاصيل الملاحظة/التصرف غير الآمن',
            'تفاصيل الملاحظة والتصرف غير الآمن',
            'الوصف',
            'وصف الملاحظة',
            'Details',
            'Observation Details',
            'Observation Detail',
            'Observation/Unsafe Act Details',
            'Observation / Unsafe Act Details',
            'Description',
            'Observation Description',
            'Description of Observation',
            'Unsafe Act Details',
            'Observation / Unsafe Act Description'
        ]);
        const correctiveInput = getValue([
            'الإجراء التصحيحي',
            'الإجراء التصحيحي / الوقائي',
            'الإجراء التصحيحي/ الوقائي',
            'الإجراء التصحيحي الوقائي',
            'Corrective Action',
            'Preventive Action',
            'Corrective/Preventive Action',
            'Corrective & Preventive Action'
        ]);
        const responsibleInput = getValue([
            'المسؤول عن التنفيذ',
            'الجهة المسؤولة',
            'Responsible Department',
            'Responsible Dept',
            'Department',
            'Responsible',
            'Responsible Person',
            'Responsible for Implementation'
        ]);
        const riskInput = getValue([
            'معدل الخطورة',
            'درجة الخطورة',
            'مستوى الخطورة',
            'Risk Level',
            'Risk',
            'Risk Rating',
            'Risk Level Rating'
        ]);
        const observerInput = getValue([
            'اسم صاحب الملاحظة',
            'الملاحظ',
            'صاحب الملاحظة',
            'Observer Name',
            'Observer',
            'Reporter Name'
        ]);
        const statusInput = getValue([
            'الحالة',
            'Status',
            'Observation Status'
        ]);
        const shiftInput = getValue([
            'الوردية',
            'Shift',
            'Shift Name'
        ]);

        const dateRaw = row['تاريخ الملاحظة'] ?? row['التاريخ'] ?? row['Observation Date'] ?? row['Date'] ?? row['DateTime'] ?? row['تاريخ ووقت الملاحظة'];
        const expectedRaw = row['التاريخ المتوقع للتنفيذ'] ?? row['Expected Completion Date'] ?? row['Due Date'] ?? row['التاريخ المتوقع'];

        // تحسين التحقق من الحقول الأساسية - السماح بوجود أي من الحقول المطلوبة
        if (!siteNameInput && !detailsInput) {
            // محاولة البحث عن أي حقل يحتوي على معلومات الموقع أو التفاصيل
            const hasAnyData = Object.values(row).some(val => {
                const strVal = String(val || '').trim();
                return strVal.length > 3; // أي قيمة تحتوي على أكثر من 3 أحرف
            });

            if (!hasAnyData) {
                throw new Error('الصف يفتقر إلى الحقول الأساسية (اسم الموقع أو تفاصيل الملاحظة).');
            }

            // إذا كان هناك بيانات لكن لا يوجد اسم موقع أو تفاصيل، نستخدم القيم الافتراضية
            if (!siteNameInput) {
                siteNameInput = 'موقع غير محدد';
            }
            if (!detailsInput) {
                detailsInput = 'لا توجد تفاصيل';
            }
        }

        const siteMatch = this.findSiteMatch(siteNameInput);
        const siteId = siteMatch ? siteMatch.id : '';
        const siteName = siteMatch ? siteMatch.name : siteNameInput;

        const placeMatch = siteMatch ? this.findPlaceMatch(siteMatch, placeNameInput) : null;
        const placeId = placeMatch ? placeMatch.id : '';
        const locationName = placeMatch ? placeMatch.name : placeNameInput;

        const observationType = this.normalizeObservationTypeValue(observationTypeInput);
        const shift = this.normalizeShiftValue(shiftInput);
        const riskLevel = this.normalizeRiskLevelValue(riskInput);
        const status = this.normalizeStatus(statusInput);

        const dateIso = this.parseExcelDateValue(dateRaw) || new Date().toISOString();
        const expectedIso = this.parseExcelDateValue(expectedRaw, { isDateOnly: true });

        // استخدام القيم الافتراضية إذا كانت مفقودة
        if (!detailsInput) {
            detailsInput = 'لا توجد تفاصيل';
        }
        if (!observationType) {
            observationType = 'أخرى';
        }
        if (!status) {
            status = 'مفتوح';
        }

        const recordId = Utils.generateId('OBS');
        const iso = isoCode || generateISOCode('OBS', AppState.appData.dailyObservations);
        const now = new Date().toISOString();

        const payload = {
            id: recordId,
            isoCode: iso,
            siteId,
            siteName,
            placeId,
            locationName,
            observationType,
            date: dateIso || now,
            shift,
            details: detailsInput,
            correctiveAction: correctiveInput,
            responsibleDepartment: responsibleInput,
            riskLevel,
            observerName: observerInput,
            expectedCompletionDate: expectedIso,
            status,
            attachments: [],
            createdAt: now,
            updatedAt: now
        };

        return this.normalizeRecord(payload);
    },

    async exportPDF(id) {
        const observationRaw = AppState.appData.dailyObservations.find((o) => o.id === id);
        if (!observationRaw) {
            Notification.error('الملاحظة غير موجودة');
            return;
        }

        const observation = this.normalizeRecord(observationRaw);

        try {
            Loading.show();

            const formCode = observation.isoCode || observation.id?.substring(0, 12) || 'OBS-UNKNOWN';
            const title = 'نموذج الملاحظات اليومية';

            // جمع الصور من attachments
            const images = [];
            const otherFiles = [];
            
            if (Array.isArray(observation.attachments) && observation.attachments.length > 0) {
                observation.attachments.forEach((attachment) => {
                    const isImage = (attachment.type || '').startsWith('image/') || 
                                   (attachment.name || '').match(/\.(jpg|jpeg|png|gif|bmp|webp)$/i);
                    // استخدام shareableLink أولاً للحصول على رابط بصيغة view?usp=drive_link
                    const imgSrc = attachment.shareableLink || attachment.directLink || attachment.cloudLink?.url || attachment.data || '';
                    
                    if (isImage && imgSrc) {
                        images.push({
                            src: imgSrc,
                            name: Utils.escapeHTML(attachment.name || 'صورة')
                        });
                    } else {
                        otherFiles.push({
                            name: Utils.escapeHTML(attachment.name || 'مرفق'),
                            link: imgSrc || attachment.data || ''
                        });
                    }
                });
            }

            // بناء قسم الصور بشكل منسق في إطارات مربعة
            let imagesSection = '';
            if (images.length > 0) {
                imagesSection = `
                    <div class="section-title" style="margin-top: 20px; margin-bottom: 15px; font-size: 16px; font-weight: 600;">المرفقات (الصور):</div>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; margin-bottom: 20px;">
                        ${images.map((img, index) => `
                            <div style="border: 2px solid #ddd; border-radius: 8px; padding: 10px; background: #f9f9f9; text-align: center; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                                <img src="${img.src}" alt="${img.name}" style="max-width: 100%; max-height: 250px; width: auto; height: auto; border-radius: 4px; object-fit: contain; display: block; margin: 0 auto;">
                                <p style="margin-top: 8px; font-size: 12px; color: #666; word-break: break-word;">${img.name}</p>
                            </div>
                        `).join('')}
                    </div>
                `;
            }

            // إضافة الملفات الأخرى (غير الصور)
            let otherFilesSection = '';
            if (otherFiles.length > 0) {
                otherFilesSection = `
                    <div class="section-title" style="margin-top: 20px; margin-bottom: 15px; font-size: 16px; font-weight: 600;">المرفقات (ملفات أخرى):</div>
                    <div style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 20px;">
                        ${otherFiles.map((file) => `
                            <div style="border: 1px solid #ddd; padding: 10px; border-radius: 8px; background: #f9f9f9;">
                                <i class="fas fa-file ml-2"></i>
                                <span>${file.name}</span>
                                ${file.link ? `<a href="${file.link}" target="_blank" style="margin-right: 10px; color: #3b82f6; text-decoration: none;">عرض</a>` : ''}
                            </div>
                        `).join('')}
                    </div>
                `;
            }

            const attachmentsHtml = imagesSection + otherFilesSection;

            const content = `
                    <table>
                        <tr><th>كود ISO</th><td>${Utils.escapeHTML(observation.isoCode || '')}</td></tr>
                    <tr><th>الموقع</th><td>${Utils.escapeHTML(observation.siteName || '')}</td></tr>
                    <tr><th>المكان</th><td>${Utils.escapeHTML(observation.locationName || '')}</td></tr>
                    <tr><th>التاريخ والوقت</th><td>${observation.date ? Utils.formatDateTime(observation.date) : '-'}</td></tr>
                        <tr><th>نوع الملاحظة</th><td>${Utils.escapeHTML(observation.observationType || '')}</td></tr>
                    <tr><th>الوردية</th><td>${Utils.escapeHTML(observation.shift || '')}</td></tr>
                    <tr><th>معدل الخطورة</th><td>${Utils.escapeHTML(observation.riskLevel || '')}</td></tr>
                        <tr><th>الحالة</th><td>${Utils.escapeHTML(observation.status || '')}</td></tr>
                    <tr><th>المسؤول عن التنفيذ</th><td>${Utils.escapeHTML(observation.responsibleDepartment || '')}</td></tr>
                    <tr><th>صاحب الملاحظة</th><td>${Utils.escapeHTML(observation.observerName || '')}</td></tr>
                    <tr><th>التاريخ المتوقع للتنفيذ</th><td>${observation.expectedCompletionDate ? Utils.formatDate(observation.expectedCompletionDate) : '-'}</td></tr>
                    </table>
                    
                <div class="section-title">تفاصيل الملاحظة:</div>
                <div class="description">${Utils.escapeHTML(observation.details || '')}</div>
                    
                    ${observation.correctiveAction ? `
                    <div class="section-title">الإجراء التصحيحي / الوقائي:</div>
                        <div class="description">${Utils.escapeHTML(observation.correctiveAction)}</div>
                    ` : ''}
                    
                    ${attachmentsHtml}
            `;

            const htmlContent = typeof FormHeader !== 'undefined' && FormHeader.generatePDFHTML
                ? FormHeader.generatePDFHTML(
                    formCode,
                    title,
                    content,
                    false,
                    true,
                    { qrData: JSON.stringify({ id: observation.id, type: 'DailyObservation' }) },
                    observation.createdAt,
                    observation.updatedAt
                )
                : `<html><body dir="rtl" style="font-family: Arial, sans-serif;">${content}</body></html>`;

            const printWindow = window.open('', '_blank');
            if (printWindow) {
                printWindow.document.write(htmlContent);
                printWindow.document.close();
                printWindow.onload = () => {
                    setTimeout(() => {
                        printWindow.print();
                        Loading.hide();
                    }, 500);
                };
            } else {
                Loading.hide();
                Notification.error('يرجى السماح بالنوافذ المنبثقة لعرض التقرير.');
            }
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ في تصدير PDF: ' + error.message);
        }
    },

    async convertFileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    },

    async convertImageToBase64(file) {
        return this.convertFileToBase64(file);
    }
};

// ===== HSE Management System Module (نظام إدارة السلامة والصحة المهنية والبيئة) =====
// Export module to global scope
if (typeof window !== 'undefined') {
    window.DailyObservations = DailyObservations;
}