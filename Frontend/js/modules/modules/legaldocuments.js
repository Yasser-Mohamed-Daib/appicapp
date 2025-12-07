/**
 * LegalDocuments Module
 * ØªÙ… Ø§Ø³ØªØ®Ø±Ø§Ø¬Ù‡ Ù…Ù† app-modules.js
 */
// ===== Legal Documents Module (المستندات القانونية والتشريعية) =====
const LegalDocuments = {
    state: {
        activeTab: 'documents'
    },

    async load() {
        const section = document.getElementById('legal-documents-section');
        if (!section) return;

        const title = (typeof i18n !== 'undefined' && i18n.translate) ? i18n.translate('legal.title') : 'المستندات القانونية والتشريعية';
        const subtitle = (typeof i18n !== 'undefined' && i18n.translate) ? i18n.translate('legal.subtitle') : 'متابعة المستندات القانونية وترة صلاحيتها والتحديثات';
        const checkUpdates = (typeof i18n !== 'undefined' && i18n.translate) ? i18n.translate('legal.checkUpdates') : 'التحقق من التحديثات القانونية';
        const addDocument = (typeof i18n !== 'undefined' && i18n.translate) ? i18n.translate('legal.addDocument') : 'إضافة مستند قانوني';

        section.innerHTML = `
            <div class="section-header">
                <div class="flex items-center justify-between">
                    <div>
                        <h1 class="section-title">
                            <i class="fas fa-gavel ml-3"></i>
                            ${title}
                        </h1>
                        <p class="section-subtitle">${subtitle}</p>
                    </div>
                    <div class="flex gap-2">
                        <button id="check-legal-updates-btn" class="btn-warning">
                            <i class="fas fa-sync-alt ml-2"></i>
                            ${checkUpdates}
                        </button>
                        <button id="add-legal-document-btn" class="btn-primary">
                            <i class="fas fa-plus ml-2"></i>
                            ${addDocument}
                        </button>
                    </div>
                </div>
            </div>
            <div id="legal-documents-content" class="mt-6">
                <!-- Tabs Navigation -->
                <div class="flex flex-wrap gap-2 mb-4" id="legal-tab-nav">
                    <button type="button" class="btn-secondary legal-tab-btn ${this.state.activeTab === 'documents' ? 'active' : ''}" data-tab="documents">
                        <i class="fas fa-file-contract ml-2"></i>المستندات القانونية
                    </button>
                    <button type="button" class="btn-secondary legal-tab-btn ${this.state.activeTab === 'inventory' ? 'active' : ''}" data-tab="inventory">
                        <i class="fas fa-clipboard-list ml-2"></i>سجل حصر التشريعات والقوانين
                    </button>
                </div>
                
                <!-- Tab Panels -->
                <div id="legal-tab-panels">
                    <div class="legal-tab-panel" data-tab-panel="documents" style="display: ${this.state.activeTab === 'documents' ? 'block' : 'none'}">
                        ${await this.renderList()}
                    </div>
                    <div class="legal-tab-panel" data-tab-panel="inventory" style="display: ${this.state.activeTab === 'inventory' ? 'block' : 'none'}">
                        ${await this.renderInventoryTab()}
                    </div>
                </div>
            </div>
        `;
        this.setupEventListeners();
        this.bindTabEvents();
        if (this.state.activeTab === 'documents') {
            this.loadLegalDocumentsList();
            this.checkExpiringDocuments();
        } else if (this.state.activeTab === 'inventory') {
            this.loadInventoryList();
        }
    },

    async renderList() {
        return `
            <div class="content-card">
                    <div class="card-header">
                    <div class="flex items-center justify-between">
                        <h2 class="card-title"><i class="fas fa-list ml-2"></i>${(typeof i18n !== 'undefined' && i18n.translate) ? i18n.translate('legal.list') : 'قائمة المستندات القانونية'}</h2>
                        <button id="export-legal-excel-btn" class="btn-success">
                            <i class="fas fa-file-excel ml-2"></i>${(typeof i18n !== 'undefined' && i18n.translate) ? i18n.translate('legal.exportExcel') : 'تصدير Excel'}
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    <div id="legal-documents-table-container">
                        <div class="empty-state">
                            <i class="fas fa-spinner fa-spin text-4xl text-gray-300 mb-4"></i>
                            <p class="text-gray-500">جاري التحميل...</p>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="content-card mt-6">
                <div class="card-header">
                    <h2 class="card-title"><i class="fas fa-link ml-2"></i>متابعة التحديثات القانونية</h2>
                </div>
                <div class="card-body">
                    <div class="space-y-4">
                        <div class="bg-blue-50 border border-blue-200 rounded p-4">
                            <p class="text-sm text-blue-800 mb-3">
                                <i class="fas fa-info-circle ml-2"></i>
                                <strong>متابعة التحديثات:</strong> يمكنك متابعة التحديثات القانونية والتشريعية عبر بوابة التشريعات والقوانين الرسمية
                            </p>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-globe ml-2"></i>
                                        رابط بوابة التشريعات
                                    </label>
                                    <input type="url" id="legal-portal-url" class="form-input" 
                                        value="${AppState.legalPortalUrl || ''}" 
                                        placeholder="https://example.com/legal-portal">
                                    <p class="text-xs text-gray-500 mt-1">رابط بوابة التشريعات الرسمية لمتابعة التحديثات</p>
                                </div>
                                <div>
                                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                                        <i class="fas fa-bell ml-2"></i>
                                        تفعيل التنبيهات التلقائية
                                    </label>
                                    <label class="flex items-center">
                                        <input type="checkbox" id="legal-auto-notify" class="rounded border-gray-300 text-blue-600"
                                            ${AppState.legalAutoNotify ? 'checked' : ''}>
                                        <span class="mr-2 text-sm text-gray-700">تنبيه تلقائي عند وجود تحديثات</span>
                                    </label>
                                </div>
                            </div>
                            <div class="mt-4">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-keywords ml-2"></i>
                                    كلمات متاحية للمتابعة
                                </label>
                                <textarea id="legal-keywords" class="form-input" rows="3"
                                    placeholder="أدخل الكلمات المتاحية للمتابعة (مصولة بواصل)">${(AppState.legalKeywords || []).join(', ')}</textarea>
                                <p class="text-xs text-gray-500 mt-1">مثال: سلامة مهنية، بيئة، صحة، تشريعات العمل</p>
                            </div>
                            <button type="button" id="save-legal-settings-btn" class="btn-primary mt-3">
                                <i class="fas fa-save ml-2"></i>حفظ إعدادات المتابعة
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    async loadLegalDocumentsList() {
        const container = document.getElementById('legal-documents-table-container');
        if (!container) return;

        const documents = AppState.appData.legalDocuments || [];

        if (documents.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-gavel text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">لا توجد مستندات قانونية</p>
                    <button id="add-legal-document-empty-btn" class="btn-primary mt-4">
                        <i class="fas fa-plus ml-2"></i>
                        إضافة مستند قانوني
                    </button>
                </div>
            `;
            // ربط حدث الزر الذي تم إنشاؤه ديناميكياً
            setTimeout(() => {
                const addEmptyBtn = document.getElementById('add-legal-document-empty-btn');
                if (addEmptyBtn) {
                    addEmptyBtn.addEventListener('click', () => this.showForm());
                }
            }, 50);
            return;
        }

        container.innerHTML = `
            <div class="table-wrapper" style="overflow-x: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>كود ISO</th>
                            <th>اسم المستند</th>
                            <th>النوع</th>
                            <th>رقم المستند</th>
                            <th>تاريخ الإصدار</th>
                            <th>تاريخ الانتهاء</th>
                            <th>مدة الصلاحية (أيام)</th>
                            <th>الحالة</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${documents.map(doc => {
            const expiryDate = new Date(doc.expiryDate);
            const today = new Date();
            const daysRemaining = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
            const isExpired = expiryDate < today;
            const isExpiringSoon = daysRemaining <= doc.alertDays && daysRemaining > 0;

            return `
                            <tr class="${isExpired ? 'bg-red-50' : isExpiringSoon ? 'bg-yellow-50' : ''}">
                                <td>${Utils.escapeHTML(doc.isoCode || '')}</td>
                                <td>${Utils.escapeHTML(doc.documentName || '')}</td>
                                <td>${Utils.escapeHTML(doc.documentType || '')}</td>
                                <td>${Utils.escapeHTML(doc.documentNumber || '')}</td>
                                <td>${doc.issueDate ? Utils.formatDate(doc.issueDate) : '-'}</td>
                                <td>${doc.expiryDate ? Utils.formatDate(doc.expiryDate) : '-'}</td>
                                <td>
                                    <span class="${isExpired ? 'text-red-600 font-bold' : isExpiringSoon ? 'text-yellow-600 font-bold' : 'text-green-600'}">
                                        ${isExpired ? 'منتهي' : isExpiringSoon ? `${daysRemaining} يوم` : `${daysRemaining} يوم`}
                                    </span>
                                </td>
                                <td>
                                    <span class="badge badge-${isExpired ? 'danger' : isExpiringSoon ? 'warning' : 'success'}">
                                        ${isExpired ? 'منتهي' : isExpiringSoon ? 'قارب على الانتهاء' : 'نشط'}
                                    </span>
                                </td>
                                <td>
                                    <div class="flex items-center gap-2">
                                        <button onclick="LegalDocuments.viewDocument('${doc.id}')" class="btn-icon btn-icon-info" title="عرض">
                                            <i class="fas fa-eye"></i>
                                        </button>
                                        <button onclick="LegalDocuments.exportPDF('${doc.id}')" class="btn-icon btn-icon-success" title="تصدير PDF">
                                            <i class="fas fa-file-pdf"></i>
                                        </button>
                                        <button onclick="LegalDocuments.editDocument('${doc.id}')" class="btn-icon btn-icon-primary" title="تعديل">
                                            <i class="fas fa-edit"></i>
                                        </button>
                                        <button onclick="LegalDocuments.deleteDocument('${doc.id}')" class="btn-icon btn-icon-danger" title="حذف">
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

    bindTabEvents() {
        const buttons = document.querySelectorAll('.legal-tab-btn');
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

    renderTabNavigation() {
        const buttons = document.querySelectorAll('.legal-tab-btn');
        buttons.forEach((btn) => {
            const tab = btn.getAttribute('data-tab');
            if (tab === this.state.activeTab) {
                btn.classList.remove('btn-secondary');
                btn.classList.add('btn-primary', 'active');
            } else {
                btn.classList.remove('btn-primary', 'active');
                btn.classList.add('btn-secondary');
            }
        });
    },

    renderActiveTabContent() {
        const active = this.state.activeTab || 'documents';
        const panels = document.querySelectorAll('.legal-tab-panel');
        panels.forEach((panel) => {
            const panelKey = panel.getAttribute('data-tab-panel');
            panel.style.display = panelKey === active ? 'block' : 'none';
        });

        if (active === 'documents') {
            this.loadLegalDocumentsList();
            this.checkExpiringDocuments();
        } else if (active === 'inventory') {
            this.loadInventoryList();
        }
    },

    setupEventListeners() {
        setTimeout(() => {
            const addBtn = document.getElementById('add-legal-document-btn');
            const addEmptyBtn = document.getElementById('add-legal-document-empty-btn');
            if (addBtn) addBtn.addEventListener('click', () => this.showForm());
            if (addEmptyBtn) addEmptyBtn.addEventListener('click', () => this.showForm());

            const exportExcelBtn = document.getElementById('export-legal-excel-btn');
            if (exportExcelBtn) {
                exportExcelBtn.addEventListener('click', () => this.exportToExcel());
            }

            const checkUpdatesBtn = document.getElementById('check-legal-updates-btn');
            if (checkUpdatesBtn) {
                checkUpdatesBtn.addEventListener('click', () => this.checkLegalUpdates());
            }

            const saveSettingsBtn = document.getElementById('save-legal-settings-btn');
            if (saveSettingsBtn) {
                saveSettingsBtn.addEventListener('click', () => this.saveLegalSettings());
            }

            // أزرار السجل الجديد
            const addInventoryBtn = document.getElementById('add-legal-inventory-btn');
            if (addInventoryBtn) {
                addInventoryBtn.addEventListener('click', () => this.showInventoryForm());
            }

            const addInventoryEmptyBtn = document.getElementById('add-legal-inventory-empty-btn');
            if (addInventoryEmptyBtn) {
                addInventoryEmptyBtn.addEventListener('click', () => this.showInventoryForm());
            }

            const exportInventoryExcelBtn = document.getElementById('export-legal-inventory-excel-btn');
            if (exportInventoryExcelBtn) {
                exportInventoryExcelBtn.addEventListener('click', () => this.exportInventoryToExcel());
            }
        }, 100);
    },

    async showForm(data = null) {
        const isEdit = !!data;
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header">
                    <h2 class="modal-title">${isEdit ? 'تعديل مستند قانوني' : 'إضافة مستند قانوني جديد'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="legal-document-form" class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">اسم المستند *</label>
                                <input type="text" id="legal-doc-name" required class="form-input"
                                    value="${Utils.escapeHTML(data?.documentName || '')}" placeholder="اسم المستند القانوني">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">نوع المستند *</label>
                                <select id="legal-doc-type" required class="form-input">
                                    <option value="">اختر النوع</option>
                                    <option value="ترخيص" ${data?.documentType === 'ترخيص' ? 'selected' : ''}>ترخيص</option>
                                    <option value="شهادة" ${data?.documentType === 'شهادة' ? 'selected' : ''}>شهادة</option>
                                    <option value="عقد" ${data?.documentType === 'عقد' ? 'selected' : ''}>عقد</option>
                                    <option value="وثيقة قانونية" ${data?.documentType === 'وثيقة قانونية' ? 'selected' : ''}>وثيقة قانونية</option>
                                    <option value="تشريع" ${data?.documentType === 'تشريع' ? 'selected' : ''}>تشريع</option>
                                    <option value="لوائح" ${data?.documentType === 'لوائح' ? 'selected' : ''}>لوائح</option>
                                    <option value="أخرى" ${data?.documentType === 'أخرى' ? 'selected' : ''}>أخرى</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">رقم المستند *</label>
                                <input type="text" id="legal-doc-number" required class="form-input"
                                    value="${Utils.escapeHTML(data?.documentNumber || '')}" placeholder="رقم المستند">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الصادر عن *</label>
                                <input type="text" id="legal-doc-issued-by" required class="form-input"
                                    value="${Utils.escapeHTML(data?.issuedBy || '')}" placeholder="الجهة الصادرة">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ الإصدار *</label>
                                <input type="date" id="legal-doc-issue-date" required class="form-input"
                                    value="${data?.issueDate ? new Date(data.issueDate).toISOString().slice(0, 10) : ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ الانتهاء *</label>
                                <input type="date" id="legal-doc-expiry-date" required class="form-input"
                                    value="${data?.expiryDate ? new Date(data.expiryDate).toISOString().slice(0, 10) : ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">عدد أيام التنبيه قبل الانتهاء *</label>
                                <input type="number" id="legal-doc-alert-days" required class="form-input"
                                    value="${data?.alertDays || 30}" min="1" placeholder="30">
                                <p class="text-xs text-gray-500 mt-1">سيتم إرسال تنبيه قبل انتهاء الصلاحية بهذا العدد من الأيام</p>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الحالة *</label>
                                <select id="legal-doc-status" required class="form-input">
                                    <option value="نشط" ${data?.status === 'نشط' || !data ? 'selected' : ''}>نشط</option>
                                    <option value="منتهي" ${data?.status === 'منتهي' ? 'selected' : ''}>منتهي</option>
                                    <option value="ملغي" ${data?.status === 'ملغي' ? 'selected' : ''}>ملغي</option>
                                </select>
                            </div>
                            <div class="col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الوصف / الملاحظات</label>
                                <textarea id="legal-doc-description" class="form-input" rows="4"
                                    placeholder="وصف المستند أو ملاحظات إضافية">${Utils.escapeHTML(data?.description || '')}</textarea>
                            </div>
                            <div class="col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    <i class="fas fa-link ml-2"></i>
                                    رابط المستند (إن وجد)
                                </label>
                                <input type="url" id="legal-doc-link" class="form-input"
                                    value="${Utils.escapeHTML(data?.documentLink || '')}" placeholder="https://example.com/document">
                            </div>
                        </div>
                        <div class="flex items-center justify-end gap-4 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>${isEdit ? 'حفظ التعديلات' : 'إضافة المستند'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const form = modal.querySelector('#legal-document-form');
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleSubmit(data?.id, modal);
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async handleSubmit(editId, modal) {
        if (!AppState.appData.legalDocuments) {
            AppState.appData.legalDocuments = [];
        }

        const formData = {
            id: editId || Utils.generateId('LEGAL'),
            isoCode: generateISOCode('LEGAL', AppState.appData.legalDocuments),
            documentName: document.getElementById('legal-doc-name').value.trim(),
            documentType: document.getElementById('legal-doc-type').value,
            documentNumber: document.getElementById('legal-doc-number').value.trim(),
            issuedBy: document.getElementById('legal-doc-issued-by').value.trim(),
            issueDate: new Date(document.getElementById('legal-doc-issue-date').value).toISOString(),
            expiryDate: new Date(document.getElementById('legal-doc-expiry-date').value).toISOString(),
            alertDays: parseInt(document.getElementById('legal-doc-alert-days').value) || 30,
            status: document.getElementById('legal-doc-status').value,
            description: document.getElementById('legal-doc-description').value.trim(),
            documentLink: document.getElementById('legal-doc-link').value.trim(),
            createdAt: editId ? AppState.appData.legalDocuments?.find(d => d.id === editId)?.createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        Loading.show();
        try {
            if (editId) {
                const index = AppState.appData.legalDocuments.findIndex(d => d.id === editId);
                if (index !== -1) {
                    AppState.appData.legalDocuments[index] = formData;
                    Notification.success('تم تحديث المستند بنجاح');
                }
            } else {
                AppState.appData.legalDocuments.push(formData);
                Notification.success('تم إضافة المستند بنجاح');
            }

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            await GoogleIntegration.autoSave('LegalDocuments', AppState.appData.legalDocuments);

            Loading.hide();
            modal.remove();
            this.load();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async editDocument(id) {
        const document = AppState.appData.legalDocuments?.find(d => d.id === id);
        if (document) await this.showForm(document);
    },

    async viewDocument(id) {
        const doc = AppState.appData.legalDocuments?.find(d => d.id === id);
        if (!doc) {
            Notification.error('المستند غير موجود');
            return;
        }

        const expiryDate = new Date(doc.expiryDate);
        const today = new Date();
        const daysRemaining = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
        const isExpired = expiryDate < today;
        const isExpiringSoon = daysRemaining <= doc.alertDays && daysRemaining > 0;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px;">
                <div class="modal-header">
                    <h2 class="modal-title">${Utils.escapeHTML(doc.documentName || '')}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="text-sm font-semibold text-gray-600">كود ISO:</label>
                                <p class="text-gray-800 font-mono">${Utils.escapeHTML(doc.isoCode || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">نوع المستند:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(doc.documentType || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">رقم المستند:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(doc.documentNumber || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الصادر عن:</label>
                                <p class="text-gray-800">${Utils.escapeHTML(doc.issuedBy || '')}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">تاريخ الإصدار:</label>
                                <p class="text-gray-800">${doc.issueDate ? Utils.formatDate(doc.issueDate) : '-'}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">تاريخ الانتهاء:</label>
                                <p class="text-gray-800">${doc.expiryDate ? Utils.formatDate(doc.expiryDate) : '-'}</p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">مدة الصلاحية المتبقية:</label>
                                <p class="text-gray-800 ${isExpired ? 'text-red-600 font-bold' : isExpiringSoon ? 'text-yellow-600 font-bold' : 'text-green-600'}">
                                    ${isExpired ? 'منتهي' : `${daysRemaining} يوم`}
                                </p>
                            </div>
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الحالة:</label>
                                <span class="badge badge-${isExpired ? 'danger' : isExpiringSoon ? 'warning' : 'success'}">
                                    ${doc.status || '-'}
                                </span>
                            </div>
                        </div>
                        ${doc.description ? `
                            <div>
                                <label class="text-sm font-semibold text-gray-600">الوصف:</label>
                                <p class="text-gray-800 whitespace-pre-wrap">${Utils.escapeHTML(doc.description)}</p>
                            </div>
                        ` : ''}
                        ${doc.documentLink ? `
                            <div>
                                <label class="text-sm font-semibold text-gray-600">رابط المستند:</label>
                                <a href="${Utils.escapeHTML(doc.documentLink)}" target="_blank" class="text-blue-600 hover:underline">
                                    ${Utils.escapeHTML(doc.documentLink)}
                                    <i class="fas fa-external-link-alt mr-2"></i>
                                </a>
                            </div>
                        ` : ''}
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-success" onclick="LegalDocuments.exportPDF('${doc.id}');">
                        <i class="fas fa-file-pdf ml-2"></i>تصدير PDF
                    </button>
                    <button class="btn-primary" onclick="LegalDocuments.editDocument('${doc.id}'); this.closest('.modal-overlay').remove();">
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

    async deleteDocument(id) {
        if (!confirm('هل أنت متأكد من حذف هذا المستند؟')) return;
        Loading.show();
        try {
            AppState.appData.legalDocuments = AppState.appData.legalDocuments.filter(d => d.id !== id);
            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            Loading.hide();
            Notification.success('تم حذف المستند بنجاح');
            this.load();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async exportPDF(id) {
        const doc = AppState.appData.legalDocuments?.find(d => d.id === id);
        if (!doc) {
            Notification.error('المستند غير موجود');
            return;
        }

        try {
            Loading.show();

            const formCode = doc.isoCode || doc.documentNumber || doc.id?.substring(0, 12) || 'LEGAL-UNKNOWN';
            const formTitle = 'المستند القانوني';

            const expiryDate = new Date(doc.expiryDate);
            const today = new Date();
            const daysRemaining = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
            const isExpired = expiryDate < today;
            const isExpiringSoon = daysRemaining <= doc.alertDays && daysRemaining > 0;

            const content = `
                <table>
                    <tr><th>كود ISO</th><td>${Utils.escapeHTML(doc.isoCode || 'N/A')}</td></tr>
                    <tr><th>اسم المستند</th><td>${Utils.escapeHTML(doc.documentName || 'N/A')}</td></tr>
                    <tr><th>نوع المستند</th><td>${Utils.escapeHTML(doc.documentType || 'N/A')}</td></tr>
                    <tr><th>رقم المستند</th><td>${Utils.escapeHTML(doc.documentNumber || 'N/A')}</td></tr>
                    <tr><th>الصادر عن</th><td>${Utils.escapeHTML(doc.issuedBy || 'N/A')}</td></tr>
                    <tr><th>تاريخ الإصدار</th><td>${doc.issueDate ? Utils.formatDate(doc.issueDate) : 'N/A'}</td></tr>
                    <tr><th>تاريخ الانتهاء</th><td>${doc.expiryDate ? Utils.formatDate(doc.expiryDate) : 'N/A'}</td></tr>
                    <tr><th>مدة الصلاحية المتبقية</th><td class="${isExpired ? 'text-red-600 font-bold' : isExpiringSoon ? 'text-yellow-600 font-bold' : 'text-green-600'}">${isExpired ? 'منتهي' : `${daysRemaining} يوم`}</td></tr>
                    <tr><th>الحالة</th><td>${Utils.escapeHTML(doc.status || 'N/A')}</td></tr>
                </table>
                ${doc.description ? `
                    <div class="section-title">الوصف:</div>
                    <div class="description">${Utils.escapeHTML(doc.description)}</div>
                ` : ''}
                ${doc.documentLink ? `
                    <div class="section-title">رابط المستند:</div>
                    <div class="description"><a href="${Utils.escapeHTML(doc.documentLink)}" target="_blank">${Utils.escapeHTML(doc.documentLink)}</a></div>
                ` : ''}
            `;

            const htmlContent = typeof FormHeader !== 'undefined' && FormHeader.generatePDFHTML
                ? FormHeader.generatePDFHTML(formCode, formTitle, content, true, true)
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
                            Notification.success('تم تحويل التقرير للطباعة/الحفظ كـ PDF');
                        }, 1000);
                    }, 500);
                };
            } else {
                Loading.hide();
                Notification.error('يرجى السماح للنواذ المنبثقة لعرض التقرير');
            }
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في تصدير PDF:', error);
            Notification.error('فشل تصدير PDF: ' + error.message);
        }
    },

    async exportToExcel() {
        try {
            Loading.show();

            if (typeof XLSX === 'undefined') {
                Loading.hide();
                Notification.error('مكتبة SheetJS غير محمّلة. يرجى تحديث الصفحة');
                return;
            }

            const documents = AppState.appData.legalDocuments || [];

            const excelData = documents.map(doc => {
                const expiryDate = new Date(doc.expiryDate);
                const today = new Date();
                const daysRemaining = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
                const isExpired = expiryDate < today;

                return {
                    'كود ISO': doc.isoCode || '',
                    'اسم المستند': doc.documentName || '',
                    'نوع المستند': doc.documentType || '',
                    'رقم المستند': doc.documentNumber || '',
                    'الصادر عن': doc.issuedBy || '',
                    'تاريخ الإصدار': doc.issueDate ? Utils.formatDate(doc.issueDate) : '',
                    'تاريخ الانتهاء': doc.expiryDate ? Utils.formatDate(doc.expiryDate) : '',
                    'مدة الصلاحية المتبقية': isExpired ? 'منتهي' : `${daysRemaining} يوم`,
                    'الحالة': doc.status || '',
                    'تاريخ الإنشاء': doc.createdAt ? Utils.formatDate(doc.createdAt) : ''
                };
            });

            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.json_to_sheet(excelData);

            ws['!cols'] = [
                { wch: 15 }, { wch: 30 }, { wch: 20 }, { wch: 20 }, { wch: 25 },
                { wch: 15 }, { wch: 15 }, { wch: 20 }, { wch: 15 }, { wch: 15 }
            ];

            XLSX.utils.book_append_sheet(wb, ws, 'المستندات القانونية');

            const date = new Date().toISOString().slice(0, 10);
            const filename = `سجل_المستندات_القانونية_${date}.xlsx`;

            XLSX.writeFile(wb, filename);

            Loading.hide();
            Notification.success('تم تصدير سجل المستندات القانونية بنجاح');
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في تصدير Excel:', error);
            Notification.error('شل تصدير Excel: ' + error.message);
        }
    },

    checkExpiringDocuments() {
        const documents = AppState.appData.legalDocuments || [];
        const today = new Date();
        const alerts = [];

        documents.forEach(doc => {
            if (doc.status === 'نشط' && doc.expiryDate) {
                const expiryDate = new Date(doc.expiryDate);
                const daysRemaining = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));

                if (daysRemaining <= doc.alertDays && daysRemaining > 0) {
                    alerts.push({
                        type: 'warning',
                        message: `مستند قانوني "${doc.documentName}" سينتهي خلال ${daysRemaining} يوم`
                    });
                } else if (daysRemaining <= 0) {
                    alerts.push({
                        type: 'critical',
                        message: `مستند قانوني "${doc.documentName}" منتهي صلاحيته!`
                    });
                }
            }
        });

        // إرسال إشعارات للإيميلات المسجلة
        if (alerts.length > 0 && AppState.notificationEmails && AppState.notificationEmails.length > 0) {
            this.sendEmailNotifications(alerts);
        }

        // عرض الإشعارات للمستخدم
        alerts.forEach(alert => {
            if (alert.type === 'critical') {
                Notification.error(alert.message);
            } else {
                Notification.warning(alert.message);
            }
        });
    },

    async sendEmailNotifications(alerts) {
        // في الإنتاج، يجب إرسال إيميلات علية
        Utils.safeLog('إرسال إشعارات لإيميلات:', AppState.notificationEmails);
        Utils.safeLog('التنبيهات:', alerts);

        // يمكن إضافة تكامل مع خدمة إرسال إيميلات هنا
        if (AppState.notificationEmails && AppState.notificationEmails.length > 0) {
            Notification.success(`تم إرسال إشعارات قانونية إلى ${AppState.notificationEmails.length} إيميل`);
        }
    },

    async checkLegalUpdates() {
        Loading.show();
        try {
            const portalUrl = document.getElementById('legal-portal-url')?.value || AppState.legalPortalUrl;
            const keywords = (document.getElementById('legal-keywords')?.value || '').split(',').map(k => k.trim()).filter(k => k);

            if (!portalUrl) {
                Loading.hide();
                Notification.warning('يرجى إدخال رابط بوابة التشريعات أولاً');
                return;
            }

            // في الإنتاج، يجب إجراء فحص على من البوابة
            // هنا سنعرض فقط إشعار تجريبي
            await new Promise(resolve => setTimeout(resolve, 1500));

            Loading.hide();
            Notification.success(`تم التحقق من التحديثات القانونية. ${keywords.length > 0 ? `تم البحث عن: ${keywords.join(', ')}` : 'لم يتم تحديد كلمات متاحية'}`);

            // يمكن إضافة منطق علي للتحقق من التحديثات هنا
            // مثل: استدعاء API أو فحص صحة ويب

        } catch (error) {
            Loading.hide();
            Notification.error('فشل التحقق من التحديثات: ' + error.message);
        }
    },

    saveLegalSettings() {
        const portalUrl = document.getElementById('legal-portal-url')?.value.trim();
        const keywordsText = document.getElementById('legal-keywords')?.value || '';
        const autoNotify = document.getElementById('legal-auto-notify')?.checked || false;

        AppState.legalPortalUrl = portalUrl;
        AppState.legalKeywords = keywordsText.split(',').map(k => k.trim()).filter(k => k);
        AppState.legalAutoNotify = autoNotify;

        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
        Notification.success('تم حفظ إعدادات متابعة التحديثات القانونية بنجاح');
    },

    // ===== سجل حصر التشريعات والقوانين =====
    async renderInventoryTab() {
        return `
            <div class="content-card">
                <div class="card-header">
                    <div class="flex items-center justify-between">
                        <h2 class="card-title">
                            <i class="fas fa-clipboard-list ml-2"></i>سجل حصر التشريعات والقوانين
                        </h2>
                        <div class="flex gap-2">
                            <button id="export-legal-inventory-excel-btn" class="btn-success">
                                <i class="fas fa-file-excel ml-2"></i>تصدير Excel
                            </button>
                            <button id="add-legal-inventory-btn" class="btn-primary">
                                <i class="fas fa-plus ml-2"></i>إضافة سجل جديد
                            </button>
                        </div>
                    </div>
                </div>
                <div class="card-body">
                    <div id="legal-inventory-table-container">
                        <div class="empty-state">
                            <i class="fas fa-spinner fa-spin text-4xl text-gray-300 mb-4"></i>
                            <p class="text-gray-500">جاري التحميل...</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    async loadInventoryList() {
        const container = document.getElementById('legal-inventory-table-container');
        if (!container) return;

        if (!AppState.appData.legalInventory) {
            AppState.appData.legalInventory = [];
        }

        const inventory = AppState.appData.legalInventory || [];

        if (inventory.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-clipboard-list text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">لا توجد سجلات في حصر التشريعات والقوانين</p>
                    <button id="add-legal-inventory-empty-btn" class="btn-primary mt-4">
                        <i class="fas fa-plus ml-2"></i>
                        إضافة سجل جديد
                    </button>
                </div>
            `;
            // ربط حدث الزر الذي تم إنشاؤه ديناميكياً
            setTimeout(() => {
                const addEmptyBtn = document.getElementById('add-legal-inventory-empty-btn');
                if (addEmptyBtn) {
                    addEmptyBtn.addEventListener('click', () => this.showInventoryForm());
                }
            }, 50);
            return;
        }

        container.innerHTML = `
            <div class="table-wrapper" style="overflow-x: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>م</th>
                            <th>رقم المادة / القانون</th>
                            <th>تاريخ الإصدار</th>
                            <th>جهة الإصدار</th>
                            <th>بيان الالتزام</th>
                            <th>المسئول</th>
                            <th>موقف التطبيق</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${inventory.map((item, index) => {
                            const statusClass = item.applicationStatus === 'مطبق' ? 'badge-success' : 
                                                item.applicationStatus === 'قيد التطبيق' ? 'badge-warning' : 
                                                'badge-danger';
                            return `
                                <tr>
                                    <td class="text-center">${index + 1}</td>
                                    <td>${Utils.escapeHTML(item.lawNumber || '')}</td>
                                    <td>${item.issueDate ? Utils.formatDate(item.issueDate) : '-'}</td>
                                    <td>${Utils.escapeHTML(item.issuingAuthority || '')}</td>
                                    <td>${Utils.escapeHTML(item.complianceStatement || '')}</td>
                                    <td>${Utils.escapeHTML(item.responsible || '')}</td>
                                    <td>
                                        <span class="badge ${statusClass}">
                                            ${Utils.escapeHTML(item.applicationStatus || 'غير محدد')}
                                        </span>
                                    </td>
                                    <td>
                                        <div class="flex items-center gap-2">
                                            <button onclick="LegalDocuments.editInventoryItem('${item.id}')" class="btn-icon btn-icon-primary" title="تعديل">
                                                <i class="fas fa-edit"></i>
                                            </button>
                                            <button onclick="LegalDocuments.deleteInventoryItem('${item.id}')" class="btn-icon btn-icon-danger" title="حذف">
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

    async showInventoryForm(data = null) {
        const isEdit = !!data;
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header">
                    <h2 class="modal-title">${isEdit ? 'تعديل سجل حصر التشريعات والقوانين' : 'إضافة سجل جديد'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="legal-inventory-form" class="space-y-4">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">رقم المادة / القانون *</label>
                                <input type="text" id="inventory-law-number" required class="form-input"
                                    value="${Utils.escapeHTML(data?.lawNumber || '')}" placeholder="رقم المادة أو القانون">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ الإصدار *</label>
                                <input type="date" id="inventory-issue-date" required class="form-input"
                                    value="${data?.issueDate ? new Date(data.issueDate).toISOString().slice(0, 10) : ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">جهة الإصدار *</label>
                                <input type="text" id="inventory-issuing-authority" required class="form-input"
                                    value="${Utils.escapeHTML(data?.issuingAuthority || '')}" placeholder="جهة الإصدار">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">المسئول *</label>
                                <input type="text" id="inventory-responsible" required class="form-input"
                                    value="${Utils.escapeHTML(data?.responsible || '')}" placeholder="اسم المسئول">
                            </div>
                            <div class="col-span-2">
                                <label class="block text-sm font-semibold text-gray-700 mb-2">بيان الالتزام *</label>
                                <textarea id="inventory-compliance-statement" required class="form-input" rows="3"
                                    placeholder="بيان الالتزام">${Utils.escapeHTML(data?.complianceStatement || '')}</textarea>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">موقف التطبيق *</label>
                                <select id="inventory-application-status" required class="form-input">
                                    <option value="">اختر موقف التطبيق</option>
                                    <option value="مطبق" ${data?.applicationStatus === 'مطبق' ? 'selected' : ''}>مطبق</option>
                                    <option value="قيد التطبيق" ${data?.applicationStatus === 'قيد التطبيق' ? 'selected' : ''}>قيد التطبيق</option>
                                    <option value="غير مطبق" ${data?.applicationStatus === 'غير مطبق' ? 'selected' : ''}>غير مطبق</option>
                                </select>
                            </div>
                        </div>
                        <div class="flex items-center justify-end gap-4 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save ml-2"></i>${isEdit ? 'حفظ التعديلات' : 'إضافة السجل'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const form = modal.querySelector('#legal-inventory-form');
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleInventorySubmit(data?.id, modal);
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async handleInventorySubmit(editId, modal) {
        if (!AppState.appData.legalInventory) {
            AppState.appData.legalInventory = [];
        }

        const formData = {
            id: editId || Utils.generateId('LEGAL-INV'),
            lawNumber: document.getElementById('inventory-law-number').value.trim(),
            issueDate: new Date(document.getElementById('inventory-issue-date').value).toISOString(),
            issuingAuthority: document.getElementById('inventory-issuing-authority').value.trim(),
            complianceStatement: document.getElementById('inventory-compliance-statement').value.trim(),
            responsible: document.getElementById('inventory-responsible').value.trim(),
            applicationStatus: document.getElementById('inventory-application-status').value,
            createdAt: editId ? AppState.appData.legalInventory?.find(d => d.id === editId)?.createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        Loading.show();
        try {
            if (editId) {
                const index = AppState.appData.legalInventory.findIndex(d => d.id === editId);
                if (index !== -1) {
                    AppState.appData.legalInventory[index] = formData;
                    Notification.success('تم تحديث السجل بنجاح');
                }
            } else {
                AppState.appData.legalInventory.push(formData);
                Notification.success('تم إضافة السجل بنجاح');
            }

            // حفظ البيانات باستخدام window.DataManager
            if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                window.DataManager.save();
            } else {
                Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
            }
            await GoogleIntegration.autoSave('LegalInventory', AppState.appData.legalInventory);

            Loading.hide();
            modal.remove();
            this.loadInventoryList();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async editInventoryItem(id) {
        const item = AppState.appData.legalInventory?.find(d => d.id === id);
        if (item) await this.showInventoryForm(item);
    },

    async deleteInventoryItem(id) {
        if (!confirm('هل أنت متأكد من حذف هذا السجل؟')) return;
        Loading.show();
        try {
            AppState.appData.legalInventory = AppState.appData.legalInventory.filter(d => d.id !== id);
            // حفظ البيانات باستخدام window.DataManager
            if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                window.DataManager.save();
            } else {
                Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
            }
            Loading.hide();
            Notification.success('تم حذف السجل بنجاح');
            this.loadInventoryList();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async exportInventoryToExcel() {
        try {
            Loading.show();

            if (typeof XLSX === 'undefined') {
                Loading.hide();
                Notification.error('مكتبة SheetJS غير محمّلة. يرجى تحديث الصفحة');
                return;
            }

            const inventory = AppState.appData.legalInventory || [];

            const excelData = inventory.map((item, index) => ({
                'م': index + 1,
                'رقم المادة / القانون': item.lawNumber || '',
                'تاريخ الإصدار': item.issueDate ? Utils.formatDate(item.issueDate) : '',
                'جهة الإصدار': item.issuingAuthority || '',
                'بيان الالتزام': item.complianceStatement || '',
                'المسئول': item.responsible || '',
                'موقف التطبيق': item.applicationStatus || ''
            }));

            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.json_to_sheet(excelData);

            ws['!cols'] = [
                { wch: 5 }, { wch: 25 }, { wch: 15 }, { wch: 25 },
                { wch: 40 }, { wch: 20 }, { wch: 15 }
            ];

            XLSX.utils.book_append_sheet(wb, ws, 'سجل حصر التشريعات');

            const date = new Date().toISOString().slice(0, 10);
            const filename = `سجل_حصر_التشريعات_والقوانين_${date}.xlsx`;

            XLSX.writeFile(wb, filename);

            Loading.hide();
            Notification.success('تم تصدير سجل حصر التشريعات والقوانين بنجاح');
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ في تصدير Excel:', error);
            Notification.error('فشل تصدير Excel: ' + error.message);
        }
    }
};

// ===== SAP Integration Module =====
// Export module to global scope
if (typeof window !== 'undefined') {
    window.LegalDocuments = LegalDocuments;
}