/**
 * PTW Module
 * ØªÙ… Ø§Ø³ØªØ®Ø±Ø§Ø¬Ù‡ Ù…Ù† app-modules.js
 */
// ===== PTW Module (Permit to Work) =====
const PTW = {
    approvals: [], // مصفوفة الموافقات
    formApprovals: [],
    formCircuitOwnerId: '__default__',
    formCircuitName: '',

    getDefaultApprovals() {
        return [
            { role: 'مسؤول الجهة الطالبة', required: true, approved: false, rejected: false, status: 'pending', approver: '', date: '', comments: '', order: 0 },
            { role: 'مدير منطقة الأعمال', required: true, approved: false, rejected: false, status: 'pending', approver: '', date: '', comments: '', order: 1 },
            { role: 'مسؤول السلامة والصحة المهنية', required: true, approved: false, rejected: false, status: 'pending', approver: '', date: '', comments: '', order: 2, isSafetyOfficer: true }
        ];
    },

    isSafetyRole(role = '') {
        const keywords = ['السلامة', 'Safety'];
        return keywords.some(keyword => role && role.toLowerCase().includes(keyword.toLowerCase()));
    },

    normalizeApprovals(approvals = []) {
        if (!Array.isArray(approvals) || approvals.length === 0) {
            return this.getDefaultApprovals();
        }

        return approvals.map((approval, index) => {
            const ownerId = approval.circuitOwnerId || '__default__';
            const candidates = Array.isArray(approval.candidates)
                ? approval.candidates
                    .map(candidate => {
                        if (!candidate) return null;
                        if (candidate.id && candidate.name && candidate.email !== undefined) {
                            return candidate;
                        }
                        return ApprovalCircuits.toCandidate(ApprovalCircuits.getUserById(candidate.id || candidate));
                    })
                    .filter(Boolean)
                : [];
            let approverId = approval.approverId || approval.approverUserId || '';
            let approverName = approval.approver || '';
            let approverEmail = approval.approverEmail || '';

            if (approverId) {
                const approverUser = ApprovalCircuits.getUserById(approverId);
                if (approverUser) {
                    approverName = approverName || approverUser.name || approverUser.email || '';
                    approverEmail = approverEmail || approverUser.email || '';
                }
            } else if (approverEmail) {
                const candidate = candidates.find(candidate => candidate.email && candidate.email.toLowerCase() === approverEmail.toLowerCase());
                if (candidate) {
                    approverId = candidate.id;
                    approverName = candidate.name || approverName;
                }
            }

            const normalized = {
                role: approval.role || '',
                approverId,
                approver: approverName,
                approverEmail,
                required: approval.required !== false,
                approved: approval.approved === true,
                rejected: approval.rejected === true,
                status: approval.status || (approval.approved ? 'approved' : approval.rejected ? 'rejected' : 'pending'),
                date: approval.date || '',
                comments: approval.comments || '',
                order: typeof approval.order === 'number' ? approval.order : index,
                isSafetyOfficer: approval.isSafetyOfficer === true || this.isSafetyRole(approval.role),
                candidates,
                history: Array.isArray(approval.history) ? approval.history : [],
                assignedAt: approval.assignedAt || '',
                assignedBy: approval.assignedBy || null,
                circuitOwnerId: ownerId
            };

            if (normalized.status === 'approved') {
                normalized.approved = true;
                normalized.rejected = false;
            } else if (normalized.status === 'rejected') {
                normalized.approved = false;
                normalized.rejected = true;
            } else {
                normalized.status = 'pending';
                normalized.approved = false;
                normalized.rejected = false;
            }

            return normalized;
        }).sort((a, b) => (a.order || 0) - (b.order || 0));
    },

    getNextPendingApproval(approvals = []) {
        return approvals.find(a => a.status === 'pending');
    },

    updatePermitStatus(permit) {
        if (!permit) return;
        permit.approvals = this.normalizeApprovals(permit.approvals || []);

        const hasRejection = permit.approvals.some(a => a.status === 'rejected' && a.required !== false);
        const requiredApprovals = permit.approvals.filter(a => a.required !== false);
        const allRequiredApproved = requiredApprovals.length > 0 && requiredApprovals.every(a => a.status === 'approved');
        const safetyApproval = permit.approvals.find(a => a.isSafetyOfficer);

        if (hasRejection) {
            permit.status = 'مرفوض';
            return;
        }

        if (allRequiredApproved && (!safetyApproval || safetyApproval.status === 'approved')) {
            permit.status = 'موافق عليه';
            permit.approvedAt = new Date().toISOString();
        } else {
            permit.status = 'قيد المراجعة';
        }
    },

    triggerNotificationsUpdate() {
        document.dispatchEvent(new CustomEvent('ptw:updated'));
    },

    notifyPermitCreated(permit) {
        const nextApproval = this.getNextPendingApproval(permit.approvals || []);
        let message = 'تم إرسال طلب تصريح العمل للمراجعة.';
        if (nextApproval && nextApproval.role) {
            if (nextApproval.approver) {
                message += ` المرحلة التالية: ${nextApproval.role} (المسؤول: ${nextApproval.approver}).`;
            } else {
                message += ` المرحلة التالية: ${nextApproval.role}. يرجى تعيين المسؤول عن الاعتماد.`;
            }
        }
        Notification.success(message);
    },

    updateStatusField(status) {
        const statusField = document.getElementById('ptw-status');
        if (!statusField) return;

        const value = status || statusField.getAttribute('data-current-status') || 'قيد المراجعة';
        statusField.value = value;
        statusField.setAttribute('data-current-status', value);
        statusField.disabled = true;
        statusField.classList.add('opacity-70', 'cursor-not-allowed');
        statusField.setAttribute('title', 'يتم تحديث الحالة تلقائياً عبر الاعتمادات');
    },

    /**
     * الحصول على اختصار نوع العمل
     */
    getWorkTypePrefix(workType) {
        const prefixes = {
            'ساخن': 'HTW',      // Hot Work
            'بارد': 'CTW',      // Cold Work
            'كهربائي': 'ETW',   // Electrical Work
            'حر': 'EXW',       // Excavation Work
            'ارتفاع': 'HTW',    // Height Work
            'نفط': 'OTW',       // Oil Work
            'غاز': 'GTW',       // Gas Work
            'إغلاق': 'ISW',     // Isolation Work
            'كيميائي': 'CHW',   // Chemical Work
            'آخر': 'OTW'        // Other Work
        };
        return prefixes[workType] || 'PTW';
    },

    /**
     * توليد رقم تسلسلي لكل نوع عمل
     */
    generateSequentialPTWId(workType) {
        const workTypePrefix = this.getWorkTypePrefix(workType);
        const existingPTWs = AppState.appData.ptw || [];

        // لترة التصاريح بنفس نوع العمل
        const sameTypePTWs = existingPTWs.filter(p => {
            if (!p.id || !p.workType) return false;
            const ptwPrefix = this.getWorkTypePrefix(p.workType);
            return ptwPrefix === workTypePrefix;
        });

        // الحصول على آخر رقم تسلسلي لهذا النوع
        let lastNumber = 0;
        sameTypePTWs.forEach(ptw => {
            if (ptw.id && ptw.id.includes('_')) {
                const parts = ptw.id.split('_');
                if (parts.length > 1) {
                    const num = parseInt(parts[parts.length - 1]);
                    if (!isNaN(num) && num > lastNumber) {
                        lastNumber = num;
                    }
                }
            }
        });

        // إرجاع رقم تسلسلي جديد
        return String(lastNumber + 1).padStart(4, '0');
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

    // ======= بيانات سجل حصر التصاريح =======
    registryData: [],
    currentTab: 'permits', // 'permits' أو 'registry'
    
    /**
     * تهيئة وتحميل بيانات السجل
     */
    initRegistry() {
        try {
            // تحميل من AppState أولاً (الأحدث)
            if (AppState.appData && AppState.appData.ptwRegistry && Array.isArray(AppState.appData.ptwRegistry)) {
                this.registryData = [...AppState.appData.ptwRegistry];
                Utils.safeLog(`✅ تم تحميل ${this.registryData.length} سجل من AppState`);
                return;
            }
            // تحميل من localStorage كنسخة احتياطية
            const savedData = localStorage.getItem('hse_ptw_registry');
            if (savedData) {
                try {
                    this.registryData = JSON.parse(savedData);
                    if (!Array.isArray(this.registryData)) {
                        this.registryData = [];
                    }
                    // تحديث AppState بالبيانات المحملة
                    if (!AppState.appData) AppState.appData = {};
                    AppState.appData.ptwRegistry = [...this.registryData];
                    Utils.safeLog(`✅ تم تحميل ${this.registryData.length} سجل من localStorage`);
                } catch (parseError) {
                    Utils.safeError('❌ خطأ في تحليل بيانات السجل من localStorage:', parseError);
                    this.registryData = [];
                }
            } else {
                this.registryData = [];
                // التأكد من وجود مصفوفة فارغة في AppState
                if (!AppState.appData) AppState.appData = {};
                AppState.appData.ptwRegistry = [];
            }
        } catch (error) {
            Utils.safeError('❌ خطأ في تحميل بيانات السجل:', error);
            this.registryData = [];
            if (!AppState.appData) AppState.appData = {};
            AppState.appData.ptwRegistry = [];
        }
    },
    
    /**
     * حفظ بيانات السجل
     */
    async saveRegistryData() {
        try {
            if (!AppState.appData) AppState.appData = {};
            // التأكد من أن البيانات محفوظة في AppState قبل حفظ DataManager
            AppState.appData.ptwRegistry = Array.isArray(this.registryData) ? [...this.registryData] : [];
            localStorage.setItem('hse_ptw_registry', Utils.safeStringify(this.registryData));
            
            // تحديث عرض السجل إذا كان مرئياً
            this.refreshRegistryViewIfVisible();
            
            // المزامنة مع Google Sheets
            if (typeof GoogleIntegration !== 'undefined' && GoogleIntegration.autoSave) {
                await GoogleIntegration.autoSave('PTWRegistry', this.registryData);
            }
            return true;
        } catch (error) {
            Utils.safeError('❌ خطأ في حفظ بيانات السجل:', error);
            return false;
        }
    },
    
    /**
     * تحديث عرض السجل إذا كان التبويب مرئياً
     */
    refreshRegistryViewIfVisible() {
        try {
            const registryContent = document.getElementById('ptw-registry-content');
            if (registryContent && registryContent.style.display !== 'none') {
                // السجل مرئي - تحديثه
                registryContent.innerHTML = this.renderRegistryContent();
                this.setupRegistryEventListeners();
                Utils.safeLog('✅ تم تحديث عرض سجل حصر التصاريح');
            }
        } catch (error) {
            Utils.safeError('❌ خطأ في تحديث عرض السجل:', error);
        }
    },
    
    /**
     * حساب إجمالي الوقت
     */
    calculateTotalTime(startDate, endDate) {
        if (!startDate || !endDate) return 'غير محدد';
        try {
            const start = new Date(startDate);
            const end = new Date(endDate);
            const diffMs = end - start;
            if (diffMs < 0) return 'غير صحيح';
            const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
            const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
            if (diffHours === 0) return `${diffMinutes} دقيقة`;
            if (diffMinutes === 0) return `${diffHours} ساعة`;
            return `${diffHours} ساعة و ${diffMinutes} دقيقة`;
        } catch (error) {
            return 'خطأ';
        }
    },
    
    /**
     * الحصول على نص نوع التصريح للعرض (يدعم الأنواع المتعددة)
     */
    getPermitTypeDisplay(entry) {
        if (!entry) return 'غير محدد';
        
        // إذا كان هناك permitTypeDisplay جاهز
        if (entry.permitTypeDisplay) {
            return entry.permitTypeDisplay;
        }
        
        // إذا كان permitType مصفوفة
        if (Array.isArray(entry.permitType)) {
            return entry.permitType.join('، ');
        }
        
        // إذا كان نص عادي
        if (typeof entry.permitType === 'string') {
            return entry.permitType;
        }
        
        return 'غير محدد';
    },
    
    /**
     * توليد رقم تسلسلي للسجل
     */
    generateRegistrySequentialNumber() {
        const currentYear = new Date().getFullYear();
        const yearRecords = this.registryData.filter(r => {
            const recordYear = new Date(r.openDate).getFullYear();
            return recordYear === currentYear;
        });
        return yearRecords.length + 1;
    },
    
    /**
     * إنشاء سجل جديد من تصريح
     */
    createRegistryEntry(permit) {
        if (!permit || !permit.id) {
            Utils.safeWarn('⚠️ لا يمكن إنشاء سجل: التصريح غير صالح', permit);
            return null;
        }
        
        try {
            const sequentialNumber = this.generateRegistrySequentialNumber();
            
            // الحصول على اسم الموقع - محاولة من siteName أولاً، ثم البحث في getSiteOptions، ثم استخدام location مباشرة
            let locationName = permit.siteName || permit.location || 'غير محدد';
            if (permit.siteId && !permit.siteName) {
                const siteOption = this.getSiteOptions().find(s => s.id === permit.siteId || s.name === permit.location);
                if (siteOption) {
                    locationName = siteOption.name;
                }
            } else if (permit.location && !permit.siteName) {
                // محاولة البحث عن الموقع بالاسم أو ID
                const siteOption = this.getSiteOptions().find(s => s.id === permit.location || s.name === permit.location);
                if (siteOption) {
                    locationName = siteOption.name;
                } else {
                    locationName = permit.location; // استخدام القيمة مباشرة إذا لم يتم العثور عليها
                }
            }
            
            const entry = {
                id: Utils.generateId('REG'),
                sequentialNumber: sequentialNumber,
                permitId: permit.id,
                openDate: permit.createdAt || permit.startDate || new Date().toISOString(),
                permitType: permit.workType || 'غير محدد',
                requestingParty: permit.requestingParty || 'غير محدد',
                location: locationName,
                timeFrom: permit.startDate || permit.createdAt || new Date().toISOString(),
                timeTo: permit.endDate || 'غير محدد',
                totalTime: this.calculateTotalTime(permit.startDate, permit.endDate),
                authorizedParty: permit.authorizedParty || 'غير محدد',
                workDescription: permit.workDescription || 'غير محدد',
                supervisor1: permit.approvals?.[0]?.approver || permit.approvals?.[0]?.role || 'غير محدد',
                supervisor2: permit.approvals?.[1]?.approver || permit.approvals?.[1]?.role || 'غير محدد',
                status: (permit.status === 'مغلق' || permit.status === 'مرفوض') ? 'مغلق' : 'مفتوح',
                closureDate: null,
                closureReason: null,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };
            
            Utils.safeLog('✅ تم إنشاء سجل جديد:', entry.id, entry.sequentialNumber);
            return entry;
        } catch (error) {
            Utils.safeError('❌ خطأ في إنشاء سجل التصريح:', error);
            return null;
        }
    },
    
    /**
     * إضافة تصريح للسجل (يُستدعى تلقائياً)
     */
    async addToRegistry(permit) {
        try {
            if (!permit || !permit.id) {
                Utils.safeWarn('⚠️ لا يمكن إضافة تصريح للسجل: بيانات التصريح غير صالحة');
                return;
            }
            
            // التأكد من تهيئة السجل
            if (!Array.isArray(this.registryData)) {
                this.initRegistry();
            }
            
            const existingEntry = this.registryData.find(r => r.permitId === permit.id);
            if (existingEntry) {
                Utils.safeLog('🔄 السجل موجود بالفعل - سيتم تحديثه');
                return await this.updateRegistryEntry(permit);
            }
            
            const entry = this.createRegistryEntry(permit);
            if (entry) {
                this.registryData.push(entry);
                await this.saveRegistryData();
                Utils.safeLog(`✅ تم تسجيل التصريح #${entry.sequentialNumber} في السجل (ID: ${entry.id})`);
            } else {
                Utils.safeError('❌ فشل إنشاء سجل التصريح');
            }
        } catch (error) {
            Utils.safeError('❌ خطأ في إضافة التصريح للسجل:', error);
        }
    },
    
    /**
     * تحديث سجل تصريح
     */
    async updateRegistryEntry(permit) {
        const entryIndex = this.registryData.findIndex(r => r.permitId === permit.id);
        if (entryIndex === -1) {
            return this.addToRegistry(permit);
        }
        
        const entry = this.registryData[entryIndex];
        const locationName = this.getSiteOptions().find(s => s.id === permit.location)?.name || permit.location || entry.location;
        
        entry.permitType = permit.workType || entry.permitType;
        entry.requestingParty = permit.requestingParty || entry.requestingParty;
        entry.location = locationName;
        entry.timeFrom = permit.startDate || entry.timeFrom;
        entry.timeTo = permit.endDate || entry.timeTo;
        entry.totalTime = this.calculateTotalTime(permit.startDate, permit.endDate);
        entry.authorizedParty = permit.authorizedParty || entry.authorizedParty;
        entry.workDescription = permit.workDescription || entry.workDescription;
        entry.supervisor1 = permit.approvals?.[0]?.approver || permit.approvals?.[0]?.role || entry.supervisor1;
        entry.supervisor2 = permit.approvals?.[1]?.approver || permit.approvals?.[1]?.role || entry.supervisor2;
        entry.status = (permit.status === 'مغلق' || permit.status === 'مرفوض') ? 'مغلق' : 'مفتوح';
        entry.updatedAt = new Date().toISOString();
        
        // تحديث بيانات الإغلاق إذا كان مغلقاً
        if (permit.status === 'مغلق' || permit.closureTime) {
            entry.closureDate = permit.closureTime || new Date().toISOString();
            entry.closureReason = permit.closureReason || 'تم الإغلاق';
            entry.totalTime = this.calculateTotalTime(entry.timeFrom, entry.closureDate);
        }
        
        this.registryData[entryIndex] = entry;
        await this.saveRegistryData();
    },
    
    /**
     * حذف سجل تصريح
     */
    async removeFromRegistry(permitId) {
        const entryIndex = this.registryData.findIndex(r => r.permitId === permitId);
        if (entryIndex !== -1) {
            this.registryData.splice(entryIndex, 1);
            await this.saveRegistryData();
        }
    },
    
    /**
     * مزامنة السجل مع التصاريح الموجودة
     */
    async syncRegistryWithPermits() {
        const permits = AppState.appData.ptw || [];
        for (const permit of permits) {
            const existingEntry = this.registryData.find(r => r.permitId === permit.id);
            if (!existingEntry) {
                await this.addToRegistry(permit);
            } else {
                await this.updateRegistryEntry(permit);
            }
        }
    },

    async load() {
        const section = document.getElementById('ptw-section');
        if (!section) {
            Utils.safeError(' قسم ptw-section غير موجود!');
            return;
        }
        Utils.safeLog('✅ مديول PTW يكتب في قسم: ptw-section');
        
        // تهيئة بيانات السجل
        this.initRegistry();
        
        // مزامنة السجل مع التصاريح الموجودة
        await this.syncRegistryWithPermits();

        section.innerHTML = `
            <div class="section-header">
                <div class="flex items-center justify-between flex-wrap gap-4">
                    <div>
                        <h1 class="section-title">
                            <i class="fas fa-file-alt ml-3" aria-hidden="true"></i>
                            إدارة تصاريح العمل
                        </h1>
                        <p class="section-subtitle">إصدار ومتابعة تصاريح العمل مع دائرة الاعتمادات</p>
                    </div>
                    <div class="flex items-center gap-2">
                        <button id="add-ptw-btn" class="btn-primary">
                            <i class="fas fa-plus ml-2"></i>
                            إصدار تصريح جديد
                        </button>
                    </div>
                </div>
            </div>
            
            <!-- تبويبات التصاريح والسجل -->
            <div class="ptw-tabs mt-4 mb-4">
                <div class="flex border-b border-gray-200">
                    <button id="ptw-tab-permits" class="ptw-tab-btn active px-6 py-3 font-semibold text-blue-600 border-b-2 border-blue-600" onclick="PTW.switchTab('permits')">
                        <i class="fas fa-list ml-2"></i>
                        قائمة التصاريح
                    </button>
                    <button id="ptw-tab-registry" class="ptw-tab-btn px-6 py-3 font-semibold text-gray-500 hover:text-blue-600" onclick="PTW.switchTab('registry')">
                        <i class="fas fa-clipboard-list ml-2"></i>
                        سجل حصر التصاريح
                    </button>
                </div>
            </div>
            
            <!-- محتوى التبويبات -->
            <div id="ptw-tab-content">
                <div id="ptw-permits-content">
                    ${await this.renderList()}
                </div>
                <div id="ptw-registry-content" style="display: none;">
                    ${this.renderRegistryContent()}
                </div>
            </div>
        `;
        this.formSettingsState = null;
        this.formSettingsEventsBound = false;
        this.setupEventListeners();
        this.loadPTWList();
        this.setupRegistryEventListeners();
    },
    
    /**
     * التبديل بين التبويبات
     */
    switchTab(tab) {
        this.currentTab = tab;
        
        // تحديث أزرار التبويب
        const tabBtns = document.querySelectorAll('.ptw-tab-btn');
        tabBtns.forEach(btn => {
            btn.classList.remove('active', 'text-blue-600', 'border-b-2', 'border-blue-600');
            btn.classList.add('text-gray-500');
        });
        
        const activeBtn = document.getElementById(`ptw-tab-${tab}`);
        if (activeBtn) {
            activeBtn.classList.add('active', 'text-blue-600', 'border-b-2', 'border-blue-600');
            activeBtn.classList.remove('text-gray-500');
        }
        
        // تبديل المحتوى
        const permitsContent = document.getElementById('ptw-permits-content');
        const registryContent = document.getElementById('ptw-registry-content');
        
        if (tab === 'permits') {
            if (permitsContent) permitsContent.style.display = 'block';
            if (registryContent) registryContent.style.display = 'none';
        } else {
            // عند التبديل إلى تبويب السجل، إعادة تحميل البيانات من AppState
            this.initRegistry();
            
            if (permitsContent) permitsContent.style.display = 'none';
            if (registryContent) {
                registryContent.style.display = 'block';
                registryContent.innerHTML = this.renderRegistryContent();
                this.setupRegistryEventListeners();
            }
        }
    },
    
    /**
     * عرض محتوى سجل حصر التصاريح
     */
    renderRegistryContent() {
        const totalCount = this.registryData.length;
        const openCount = this.registryData.filter(r => 
            r.status === 'مفتوح' || r.status === 'لم يكتمل العمل'
        ).length;
        const closedCount = this.registryData.filter(r => 
            r.status === 'مغلق' || r.status === 'اكتمل العمل بشكل آمن' || r.status === 'إغلاق جبري'
        ).length;
        
        // حساب متوسط الوقت للحالات المغلقة
        const closedRecords = this.registryData.filter(r => {
            const isClosed = r.status === 'مغلق' || r.status === 'اكتمل العمل بشكل آمن' || r.status === 'إغلاق جبري';
            return isClosed && (r.closureDate || r.timeTo);
        });
        let avgTime = 'غير متاح';
        if (closedRecords.length > 0) {
            let totalMs = 0;
            closedRecords.forEach(r => {
                const start = new Date(r.timeFrom);
                const end = new Date(r.closureDate || r.timeTo);
                if (!isNaN(start) && !isNaN(end) && start < end) totalMs += (end - start);
            });
            if (totalMs > 0) {
                const avgHours = Math.round(totalMs / closedRecords.length / (1000 * 60 * 60));
                avgTime = `${avgHours} ساعة`;
            }
        }
        
        return `
            <!-- أزرار التصدير والإدخال -->
            <div class="flex justify-between items-center gap-2 mb-4">
                <button id="ptw-registry-add-manual" class="btn-success">
                    <i class="fas fa-plus-circle ml-2"></i>
                    إضافة تصريح يدوي / Manual Permit Entry
                </button>
                <div class="flex gap-2">
                    <button id="ptw-registry-import-excel" class="btn-secondary">
                        <i class="fas fa-file-import ml-2"></i>
                        استيراد Excel
                    </button>
                    <button id="ptw-registry-export-excel" class="btn-secondary">
                        <i class="fas fa-file-excel ml-2"></i>
                        تصدير Excel
                    </button>
                    <button id="ptw-registry-export-pdf" class="btn-primary">
                        <i class="fas fa-file-pdf ml-2"></i>
                        تصدير PDF
                    </button>
                </div>
            </div>
            
            <!-- بطاقات الإحصائيات -->
            <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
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
                        <h3 class="kpi-label">تصاريح مفتوحة</h3>
                        <p class="kpi-value">${openCount}</p>
                    </div>
                </div>
                <div class="kpi-card kpi-success">
                    <div class="kpi-icon"><i class="fas fa-check-circle"></i></div>
                    <div class="kpi-content">
                        <h3 class="kpi-label">تصاريح مغلقة</h3>
                        <p class="kpi-value">${closedCount}</p>
                    </div>
                </div>
                <div class="kpi-card kpi-warning">
                    <div class="kpi-icon"><i class="fas fa-clock"></i></div>
                    <div class="kpi-content">
                        <h3 class="kpi-label">متوسط الوقت</h3>
                        <p class="kpi-value" style="font-size: 1.2rem;">${avgTime}</p>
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
                            <input type="text" id="registry-search" class="form-input" placeholder="ابحث برقم التصريح أو الوصف...">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-filter ml-2"></i>الحالة
                            </label>
                            <select id="registry-filter-status" class="form-input">
                                <option value="">جميع الحالات</option>
                                <option value="مفتوح">مفتوح</option>
                                <option value="مغلق">مغلق</option>
                                <option value="اكتمل العمل بشكل آمن">اكتمل العمل بشكل آمن</option>
                                <option value="لم يكتمل العمل">لم يكتمل العمل</option>
                                <option value="إغلاق جبري">إغلاق جبري</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-calendar ml-2"></i>من تاريخ
                            </label>
                            <input type="date" id="registry-filter-date-from" class="form-input">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-calendar ml-2"></i>إلى تاريخ
                            </label>
                            <input type="date" id="registry-filter-date-to" class="form-input">
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- جدول السجل -->
            <div class="content-card">
                <div class="card-header">
                    <h2 class="card-title">
                        <i class="fas fa-table ml-2"></i>
                        جدول سجل حصر التصاريح (${totalCount} سجل)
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
                    <p class="text-sm text-gray-400 mt-2">سيتم إضافة السجلات تلقائياً عند إنشاء تصاريح عمل جديدة</p>
                </div>
            `;
        }
        
        const sortedData = [...this.registryData].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        
        let tableHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>مسلسل</th>
                        <th>التاريخ</th>
                        <th>نوع التصريح</th>
                        <th>الجهة الطالبة</th>
                        <th>الموقع</th>
                        <th>الوقت من</th>
                        <th>الوقت إلى</th>
                        <th>إجمالي الوقت</th>
                        <th>الجهة المصرح لها</th>
                        <th>وصف العمل</th>
                        <th>مسئول المتابعة 01</th>
                        <th>مسئول المتابعة 02</th>
                        <th>حالة التصريح</th>
                        <th>الإجراءات</th>
                    </tr>
                </thead>
                <tbody>
        `;
        
        sortedData.forEach(entry => {
            // تحديد لون وأيقونة الحالة
            let statusClass, statusIcon;
            if (entry.status === 'مفتوح' || entry.status === 'لم يكتمل العمل') {
                statusClass = 'bg-blue-100 text-blue-800';
                statusIcon = 'fa-folder-open';
            } else if (entry.status === 'اكتمل العمل بشكل آمن') {
                statusClass = 'bg-green-100 text-green-800';
                statusIcon = 'fa-check-circle';
            } else if (entry.status === 'إغلاق جبري') {
                statusClass = 'bg-red-100 text-red-800';
                statusIcon = 'fa-lock';
            } else if (entry.status === 'مغلق') {
                statusClass = 'bg-gray-100 text-gray-800';
                statusIcon = 'fa-check-circle';
            } else {
                statusClass = 'bg-yellow-100 text-yellow-800';
                statusIcon = 'fa-clock';
            }
            
            const formatDateTime = (dateStr) => {
                if (!dateStr || dateStr === 'غير محدد') return 'غير محدد';
                try {
                    const date = new Date(dateStr);
                    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')} ${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`;
                } catch { return 'غير محدد'; }
            };
            
            const timeToDisplay = entry.closureDate ? formatDateTime(entry.closureDate) : formatDateTime(entry.timeTo);
            
            // عرض أنواع التصريح (يمكن أن تكون مصفوفة أو نص)
            const permitTypeDisplay = this.getPermitTypeDisplay(entry);
            const permitTypeShort = permitTypeDisplay.length > 50 ? permitTypeDisplay.substring(0, 50) + '...' : permitTypeDisplay;
            
            tableHTML += `
                <tr data-registry-id="${entry.id}">
                    <td class="font-bold text-blue-600">${entry.sequentialNumber}</td>
                    <td>${formatDateTime(entry.openDate).split(' ')[0]}</td>
                    <td title="${Utils.escapeHTML(permitTypeDisplay)}">${Utils.escapeHTML(permitTypeShort)}</td>
                    <td>${Utils.escapeHTML(entry.requestingParty)}</td>
                    <td>${Utils.escapeHTML(entry.location)}</td>
                    <td>${formatDateTime(entry.timeFrom)}</td>
                    <td>${timeToDisplay}</td>
                    <td class="font-semibold">${Utils.escapeHTML(entry.totalTime)}</td>
                    <td>${Utils.escapeHTML(entry.authorizedParty)}</td>
                    <td class="max-w-xs truncate" title="${Utils.escapeHTML(entry.workDescription)}">${Utils.escapeHTML(entry.workDescription).substring(0, 30)}...</td>
                    <td>${Utils.escapeHTML(entry.supervisor1)}</td>
                    <td>${Utils.escapeHTML(entry.supervisor2)}</td>
                    <td>
                        <span class="badge ${statusClass}">
                            <i class="fas ${statusIcon} ml-1"></i>
                            ${entry.status}
                        </span>
                    </td>
                    <td>
                        <div class="flex items-center gap-1 flex-wrap">
                            ${entry.permitId && entry.permitId.startsWith('PTW_MANUAL') ? `
                                <!-- أزرار التعديل والحذف للتصاريح اليدوية -->
                                <button class="btn-icon btn-icon-primary" onclick="PTW.openManualPermitForm('${entry.id}')" title="تعديل التصريح">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="btn-icon btn-icon-danger" onclick="PTW.deleteManualPermitEntry('${entry.id}')" title="حذف التصريح">
                                    <i class="fas fa-trash"></i>
                                </button>
                            ` : `
                                <!-- أزرار التصاريح العادية -->
                                <button class="btn-icon btn-icon-info" onclick="PTW.viewRegistryDetails('${entry.permitId}')" title="عرض التفاصيل">
                                    <i class="fas fa-eye"></i>
                                </button>
                                ${entry.status === 'مفتوح' ? `
                                    <button class="btn-icon btn-icon-warning" onclick="PTW.closePermitFromRegistry('${entry.permitId}')" title="إغلاق التصريح">
                                        <i class="fas fa-lock"></i>
                                    </button>
                                ` : ''}
                            `}
                        </div>
                    </td>
                </tr>
            `;
        });
        
        tableHTML += '</tbody></table>';
        return tableHTML;
    },
    
    /**
     * عرض تفاصيل التصريح من السجل مع خيارات الطباعة والتعديل والحذف
     */
    viewRegistryDetails(permitId) {
        const item = AppState.appData.ptw.find(i => i.id === permitId);
        const registryEntry = this.registryData.find(r => r.permitId === permitId);
        
        // التحقق إذا كان تصريح يدوي (لا يوجد item)
        const isManualPermit = permitId.startsWith('PTW_MANUAL');
        
        if (!item && !registryEntry) {
            Notification.error('لم يتم العثور على التصريح');
            return;
        }
        
        // إذا كان تصريح يدوي، استخدم registryEntry
        if (isManualPermit && registryEntry && !item) {
            // عرض تفاصيل التصريح اليدوي فقط
            this.viewManualPermitDetails(registryEntry.id);
            return;
        }
        
        if (!item) {
            Notification.error('لم يتم العثور على التصريح');
            return;
        }
        
        const isAdmin = AppState.currentUser?.role === 'admin';
        const isOpen = item.status !== 'مغلق' && item.status !== 'مرفوض';
        
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        
        // إنشاء HTML لفريق العمل
        const teamMembers = Array.isArray(item.teamMembers) ? item.teamMembers : [];
        const teamMembersHTML = teamMembers.length > 0 
            ? teamMembers.map(m => `<span class="bg-blue-50 px-2 py-1 rounded text-sm">${Utils.escapeHTML(m.name || '-')}</span>`).join(' ')
            : '<span class="text-gray-400">غير محدد</span>';
        
        // الحصول على نوع التصريح للعرض
        const permitTypeDisplay = registryEntry ? this.getPermitTypeDisplay(registryEntry) : (item.workType || 'غير محدد');
        
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header bg-gradient-to-r from-blue-600 to-blue-800 text-white rounded-t-lg">
                    <div>
                        <h2 class="modal-title text-white flex items-center gap-2">
                            <i class="fas fa-file-alt"></i>
                            تفاصيل التصريح #${registryEntry?.sequentialNumber || item.id?.substring(0,8)}
                        </h2>
                        <p class="text-blue-100 text-sm mt-1">
                            <i class="fas fa-calendar-alt ml-1"></i>
                            ${item.startDate ? Utils.formatDate(item.startDate) : (registryEntry?.openDate ? Utils.formatDate(registryEntry.openDate) : 'غير محدد')}
                            <span class="badge ${item.status === 'مغلق' ? 'bg-green-500' : item.status === 'مفتوح' || item.status === 'قيد المراجعة' ? 'bg-yellow-500' : 'bg-blue-500'} mr-3">
                                ${item.status || (registryEntry?.status || 'غير محدد')}
                            </span>
                        </p>
                    </div>
                    <button class="text-white hover:bg-white/20 rounded-full w-8 h-8 flex items-center justify-center transition" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                
                <div class="modal-body p-6">
                    <!-- أزرار الإجراءات -->
                    <div class="flex flex-wrap gap-2 mb-6 p-4 bg-gray-50 rounded-lg border">
                        <button class="btn-primary btn-sm" onclick="PTW.printPermit('${permitId}')">
                            <i class="fas fa-print ml-1"></i> طباعة
                        </button>
                        <button class="btn-success btn-sm" onclick="PTW.exportPDF('${permitId}')">
                            <i class="fas fa-file-pdf ml-1"></i> تصدير PDF
                        </button>
                        ${isAdmin ? `
                            <button class="btn-warning btn-sm" onclick="this.closest('.modal-overlay').remove(); PTW.editPTW('${permitId}')">
                                <i class="fas fa-edit ml-1"></i> تعديل
                            </button>
                            <button class="btn-danger btn-sm" onclick="PTW.deletePermitFromRegistry('${permitId}')">
                                <i class="fas fa-trash ml-1"></i> حذف
                            </button>
                        ` : ''}
                        ${isOpen ? `
                            <button class="btn-secondary btn-sm" onclick="PTW.closePermitFromRegistry('${permitId}')">
                                <i class="fas fa-lock ml-1"></i> إغلاق التصريح
                            </button>
                        ` : ''}
                    </div>
                    
                    <!-- تفاصيل التصريح -->
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div class="space-y-3">
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">نوع العمل</label>
                                <p class="font-semibold text-gray-800">${Utils.escapeHTML(registryEntry ? this.getPermitTypeDisplay(registryEntry) : (item.workType || '-'))}</p>
                            </div>
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">الموقع</label>
                                <p class="font-semibold text-gray-800">${Utils.escapeHTML(item.siteName || item.location || '-')}</p>
                            </div>
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">الجهة الطالبة</label>
                                <p class="font-semibold text-gray-800">${Utils.escapeHTML(item.requestingParty || '-')}</p>
                            </div>
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">الجهة المصرح لها</label>
                                <p class="font-semibold text-gray-800">${Utils.escapeHTML(item.authorizedParty || '-')}</p>
                            </div>
                        </div>
                        <div class="space-y-3">
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">تاريخ البدء</label>
                                <p class="font-semibold text-gray-800">${item.startDate ? Utils.formatDate(item.startDate) : '-'}</p>
                            </div>
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">تاريخ الانتهاء</label>
                                <p class="font-semibold text-gray-800">${item.endDate ? Utils.formatDate(item.endDate) : '-'}</p>
                            </div>
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">إجمالي الوقت</label>
                                <p class="font-semibold text-blue-600">${registryEntry?.totalTime || '-'}</p>
                            </div>
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">الحالة</label>
                                <span class="badge badge-${this.getStatusBadgeClass(item.status)}">${item.status || '-'}</span>
                            </div>
                        </div>
                    </div>
                    
                    <!-- وصف العمل -->
                    <div class="mt-4 bg-white p-4 rounded border">
                        <label class="text-xs text-gray-500 block mb-1">وصف العمل</label>
                        <p class="text-gray-800">${Utils.escapeHTML(item.workDescription || 'غير محدد')}</p>
                    </div>
                    
                    <!-- فريق العمل -->
                    <div class="mt-4 bg-white p-4 rounded border">
                        <label class="text-xs text-gray-500 block mb-2">فريق العمل</label>
                        <div class="flex flex-wrap gap-2">${teamMembersHTML}</div>
                    </div>
                    
                    <!-- مسئولي المتابعة -->
                    <div class="mt-4 grid grid-cols-2 gap-4">
                        <div class="bg-white p-3 rounded border">
                            <label class="text-xs text-gray-500 block">مسئول المتابعة 01</label>
                            <p class="font-semibold text-gray-800">${Utils.escapeHTML(registryEntry?.supervisor1 || '-')}</p>
                        </div>
                        <div class="bg-white p-3 rounded border">
                            <label class="text-xs text-gray-500 block">مسئول المتابعة 02</label>
                            <p class="font-semibold text-gray-800">${Utils.escapeHTML(registryEntry?.supervisor2 || '-')}</p>
                        </div>
                    </div>
                </div>
                
                <div class="modal-footer border-t p-4 bg-gray-50 flex justify-end gap-2">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times ml-1"></i> إغلاق
                    </button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
    },
    
    /**
     * عرض تفاصيل التصريح اليدوي
     */
    viewManualPermitDetails(entryId) {
        const entry = this.registryData.find(r => r.id === entryId);
        if (!entry) {
            Notification.error('لم يتم العثور على التصريح اليدوي');
            return;
        }
        
        const isAdmin = AppState.currentUser?.role === 'admin';
        const permitTypeDisplay = this.getPermitTypeDisplay(entry);
        
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header bg-gradient-to-r from-blue-600 to-blue-800 text-white rounded-t-lg">
                    <div>
                        <h2 class="modal-title text-white flex items-center gap-2">
                            <i class="fas fa-file-alt"></i>
                            تفاصيل التصريح اليدوي #${entry.sequentialNumber}
                        </h2>
                        <p class="text-blue-100 text-sm mt-1">
                            <i class="fas fa-calendar-alt ml-1"></i>
                            ${entry.openDate ? Utils.formatDate(entry.openDate) : 'غير محدد'}
                            <span class="badge ${entry.status === 'اكتمل العمل بشكل آمن' ? 'bg-green-500' : entry.status === 'إغلاق جبري' ? 'bg-red-500' : 'bg-blue-500'} mr-3">
                                ${entry.status || 'غير محدد'}
                            </span>
                        </p>
                    </div>
                    <button class="text-white hover:bg-white/20 rounded-full w-8 h-8 flex items-center justify-center transition" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                
                <div class="modal-body p-6">
                    <!-- أزرار الإجراءات -->
                    <div class="flex flex-wrap gap-2 mb-6 p-4 bg-gray-50 rounded-lg border">
                        ${isAdmin ? `
                            <button class="btn-warning btn-sm" onclick="this.closest('.modal-overlay').remove(); PTW.openManualPermitForm('${entry.id}')">
                                <i class="fas fa-edit ml-1"></i> تعديل
                            </button>
                            <button class="btn-danger btn-sm" onclick="PTW.deleteManualPermitEntry('${entry.id}'); this.closest('.modal-overlay').remove();">
                                <i class="fas fa-trash ml-1"></i> حذف
                            </button>
                        ` : ''}
                    </div>
                    
                    <!-- تفاصيل التصريح -->
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div class="space-y-3">
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">نوع التصريح</label>
                                <p class="font-semibold text-gray-800">${Utils.escapeHTML(permitTypeDisplay)}</p>
                            </div>
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">الموقع</label>
                                <p class="font-semibold text-gray-800">${Utils.escapeHTML(entry.location || '-')}</p>
                            </div>
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">الجهة الطالبة</label>
                                <p class="font-semibold text-gray-800">${Utils.escapeHTML(entry.requestingParty || '-')}</p>
                            </div>
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">الجهة المصرح لها</label>
                                <p class="font-semibold text-gray-800">${Utils.escapeHTML(entry.authorizedParty || '-')}</p>
                            </div>
                        </div>
                        <div class="space-y-3">
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">الوقت من</label>
                                <p class="font-semibold text-gray-800">${entry.timeFrom && entry.timeFrom !== 'غير محدد' ? Utils.formatDate(entry.timeFrom) : '-'}</p>
                            </div>
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">الوقت إلى</label>
                                <p class="font-semibold text-gray-800">${entry.timeTo && entry.timeTo !== 'غير محدد' ? Utils.formatDate(entry.timeTo) : '-'}</p>
                            </div>
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">إجمالي الوقت</label>
                                <p class="font-semibold text-gray-800">${Utils.escapeHTML(entry.totalTime || '-')}</p>
                            </div>
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">حالة التصريح</label>
                                <p class="font-semibold text-gray-800">${Utils.escapeHTML(entry.status || '-')}</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="mt-4 space-y-3">
                        <div class="bg-white p-3 rounded border">
                            <label class="text-xs text-gray-500 block">وصف العمل</label>
                            <p class="text-gray-800 whitespace-pre-wrap">${Utils.escapeHTML(entry.workDescription || '-')}</p>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">مسؤول المتابعة 01</label>
                                <p class="font-semibold text-gray-800">${Utils.escapeHTML(entry.supervisor1 || '-')}</p>
                            </div>
                            <div class="bg-white p-3 rounded border">
                                <label class="text-xs text-gray-500 block">مسؤول المتابعة 02</label>
                                <p class="font-semibold text-gray-800">${Utils.escapeHTML(entry.supervisor2 || '-')}</p>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // إغلاق عند الضغط خارج النموذج
        modal.addEventListener('click', (event) => {
            if (event.target === modal) modal.remove();
        });
    },
    
    /**
     * طباعة التصريح
     */
    printPermit(permitId) {
        const item = AppState.appData.ptw.find(i => i.id === permitId);
        if (!item) {
            Notification.error('لم يتم العثور على التصريح');
            return;
        }
        
        const registryEntry = this.registryData.find(r => r.permitId === permitId);
        const teamMembers = Array.isArray(item.teamMembers) ? item.teamMembers.map(m => m.name || '-').join('، ') : 'غير محدد';
        
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html dir="rtl" lang="ar">
            <head>
                <meta charset="UTF-8">
                <title>تصريح عمل #${registryEntry?.sequentialNumber || item.id?.substring(0,8)}</title>
                <style>
                    * { margin: 0; padding: 0; box-sizing: border-box; }
                    body { font-family: 'Cairo', Arial, sans-serif; padding: 20px; background: white; }
                    .header { text-align: center; border-bottom: 3px solid #1e40af; padding-bottom: 15px; margin-bottom: 20px; }
                    .header h1 { color: #1e40af; font-size: 24px; }
                    .header p { color: #666; font-size: 14px; }
                    .permit-number { background: #1e40af; color: white; padding: 5px 15px; border-radius: 20px; display: inline-block; margin-top: 10px; }
                    .section { margin: 15px 0; }
                    .section-title { background: #f0f9ff; padding: 8px 12px; border-right: 4px solid #1e40af; font-weight: bold; margin-bottom: 10px; }
                    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
                    .field { padding: 8px; background: #fafafa; border: 1px solid #eee; border-radius: 4px; }
                    .field label { font-size: 11px; color: #666; display: block; }
                    .field p { font-size: 14px; font-weight: 600; margin-top: 3px; }
                    .full-width { grid-column: span 2; }
                    .status { display: inline-block; padding: 3px 10px; border-radius: 15px; font-size: 12px; }
                    .status-open { background: #fef3c7; color: #92400e; }
                    .status-closed { background: #dcfce7; color: #166534; }
                    .footer { margin-top: 30px; text-align: center; color: #999; font-size: 12px; border-top: 1px solid #eee; padding-top: 15px; }
                    @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>🔒 تصريح عمل</h1>
                    <p>نظام إدارة السلامة والصحة المهنية HSE</p>
                    <div class="permit-number">رقم التصريح: ${registryEntry?.sequentialNumber || item.id?.substring(0,8)}</div>
                </div>
                
                <div class="section">
                    <div class="section-title">معلومات التصريح الأساسية</div>
                    <div class="grid">
                        <div class="field"><label>نوع العمل</label><p>${Utils.escapeHTML(item.workType || '-')}</p></div>
                        <div class="field"><label>الحالة</label><p><span class="status ${item.status === 'مغلق' ? 'status-closed' : 'status-open'}">${item.status || '-'}</span></p></div>
                        <div class="field"><label>الموقع</label><p>${Utils.escapeHTML(item.siteName || item.location || '-')}</p></div>
                        <div class="field"><label>المكان الفرعي</label><p>${Utils.escapeHTML(item.sublocationName || item.sublocation || '-')}</p></div>
                        <div class="field"><label>تاريخ البدء</label><p>${item.startDate ? Utils.formatDate(item.startDate) : '-'}</p></div>
                        <div class="field"><label>تاريخ الانتهاء</label><p>${item.endDate ? Utils.formatDate(item.endDate) : '-'}</p></div>
                        <div class="field"><label>الجهة الطالبة</label><p>${Utils.escapeHTML(item.requestingParty || '-')}</p></div>
                        <div class="field"><label>الجهة المصرح لها</label><p>${Utils.escapeHTML(item.authorizedParty || '-')}</p></div>
                    </div>
                </div>
                
                <div class="section">
                    <div class="section-title">تفاصيل العمل</div>
                    <div class="grid">
                        <div class="field full-width"><label>وصف العمل</label><p>${Utils.escapeHTML(item.workDescription || '-')}</p></div>
                        <div class="field full-width"><label>فريق العمل</label><p>${teamMembers}</p></div>
                        <div class="field"><label>مسئول المتابعة 01</label><p>${Utils.escapeHTML(registryEntry?.supervisor1 || '-')}</p></div>
                        <div class="field"><label>مسئول المتابعة 02</label><p>${Utils.escapeHTML(registryEntry?.supervisor2 || '-')}</p></div>
                    </div>
                </div>
                
                <div class="footer">
                    <p>تم الطباعة في: ${new Date().toLocaleString('ar-SA')}</p>
                    <p>نظام HSE - جميع الحقوق محفوظة</p>
                </div>
                
                <script>window.onload = function() { window.print(); }</script>
            </body>
            </html>
        `);
        printWindow.document.close();
    },
    
    /**
     * حذف التصريح من السجل (لمدير النظام فقط)
     */
    async deletePermitFromRegistry(permitId) {
        if (AppState.currentUser?.role !== 'admin') {
            Notification.error('غير مصرح لك بحذف التصاريح');
            return;
        }
        
        if (!confirm('هل أنت متأكد من حذف هذا التصريح؟\nسيتم حذفه نهائياً من النظام.')) return;
        
        try {
            Loading.show();
            
            // حذف من بيانات التصاريح
            const ptwIndex = AppState.appData.ptw.findIndex(p => p.id === permitId);
            if (ptwIndex > -1) {
                AppState.appData.ptw.splice(ptwIndex, 1);
            }
            
            // حذف من السجل
            this.removeFromRegistry(permitId);
            
            // حفظ البيانات
            if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                await window.DataManager.save();
            }
            
            // إغلاق النافذة المنبثقة
            document.querySelector('.modal-overlay')?.remove();
            
            // تحديث العرض
            this.loadPTWList();
            const registryContent = document.getElementById('ptw-registry-content');
            if (registryContent && registryContent.style.display !== 'none') {
                registryContent.innerHTML = this.renderRegistryContent();
                this.setupRegistryEventListeners();
            }
            
            Notification.success('تم حذف التصريح بنجاح');
        } catch (error) {
            Utils.safeError('خطأ في حذف التصريح:', error);
            Notification.error('حدث خطأ أثناء حذف التصريح');
        } finally {
            Loading.hide();
        }
    },
    
    /**
     * إعداد مستمعي أحداث السجل
     */
    setupRegistryEventListeners() {
        // زر إضافة تصريح يدوي
        const addManualBtn = document.getElementById('ptw-registry-add-manual');
        if (addManualBtn) {
            addManualBtn.onclick = () => this.openManualPermitForm();
        }
        
        // استيراد Excel
        const importExcelBtn = document.getElementById('ptw-registry-import-excel');
        if (importExcelBtn) {
            importExcelBtn.onclick = () => this.showImportExcelModal();
        }
        
        // تصدير Excel
        const exportExcelBtn = document.getElementById('ptw-registry-export-excel');
        if (exportExcelBtn) {
            exportExcelBtn.onclick = () => this.exportRegistryToExcel();
        }
        
        // تصدير PDF
        const exportPdfBtn = document.getElementById('ptw-registry-export-pdf');
        if (exportPdfBtn) {
            exportPdfBtn.onclick = () => this.exportRegistryToPDF();
        }
        
        // البحث
        const searchInput = document.getElementById('registry-search');
        if (searchInput) {
            searchInput.oninput = () => this.applyRegistryFilters();
        }
        
        // فلتر الحالة
        const filterStatus = document.getElementById('registry-filter-status');
        if (filterStatus) {
            filterStatus.onchange = () => this.applyRegistryFilters();
        }
        
        // فلتر التاريخ
        const filterDateFrom = document.getElementById('registry-filter-date-from');
        const filterDateTo = document.getElementById('registry-filter-date-to');
        if (filterDateFrom) filterDateFrom.onchange = () => this.applyRegistryFilters();
        if (filterDateTo) filterDateTo.onchange = () => this.applyRegistryFilters();
    },
    
    /**
     * تطبيق الفلاتر على السجل
     */
    applyRegistryFilters() {
        const searchTerm = document.getElementById('registry-search')?.value.toLowerCase() || '';
        const statusFilter = document.getElementById('registry-filter-status')?.value || '';
        const dateFromFilter = document.getElementById('registry-filter-date-from')?.value || '';
        const dateToFilter = document.getElementById('registry-filter-date-to')?.value || '';
        
        const rows = document.querySelectorAll('[data-registry-id]');
        rows.forEach(row => {
            let show = true;
            const rowText = row.textContent.toLowerCase();
            const registryId = row.getAttribute('data-registry-id');
            const entry = this.registryData.find(r => r.id === registryId);
            
            if (!entry) { row.style.display = 'none'; return; }
            
            if (searchTerm && !rowText.includes(searchTerm)) show = false;
            if (statusFilter && entry.status !== statusFilter) show = false;
            if (dateFromFilter) {
                const entryDate = new Date(entry.openDate).toISOString().split('T')[0];
                if (entryDate < dateFromFilter) show = false;
            }
            if (dateToFilter) {
                const entryDate = new Date(entry.openDate).toISOString().split('T')[0];
                if (entryDate > dateToFilter) show = false;
            }
            
            row.style.display = show ? '' : 'none';
        });
    },
    
    /**
     * فتح نموذج إدخال تصريح يدوي
     */
    openManualPermitForm(entryId = null) {
        const isEdit = entryId !== null;
        const existingEntry = entryId ? this.registryData.find(r => r.id === entryId) : null;
        
        const sites = this.getSiteOptions();
        const permitTypes = ['أعمال ساخنة', 'أعمال باردة', 'أعمال كهربائية', 'أعمال في الأماكن المغلقة', 'أعمال في الارتفاعات', 'أعمال أخرى'];
        const statusOptions = ['اكتمل العمل بشكل آمن', 'لم يكتمل العمل', 'إغلاق جبري'];
        
        // توليد رقم مسلسل تلقائي إذا كان جديد (سيتم إعادة حسابه عند الحفظ)
        const sequentialNumber = existingEntry?.sequentialNumber || this.generateRegistrySequentialNumber();
        
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px; max-height: 90vh; overflow-y: auto;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-plus-circle ml-2"></i>
                        ${isEdit ? 'تعديل تصريح يدوي' : 'إضافة تصريح يدوي / Manual Permit Entry'}
                    </h2>
                    <button class="modal-close" title="إغلاق">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <form id="manual-permit-form">
                    <div class="modal-body space-y-4">
                        <!-- مسلسل (تلقائي) -->
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">مسلسل *</label>
                            <input type="text" id="manual-permit-sequential" class="form-input" value="${sequentialNumber}" readonly style="background-color: #f3f4f6;">
                            <small class="text-gray-500">يتم توليد الرقم تلقائياً</small>
                        </div>
                        
                        <!-- التاريخ -->
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">التاريخ *</label>
                            <input type="date" id="manual-permit-date" class="form-input" required 
                                value="${existingEntry?.openDate ? new Date(existingEntry.openDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]}">
                        </div>
                        
                        <!-- نوع التصريح (متعدد) -->
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">نوع التصريح *</label>
                            <div class="border border-gray-300 rounded-lg p-3 bg-gray-50" style="max-height: 200px; overflow-y: auto;">
                                ${permitTypes.map((type, index) => {
                                    // التحقق من الأنواع المحددة مسبقاً (يمكن أن تكون نصاً أو مصفوفة)
                                    let isChecked = false;
                                    if (existingEntry?.permitType) {
                                        if (Array.isArray(existingEntry.permitType)) {
                                            isChecked = existingEntry.permitType.includes(type);
                                        } else if (typeof existingEntry.permitType === 'string') {
                                            // إذا كان النص يحتوي على فاصلة أو فاصلة منقوطة، نفصلها
                                            const typesArray = existingEntry.permitType.split(/[،,;]/).map(t => t.trim());
                                            isChecked = typesArray.includes(type) || existingEntry.permitType === type;
                                        }
                                    }
                                    return `
                                        <label class="flex items-center gap-2 py-2 cursor-pointer hover:bg-gray-100 rounded px-2">
                                            <input type="checkbox" 
                                                name="manual-permit-type" 
                                                value="${Utils.escapeHTML(type)}" 
                                                class="form-checkbox"
                                                ${isChecked ? 'checked' : ''}
                                                onchange="this.closest('label').classList.toggle('bg-blue-50', this.checked)">
                                            <span class="text-sm">${Utils.escapeHTML(type)}</span>
                                        </label>
                                    `;
                                }).join('')}
                            </div>
                            <small class="text-gray-500 mt-1 block">يمكنك اختيار أكثر من نوع تصريح</small>
                        </div>
                        
                        <!-- الجهة الطالبة -->
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الجهة الطالبة *</label>
                            <input type="text" id="manual-permit-requesting-party" class="form-input" required 
                                value="${Utils.escapeHTML(existingEntry?.requestingParty || '')}" 
                                placeholder="أدخل الجهة الطالبة">
                        </div>
                        
                        <!-- الموقع -->
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الموقع *</label>
                            <select id="manual-permit-location" class="form-input" required>
                                <option value="">-- اختر الموقع --</option>
                                ${sites.map(site => {
                                    // البحث عن الموقع المحدد - يمكن أن يكون locationId أو اسم الموقع
                                    let isSelected = false;
                                    if (existingEntry) {
                                        if (existingEntry.locationId === site.id) {
                                            isSelected = true;
                                        } else if (existingEntry.location) {
                                            // إذا كان الموقع يحتوي على "-" (أي يوجد موقع فرعي)
                                            const locationParts = existingEntry.location.split(' - ');
                                            const mainLocation = locationParts[0];
                                            if (mainLocation === site.name || existingEntry.location === site.name) {
                                                isSelected = true;
                                            }
                                        }
                                    }
                                    return `
                                    <option value="${Utils.escapeHTML(site.id)}" data-site-name="${Utils.escapeHTML(site.name)}" ${isSelected ? 'selected' : ''}>${Utils.escapeHTML(site.name)}</option>
                                `;
                                }).join('')}
                            </select>
                        </div>
                        
                        <!-- الموقع الفرعي -->
                        <div id="manual-permit-sublocation-wrapper" style="display: none;">
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الموقع الفرعي</label>
                            <select id="manual-permit-sublocation" class="form-input">
                                <option value="">-- اختر الموقع الفرعي (اختياري) --</option>
                            </select>
                            <small class="text-gray-500">يتم تحديث القائمة تلقائياً بناءً على الموقع المحدد</small>
                        </div>
                        
                        <!-- الوقت من وإلى -->
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الوقت من *</label>
                                <input type="datetime-local" id="manual-permit-time-from" class="form-input" required 
                                    value="${existingEntry?.timeFrom && existingEntry.timeFrom !== 'غير محدد' ? new Date(existingEntry.timeFrom).toISOString().slice(0, 16) : ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الوقت إلى *</label>
                                <input type="datetime-local" id="manual-permit-time-to" class="form-input" required 
                                    value="${existingEntry?.timeTo && existingEntry.timeTo !== 'غير محدد' ? new Date(existingEntry.timeTo).toISOString().slice(0, 16) : ''}">
                            </div>
                        </div>
                        
                        <!-- إجمالي الوقت (تلقائي) -->
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">إجمالي الوقت</label>
                            <input type="text" id="manual-permit-total-time" class="form-input" readonly 
                                value="${Utils.escapeHTML(existingEntry?.totalTime || '')}" 
                                style="background-color: #f3f4f6;">
                            <small class="text-gray-500">يُحسب تلقائياً بعد إدخال الوقت من وإلى</small>
                        </div>
                        
                        <!-- الجهة المصرح لها -->
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الجهة المصرح لها *</label>
                            <input type="text" id="manual-permit-authorized-party" class="form-input" required 
                                value="${Utils.escapeHTML(existingEntry?.authorizedParty || '')}" 
                                placeholder="أدخل الجهة المصرح لها">
                        </div>
                        
                        <!-- وصف العمل -->
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">وصف العمل *</label>
                            <textarea id="manual-permit-work-description" class="form-input" rows="3" required 
                                placeholder="أدخل وصف العمل">${Utils.escapeHTML(existingEntry?.workDescription || '')}</textarea>
                        </div>
                        
                        <!-- مسؤول المتابعة -->
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">مسؤول المتابعة 01</label>
                                <input type="text" id="manual-permit-supervisor1" class="form-input" 
                                    value="${Utils.escapeHTML(existingEntry?.supervisor1 || '')}" 
                                    placeholder="أدخل اسم المسؤول الأول">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">مسؤول المتابعة 02</label>
                                <input type="text" id="manual-permit-supervisor2" class="form-input" 
                                    value="${Utils.escapeHTML(existingEntry?.supervisor2 || '')}" 
                                    placeholder="أدخل اسم المسؤول الثاني">
                            </div>
                        </div>
                        
                        <!-- حالة التصريح -->
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">حالة التصريح *</label>
                            <select id="manual-permit-status" class="form-input" required>
                                <option value="">-- اختر الحالة --</option>
                                ${statusOptions.map(status => `
                                    <option value="${Utils.escapeHTML(status)}" ${existingEntry?.status === status ? 'selected' : ''}>${Utils.escapeHTML(status)}</option>
                                `).join('')}
                            </select>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn-secondary" data-action="close">إلغاء</button>
                        <button type="submit" class="btn-primary">
                            <i class="fas fa-save ml-2"></i>
                            ${isEdit ? 'حفظ التعديلات' : 'حفظ التصريح'}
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
        
        // حساب إجمالي الوقت تلقائياً
        const timeFromInput = modal.querySelector('#manual-permit-time-from');
        const timeToInput = modal.querySelector('#manual-permit-time-to');
        const totalTimeInput = modal.querySelector('#manual-permit-total-time');
        
        const calculateTotalTime = () => {
            const timeFrom = timeFromInput.value;
            const timeTo = timeToInput.value;
            if (timeFrom && timeTo) {
                try {
                    const start = new Date(timeFrom);
                    const end = new Date(timeTo);
                    const diffMs = end - start;
                    if (diffMs >= 0) {
                        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
                        const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
                        if (diffHours === 0) {
                            totalTimeInput.value = `${diffMinutes} دقيقة`;
                        } else if (diffMinutes === 0) {
                            totalTimeInput.value = `${diffHours} ساعة`;
                        } else {
                            totalTimeInput.value = `${diffHours} ساعة و ${diffMinutes} دقيقة`;
                        }
                    } else {
                        totalTimeInput.value = 'غير صحيح';
                    }
                } catch (error) {
                    totalTimeInput.value = 'خطأ';
                }
            } else {
                totalTimeInput.value = '';
            }
        };
        
        timeFromInput?.addEventListener('change', calculateTotalTime);
        timeToInput?.addEventListener('change', calculateTotalTime);
        
        // حساب الوقت عند التحميل إذا كانت البيانات موجودة
        if (existingEntry?.timeFrom && existingEntry?.timeTo) {
            calculateTotalTime();
        }
        
        // تحديث قائمة المواقع الفرعية بناءً على الموقع المحدد
        const locationSelect = modal.querySelector('#manual-permit-location');
        const sublocationWrapper = modal.querySelector('#manual-permit-sublocation-wrapper');
        const sublocationSelect = modal.querySelector('#manual-permit-sublocation');
        
        const updateSublocationOptions = () => {
            const selectedSiteId = locationSelect?.value;
            const selectedOption = locationSelect?.options[locationSelect?.selectedIndex];
            const selectedSiteName = selectedOption?.getAttribute('data-site-name') || selectedOption?.textContent;
            
            if (selectedSiteId && sublocationSelect && sublocationWrapper) {
                // الحصول على المواقع الفرعية
                const places = this.getPlaceOptions(selectedSiteId);
                
                if (places && places.length > 0) {
                    // إظهار حقل الموقع الفرعي
                    sublocationWrapper.style.display = 'block';
                    
                    // حفظ القيمة الحالية
                    const currentValue = sublocationSelect.value || existingEntry?.sublocationId || '';
                    let selectedPlaceId = currentValue;
                    
                    // إذا كان هناك موقع فرعي محفوظ ولكن لا يوجد في القائمة، نحاول البحث بالاسم
                    if (existingEntry?.sublocation && !selectedPlaceId) {
                        const foundPlace = places.find(p => p.name === existingEntry.sublocation);
                        if (foundPlace) selectedPlaceId = foundPlace.id;
                    }
                    
                    // تحديث القائمة
                    sublocationSelect.innerHTML = '<option value="">-- اختر الموقع الفرعي (اختياري) --</option>' +
                        places.map(place => {
                            const selected = selectedPlaceId === place.id || existingEntry?.sublocation === place.name ? 'selected' : '';
                            return `<option value="${Utils.escapeHTML(place.id)}" data-place-name="${Utils.escapeHTML(place.name)}" ${selected}>${Utils.escapeHTML(place.name)}</option>`;
                        }).join('');
                    
                    // تحديد القيمة المحددة
                    if (selectedPlaceId) {
                        sublocationSelect.value = selectedPlaceId;
                    }
                } else {
                    // إخفاء حقل الموقع الفرعي إذا لم توجد أماكن فرعية
                    sublocationWrapper.style.display = 'none';
                    sublocationSelect.innerHTML = '<option value="">-- اختر الموقع الفرعي (اختياري) --</option>';
                    sublocationSelect.value = '';
                }
            } else {
                // إخفاء حقل الموقع الفرعي إذا لم يتم اختيار موقع
                if (sublocationWrapper) sublocationWrapper.style.display = 'none';
                if (sublocationSelect) {
                    sublocationSelect.innerHTML = '<option value="">-- اختر الموقع الفرعي (اختياري) --</option>';
                    sublocationSelect.value = '';
                }
            }
        };
        
        // إضافة مستمع لتغيير الموقع
        locationSelect?.addEventListener('change', updateSublocationOptions);
        
        // تحديث قائمة المواقع الفرعية عند التحميل إذا كان هناك موقع محدد
        if (existingEntry?.location || locationSelect?.value) {
            updateSublocationOptions();
        }
        
        // معالجة حفظ النموذج
        modal.querySelector('#manual-permit-form')?.addEventListener('submit', async (event) => {
            event.preventDefault();
            await this.saveManualPermitEntry(modal, entryId);
        });
    },
    
    /**
     * حفظ تصريح يدوي
     */
    async saveManualPermitEntry(modal, entryId = null) {
        try {
            // الحصول على بيانات الموقع
            const locationSelect = modal.querySelector('#manual-permit-location');
            const selectedLocationOption = locationSelect?.options[locationSelect?.selectedIndex];
            const locationId = locationSelect?.value;
            const locationName = selectedLocationOption?.getAttribute('data-site-name') || selectedLocationOption?.textContent || '';
            
            // الحصول على بيانات الموقع الفرعي
            const sublocationSelect = modal.querySelector('#manual-permit-sublocation');
            const selectedSublocationOption = sublocationSelect?.options[sublocationSelect?.selectedIndex];
            const sublocationId = sublocationSelect?.value || null;
            const sublocationName = selectedSublocationOption?.getAttribute('data-place-name') || (selectedSublocationOption && selectedSublocationOption.value ? selectedSublocationOption.textContent : null);
            
            // جمع أنواع التصريح المحددة من checkboxes
            const selectedPermitTypes = Array.from(modal.querySelectorAll('input[name="manual-permit-type"]:checked'))
                .map(cb => cb.value);
            
            if (selectedPermitTypes.length === 0) {
                Notification.warning('يرجى اختيار نوع تصريح واحد على الأقل');
                return;
            }
            
            const formData = {
                sequentialNumber: parseInt(modal.querySelector('#manual-permit-sequential')?.value || '0'),
                date: modal.querySelector('#manual-permit-date')?.value,
                permitType: selectedPermitTypes, // مصفوفة من الأنواع
                permitTypeDisplay: selectedPermitTypes.join('، '), // نص للعرض
                requestingParty: modal.querySelector('#manual-permit-requesting-party')?.value.trim(),
                locationId: locationId,
                location: locationName,
                sublocationId: sublocationId,
                sublocation: sublocationName,
                timeFrom: modal.querySelector('#manual-permit-time-from')?.value,
                timeTo: modal.querySelector('#manual-permit-time-to')?.value,
                totalTime: modal.querySelector('#manual-permit-total-time')?.value,
                authorizedParty: modal.querySelector('#manual-permit-authorized-party')?.value.trim(),
                workDescription: modal.querySelector('#manual-permit-work-description')?.value.trim(),
                supervisor1: modal.querySelector('#manual-permit-supervisor1')?.value.trim(),
                supervisor2: modal.querySelector('#manual-permit-supervisor2')?.value.trim(),
                status: modal.querySelector('#manual-permit-status')?.value
            };
            
            // التحقق من البيانات المطلوبة
            if (!formData.date || !formData.permitType || !Array.isArray(formData.permitType) || formData.permitType.length === 0 || 
                !formData.requestingParty || !formData.locationId || !formData.location ||
                !formData.timeFrom || !formData.timeTo || !formData.authorizedParty || !formData.workDescription || !formData.status) {
                Notification.warning('يرجى إدخال جميع الحقول المطلوبة');
                return;
            }
            
            // تحويل التاريخ والوقت إلى ISO format
            const openDate = new Date(formData.date).toISOString();
            const timeFromISO = new Date(formData.timeFrom).toISOString();
            const timeToISO = new Date(formData.timeTo).toISOString();
            
            // توليد رقم تسلسلي جديد إذا كان إدخال جديد
            const sequentialNumber = entryId 
                ? formData.sequentialNumber 
                : this.generateRegistrySequentialNumber();
            
            // بناء نص الموقع الكامل (مع الموقع الفرعي إن وجد)
            const fullLocationText = formData.sublocation 
                ? `${formData.location} - ${formData.sublocation}` 
                : formData.location;
            
            // إنشاء أو تحديث السجل
            const entry = {
                id: entryId || Utils.generateId('REG'),
                sequentialNumber: sequentialNumber,
                permitId: entryId ? (this.registryData.find(r => r.id === entryId)?.permitId || Utils.generateId('PTW_MANUAL')) : Utils.generateId('PTW_MANUAL'),
                openDate: openDate,
                permitType: formData.permitType, // مصفوفة من الأنواع
                permitTypeDisplay: formData.permitTypeDisplay, // نص للعرض (مفصول بفواصل)
                requestingParty: formData.requestingParty,
                locationId: formData.locationId,
                location: fullLocationText,
                sublocationId: formData.sublocationId,
                sublocation: formData.sublocation,
                timeFrom: timeFromISO,
                timeTo: timeToISO,
                totalTime: formData.totalTime || this.calculateTotalTime(timeFromISO, timeToISO),
                authorizedParty: formData.authorizedParty,
                workDescription: formData.workDescription,
                supervisor1: formData.supervisor1 || 'غير محدد',
                supervisor2: formData.supervisor2 || 'غير محدد',
                status: formData.status,
                closureDate: formData.status === 'اكتمل العمل بشكل آمن' || formData.status === 'إغلاق جبري' ? timeToISO : null,
                closureReason: formData.status === 'إغلاق جبري' ? 'إغلاق جبري' : null,
                createdAt: entryId ? (this.registryData.find(r => r.id === entryId)?.createdAt || new Date().toISOString()) : new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };
            
            // إضافة أو تحديث السجل
            if (entryId) {
                const index = this.registryData.findIndex(r => r.id === entryId);
                if (index !== -1) {
                    this.registryData[index] = entry;
                }
            } else {
                this.registryData.push(entry);
            }
            
            // حفظ البيانات
            await this.saveRegistryData();
            
            // إغلاق النموذج
            modal.remove();
            
            // تحديث الواجهة
            if (this.currentTab === 'registry') {
                const registryContent = document.getElementById('ptw-registry-content');
                if (registryContent) {
                    registryContent.innerHTML = this.renderRegistryContent();
                    this.setupRegistryEventListeners();
                }
            }
            
            Notification.success(entryId ? 'تم تحديث التصريح بنجاح' : 'تم إضافة التصريح اليدوي بنجاح');
        } catch (error) {
            Utils.safeError('خطأ في حفظ التصريح اليدوي:', error);
            Notification.error('حدث خطأ أثناء حفظ التصريح: ' + (error.message || 'خطأ غير معروف'));
        }
    },
    
    /**
     * حذف تصريح يدوي من السجل
     */
    async deleteManualPermitEntry(entryId) {
        if (!confirm('هل أنت متأكد من حذف هذا التصريح اليدوي؟\nسيتم حذفه نهائياً من السجل.')) return;
        
        try {
            const index = this.registryData.findIndex(r => r.id === entryId);
            if (index === -1) {
                Notification.error('التصريح غير موجود');
                return;
            }
            
            // التأكد من أنه تصريح يدوي
            const entry = this.registryData[index];
            if (!entry.permitId || !entry.permitId.startsWith('PTW_MANUAL')) {
                Notification.warning('يمكن حذف التصاريح اليدوية فقط من هنا');
                return;
            }
            
            this.registryData.splice(index, 1);
            await this.saveRegistryData();
            
            // تحديث الواجهة
            if (this.currentTab === 'registry') {
                const registryContent = document.getElementById('ptw-registry-content');
                if (registryContent) {
                    registryContent.innerHTML = this.renderRegistryContent();
                    this.setupRegistryEventListeners();
                }
            }
            
            Notification.success('تم حذف التصريح اليدوي بنجاح');
        } catch (error) {
            Utils.safeError('خطأ في حذف التصريح اليدوي:', error);
            Notification.error('حدث خطأ أثناء حذف التصريح');
        }
    },
    
    /**
     * إغلاق تصريح من السجل
     */
    async closePermitFromRegistry(permitId) {
        if (!confirm('هل أنت متأكد من إغلاق هذا التصريح؟')) return;
        
        const permit = AppState.appData.ptw?.find(p => p.id === permitId);
        if (!permit) {
            Notification.error('التصريح غير موجود');
            return;
        }
        
        const closureReason = prompt('أدخل سبب إغلاق التصريح:');
        if (!closureReason) return;
        
        permit.status = 'مغلق';
        permit.closureTime = new Date().toISOString();
        permit.closureReason = closureReason;
        permit.closureStatus = 'completed';
        
        // حفظ التصريح
        if (typeof GoogleIntegration !== 'undefined' && GoogleIntegration.autoSave) {
            await GoogleIntegration.autoSave('PTW', AppState.appData.ptw);
        }
        
        // تحديث السجل
        await this.updateRegistryEntry(permit);
        
        // تحديث الواجهة
        this.updateKPIs();
        if (this.currentTab === 'registry') {
            const registryContent = document.getElementById('ptw-registry-content');
            if (registryContent) {
                registryContent.innerHTML = this.renderRegistryContent();
                this.setupRegistryEventListeners();
            }
        }
        
        Notification.success('تم إغلاق التصريح بنجاح');
    },
    
    /**
     * تصدير السجل إلى Excel
     */
    async exportRegistryToExcel() {
        if (this.registryData.length === 0) {
            Notification.warning('لا توجد بيانات للتصدير');
            return;
        }
        
        const data = this.registryData.map(entry => ({
            'مسلسل': entry.sequentialNumber,
            'التاريخ': new Date(entry.openDate).toLocaleDateString('ar-EG'),
            'نوع التصريح': this.getPermitTypeDisplay(entry),
            'الجهة الطالبة': entry.requestingParty,
            'الموقع': entry.location,
            'الوقت من': entry.timeFrom,
            'الوقت إلى': entry.closureDate || entry.timeTo,
            'إجمالي الوقت': entry.totalTime,
            'الجهة المصرح لها': entry.authorizedParty,
            'وصف العمل': entry.workDescription,
            'مسئول المتابعة 01': entry.supervisor1,
            'مسئول المتابعة 02': entry.supervisor2,
            'حالة التصريح': entry.status
        }));
        
        if (typeof XLSX !== 'undefined') {
            const ws = XLSX.utils.json_to_sheet(data);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'سجل التصاريح');
            XLSX.writeFile(wb, `سجل_تصاريح_العمل_${new Date().toISOString().split('T')[0]}.xlsx`);
            Notification.success('تم تصدير السجل إلى Excel بنجاح');
        } else {
            Notification.error('مكتبة Excel غير متوفرة');
        }
    },
    
    /**
     * تصدير السجل إلى PDF
     */
    async exportRegistryToPDF() {
        if (this.registryData.length === 0) {
            Notification.warning('لا توجد بيانات للتصدير');
            return;
        }
        
        if (typeof window.jspdf === 'undefined' || typeof window.jspdf.jsPDF === 'undefined') {
            Notification.error('مكتبة PDF غير متوفرة');
            return;
        }
        
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('l', 'mm', 'a4');
        
        doc.setFontSize(18);
        doc.text('سجل حصر تصاريح الأعمال', doc.internal.pageSize.getWidth() / 2, 15, { align: 'center' });
        doc.setFontSize(10);
        doc.text(`تاريخ الإصدار: ${new Date().toLocaleDateString('ar-EG')}`, doc.internal.pageSize.getWidth() / 2, 22, { align: 'center' });
        
        const headers = ['مسلسل', 'التاريخ', 'نوع التصريح', 'الجهة الطالبة', 'الموقع', 'إجمالي الوقت', 'الجهة المصرح لها', 'مسئول 01', 'مسئول 02', 'الحالة'];
        const rows = this.registryData.map(entry => [
            entry.sequentialNumber,
            new Date(entry.openDate).toLocaleDateString('ar-EG'),
            this.getPermitTypeDisplay(entry),
            entry.requestingParty,
            entry.location,
            entry.totalTime,
            entry.authorizedParty,
            entry.supervisor1,
            entry.supervisor2,
            entry.status
        ]);
        
        if (typeof doc.autoTable !== 'undefined') {
            doc.autoTable({
                head: [headers],
                body: rows,
                startY: 30,
                styles: { fontSize: 8, cellPadding: 2, halign: 'center' },
                headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: 'bold' },
                alternateRowStyles: { fillColor: [245, 247, 250] }
            });
        }
        
        doc.save(`سجل_تصاريح_العمل_${new Date().toISOString().split('T')[0]}.pdf`);
        Notification.success('تم تصدير السجل إلى PDF بنجاح');
    },
    
    /**
     * عرض نافذة استيراد Excel
     */
    showImportExcelModal() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px;">
                <div class="modal-header">
                    <h2 class="modal-title"><i class="fas fa-file-import ml-2"></i>استيراد سجل حصر التصاريح من ملف Excel</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body space-y-4">
                    <div class="bg-blue-50 border border-blue-200 rounded p-4">
                        <p class="text-sm text-blue-800 mb-2"><strong>تعليمات الاستيراد:</strong></p>
                        <p class="text-sm text-blue-700">يجب أن يحتوي ملف Excel على الأعمدة التالية (باللغة العربية أو الإنجليزية):</p>
                        <ul class="text-sm text-blue-700 list-disc mr-6 mt-2 space-y-1">
                            <li><strong>مسلسل</strong> أو <strong>Sequential Number</strong> - رقم تسلسلي</li>
                            <li><strong>التاريخ</strong> أو <strong>Date</strong> - تاريخ فتح التصريح</li>
                            <li><strong>نوع التصريح</strong> أو <strong>Permit Type</strong> - نوع العمل</li>
                            <li><strong>الجهة الطالبة</strong> أو <strong>Requesting Party</strong> - الجهة الطالبة</li>
                            <li><strong>الموقع</strong> أو <strong>Location</strong> - موقع تنفيذ العمل</li>
                            <li><strong>الوقت من</strong> أو <strong>Time From</strong> - وقت بدء العمل</li>
                            <li><strong>الوقت إلى</strong> أو <strong>Time To</strong> - وقت انتهاء العمل</li>
                            <li><strong>إجمالي الوقت</strong> أو <strong>Total Time</strong> - إجمالي الوقت (اختياري، سيتم حسابه تلقائياً)</li>
                            <li><strong>الجهة المصرح لها</strong> أو <strong>Authorized Party</strong> - الجهة المخولة</li>
                            <li><strong>وصف العمل</strong> أو <strong>Work Description</strong> - وصف العمل</li>
                            <li><strong>مسئول المتابعة 01</strong> أو <strong>Supervisor 1</strong> - مسئول المتابعة الأول</li>
                            <li><strong>مسئول المتابعة 02</strong> أو <strong>Supervisor 2</strong> - مسئول المتابعة الثاني</li>
                            <li><strong>حالة التصريح</strong> أو <strong>Status</strong> - حالة التصريح (مفتوح/مغلق)</li>
                        </ul>
                        <p class="text-xs text-blue-700 mt-3"><strong>ملاحظة:</strong> سيتم إنشاء معرفات فريدة تلقائياً للصفحات المستوردة. إذا كان هناك سجل موجود بنفس الرقم المسلسل، سيتم تحديثه.</p>
                    </div>
                    <div>
                        <label class="block text-sm font-semibold text-gray-700 mb-2">
                            <i class="fas fa-file-excel ml-2"></i>
                            اختر ملف Excel (.xlsx, .xls)
                        </label>
                        <input type="file" id="registry-excel-file-input" accept=".xlsx,.xls" class="form-input">
                    </div>
                    <div id="registry-import-preview" class="hidden">
                        <h3 class="text-sm font-semibold mb-2">معاينة البيانات (أول 5 صفوف):</h3>
                        <div class="max-h-60 overflow-auto border rounded">
                            <table class="data-table text-xs">
                                <thead id="registry-preview-head"></thead>
                                <tbody id="registry-preview-body"></tbody>
                            </table>
                        </div>
                        <p id="registry-preview-count" class="text-sm text-gray-600 mt-2"></p>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                    <button id="registry-import-confirm-btn" class="btn-primary" disabled>
                        <i class="fas fa-upload ml-2"></i>استيراد البيانات
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const fileInput = modal.querySelector('#registry-excel-file-input');
        const confirmBtn = modal.querySelector('#registry-import-confirm-btn');
        const previewContainer = modal.querySelector('#registry-import-preview');
        const previewHead = modal.querySelector('#registry-preview-head');
        const previewBody = modal.querySelector('#registry-preview-body');
        const previewCount = modal.querySelector('#registry-preview-count');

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
            await this.importRegistryFromExcel(importedRows, modal);
        });
    },
    
    /**
     * استيراد البيانات من Excel إلى السجل
     */
    async importRegistryFromExcel(rows, modal) {
        if (!rows || rows.length === 0) {
            Notification.error('لا توجد بيانات للاستيراد');
            return;
        }

        try {
            Loading.show('جاري استيراد البيانات...');
            
            let imported = 0;
            let updated = 0;
            let skipped = 0;
            let errors = 0;

            // خريطة الأعمدة المحتملة (عربي/إنجليزي)
            const columnMap = {
                sequentialNumber: ['مسلسل', 'Sequential Number', 'sequentialNumber', 'مسلسل'],
                openDate: ['التاريخ', 'Date', 'openDate', 'تاريخ', 'تاريخ فتح التصريح'],
                permitType: ['نوع التصريح', 'Permit Type', 'permitType', 'نوع العمل'],
                requestingParty: ['الجهة الطالبة', 'Requesting Party', 'requestingParty', 'الجهة الطالبة'],
                location: ['الموقع', 'Location', 'location', 'موقع'],
                timeFrom: ['الوقت من', 'Time From', 'timeFrom', 'وقت من', 'بدء العمل'],
                timeTo: ['الوقت إلى', 'Time To', 'timeTo', 'وقت إلى', 'انتهاء العمل'],
                totalTime: ['إجمالي الوقت', 'Total Time', 'totalTime', 'إجمالي'],
                authorizedParty: ['الجهة المصرح لها', 'Authorized Party', 'authorizedParty', 'الجهة المصرح'],
                workDescription: ['وصف العمل', 'Work Description', 'workDescription', 'الوصف'],
                supervisor1: ['مسئول المتابعة 01', 'Supervisor 1', 'supervisor1', 'مسئول 01'],
                supervisor2: ['مسئول المتابعة 02', 'Supervisor 2', 'supervisor2', 'مسئول 02'],
                status: ['حالة التصريح', 'Status', 'status', 'الحالة']
            };

            // دالة للعثور على اسم العمود الصحيح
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

            // دالة لتحويل التاريخ
            const parseDate = (dateValue) => {
                if (!dateValue) return null;
                if (dateValue instanceof Date) return dateValue.toISOString();
                if (typeof dateValue === 'string') {
                    // محاولة تحليل التاريخ
                    const date = new Date(dateValue);
                    if (!isNaN(date.getTime())) return date.toISOString();
                }
                // محاولة تحليل من Excel serial date
                if (typeof dateValue === 'number') {
                    const excelEpoch = new Date(1899, 11, 30);
                    const date = new Date(excelEpoch.getTime() + dateValue * 24 * 60 * 60 * 1000);
                    if (!isNaN(date.getTime())) return date.toISOString();
                }
                return null;
            };

            for (const row of rows) {
                try {
                    // استخراج البيانات
                    const sequentialNumber = findColumn(row, columnMap.sequentialNumber);
                    const openDate = parseDate(findColumn(row, columnMap.openDate));
                    const permitType = findColumn(row, columnMap.permitType) || 'غير محدد';
                    const requestingParty = findColumn(row, columnMap.requestingParty) || 'غير محدد';
                    const location = findColumn(row, columnMap.location) || 'غير محدد';
                    const timeFrom = parseDate(findColumn(row, columnMap.timeFrom)) || openDate || new Date().toISOString();
                    const timeTo = parseDate(findColumn(row, columnMap.timeTo));
                    const totalTime = findColumn(row, columnMap.totalTime) || this.calculateTotalTime(timeFrom, timeTo);
                    const authorizedParty = findColumn(row, columnMap.authorizedParty) || 'غير محدد';
                    const workDescription = findColumn(row, columnMap.workDescription) || 'غير محدد';
                    const supervisor1 = findColumn(row, columnMap.supervisor1) || 'غير محدد';
                    const supervisor2 = findColumn(row, columnMap.supervisor2) || 'غير محدد';
                    const status = findColumn(row, columnMap.status) || 'مفتوح';

                    // التحقق من وجود رقم مسلسل
                    if (!sequentialNumber) {
                        skipped++;
                        continue;
                    }

                    // البحث عن سجل موجود بنفس الرقم المسلسل
                    const existingIndex = this.registryData.findIndex(r => 
                        r.sequentialNumber === Number(sequentialNumber) || 
                        r.sequentialNumber === String(sequentialNumber)
                    );

                    const entry = {
                        id: existingIndex >= 0 ? this.registryData[existingIndex].id : Utils.generateId('REG'),
                        sequentialNumber: Number(sequentialNumber) || this.generateRegistrySequentialNumber(),
                        permitId: existingIndex >= 0 ? this.registryData[existingIndex].permitId : null,
                        openDate: openDate || new Date().toISOString(),
                        permitType: permitType,
                        requestingParty: requestingParty,
                        location: location,
                        timeFrom: timeFrom,
                        timeTo: timeTo || timeFrom,
                        totalTime: totalTime,
                        authorizedParty: authorizedParty,
                        workDescription: workDescription,
                        supervisor1: supervisor1,
                        supervisor2: supervisor2,
                        status: status,
                        closureDate: (status === 'مغلق' || status === 'مغلقة') ? (timeTo || new Date().toISOString()) : null,
                        closureReason: null,
                        createdAt: existingIndex >= 0 ? this.registryData[existingIndex].createdAt : new Date().toISOString(),
                        updatedAt: new Date().toISOString()
                    };

                    if (existingIndex >= 0) {
                        // تحديث سجل موجود
                        this.registryData[existingIndex] = entry;
                        updated++;
                    } else {
                        // إضافة سجل جديد
                        this.registryData.push(entry);
                        imported++;
                    }
                } catch (error) {
                    errors++;
                    Utils.safeError('خطأ في معالجة صف:', error);
                }
            }

            // حفظ البيانات
            await this.saveRegistryData();

            // تحديث الواجهة
            const registryContent = document.getElementById('ptw-registry-content');
            if (registryContent && this.currentTab === 'registry') {
                registryContent.innerHTML = this.renderRegistryContent();
                this.setupRegistryEventListeners();
            }

            Loading.hide();
            modal.remove();

            Notification.success(
                `تم الاستيراد بنجاح!\n` +
                `- تم إضافة: ${imported} سجل\n` +
                `- تم تحديث: ${updated} سجل\n` +
                (skipped > 0 ? `- تم تخطي: ${skipped} صف (بدون رقم مسلسل)\n` : '') +
                (errors > 0 ? `- أخطاء: ${errors} صف` : '')
            );
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في استيراد البيانات:', error);
            Notification.error('حدث خطأ أثناء الاستيراد: ' + (error.message || 'خطأ غير معروف'));
        }
    },

    async renderList() {
        const items = AppState.appData.ptw || [];
        const openCount = items.filter(p => p && p.status !== 'مغلق' && p.status !== 'مرفوض').length;
        const closedCount = items.filter(p => p && p.status === 'مغلق').length;
        const totalCount = items.length;

        return `
            <div class="content-card mb-6">
                <div class="card-header">
                    <h2 class="card-title"><i class="fas fa-chart-bar ml-2"></i>عدادات الحالة</h2>
                </div>
                <div class="card-body">
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div class="bg-blue-50 border border-blue-200 rounded-lg p-6 text-center">
                            <div class="text-4xl font-bold text-blue-600 mb-2" id="ptw-open-count">${openCount}</div>
                            <div class="text-sm font-semibold text-blue-800">عدد التصاريح المفتوحة</div>
                        </div>
                        <div class="bg-green-50 border border-green-200 rounded-lg p-6 text-center">
                            <div class="text-4xl font-bold text-green-600 mb-2" id="ptw-closed-count">${closedCount}</div>
                            <div class="text-sm font-semibold text-green-800">عدد التصاريح المغلقة</div>
                        </div>
                        <div class="bg-gray-50 border border-gray-200 rounded-lg p-6 text-center">
                            <div class="text-4xl font-bold text-gray-700 mb-2" id="ptw-total-count">${totalCount}</div>
                            <div class="text-sm font-semibold text-gray-800">إجمالي التصاريح</div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="content-card">
                <div class="card-header">
                    <div class="flex items-center justify-between">
                        <h2 class="card-title"><i class="fas fa-list ml-2"></i>قائمة تصاريح العمل</h2>
                        <div class="flex items-center gap-4">
                            <input type="text" id="ptw-search" class="form-input" style="max-width: 300px;" placeholder="البحث...">
                            <select id="ptw-filter-status" class="form-input" style="max-width: 200px;">
                                <option value="">جميع الحالات</option>
                                <option value="مفتوح">مفتوح</option>
                                <option value="قيد المراجعة">قيد المراجعة</option>
                                <option value="موافق عليه">موافق عليه</option>
                                <option value="مرفوض">مرفوض</option>
                                <option value="مغلق">مغلق</option>
                            </select>
                        </div>
                    </div>
                </div>
                <div class="card-body">
                    <div id="ptw-table-container">
                        <div class="empty-state">
                            <i class="fas fa-spinner fa-spin text-4xl text-gray-300 mb-4"></i>
                            <p class="text-gray-500">جاري التحميل...</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    updateKPIs() {
        try {
            const items = AppState.appData.ptw || [];
            const openCount = items.filter(p => p && p.status !== 'مغلق' && p.status !== 'مرفوض').length;
            const closedCount = items.filter(p => p && p.status === 'مغلق').length;
            const totalCount = items.length;

            const openCountEl = document.getElementById('ptw-open-count');
            const closedCountEl = document.getElementById('ptw-closed-count');
            const totalCountEl = document.getElementById('ptw-total-count');

            if (openCountEl) openCountEl.textContent = openCount;
            if (closedCountEl) closedCountEl.textContent = closedCount;
            if (totalCountEl) totalCountEl.textContent = totalCount;
        } catch (error) {
            Utils.safeWarn('⚠️ خطأ في تحديث KPIs:', error);
        }
    },

    prepareApprovalsForForm(ptwData = null) {
        if (ptwData && Array.isArray(ptwData.approvals)) {
            const circuitOwnerId = ptwData.approvalCircuitOwnerId || '__default__';
            const approvals = this.normalizeApprovals(ptwData.approvals).map((approval, index) =>
                ApprovalCircuits._attachMetadataToApproval(approval, index, circuitOwnerId)
            );
            return {
                approvals,
                circuitOwnerId,
                circuitName: ptwData.approvalCircuitName || ''
            };
        }

        const requesterId = AppState.currentUser?.id || '';
        const generated = ApprovalCircuits.generateApprovalsForUser(requesterId);
        const approvals = this.normalizeApprovals(generated.approvals || []);
        return {
            approvals,
            circuitOwnerId: generated.circuitOwnerId || '__default__',
            circuitName: generated.circuitName || ''
        };
    },

    async renderForm(ptwData = null) {
        const isEdit = !!ptwData;
        const approvalPackage = this.prepareApprovalsForForm(ptwData);
        const approvals = approvalPackage.approvals || [];
        this.formApprovals = approvals.map(approval => Object.assign({}, approval));
        this.formCircuitOwnerId = approvalPackage.circuitOwnerId || '__default__';
        const circuitName = approvalPackage.circuitName || '';
        this.formCircuitName = circuitName;
        const statusValue = ptwData?.status || 'قيد المراجعة';

        const escapeHTML = (value) => Utils.escapeHTML(value || '');
        const teamMembers = Array.isArray(ptwData?.teamMembers) && ptwData.teamMembers.length > 0
            ? ptwData.teamMembers
            : [{ name: '' }];

        const hotWorkDetails = Array.isArray(ptwData?.hotWorkDetails) ? ptwData.hotWorkDetails : [];
        const confinedSpaceDetails = Array.isArray(ptwData?.confinedSpaceDetails) ? ptwData.confinedSpaceDetails : [];
        const heightWorkDetails = Array.isArray(ptwData?.heightWorkDetails) ? ptwData.heightWorkDetails : [];

        const hotWorkOther = ptwData?.hotWorkOther || '';
        const confinedSpaceOther = ptwData?.confinedSpaceOther || '';
        const heightWorkOther = ptwData?.heightWorkOther || '';

        const closureStatus = ptwData?.closureStatus || '';
        const closureTimeValue = ptwData?.closureTime ? new Date(ptwData.closureTime).toISOString().slice(0, 16) : '';
        const closureReason = ptwData?.closureReason || '';
        const approvedEntities = (typeof Contractors !== 'undefined' && typeof Contractors.getApprovedOptions === 'function')
            ? Contractors.getApprovedOptions(false)
            : [];
        const hasApprovedEntities = approvedEntities.length > 0;
        const authorizedPartyValue = ptwData?.authorizedParty || '';

        const hotOptions = [
            { id: 'welding', label: 'لحام' },
            { id: 'cutting', label: 'قطع' },
            { id: 'spark', label: 'شرر / حرارة' },
            { id: 'other', label: 'أخرى', hasOther: true }
        ];

        const confinedOptions = [
            { id: 'tanks', label: 'خزانات' },
            { id: 'pipes', label: 'أنابيب' },
            { id: 'containers', label: 'تنكات' },
            { id: 'other', label: 'أخرى', hasOther: true }
        ];

        const heightOptions = [
            { id: 'scaffold', label: 'سقالات' },
            { id: 'roof', label: 'سطح' },
            { id: 'lift', label: 'سلة رافع' },
            { id: 'other', label: 'أخرى', hasOther: true }
        ];

        const renderChecklistOptions = (options, selections, groupName, otherValue = '') => {
            return options.map(option => {
                const isChecked = option.hasOther ? !!otherValue : selections.includes(option.label);
                const toggleAttr = option.hasOther ? ` data-toggle-target="#${groupName}-other-wrapper"` : '';
                const checkbox = `
                    <label class="ptw-check-option">
                        <input type="checkbox" class="ptw-check-input" name="${groupName}-option" value="${option.id}" data-label="${option.label}"${toggleAttr} ${isChecked ? 'checked' : ''}>
                        <span>${option.label}</span>
                    </label>
                `;
                if (option.hasOther) {
                    return `
                        ${checkbox}
                        <div id="${groupName}-other-wrapper" class="ptw-other-input ${isChecked ? '' : 'hidden'}">
                            <input type="text" id="${groupName}-other-text" class="form-input" placeholder="اذكر التفاصيل" value="${escapeHTML(otherValue)}">
                        </div>
                    `;
                }
                return checkbox;
            }).join('');
        };

        const teamMembersListHTML = teamMembers.map(member => `
            <div class="ptw-team-member-row flex items-center gap-3">
                <input type="text" class="form-input flex-1 ptw-team-member-name" placeholder="اسم العامل" value="${escapeHTML(member.name)}">
                <button type="button" class="btn-icon btn-icon-danger" onclick="PTW.removeTeamMemberRow(this)" title="حذف">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `).join('');

        return `
            <div class="content-card">
                <div class="card-header">
                    <h2 class="card-title">
                        <i class="fas fa-${isEdit ? 'edit' : 'plus-circle'} ml-2"></i>
                        ${isEdit ? 'تعديل تصريح عمل' : 'إصدار تصريح عمل جديد'}
                    </h2>
                </div>
                <div class="card-body">
                    <form id="ptw-form" class="space-y-6">
                        <div class="ptw-form-section">
                            <h3>القسم الأول : بيانات التصريح الأساسية</h3>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-briefcase ml-2"></i>
                                        نوع العمل الرئيسي *
                                </label>
                                <select id="ptw-workType" name="workType" required class="form-input">
                                    <option value="">اختر نوع العمل</option>
                                    <option value="أعمال ساخنة" ${ptwData?.workType === 'أعمال ساخنة' ? 'selected' : ''}>أعمال ساخنة</option>
                                    <option value="أعمال باردة" ${ptwData?.workType === 'أعمال باردة' ? 'selected' : ''}>أعمال باردة</option>
                                    <option value="أعمال كهربائية" ${ptwData?.workType === 'أعمال كهربائية' ? 'selected' : ''}>أعمال كهربائية</option>
                                    <option value="أعمال حر" ${ptwData?.workType === 'أعمال حفر' ? 'selected' : ''}>أعمال حر</option>
                                        <option value="أعمال في الأماكن المغلقة" ${ptwData?.workType === 'أعمال في الأماكن المغلقة' ? 'selected' : ''}>أعمال في الأماكن المغلقة</option>
                                    <option value="أعمال أخرى" ${ptwData?.workType === 'أعمال أخرى' ? 'selected' : ''}>أعمال أخرى</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-map-marker-alt ml-2"></i>
                                        الموقع / القسم *
                                </label>
                                <select id="ptw-location" name="location" required class="form-input">
                                    <option value="">اختر الموقع / القسم</option>
                                    ${this.getSiteOptions().map(site => `
                                        <option value="${Utils.escapeHTML(site.id)}" ${ptwData?.location === site.id || ptwData?.siteId === site.id ? 'selected' : ''}>
                                            ${Utils.escapeHTML(site.name)}
                                        </option>
                                    `).join('')}
                                </select>
                            </div>
                            <div id="ptw-sublocation-wrapper" style="display: ${ptwData?.location || ptwData?.siteId ? 'block' : 'none'};">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-map-pin ml-2"></i>
                                    المكان الفرعي
                                </label>
                                <select id="ptw-sublocation" name="sublocation" class="form-input">
                                    <option value="">اختر المكان الفرعي</option>
                                    ${this.getPlaceOptions(ptwData?.location || ptwData?.siteId || '').map(place => `
                                        <option value="${Utils.escapeHTML(place.id)}" ${ptwData?.sublocation === place.id || ptwData?.locationName === place.name ? 'selected' : ''}>
                                            ${Utils.escapeHTML(place.name)}
                                        </option>
                                    `).join('')}
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-calendar-alt ml-2"></i>
                                    تاريخ البدء *
                                </label>
                                <input type="datetime-local" id="ptw-startDate" name="startDate" required class="form-input"
                                    value="${ptwData?.startDate ? new Date(ptwData.startDate).toISOString().slice(0, 16) : ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-calendar-check ml-2"></i>
                                    تاريخ الانتهاء *
                                </label>
                                <input type="datetime-local" id="ptw-endDate" name="endDate" required class="form-input"
                                    value="${ptwData?.endDate ? new Date(ptwData.endDate).toISOString().slice(0, 16) : ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-users ml-2"></i>
                                    الجهة المصرح لها
                                </label>
                                ${hasApprovedEntities ? `
                                    <select id="ptw-authorizedParty" class="form-input">
                                        <option value="">اختر الجهة المعتمدة</option>
                                        ${approvedEntities.map(entity => `
                                            <option value="${Utils.escapeHTML(entity.name || '')}" ${authorizedPartyValue === entity.name ? 'selected' : ''}>
                                                ${Utils.escapeHTML(entity.name || '')}
                                            </option>
                                        `).join('')}
                                    </select>
                                ` : `
                                    <input type="text" id="ptw-authorizedParty" class="form-input"
                                        value="${escapeHTML(authorizedPartyValue)}" placeholder="الجهة المصرح لها بالعمل">
                                    <p class="text-xs text-yellow-700 mt-1">لا توجد جهات معتمدة مسجلة حالياً.</p>
                                `}
                            </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-users-cog ml-2"></i>
                                        الجهة الطالبة للتصريح
                                    </label>
                                    <input type="text" id="ptw-requestingParty" class="form-input"
                                        value="${escapeHTML(ptwData?.requestingParty)}" placeholder="الجهة الطالبة للتصريح">
                                </div>
                                <div class="md:col-span-2">
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-tools ml-2"></i>
                                        المعدة / المكينة / العملية
                                    </label>
                                    <textarea id="ptw-equipment" class="form-input" rows="2" placeholder="أدخل تفاصيل المعدات أو العملية المستخدمة">${escapeHTML(ptwData?.equipment)}</textarea>
                                </div>
                                <div class="md:col-span-2">
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-wrench ml-2"></i>
                                        الأدوات أو العدد (بعد فحصها وقبولها)
                                    </label>
                                    <textarea id="ptw-tools" class="form-input" rows="2" placeholder="أدخل قائمة الأدوات أو العدد">${escapeHTML(ptwData?.tools || ptwData?.toolsList)}</textarea>
                                </div>
                                <div class="md:col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-info-circle ml-2"></i>
                                        الحالة (تُحدَّث تلقائياً)
                                </label>
                                    <select id="ptw-status" name="status" required class="form-input opacity-70 cursor-not-allowed" disabled data-current-status="${statusValue}">
                                        <option value="مفتوح" ${statusValue === 'مفتوح' ? 'selected' : ''}>مفتوح</option>
                                        <option value="قيد المراجعة" ${statusValue === 'قيد المراجعة' ? 'selected' : ''}>قيد المراجعة</option>
                                        <option value="موافق عليه" ${statusValue === 'موافق عليه' ? 'selected' : ''}>موافق عليه</option>
                                        <option value="مرفوض" ${statusValue === 'مرفوض' ? 'selected' : ''}>مرفوض</option>
                                        <option value="مغلق" ${statusValue === 'مغلق' ? 'selected' : ''}>مغلق</option>
                                </select>
                                    <p class="text-xs text-gray-500 mt-2">تتم إدارة الحالة تلقائياً وفقاً لسير الاعتمادات ولا يمكن تعديلها يدوياً.</p>
                            </div>
                        </div>
                            <div class="mt-6">
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-align-right ml-2"></i>
                                    وصف العمل *
                            </label>
                            <textarea id="ptw-workDescription" name="workDescription" required class="form-input" rows="4"
                                    placeholder="وصف تفصيلي للعمل">${escapeHTML(ptwData?.workDescription)}</textarea>
                        </div>
                        </div>
                        <div class="ptw-form-section">
                            <h3>أسماء القائمين بالعمل</h3>
                            <p class="text-sm text-gray-600 mb-3">أدخل أسماء فريق العمل المسؤول عن تنفيذ النشاط، ويمكن إضافة أكثر من فرد.</p>
                            <div id="team-members-list" class="ptw-team-members">
                                ${teamMembersListHTML}
                            </div>
                            <button type="button" id="add-team-member-btn" class="btn-secondary mt-3">
                                <i class="fas fa-plus ml-2"></i>
                                إضافة فرد جديد
                            </button>
                        </div>
                        <div class="ptw-form-section">
                            <h3>القسم الثاني : تحديد نوع / طبيعة الأعمال</h3>
                            <div class="ptw-checklist-grid">
                                <div class="ptw-checklist-group">
                                    <h4>أعمال ساخنة</h4>
                                    ${renderChecklistOptions(hotOptions, hotWorkDetails, 'ptw-hot', hotWorkOther)}
                                </div>
                                <div class="ptw-checklist-group">
                                    <h4>أماكن مغلقة</h4>
                                    ${renderChecklistOptions(confinedOptions, confinedSpaceDetails, 'ptw-confined', confinedSpaceOther)}
                                </div>
                                <div class="ptw-checklist-group">
                                    <h4>عمل على ارتفاع</h4>
                                    ${renderChecklistOptions(heightOptions, heightWorkDetails, 'ptw-height', heightWorkOther)}
                                </div>
                            </div>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">تفاصيل أعمال الكهرباء</label>
                                    <input type="text" id="ptw-electrical-work-type" class="form-input" value="${escapeHTML(ptwData?.electricalWorkType)}" placeholder="اذكر تفاصيل أعمال الكهرباء">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">تفاصيل الأعمال على البارد</label>
                                    <input type="text" id="ptw-cold-work-type" class="form-input" value="${escapeHTML(ptwData?.coldWorkType)}" placeholder="اذكر تفاصيل الأعمال على البارد">
                                </div>
                                <div class="md:col-span-2">
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">تفاصيل أعمال أخرى</label>
                                    <input type="text" id="ptw-other-work-type" class="form-input" value="${escapeHTML(ptwData?.otherWorkType)}" placeholder="اذكر تفاصيل أعمال أخرى (إن وجدت)">
                                </div>
                            </div>
                            <div class="grid grid-cols-1 md:grid-cols-4 gap-6 mt-6">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">طول أعمال الحفر (م)</label>
                                    <input type="text" id="ptw-excavation-length" class="form-input" value="${escapeHTML(ptwData?.excavationLength)}" placeholder="مثال: 5">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">عرض أعمال الحفر (م)</label>
                                    <input type="text" id="ptw-excavation-width" class="form-input" value="${escapeHTML(ptwData?.excavationWidth)}" placeholder="مثال: 2">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">عمق أعمال الحفر (م)</label>
                                    <input type="text" id="ptw-excavation-depth" class="form-input" value="${escapeHTML(ptwData?.excavationDepth)}" placeholder="مثال: 1.5">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">نوع التربة</label>
                                    <input type="text" id="ptw-excavation-soil" class="form-input" value="${escapeHTML(ptwData?.soilType)}" placeholder="مثال: تربة رملية">
                                </div>
                            </div>
                        </div>
                        <div class="ptw-form-section">
                            <h3>القسم الثالث : المتطلبات والمرفقات</h3>
                            <div class="ptw-checklist-grid">
                                <label class="ptw-check-option">
                                    <input type="checkbox" id="ptw-preStartChecklist" ${ptwData?.preStartChecklist ? 'checked' : ''}>
                                    <span>قائمة التحقق بقرار بدء العمل</span>
                                </label>
                                <label class="ptw-check-option">
                                    <input type="checkbox" id="ptw-lotoApplied" ${ptwData?.lotoApplied ? 'checked' : ''}>
                                    <span>تطبيق نظام العزل LOTO</span>
                                </label>
                                <label class="ptw-check-option">
                                    <input type="checkbox" id="ptw-governmentPermits" ${ptwData?.governmentPermits ? 'checked' : ''}>
                                    <span>تصاريح جهات حكومية</span>
                                </label>
                                <label class="ptw-check-option">
                                    <input type="checkbox" id="ptw-riskAssessmentAttached" ${ptwData?.riskAssessmentAttached ? 'checked' : ''}>
                                    <span>تحليل المخاطر ووسائل التحكم</span>
                                </label>
                                <label class="ptw-check-option">
                                    <input type="checkbox" id="ptw-gasTesting" ${ptwData?.gasTesting ? 'checked' : ''}>
                                    <span>قياس الغازات</span>
                                </label>
                                <label class="ptw-check-option">
                                    <input type="checkbox" id="ptw-mocRequest" ${ptwData?.mocRequest ? 'checked' : ''}>
                                    <span>طلب تغيير فني (MOC)</span>
                                </label>
                            </div>
                        </div>
                        <div class="ptw-form-section">
                            <h3>القسم الرابع : تحديد مهمات الوقاية</h3>
                            <p class="text-sm text-gray-600 mb-3">حدد مهمات الوقاية المطلوبة من خلال المصفوفة التالية.</p>
                            <div id="ptw-ppe-matrix">
                                ${typeof PPEMatrix !== 'undefined' ? PPEMatrix.generate('ptw-ppe-matrix') : ''}
                            </div>
                            ${ptwData?.requiredPPE && ptwData.requiredPPE.length > 0 ? `
                                <script>
                                    setTimeout(() => {
                                        if (typeof PPEMatrix !== 'undefined') {
                                            PPEMatrix.setSelected(${JSON.stringify(ptwData.requiredPPE)});
                                        }
                                    }, 100);
                                </script>
                            ` : ''}
                        </div>
                        <div class="ptw-form-section">
                            <h3>مصفوفة تقييم المخاطر</h3>
                            <div id="ptw-risk-matrix">
                                ${typeof RiskMatrix !== 'undefined' ? RiskMatrix.generate('ptw-risk-matrix') : ''}
                            </div>
                            <div class="mt-4">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">ملاحظات تقييم المخاطر</label>
                                <textarea id="ptw-risk-notes" class="form-input" rows="3"
                                    placeholder="ملاحظات إضافية حول المخاطر المحتملة">${escapeHTML(ptwData?.riskNotes)}</textarea>
                            </div>
                        </div>
                        <div class="ptw-form-section">
                            <h3>القسم الخامس : دائرة الاعتمادات</h3>
                            <input type="hidden" id="approval-circuit-owner-id" value="${this.formCircuitOwnerId || ''}">
                            ${circuitName ? `<p class="text-sm text-blue-600 mb-2"><i class="fas fa-route ml-2"></i>مسار الاعتماد: ${Utils.escapeHTML(circuitName)}</p>` : ''}
                            <div id="approval-matrix" class="space-y-4">
                                ${this.renderApprovalMatrix(approvals, isEdit)}
                            </div>
                            ${isEdit ? '<button type="button" id="add-approval-btn" class="btn-secondary mt-4"><i class="fas fa-plus ml-2"></i>إضافة موافقة</button>' : ''}
                        </div>
                        <div class="ptw-form-section">
                            <h3>القسم السادس : إغلاق التصريح</h3>
                            <div class="ptw-closure-options">
                                <label>
                                    <input type="radio" name="ptw-closure-status" value="completed" ${closureStatus === 'completed' ? 'checked' : ''}>
                                    <span>اكتمل العمل بشكل آمن</span>
                                </label>
                                <label>
                                    <input type="radio" name="ptw-closure-status" value="notCompleted" ${closureStatus === 'notCompleted' ? 'checked' : ''}>
                                    <span>لم يكتمل العمل</span>
                                </label>
                                <label>
                                    <input type="radio" name="ptw-closure-status" value="forced" ${closureStatus === 'forced' ? 'checked' : ''}>
                                    <span>إغلاق جبري</span>
                                </label>
                            </div>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ / وقت الإغلاق</label>
                                    <input type="datetime-local" id="ptw-closure-time" class="form-input" value="${closureTimeValue}">
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">سبب الإغلاق</label>
                                    <input type="text" id="ptw-closure-reason" class="form-input" value="${escapeHTML(closureReason)}" placeholder="اذكر سبب الإغلاق">
                                </div>
                            </div>
                        </div>
                        <div class="flex items-center justify-end gap-4 pt-4 border-t">
                            <button type="button" id="cancel-ptw-btn" class="btn-secondary">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>
                                ${isEdit ? 'حفظ التعديلات' : 'إصدار التصريح'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
    },

    renderApprovalMatrix(approvals = [], isEdit = false) {
        approvals = this.normalizeApprovals(approvals);
        this.formApprovals = approvals.map((approval, index) => Object.assign({}, approval, { order: index }));

        return `
            <div class="table-wrapper" style="overflow-x: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>الموافقات</th>
                            <th>الاسم</th>
                            <th>الحالة</th>
                            <th>التاريخ</th>
                            <th>ملاحظات</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody id="approvals-tbody">
                        ${approvals.map((approval, index) => `
                            <tr data-approval-index="${index}" data-required="${approval.required !== false}">
                                <td>
                                    <input type="text" class="form-input" style="min-width: 180px;"
                                        value="${Utils.escapeHTML(approval.role || '')}" placeholder="دور الموافق"
                                        id="approval-role-${index}" readonly>
                                </td>
                                <td>
                                    ${approval.candidates && approval.candidates.length > 0 ? `
                                        <select class="form-input approval-approver-select" id="approval-approver-select-${index}">
                                            <option value="">اختر المعتمد</option>
                                            ${approval.candidates.map(candidate => `
                                                <option value="${Utils.escapeHTML(candidate.id || '')}" ${candidate.id === approval.approverId ? 'selected' : ''}>
                                                    ${Utils.escapeHTML(candidate.name || candidate.email || '')}
                                                    ${candidate.email ? ` - ${Utils.escapeHTML(candidate.email)}` : ''}
                                                </option>
                                            `).join('')}
                                        </select>
                                    ` : `
                                        <input type="text" class="form-input" style="min-width: 180px;"
                                            value="${Utils.escapeHTML(approval.approver || '')}" placeholder="اسم المعتمد"
                                            id="approval-approver-${index}" ${isEdit ? '' : 'readonly'}>
                                        <p class="text-xs text-gray-500 mt-1">لم يتم تحديد مستخدمين لهذا المستوى.</p>
                                    `}
                                </td>
                                <td>
                                    ${(() => {
                const statusClass = approval.status === 'approved'
                    ? 'badge-success'
                    : approval.status === 'rejected'
                        ? 'badge-danger'
                        : 'badge-warning';
                const statusLabel = approval.status === 'approved'
                    ? 'معتمد'
                    : approval.status === 'rejected'
                        ? 'مرفوض'
                        : 'بانتظار الاعتماد';
                return `<span class="badge ${statusClass}">${statusLabel}</span>`;
            })()}
                                    <input type="hidden" id="approval-status-${index}" value="${approval.status}">
                                </td>
                                <td>
                                    <input type="datetime-local" class="form-input" style="min-width: 180px;"
                                        value="${approval.date ? new Date(approval.date).toISOString().slice(0, 16) : ''}"
                                        id="approval-date-${index}" ${isEdit ? '' : 'readonly'}>
                                </td>
                                <td>
                                    <input type="text" class="form-input" style="min-width: 200px;"
                                        value="${Utils.escapeHTML(approval.comments || '')}" placeholder="ملاحظات"
                                        id="approval-comments-${index}" ${isEdit ? '' : ''}>
                                </td>
                                <td>
                                    ${approval.candidates && approval.candidates.length > 0
                ? `<p class="text-xs text-gray-500">اختر المسؤول عن الاعتماد.</p>`
                : ''}
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    },

    async loadPTWList() {
        const container = document.getElementById('ptw-table-container');
        if (!container) return;
        const items = AppState.appData.ptw || [];

        if (items.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-file-alt text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">لا توجد تصاريح عمل</p>
                    <button id="add-ptw-empty-btn" class="btn-primary mt-4">
                        <i class="fas fa-plus ml-2"></i>
                        إصدار تصريح جديد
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
                            <th>نوع العمل</th>
                            <th>الموقع</th>
                            <th>تاريخ البدء</th>
                            <th>تاريخ الانتهاء</th>
                            <th>المسؤول</th>
                            <th>الحالة</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${items.map(item => {
            const approvals = this.normalizeApprovals(item.approvals || []);
            const requiredApprovals = approvals.filter(a => a.required !== false);
            const approvedCount = requiredApprovals.filter(a => a.status === 'approved').length;
            const totalCount = requiredApprovals.length;

            return `
                            <tr>
                                <td>${item.id?.substring(0, 8) || '-'}</td>
                                <td>${Utils.escapeHTML(item.workType || '')}</td>
                                <td>${Utils.escapeHTML(item.location || '')}</td>
                                <td>${item.startDate ? Utils.formatDate(item.startDate) : '-'}</td>
                                <td>${item.endDate ? Utils.formatDate(item.endDate) : '-'}</td>
                                <td>${Utils.escapeHTML(item.responsible || '')}</td>
                                <td>
                                    ${totalCount > 0 ? `
                                        <span class="badge badge-${approvedCount === totalCount ? 'success' : 'warning'}">
                                            ${approvedCount}/${totalCount}
                                        </span>
                                    ` : '<span class="text-gray-400">-</span>'}
                                </td>
                                <td>
                                    <span class="badge badge-${this.getStatusBadgeClass(item.status)}">
                                        ${item.status || '-'}
                                    </span>
                                </td>
                                <td>
                                    <div class="flex items-center gap-2">
                                        <button onclick="PTW.viewPTW('${item.id}')" class="btn-icon btn-icon-info" title="عرض التفاصيل">
                                            <i class="fas fa-eye"></i>
                                        </button>
                                        <button onclick="PTW.exportPDF('${item.id}')" class="btn-icon btn-icon-success" title="تصدير PDF">
                                            <i class="fas fa-file-pdf"></i>
                                        </button>
                                        <button onclick="PTW.editPTW('${item.id}')" class="btn-icon btn-icon-primary" title="تعديل">
                                            <i class="fas fa-edit"></i>
                                        </button>
                                        <button onclick="PTW.deletePTW('${item.id}')" class="btn-icon btn-icon-danger" title="حذف">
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
    },

    getStatusBadgeClass(status) {
        const classes = {
            'مفتوح': 'warning',
            'قيد المراجعة': 'info',
            'موافق عليه': 'success',
            'مرفوض': 'danger',
            'مغلق': 'secondary'
        };
        return classes[status] || 'secondary';
    },

    setupEventListeners() {
        setTimeout(() => {
            const addBtn = document.getElementById('add-ptw-btn');
            const addEmptyBtn = document.getElementById('add-ptw-empty-btn');
            if (addBtn) addBtn.addEventListener('click', () => this.showForm());
            if (addEmptyBtn) addEmptyBtn.addEventListener('click', () => this.showForm());

            const searchInput = document.getElementById('ptw-search');
            const filterStatus = document.getElementById('ptw-filter-status');
            if (searchInput) searchInput.addEventListener('input', (e) => this.filterItems(e.target.value, filterStatus?.value));
            if (filterStatus) filterStatus.addEventListener('change', (e) => this.filterItems(searchInput?.value, e.target.value));

            const form = document.getElementById('ptw-form');
            if (form) form.addEventListener('submit', (e) => this.handleSubmit(e));
            const cancelBtn = document.getElementById('cancel-ptw-btn');
            if (cancelBtn) cancelBtn.addEventListener('click', () => this.showList());

            const addApprovalBtn = document.getElementById('add-approval-btn');
            if (addApprovalBtn) {
                addApprovalBtn.addEventListener('click', () => this.addApproval());
            }

            const addTeamMemberBtn = document.getElementById('add-team-member-btn');
            if (addTeamMemberBtn) {
                addTeamMemberBtn.addEventListener('click', () => this.addTeamMemberRow());
            }

            const toggleInputs = document.querySelectorAll('[data-toggle-target]');
            toggleInputs.forEach(input => {
                const targetSelector = input.getAttribute('data-toggle-target');
                if (!targetSelector) return;
                const target = document.querySelector(targetSelector);
                if (!target) return;
                const updateVisibility = () => {
                    if (input.checked) {
                        target.classList.remove('hidden');
                    } else {
                        target.classList.add('hidden');
                    }
                };
                input.addEventListener('change', updateVisibility);
                updateVisibility();
            });

            // إظهار/إخفاء حقل المكان الفرعي عند اختيار الموقع
            const locationSelect = document.getElementById('ptw-location');
            const sublocationWrapper = document.getElementById('ptw-sublocation-wrapper');
            const sublocationSelect = document.getElementById('ptw-sublocation');
            if (locationSelect && sublocationWrapper && sublocationSelect) {
                const updateSublocation = () => {
                    try {
                        const selectedSiteId = locationSelect.value;
                        if (selectedSiteId) {
                            sublocationWrapper.style.display = 'block';
                            const places = this.getPlaceOptions(selectedSiteId);
                            sublocationSelect.innerHTML = '<option value="">اختر المكان الفرعي</option>' +
                                places.map(place => `<option value="${Utils.escapeHTML(place.id)}">${Utils.escapeHTML(place.name)}</option>`).join('');
                        } else {
                            sublocationWrapper.style.display = 'none';
                            sublocationSelect.innerHTML = '<option value="">اختر المكان الفرعي</option>';
                        }
                    } catch (error) {
                        Utils.safeError('خطأ في تحديث المكان الفرعي:', error);
                    }
                };
                locationSelect.addEventListener('change', updateSublocation);
                updateSublocation();
            }

            this.updateStatusField();
        }, 100);
    },

    currentEditId: null,

    async showForm(data = null) {
        this.currentEditId = data?.id || null;
        // البحث عن العنصر الصحيح - التبويب الجديد أو العنصر القديم
        const content = document.getElementById('ptw-permits-content') || document.getElementById('ptw-content');
        if (content) {
            content.innerHTML = await this.renderForm(data);
            this.setupEventListeners();
            this.updateStatusField(data?.status || 'قيد المراجعة');
        }
    },

    async showList() {
        this.currentEditId = null;
        // البحث عن العنصر الصحيح - التبويب الجديد أو العنصر القديم
        const content = document.getElementById('ptw-permits-content') || document.getElementById('ptw-content');
        if (content) {
            content.innerHTML = await this.renderList();
            this.setupEventListeners();
            this.loadPTWList();
        }
    },

    async handleSubmit(e) {
        e.preventDefault();
        const isNewPermit = !this.currentEditId;

        // جمع بيانات الموافقات
        const approvals = [];
        const approvalRows = document.querySelectorAll('#approvals-tbody tr');
        approvalRows.forEach((row, index) => {
            const baseApproval = Array.isArray(this.formApprovals) ? (this.formApprovals[index] || {}) : {};
            const roleInput = document.getElementById(`approval-role-${index}`);
            const role = roleInput?.value.trim() || baseApproval.role || '';
            const required = row.getAttribute('data-required') !== 'false';

            const selectEl = document.getElementById(`approval-approver-select-${index}`);
            let approverId = baseApproval.approverId || '';
            let approverName = baseApproval.approver || '';
            let approverEmail = baseApproval.approverEmail || '';

            if (selectEl) {
                approverId = selectEl.value || '';
                if (approverId) {
                    const candidate = (baseApproval.candidates || []).find(c => c.id === approverId);
                    if (candidate) {
                        approverName = candidate.name || '';
                        approverEmail = candidate.email || '';
                    } else {
                        const user = ApprovalCircuits.getUserById(approverId);
                        if (user) {
                            approverName = user.name || user.email || approverName;
                            approverEmail = user.email || approverEmail;
                        }
                    }
                } else {
                    approverName = '';
                    approverEmail = '';
                }
            } else {
                const approverInput = document.getElementById(`approval-approver-${index}`);
                approverName = approverInput?.value.trim() || approverName;
            }

            const statusInput = document.getElementById(`approval-status-${index}`);
            const status = statusInput?.value || baseApproval.status || 'pending';
            const dateInput = document.getElementById(`approval-date-${index}`);
            const dateValue = dateInput?.value || '';
            const commentsInput = document.getElementById(`approval-comments-${index}`);
            const comments = commentsInput?.value.trim() || '';

            if (role) {
                approvals.push({
                    role,
                    approver: approverName,
                    approverId,
                    approverEmail,
                    status,
                    approved: status === 'approved',
                    rejected: status === 'rejected',
                    date: dateValue ? new Date(dateValue).toISOString() : baseApproval.date || '',
                    comments,
                    order: index,
                    required,
                    candidates: Array.isArray(baseApproval.candidates) ? baseApproval.candidates : [],
                    history: Array.isArray(baseApproval.history) ? baseApproval.history : [],
                    assignedAt: baseApproval.assignedAt || '',
                    assignedBy: baseApproval.assignedBy || null,
                    isSafetyOfficer: baseApproval.isSafetyOfficer === true,
                    circuitOwnerId: baseApproval.circuitOwnerId || this.formCircuitOwnerId || '__default__'
                });
            }
        });

        const collectWorkSelections = (name) => {
            const selections = [];
            document.querySelectorAll(`input[name="${name}-option"]`).forEach(cb => {
                if (cb.checked) {
                    if (cb.value === 'other') {
                        const otherValue = document.getElementById(`${name}-other-text`)?.value.trim();
                        if (otherValue) {
                            selections.push(otherValue);
                        }
                    } else {
                        const label = cb.getAttribute('data-label') || cb.value;
                        selections.push(label);
                    }
                }
            });
            return selections;
        };

        const hotSelections = collectWorkSelections('ptw-hot');
        const confinedSelections = collectWorkSelections('ptw-confined');
        const heightSelections = collectWorkSelections('ptw-height');

        const hotOtherValue = document.getElementById('ptw-hot-other-text')?.value.trim() || '';
        const confinedOtherValue = document.getElementById('ptw-confined-other-text')?.value.trim() || '';
        const heightOtherValue = document.getElementById('ptw-height-other-text')?.value.trim() || '';

        const collectTeamMembers = () => {
            return Array.from(document.querySelectorAll('#team-members-list .ptw-team-member-row'))
                .map(row => {
                    const name = row.querySelector('.ptw-team-member-name')?.value.trim();
                    return name ? { name } : null;
                })
                .filter(Boolean);
        };

        // توليد رقم تسلسلي مختلف لكل نوع عمل
        const workType = document.getElementById('ptw-workType').value;
        const workTypePrefix = this.getWorkTypePrefix(workType);
        const sequentialId = this.generateSequentialPTWId(workType);
        const existingPermit = this.currentEditId ? AppState.appData.ptw.find(p => p.id === this.currentEditId) : null;

        const locationSelect = document.getElementById('ptw-location');
        const sublocationSelect = document.getElementById('ptw-sublocation');
        const selectedSiteId = locationSelect?.value || '';
        const selectedSiteName = locationSelect?.options[locationSelect?.selectedIndex]?.text || '';
        const selectedSublocationId = sublocationSelect?.value || '';
        const selectedSublocationName = sublocationSelect?.options[sublocationSelect?.selectedIndex]?.text || '';

        const formData = {
            id: this.currentEditId || `${workTypePrefix}_${sequentialId}`,
            workType: workType,
            workDescription: document.getElementById('ptw-workDescription').value.trim(),
            location: selectedSiteName || selectedSiteId,
            siteId: selectedSiteId,
            siteName: selectedSiteName,
            sublocation: selectedSublocationName || selectedSublocationId,
            sublocationId: selectedSublocationId,
            sublocationName: selectedSublocationName,
            startDate: new Date(document.getElementById('ptw-startDate').value).toISOString(),
            endDate: new Date(document.getElementById('ptw-endDate').value).toISOString(),
            status: existingPermit?.status || 'قيد المراجعة',
            approvals: this.normalizeApprovals(approvals),
            requiredPPE: typeof PPEMatrix !== 'undefined' ? PPEMatrix.getSelected() : [],
            riskAssessment: typeof RiskMatrix !== 'undefined' ? {
                likelihood: document.querySelector('#ptw-risk-matrix td.ring-2')?.getAttribute('data-likelihood') || '',
                consequence: document.querySelector('#ptw-risk-matrix td.ring-2')?.getAttribute('data-consequence') || '',
                riskLevel: document.querySelector('#ptw-risk-matrix td.ring-2')?.textContent.trim() || ''
            } : {},
            riskNotes: document.getElementById('ptw-risk-notes')?.value.trim() || '',
            authorizedParty: document.getElementById('ptw-authorizedParty')?.value.trim() || '',
            requestingParty: document.getElementById('ptw-requestingParty')?.value.trim() || '',
            equipment: document.getElementById('ptw-equipment')?.value.trim() || '',
            tools: document.getElementById('ptw-tools')?.value.trim() || '',
            toolsList: document.getElementById('ptw-tools')?.value.trim() || '',
            teamMembers: collectTeamMembers(),
            hotWorkDetails: hotSelections,
            hotWorkOther: hotOtherValue,
            confinedSpaceDetails: confinedSelections,
            confinedSpaceOther: confinedOtherValue,
            heightWorkDetails: heightSelections,
            heightWorkOther: heightOtherValue,
            electricalWorkType: document.getElementById('ptw-electrical-work-type')?.value.trim() || '',
            coldWorkType: document.getElementById('ptw-cold-work-type')?.value.trim() || '',
            otherWorkType: document.getElementById('ptw-other-work-type')?.value.trim() || '',
            excavationLength: document.getElementById('ptw-excavation-length')?.value.trim() || '',
            excavationWidth: document.getElementById('ptw-excavation-width')?.value.trim() || '',
            excavationDepth: document.getElementById('ptw-excavation-depth')?.value.trim() || '',
            soilType: document.getElementById('ptw-excavation-soil')?.value.trim() || '',
            preStartChecklist: document.getElementById('ptw-preStartChecklist')?.checked || false,
            lotoApplied: document.getElementById('ptw-lotoApplied')?.checked || false,
            governmentPermits: document.getElementById('ptw-governmentPermits')?.checked || false,
            riskAssessmentAttached: document.getElementById('ptw-riskAssessmentAttached')?.checked || false,
            gasTesting: document.getElementById('ptw-gasTesting')?.checked || false,
            mocRequest: document.getElementById('ptw-mocRequest')?.checked || false,
            closureStatus: document.querySelector('input[name="ptw-closure-status"]:checked')?.value || '',
            closureTime: (() => {
                const value = document.getElementById('ptw-closure-time')?.value;
                return value ? new Date(value).toISOString() : '';
            })(),
            closureReason: document.getElementById('ptw-closure-reason')?.value.trim() || '',
            createdAt: existingPermit?.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            approvalCircuitOwnerId: this.formCircuitOwnerId || existingPermit?.approvalCircuitOwnerId || '__default__',
            approvalCircuitName: this.formCircuitName || existingPermit?.approvalCircuitName || ''
        };

        this.updatePermitStatus(formData);
        if (isNewPermit) {
            formData.status = 'قيد المراجعة';
        }

        this.updateStatusField(formData.status);

        if (!formData.workType || !formData.workDescription || !formData.location || !formData.status) {
            Notification.error('يرجى ملء جميع الحقول المطلوبة');
            return;
        }

        Loading.show();
        try {
            if (this.currentEditId) {
                const index = AppState.appData.ptw.findIndex(p => p.id === this.currentEditId);
                if (index !== -1) {
                    const oldPermit = AppState.appData.ptw[index];
                    const wasOpen = oldPermit.status !== 'مغلق';
                    const nowClosed = formData.status === 'مغلق' || (formData.closureStatus && formData.closureTime);
                    
                    AppState.appData.ptw[index] = formData;
                    
                    // كشف إغلاق التصريح
                    if (wasOpen && nowClosed) {
                        // تحديث السجل بالإغلاق
                        await this.updateRegistryEntry(formData);
                        Notification.success('تم إغلاق التصريح بنجاح');
                    } else {
                        // تحديث السجل
                        await this.updateRegistryEntry(formData);
                        Notification.success('تم تحديث التصريح بنجاح');
                    }
                }
            } else {
                AppState.appData.ptw.push(formData);
                this.notifyPermitCreated(formData);
                
                // إضافة للسجل تلقائياً
                await this.addToRegistry(formData);
            }

            // التأكد من حفظ بيانات السجل في AppState قبل حفظ DataManager
            if (!AppState.appData.ptwRegistry) {
                AppState.appData.ptwRegistry = Array.isArray(this.registryData) ? [...this.registryData] : [];
            } else {
                // تحديث AppState بالبيانات الحالية
                AppState.appData.ptwRegistry = Array.isArray(this.registryData) ? [...this.registryData] : AppState.appData.ptwRegistry;
            }

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            // حظ تلقائي ي Google Sheets
            await GoogleIntegration.autoSave('PTW', AppState.appData.ptw);
            Loading.hide();
            this.triggerNotificationsUpdate();
            this.updateKPIs(); // تحديث KPIs بعد الحفظ
            this.showList();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    addTeamMemberRow(name = '') {
        const container = document.getElementById('team-members-list');
        if (!container) return;
        const safeName = (typeof Utils !== 'undefined' && Utils && typeof Utils.escapeHTML === 'function')
            ? Utils.escapeHTML(name || '')
            : (name || '');
        const row = document.createElement('div');
        row.className = 'ptw-team-member-row flex items-center gap-3';
        row.innerHTML = `
            <input type="text" class="form-input flex-1 ptw-team-member-name" placeholder="اسم العامل" value="${safeName}">
            <button type="button" class="btn-icon btn-icon-danger" onclick="PTW.removeTeamMemberRow(this)" title="حذف">
                <i class="fas fa-times"></i>
            </button>
        `;
        container.appendChild(row);
    },

    removeTeamMemberRow(button) {
        const row = button?.closest('.ptw-team-member-row');
        const container = document.getElementById('team-members-list');
        if (!row || !container) return;
        if (container.children.length > 1) {
            row.remove();
        } else {
            const input = row.querySelector('.ptw-team-member-name');
            if (input) input.value = '';
        }
    },

    addApproval() {
        const tbody = document.getElementById('approvals-tbody');
        if (!tbody) return;

        const index = tbody.children.length;
        const newRow = document.createElement('tr');
        newRow.setAttribute('data-approval-index', index);
        newRow.setAttribute('data-required', 'true');
        newRow.innerHTML = `
            <td>
                <input type="text" class="form-input" style="min-width: 150px;"
                    placeholder="دور الموافق" id="approval-role-${index}" required>
            </td>
            <td>
                <input type="text" class="form-input" style="min-width: 150px;"
                    placeholder="اسم الموافق" id="approval-approver-${index}">
            </td>
            <td>
                <select class="form-input" id="approval-status-${index}">
                    <option value="pending">قيد الانتظار</option>
                    <option value="approved">موافقة</option>
                    <option value="rejected">مرفوضة</option>
                </select>
            </td>
            <td>
                <input type="datetime-local" class="form-input" style="min-width: 180px;"
                    id="approval-date-${index}">
            </td>
            <td>
                <input type="text" class="form-input" style="min-width: 200px;"
                    placeholder="ملاحظات" id="approval-comments-${index}">
            </td>
            <td>
                <button type="button" onclick="PTW.removeApproval(${index})" class="btn-icon btn-icon-danger" title="حذ">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(newRow);
    },

    removeApproval(index) {
        const tbody = document.getElementById('approvals-tbody');
        if (!tbody) return;
        const row = tbody.querySelector(`tr[data-approval-index="${index}"]`);
        if (row) {
            row.remove();
            // إعادة ترقيم الصور
            Array.from(tbody.children).forEach((row, idx) => {
                row.setAttribute('data-approval-index', idx);
            });
        }
    },

    async editPTW(id) {
        const item = AppState.appData.ptw.find(i => i.id === id);
        if (item) await this.showForm(item);
    },

    async viewPTW(id) {
        const item = AppState.appData.ptw.find(i => i.id === id);
        if (!item) return;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        const approvals = this.normalizeApprovals(item.approvals || []);
        
        // إنشاء HTML لفريق العمل
        const teamMembers = Array.isArray(item.teamMembers) ? item.teamMembers : [];
        const teamMembersHTML = teamMembers.length > 0 
            ? `<div class="grid grid-cols-2 md:grid-cols-3 gap-2">
                ${teamMembers.map(m => `<span class="bg-gray-100 px-3 py-1 rounded text-sm">${Utils.escapeHTML(m.name || '-')}</span>`).join('')}
               </div>`
            : '<p class="text-gray-500">لا يوجد فريق محدد</p>';

        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل تصريح العمل</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-4">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="text-sm font-semibold text-gray-600">نوع العمل:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(item.workType || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الموقع / القسم:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(item.siteName || item.location || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">المكان الفرعي:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(item.sublocationName || item.sublocation || '-')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">تاريخ البدء:</label>
                                <p class="text-gray-800">${item.startDate ? Utils.formatDate(item.startDate) : '-'}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">تاريخ الانتهاء:</label>
                                <p class="text-gray-800">${item.endDate ? Utils.formatDate(item.endDate) : '-'}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الحالة:</label>
                                <span class="badge badge-${this.getStatusBadgeClass(item.status)}">
                                    ${item.status || '-'}
                                </span>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الجهة المصرح لها:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(item.authorizedParty || '-')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الجهة الطالبة للتصريح:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(item.requestingParty || '-')}</p>
                            </div>
                            <div class="md:col-span-2">
                                <label class="text-sm font-semibold text-gray-600">المعدة / المكينة / العملية:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(item.equipment || '-')}</p>
                            </div>
                            <div class="md:col-span-2">
                                <label class="text-sm font-semibold text-gray-600">الأدوات أو العدد:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(item.tools || item.toolsList || '-')}</p>
                            </div>
                        </div>
                        <div>
                            <label class="text-sm font-semibold text-gray-600">وصف العمل:</label>
                            <p class="text-gray-800">${Utils.escapeHTML(item.workDescription || '')}</p>
                        </div>
                        <div class="border-t pt-4">
                            <h3 class="text-lg font-bold text-gray-800 mb-3">الفريق القائم بالعمل</h3>
                            ${teamMembersHTML}
                        </div>
                        <div class="border-t pt-4">
                            <h3 class="text-lg font-bold text-gray-800 mb-3">تفاصيل طبيعة الأعمال</h3>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                ${renderBadgeGroup('أعمال ساخنة', hotDetails, hotOtherValue)}
                                ${renderBadgeGroup('أماكن مغلقة', confinedDetails, confinedOtherValue)}
                                ${renderBadgeGroup('أعمال على ارتفاع', heightDetails, heightOtherValue)}
                            </div>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                                <div>
                                    <label class="text-sm font-semibold text-gray-600">تفاصيل أعمال الكهرباء:</label>
                                    <p class="text-gray-800">${Utils.escapeHTML(item.electricalWorkType || '-')}</p>
                                </div>
                                <div>
                                    <label class="text-sm font-semibold text-gray-600">تفاصيل الأعمال على البارد:</label>
                                    <p class="text-gray-800">${Utils.escapeHTML(item.coldWorkType || '-')}</p>
                                </div>
                                <div class="md:col-span-2">
                                    <label class="text-sm font-semibold text-gray-600">تفاصيل أعمال أخرى:</label>
                                    <p class="text-gray-800">${Utils.escapeHTML(item.otherWorkType || '-')}</p>
                                </div>
                            </div>
                            <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4">
                                <div>
                                    <label class="text-sm font-semibold text-gray-600">طول أعمال الحفر (م):</label>
                                    <p class="text-gray-800">${Utils.escapeHTML(item.excavationLength || '-')}</p>
                                </div>
                                <div>
                                    <label class="text-sm font-semibold text-gray-600">عرض أعمال الحفر (م):</label>
                                    <p class="text-gray-800">${Utils.escapeHTML(item.excavationWidth || '-')}</p>
                                </div>
                                <div>
                                    <label class="text-sm font-semibold text-gray-600">عمق أعمال الحفر (م):</label>
                                    <p class="text-gray-800">${Utils.escapeHTML(item.excavationDepth || '-')}</p>
                                </div>
                                <div>
                                    <label class="text-sm font-semibold text-gray-600">نوع التربة:</label>
                                    <p class="text-gray-800">${Utils.escapeHTML(item.soilType || '-')}</p>
                                </div>
                            </div>
                        </div>
                        <div class="border-t pt-4">
                            <h3 class="text-lg font-bold text-gray-800 mb-3">المتطلبات والمرفقات</h3>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
                                ${attachmentsHTML}
                            </div>
                        </div>
                        <div class="border-t pt-4">
                            <h3 class="text-lg font-bold text-gray-800 mb-3">مهمات الوقاية المطلوبة</h3>
                            ${requiredPPEHTML}
                        </div>
                        <div class="border-t pt-4">
                            <h3 class="text-lg font-bold text-gray-800 mb-3">نتائج تقييم المخاطر</h3>
                            ${riskAssessmentHTML}
                        </div>
                        <div class="border-t pt-4">
                            <h3 class="text-lg font-bold text-gray-800 mb-3">إغلاق التصريح</h3>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="text-sm font-semibold text-gray-600">الحالة:</label>
                                    <p class="text-gray-800">${closureStatusLabel}</p>
                                </div>
                                <div>
                                    <label class="text-sm font-semibold text-gray-600">توقيت الإغلاق:</label>
                                    <p class="text-gray-800">${closureTimeText}</p>
                                </div>
                                <div class="md:col-span-2">
                                    <label class="text-sm font-semibold text-gray-600">سبب الإغلاق:</label>
                                    <p class="text-gray-800">${Utils.escapeHTML(item.closureReason || '-')}</p>
                                </div>
                            </div>
                        </div>
                        ${approvals.length > 0 ? `
                        <div class="border-t pt-4 mt-4">
                            <h3 class="text-lg font-bold text-gray-800 mb-4">دائرة الاعتمادات</h3>
                            <div class="table-wrapper">
                                <table class="data-table">
                                    <thead>
                                        <tr>
                                            <th>المواق</th>
                                            <th>الاسم</th>
                                            <th>الحالة</th>
                                            <th>التاريخ</th>
                                            <th>ملاحظات</th>
                                            <th>الإجراء</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${approvals.map((approval, index) => {
            const statusBadge = approval.status === 'approved'
                ? 'success'
                : approval.status === 'rejected'
                    ? 'danger'
                    : 'warning';
            const statusLabel = approval.status === 'approved'
                ? 'موافقة'
                : approval.status === 'rejected'
                    ? 'مرفوض'
                    : 'قيد الانتظار';
            const candidateOptions = (approval.candidates || []).map(candidate => `
                                                <option value="${Utils.escapeHTML(candidate.id || '')}" ${candidate.id && candidate.id === approval.approverId ? 'selected' : ''}>
                                                    ${Utils.escapeHTML(candidate.name || candidate.email || '')}
                                                    ${candidate.email ? ` - ${Utils.escapeHTML(candidate.email)}` : ''}
                                                </option>
                                            `).join('');
            const assignmentControls = approval.status === 'pending' && candidateOptions
                ? `
                                                    <div class="flex items-center gap-2 mb-2">
                                                        <select id="approval-assign-${item.id}-${index}" class="form-input">
                                                            <option value="">اختر المعتمد</option>
                                                            ${candidateOptions}
                                                        </select>
                                                        <button class="btn-secondary" style="padding: 4px 12px; font-size: 12px;" onclick="PTW.assignApproval('${item.id}', ${index})">
                                                            تعيين
                                                        </button>
                                                    </div>
                                                  `
                : '';
            const actionButtons = approval.status === 'pending'
                ? `<div class="flex flex-col gap-2">
                                                        ${assignmentControls}
                                                        <button class="btn-primary" style="padding: 4px 12px; font-size: 12px;" onclick="PTW.handleApprovalAction('${item.id}', ${index}, 'approved')">
                                                            اعتماد
                                                        </button>
                                                        <button class="btn-secondary" style="padding: 4px 12px; font-size: 12px; background-color: #ef4444; border-color: #ef4444; color: #fff;" onclick="PTW.handleApprovalAction('${item.id}', ${index}, 'rejected')">
                                                            رفض
                                                        </button>
                                                   </div>`
                : '';
            const historyHtml = Array.isArray(approval.history) && approval.history.length > 0
                ? `<div class="mt-2 space-y-1">
                                                        ${approval.history.slice(-4).reverse().map(entry => `
                                                            <div class="text-xs text-gray-500 flex items-center gap-2">
                                                                <i class="fas fa-history text-gray-400"></i>
                                                                <span>${Utils.escapeHTML(entry.action === 'approved' ? 'موافقة' : entry.action === 'rejected' ? 'رفض' : entry.action === 'assigned' ? 'تعيين' : entry.action || '-')}</span>
                                                                <span>•</span>
                                                                <span>${entry.performedBy?.name ? Utils.escapeHTML(entry.performedBy.name) : entry.assignedBy?.name ? Utils.escapeHTML(entry.assignedBy.name) : '-'}</span>
                                                                <span>•</span>
                                                                <span>${Utils.formatDateTime(entry.timestamp)}</span>
                                                            </div>
                                                        `).join('')}
                                                   </div>`
                : '';
            return `
                                            <tr>
                                                <td>${Utils.escapeHTML(approval.role || '')}</td>
                                                <td>${Utils.escapeHTML(approval.approver || '')}</td>
                                                <td>
                                                        <span class="badge badge-${statusBadge}">
                                                            ${statusLabel}
                                                    </span>
                                                </td>
                                                <td>${approval.date ? Utils.formatDate(approval.date) : '-'}</td>
                                                <td>
                                                    ${Utils.escapeHTML(approval.comments || '')}
                                                    ${historyHtml}
                                                </td>
                                                <td>${actionButtons}</td>
                                            </tr>
                                            `;
        }).join('')}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                        ` : ''}
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-primary" onclick="PTW.exportPDF('${item.id}'); this.closest('.modal-overlay').remove();">
                        <i class="fas fa-file-pdf ml-2"></i>
                        تصدير/طباعة PDF
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async handleApprovalAction(id, approvalIndex, action) {
        const permit = AppState.appData.ptw.find(i => i.id === id);
        if (!permit) {
            Notification.error('تعذر العثور على تصريح العمل المحدد');
            return;
        }

        permit.approvals = this.normalizeApprovals(permit.approvals || []);
        const approval = permit.approvals[approvalIndex];
        if (!approval) {
            Notification.error('عنصر الاعتماد غير موجود');
            return;
        }

        if (permit.status === 'مغلق') {
            Notification.warning('لا يمكن تعديل تصريح مغلق');
            return;
        }

        if (approval.status !== 'pending') {
            Notification.info('تمت معالجة هذا الاعتماد بالفعل');
            return;
        }

        const currentUserEmail = AppState.currentUser?.email ? AppState.currentUser.email.toLowerCase() : '';
        if (approval.approverEmail && currentUserEmail &&
            approval.approverEmail.toLowerCase() !== currentUserEmail &&
            AppState.currentUser?.role !== 'admin') {
            Notification.warning('هذا الاعتماد موجه إلى مستخدم آخر.');
            return;
        }

        if (action === 'approved') {
            const pendingBefore = permit.approvals
                .filter((a, idx) => idx < approvalIndex && a.required !== false)
                .some(a => a.status !== 'approved');
            if (pendingBefore) {
                Notification.warning('يجب اعتماد المواق السابق قبل متابعة هذه الخطوة');
                return;
            }
        }

        let comments = approval.comments || '';
        if (action === 'rejected') {
            const reason = prompt('أدخل سبب الرفض (اختياري):', comments);
            if (reason === null) {
                return;
            }
            comments = reason.trim();
        }

        Loading.show();
        try {
            approval.status = action === 'approved' ? 'approved' : 'rejected';
            approval.approved = action === 'approved';
            approval.rejected = action === 'rejected';
            approval.date = new Date().toISOString();
            approval.comments = comments;
            if (AppState.currentUser) {
                approval.approver = AppState.currentUser.name || approval.approver || '';
                approval.approverEmail = AppState.currentUser.email || approval.approverEmail || '';
            }
            approval.history = Array.isArray(approval.history) ? approval.history : [];
            approval.history.push(ApprovalCircuits.buildHistoryEntry(action === 'approved' ? 'approved' : 'rejected', {
                performedBy: ApprovalCircuits.buildUserSnapshot(AppState.currentUser),
                comments,
                status: approval.status
            }));

            this.updatePermitStatus(permit);
            permit.updatedAt = new Date().toISOString();

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            await GoogleIntegration.autoSave('PTW', AppState.appData.ptw);

            if (action === 'approved') {
                const nextApproval = this.getNextPendingApproval(permit.approvals);
                if (permit.status === 'موافق عليه') {
                    Notification.success('تم اعتماد تصريح العمل بشكل نهائي بعد موافقة مسؤول السلامة.');
                } else {
                    Notification.success(`تم اعتماد مرحلة "${approval.role}".`);
                    if (nextApproval && nextApproval.role) {
                        Notification.info(`المرحلة التالية بانتظار الاعتماد: ${nextApproval.role}`);
                    }
                }
            } else {
                Notification.error(`تم رفض تصريح العمل من قبل "${approval.role}".`);
            }

            this.triggerNotificationsUpdate();
            this.loadPTWList();

            const modal = document.querySelector('.modal-overlay');
            if (modal) {
                modal.remove();
                this.viewPTW(id);
            }
        } catch (error) {
            Utils.safeError('خطأ أثناء معالجة الاعتماد:', error);
            Notification.error('حدث خطأ أثناء تحديث حالة الاعتماد');
        } finally {
            Loading.hide();
        }
    },

    async assignApproval(id, approvalIndex) {
        const permit = AppState.appData.ptw.find(i => i.id === id);
        if (!permit) {
            Notification.error('تعذر العثور على تصريح العمل المحدد');
            return;
        }

        permit.approvals = this.normalizeApprovals(permit.approvals || []);
        const approval = permit.approvals[approvalIndex];
        if (!approval) {
            Notification.error('عنصر الاعتماد غير موجود');
            return;
        }

        const selectEl = document.getElementById(`approval-assign-${id}-${approvalIndex}`);
        if (!selectEl) {
            Notification.error('تعذر تحديد خانة التعيين');
            return;
        }

        const selectedId = selectEl.value;
        if (!selectedId) {
            Notification.warning('يرجى اختيار المستخدم المسؤول عن هذا الاعتماد.');
            return;
        }

        const user = ApprovalCircuits.getUserById(selectedId);
        if (!user) {
            Notification.error('المستخدم المحدد غير موجود في النظام.');
            return;
        }

        Loading.show();
        try {
            approval.approverId = user.id || user.email || '';
            approval.approver = user.name || user.email || '';
            approval.approverEmail = user.email || '';
            approval.assignedAt = new Date().toISOString();
            approval.assignedBy = ApprovalCircuits.buildUserSnapshot(AppState.currentUser);
            approval.history = Array.isArray(approval.history) ? approval.history : [];
            approval.history.push(ApprovalCircuits.buildHistoryEntry('assigned', {
                assignedBy: approval.assignedBy,
                assignedTo: ApprovalCircuits.buildUserSnapshot(user)
            }));

            this.updatePermitStatus(permit);
            permit.updatedAt = new Date().toISOString();

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            await GoogleIntegration.autoSave('PTW', AppState.appData.ptw);

            Notification.success(`تم توجيه الاعتماد إلى ${approval.approver}.`);
            this.triggerNotificationsUpdate();
            this.loadPTWList();

            const modal = document.querySelector('.modal-overlay');
            if (modal) {
                modal.remove();
                this.viewPTW(id);
            }
        } catch (error) {
            Utils.safeError('خطأ أثناء تعيين الموافقة:', error);
            Notification.error('حدث خطأ أثناء تعيين المسؤول عن الاعتماد');
        } finally {
            Loading.hide();
        }
    },

    async deletePTW(id) {
        if (!confirm('هل أنت متأكد من حذف هذا التصريح؟')) return;
        Loading.show();
        try {
            // حذف من السجل تلقائياً
            await this.removeFromRegistry(id);
            
            AppState.appData.ptw = AppState.appData.ptw.filter(i => i.id !== id);
            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            // حظ تلقائي ي Google Sheets
            await GoogleIntegration.autoSave('PTW', AppState.appData.ptw);
            Loading.hide();
            Notification.success('تم حذف التصريح بنجاح');
            this.updateKPIs(); // تحديث KPIs بعد الحذف
            this.loadPTWList();
            this.triggerNotificationsUpdate();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async exportPDF(id) {
        const item = AppState.appData.ptw.find(i => i.id === id);
        if (!item) {
            Notification.error('التصريح غير موجود');
            return;
        }

        try {
            Loading.show();

            const formCode = item.isoCode || item.id?.substring(0, 12) || 'PTW-UNKNOWN';
            const escape = (value) => Utils.escapeHTML(value || '');
            const formatDate = (value) => value ? Utils.formatDate(value) : '-';
            const formatTime = (value) => {
                if (!value) return '-';
                try {
                    return new Date(value).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: false });
                } catch (error) {
                    return '-';
                }
            };
            const placeholderLine = '<span class="placeholder-line"></span>';
            const workType = item.workType || '';
            const requiredPPE = Array.isArray(item.requiredPPE) ? item.requiredPPE : [];
            const approvals = Array.isArray(item.approvals) ? item.approvals : [];
            const permitUrl = `${window.location.origin}/ptw/${item.id}`;
            const hotWorkDetails = Array.isArray(item.hotWorkDetails) ? item.hotWorkDetails : [];
            const confinedSpaceDetails = Array.isArray(item.confinedSpaceDetails) ? item.confinedSpaceDetails : [];
            const heightWorkDetails = Array.isArray(item.heightWorkDetails) ? item.heightWorkDetails : [];
            const hotWorkOther = item.hotWorkOther || '';
            const confinedSpaceOther = item.confinedSpaceOther || '';
            const heightWorkOther = item.heightWorkOther || '';

            const isTrue = (value) => value === true || value === 'true' || value === 1 || value === '1';

            const renderCheckItem = (label, selected = false, extra = '') => `
                <div class="check-item ${selected ? 'is-checked' : ''}">
                    <span class="check-symbol">${selected ? '✔' : ''}</span>
                    <span>${label}</span>
                    ${extra ? `<span class="check-extra">${extra}</span>` : ''}
                            </div>
            `;

            const ppeIncludes = (keywords = []) => requiredPPE.some(p => keywords.some(k => (p || '').includes(k)));
            const findApproval = (keywords = []) => approvals.find(a => keywords.some(k => (a.role || '').includes(k)));
            const renderApprovalRow = (title, keywords = []) => {
                const approval = findApproval(keywords);
                return `
                    <tr>
                        <th>${title}</th>
                        <td>${approval ? escape(approval.approver) : placeholderLine}</td>
                        <td class="empty-cell">${approval && approval.signature ? escape(approval.signature) : ''}</td>
                        <td>${approval && approval.date ? formatDate(approval.date) : placeholderLine}</td>
                    </tr>
                `;
            };

            const workerRows = Array.isArray(item.teamMembers) && item.teamMembers.length > 0
                ? item.teamMembers.map(member => `
                    <tr>
                        <td>${escape(member.name || '')}</td>
                        <td class="empty-cell">${member.signature ? escape(member.signature) : ''}</td>
                    </tr>
                `).join('')
                : Array.from({ length: 6 }).map(() => `
                    <tr>
                        <td>${placeholderLine}</td>
                        <td class="empty-cell"></td>
                    </tr>
                `).join('');

            const closureStatus = item.closureStatus || (item.status === 'مغلق' ? 'completed' : '');

            const content = `
                <div class="permit-intro">
                    تم إصدار هذا التصريح فقط للعمل الذي تم وصفه أدناه ولا يجوز تحت أي ظرف استخدامه لأي عمل آخر لم يتم وصفه. يجب الالتزام بمدة صلاحية التصريح للعمل المذكور وفي الموقع المحدد فقط.
                </div>
                <div class="permit-note">
                    يعمل هذا التصريح وفق اشتراطات OSHA لضمان التحكم في المخاطر أثناء تنفيذ الأعمال غير الروتينية أو الأعمال ذات المخاطر العالية. يتحمل صاحب التصريح والجهات المعتمدة المسئولية الكاملة عن تطبيق إجراءات السلامة قبل وأثناء وبعد تنفيذ العمل.
                </div>

               <div class="permit-section">
                    <h3 class="section-title">القسم الأول : بيانات التصريح الأساسية</h3>
                    <table class="report-table permit-table">
                        <tbody>
                            <tr>
                                <th>التاريخ</th>
                                <td>${formatDate(item.startDate || item.createdAt)}</td>
                                <th>الموقع / القسم</th>
                                <td>${escape(item.siteName || item.location || '-')}</td>
                            </tr>
                            <tr>
                                <th>المكان الفرعي</th>
                                <td>${escape(item.sublocationName || item.sublocation || '-')}</td>
                                <th>من الساعة</th>
                                <td>${formatTime(item.startDate)}</td>
                            </tr>
                            <tr>
                                <th>إلى الساعة</th>
                                <td>${formatTime(item.endDate)}</td>
                                <th>الجهة المصرح لها</th>
                                <td>${escape(item.authorizedParty || '') || placeholderLine}</td>
                            </tr>
                            <tr>
                                <th>الجهة الطالبة للتصريح</th>
                                <td>${escape(item.requestingParty || '') || placeholderLine}</td>
                                <th></th>
                                <td></td>
                            </tr>
                            <tr>
                                <th>وصف طبيعة العمل</th>
                                <td colspan="3">${escape(item.workDescription || '') || placeholderLine}</td>
                            </tr>
                            <tr>
                                <th>المعدة / المكينة / العملية</th>
                                <td colspan="3">${escape(item.equipment || item.asset || '') || placeholderLine}</td>
                            </tr>
                            <tr>
                                <th>الأدوات أو العدد (بعد فحصها وقبولها)</th>
                                <td colspan="3">${escape(item.tools || item.toolsList || '') || placeholderLine}</td>
                            </tr>
                        </tbody>
                        </table>

                    <div class="permit-section">
                        <h3 class="section-title">أسماء القائمين بالعمل</h3>
                        <table class="report-table signature-table">
                            <thead>
                                <tr>
                                    <th>الاسم</th>
                                    <th>التوقيع</th>
                            </tr>
                            </thead>
                            <tbody>
                                ${workerRows}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div class="permit-section">
                    <h3 class="section-title">القسم الثاني : تحديد نوع / طبيعة الأعمال والعناصر التفصيلية لتنفيذ العملية</h3>
                    <div class="checklist-grid">
                        <div class="checklist-group">
                            <h4>أعمال ساخنة</h4>
                            ${renderCheckItem('لحام', hotWorkDetails.includes('لحام'))}
                            ${renderCheckItem('قطع', hotWorkDetails.includes('قطع'))}
                            ${renderCheckItem('شرر / حرارة', hotWorkDetails.includes('شرر / حرارة'))}
                            ${renderCheckItem('أخرى', !!hotWorkOther, hotWorkOther ? escape(hotWorkOther) : placeholderLine)}
                        </div>
                        <div class="checklist-group">
                            <h4>أماكن مغلقة</h4>
                            ${renderCheckItem('خزانات', confinedSpaceDetails.includes('خزانات'))}
                            ${renderCheckItem('أنابيب', confinedSpaceDetails.includes('أنابيب'))}
                            ${renderCheckItem('تنكات', confinedSpaceDetails.includes('تنكات'))}
                            ${renderCheckItem('أخرى', !!confinedSpaceOther, confinedSpaceOther ? escape(confinedSpaceOther) : placeholderLine)}
                        </div>
                        <div class="checklist-group">
                            <h4>عمل على ارتفاع</h4>
                            ${renderCheckItem('سقالات', heightWorkDetails.includes('سقالات'))}
                            ${renderCheckItem('سطح', heightWorkDetails.includes('سطح'))}
                            ${renderCheckItem('سلة رافع', heightWorkDetails.includes('سلة رافع'))}
                            ${renderCheckItem('أخرى', !!heightWorkOther, heightWorkOther ? escape(heightWorkOther) : placeholderLine)}
                        </div>
                    </div>
                    <table class="report-table permit-table" style="margin-top: 18px;">
                        <tbody>
                            <tr>
                                <th>أعمال حفر</th>
                                <td colspan="3">
                                    طول: ${escape(item.excavationLength || '') || placeholderLine} 
                                    &nbsp;&nbsp; عرض: ${escape(item.excavationWidth || '') || placeholderLine}
                                    &nbsp;&nbsp; عمق: ${escape(item.excavationDepth || '') || placeholderLine}
                                    &nbsp;&nbsp; نوع التربة: ${escape(item.soilType || '') || placeholderLine}
                                </td>
                                </tr>
                        </tbody>
                        </table>
                    <div class="checklist-grid">
                        <div class="checklist-group">
                            <h4>أعمال كهرباء</h4>
                            ${renderCheckItem('نوع العمل', !!item.electricalWorkType, `${escape(item.electricalWorkType || '') || placeholderLine}`)}
                        </div>
                        <div class="checklist-group">
                            <h4>أعمال على البارد</h4>
                            ${renderCheckItem('نوع العمل', !!item.coldWorkType, `${escape(item.coldWorkType || '') || placeholderLine}`)}
                        </div>
                        <div class="checklist-group">
                            <h4>أعمال أخرى</h4>
                            ${renderCheckItem('نوع العمل', !!item.otherWorkType, `${escape(item.otherWorkType || '') || placeholderLine}`)}
                        </div>
                    </div>
                </div>

                <div class="permit-section">
                    <h3 class="section-title">القسم الثالث : المتطلبات والمرفقات (إلزامية عند التحديد)</h3>
                    <div class="checklist-grid">
                        ${renderCheckItem('قائمة التحقق بقرار بدء العمل', isTrue(item.preStartChecklist))}
                        ${renderCheckItem('تطبيق نظام العزل LOTO', isTrue(item.lotoApplied))}
                        ${renderCheckItem('تصاريح جهات حكومية', isTrue(item.governmentPermits))}
                        ${renderCheckItem('تحليل المخاطر ووسائل التحكم', isTrue(item.riskAssessmentAttached))}
                        ${renderCheckItem('قياس الغازات', isTrue(item.gasTesting))}
                        ${renderCheckItem('طلب تغيير فني MOC', isTrue(item.mocRequest))}
                    </div>
                </div>

                <div class="permit-section">
                    <h3 class="section-title">القسم الرابع : تحديد مهمات الوقاية / وسائل الوقاية الأخرى</h3>
                    <div class="checklist-grid">
                        ${renderCheckItem('حذاء سلامة', ppeIncludes(['حذاء', 'حذاء سلامة', 'أحذية']))}
                        ${renderCheckItem('جوانتي سلامة', ppeIncludes(['جوانتي', 'قفازات']))}
                        ${renderCheckItem('جوانتي أحماض', ppeIncludes(['أحماض']))}
                        ${renderCheckItem('جوانتي كهربي', ppeIncludes(['كهرب']))}
                        ${renderCheckItem('كمامة', ppeIncludes(['كمامة', 'قناع']))}
                        ${renderCheckItem('سدادة أذن', ppeIncludes(['سدادات', 'أذن']))}
                        ${renderCheckItem('كاتم أذن', ppeIncludes(['كاتم']))}
                        ${renderCheckItem('بدلة كيميائية', ppeIncludes(['بدلة', 'كيمي']))}
                        ${renderCheckItem('كشاف إنارة', ppeIncludes(['كشاف']))}
                        ${renderCheckItem('واقي رأس', ppeIncludes(['خوذة', 'رأس']))}
                        ${renderCheckItem('نظارة واقية', ppeIncludes(['نظارة', 'نظارات']))}
                        ${renderCheckItem('وجه لحام', ppeIncludes(['لحام', 'درع']))}
                        ${renderCheckItem('أذرع واقية', ppeIncludes(['أذرع']))}
                        ${renderCheckItem('حزام أمان', ppeIncludes(['حزام', 'أمان']))}
                        ${renderCheckItem('حبل سلامة', ppeIncludes(['حبل']))}
                        ${renderCheckItem('جهاز تنفس', ppeIncludes(['تنفس', 'SCBA']))}
                        ${renderCheckItem('سترة عاكسة', ppeIncludes(['عاكسة']))}
                        ${renderCheckItem('شريط عاكس', ppeIncludes(['شريط']))}
                        ${renderCheckItem('حواجز', ppeIncludes(['حاجز']))}
                        ${renderCheckItem('أقماع مرور', ppeIncludes(['أقماع']))}
                        ${renderCheckItem('وسائل اتصال', ppeIncludes(['لاسلكي', 'اتصال']))}
                        ${renderCheckItem('بطانية حريق', ppeIncludes(['بطانية']))}
                        ${renderCheckItem('أخرى', ppeIncludes(['أخرى']), placeholderLine)}
                    </div>
                </div>

                <div class="permit-section">
                    <h3 class="section-title">القسم الخامس : اعتماد التصريح (يشترط جميع التوقيعات لبدء العمل)</h3>
                    <table class="report-table signature-table">
                        <thead>
                            <tr>
                                <th style="width: 25%;">الوظيفة</th>
                                <th style="width: 35%;">الاسم</th>
                                <th style="width: 20%;">التوقيع</th>
                                <th style="width: 20%;">التاريخ</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${renderApprovalRow('مسئول الجهة الطالبة', ['مسئول الجهة الطالبة', 'مسؤول الجهة الطالبة', 'المشرف المباشر'])}
                            ${renderApprovalRow('مدير منطقة الأعمال', ['مدير منطقة', 'منطقة الأعمال'])}
                            ${renderApprovalRow('مدير / مهندس الصيانة', ['الصيانة', 'مهندس الصيانة'])}
                            ${renderApprovalRow('مسئول السلامة والصحة المهنية', ['السلامة', 'الصحة المهنية'])}
                        </tbody>
                        </table>
                </div>

                <div class="permit-section">
                    <h3 class="section-title">القسم السادس : إغلاق التصريح</h3>
                    <div class="status-grid">
                        <div class="status-item ${closureStatus === 'completed' ? 'is-checked' : ''}">
                            <span class="check-symbol">${closureStatus === 'completed' ? '✔' : ''}</span>
                            <span>اكتمل العمل بشكل آمن</span>
                            </div>
                        <div class="status-item ${closureStatus === 'notCompleted' ? 'is-checked' : ''}">
                            <span class="check-symbol">${closureStatus === 'notCompleted' ? '✔' : ''}</span>
                            <span>لم يكتمل العمل</span>
                        </div>
                        <div class="status-item ${closureStatus === 'forced' ? 'is-checked' : ''}">
                            <span class="check-symbol">${closureStatus === 'forced' ? '✔' : ''}</span>
                            <span>إغلاق جبري</span>
                    </div>
                    </div>
                    <table class="report-table permit-table">
                        <tbody>
                            <tr>
                                <th>الساعة</th>
                                <td>${formatTime(item.closureTime || item.endDate)}</td>
                                <th>السبب</th>
                                <td>${escape(item.closureReason || '') || placeholderLine}</td>
                            </tr>
                        </tbody>
                    </table>
                    <div class="permit-section">
                        <h3 class="section-title">القسم السادس : اعتماد إغلاق التصريح (يشترط جميع التوقيعات)</h3>
                        <table class="report-table signature-table">
                            <thead>
                                <tr>
                                    <th style="width: 25%;">الوظيفة</th>
                                    <th style="width: 35%;">الاسم</th>
                                    <th style="width: 20%;">التوقيع</th>
                                    <th style="width: 20%;">التاريخ</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${renderApprovalRow('مسئول الجهة الطالبة', ['مسئول الجهة الطالبة', 'مسؤول الجهة الطالبة'])}
                                ${renderApprovalRow('مدير منطقة الأعمال', ['مدير منطقة', 'منطقة الأعمال'])}
                                ${renderApprovalRow('مدير / مهندس الصيانة', ['الصيانة', 'مهندس الصيانة'])}
                                ${renderApprovalRow('مسئول السلامة والصحة المهنية', ['السلامة', 'الصحة المهنية'])}
                            </tbody>
                        </table>
                    </div>
                    <div class="notes-block">
                        تم متابعة العمل حتى النهاية وتم فحص موقع العمل والمناطق المجاورة والتأكد من خلوها من الأخطار المحتملة بعد الانتهاء من العمل.
                    </div>
                </div>
            `;

            const htmlContent = FormHeader.generatePDFHTML(
                formCode,
                'تصريح عمل',
                content,
                false,
                true,
                {
                    version: item.version || '1.0',
                    releaseDate: item.startDate || item.createdAt,
                    revisionDate: item.updatedAt || item.endDate || item.startDate,
                    qrData: {
                        type: 'PTW',
                        id: item.id,
                        code: formCode,
                        url: permitUrl
                    }
                },
                item.createdAt || item.startDate,
                item.updatedAt || item.endDate || item.createdAt
            );

            const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);

            // تح ي ناذة جديدة للطباعة/الحظ كـ PDF
            const printWindow = window.open(url, '_blank');
            if (printWindow) {
                printWindow.onload = () => {
                    setTimeout(() => {
                        printWindow.print();
                        setTimeout(() => {
                            URL.revokeObjectURL(url);
                            Loading.hide();
                            Notification.success('تم تح التصريح للطباعة/الحظ كـ PDF');
                        }, 1000);
                    }, 500);
                };
            } else {
                Loading.hide();
                Notification.error('يرجى السماح للنافذة المنبثقة لعرض التصريح');
            }
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ ي تصدير PDF:', error);
            Notification.error('فشل تصدير PDF: ' + error.message);
        }
    },

    filterItems(searchTerm = '', statusFilter = '') {
        const items = AppState.appData.ptw || [];
        let filtered = items;
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(item =>
                item.workType?.toLowerCase().includes(term) ||
                item.workDescription?.toLowerCase().includes(term) ||
                item.location?.toLowerCase().includes(term) ||
                item.siteName?.toLowerCase().includes(term) ||
                item.sublocation?.toLowerCase().includes(term) ||
                item.sublocationName?.toLowerCase().includes(term)
            );
        }
        if (statusFilter) {
            filtered = filtered.filter(item => item.status === statusFilter);
        }
        const tbody = document.querySelector('#ptw-table-container tbody');
        if (tbody) {
            tbody.innerHTML = filtered.length === 0 ?
                '<tr><td colspan="7" class="text-center text-gray-500 py-8">لا توجد نتائج</td></tr>' :
                filtered.map(item => {
                    const approvals = this.normalizeApprovals(item.approvals || []);
                    const requiredApprovals = approvals.filter(a => a.required !== false);
                    const approvedCount = requiredApprovals.filter(a => a.status === 'approved').length;
                    const totalCount = requiredApprovals.length;

                    return `
                    <tr>
                        <td>${Utils.escapeHTML(item.workType || '')}</td>
                        <td>${Utils.escapeHTML(item.siteName || item.location || '')}</td>
                        <td>${Utils.escapeHTML(item.sublocationName || item.sublocation || '-')}</td>
                        <td>${item.startDate ? Utils.formatDate(item.startDate) : '-'}</td>
                        <td>${item.endDate ? Utils.formatDate(item.endDate) : '-'}</td>
                        <td>
                            ${totalCount > 0 ? `
                                <span class="badge badge-${approvedCount === totalCount ? 'success' : 'warning'}">
                                    ${approvedCount}/${totalCount}
                                </span>
                            ` : '<span class="text-gray-400">-</span>'}
                            <br>
                            <span class="badge badge-${this.getStatusBadgeClass(item.status)}">
                                ${item.status || '-'}
                            </span>
                        </td>
                        <td>
                            <div class="flex items-center gap-2">
                                <button onclick="PTW.viewPTW('${item.id}')" class="btn-icon btn-icon-info" title="عرض التفاصيل">
                                    <i class="fas fa-eye"></i>
                                </button>
                                <button onclick="PTW.exportPDF('${item.id}')" class="btn-icon btn-icon-success" title="تصدير PDF">
                                    <i class="fas fa-file-pdf"></i>
                                </button>
                                <button onclick="PTW.editPTW('${item.id}')" class="btn-icon btn-icon-primary" title="تعديل">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button onclick="PTW.deletePTW('${item.id}')" class="btn-icon btn-icon-danger" title="حذف">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
                }).join('');
        }
        // تحديث KPIs بعد التصفية
        this.updateKPIs();
    },

    loadPTWList() {
        this.updateKPIs();
        const items = AppState.appData.ptw || [];
        const tbody = document.querySelector('#ptw-table-container tbody');
        if (!tbody) return;

        const table = tbody.closest('table');
        if (table) {
            const thead = table.querySelector('thead');
            if (thead) {
                thead.innerHTML = `
                    <tr>
                        <th>نوع العمل</th>
                        <th>الموقع</th>
                        <th>المكان الفرعي</th>
                        <th>تاريخ البدء</th>
                        <th>تاريخ الانتهاء</th>
                        <th>الحالة</th>
                        <th>الإجراءات</th>
                    </tr>
                `;
            }
        }

        this.filterItems('', '');
    }
};
// Export module to global scope
if (typeof window !== 'undefined') {
    window.PTW = PTW;
}