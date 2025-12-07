/**
 * Sustainability Module
 * ØªÙ… Ø§Ø³ØªØ®Ø±Ø§Ø¬Ù‡ Ù…Ù† app-modules.js
 */
// ===== Environmental Sustainability Module (الاستدامة البيئية) =====
const Sustainability = {
    currentTab: 'initiatives',

    async load() {
        const section = document.getElementById('sustainability-section');
        if (!section) return;

        const sustTitle = (typeof i18n !== 'undefined' && i18n.translate) ? i18n.translate('sustainability.title') : 'الاستدامة البيئية';
        const sustSubtitle = (typeof i18n !== 'undefined' && i18n.translate) ? i18n.translate('sustainability.subtitle') : 'إدارة مبادرات الاستدامة البيئية وتقارير الأداء';

        section.innerHTML = `
            <div class="section-header">
                <h1 class="section-title">
                    <i class="fas fa-leaf ml-3"></i>
                    ${sustTitle}
                </h1>
                <p class="section-subtitle">${sustSubtitle}</p>
            </div>
            
            <div class="mt-6 grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div class="bg-green-50 border border-green-200 rounded-lg p-4 text-center hover:shadow-md transition-shadow">
                    <div class="text-3xl font-bold text-green-600 mb-2">${(AppState.appData.sustainability || []).length}</div>
                    <div class="text-sm text-gray-700 font-semibold"><i class="fas fa-seedling ml-1"></i>المبادرات</div>
                </div>
                <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center hover:shadow-md transition-shadow cursor-pointer" onclick="Sustainability.showCarbonFootprintTab()">
                    <div class="text-3xl font-bold text-blue-600 mb-2">${this.calculateTotalCarbonFootprint()} طن</div>
                    <div class="text-sm text-gray-700 font-semibold"><i class="fas fa-cloud ml-1"></i>البصمة الكربونية</div>
                </div>
                <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-center hover:shadow-md transition-shadow cursor-pointer" onclick="Sustainability.showEnergyEfficiencyTab()">
                    <div class="text-3xl font-bold text-yellow-600 mb-2">${this.calculateEnergyEfficiency()}%</div>
                    <div class="text-sm text-gray-700 font-semibold"><i class="fas fa-bolt ml-1"></i>كاءة الطاقة</div>
                </div>
                <div class="bg-purple-50 border border-purple-200 rounded-lg p-4 text-center hover:shadow-md transition-shadow cursor-pointer" onclick="Sustainability.showRecyclingTab()">
                    <div class="text-3xl font-bold text-purple-600 mb-2">${this.calculateRecyclingRate()}%</div>
                    <div class="text-sm text-gray-700 font-semibold"><i class="fas fa-recycle ml-1"></i>إعادة التدوير</div>
                </div>
            </div>

            <div class="mt-6">
                <div class="flex gap-2 mb-6 border-b">
                    <button class="tab-btn ${this.currentTab === 'initiatives' ? 'active' : ''}" data-tab="initiatives">
                        <i class="fas fa-seedling ml-2"></i>مبادرات الاستدامة
                    </button>
                    <button class="tab-btn ${this.currentTab === 'carbon' ? 'active' : ''}" data-tab="carbon">
                        <i class="fas fa-cloud ml-2"></i>البصمة الكربونية
                    </button>
                    <button class="tab-btn ${this.currentTab === 'waste' ? 'active' : ''}" data-tab="waste">
                        <i class="fas fa-trash-alt ml-2"></i>إدارة النفايات
                    </button>
                    <button class="tab-btn ${this.currentTab === 'energy' ? 'active' : ''}" data-tab="energy">
                        <i class="fas fa-bolt ml-2"></i>كفاءة الطاقة
                    </button>
                    <button class="tab-btn ${this.currentTab === 'water' ? 'active' : ''}" data-tab="water">
                        <i class="fas fa-tint ml-2"></i>إدارة المياه
                    </button>
                    <button class="tab-btn ${this.currentTab === 'recycling' ? 'active' : ''}" data-tab="recycling">
                        <i class="fas fa-recycle ml-2"></i>إعادة التدوير
                    </button>
                </div>
                <div id="sustainability-content">
                    ${await this.renderContent()}
                </div>
            </div>
        `;
        this.setupEventListeners();
    },

    setupEventListeners() {
        setTimeout(() => {
            const tabs = document.querySelectorAll('#sustainability-section .tab-btn');
            tabs.forEach(tab => {
                tab.addEventListener('click', () => {
                    this.currentTab = tab.getAttribute('data-tab');
                    this.load();
                });
            });

            const addBtn = document.getElementById('add-sustainability-initiative-btn');
            if (addBtn) addBtn.addEventListener('click', () => this.showInitiativeForm());
        }, 100);
    },

    async renderContent() {
        switch (this.currentTab) {
            case 'initiatives':
                return await this.renderInitiativesTab();
            case 'carbon':
                return await this.renderCarbonFootprintTab();
            case 'waste':
                return await this.renderWasteManagementTab();
            case 'energy':
                return await this.renderEnergyEfficiencyTab();
            case 'water':
                return await this.renderWaterManagementTab();
            case 'recycling':
                return await this.renderRecyclingTab();
            default:
                return await this.renderInitiativesTab();
        }
    },

    calculateTotalCarbonFootprint() {
        const carbonData = AppState.appData.carbonFootprint || [];
        const total = carbonData.reduce((sum, record) => sum + (parseFloat(record.co2Equivalent) || 0), 0);
        return total.toFixed(2);
    },

    calculateEnergyEfficiency() {
        const energyData = AppState.appData.energyEfficiency || [];
        if (energyData.length === 0) return '0';
        const avgEfficiency = energyData.reduce((sum, record) => sum + (parseFloat(record.efficiencyPercentage) || 0), 0) / energyData.length;
        return avgEfficiency.toFixed(1);
    },

    calculateRecyclingRate() {
        const recyclingData = AppState.appData.recyclingPrograms || [];
        if (recyclingData.length === 0) return '0';
        const avgRate = recyclingData.reduce((sum, record) => sum + (parseFloat(record.recyclingRate) || 0), 0) / recyclingData.length;
        return avgRate.toFixed(1);
    },

    showCarbonFootprintTab() {
        this.currentTab = 'carbon';
        this.load();
    },

    showEnergyEfficiencyTab() {
        this.currentTab = 'energy';
        this.load();
    },

    showRecyclingTab() {
        this.currentTab = 'recycling';
        this.load();
    },

    async renderInitiativesTab() {
        const initiatives = AppState.appData.sustainability || [];
        return `
            <div class="content-card">
                <div class="card-header">
                    <div class="flex items-center justify-between">
                        <h2 class="card-title"><i class="fas fa-seedling ml-2"></i>مبادرات الاستدامة</h2>
                        <button id="add-sustainability-initiative-btn" class="btn-primary">
                            <i class="fas fa-plus ml-2"></i>إضافة مبادرة جديدة
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    ${initiatives.length === 0 ? `
                        <div class="empty-state">
                            <i class="fas fa-seedling text-4xl text-green-400 mb-4"></i>
                            <p class="text-gray-500">لا توجد مبادرات استدامة حالياً. ابدأ بإضافة مبادرات جديدة.</p>
                        </div>
                    ` : `
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>اسم المبادرة</th>
                                    <th>تاريخ البدء</th>
                                    <th>الحالة</th>
                                    <th>الإجراءات</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${initiatives.map(init => `
                                    <tr>
                                        <td>${Utils.escapeHTML(init.name || '')}</td>
                                        <td>${Utils.formatDate(init.startDate)}</td>
                                        <td><span class="badge badge-${init.status === 'مكتملة' ? 'success' : init.status === 'قيد التنفيذ' ? 'warning' : 'info'}">${init.status}</span></td>
                                        <td>
                                            <button onclick="Sustainability.viewInitiative('${init.id}')" class="btn-icon btn-icon-info"><i class="fas fa-eye"></i></button>
                                            <button onclick="Sustainability.editInitiative('${init.id}')" class="btn-icon btn-icon-primary"><i class="fas fa-edit"></i></button>
                                            <button onclick="Sustainability.deleteInitiative('${init.id}')" class="btn-icon btn-icon-danger"><i class="fas fa-trash"></i></button>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    `}
                </div>
            </div>
        `;
    },

    async renderCarbonFootprintTab() {
        const carbonData = AppState.appData.carbonFootprint || [];
        return `
            <div class="content-card">
                <div class="card-header">
                    <div class="flex items-center justify-between">
                        <h2 class="card-title"><i class="fas fa-cloud ml-2"></i>البصمة الكربونية</h2>
                        <button class="btn-primary" onclick="Sustainability.showCarbonFootprintForm()">
                            <i class="fas fa-plus ml-2"></i>إضافة قياس
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    <p class="text-gray-700 mb-4">
                        <i class="fas fa-info-circle ml-2 text-blue-600"></i>
                        تتبع البصمة الكربونية لمصنع الصناعات الغذائية يساعد ي تقليل الانبعاثات وتحسين الأداء البيئي.
                    </p>
                    ${carbonData.length === 0 ? `
                        <div class="empty-state">
                            <i class="fas fa-cloud text-4xl text-blue-400 mb-4"></i>
                            <p class="text-gray-500">لا توجد بيانات للبصمة الكربونية. ابدأ بإضافة قياسات جديدة.</p>
                        </div>
                    ` : `
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>التاريخ</th>
                                    <th>المصدر</th>
                                    <th>كمية CO2 (طن)</th>
                                    <th>الإجراءات</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${carbonData.map(record => `
                                    <tr>
                                        <td>${Utils.formatDate(record.date)}</td>
                                        <td>${Utils.escapeHTML(record.source || '')}</td>
                                        <td>${parseFloat(record.co2Equivalent || 0).toFixed(2)}</td>
                                        <td>
                                            <button onclick="Sustainability.viewCarbonFootprint('${record.id}')" class="btn-icon btn-icon-info"><i class="fas fa-eye"></i></button>
                                            <button onclick="Sustainability.editCarbonFootprint('${record.id}')" class="btn-icon btn-icon-primary"><i class="fas fa-edit"></i></button>
                                            <button onclick="Sustainability.deleteCarbonFootprint('${record.id}')" class="btn-icon btn-icon-danger"><i class="fas fa-trash"></i></button>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    `}
                </div>
            </div>
        `;
    },

    async renderWasteManagementTab() {
        const wasteData = AppState.appData.wasteManagement || [];
        return `
            <div class="content-card">
                <div class="card-header">
                    <div class="flex items-center justify-between">
                        <h2 class="card-title"><i class="fas fa-trash-alt ml-2"></i>إدارة النفايات</h2>
                        <button class="btn-primary" onclick="Sustainability.showWasteManagementForm()">
                            <i class="fas fa-plus ml-2"></i>إضافة سجل
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    <p class="text-gray-700 mb-4">
                        <i class="fas fa-info-circle ml-2 text-green-600"></i>
                        إدارة النفايات في مصنع الصناعات الغذائية تشمل النفايات العضوية، البلاستيك، الزجاج، والورق.
                    </p>
                    ${wasteData.length === 0 ? `
                        <div class="empty-state">
                            <i class="fas fa-trash-alt text-4xl text-green-400 mb-4"></i>
                            <p class="text-gray-500">لا توجد سجلات لإدارة النفايات. ابدأ بإضافة سجلات جديدة.</p>
                        </div>
                    ` : `
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>التاريخ</th>
                                    <th>نوع النفاية</th>
                                    <th>الكمية (كجم)</th>
                                    <th>طريقة المعالجة</th>
                                    <th>الإجراءات</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${wasteData.map(record => `
                                    <tr>
                                        <td>${Utils.formatDate(record.date)}</td>
                                        <td>${Utils.escapeHTML(record.wasteType || '')}</td>
                                        <td>${parseFloat(record.quantity || 0).toFixed(2)}</td>
                                        <td>${Utils.escapeHTML(record.disposalMethod || '')}</td>
                                            <td>
                                                <button onclick="Sustainability.viewWasteManagement('${record.id}')" class="btn-icon btn-icon-info"><i class="fas fa-eye"></i></button>
                                                <button onclick="Sustainability.editWasteManagement('${record.id}')" class="btn-icon btn-icon-primary"><i class="fas fa-edit"></i></button>
                                                <button onclick="Sustainability.deleteWasteManagement('${record.id}')" class="btn-icon btn-icon-danger"><i class="fas fa-trash"></i></button>
                                            </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    `}
                </div>
            </div>
        `;
    },

    async renderEnergyEfficiencyTab() {
        const energyData = AppState.appData.energyEfficiency || [];
        return `
            <div class="content-card">
                <div class="card-header">
                    <div class="flex items-center justify-between">
                        <h2 class="card-title"><i class="fas fa-bolt ml-2"></i>كاءة الطاقة</h2>
                        <button class="btn-primary" onclick="Sustainability.showEnergyEfficiencyForm()">
                            <i class="fas fa-plus ml-2"></i>إضافة قياس
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    <p class="text-gray-700 mb-4">
                        <i class="fas fa-info-circle ml-2 text-yellow-600"></i>
                        مراقبة كفاءة الطاقة في خطوط الإنتاج والمرافق يساعد في تقليل استهلاك الطاقة والتكاليف.
                    </p>
                    ${energyData.length === 0 ? `
                        <div class="empty-state">
                            <i class="fas fa-bolt text-4xl text-yellow-400 mb-4"></i>
                            <p class="text-gray-500">لا توجد بيانات لكفاءة الطاقة. ابدأ بإضافة قياسات جديدة.</p>
                        </div>
                    ` : `
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>التاريخ</th>
                                    <th>القسم/المنطقة</th>
                                    <th>استهلاك الطاقة (كيلووات)</th>
                                    <th>الكاءة (%)</th>
                                    <th>الإجراءات</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${energyData.map(record => `
                                    <tr>
                                        <td>${Utils.formatDate(record.date)}</td>
                                        <td>${Utils.escapeHTML(record.department || '')}</td>
                                        <td>${parseFloat(record.energyConsumption || 0).toFixed(2)}</td>
                                        <td><span class="badge badge-${parseFloat(record.efficiencyPercentage) >= 80 ? 'success' : parseFloat(record.efficiencyPercentage) >= 60 ? 'warning' : 'danger'}">${parseFloat(record.efficiencyPercentage || 0).toFixed(1)}%</span></td>
                                            <td>
                                                <button onclick="Sustainability.viewEnergyEfficiency('${record.id}')" class="btn-icon btn-icon-info"><i class="fas fa-eye"></i></button>
                                                <button onclick="Sustainability.editEnergyEfficiency('${record.id}')" class="btn-icon btn-icon-primary"><i class="fas fa-edit"></i></button>
                                                <button onclick="Sustainability.deleteEnergyEfficiency('${record.id}')" class="btn-icon btn-icon-danger"><i class="fas fa-trash"></i></button>
                                            </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    `}
                </div>
            </div>
        `;
    },

    async renderWaterManagementTab() {
        const waterData = AppState.appData.waterManagement || [];
        return `
            <div class="content-card">
                <div class="card-header">
                    <div class="flex items-center justify-between">
                        <h2 class="card-title"><i class="fas fa-tint ml-2"></i>إدارة المياه</h2>
                        <button class="btn-primary" onclick="Sustainability.showWaterManagementForm()">
                            <i class="fas fa-plus ml-2"></i>إضافة سجل
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    <p class="text-gray-700 mb-4">
                        <i class="fas fa-info-circle ml-2 text-blue-600"></i>
                        إدارة المياه في مصنع الصناعات الغذائية تشمل مراقبة الاستهلاك، إعادة التدوير، ومعالجة المياه العادمة.
                    </p>
                    ${waterData.length === 0 ? `
                        <div class="empty-state">
                            <i class="fas fa-tint text-4xl text-blue-400 mb-4"></i>
                            <p class="text-gray-500">لا توجد سجلات لإدارة المياه. ابدأ بإضافة سجلات جديدة.</p>
                        </div>
                    ` : `
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>التاريخ</th>
                                    <th>نوع الاستخدام</th>
                                    <th>الكمية (م³)</th>
                                    <th>مصدر الماء</th>
                                    <th>الإجراءات</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${waterData.map(record => `
                                    <tr>
                                        <td>${Utils.formatDate(record.date)}</td>
                                        <td>${Utils.escapeHTML(record.usageType || '')}</td>
                                        <td>${parseFloat(record.quantity || 0).toFixed(2)}</td>
                                        <td>${Utils.escapeHTML(record.waterSource || '')}</td>
                                            <td>
                                                <button onclick="Sustainability.viewWaterManagement('${record.id}')" class="btn-icon btn-icon-info"><i class="fas fa-eye"></i></button>
                                                <button onclick="Sustainability.editWaterManagement('${record.id}')" class="btn-icon btn-icon-primary"><i class="fas fa-edit"></i></button>
                                                <button onclick="Sustainability.deleteWaterManagement('${record.id}')" class="btn-icon btn-icon-danger"><i class="fas fa-trash"></i></button>
                                            </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    `}
                </div>
            </div>
        `;
    },

    async renderRecyclingTab() {
        const recyclingData = AppState.appData.recyclingPrograms || [];
        return `
            <div class="content-card">
                <div class="card-header">
                    <div class="flex items-center justify-between">
                        <h2 class="card-title"><i class="fas fa-recycle ml-2"></i>برامج إعادة التدوير</h2>
                        <button class="btn-primary" onclick="Sustainability.showRecyclingForm()">
                            <i class="fas fa-plus ml-2"></i>إضاة برنامج
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    <p class="text-gray-700 mb-4">
                        <i class="fas fa-info-circle ml-2 text-purple-600"></i>
                        برامج إعادة التدوير تشمل تدوير المواد الخام، النفايات القابلة لإعادة التدوير، والتقليل من الهدر في الإنتاج.
                    </p>
                    ${recyclingData.length === 0 ? `
                        <div class="empty-state">
                            <i class="fas fa-recycle text-4xl text-purple-400 mb-4"></i>
                            <p class="text-gray-500">لا توجد برامج إعادة تدوير. ابدأ بإضافة برامج جديدة.</p>
                        </div>
                    ` : `
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>اسم البرنامج</th>
                                    <th>نوع المواد</th>
                                    <th>نسبة التدوير (%)</th>
                                    <th>الحالة</th>
                                    <th>الإجراءات</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${recyclingData.map(record => `
                                    <tr>
                                        <td>${Utils.escapeHTML(record.programName || '')}</td>
                                        <td>${Utils.escapeHTML(record.materialType || '')}</td>
                                        <td><span class="badge badge-${parseFloat(record.recyclingRate) >= 50 ? 'success' : 'warning'}">${parseFloat(record.recyclingRate || 0).toFixed(1)}%</span></td>
                                        <td><span class="badge badge-${record.status === 'نشط' ? 'success' : 'info'}">${record.status || ''}</span></td>
                                            <td>
                                                <button onclick="Sustainability.viewRecycling('${record.id}')" class="btn-icon btn-icon-info"><i class="fas fa-eye"></i></button>
                                                <button onclick="Sustainability.editRecycling('${record.id}')" class="btn-icon btn-icon-primary"><i class="fas fa-edit"></i></button>
                                                <button onclick="Sustainability.deleteRecycling('${record.id}')" class="btn-icon btn-icon-danger"><i class="fas fa-trash"></i></button>
                                            </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    `}
                </div>
            </div>
        `;
    },

    async showCarbonFootprintForm(data = null) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">${data ? 'تعديل قياس البصمة الكربونية' : 'إضافة قياس البصمة الكربونية'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="carbon-footprint-form" class="space-y-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">التاريخ *</label>
                            <input type="date" id="carbon-date" required class="form-input" 
                                value="${data?.date ? new Date(data.date).toISOString().slice(0, 10) : ''}">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">المصدر *</label>
                            <select id="carbon-source" required class="form-input">
                                <option value="">اختر المصدر</option>
                                <option value="استهلاك الطاقة" ${data?.source === 'استهلاك الطاقة' ? 'selected' : ''}>استهلاك الطاقة</option>
                                <option value="النقل والمواصلات" ${data?.source === 'النقل والمواصلات' ? 'selected' : ''}>النقل والمواصلات</option>
                                <option value="العمليات الصناعية" ${data?.source === 'العمليات الصناعية' ? 'selected' : ''}>العمليات الصناعية</option>
                                <option value="إدارة النفايات" ${data?.source === 'إدارة النفايات' ? 'selected' : ''}>إدارة النفايات</option>
                                <option value="أخرى" ${data?.source === 'أخرى' ? 'selected' : ''}>أخرى</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">كمية CO2 (طن) *</label>
                            <input type="number" id="carbon-co2" required step="0.01" class="form-input" 
                                value="${data?.co2Equivalent || ''}" placeholder="0.00">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الوصف</label>
                            <textarea id="carbon-description" class="form-input" rows="3" 
                                placeholder="وصف تفصيلي">${Utils.escapeHTML(data?.description || '')}</textarea>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                    <button type="button" id="save-carbon-btn" class="btn-primary">حفظ</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const saveBtn = modal.querySelector('#save-carbon-btn');
        saveBtn.addEventListener('click', () => this.handleCarbonFootprintSubmit(data?.id, modal));

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async handleCarbonFootprintSubmit(editId = null, modal) {
        const formData = {
            id: editId || Utils.generateId('CARBON'),
            date: new Date(document.getElementById('carbon-date').value).toISOString(),
            source: document.getElementById('carbon-source').value,
            co2Equivalent: parseFloat(document.getElementById('carbon-co2').value),
            description: document.getElementById('carbon-description').value.trim(),
            createdAt: editId ? AppState.appData.carbonFootprint.find(c => c.id === editId)?.createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        if (!AppState.appData.carbonFootprint) {
            AppState.appData.carbonFootprint = [];
        }

        Loading.show();
        try {
            if (editId) {
                const index = AppState.appData.carbonFootprint.findIndex(c => c.id === editId);
                if (index !== -1) AppState.appData.carbonFootprint[index] = formData;
                Notification.success('تم تحديث القياس بنجاح');
            } else {
                AppState.appData.carbonFootprint.push(formData);
                Notification.success('تم إضاة القياس بنجاح');
            }

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            await GoogleIntegration.autoSave('CarbonFootprint', AppState.appData.carbonFootprint);

            Loading.hide();
            modal.remove();
            this.load();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async viewCarbonFootprint(id) {
        const record = AppState.appData.carbonFootprint.find(c => c.id === id);
        if (!record) {
            Notification.error('القياس غير موجود');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">تاصيل البصمة الكربونية</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-3">
                        <div><strong>التاريخ:</strong> ${Utils.formatDate(record.date)}</div>
                        <div><strong>المصدر:</strong> ${Utils.escapeHTML(record.source)}</div>
                        <div><strong>كمية CO2:</strong> ${parseFloat(record.co2Equivalent || 0).toFixed(2)} طن</div>
                        <div><strong>الوص:</strong> ${Utils.escapeHTML(record.description || '-')}</div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button type="button" class="btn-primary" onclick="Sustainability.editCarbonFootprint('${record.id}'); this.closest('.modal-overlay').remove();">تعديل</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async editCarbonFootprint(id) {
        const record = AppState.appData.carbonFootprint.find(c => c.id === id);
        if (!record) {
            Notification.error('القياس غير موجود');
            return;
        }
        this.showCarbonFootprintForm(record);
    },

    async deleteCarbonFootprint(id) {
        if (!confirm('هل أنت متأكد من حذ هذا القياس؟')) return;

        Loading.show();
        try {
            AppState.appData.carbonFootprint = AppState.appData.carbonFootprint.filter(c => c.id !== id);
            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            await GoogleIntegration.autoSave('CarbonFootprint', AppState.appData.carbonFootprint);
            Notification.success('تم حذف القياس بنجاح');
            this.load();
        } catch (error) {
            Notification.error('حدث خطأ: ' + error.message);
        } finally {
            Loading.hide();
        }
    },

    async showWasteManagementForm(data = null) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">${data ? 'تعديل سجل النفايات' : 'إضاة سجل النفايات'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="waste-management-form" class="space-y-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">التاريخ *</label>
                            <input type="date" id="waste-date" required class="form-input" 
                                value="${data?.date ? new Date(data.date).toISOString().slice(0, 10) : ''}">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">نوع الناية *</label>
                            <select id="waste-type" required class="form-input">
                                <option value="">اختر النوع</option>
                                <option value="نايات عضوية" ${data?.wasteType === 'نايات عضوية' ? 'selected' : ''}>نايات عضوية</option>
                                <option value="بلاستيك" ${data?.wasteType === 'بلاستيك' ? 'selected' : ''}>بلاستيك</option>
                                <option value="زجاج" ${data?.wasteType === 'زجاج' ? 'selected' : ''}>زجاج</option>
                                <option value="ورق" ${data?.wasteType === 'ورق' ? 'selected' : ''}>ورق</option>
                                <option value="معدن" ${data?.wasteType === 'معدن' ? 'selected' : ''}>معدن</option>
                                <option value="أخرى" ${data?.wasteType === 'أخرى' ? 'selected' : ''}>أخرى</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الكمية (كجم) *</label>
                            <input type="number" id="waste-quantity" required step="0.01" class="form-input" 
                                value="${data?.quantity || ''}" placeholder="0.00">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">طريقة المعالجة *</label>
                            <select id="waste-disposal" required class="form-input">
                                <option value="">اختر الطريقة</option>
                                <option value="إعادة التدوير" ${data?.disposalMethod === 'إعادة التدوير' ? 'selected' : ''}>إعادة التدوير</option>
                                <option value="التحويل إلى سماد" ${data?.disposalMethod === 'التحويل إلى سماد' ? 'selected' : ''}>التحويل إلى سماد</option>
                                <option value="الحرق" ${data?.disposalMethod === 'الحرق' ? 'selected' : ''}>الحرق</option>
                                <option value="الطمر الصحي" ${data?.disposalMethod === 'الطمر الصحي' ? 'selected' : ''}>الطمر الصحي</option>
                                <option value="أخرى" ${data?.disposalMethod === 'أخرى' ? 'selected' : ''}>أخرى</option>
                            </select>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                    <button type="button" id="save-waste-btn" class="btn-primary">حظ</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const saveBtn = modal.querySelector('#save-waste-btn');
        saveBtn.addEventListener('click', () => this.handleWasteManagementSubmit(data?.id, modal));

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async handleWasteManagementSubmit(editId = null, modal) {
        const formData = {
            id: editId || Utils.generateId('WASTE'),
            date: new Date(document.getElementById('waste-date').value).toISOString(),
            wasteType: document.getElementById('waste-type').value,
            quantity: parseFloat(document.getElementById('waste-quantity').value),
            disposalMethod: document.getElementById('waste-disposal').value,
            createdAt: editId ? AppState.appData.wasteManagement.find(w => w.id === editId)?.createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        if (!AppState.appData.wasteManagement) {
            AppState.appData.wasteManagement = [];
        }

        Loading.show();
        try {
            if (editId) {
                const index = AppState.appData.wasteManagement.findIndex(w => w.id === editId);
                if (index !== -1) AppState.appData.wasteManagement[index] = formData;
                Notification.success('تم تحديث السجل بنجاح');
            } else {
                AppState.appData.wasteManagement.push(formData);
                Notification.success('تم إضافة السجل بنجاح');
            }

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            await GoogleIntegration.autoSave('WasteManagement', AppState.appData.wasteManagement);

            Loading.hide();
            modal.remove();
            this.load();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async viewWasteManagement(id) {
        const record = AppState.appData.wasteManagement.find(w => w.id === id);
        if (!record) {
            Notification.error('السجل غير موجود');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل إدارة النفايات</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-3">
                        <div><strong>التاريخ:</strong> ${Utils.formatDate(record.date)}</div>
                        <div><strong>نوع النفاية:</strong> ${Utils.escapeHTML(record.wasteType)}</div>
                        <div><strong>الكمية:</strong> ${parseFloat(record.quantity || 0).toFixed(2)} كجم</div>
                        <div><strong>طريقة المعالجة:</strong> ${Utils.escapeHTML(record.disposalMethod)}</div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button type="button" class="btn-primary" onclick="Sustainability.editWasteManagement('${record.id}'); this.closest('.modal-overlay').remove();">تعديل</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async editWasteManagement(id) {
        const record = AppState.appData.wasteManagement.find(w => w.id === id);
        if (!record) {
            Notification.error('السجل غير موجود');
            return;
        }
        this.showWasteManagementForm(record);
    },

    async deleteWasteManagement(id) {
        if (!confirm('هل أنت متأكد من حذف هذا السجل؟')) return;

        Loading.show();
        try {
            AppState.appData.wasteManagement = AppState.appData.wasteManagement.filter(w => w.id !== id);
            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            await GoogleIntegration.autoSave('WasteManagement', AppState.appData.wasteManagement);
            Notification.success('تم حذف السجل بنجاح');
            this.load();
        } catch (error) {
            Notification.error('حدث خطأ: ' + error.message);
        } finally {
            Loading.hide();
        }
    },

    async showEnergyEfficiencyForm(data = null) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">${data ? 'تعديل قياس كفاءة الطاقة' : 'إضافة قياس كفاءة الطاقة'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="energy-efficiency-form" class="space-y-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">التاريخ *</label>
                            <input type="date" id="energy-date" required class="form-input" 
                                value="${data?.date ? new Date(data.date).toISOString().slice(0, 10) : ''}">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">القسم/المنطقة *</label>
                            <input type="text" id="energy-department" required class="form-input" 
                                value="${Utils.escapeHTML(data?.department || '')}" placeholder="مثال: خط الإنتاج 1">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">استهلاك الطاقة (كيلووات) *</label>
                            <input type="number" id="energy-consumption" required step="0.01" class="form-input" 
                                value="${data?.energyConsumption || ''}" placeholder="0.00">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الكفاءة (%) *</label>
                            <input type="number" id="energy-efficiency" required step="0.1" min="0" max="100" class="form-input" 
                                value="${data?.efficiencyPercentage || ''}" placeholder="0.0">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">ملاحظات</label>
                            <textarea id="energy-notes" class="form-input" rows="3" 
                                placeholder="ملاحظات إضافية">${Utils.escapeHTML(data?.notes || '')}</textarea>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                    <button type="button" id="save-energy-btn" class="btn-primary">حفظ</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const saveBtn = modal.querySelector('#save-energy-btn');
        saveBtn.addEventListener('click', () => this.handleEnergyEfficiencySubmit(data?.id, modal));

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async handleEnergyEfficiencySubmit(editId = null, modal) {
        const formData = {
            id: editId || Utils.generateId('ENERGY'),
            date: new Date(document.getElementById('energy-date').value).toISOString(),
            department: document.getElementById('energy-department').value.trim(),
            energyConsumption: parseFloat(document.getElementById('energy-consumption').value),
            efficiencyPercentage: parseFloat(document.getElementById('energy-efficiency').value),
            notes: document.getElementById('energy-notes').value.trim(),
            createdAt: editId ? AppState.appData.energyEfficiency.find(e => e.id === editId)?.createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        if (!AppState.appData.energyEfficiency) {
            AppState.appData.energyEfficiency = [];
        }

        Loading.show();
        try {
            if (editId) {
                const index = AppState.appData.energyEfficiency.findIndex(e => e.id === editId);
                if (index !== -1) AppState.appData.energyEfficiency[index] = formData;
                Notification.success('تم تحديث القياس بنجاح');
            } else {
                AppState.appData.energyEfficiency.push(formData);
                Notification.success('تم إضافة القياس بنجاح');
            }

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            await GoogleIntegration.autoSave('EnergyEfficiency', AppState.appData.energyEfficiency);

            Loading.hide();
            modal.remove();
            this.load();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async viewEnergyEfficiency(id) {
        const record = AppState.appData.energyEfficiency.find(e => e.id === id);
        if (!record) {
            Notification.error('القياس غير موجود');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل كفاءة الطاقة</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-3">
                        <div><strong>التاريخ:</strong> ${Utils.formatDate(record.date)}</div>
                        <div><strong>القسم/المنطقة:</strong> ${Utils.escapeHTML(record.department)}</div>
                        <div><strong>استهلاك الطاقة:</strong> ${parseFloat(record.energyConsumption || 0).toFixed(2)} كيلووات</div>
                        <div><strong>الكفاءة:</strong> ${parseFloat(record.efficiencyPercentage || 0).toFixed(1)}%</div>
                        ${record.notes ? `<div><strong>ملاحظات:</strong> ${Utils.escapeHTML(record.notes)}</div>` : ''}
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button type="button" class="btn-primary" onclick="Sustainability.editEnergyEfficiency('${record.id}'); this.closest('.modal-overlay').remove();">تعديل</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async editEnergyEfficiency(id) {
        const record = AppState.appData.energyEfficiency.find(e => e.id === id);
        if (!record) {
            Notification.error('القياس غير موجود');
            return;
        }
        this.showEnergyEfficiencyForm(record);
    },

    async deleteEnergyEfficiency(id) {
        if (!confirm('هل أنت متأكد من حذف هذا القياس؟')) return;

        Loading.show();
        try {
            AppState.appData.energyEfficiency = AppState.appData.energyEfficiency.filter(e => e.id !== id);
            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            await GoogleIntegration.autoSave('EnergyEfficiency', AppState.appData.energyEfficiency);
            Notification.success('تم حذ القياس بنجاح');
            this.load();
        } catch (error) {
            Notification.error('حدث خطأ: ' + error.message);
        } finally {
            Loading.hide();
        }
    },

    async showWaterManagementForm(data = null) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">${data ? 'تعديل سجل المياه' : 'إضافة سجل المياه'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="water-management-form" class="space-y-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">التاريخ *</label>
                            <input type="date" id="water-date" required class="form-input" 
                                value="${data?.date ? new Date(data.date).toISOString().slice(0, 10) : ''}">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">نوع الاستخدام *</label>
                            <select id="water-usage-type" required class="form-input">
                                <option value="">اختر النوع</option>
                                <option value="الإنتاج" ${data?.usageType === 'الإنتاج' ? 'selected' : ''}>الإنتاج</option>
                                <option value="التنظي" ${data?.usageType === 'التنظيف' ? 'selected' : ''}>التنظيف</option>
                                <option value="التبريد" ${data?.usageType === 'التبريد' ? 'selected' : ''}>التبريد</option>
                                <option value="الاستخدام العام" ${data?.usageType === 'الاستخدام العام' ? 'selected' : ''}>الاستخدام العام</option>
                                <option value="إعادة التدوير" ${data?.usageType === 'إعادة التدوير' ? 'selected' : ''}>إعادة التدوير</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الكمية (م³) *</label>
                            <input type="number" id="water-quantity" required step="0.01" class="form-input" 
                                value="${data?.quantity || ''}" placeholder="0.00">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">مصدر الماء *</label>
                            <select id="water-source" required class="form-input">
                                <option value="">اختر المصدر</option>
                                <option value="الشبكة العامة" ${data?.waterSource === 'الشبكة العامة' ? 'selected' : ''}>الشبكة العامة</option>
                                <option value="الآبار" ${data?.waterSource === 'الآبار' ? 'selected' : ''}>الآبار</option>
                                <option value="إعادة التدوير" ${data?.waterSource === 'إعادة التدوير' ? 'selected' : ''}>إعادة التدوير</option>
                                <option value="أخرى" ${data?.waterSource === 'أخرى' ? 'selected' : ''}>أخرى</option>
                            </select>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                    <button type="button" id="save-water-btn" class="btn-primary">حفظ</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const saveBtn = modal.querySelector('#save-water-btn');
        saveBtn.addEventListener('click', () => this.handleWaterManagementSubmit(data?.id, modal));

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async handleWaterManagementSubmit(editId = null, modal) {
        const formData = {
            id: editId || Utils.generateId('WATER'),
            date: new Date(document.getElementById('water-date').value).toISOString(),
            usageType: document.getElementById('water-usage-type').value,
            quantity: parseFloat(document.getElementById('water-quantity').value),
            waterSource: document.getElementById('water-source').value,
            createdAt: editId ? AppState.appData.waterManagement.find(w => w.id === editId)?.createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        if (!AppState.appData.waterManagement) {
            AppState.appData.waterManagement = [];
        }

        Loading.show();
        try {
            if (editId) {
                const index = AppState.appData.waterManagement.findIndex(w => w.id === editId);
                if (index !== -1) AppState.appData.waterManagement[index] = formData;
                Notification.success('تم تحديث السجل بنجاح');
            } else {
                AppState.appData.waterManagement.push(formData);
                Notification.success('تم إضافة السجل بنجاح');
            }

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            await GoogleIntegration.autoSave('WaterManagement', AppState.appData.waterManagement);

            Loading.hide();
            modal.remove();
            this.load();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async viewWaterManagement(id) {
        const record = AppState.appData.waterManagement.find(w => w.id === id);
        if (!record) {
            Notification.error('السجل غير موجود');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل إدارة المياه</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-3">
                        <div><strong>التاريخ:</strong> ${Utils.formatDate(record.date)}</div>
                        <div><strong>نوع الاستخدام:</strong> ${Utils.escapeHTML(record.usageType)}</div>
                        <div><strong>الكمية:</strong> ${parseFloat(record.quantity || 0).toFixed(2)} م³</div>
                        <div><strong>مصدر الماء:</strong> ${Utils.escapeHTML(record.waterSource)}</div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button type="button" class="btn-primary" onclick="Sustainability.editWaterManagement('${record.id}'); this.closest('.modal-overlay').remove();">تعديل</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async editWaterManagement(id) {
        const record = AppState.appData.waterManagement.find(w => w.id === id);
        if (!record) {
            Notification.error('السجل غير موجود');
            return;
        }
        this.showWaterManagementForm(record);
    },

    async deleteWaterManagement(id) {
        if (!confirm('هل أنت متأكد من حذف هذا السجل؟')) return;

        Loading.show();
        try {
            AppState.appData.waterManagement = AppState.appData.waterManagement.filter(w => w.id !== id);
            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            await GoogleIntegration.autoSave('WaterManagement', AppState.appData.waterManagement);
            Notification.success('تم حذف السجل بنجاح');
            this.load();
        } catch (error) {
            Notification.error('حدث خطأ: ' + error.message);
        } finally {
            Loading.hide();
        }
    },

    async showRecyclingForm(data = null) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">${data ? 'تعديل برنامج إعادة التدوير' : 'إضافة برنامج إعادة التدوير'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="recycling-form" class="space-y-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">اسم البرنامج *</label>
                            <input type="text" id="recycling-name" required class="form-input" 
                                value="${Utils.escapeHTML(data?.programName || '')}" placeholder="مثال: برنامج تدوير البلاستيك">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">نوع المواد *</label>
                            <select id="recycling-material" required class="form-input">
                                <option value="">اختر النوع</option>
                                <option value="بلاستيك" ${data?.materialType === 'بلاستيك' ? 'selected' : ''}>بلاستيك</option>
                                <option value="ورق" ${data?.materialType === 'ورق' ? 'selected' : ''}>ورق</option>
                                <option value="زجاج" ${data?.materialType === 'زجاج' ? 'selected' : ''}>زجاج</option>
                                <option value="معدن" ${data?.materialType === 'معدن' ? 'selected' : ''}>معدن</option>
                                <option value="نفايات عضوية" ${data?.materialType === 'نفايات عضوية' ? 'selected' : ''}>نفايات عضوية</option>
                                <option value="أخرى" ${data?.materialType === 'أخرى' ? 'selected' : ''}>أخرى</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">نسبة التدوير (%) *</label>
                            <input type="number" id="recycling-rate" required step="0.1" min="0" max="100" class="form-input" 
                                value="${data?.recyclingRate || ''}" placeholder="0.0">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الحالة *</label>
                            <select id="recycling-status" required class="form-input">
                                <option value="نشط" ${data?.status === 'نشط' ? 'selected' : ''}>نشط</option>
                                <option value="متوق" ${data?.status === 'متوقف' ? 'selected' : ''}>متوقف</option>
                                <option value="قيد التطوير" ${data?.status === 'قيد التطوير' ? 'selected' : ''}>قيد التطوير</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الوصف</label>
                            <textarea id="recycling-description" class="form-input" rows="3" 
                                placeholder="وصف تفصيلي للبرنامج">${Utils.escapeHTML(data?.description || '')}</textarea>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                    <button type="button" id="save-recycling-btn" class="btn-primary">حفظ</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const saveBtn = modal.querySelector('#save-recycling-btn');
        saveBtn.addEventListener('click', () => this.handleRecyclingSubmit(data?.id, modal));

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async handleRecyclingSubmit(editId = null, modal) {
        const formData = {
            id: editId || Utils.generateId('RECYCLE'),
            programName: document.getElementById('recycling-name').value.trim(),
            materialType: document.getElementById('recycling-material').value,
            recyclingRate: parseFloat(document.getElementById('recycling-rate').value),
            status: document.getElementById('recycling-status').value,
            description: document.getElementById('recycling-description').value.trim(),
            createdAt: editId ? AppState.appData.recyclingPrograms.find(r => r.id === editId)?.createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        if (!AppState.appData.recyclingPrograms) {
            AppState.appData.recyclingPrograms = [];
        }

        Loading.show();
        try {
            if (editId) {
                const index = AppState.appData.recyclingPrograms.findIndex(r => r.id === editId);
                if (index !== -1) AppState.appData.recyclingPrograms[index] = formData;
                Notification.success('تم تحديث البرنامج بنجاح');
            } else {
                AppState.appData.recyclingPrograms.push(formData);
                Notification.success('تم إضافة البرنامج بنجاح');
            }

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            await GoogleIntegration.autoSave('RecyclingPrograms', AppState.appData.recyclingPrograms);

            Loading.hide();
            modal.remove();
            this.load();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async viewRecycling(id) {
        const record = AppState.appData.recyclingPrograms.find(r => r.id === id);
        if (!record) {
            Notification.error('البرنامج غير موجود');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل برنامج إعادة التدوير</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-3">
                        <div><strong>اسم البرنامج:</strong> ${Utils.escapeHTML(record.programName)}</div>
                        <div><strong>نوع المواد:</strong> ${Utils.escapeHTML(record.materialType)}</div>
                        <div><strong>نسبة التدوير:</strong> ${parseFloat(record.recyclingRate || 0).toFixed(1)}%</div>
                        <div><strong>الحالة:</strong> <span class="badge badge-${record.status === 'نشط' ? 'success' : 'info'}">${record.status}</span></div>
                        ${record.description ? `<div><strong>الوصف:</strong> ${Utils.escapeHTML(record.description)}</div>` : ''}
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button type="button" class="btn-primary" onclick="Sustainability.editRecycling('${record.id}'); this.closest('.modal-overlay').remove();">تعديل</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async editRecycling(id) {
        const record = AppState.appData.recyclingPrograms.find(r => r.id === id);
        if (!record) {
            Notification.error('البرنامج غير موجود');
            return;
        }
        this.showRecyclingForm(record);
    },

    async deleteRecycling(id) {
        if (!confirm('هل أنت متأكد من حذف هذا البرنامج؟')) return;

        Loading.show();
        try {
            AppState.appData.recyclingPrograms = AppState.appData.recyclingPrograms.filter(r => r.id !== id);
            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            await GoogleIntegration.autoSave('RecyclingPrograms', AppState.appData.recyclingPrograms);
            Notification.success('تم حذف البرنامج بنجاح');
            this.load();
        } catch (error) {
            Notification.error('حدث خطأ: ' + error.message);
        } finally {
            Loading.hide();
        }
    },

    async showInitiativeForm(data = null) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">${data ? 'تعديل مبادرة' : 'إضافة مبادرة استدامة جديدة'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="sustainability-initiative-form" class="space-y-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">اسم المبادرة *</label>
                            <input type="text" id="initiative-name" required class="form-input" 
                                value="${Utils.escapeHTML(data?.name || '')}" placeholder="مثال: برنامج إعادة تدوير المياه">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الوصف *</label>
                            <textarea id="initiative-description" required class="form-input" rows="4" 
                                placeholder="وصف تفصيلي للمبادرة">${Utils.escapeHTML(data?.description || '')}</textarea>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">تاريخ البدء *</label>
                            <input type="date" id="initiative-start-date" required class="form-input" 
                                value="${data?.startDate ? new Date(data.startDate).toISOString().slice(0, 10) : ''}">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الحالة *</label>
                            <select id="initiative-status" required class="form-input">
                                <option value="قيد التنفيذ" ${data?.status === 'قيد التنفيذ' ? 'selected' : ''}>قيد التنفيذ</option>
                                <option value="مكتملة" ${data?.status === 'مكتملة' ? 'selected' : ''}>مكتملة</option>
                                <option value="مخطط لها" ${data?.status === 'مخطط لها' ? 'selected' : ''}>مخطط لها</option>
                            </select>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                    <button type="button" id="save-initiative-btn" class="btn-primary">حفظ</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const saveBtn = modal.querySelector('#save-initiative-btn');
        saveBtn.addEventListener('click', () => this.handleSubmit(data?.id, modal));

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async handleSubmit(editId = null, modal) {
        const formData = {
            id: editId || Utils.generateId('SUSTAIN'),
            name: document.getElementById('initiative-name').value.trim(),
            description: document.getElementById('initiative-description').value.trim(),
            startDate: new Date(document.getElementById('initiative-start-date').value).toISOString(),
            status: document.getElementById('initiative-status').value,
            createdAt: editId ? AppState.appData.sustainability.find(s => s.id === editId)?.createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        if (!AppState.appData.sustainability) {
            AppState.appData.sustainability = [];
        }

        Loading.show();
        try {
            if (editId) {
                const index = AppState.appData.sustainability.findIndex(s => s.id === editId);
                if (index !== -1) AppState.appData.sustainability[index] = formData;
                Notification.success('تم تحديث المبادرة بنجاح');
            } else {
                AppState.appData.sustainability.push(formData);
                Notification.success('تم إضافة المبادرة بنجاح');
            }

            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            await GoogleIntegration.autoSave('Sustainability', AppState.appData.sustainability);

            Loading.hide();
            modal.remove();
            this.load();
        } catch (error) {
            Loading.hide();
            Notification.error('حدث خطأ: ' + error.message);
        }
    },

    async viewInitiative(id) {
        const init = AppState.appData.sustainability.find(s => s.id === id);
        if (!init) {
            Notification.error('المبادرة غير موجودة');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2 class="modal-title">تفاصيل المبادرة</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-3">
                        <div><strong>اسم المبادرة:</strong> ${Utils.escapeHTML(init.name)}</div>
                        <div><strong>الوصف:</strong> ${Utils.escapeHTML(init.description)}</div>
                        <div><strong>تاريخ البدء:</strong> ${Utils.formatDate(init.startDate)}</div>
                        <div><strong>الحالة:</strong> <span class="badge badge-${init.status === 'مكتملة' ? 'success' : init.status === 'قيد التنفيذ' ? 'warning' : 'info'}">${init.status}</span></div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async editInitiative(id) {
        const init = AppState.appData.sustainability.find(s => s.id === id);
        if (!init) {
            Notification.error('المبادرة غير موجودة');
            return;
        }
        this.showInitiativeForm(init);
    },

    async deleteInitiative(id) {
        if (!confirm('هل أنت متأكد من حذف هذه المبادرة؟')) return;

        Loading.show();
        try {
            AppState.appData.sustainability = AppState.appData.sustainability.filter(s => s.id !== id);
            // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }
            await GoogleIntegration.autoSave('Sustainability', AppState.appData.sustainability);
            Notification.success('تم حذف المبادرة بنجاح');
            this.load();
        } catch (error) {
            Notification.error('حدث خطأ: ' + error.message);
        } finally {
            Loading.hide();
        }
    }
};

// ===== Relations Module (ربط الوحدات ببعضها) =====
// Export module to global scope
if (typeof window !== 'undefined') {
    window.Sustainability = Sustainability;
}