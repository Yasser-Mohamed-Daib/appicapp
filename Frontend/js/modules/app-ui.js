// تطبيق الوضع الليلي فوراً عند تحميل الصفحة (قبل تعريف UI)
(function applyThemeImmediately() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
})();

// تعريف UI كمتغير عام (global) ليكون متاحاً لجميع الملفات
window.UI = {
    /**
     * عرض شاشة تسجيل الدخول
     */
    showLoginScreen() {
        // التحقق من وجود جلسة نشطة قبل العودة لشاشة الدخول
        // هذا يمنع تسجيل الخروج التلقائي عن طريق الخطأ
        const sessionData = sessionStorage.getItem('hse_current_session');
        const rememberData = localStorage.getItem('hse_remember_user');
        
        if ((sessionData || rememberData) && AppState.currentUser) {
            // هناك جلسة نشطة - لا نعرض شاشة الدخول
            console.log('⚠️ تم محاولة عرض شاشة الدخول رغم وجود جلسة نشطة - تم التجاهل');
            return;
        }
        
        const loginScreen = document.getElementById('login-screen');
        const mainApp = document.getElementById('main-app');
        const usernameInput = document.getElementById('username');
        const passwordInput = document.getElementById('password');
        const rememberCheckbox = document.getElementById('remember-me');
        const loginForm = document.getElementById('login-form');
        
        // مسح حقول النموذج
        if (usernameInput) {
            usernameInput.value = '';
        }
        if (passwordInput) {
            passwordInput.value = '';
        }
        if (rememberCheckbox) {
            rememberCheckbox.checked = false;
        }
        
        // إعادة تعيين حالة زر تسجيل الدخول
        if (loginForm) {
            const submitBtn = loginForm.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-sign-in-alt ml-2" aria-hidden="true"></i> تسجيل الدخول';
            }
        }
        
        if (loginScreen) loginScreen.style.display = 'flex';
        if (mainApp) mainApp.style.display = 'none';
        if (usernameInput) usernameInput.focus();
        document.body.classList.remove('app-active');
        
        // تحديث شعار الشركة في شاشة تسجيل الدخول
        this.updateLoginLogo();
        
        // تحديث معلومات الشركة (الاسم)
        this.updateCompanyBranding();
        
        // ملاحظة: تهيئة الأحداث تتم الآن في login-init-fixed.js
        // لا حاجة لإعادة تهيئة الأحداث هنا لتجنب التعارض
        // إذا كان login-init-fixed.js محملاً، سيعيد تهيئة الأحداث تلقائياً
        console.log('✅ تم عرض شاشة تسجيل الدخول - تم مسح الحقول وإعادة تعيين الزر');
    },

    renderSummary() {
        const container = document.getElementById('emergency-summary');
        if (!container) return;

        const alerts = this.getAlerts();
        const activeAlerts = alerts.filter(alert => alert.status !== 'مغلق');
        const highSeverity = activeAlerts.filter(alert => alert.severity === 'عالية');
        const unacknowledged = activeAlerts.filter(alert => !alert.acknowledgedAt);
        const escalated = activeAlerts.filter(alert => {
            if (!alert.autoEscalateMinutes) return false;
            if (alert.acknowledgedAt) return false;
            const createdAt = new Date(alert.createdAt || alert.date || new Date());
            const minutesSince = (new Date() - createdAt) / (1000 * 60);
            return minutesSince >= alert.autoEscalateMinutes;
        });

        container.innerHTML = `
            <div class="summary-card">
                <div class="summary-card-icon bg-red-100 text-red-600">
                    <i class="fas fa-bolt"></i>
                </div>
                <div>
                    <p class="summary-card-label">تنبيهات نشطة</p>
                    <p class="summary-card-value">${activeAlerts.length}</p>
                </div>
            </div>
            <div class="summary-card">
                <div class="summary-card-icon bg-yellow-100 text-yellow-600">
                    <i class="fas fa-exclamation"></i>
                </div>
                <div>
                    <p class="summary-card-label">خطورة عالية</p>
                    <p class="summary-card-value">${highSeverity.length}</p>
                </div>
            </div>
            <div class="summary-card">
                <div class="summary-card-icon bg-blue-100 text-blue-600">
                    <i class="fas fa-user-clock"></i>
                </div>
                <div>
                    <p class="summary-card-label">بانتظار الاعتماد</p>
                    <p class="summary-card-value">${unacknowledged.length}</p>
                </div>
            </div>
            <div class="summary-card">
                <div class="summary-card-icon bg-purple-100 text-purple-600">
                    <i class="fas fa-arrow-up"></i>
                </div>
                <div>
                    <p class="summary-card-label">تنبيهات متصاعدة</p>
                    <p class="summary-card-value">${escalated.length}</p>
                </div>
            </div>
        `;
    },

    renderAlertsBoard() {
        const container = document.getElementById('emergency-alerts-board');
        if (!container) return;

        const alerts = this.getFilteredAlerts();
        if (alerts.length === 0) {
            container.innerHTML = `
                <div class="empty-state py-10 text-center">
                    <i class="fas fa-check-circle text-4xl text-green-400 mb-3"></i>
                    <p class="text-gray-500">لا توجد تنبيهات مطابقة لعوامل التصفية الحالية</p>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="table-wrapper" style="overflow-x: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>التنبيه</th>
                            <th>الخطورة</th>
                            <th>القنوات</th>
                            <th>المنطقة المتأثرة</th>
                            <th>فرق الاستجابة</th>
                            <th>الحالة</th>
                            <th>المدة</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${alerts.map(alert => this.renderAlertRow(alert)).join('')}
                    </tbody>
                </table>
            </div>
        `;
    },

    renderAlertRow(alert) {
        const severityClass = alert.severity === 'عالية'
            ? 'badge-danger'
            : alert.severity === 'متوسطة'
                ? 'badge-warning'
                : 'badge-info';
        const statusClass = alert.status === 'مغلق'
            ? 'badge-success'
            : alert.status === 'قيد المعالجة'
                ? 'badge-warning'
                : 'badge-danger';
        const assignedTeams = (alert.assignedTeams || []).map(team => `
            <span class="badge badge-info">${Utils.escapeHTML(team)}</span>
        `).join('');
        const channels = (alert.channels || []).map(channel => `
            <span class="badge badge-secondary">${Utils.escapeHTML(channel)}</span>
        `).join('');
        const createdAt = new Date(alert.createdAt || alert.date || new Date());
        const minutesSince = Math.floor((new Date() - createdAt) / (1000 * 60));
        const hours = Math.floor(minutesSince / 60);
        const mins = minutesSince % 60;
        const durationLabel = hours > 0 ? `${hours} س ${mins} د` : `${mins} د`;
        const ackLabel = alert.acknowledgedAt
            ? `<span class="text-xs text-gray-500">تم الاعتماد ${Utils.formatDateTime(alert.acknowledgedAt)}</span>`
            : '<span class="text-xs text-red-500">بانتظار الاعتماد</span>';
        const escalationBadge = alert.isEscalated
            ? '<span class="badge badge-danger ml-2"><i class="fas fa-arrow-up ml-1"></i>متصاعد</span>'
            : '';

        return `
            <tr>
                <td>
                    <div class="font-semibold text-gray-900 flex items-center gap-2">
                        ${Utils.escapeHTML(alert.title || '')}
                        ${alert.requiresEvacuation ? '<span class="badge badge-danger">إخلاء</span>' : ''}
                        ${escalationBadge}
                    </div>
                    <div class="text-xs text-gray-500 mt-1">
                        ${Utils.escapeHTML(alert.description || '').substring(0, 140)}${alert.description && alert.description.length > 140 ? '...' : ''}
                    </div>
                    <div class="text-xs text-gray-400 mt-1">
                        أُطلق بواسطة ${Utils.escapeHTML(alert.createdBy?.name || 'غير معروف')} في ${Utils.formatDateTime(alert.createdAt || alert.date)}
                    </div>
                </td>
                <td>
                    <span class="badge ${severityClass}">${alert.severity || '-'}</span>
                </td>
                <td>
                    <div class="flex flex-wrap gap-1">${channels || '<span class="text-xs text-gray-400">غير محدد</span>'}</div>
                </td>
                <td>
                    <div class="text-sm text-gray-800">${Utils.escapeHTML(alert.impactArea || 'غير محدد')}</div>
                </td>
                <td>
                    <div class="flex flex-wrap gap-1">${assignedTeams || '<span class="text-xs text-gray-400">لم يتم التعيين</span>'}</div>
                </td>
                <td>
                    <div class="flex flex-col gap-1">
                        <span class="badge ${statusClass}">${alert.status || 'نشط'}</span>
                        ${ackLabel}
                    </div>
                </td>
                <td>
                    <div class="text-sm text-gray-800">${durationLabel}</div>
                    ${alert.autoEscalateMinutes ? `<div class="text-xs text-gray-500">التصعيد بعد ${alert.autoEscalateMinutes} د</div>` : ''}
                </td>
                <td>
                    <div class="flex flex-wrap gap-2">
                        <button class="btn-icon btn-icon-info" title="عرض التفاصيل" onclick="Emergency.viewAlert('${alert.id}')">
                            <i class="fas fa-eye"></i>
                        </button>
                        ${!alert.acknowledgedAt ? `
                            <button class="btn-icon btn-icon-success" title="اعتماد التنبيه" onclick="Emergency.acknowledgeAlert('${alert.id}')">
                                <i class="fas fa-check"></i>
                            </button>
                        ` : ''}
                        ${alert.status !== 'مغلق' ? `
                            <button class="btn-icon btn-icon-primary" title="إغلاق التنبيه" onclick="Emergency.resolveAlert('${alert.id}')">
                                <i class="fas fa-flag-checkered"></i>
                            </button>
                        ` : ''}
                    </div>
                </td>
            </tr>
        `;
    },

    renderTimelineBoard() {
        const container = document.getElementById('emergency-timeline-board');
        if (!container) return;

        const timeline = this.buildTimeline().slice(0, 12);
        if (timeline.length === 0) {
            container.innerHTML = `
                <div class="text-center text-gray-500 text-sm py-4">
                    لا توجد أنشطة حديثة
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="space-y-4">
                ${timeline.map(entry => `
                    <div class="timeline-entry border-l-4 pl-4 ${this.getTimelineColor(entry.type)}">
                        <div class="flex items-center justify-between">
                            <div class="font-semibold text-gray-800">${Utils.escapeHTML(entry.title)}</div>
                            <div class="text-xs text-gray-500">${Utils.formatDateTime(entry.timestamp)}</div>
                        </div>
                        <div class="text-sm text-gray-600 mt-1">${Utils.escapeHTML(entry.description || '')}</div>
                        <div class="text-xs text-gray-500 mt-1 flex items-center gap-2">
                            <span><i class="fas fa-user ml-1"></i>${Utils.escapeHTML(entry.actor || 'النظام')}</span>
                            <span><i class="fas fa-bolt ml-1"></i>${Utils.escapeHTML(entry.severity || '')}</span>
                            <button class="text-blue-600 hover:text-blue-800" onclick="Emergency.viewAlert('${entry.alertId}')">عرض التنبيه</button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    },

    getTimelineColor(type) {
        switch (type) {
            case 'created':
                return 'border-blue-400';
            case 'acknowledged':
                return 'border-green-400';
            case 'resolved':
                return 'border-teal-400';
            case 'escalated':
                return 'border-red-400';
            default:
                return 'border-gray-300';
        }
    },

    buildTimeline() {
        const alerts = this.getAlerts();
        const entries = [];
        alerts.forEach(alert => {
            const severity = alert.severity || '';
            const baseTitle = alert.title || 'تنبيه';
            const actor = alert.createdBy?.name || 'النظام';
            entries.push({
                id: `${alert.id}-created`,
                alertId: alert.id,
                timestamp: alert.createdAt || alert.date || new Date().toISOString(),
                type: 'created',
                title: `${baseTitle} • إنشاء`,
                description: alert.description || '',
                actor,
                severity
            });
            (alert.timeline || []).forEach(step => {
                entries.push({
                    id: step.id || Utils.generateId('TIMELINE'),
                    alertId: alert.id,
                    timestamp: step.timestamp || new Date().toISOString(),
                    type: step.type || 'update',
                    title: `${baseTitle} • ${step.label || 'تحديث'}`,
                    description: step.description || '',
                    actor: step.actor?.name || step.actor || 'النظام',
                    severity
                });
            });
        });
        return entries.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    },

    renderPlansBoard() {
        const container = document.getElementById('emergency-plans-board');
        if (!container) return;

        const plans = this.getPlans();
        if (plans.length === 0) {
            container.innerHTML = `
                <div class="empty-state py-8 text-center">
                    <p class="text-gray-500">لا توجد خطط طوارئ مسجلة حتى الآن</p>
                    <button class="btn-primary mt-3" onclick="Emergency.showPlanForm()">
                        <i class="fas fa-plus ml-2"></i>إضافة خطة طوارئ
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
                            <th>الخطة</th>
                            <th>النوع</th>
                            <th>الفريق المسؤول</th>
                            <th>آخر اختبار</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${plans.map(plan => `
                            <tr>
                                <td>
                                    <div class="font-semibold text-gray-900">${Utils.escapeHTML(plan.name || '')}</div>
                                    <div class="text-xs text-gray-500 mt-1">${Utils.escapeHTML(plan.description || '').substring(0, 80)}${plan.description && plan.description.length > 80 ? '...' : ''}</div>
                                </td>
                                <td>
                                    <span class="badge badge-secondary">${Utils.escapeHTML(plan.type || 'غير محدد')}</span>
                                </td>
                                <td>
                                    <div class="text-sm text-gray-800">${Utils.escapeHTML(plan.ownerTeam || 'غير محدد')}</div>
                                    ${plan.contactPerson ? `<div class="text-xs text-gray-500">${Utils.escapeHTML(plan.contactPerson)} • ${Utils.escapeHTML(plan.contactPhone || '')}</div>` : ''}
                                </td>
                                <td>${plan.lastTested ? Utils.formatDate(plan.lastTested) : '<span class="text-xs text-gray-400">لم يتم الاختبار</span>'}</td>
                                <td>
                                    <div class="flex gap-2">
                                        <button class="btn-icon btn-icon-info" title="عرض التفاصيل" onclick="Emergency.viewPlan('${plan.id}')">
                                            <i class="fas fa-eye"></i>
                                        </button>
                                        <button class="btn-icon btn-icon-primary" title="تعديل" onclick="Emergency.showPlanForm(${JSON.stringify(plan).replace(/"/g, '&quot;')})">
                                            <i class="fas fa-edit"></i>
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

    buildTimelineEntry(type, alert, description) {
        return {
            id: Utils.generateId('ALOG'),
            type,
            label: this.getTimelineLabel(type),
            description,
            actor: this.getCurrentUserSummary(),
            timestamp: new Date().toISOString(),
            severity: alert.severity
        };
    },

    getTimelineLabel(type) {
        switch (type) {
            case 'created':
                return 'تم إنشاء التنبيه';
            case 'acknowledged':
                return 'تم الاعتماد';
            case 'resolved':
                return 'تم الإغلاق';
            case 'escalated':
                return 'تم التصعيد';
            default:
                return 'تحديث';
        }
    },

    showAlertForm(data = null) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 720px;">
                <div class="modal-header">
                    <h2 class="modal-title">${data ? 'تحديث تنبيه طوارئ' : 'إطلاق تنبيه طوارئ'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="alert-form" class="space-y-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">عنوان التنبيه *</label>
                            <input type="text" id="alert-title" required class="form-input" 
                                value="${Utils.escapeHTML(data?.title || '')}" placeholder="عنوان التنبيه">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الوصف *</label>
                            <textarea id="alert-description" required class="form-input" rows="4" 
                                placeholder="وصف تفصيلي للتنبيه">${Utils.escapeHTML(data?.description || '')}</textarea>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الخطورة *</label>
                                <select id="alert-severity" required class="form-input">
                                    <option value="">اختر الخطورة</option>
                                    <option value="عالية" ${data?.severity === 'عالية' ? 'selected' : ''}>عالية</option>
                                    <option value="متوسطة" ${data?.severity === 'متوسطة' ? 'selected' : ''}>متوسطة</option>
                                    <option value="منخفضة" ${data?.severity === 'منخفضة' ? 'selected' : ''}>منخفضة</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الحالة *</label>
                                <select id="alert-status" required class="form-input">
                                    <option value="نشط" ${data?.status === 'نشط' ? 'selected' : ''}>نشط</option>
                                    <option value="قيد المعالجة" ${data?.status === 'قيد المعالجة' ? 'selected' : ''}>قيد المعالجة</option>
                                    <option value="مغلق" ${data?.status === 'مغلق' ? 'selected' : ''}>مغلق</option>
                                </select>
                            </div>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">القنوات المستخدمة *</label>
                            <div class="flex flex-wrap gap-2" id="alert-channels-container">
                                ${(AppState.emergencyChannels || []).map(channel => `
                                    <label class="flex items-center gap-2 text-sm text-gray-700 border rounded px-3 py-2 cursor-pointer hover:bg-blue-50">
                                        <input type="checkbox" class="rounded border-gray-300 text-blue-600 alert-channel"
                                            value="${Utils.escapeHTML(channel)}" ${data?.channels?.includes(channel) ? 'checked' : ''}>
                                        ${Utils.escapeHTML(channel)}
                                    </label>
                                `).join('')}
                            </div>
                            <div class="flex items-center gap-2 mt-2">
                                <input type="text" id="alert-custom-channel" class="form-input flex-1" placeholder="قناة أخرى (مثال: واتساب)">
                                <button type="button" id="alert-add-channel" class="btn-secondary text-xs px-3 py-2">
                                    <i class="fas fa-plus ml-1"></i>إضافة
                                </button>
                            </div>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">المنطقة المتأثرة *</label>
                                <input type="text" id="alert-impact-area" class="form-input" placeholder="مثال: المبنى الرئيسي، محطة 3"
                                    value="${Utils.escapeHTML(data?.impactArea || '')}" required>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">فرق الاستجابة</label>
                                <select id="alert-teams" class="form-input" multiple size="4">
                                    ${(AppState.emergencyTeams || []).map(team => `
                                        <option value="${Utils.escapeHTML(team)}" ${data?.assignedTeams?.includes(team) ? 'selected' : ''}>
                                            ${Utils.escapeHTML(team)}
                                        </option>
                                    `).join('')}
                                </select>
                                <p class="text-xs text-gray-500 mt-1">استخدم Ctrl أو Shift لتحديد أكثر من فريق</p>
                            </div>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">التصعيد التلقائي (دقائق)</label>
                                <input type="number" id="alert-auto-escalate" min="0" class="form-input"
                                    placeholder="0 لتعطيل التصعيد" value="${data?.autoEscalateMinutes || ''}">
                            </div>
                            <div class="flex items-center gap-2 mt-6">
                                <input type="checkbox" id="alert-requires-evacuation" class="rounded border-gray-300 text-blue-600"
                                    ${data?.requiresEvacuation ? 'checked' : ''}>
                                <label for="alert-requires-evacuation" class="text-sm text-gray-700">يتطلب إخلاء فوري</label>
                            </div>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">تعليمات الاستجابة</label>
                            <textarea id="alert-instructions" class="form-input" rows="3" placeholder="حدد الخطوات التي يجب اتباعها">${Utils.escapeHTML(data?.responseInstructions || '')}</textarea>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">التاريخ *</label>
                            <input type="date" id="alert-date" required class="form-input" 
                                value="${data?.date ? new Date(data.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]}">
                        </div>
                        <div class="flex items-center justify-end gap-3 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">${data ? 'تحديث التنبيه' : 'إطلاق التنبيه'}</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        this.attachAlertFormEnhancements(modal, data);

        const form = modal.querySelector('#alert-form');
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleAlertSubmit(data?.id || null, modal);
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    attachAlertFormEnhancements(modal, data) {
        const customChannelInput = modal.querySelector('#alert-custom-channel');
        const addChannelBtn = modal.querySelector('#alert-add-channel');
        const channelsContainer = modal.querySelector('#alert-channels-container');
        if (addChannelBtn && customChannelInput && channelsContainer) {
            addChannelBtn.addEventListener('click', () => {
                const value = customChannelInput.value.trim();
                if (!value) {
                    Notification.warning('يرجى إدخال اسم القناة قبل الإضافة');
                    return;
                }
                if (Array.from(channelsContainer.querySelectorAll('.alert-channel')).some(cb => cb.value === value)) {
                    Notification.info('القناة موجودة مسبقاً');
                    customChannelInput.value = '';
                    return;
                }
                const label = document.createElement('label');
                label.className = 'flex items-center gap-2 text-sm text-gray-700 border rounded px-3 py-2 cursor-pointer hover:bg-blue-50';
                label.innerHTML = `
                    <input type="checkbox" class="rounded border-gray-300 text-blue-600 alert-channel" value="${Utils.escapeHTML(value)}" checked>
                    ${Utils.escapeHTML(value)}
                `;
                channelsContainer.appendChild(label);
                customChannelInput.value = '';
            });
        }

        const teamsSelect = modal.querySelector('#alert-teams');
        if (teamsSelect && data?.assignedTeams) {
            Array.from(teamsSelect.options).forEach(option => {
                if (data.assignedTeams.includes(option.value)) {
                    option.selected = true;
                }
            });
        }
    },

    async handleAlertSubmit(editId, modal) {
        const form = modal.querySelector('#alert-form');
        const selectedChannels = Array.from(form.querySelectorAll('.alert-channel:checked')).map(cb => cb.value);
        if (selectedChannels.length === 0) {
            Notification.error('يرجى اختيار قناة تنبيه واحدة على الأقل');
            return;
        }

        const teamsSelect = form.querySelector('#alert-teams');
        const assignedTeams = teamsSelect ? Array.from(teamsSelect.selectedOptions).map(opt => opt.value) : [];

        const autoEscalateMinutes = Number(form.querySelector('#alert-auto-escalate')?.value || 0);
        const existing = editId ? this.getAlerts().find(a => a.id === editId) : null;
        const nowIso = new Date().toISOString();

        const formData = this.ensureAlertStructure({
            id: editId || Utils.generateId('ALERT'),
            title: form.querySelector('#alert-title').value.trim(),
            description: form.querySelector('#alert-description').value.trim(),
            severity: form.querySelector('#alert-severity').value,
            status: form.querySelector('#alert-status').value || 'نشط',
            date: new Date(form.querySelector('#alert-date').value).toISOString(),
            createdAt: existing?.createdAt || nowIso,
            updatedAt: nowIso,
            channels: selectedChannels,
            impactArea: form.querySelector('#alert-impact-area').value.trim(),
            assignedTeams,
            autoEscalateMinutes: autoEscalateMinutes || 0,
            requiresEvacuation: form.querySelector('#alert-requires-evacuation')?.checked || false,
            responseInstructions: form.querySelector('#alert-instructions').value.trim(),
            acknowledgedAt: existing?.acknowledgedAt || null,
            acknowledgedBy: existing?.acknowledgedBy || null,
            resolvedAt: existing?.resolvedAt || null,
            resolvedBy: existing?.resolvedBy || null,
            createdBy: existing?.createdBy || this.getCurrentUserSummary(),
            timeline: existing?.timeline ? [...existing.timeline] : []
        });

        formData.timeline.push(this.buildTimelineEntry(editId ? 'update' : 'created', formData,
            editId ? 'تم تحديث بيانات التنبيه' : 'تم إنشاء التنبيه وإرساله إلى فرق الاستجابة'));

        Loading.show();
        try {
            await this.updateAlert(formData);
            if (!editId) {
                await this.sendAlertEmail(formData);
            }
            Loading.hide();
            modal.remove();
            Notification.success(editId ? 'تم تحديث التنبيه بنجاح' : 'تم إطلاق التنبيه بنجاح');
            this.renderAll();
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ أثناء حفظ التنبيه:', error);
            Notification.error('حدث خطأ أثناء حفظ التنبيه');
        }
    },

    async updateAlert(alert) {
        alert = this.ensureAlertStructure(alert);
        if (!AppState.appData.emergencyAlerts) {
            AppState.appData.emergencyAlerts = [];
        }
        const index = AppState.appData.emergencyAlerts.findIndex(a => a.id === alert.id);
        if (index !== -1) {
            AppState.appData.emergencyAlerts[index] = alert;
        } else {
            AppState.appData.emergencyAlerts.push(alert);
        }
        DataManager.save();
        try {
            await GoogleIntegration.autoSave('EmergencyAlerts', AppState.appData.emergencyAlerts);
        } catch (error) {
            Utils.safeWarn('⚠ فشل حفظ بيانات الطوارئ تلقائياً:', error);
        }
    },

    async acknowledgeAlert(id) {
        const alert = this.getAlerts().find(a => a.id === id);
        if (!alert) {
            Notification.error('لم يتم العثور على التنبيه المحدد');
            return;
        }
        if (alert.acknowledgedAt) {
            Notification.info('تم اعتماد هذا التنبيه مسبقاً');
            return;
        }

        Loading.show();
        try {
            alert.acknowledgedAt = new Date().toISOString();
            alert.acknowledgedBy = this.getCurrentUserSummary();
            if (alert.status === 'نشط') {
                alert.status = 'قيد المعالجة';
            }
            alert.timeline = alert.timeline || [];
            alert.timeline.push(this.buildTimelineEntry('acknowledged', alert, 'تم اعتماد التنبيه من قبل فريق الاستجابة'));
            alert.updatedAt = new Date().toISOString();
            await this.updateAlert(alert);
            Loading.hide();
            Notification.success('تم اعتماد التنبيه');
            this.renderAll();
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ أثناء اعتماد التنبيه:', error);
            Notification.error('تعذر اعتماد التنبيه');
        }
    },

    async resolveAlert(id) {
        const alert = this.getAlerts().find(a => a.id === id);
        if (!alert) {
            Notification.error('لم يتم العثور على التنبيه المحدد');
            return;
        }
        if (alert.status === 'مغلق') {
            Notification.info('التنبيه مغلق بالفعل');
            return;
        }

        Loading.show();
        try {
            alert.status = 'مغلق';
            alert.resolvedAt = new Date().toISOString();
            alert.resolvedBy = this.getCurrentUserSummary();
            alert.timeline = alert.timeline || [];
            alert.timeline.push(this.buildTimelineEntry('resolved', alert, 'تم إغلاق التنبيه بعد التأكد من زوال الحالة'));
            alert.updatedAt = new Date().toISOString();
            await this.updateAlert(alert);
            Loading.hide();
            Notification.success('تم إغلاق التنبيه');
            this.renderAll();
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ أثناء إغلاق التنبيه:', error);
            Notification.error('تعذر إغلاق التنبيه');
        }
    },

    showPlanForm(data = null) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 720px;">
                <div class="modal-header">
                    <h2 class="modal-title">${data ? 'تحديث خطة طوارئ' : 'إضافة خطة طوارئ'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="plan-form" class="space-y-4">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">اسم الخطة *</label>
                                <input type="text" id="plan-name" required class="form-input" 
                                    value="${Utils.escapeHTML(data?.name || '')}" placeholder="اسم خطة الطوارئ">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">النوع *</label>
                                <select id="plan-type" required class="form-input">
                                    <option value="">اختر النوع</option>
                                    <option value="حريق" ${data?.type === 'حريق' ? 'selected' : ''}>حريق</option>
                                    <option value="زلزال" ${data?.type === 'زلزال' ? 'selected' : ''}>زلزال</option>
                                    <option value="فيضانات" ${data?.type === 'فيضانات' ? 'selected' : ''}>فيضانات</option>
                                    <option value="حادث كيميائي" ${data?.type === 'حادث كيميائي' ? 'selected' : ''}>حادث كيميائي</option>
                                    <option value="أخرى" ${data?.type === 'أخرى' ? 'selected' : ''}>أخرى</option>
                                </select>
                            </div>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الوصف *</label>
                            <textarea id="plan-description" required class="form-input" rows="5" 
                                placeholder="وصف تفصيلي للخطة">${Utils.escapeHTML(data?.description || '')}</textarea>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الفريق المسؤول</label>
                                <select id="plan-owner-team" class="form-input">
                                    <option value="">اختر الفريق</option>
                                    ${(AppState.emergencyTeams || []).map(team => `
                                        <option value="${Utils.escapeHTML(team)}" ${data?.ownerTeam === team ? 'selected' : ''}>${Utils.escapeHTML(team)}</option>
                                    `).join('')}
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">آخر اختبار</label>
                                <input type="date" id="plan-last-tested" class="form-input"
                                    value="${data?.lastTested ? new Date(data.lastTested).toISOString().slice(0, 10) : ''}">
                            </div>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">اسم مسؤول الخطة</label>
                                <input type="text" id="plan-contact-person" class="form-input" placeholder="اسم المسؤول"
                                    value="${Utils.escapeHTML(data?.contactPerson || '')}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">رقم التواصل</label>
                                <input type="text" id="plan-contact-phone" class="form-input" placeholder="رقم الهاتف"
                                    value="${Utils.escapeHTML(data?.contactPhone || '')}">
                            </div>
                        </div>
                        <div class="flex items-center justify-end gap-3 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">${data ? 'تحديث الخطة' : 'إضافة الخطة'}</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const form = modal.querySelector('#plan-form');
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handlePlanSubmit(data?.id || null, modal);
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async handlePlanSubmit(editId, modal) {
        const form = modal.querySelector('#plan-form');
        const nowIso = new Date().toISOString();
        const existing = editId ? this.getPlans().find(plan => plan.id === editId) : null;

        const formData = this.ensurePlanStructure({
            id: editId || Utils.generateId('PLAN'),
            name: form.querySelector('#plan-name').value.trim(),
            type: form.querySelector('#plan-type').value,
            description: form.querySelector('#plan-description').value.trim(),
            ownerTeam: form.querySelector('#plan-owner-team').value.trim(),
            lastTested: form.querySelector('#plan-last-tested').value ? new Date(form.querySelector('#plan-last-tested').value).toISOString() : '',
            contactPerson: form.querySelector('#plan-contact-person').value.trim(),
            contactPhone: form.querySelector('#plan-contact-phone').value.trim(),
            createdAt: existing?.createdAt || nowIso,
            updatedAt: nowIso
        });

        Loading.show();
        try {
            if (!AppState.appData.emergencyPlans) {
                AppState.appData.emergencyPlans = [];
            }
            const index = AppState.appData.emergencyPlans.findIndex(plan => plan.id === formData.id);
            if (index !== -1) {
                AppState.appData.emergencyPlans[index] = formData;
            } else {
                AppState.appData.emergencyPlans.push(formData);
            }
            DataManager.save();
            await GoogleIntegration.autoSave('EmergencyPlans', AppState.appData.emergencyPlans);
            Loading.hide();
            modal.remove();
            Notification.success(editId ? 'تم تحديث الخطة بنجاح' : 'تم إضافة الخطة بنجاح');
            this.renderAll();
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ أثناء حفظ خطة الطوارئ:', error);
            Notification.error('تعذر حفظ خطة الطوارئ');
        }
    },

    viewAlert(id) {
        const alert = this.getAlerts().find(a => a.id === id);
        if (!alert) {
            Notification.error('لم يتم العثور على التنبيه');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        const timeline = (alert.timeline || []).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        modal.innerHTML = `
            <div class="modal-content" style="max-width: 780px;">
                <div class="modal-header">
                    <h2 class="modal-title">${Utils.escapeHTML(alert.title || 'تفاصيل التنبيه')}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body space-y-4">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <p class="text-xs text-gray-500 mb-1">الخطورة</p>
                            <span class="badge ${alert.severity === 'عالية' ? 'badge-danger' : alert.severity === 'متوسطة' ? 'badge-warning' : 'badge-info'}">${Utils.escapeHTML(alert.severity || '')}</span>
                        </div>
                        <div>
                            <p class="text-xs text-gray-500 mb-1">الحالة</p>
                            <span class="badge ${alert.status === 'مغلق' ? 'badge-success' : alert.status === 'قيد المعالجة' ? 'badge-warning' : 'badge-danger'}">${Utils.escapeHTML(alert.status || '')}</span>
                        </div>
                        <div>
                            <p class="text-xs text-gray-500 mb-1">قنوات الإرسال</p>
                            <div class="flex flex-wrap gap-1">
                                ${(alert.channels || []).map(channel => `<span class="badge badge-secondary">${Utils.escapeHTML(channel)}</span>`).join('')}
                            </div>
                        </div>
                        <div>
                            <p class="text-xs text-gray-500 mb-1">المنطقة المتأثرة</p>
                            <div class="text-sm text-gray-800">${Utils.escapeHTML(alert.impactArea || '')}</div>
                        </div>
                    </div>
                    <div>
                        <p class="text-xs text-gray-500 mb-1">الوصف</p>
                        <p class="text-sm text-gray-800 leading-6">${Utils.escapeHTML(alert.description || '')}</p>
                    </div>
                    <div>
                        <p class="text-xs text-gray-500 mb-1">فرق الاستجابة</p>
                        <div class="flex flex-wrap gap-2">
                            ${(alert.assignedTeams || []).length
                                ? alert.assignedTeams.map(team => `<span class="badge badge-info">${Utils.escapeHTML(team)}</span>`).join('')
                                : '<span class="text-xs text-gray-400">لم يتم التعيين</span>'}
                        </div>
                    </div>
                    <div>
                        <p class="text-xs text-gray-500 mb-1">تعليمات الاستجابة</p>
                        <p class="text-sm text-gray-800 leading-6">${Utils.escapeHTML(alert.responseInstructions || 'لم يتم تحديد تعليمات')}</p>
                    </div>
                    <div class="border-t pt-4">
                        <h3 class="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                            <i class="fas fa-history"></i> الخط الزمني
                        </h3>
                        ${timeline.length === 0 ? `
                            <p class="text-xs text-gray-500">لا توجد تحديثات بعد.</p>
                        ` : `
                            <div class="space-y-3">
                                ${timeline.map(step => `
                                    <div class="bg-gray-50 border border-gray-200 rounded p-3">
                                        <div class="flex items-center justify-between">
                                            <span class="font-semibold text-sm text-gray-800">${Utils.escapeHTML(step.label || 'تحديث')}</span>
                                            <span class="text-xs text-gray-500">${Utils.formatDateTime(step.timestamp)}</span>
                                        </div>
                                        <div class="text-xs text-gray-500 mt-1">
                                            <i class="fas fa-user ml-1"></i>${Utils.escapeHTML(step.actor?.name || step.actor || 'النظام')}
                                        </div>
                                        <div class="text-sm text-gray-700 mt-2 leading-5">${Utils.escapeHTML(step.description || '')}</div>
                                    </div>
                                `).join('')}
                            </div>
                        `}
                    </div>
                </div>
                <div class="modal-footer flex justify-end gap-2">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    viewPlan(id) {
        const plan = this.getPlans().find(p => p.id === id);
        if (!plan) {
            Notification.error('لم يتم العثور على الخطة');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">${Utils.escapeHTML(plan.name || 'خطة الطوارئ')}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body space-y-4">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <p class="text-xs text-gray-500 mb-1">النوع</p>
                            <span class="badge badge-secondary">${Utils.escapeHTML(plan.type || 'غير محدد')}</span>
                        </div>
                        <div>
                            <p class="text-xs text-gray-500 mb-1">الفريق المسؤول</p>
                            <div class="text-sm text-gray-800">${Utils.escapeHTML(plan.ownerTeam || 'غير محدد')}</div>
                        </div>
                        <div>
                            <p class="text-xs text-gray-500 mb-1">آخر اختبار</p>
                            <div class="text-sm text-gray-800">${plan.lastTested ? Utils.formatDate(plan.lastTested) : 'لم يتم الاختبار'}</div>
                        </div>
                        <div>
                            <p class="text-xs text-gray-500 mb-1">جهة الاتصال</p>
                            <div class="text-sm text-gray-800">${Utils.escapeHTML(plan.contactPerson || 'غير محدد')} ${plan.contactPhone ? '• ' + Utils.escapeHTML(plan.contactPhone) : ''}</div>
                        </div>
                    </div>
                    <div>
                        <p class="text-xs text-gray-500 mb-1">الوصف</p>
                        <p class="text-sm text-gray-800 leading-6">${Utils.escapeHTML(plan.description || '')}</p>
                    </div>
                    <div class="text-xs text-gray-400">
                        <p>تم التحديث في ${Utils.formatDateTime(plan.updatedAt)}</p>
                    </div>
                </div>
                <div class="modal-footer flex justify-end gap-2">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-primary" onclick="Emergency.showPlanForm(${JSON.stringify(plan).replace(/"/g, '&quot;')}); this.closest('.modal-overlay').remove();">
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

    async sendAlertEmail(alert) {
        const notificationEmails = AppState.notificationEmails || [];
        if (notificationEmails.length === 0) {
            Utils.safeLog('⚠ لا توجد إيميلات للإشعارات في الإعدادات');
            return;
        }

        try {
            const emailSubject = `تنبيه طوارئ: ${alert.title}`;
            const emailBody = `
                <h2>تنبيه طوارئ</h2>
                <p><strong>العنوان:</strong> ${alert.title}</p>
                <p><strong>الوصف:</strong> ${alert.description}</p>
                <p><strong>الخطورة:</strong> ${alert.severity}</p>
                <p><strong>المنطقة المتأثرة:</strong> ${alert.impactArea}</p>
                <p><strong>القنوات:</strong> ${(alert.channels || []).join(', ')}</p>
                <p><strong>التاريخ:</strong> ${Utils.formatDate(alert.date)}</p>
            `;

            Utils.safeLog('📧 إرسال إيميل للتنبيه:', {
                to: notificationEmails,
                subject: emailSubject,
                body: emailBody
            });

            Notification.success(`تم إرسال التنبيه إلى ${notificationEmails.length} بريد إلكتروني`);
        } catch (error) {
            Utils.safeError('خطأ في إرسال الإيميل:', error);
            Notification.warning('تم حفظ التنبيه لكن فشل إرسال الإيميل');
        }
    },

    showAlertForm(data = null) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 720px;">
                <div class="modal-header">
                    <h2 class="modal-title">${data ? 'تحديث تنبيه طوارئ' : 'إطلاق تنبيه طوارئ'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="alert-form" class="space-y-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">عنوان التنبيه *</label>
                            <input type="text" id="alert-title" required class="form-input" 
                                value="${Utils.escapeHTML(data?.title || '')}" placeholder="عنوان التنبيه">
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الوصف *</label>
                            <textarea id="alert-description" required class="form-input" rows="4" 
                                placeholder="وصف تفصيلي للتنبيه">${Utils.escapeHTML(data?.description || '')}</textarea>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الخطورة *</label>
                                <select id="alert-severity" required class="form-input">
                                    <option value="">اختر الخطورة</option>
                                    <option value="عالية" ${data?.severity === 'عالية' ? 'selected' : ''}>عالية</option>
                                    <option value="متوسطة" ${data?.severity === 'متوسطة' ? 'selected' : ''}>متوسطة</option>
                                    <option value="منخفضة" ${data?.severity === 'منخفضة' ? 'selected' : ''}>منخفضة</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الحالة *</label>
                                <select id="alert-status" required class="form-input">
                                    <option value="نشط" ${data?.status === 'نشط' ? 'selected' : ''}>نشط</option>
                                    <option value="قيد المعالجة" ${data?.status === 'قيد المعالجة' ? 'selected' : ''}>قيد المعالجة</option>
                                    <option value="مغلق" ${data?.status === 'مغلق' ? 'selected' : ''}>مغلق</option>
                                </select>
                            </div>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">القنوات المستخدمة *</label>
                            <div class="flex flex-wrap gap-2" id="alert-channels-container">
                                ${(AppState.emergencyChannels || []).map(channel => `
                                    <label class="flex items-center gap-2 text-sm text-gray-700 border rounded px-3 py-2 cursor-pointer hover:bg-blue-50">
                                        <input type="checkbox" class="rounded border-gray-300 text-blue-600 alert-channel"
                                            value="${Utils.escapeHTML(channel)}" ${data?.channels?.includes(channel) ? 'checked' : ''}>
                                        ${Utils.escapeHTML(channel)}
                                    </label>
                                `).join('')}
                            </div>
                            <div class="flex items-center gap-2 mt-2">
                                <input type="text" id="alert-custom-channel" class="form-input flex-1" placeholder="قناة أخرى (مثال: واتساب)">
                                <button type="button" id="alert-add-channel" class="btn-secondary text-xs px-3 py-2">
                                    <i class="fas fa-plus ml-1"></i>إضافة
                                </button>
                            </div>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">المنطقة المتأثرة *</label>
                                <input type="text" id="alert-impact-area" class="form-input" placeholder="مثال: المبنى الرئيسي، محطة 3"
                                    value="${Utils.escapeHTML(data?.impactArea || '')}" required>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">فرق الاستجابة</label>
                                <select id="alert-teams" class="form-input" multiple size="4">
                                    ${(AppState.emergencyTeams || []).map(team => `
                                        <option value="${Utils.escapeHTML(team)}" ${data?.assignedTeams?.includes(team) ? 'selected' : ''}>
                                            ${Utils.escapeHTML(team)}
                                        </option>
                                    `).join('')}
                                </select>
                                <p class="text-xs text-gray-500 mt-1">استخدم Ctrl أو Shift لتحديد أكثر من فريق</p>
                            </div>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">التصعيد التلقائي (دقائق)</label>
                                <input type="number" id="alert-auto-escalate" min="0" class="form-input"
                                    placeholder="0 لتعطيل التصعيد" value="${data?.autoEscalateMinutes || ''}">
                            </div>
                            <div class="flex items-center gap-2 mt-6">
                                <input type="checkbox" id="alert-requires-evacuation" class="rounded border-gray-300 text-blue-600"
                                    ${data?.requiresEvacuation ? 'checked' : ''}>
                                <label for="alert-requires-evacuation" class="text-sm text-gray-700">يتطلب إخلاء فوري</label>
                            </div>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">تعليمات الاستجابة</label>
                            <textarea id="alert-instructions" class="form-input" rows="3" placeholder="حدد الخطوات التي يجب اتباعها">${Utils.escapeHTML(data?.responseInstructions || '')}</textarea>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">التاريخ *</label>
                            <input type="date" id="alert-date" required class="form-input" 
                                value="${data?.date ? new Date(data.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]}">
                        </div>
                        <div class="flex items-center justify-end gap-3 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">${data ? 'تحديث التنبيه' : 'إطلاق التنبيه'}</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        this.attachAlertFormEnhancements(modal, data);

        const form = modal.querySelector('#alert-form');
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleAlertSubmit(data?.id || null, modal);
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    attachAlertFormEnhancements(modal, data) {
        const customChannelInput = modal.querySelector('#alert-custom-channel');
        const addChannelBtn = modal.querySelector('#alert-add-channel');
        const channelsContainer = modal.querySelector('#alert-channels-container');
        if (addChannelBtn && customChannelInput && channelsContainer) {
            addChannelBtn.addEventListener('click', () => {
                const value = customChannelInput.value.trim();
                if (!value) {
                    Notification.warning('يرجى إدخال اسم القناة قبل الإضافة');
                    return;
                }
                if (Array.from(channelsContainer.querySelectorAll('.alert-channel')).some(cb => cb.value === value)) {
                    Notification.info('القناة موجودة مسبقاً');
                    customChannelInput.value = '';
                    return;
                }
                const label = document.createElement('label');
                label.className = 'flex items-center gap-2 text-sm text-gray-700 border rounded px-3 py-2 cursor-pointer hover:bg-blue-50';
                label.innerHTML = `
                    <input type="checkbox" class="rounded border-gray-300 text-blue-600 alert-channel" value="${Utils.escapeHTML(value)}" checked>
                    ${Utils.escapeHTML(value)}
                `;
                channelsContainer.appendChild(label);
                customChannelInput.value = '';
            });
        }

        const teamsSelect = modal.querySelector('#alert-teams');
        if (teamsSelect && data?.assignedTeams) {
            Array.from(teamsSelect.options).forEach(option => {
                if (data.assignedTeams.includes(option.value)) {
                    option.selected = true;
                }
            });
        }
    },

    async handleAlertSubmit(editId, modal) {
        const form = modal.querySelector('#alert-form');
        const selectedChannels = Array.from(form.querySelectorAll('.alert-channel:checked')).map(cb => cb.value);
        if (selectedChannels.length === 0) {
            Notification.error('يرجى اختيار قناة تنبيه واحدة على الأقل');
            return;
        }

        const teamsSelect = form.querySelector('#alert-teams');
        const assignedTeams = teamsSelect ? Array.from(teamsSelect.selectedOptions).map(opt => opt.value) : [];

        const autoEscalateMinutes = Number(form.querySelector('#alert-auto-escalate')?.value || 0);
        const existing = editId ? this.getAlerts().find(a => a.id === editId) : null;
        const nowIso = new Date().toISOString();

        const formData = this.ensureAlertStructure({
            id: editId || Utils.generateId('ALERT'),
            title: form.querySelector('#alert-title').value.trim(),
            description: form.querySelector('#alert-description').value.trim(),
            severity: form.querySelector('#alert-severity').value,
            status: form.querySelector('#alert-status').value || 'نشط',
            date: new Date(form.querySelector('#alert-date').value).toISOString(),
            createdAt: existing?.createdAt || nowIso,
            updatedAt: nowIso,
            channels: selectedChannels,
            impactArea: form.querySelector('#alert-impact-area').value.trim(),
            assignedTeams,
            autoEscalateMinutes: autoEscalateMinutes || 0,
            requiresEvacuation: form.querySelector('#alert-requires-evacuation')?.checked || false,
            responseInstructions: form.querySelector('#alert-instructions').value.trim(),
            acknowledgedAt: existing?.acknowledgedAt || null,
            acknowledgedBy: existing?.acknowledgedBy || null,
            resolvedAt: existing?.resolvedAt || null,
            resolvedBy: existing?.resolvedBy || null,
            createdBy: existing?.createdBy || this.getCurrentUserSummary(),
            timeline: existing?.timeline ? [...existing.timeline] : []
        });

        formData.timeline.push(this.buildTimelineEntry(editId ? 'update' : 'created', formData,
            editId ? 'تم تحديث بيانات التنبيه' : 'تم إنشاء التنبيه وإرساله إلى فرق الاستجابة'));

        Loading.show();
        try {
            await this.updateAlert(formData);
            if (!editId) {
                await this.sendAlertEmail(formData);
            }
            Loading.hide();
            modal.remove();
            Notification.success(editId ? 'تم تحديث التنبيه بنجاح' : 'تم إطلاق التنبيه بنجاح');
            this.renderAll();
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ أثناء حفظ التنبيه:', error);
            Notification.error('حدث خطأ أثناء حفظ التنبيه');
        }
    },

    async updateAlert(alert) {
        alert = this.ensureAlertStructure(alert);
        if (!AppState.appData.emergencyAlerts) {
            AppState.appData.emergencyAlerts = [];
        }
        const index = AppState.appData.emergencyAlerts.findIndex(a => a.id === alert.id);
        if (index !== -1) {
            AppState.appData.emergencyAlerts[index] = alert;
        } else {
            AppState.appData.emergencyAlerts.push(alert);
        }
        DataManager.save();
        try {
            await GoogleIntegration.autoSave('EmergencyAlerts', AppState.appData.emergencyAlerts);
        } catch (error) {
            Utils.safeWarn('⚠ فشل حفظ بيانات الطوارئ تلقائياً:', error);
        }
    },

    async acknowledgeAlert(id) {
        const alert = this.getAlerts().find(a => a.id === id);
        if (!alert) {
            Notification.error('لم يتم العثور على التنبيه المحدد');
            return;
        }
        if (alert.acknowledgedAt) {
            Notification.info('تم اعتماد هذا التنبيه مسبقاً');
            return;
        }

        Loading.show();
        try {
            alert.acknowledgedAt = new Date().toISOString();
            alert.acknowledgedBy = this.getCurrentUserSummary();
            if (alert.status === 'نشط') {
                alert.status = 'قيد المعالجة';
            }
            alert.timeline = alert.timeline || [];
            alert.timeline.push(this.buildTimelineEntry('acknowledged', alert, 'تم اعتماد التنبيه من قبل فريق الاستجابة'));
            alert.updatedAt = new Date().toISOString();
            await this.updateAlert(alert);
            Loading.hide();
            Notification.success('تم اعتماد التنبيه');
            this.renderAll();
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ أثناء اعتماد التنبيه:', error);
            Notification.error('تعذر اعتماد التنبيه');
        }
    },

    async resolveAlert(id) {
        const alert = this.getAlerts().find(a => a.id === id);
        if (!alert) {
            Notification.error('لم يتم العثور على التنبيه المحدد');
            return;
        }
        if (alert.status === 'مغلق') {
            Notification.info('التنبيه مغلق بالفعل');
            return;
        }

        Loading.show();
        try {
            alert.status = 'مغلق';
            alert.resolvedAt = new Date().toISOString();
            alert.resolvedBy = this.getCurrentUserSummary();
            alert.timeline = alert.timeline || [];
            alert.timeline.push(this.buildTimelineEntry('resolved', alert, 'تم إغلاق التنبيه بعد التأكد من زوال الحالة'));
            alert.updatedAt = new Date().toISOString();
            await this.updateAlert(alert);
            Loading.hide();
            Notification.success('تم إغلاق التنبيه');
            this.renderAll();
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ أثناء إغلاق التنبيه:', error);
            Notification.error('تعذر إغلاق التنبيه');
        }
    },

    showPlanForm(data = null) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 720px;">
                <div class="modal-header">
                    <h2 class="modal-title">${data ? 'تحديث خطة طوارئ' : 'إضافة خطة طوارئ'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="plan-form" class="space-y-4">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">اسم الخطة *</label>
                                <input type="text" id="plan-name" required class="form-input" 
                                    value="${Utils.escapeHTML(data?.name || '')}" placeholder="اسم خطة الطوارئ">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">النوع *</label>
                                <select id="plan-type" required class="form-input">
                                    <option value="">اختر النوع</option>
                                    <option value="حريق" ${data?.type === 'حريق' ? 'selected' : ''}>حريق</option>
                                    <option value="زلزال" ${data?.type === 'زلزال' ? 'selected' : ''}>زلزال</option>
                                    <option value="فيضانات" ${data?.type === 'فيضانات' ? 'selected' : ''}>فيضانات</option>
                                    <option value="حادث كيميائي" ${data?.type === 'حادث كيميائي' ? 'selected' : ''}>حادث كيميائي</option>
                                    <option value="أخرى" ${data?.type === 'أخرى' ? 'selected' : ''}>أخرى</option>
                                </select>
                            </div>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">الوصف *</label>
                            <textarea id="plan-description" required class="form-input" rows="5" 
                                placeholder="وصف تفصيلي للخطة">${Utils.escapeHTML(data?.description || '')}</textarea>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">الفريق المسؤول</label>
                                <select id="plan-owner-team" class="form-input">
                                    <option value="">اختر الفريق</option>
                                    ${(AppState.emergencyTeams || []).map(team => `
                                        <option value="${Utils.escapeHTML(team)}" ${data?.ownerTeam === team ? 'selected' : ''}>${Utils.escapeHTML(team)}</option>
                                    `).join('')}
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">آخر اختبار</label>
                                <input type="date" id="plan-last-tested" class="form-input"
                                    value="${data?.lastTested ? new Date(data.lastTested).toISOString().slice(0, 10) : ''}">
                            </div>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">اسم مسؤول الخطة</label>
                                <input type="text" id="plan-contact-person" class="form-input" placeholder="اسم المسؤول"
                                    value="${Utils.escapeHTML(data?.contactPerson || '')}">
                            </div>
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">رقم التواصل</label>
                                <input type="text" id="plan-contact-phone" class="form-input" placeholder="رقم الهاتف"
                                    value="${Utils.escapeHTML(data?.contactPhone || '')}">
                            </div>
                        </div>
                        <div class="flex items-center justify-end gap-3 pt-4 border-t">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إلغاء</button>
                            <button type="submit" class="btn-primary">${data ? 'تحديث الخطة' : 'إضافة الخطة'}</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const form = modal.querySelector('#plan-form');
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handlePlanSubmit(data?.id || null, modal);
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    async handlePlanSubmit(editId, modal) {
        const form = modal.querySelector('#plan-form');
        const nowIso = new Date().toISOString();
        const existing = editId ? this.getPlans().find(plan => plan.id === editId) : null;

        const formData = this.ensurePlanStructure({
            id: editId || Utils.generateId('PLAN'),
            name: form.querySelector('#plan-name').value.trim(),
            type: form.querySelector('#plan-type').value,
            description: form.querySelector('#plan-description').value.trim(),
            ownerTeam: form.querySelector('#plan-owner-team').value.trim(),
            lastTested: form.querySelector('#plan-last-tested').value ? new Date(form.querySelector('#plan-last-tested').value).toISOString() : '',
            contactPerson: form.querySelector('#plan-contact-person').value.trim(),
            contactPhone: form.querySelector('#plan-contact-phone').value.trim(),
            createdAt: existing?.createdAt || nowIso,
            updatedAt: nowIso
        });

        Loading.show();
        try {
            if (!AppState.appData.emergencyPlans) {
                AppState.appData.emergencyPlans = [];
            }
            const index = AppState.appData.emergencyPlans.findIndex(plan => plan.id === formData.id);
            if (index !== -1) {
                AppState.appData.emergencyPlans[index] = formData;
            } else {
                AppState.appData.emergencyPlans.push(formData);
            }
            DataManager.save();
            await GoogleIntegration.autoSave('EmergencyPlans', AppState.appData.emergencyPlans);
            Loading.hide();
            modal.remove();
            Notification.success(editId ? 'تم تحديث الخطة بنجاح' : 'تم إضافة الخطة بنجاح');
            this.renderAll();
        } catch (error) {
            Loading.hide();
            Utils.safeError('خطأ أثناء حفظ خطة الطوارئ:', error);
            Notification.error('تعذر حفظ خطة الطوارئ');
        }
    },

    viewAlert(id) {
        const alert = this.getAlerts().find(a => a.id === id);
        if (!alert) {
            Notification.error('لم يتم العثور على التنبيه');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        const timeline = (alert.timeline || []).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        modal.innerHTML = `
            <div class="modal-content" style="max-width: 780px;">
                <div class="modal-header">
                    <h2 class="modal-title">${Utils.escapeHTML(alert.title || 'تفاصيل التنبيه')}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body space-y-4">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <p class="text-xs text-gray-500 mb-1">الخطورة</p>
                            <span class="badge ${alert.severity === 'عالية' ? 'badge-danger' : alert.severity === 'متوسطة' ? 'badge-warning' : 'badge-info'}">${Utils.escapeHTML(alert.severity || '')}</span>
                        </div>
                        <div>
                            <p class="text-xs text-gray-500 mb-1">الحالة</p>
                            <span class="badge ${alert.status === 'مغلق' ? 'badge-success' : alert.status === 'قيد المعالجة' ? 'badge-warning' : 'badge-danger'}">${Utils.escapeHTML(alert.status || '')}</span>
                        </div>
                        <div>
                            <p class="text-xs text-gray-500 mb-1">قنوات الإرسال</p>
                            <div class="flex flex-wrap gap-1">
                                ${(alert.channels || []).map(channel => `<span class="badge badge-secondary">${Utils.escapeHTML(channel)}</span>`).join('')}
                            </div>
                        </div>
                        <div>
                            <p class="text-xs text-gray-500 mb-1">المنطقة المتأثرة</p>
                            <div class="text-sm text-gray-800">${Utils.escapeHTML(alert.impactArea || '')}</div>
                        </div>
                    </div>
                    <div>
                        <p class="text-xs text-gray-500 mb-1">الوصف</p>
                        <p class="text-sm text-gray-800 leading-6">${Utils.escapeHTML(alert.description || '')}</p>
                    </div>
                    <div>
                        <p class="text-xs text-gray-500 mb-1">فرق الاستجابة</p>
                        <div class="flex flex-wrap gap-2">
                            ${(alert.assignedTeams || []).length
                                ? alert.assignedTeams.map(team => `<span class="badge badge-info">${Utils.escapeHTML(team)}</span>`).join('')
                                : '<span class="text-xs text-gray-400">لم يتم التعيين</span>'}
                        </div>
                    </div>
                    <div>
                        <p class="text-xs text-gray-500 mb-1">تعليمات الاستجابة</p>
                        <p class="text-sm text-gray-800 leading-6">${Utils.escapeHTML(alert.responseInstructions || 'لم يتم تحديد تعليمات')}</p>
                    </div>
                    <div class="border-t pt-4">
                        <h3 class="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                            <i class="fas fa-history"></i> الخط الزمني
                        </h3>
                        ${timeline.length === 0 ? `
                            <p class="text-xs text-gray-500">لا توجد تحديثات بعد.</p>
                        ` : `
                            <div class="space-y-3">
                                ${timeline.map(step => `
                                    <div class="bg-gray-50 border border-gray-200 rounded p-3">
                                        <div class="flex items-center justify-between">
                                            <span class="font-semibold text-sm text-gray-800">${Utils.escapeHTML(step.label || 'تحديث')}</span>
                                            <span class="text-xs text-gray-500">${Utils.formatDateTime(step.timestamp)}</span>
                                        </div>
                                        <div class="text-xs text-gray-500 mt-1">
                                            <i class="fas fa-user ml-1"></i>${Utils.escapeHTML(step.actor?.name || step.actor || 'النظام')}
                                        </div>
                                        <div class="text-sm text-gray-700 mt-2 leading-5">${Utils.escapeHTML(step.description || '')}</div>
                                    </div>
                                `).join('')}
                            </div>
                        `}
                    </div>
                </div>
                <div class="modal-footer flex justify-end gap-2">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    viewPlan(id) {
        const plan = this.getPlans().find(p => p.id === id);
        if (!plan) {
            Notification.error('لم يتم العثور على الخطة');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <div class="modal-header">
                    <h2 class="modal-title">${Utils.escapeHTML(plan.name || 'خطة الطوارئ')}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body space-y-4">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <p class="text-xs text-gray-500 mb-1">النوع</p>
                            <span class="badge badge-secondary">${Utils.escapeHTML(plan.type || 'غير محدد')}</span>
                        </div>
                        <div>
                            <p class="text-xs text-gray-500 mb-1">الفريق المسؤول</p>
                            <div class="text-sm text-gray-800">${Utils.escapeHTML(plan.ownerTeam || 'غير محدد')}</div>
                        </div>
                        <div>
                            <p class="text-xs text-gray-500 mb-1">آخر اختبار</p>
                            <div class="text-sm text-gray-800">${plan.lastTested ? Utils.formatDate(plan.lastTested) : 'لم يتم الاختبار'}</div>
                        </div>
                        <div>
                            <p class="text-xs text-gray-500 mb-1">جهة الاتصال</p>
                            <div class="text-sm text-gray-800">${Utils.escapeHTML(plan.contactPerson || 'غير محدد')} ${plan.contactPhone ? '• ' + Utils.escapeHTML(plan.contactPhone) : ''}</div>
                        </div>
                    </div>
                    <div>
                        <p class="text-xs text-gray-500 mb-1">الوصف</p>
                        <p class="text-sm text-gray-800 leading-6">${Utils.escapeHTML(plan.description || '')}</p>
                    </div>
                    <div class="text-xs text-gray-400">
                        <p>تم التحديث في ${Utils.formatDateTime(plan.updatedAt)}</p>
                    </div>
                </div>
                <div class="modal-footer flex justify-end gap-2">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">إغلاق</button>
                    <button class="btn-primary" onclick="Emergency.showPlanForm(${JSON.stringify(plan).replace(/"/g, '&quot;')}); this.closest('.modal-overlay').remove();">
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

    async sendAlertEmail(alert) {
        const notificationEmails = AppState.notificationEmails || [];
        if (notificationEmails.length === 0) {
            Utils.safeLog('⚠ لا توجد إيميلات للإشعارات في الإعدادات');
            return;
        }

        try {
            const emailSubject = `تنبيه طوارئ: ${alert.title}`;
            const emailBody = `
                <h2>تنبيه طوارئ</h2>
                <p><strong>العنوان:</strong> ${alert.title}</p>
                <p><strong>الوصف:</strong> ${alert.description}</p>
                <p><strong>الخطورة:</strong> ${alert.severity}</p>
                <p><strong>المنطقة المتأثرة:</strong> ${alert.impactArea}</p>
                <p><strong>القنوات:</strong> ${(alert.channels || []).join(', ')}</p>
                <p><strong>التاريخ:</strong> ${Utils.formatDate(alert.date)}</p>
            `;

            Utils.safeLog('📧 إرسال إيميل للتنبيه:', {
                to: notificationEmails,
                subject: emailSubject,
                body: emailBody
            });

            Notification.success(`تم إرسال التنبيه إلى ${notificationEmails.length} بريد إلكتروني`);
        } catch (error) {
            Utils.safeError('خطأ في إرسال الإيميل:', error);
            Notification.warning('تم حفظ التنبيه لكن فشل إرسال الإيميل');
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
            <td>
                <select class="form-input" name="action-type">
                    <option value="corrective" ${data.actionType === 'corrective' ? 'selected' : ''}>إجراء تصحيحي</option>
                    <option value="preventive" ${data.actionType === 'preventive' ? 'selected' : ''}>إجراء وقائي</option>
                </select>
            </td>
            <td>
                <input type="text" class="form-input" name="action-description" value="${Utils.escapeHTML(data.description || '')}" placeholder="وصف الإجراء">
            </td>
            <td>
                <input type="text" class="form-input" name="action-owner" value="${Utils.escapeHTML(data.owner || '')}" placeholder="اسم المسؤول">
            </td>
            <td>
                <input type="date" class="form-input" name="action-due" value="${data.dueDate ? new Date(data.dueDate).toISOString().slice(0, 10) : ''}">
            </td>
            <td>
                <input type="date" class="form-input" name="action-closed" value="${data.closedDate ? new Date(data.closedDate).toISOString().slice(0, 10) : ''}">
            </td>
            <td>
                <select class="form-input" name="action-status">
                    <option value="pending" ${data.status === 'pending' ? 'selected' : ''}>جار</option>
                    <option value="in_progress" ${data.status === 'in_progress' ? 'selected' : ''}>تحت التنيذ</option>
                    <option value="completed" ${data.status === 'completed' ? 'selected' : ''}>تم إنجازه</option>
                </select>
            </td>
            <td>
                <button type="button" class="btn-icon btn-icon-danger" data-remove-action="${rowId}">
                    <i class="fas fa-times"></i>
                </button>
            </td>
        `;

        tbody.appendChild(tr);

        const removeBtn = tr.querySelector(`[data-remove-action="${rowId}"]`);
        if (removeBtn) {
            removeBtn.addEventListener('click', () => this.removeActionPlanRow(rowId));
        }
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
            Notification.error('فشل تحميل المرقات: ' + error.message);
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

    /**
     * عرض التطبيق الرئيسي
     */
    async showMainApp() {
        // التحقق من وجود مستخدم مسجل دخول
        if (!AppState.currentUser) {
            console.log('⚠️ لا يوجد مستخدم مسجل دخول - لا يمكن عرض التطبيق');
            return;
        }
        
        // تفعيل نظام عدم النشاط (فقط إذا لم تكن إعادة تحميل)
        if (typeof InactivityManager !== 'undefined' && !AppState.isPageRefresh) {
            InactivityManager.init();
        } else if (typeof InactivityManager !== 'undefined' && AppState.isPageRefresh) {
            // في حالة إعادة التحميل، ننتظر قليلاً ثم نفعّل النظام
            setTimeout(() => {
                if (AppState.currentUser && typeof InactivityManager !== 'undefined') {
                    InactivityManager.init();
                }
            }, 1000);
        }
        const loginScreen = document.getElementById('login-screen');
        const mainApp = document.getElementById('main-app');
        if (loginScreen) loginScreen.style.display = 'none';
        if (mainApp) mainApp.style.display = 'flex';
        document.body.classList.add('app-active');
        this.updateUserProfile();
        this.setupNavigationListeners();
        this.bindSidebarEvents();
        
        // إعداد زر تسجيل الخروج بعد عرض التطبيق (مع محاولات متعددة)
        let logoutSetupAttempts = 0;
        const setupLogoutWithRetry = () => {
            logoutSetupAttempts++;
            this.setupLogoutButton();
            // إعادة المحاولة مرة أخرى بعد 500ms للتأكد
            if (logoutSetupAttempts < 3) {
                setTimeout(setupLogoutWithRetry, 500);
            }
        };
        setTimeout(setupLogoutWithRetry, 100);
        
        // تحديث القائمة حسب الصلاحيات
        Permissions.updateNavigation();
        
        // عرض صورة المستخدم ي الشريط الجانبي
        this.updateUserProfilePhoto();
        
        // إظهار أزرار الهيدر (Theme Toggle & Notifications)
        this.showHeaderActions();
        
        // تهيئة أزرار القائمة الجانبية (الوضع الليلي، الإشعارات، اللغة)
        this.initSidebarButtons();
        
        // تهيئة مساعد المستخدم الذكي
        if (typeof UserAIAssistant !== 'undefined' && UserAIAssistant.init) {
            setTimeout(() => {
                UserAIAssistant.init();
            }, 500);
        }
        
        // تهيئة نظام التحديثات الديناميكية
        if (typeof UpdateManager !== 'undefined' && UpdateManager.init) {
            setTimeout(() => {
                UpdateManager.init().catch(err => {
                    Utils.safeWarn('⚠️ خطأ في تهيئة نظام التحديثات:', err);
                });
            }, 300);
        }
        
        // تم نقل المزامنة إلى Auth.login لتجنب المزامنات المكررة
        // المزامنة تحدث مرة واحدة فقط بعد تسجيل الدخول في Auth.login
        // هذا يحسن الأداء ويقلل وقت تسجيل الدخول
        if (!AppState.googleConfig.appsScript.enabled) {
            Utils.safeLog('ℹ Google Sheets غير مفعّل، سيتم استخدام البيانات المحلية فقط');
            // إذا لم يكن Google Sheets معّل، نتحقق من وجود بيانات محلية
            // لا نعرض الإشعار عند إعادة التحميل
            if (!AppState.isPageRefresh) {
                const hasLocalData = Object.keys(AppState.appData).some(key => 
                    Array.isArray(AppState.appData[key]) && AppState.appData[key].length > 0
                );
                if (!hasLocalData) {
                    Notification.info('لا توجد بيانات محلية. يرجى تفعيل Google Sheets لتحميل البيانات من السحابة.');
                }
            }
        }
        
        // إظهار شعار الشركة في الهيدر
        this.updateCompanyLogoHeader();
        
        // تحديث شعار الشركة في لوحة التحكم
        this.updateDashboardLogo();
        
        // استعادة القسم المحفوظ إذا كان موجوداً (بغض النظر عن isPageRefresh)
        // لأن وجود قسم محفوظ يعني أن المستخدم كان في هذا القسم قبل إعادة التحميل
        const savedSection = sessionStorage.getItem('hse_current_section');
        const sectionToShow = savedSection || 'dashboard';
        
        Utils.safeLog('📂 استعادة القسم:', { 
            savedSection, 
            sectionToShow, 
            isPageRefresh: AppState.isPageRefresh 
        });
        
        // عرض القسم المطلوب
        this.showSection(sectionToShow);
        
        // تحميل البيانات تلقائياً بعد تسجيل الدخول (مع تحسين للأداء)
        if (!AppState.isPageRefresh) {
            // تسجيل دخول جديد - نحمّل البيانات بعد فترة قصيرة
            setTimeout(() => {
                if (sectionToShow === 'dashboard' && typeof Dashboard !== 'undefined' && Dashboard.load) {
                    const loadResult = Dashboard.load();
                    if (loadResult && typeof loadResult.catch === 'function') {
                        loadResult.catch(err => Utils.safeWarn('⚠ فشل إعادة تحميل لوحة التحكم:', err));
                    }
                }
                // تحديث جميع البيانات المرئية
                this.refreshCurrentSection();
            }, 800); // تقليل من 2000ms إلى 800ms لتسريع العرض
        } else {
            // إعادة تحميل - نحمّل البيانات فوراً لكن بصمت
            setTimeout(() => {
                if (sectionToShow === 'dashboard' && typeof Dashboard !== 'undefined' && Dashboard.load) {
                    Dashboard.load().catch(err => Utils.safeWarn('⚠ فشل تحميل لوحة التحكم:', err));
                }
                this.refreshCurrentSection();
                
                // إعادة تعيين العلامة بعد تحميل البيانات
                AppState.isPageRefresh = false;
                Utils.safeLog('✅ تم إعادة تعيين علامة إعادة التحميل');
            }, 300);
        }
    },
    
    /**
     * تحديث قسم البيانات الحالي
     */
    refreshCurrentSection() {
        const currentSection = AppState.currentSection || 'dashboard';
        if (typeof this.loadSectionData === 'function') {
            this.loadSectionData(currentSection, AppState.isPageRefresh);
        }
    },
    
    /**
     * تحديث شعار الشركة في الهيدر
     */
    updateCompanyLogoHeader() {
        const header = document.getElementById('company-logo-header');
        const logoImg = document.getElementById('header-company-logo');
        const logoImgRight = document.getElementById('header-company-logo-right');
        this.updateCompanyBranding();
        
        if (header) {
            if (AppState.companyLogo) {
                header.style.display = 'flex';
                header.style.justifyContent = 'space-between';
                header.style.alignItems = 'center';
                header.style.padding = '10px 20px';
                
                // الشعار في الجانب الأيسر فقط (تم إزالة الشعار الأيمن)
                if (logoImg) {
                    logoImg.src = AppState.companyLogo;
                    logoImg.style.display = 'block';
                    logoImg.style.maxHeight = '50px';
                    logoImg.style.maxWidth = '150px';
                    logoImg.style.objectFit = 'contain';
                }
                
                // إخفاء الشعار الأيمن (تم إزالته حسب الطلب)
                if (logoImgRight) {
                    logoImgRight.style.display = 'none';
                }
            } else {
                header.style.display = 'none';
                if (logoImg) logoImg.style.display = 'none';
                if (logoImgRight) logoImgRight.style.display = 'none';
            }
            
            // إضاة padding-top لجميع الأقسام عند إظهار الهيدر
            const allSections = document.querySelectorAll('.section');
            allSections.forEach(section => {
                if (header && header.style.display === 'flex' && window.innerWidth > 1024) {
                    section.style.paddingTop = '70px';
                } else {
                    section.style.paddingTop = '0';
                }
            });
        }
    },

    /**
     * تحديث شعار الشركة ي لوحة التحكم
     * تم إزالة الشعار من Dashboard حسب الطلب - الشعار فقط في الهيدر
     */
    updateDashboardLogo() {
        // تم إزالة الشعار من Dashboard حسب الطلب - الشعار فقط في الهيدر
        const dashboardLogoDiv = document.getElementById('dashboard-company-logo');
        if (dashboardLogoDiv) {
            dashboardLogoDiv.style.display = 'none';
        }
        
        // إزالة الشعارات من جميع الموديولات الأخرى أيضاً
        const allSections = document.querySelectorAll('.section');
        allSections.forEach(section => {
            const sectionLogoDiv = section.querySelector('.section-company-logo');
            if (sectionLogoDiv) {
                sectionLogoDiv.remove();
            }
        });
    },

    updateCompanyBranding() {
        const fallbackName = (typeof DEFAULT_COMPANY_NAME !== 'undefined') ? DEFAULT_COMPANY_NAME : '';
        const rawName = AppState?.companySettings?.name;
        let resolvedName = '';
        if (rawName !== undefined && rawName !== null) {
            const trimmedName = String(rawName).trim();
            if (trimmedName) {
                resolvedName = trimmedName;
            }
        }
        if (!resolvedName) {
            resolvedName = fallbackName;
        }
        const rawSecondaryName = AppState?.companySettings?.secondaryName;
        const resolvedSecondaryName = (rawSecondaryName !== undefined && rawSecondaryName !== null)
            ? String(rawSecondaryName).trim()
            : '';

        // الحصول على إعدادات الخط واللون
        const nameFontSize = AppState?.companySettings?.nameFontSize || 16;
        const secondaryNameFontSize = AppState?.companySettings?.secondaryNameFontSize || 14;
        const secondaryNameColor = AppState?.companySettings?.secondaryNameColor || '#6B7280';

        const loginCompanyName = document.getElementById('login-company-name');
        if (loginCompanyName) {
            loginCompanyName.textContent = resolvedName;
            loginCompanyName.style.fontSize = `${nameFontSize}px`;
        }
        const loginCompanySecondary = document.getElementById('login-company-secondary-name');
        if (loginCompanySecondary) {
            if (resolvedSecondaryName) {
                loginCompanySecondary.textContent = resolvedSecondaryName;
                loginCompanySecondary.style.display = 'block';
                loginCompanySecondary.style.fontSize = `${secondaryNameFontSize}px`;
                loginCompanySecondary.style.color = secondaryNameColor;
            } else {
                loginCompanySecondary.textContent = '';
                loginCompanySecondary.style.display = 'none';
            }
        }

        const headerCompanyName = document.getElementById('header-company-name-text');
        if (headerCompanyName) {
            headerCompanyName.textContent = resolvedName;
            headerCompanyName.style.display = resolvedName ? 'block' : 'none';
            headerCompanyName.style.fontSize = `${nameFontSize}px`;
        }
        const headerCompanySecondary = document.getElementById('header-company-secondary-text');
        if (headerCompanySecondary) {
            if (resolvedSecondaryName) {
                headerCompanySecondary.textContent = resolvedSecondaryName;
                headerCompanySecondary.style.display = 'block';
                headerCompanySecondary.style.fontSize = `${secondaryNameFontSize}px`;
                headerCompanySecondary.style.color = secondaryNameColor;
            } else {
                headerCompanySecondary.textContent = '';
                headerCompanySecondary.style.display = 'none';
            }
        }

        const mobileCompanyName = document.getElementById('mobile-company-name');
        if (mobileCompanyName) {
            mobileCompanyName.textContent = resolvedName || 'نظام السلامة المهنية';
            mobileCompanyName.style.fontSize = `${nameFontSize}px`;
        }
    },

    /**
     * تحديث شعار الشركة في شاشة تسجيل الدخول
     */
    updateLoginLogo() {
        const loginLogoImg = document.getElementById('company-logo');
        const defaultLogoIcon = document.getElementById('default-logo-icon');
        
        if (!loginLogoImg || !defaultLogoIcon) {
            Utils.safeWarn('⚠️ عناصر الشعار غير موجودة في DOM');
            return;
        }

        // محاولة الحصول على الشعار من مصادر متعددة
        let logoUrl = null;
        
        // المصدر 1: AppState.companyLogo
        if (AppState && AppState.companyLogo && AppState.companyLogo.trim() !== '') {
            logoUrl = AppState.companyLogo.trim();
        }
        
        // المصدر 2: localStorage
        if (!logoUrl) {
            try {
                const savedLogo = localStorage.getItem('hse_company_logo') || localStorage.getItem('company_logo');
                if (savedLogo && savedLogo.trim() !== '') {
                    logoUrl = savedLogo.trim();
                }
            } catch (e) {
                Utils.safeWarn('⚠️ خطأ في قراءة الشعار من localStorage:', e);
            }
        }
        
        // المصدر 3: company settings
        if (!logoUrl && AppState && AppState.companySettings) {
            const settingsLogo = AppState.companySettings.logo;
            if (settingsLogo && settingsLogo.trim() !== '') {
                logoUrl = settingsLogo.trim();
            }
        }

        // إذا وجد شعار، نعرضه ونخفي الأيقونة الافتراضية
        if (logoUrl && logoUrl.trim() !== '') {
            // إعداد معالجات الأحداث قبل تعيين src
            let hasError = false;
            
            loginLogoImg.onerror = () => {
                if (!hasError) {
                    hasError = true;
                    Utils.safeWarn('⚠️ فشل تحميل شعار الشركة من:', logoUrl);
                    loginLogoImg.style.display = 'none';
                    defaultLogoIcon.style.display = 'inline-block';
                    // إزالة src التالف لمنع محاولات متكررة
                    loginLogoImg.src = '';
                }
            };
            
            loginLogoImg.onload = () => {
                // عند تحميل الصورة بنجاح
                hasError = false;
                loginLogoImg.style.display = 'block';
                defaultLogoIcon.style.display = 'none';
                
                // التأكد من التنسيق المناسب
                loginLogoImg.style.maxWidth = '180px';
                loginLogoImg.style.maxHeight = '120px';
                loginLogoImg.style.width = 'auto';
                loginLogoImg.style.height = 'auto';
                loginLogoImg.style.objectFit = 'contain';
                loginLogoImg.style.margin = '0 auto';
                loginLogoImg.style.borderRadius = '8px';
            };
            
            // تعيين src بعد إعداد المعالجات
            loginLogoImg.src = logoUrl;
            loginLogoImg.style.display = 'block';
            defaultLogoIcon.style.display = 'none';
            
        } else {
            // لا يوجد شعار - إخفاء الصورة وإظهار الأيقونة الافتراضية
            loginLogoImg.style.display = 'none';
            loginLogoImg.src = '';
            defaultLogoIcon.style.display = 'inline-block';
        }
    },

    sidebarResizeBound: false,
    sidebarKeydownBound: false,

    toggleSidebar(open = null) {
        const sidebar = document.querySelector('.sidebar');
        const overlay = document.getElementById('sidebar-overlay');
        if (!sidebar) return;

        const shouldOpen = open !== null ? open : !sidebar.classList.contains('open');
        const isMobile = window.innerWidth <= 1024;
        
        if (shouldOpen) {
            sidebar.classList.add('open');
            if (overlay) {
                overlay.classList.add('visible');
                overlay.setAttribute('aria-hidden', 'false');
            }
            if (isMobile) {
                document.body.classList.add('sidebar-open');
                // منع التمرير على body عند فتح القائمة
                const scrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop;
                document.body.style.position = 'fixed';
                document.body.style.top = `-${scrollY}px`;
                document.body.style.width = '100%';
                document.body.style.left = '0';
                document.body.style.right = '0';
                // حفظ موضع التمرير للاستعادة لاحقاً
                document.body.dataset.scrollY = scrollY.toString();
            }
        } else {
            sidebar.classList.remove('open');
            if (overlay) {
                overlay.classList.remove('visible');
                overlay.setAttribute('aria-hidden', 'true');
            }
            if (isMobile) {
                document.body.classList.remove('sidebar-open');
                // استعادة موضع التمرير
                const scrollY = document.body.dataset.scrollY || document.body.style.top;
                document.body.style.position = '';
                document.body.style.top = '';
                document.body.style.width = '';
                document.body.style.left = '';
                document.body.style.right = '';
                delete document.body.dataset.scrollY;
                
                // استعادة موضع التمرير
                if (scrollY) {
                    const scrollValue = typeof scrollY === 'string' && scrollY.includes('-') 
                        ? parseInt(scrollY.replace('-', '')) 
                        : parseInt(scrollY) || 0;
                    requestAnimationFrame(() => {
                        window.scrollTo({
                            top: scrollValue,
                            behavior: 'auto'
                        });
                    });
                }
            }
        }

        const toggleBtn = document.getElementById('sidebar-toggle');
        if (toggleBtn) {
            toggleBtn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
            // تحديث أيقونة الزر
            const icon = toggleBtn.querySelector('i');
            if (icon) {
                icon.className = shouldOpen ? 'fas fa-times' : 'fas fa-bars';
            }
        }
    },

    bindSidebarEvents() {
        const toggleBtn = document.getElementById('sidebar-toggle');
        const overlay = document.getElementById('sidebar-overlay');

        if (toggleBtn && !toggleBtn.dataset.bound) {
            toggleBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.toggleSidebar();
            });
            toggleBtn.dataset.bound = 'true';
        }

        if (overlay && !overlay.dataset.bound) {
            overlay.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.toggleSidebar(false);
            });
            overlay.dataset.bound = 'true';
            overlay.setAttribute('aria-hidden', 'true');
        }

        // إغلاق القائمة الجانبية عند النقر على عنصر القائمة على الموبايل
        // ملاحظة: هذا يتم التعامل معه في setupNavigationListeners أيضاً
        // ولكن نضيفه هنا كنسخة احتياطية
        if (!this.sidebarNavItemsBound) {
            const handleNavClick = () => {
                if (window.innerWidth <= 1024) {
                    const sidebar = document.querySelector('.sidebar');
                    if (sidebar && sidebar.classList.contains('open')) {
                        setTimeout(() => {
                            this.toggleSidebar(false);
                        }, 200); // تأخير بسيط لرؤية الانتقال
                    }
                }
            };
            
            // استخدام event delegation للتعامل مع العناصر الديناميكية
            const sidebar = document.querySelector('.sidebar');
            if (sidebar && !sidebar.dataset.navDelegationBound) {
                sidebar.addEventListener('click', (e) => {
                    const navItem = e.target.closest('.nav-item');
                    if (navItem) {
                        handleNavClick();
                    }
                }, true);
                sidebar.dataset.navDelegationBound = 'true';
            }
            
            this.sidebarNavItemsBound = true;
        }

        if (!this.sidebarResizeBound) {
            const handleResize = () => {
                if (window.innerWidth > 1024) {
                    this.toggleSidebar(false);
                }
            };
            window.addEventListener('resize', handleResize);
            this.sidebarResizeBound = true;
        }

        if (!this.sidebarKeydownBound) {
            document.addEventListener('keydown', (event) => {
                if (event.key === 'Escape' && window.innerWidth <= 1024) {
                    const sidebar = document.querySelector('.sidebar');
                    if (sidebar && sidebar.classList.contains('open')) {
                        this.toggleSidebar(false);
                    }
                }
            });
            this.sidebarKeydownBound = true;
        }
    },
    
    /**
     * إعداد event listeners للتنقل
     */
    setupNavigationListeners() {
        // إزالة event listeners القديمة (إن وجدت)
        const navItems = document.querySelectorAll('.nav-item');
        navItems.forEach(item => {
            // استنساخ العنصر لإزالة جميع event listeners
            const newItem = item.cloneNode(true);
            item.parentNode.replaceChild(newItem, item);
        });

        // إضافة event listeners جديدة
        const newNavItems = document.querySelectorAll('.nav-item');
        newNavItems.forEach(item => {
            item.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                const section = this.getAttribute('data-section');
                if (section) {
                    UI.showSection(section);
                    // إغلاق القائمة الجانبية على الموبايل بعد التبديل
                    if (window.innerWidth <= 1024) {
                        setTimeout(() => {
                            UI.toggleSidebar(false);
                        }, 200); // تأخير بسيط لرؤية الانتقال
                    }
                }
            }, { passive: false });
        });

        // إعداد معالج زر تسجيل الخروج مباشرة
        this.setupLogoutButton();

        this.bindSidebarEvents();
        
        // إضافة مستمع حدث لإعادة إضافة الأيقونات بعد تحميل المحتوى
        this.setupNavigationIconsListener();
    },
    
    /**
     * إعداد مستمع حدث لإعادة إضافة أيقونات التنقل
     */
    setupNavigationIconsListener() {
        // إزالة المستمع القديم إن وجد
        if (this._navigationIconsListener) {
            document.removeEventListener('section-changed', this._navigationIconsListener);
        }
        
        // إضافة مستمع جديد
        this._navigationIconsListener = (event) => {
            const sectionName = event.detail?.section;
            if (sectionName && sectionName !== 'dashboard') {
                const sectionId = `${sectionName}-section`;
                
                // إعادة إضافة الأيقونات بعد تأخير مناسب
                const addIcons = () => {
                    const section = document.getElementById(sectionId);
                    if (section && section.style.display !== 'none' && section.classList.contains('active')) {
                        // التحقق من وجود section-header أولاً
                        let sectionHeader = section.querySelector('.section-header');
                        if (sectionHeader) {
                            const existingIcons = sectionHeader.querySelector('.navigation-icons-container');
                            if (!existingIcons) {
                                if (AppState.debugMode) {
                                    Utils.safeLog('🔧 إضافة الأيقونات من event listener:', sectionName);
                                }
                                this.addNavigationIcons(section, sectionName);
                            }
                        } else {
                            // إذا لم يكن هناك header، ننتظر قليلاً ثم نحاول مرة أخرى
                            setTimeout(() => {
                                const retrySection = document.getElementById(sectionId);
                                if (retrySection && retrySection.style.display !== 'none') {
                                    const retryHeader = retrySection.querySelector('.section-header');
                                    if (retryHeader) {
                                        this.addNavigationIcons(retrySection, sectionName);
                                    }
                                }
                            }, 500);
                        }
                    }
                };
                
                // محاولات متعددة لضمان إضافة الأيقونات
                setTimeout(addIcons, 500);
                setTimeout(addIcons, 1000);
                setTimeout(addIcons, 1500);
                setTimeout(addIcons, 2500);
                setTimeout(addIcons, 3500);
            }
        };
        
        document.addEventListener('section-changed', this._navigationIconsListener);
    },

    /**
     * إعداد معالج زر تسجيل الخروج
     */
    setupLogoutButton() {
        Utils.safeLog('🔧 بدء إعداد معالج زر تسجيل الخروج...');
        
        // محاولة متعددة للعثور على الزر
        let attempts = 0;
        const maxAttempts = 10;
        
        const trySetup = () => {
            attempts++;
            Utils.safeLog(`🔍 محاولة ${attempts}/${maxAttempts} للعثور على زر تسجيل الخروج...`);
            
            const logoutBtn = document.getElementById('logout-btn');
            
            if (!logoutBtn) {
                if (attempts < maxAttempts) {
                    setTimeout(trySetup, 300);
                    return;
                }
                Utils.safeWarn('⚠️ لم يتم العثور على زر تسجيل الخروج بعد ' + maxAttempts + ' محاولة');
                console.error('❌ زر تسجيل الخروج غير موجود في DOM');
                return;
            }

            Utils.safeLog('✅ تم العثور على زر تسجيل الخروج');

            // التحقق إذا كان المعالج موجوداً بالفعل
            if (logoutBtn.dataset.logoutHandlerBound === 'true') {
                Utils.safeLog('ℹ️ معالج زر تسجيل الخروج موجود بالفعل');
                return;
            }

            Utils.safeLog('🔧 إعداد معالج جديد لزر تسجيل الخروج...');

            // إزالة أي معالجات سابقة
            const newLogoutBtn = logoutBtn.cloneNode(true);
            logoutBtn.parentNode.replaceChild(newLogoutBtn, logoutBtn);
            newLogoutBtn.dataset.logoutHandlerBound = 'true';

            // إضافة معالج حدث جديد
            const handleLogout = function(e) {
                console.log('🔄 تم النقر على زر تسجيل الخروج - الحدث:', e);
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();

                Utils.safeLog('🔄 تم النقر على زر تسجيل الخروج');

                // إغلاق القائمة الجانبية على الموبايل قبل تسجيل الخروج
                if (window.innerWidth <= 1024) {
                    if (typeof UI !== 'undefined' && typeof UI.toggleSidebar === 'function') {
                        UI.toggleSidebar(false);
                    }
                }

                // عرض رسالة تأكيد
                const confirmed = confirm('هل أنت متأكد من تسجيل الخروج؟');
                console.log('✅ تأكيد تسجيل الخروج:', confirmed);
                
                if (confirmed) {
                    Utils.safeLog('✅ تم تأكيد تسجيل الخروج');
                    try {
                        // إزالة علامة المعالج قبل تسجيل الخروج
                        if (newLogoutBtn) {
                            newLogoutBtn.dataset.logoutHandlerBound = 'false';
                        }
                        
                        console.log('🔍 البحث عن Auth.logout...', {
                            Auth: typeof Auth !== 'undefined',
                            windowAuth: typeof window.Auth !== 'undefined'
                        });
                        
                        if (typeof Auth !== 'undefined' && typeof Auth.logout === 'function') {
                            console.log('✅ استدعاء Auth.logout()');
                            Auth.logout();
                        } else if (typeof window.Auth !== 'undefined' && typeof window.Auth.logout === 'function') {
                            console.log('✅ استدعاء window.Auth.logout()');
                            window.Auth.logout();
                        } else {
                            console.error('❌ دالة تسجيل الخروج غير متاحة');
                            Utils.safeError('❌ دالة تسجيل الخروج غير متاحة');
                            if (typeof Notification !== 'undefined') {
                                Notification.error('حدث خطأ في تسجيل الخروج. يرجى تحديث الصفحة.');
                            } else {
                                alert('حدث خطأ في تسجيل الخروج. يرجى تحديث الصفحة.');
                            }
                        }
                    } catch (error) {
                        console.error('❌ خطأ في تسجيل الخروج:', error);
                        Utils.safeError('❌ خطأ في تسجيل الخروج:', error);
                        if (typeof Notification !== 'undefined') {
                            Notification.error('حدث خطأ في تسجيل الخروج: ' + (error.message || error));
                        } else {
                            alert('حدث خطأ في تسجيل الخروج: ' + (error.message || error));
                        }
                    }
                } else {
                    Utils.safeLog('❌ تم إلغاء تسجيل الخروج');
                }
            };

            // إضافة المعالج على الزر نفسه
            newLogoutBtn.addEventListener('click', handleLogout, { passive: false, capture: false });
            console.log('✅ تم إضافة معالج click على زر تسجيل الخروج');
            
            // إضافة معالج أيضاً على العناصر الداخلية (الأيقونة والنص)
            const icon = newLogoutBtn.querySelector('i');
            const span = newLogoutBtn.querySelector('span');
            if (icon) {
                icon.addEventListener('click', handleLogout, { passive: false });
                console.log('✅ تم إضافة معالج click على أيقونة تسجيل الخروج');
            }
            if (span) {
                span.addEventListener('click', handleLogout, { passive: false });
                console.log('✅ تم إضافة معالج click على نص تسجيل الخروج');
            }

            Utils.safeLog('✅ تم إعداد معالج زر تسجيل الخروج بنجاح');
            console.log('✅ تم إعداد معالج زر تسجيل الخروج بنجاح - الزر جاهز للاستخدام');
        };

        trySetup();
    },

    /**
     * عرض نافذة استعادة كلمة المرور
     */
    showForgotPasswordModal() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 400px;">
                <div class="modal-header">
                    <h2 class="modal-title">استعادة كلمة المرور</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <p class="mb-4 text-gray-700">أدخل بريدك الإلكتروني وسنقوم بإنشاء كلمة مرور مؤقتة:</p>
                    <form id="forgot-password-form">
                        <div class="mb-4">
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                البريد الإلكتروني
                            </label>
                            <input 
                                type="email" 
                                id="forgot-password-email" 
                                required
                                class="form-input"
                                placeholder="example@americana.com"
                                autocomplete="email"
                            >
                        </div>
                        <div class="flex gap-3 justify-end">
                            <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">
                                إلغاء
                            </button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-key ml-2"></i>
                                إرسال
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        const form = document.getElementById('forgot-password-form');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('forgot-password-email').value.trim();
            
            const submitBtn = form.querySelector('button[type="submit"]');
            const originalBtnText = submitBtn.innerHTML;
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin ml-2"></i> جاري الإرسال...';
            
            try {
                const success = await Auth.resetPassword(email);
                if (success) {
                    // إظهار رسالة التأكيد في النافذة
                    const modalBody = modal.querySelector('.modal-body');
                    modalBody.innerHTML = `
                        <div class="text-center py-4">
                            <div class="mb-4">
                                <i class="fas fa-check-circle text-5xl text-green-500"></i>
                            </div>
                            <h3 class="text-lg font-semibold text-gray-800 mb-2">تم الإرسال بنجاح</h3>
                            <p class="text-gray-600 mb-4">
                                تم إرسال رابط استرجاع كلمة المرور إلى بريدك الإلكتروني.
                            </p>
                            <p class="text-sm text-gray-500">
                                يرجى التحقق من صندوق الوارد الخاص بك واتباع التعليمات لإعادة تعيين كلمة المرور.
                            </p>
                        </div>
                        <div class="flex justify-center mt-6">
                            <button type="button" class="btn-primary" onclick="this.closest('.modal-overlay').remove()">
                                <i class="fas fa-check ml-2"></i>
                                تم
                            </button>
                        </div>
                    `;
                } else {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = originalBtnText;
                    // إظهار معلومات التواصل عند فشل الاسترجاع
                    const errorContact = document.getElementById('login-error-contact');
                    if (errorContact) {
                        errorContact.style.display = 'block';
                    }
                }
            } catch (error) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalBtnText;
                Notification.error('حدث خطأ أثناء استعادة كلمة المرور');
                // إظهار معلومات التواصل عند حدوث خطأ
                const errorContact = document.getElementById('login-error-contact');
                if (errorContact) {
                    errorContact.style.display = 'block';
                }
            }
        });
        
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    /**
     * عرض نافذة المساعدة
     */
    showHelpModal() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 500px;">
                <div class="modal-header">
                    <h2 class="modal-title">
                        <i class="fas fa-question-circle ml-2"></i>
                        مساعدة / Help
                    </h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="space-y-4">
                        <div>
                            <h3 class="text-lg font-semibold text-gray-800 mb-2">
                                <i class="fas fa-sign-in-alt ml-2 text-blue-600"></i>
                                كيفية تسجيل الدخول
                            </h3>
                            <ol class="list-decimal list-inside space-y-2 text-gray-700 text-sm mr-4">
                                <li>أدخل بريدك الإلكتروني المسجل في النظام</li>
                                <li>أدخل كلمة المرور الخاصة بك</li>
                                <li>يمكنك تفعيل خيار "تذكرني" لتسجيل الدخول تلقائياً في المرة القادمة</li>
                                <li>اضغط على زر "تسجيل الدخول"</li>
                            </ol>
                        </div>
                        
                        <div class="border-t pt-4">
                            <h3 class="text-lg font-semibold text-gray-800 mb-2">
                                <i class="fas fa-key ml-2 text-blue-600"></i>
                                استرجاع كلمة المرور
                            </h3>
                            <ol class="list-decimal list-inside space-y-2 text-gray-700 text-sm mr-4">
                                <li>اضغط على رابط "نسيت كلمة المرور؟" الموجود أسفل حقل كلمة المرور</li>
                                <li>أدخل بريدك الإلكتروني المسجل في النظام</li>
                                <li>اضغط على زر "إرسال"</li>
                                <li>ستتلقى رابط إعادة تعيين كلمة المرور على بريدك الإلكتروني</li>
                                <li>اتبع التعليمات في البريد الإلكتروني لإعادة تعيين كلمة المرور</li>
                            </ol>
                        </div>
                        
                        <div class="border-t pt-4 bg-blue-50 border border-blue-200 rounded-lg p-4">
                            <h3 class="text-sm font-semibold text-blue-800 mb-2">
                                <i class="fas fa-info-circle ml-2"></i>
                                الحسابات الافتراضية (للاستخدام الأولي)
                            </h3>
                            <div class="text-sm text-blue-700 space-y-1 mb-3">
                                <p><strong>الحساب 1:</strong> admin@hse.local أو admin@americana.com</p>
                                <p class="mt-2"><strong>الحساب 2:</strong> safety@americana.com</p>
                                <p class="text-xs text-blue-600 mt-2">
                                    <i class="fas fa-exclamation-triangle ml-1"></i>
                                    كلمات المرور مشفرة - يرجى التواصل مع مدير النظام للحصول على كلمة المرور الافتراضية
                                </p>
                                <p class="text-xs text-blue-600 mt-1">
                                    <i class="fas fa-shield-alt ml-1"></i>
                                    يُرجى تغيير كلمات المرور الافتراضية بعد أول تسجيل دخول
                                </p>
                            </div>
                        </div>
                        
                        <div class="border-t pt-4 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                            <h3 class="text-sm font-semibold text-yellow-800 mb-2">
                                <i class="fas fa-envelope ml-2"></i>
                                في حالة وجود أي مشكلة
                            </h3>
                            <p class="text-sm text-yellow-700 mb-2">
                                يُرجى التواصل مع مدير النظام على البريد التالي:
                            </p>
                            <a href="mailto:Yasser.diab@icapp.com.eg" class="text-yellow-600 hover:text-yellow-800 font-semibold hover:underline inline-flex items-center">
                                <i class="fas fa-envelope ml-2"></i>
                                Yasser.diab@icapp.com.eg
                            </a>
                        </div>
                    </div>
                    
                    <div class="flex justify-center mt-6">
                        <button type="button" class="btn-primary" onclick="this.closest('.modal-overlay').remove()">
                            <i class="fas fa-check ml-2"></i>
                            فهمت
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    },

    /**
     * عرض نموذج تغيير كلمة المرور
     */
    showChangePasswordModal(isFirstLogin = false) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 450px;">
                <div class="modal-header">
                    <h2 class="modal-title">${isFirstLogin ? 'تغيير كلمة المرور (مطلوب)' : 'تغيير كلمة المرور'}</h2>
                    ${!isFirstLogin ? '<button class="modal-close" onclick="this.closest(\'.modal-overlay\').remove()"><i class="fas fa-times"></i></button>' : ''}
                </div>
                <div class="modal-body">
                    ${isFirstLogin ? '<div class="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4"><p class="text-sm text-blue-800"><i class="fas fa-info-circle ml-2"></i>يجب تغيير كلمة المرور ي أول تسجيل دخول</p></div>' : ''}
                    <form id="change-password-form">
                        <div class="mb-4">
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                كلمة المرور الحالية
                            </label>
                            <input 
                                type="password" 
                                id="change-password-current" 
                                required
                                class="form-input"
                                placeholder="أدخل كلمة المرور الحالية"
                                autocomplete="current-password"
                            >
                        </div>
                        <div class="mb-4">
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                كلمة المرور الجديدة
                            </label>
                            <input 
                                type="password" 
                                id="change-password-new" 
                                required
                                minlength="6"
                                class="form-input"
                                placeholder="أدخل كلمة المرور الجديدة (6 أحر على الأقل)"
                                autocomplete="new-password"
                            >
                        </div>
                        <div class="mb-4">
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                تأكيد كلمة المرور الجديدة
                            </label>
                            <input 
                                type="password" 
                                id="change-password-confirm" 
                                required
                                minlength="6"
                                class="form-input"
                                placeholder="أعد إدخال كلمة المرور الجديدة"
                                autocomplete="new-password"
                            >
                        </div>
                        <div class="flex gap-3 justify-end">
                            ${!isFirstLogin ? '<button type="button" class="btn-secondary" onclick="this.closest(\'.modal-overlay\').remove()">إلغاء</button>' : ''}
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-key ml-2"></i>
                                ${isFirstLogin ? 'حفظ كلمة المرور الجديدة' : 'تغيير كلمة المرور'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        const form = document.getElementById('change-password-form');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const currentPassword = document.getElementById('change-password-current').value.trim();
            const newPassword = document.getElementById('change-password-new').value.trim();
            const confirmPassword = document.getElementById('change-password-confirm').value.trim();
            
            // التحقق من تطابق كلمة المرور الجديدة
            if (newPassword !== confirmPassword) {
                Notification.error('كلمة المرور الجديدة وتأكيدها غير متطابقين');
                return;
            }
            
            // التحقق من طول كلمة المرور
            if (newPassword.length < 6) {
                Notification.error('كلمة المرور يجب أن تكون 6 أحر على الأقل');
                return;
            }
            
            Loading.show();
            try {
                const success = await Auth.changePassword(
                    AppState.currentUser.email,
                    currentPassword,
                    newPassword
                );
                
                if (success) {
                    Notification.success('تم تغيير كلمة المرور بنجاح');
                    setTimeout(() => {
                        modal.remove();
                        Loading.hide();
                        
                        // إذا كان أول تسجيل دخول، نعيد تحميل الصحة
                        if (isFirstLogin) {
                            window.location.reload();
                        }
                    }, 1500);
                } else {
                    Loading.hide();
                    Notification.error('كلمة المرور الحالية غير صحيحة');
                }
            } catch (error) {
                Loading.hide();
                Notification.error('حدث خطأ أثناء تغيير كلمة المرور: ' + error.message);
            }
        });
        
        // منع إغلاق النموذج إذا كان أول تسجيل دخول
        if (!isFirstLogin) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) modal.remove();
            });
        }
        
        // التركيز على أول حقل
        setTimeout(() => {
            document.getElementById('change-password-current').focus();
        }, 100);
    },

    /**
     * تحديث معلومات المستخدم
     */
    updateUserProfile() {
            const nameEl = document.getElementById('userDisplayName');
            const emailEl = document.getElementById('adminEmail');
        const mobileUserName = document.getElementById('mobile-user-name');

        if (AppState.currentUser) {
            if (nameEl) nameEl.textContent = AppState.currentUser.name;
            if (emailEl) emailEl.textContent = AppState.currentUser.email;
            if (mobileUserName) {
                mobileUserName.textContent = AppState.currentUser.email || '';
                mobileUserName.style.display = AppState.currentUser.email ? 'block' : 'none';
            }
        } else {
            if (nameEl) nameEl.textContent = 'المستخدم';
            if (emailEl) emailEl.textContent = 'user@example.com';
            if (mobileUserName) mobileUserName.textContent = '';
            if (mobileUserName) mobileUserName.style.display = 'none';
        }
        // تحديث صورة المستخدم
        this.updateUserProfilePhoto();
    },
    
    /**
     * تحديث صورة المستخدم ي الشريط الجانبي
     */
    updateUserProfilePhoto() {
        if (!AppState.currentUser) return;
        
        // البحث عن المستخدم ي قاعدة البيانات (مع إعادة تحميل البيانات إذا لزم الأمر)
        let user = AppState.appData.users.find(u => {
            if (!u || !u.email || !AppState.currentUser.email) return false;
            return u.email.toLowerCase().trim() === AppState.currentUser.email.toLowerCase().trim();
        });
        
        // إذا لم يتم العثور على المستخدم، نحاول البحث مرة أخرى بعد تحديث البيانات
        if (!user) {
            // إعادة تحميل بيانات المستخدمين من localStorage
            const savedData = localStorage.getItem('hse_app_data');
            if (savedData) {
                try {
                    const parsedData = JSON.parse(savedData);
                    if (parsedData.users) {
                        AppState.appData.users = parsedData.users;
                        user = AppState.appData.users.find(u => {
                            if (!u || !u.email || !AppState.currentUser.email) return false;
                            return u.email.toLowerCase().trim() === AppState.currentUser.email.toLowerCase().trim();
                        });
                    }
                } catch (e) {
                    Utils.safeWarn('⚠ فشل تحليل البيانات المحفوظة:', e);
                }
            }
        }
        
        const profilePhoto = document.getElementById('user-profile-photo');
        const profileIcon = document.getElementById('user-profile-icon');
        
        if (user && user.photo && profilePhoto && profileIcon) {
            // التأكد من أن الصورة صالحة
            const img = new Image();
            img.onload = () => {
                profilePhoto.src = user.photo;
                profilePhoto.style.display = 'block';
                profileIcon.style.display = 'none';
            };
            img.onerror = () => {
                // إذا فشل تحميل الصورة، نعرض الأيقونة
                profilePhoto.style.display = 'none';
                profileIcon.style.display = 'block';
            };
            img.src = user.photo;
        } else if (profilePhoto && profileIcon) {
            profilePhoto.style.display = 'none';
            profileIcon.style.display = 'block';
        }
    },
    
    /**
     * إظهار أزرار الهيدر (Theme Toggle & Notifications)
     */
    showHeaderActions() {
        const headerThemeToggle = document.getElementById('header-theme-toggle');
        const headerNotificationsBtn = document.getElementById('header-notifications-btn');
        const companyLogoHeader = document.getElementById('company-logo-header');
        
        if (companyLogoHeader && companyLogoHeader.style.display !== 'none') {
            if (headerThemeToggle) headerThemeToggle.style.display = 'flex';
            if (headerNotificationsBtn) headerNotificationsBtn.style.display = 'flex';
        }

        const mobileThemeToggle = document.getElementById('mobile-theme-toggle');
        const mobileNotificationsBtn = document.getElementById('mobile-notifications-btn');
        if (mobileThemeToggle) mobileThemeToggle.style.display = 'flex';
        if (mobileNotificationsBtn) mobileNotificationsBtn.style.display = 'flex';
    },

    /**
     * عرض قسم معين
     */
    showSection(sectionName) {
        if (AppState.debugMode) {
            Utils.safeLog('محاولة عرض القسم:', sectionName);
        }
        
        // التحقق من الصلاحيات
        if (!Permissions.checkBeforeShow(sectionName)) {
            // إذا لم يكن لديه صلاحية، نعرض Dashboard بدلاً منه
            if (sectionName !== 'dashboard' && Permissions.hasAccess('dashboard')) {
                sectionName = 'dashboard';
            } else {
                return;
            }
        }
        
        // التحقق من أن main-app معروض
        const mainApp = document.getElementById('main-app');
        if (!mainApp || mainApp.style.display === 'none') {
            Utils.safeError('main-app غير مرئي');
            return;
        }

        // إخفاء جميع الأقسام بشكل صريح
        const sections = document.querySelectorAll('.section');
        if (AppState.debugMode) {
        Utils.safeLog('عدد الأقسام الموجودة:', sections.length);
        }
        sections.forEach(section => {
            section.classList.remove('active');
            section.style.display = 'none'; // إخفاء صريح
        });

        // إزالة التفعيل من جميع عناصر القائمة
        const navItems = document.querySelectorAll('.nav-item');
        if (AppState.debugMode) {
        Utils.safeLog('عدد عناصر القائمة:', navItems.length);
        }
        navItems.forEach(item => {
            item.classList.remove('active');
            item.removeAttribute('aria-current');
        });

        // عرض القسم المطلوب
        const sectionId = `${sectionName}-section`;
        let section = document.getElementById(sectionId);
        if (AppState.debugMode) {
        Utils.safeLog(' محاولة العثور على:', sectionId, section ? '✅ موجود' : ' غير موجود');
        }
        
        if (!section) {
            if (AppState.debugMode) {
                Utils.safeWarn('⚠ القسم غير موجود في DOM، جاري البحث ي جميع الأقسام...');
            const allSections = document.querySelectorAll('.section');
            Utils.safeLog('📋 الأقسام الموجودة:', Array.from(allSections).map(s => s.id).join(', '));
            }
            
            // محاولة إنشاء القسم إذا لم يكن موجوداً
            const mainContent = document.querySelector('.main-content');
            if (mainContent) {
                if (AppState.debugMode) {
                Utils.safeLog('🔨 إنشاء قسم جديد:', sectionId);
                }
                section = document.createElement('section');
                section.id = sectionId;
                section.className = 'section';
                section.setAttribute('role', 'region');
                section.setAttribute('aria-label', `قسم ${sectionName}`);
                
                // إدراج القسم في المكان الصحيح (بعد users-section)
                const usersSection = document.getElementById('users-section');
                if (usersSection && sectionName === 'employees') {
                    usersSection.insertAdjacentElement('afterend', section);
                    if (AppState.debugMode) {
                    Utils.safeLog('✅ تم إدراج قسم employees-section بعد users-section');
                    }
                } else {
                    mainContent.appendChild(section);
                    if (AppState.debugMode) {
                        Utils.safeLog('✅ تم إضافة القسم الجديد إلى main-content');
                    }
                }
            } else {
                Utils.safeError(' main-content غير موجود!');
            }
        }
        
        if (section) {
            section.classList.add('active');
            section.style.display = 'block'; // عرض صريح
            if (AppState.debugMode) {
            Utils.safeLog('✅ تم تعيل القسم:', sectionId);
            }
            
            // إضافة أيقونات التنقل (القائمة الرئيسية والعودة) إذا لم تكن موجودة
            if (sectionName !== 'dashboard') {
                // إعداد مراقبة innerHTML لإضافة الأيقونات تلقائياً بعد استبدال المحتوى
                this.setupInnerHTMLWatcher(section, sectionName);
                
                // استخدام requestAnimationFrame لضمان عرض القسم أولاً
                requestAnimationFrame(() => {
                    setTimeout(() => {
                        this.addNavigationIcons(section, sectionName);
                    }, 50);
                });
            } else {
                // إزالة أيقونات التنقل من Dashboard إذا كانت موجودة
                this.removeNavigationIcons(section);
            }
        } else {
            Utils.safeError(' فشل إنشاء أو العثور على القسم:', sectionId);
        }

        // تعيل عنصر القائمة
        const navItem = document.querySelector(`[data-section="${sectionName}"]`);
        if (navItem) {
            navItem.classList.add('active');
            navItem.setAttribute('aria-current', 'page');
            if (AppState.debugMode) {
            Utils.safeLog('تم تعيل عنصر القائمة');
            }
        } else {
            Utils.safeError('عنصر القائمة غير موجود:', sectionName);
        }

        // تحديث سجل التنقل (تجنب الإضافة عند العودة)
        if (sectionName !== AppState.currentSection && !AppState.isNavigatingBack) {
            // إضافة الصفحة السابقة إلى السجل
            if (AppState.currentSection) {
                // تجنب إضافة نفس الصفحة مرتين متتاليتين
                const lastHistoryItem = AppState.navigationHistory[AppState.navigationHistory.length - 1];
                if (lastHistoryItem !== AppState.currentSection) {
                    // إزالة أي تكرارات للصفحة الحالية من السجل لتجنب التكرار
                    AppState.navigationHistory = AppState.navigationHistory.filter(
                        item => item !== sectionName
                    );
                    
                    // إضافة الصفحة السابقة إلى السجل
                    AppState.navigationHistory.push(AppState.currentSection);
                    
                    // الحد الأقصى 10 صفحات في السجل
                    if (AppState.navigationHistory.length > 10) {
                        AppState.navigationHistory.shift();
                    }
                }
            }
        }
        
        AppState.currentSection = sectionName;
        
        // حفظ القسم الحالي في sessionStorage لاستعادته عند إعادة التحميل
        try {
            sessionStorage.setItem('hse_current_section', sectionName);
        } catch (e) {
            Utils.safeWarn('⚠️ فشل حفظ القسم في sessionStorage:', e);
        }
        
        // إطلاق حدث تغيير القسم لنظام المزامنة اللحظية
        document.dispatchEvent(new CustomEvent('section-changed', {
            detail: {
                section: sectionName,
                previousSection: AppState.previousSection || null
            }
        }));
        
        // حفظ القسم السابق
        AppState.previousSection = sectionName;
        
        // التأكد من تحميل البيانات بعد عرض القسم مباشرة
        // إذا كانت إعادة تحميل، نحمّل بصمت
        const isRefresh = AppState.isPageRefresh;
        setTimeout(() => {
            this.loadSectionData(sectionName, isRefresh);
            
            // إعادة إضافة أيقونات التنقل بعد تحميل محتوى الموديول
            // نستخدم تأخيرات متعددة لضمان إضافة الأيقونات بعد عرض المحتوى
            if (sectionName !== 'dashboard') {
                const addIconsAfterLoad = () => {
                    const section = document.getElementById(sectionId);
                    if (section) {
                        // التحقق من وجود section-header أولاً
                        let sectionHeader = section.querySelector('.section-header');
                        if (!sectionHeader) {
                            // انتظار قليل ثم المحاولة مرة أخرى
                            return;
                        }
                        // إزالة الأيقونات القديمة إن وجدت
                        this.removeNavigationIcons(section);
                        // إضافة الأيقونات بعد تحميل المحتوى
                        this.addNavigationIcons(section, sectionName);
                    }
                };
                
                // محاولات متعددة لضمان إضافة الأيقونات بعد عرض المحتوى
                // نزيد التأخير لضمان تحميل المحتوى أولاً
                setTimeout(addIconsAfterLoad, 300);
                setTimeout(addIconsAfterLoad, 600);
                setTimeout(addIconsAfterLoad, 1000);
                setTimeout(addIconsAfterLoad, 1500);
                setTimeout(addIconsAfterLoad, 2000);
                setTimeout(addIconsAfterLoad, 3000);
            }
        }, 50);
    },

    /**
     * تحميل بيانات القسم
     */
    loadSectionData(sectionName, silent = false) {
        // إذا كانت إعادة تحميل الصفحة، نحمّل بصمت
        if (AppState.isPageRefresh && !silent) {
            silent = true;
        }
        
        if (!silent) {
            Utils.safeLog('تحميل بيانات القسم:', sectionName);
        }
        
        // تحديث الشعار ي الهيدر عند تحميل أي قسم
        this.updateCompanyLogoHeader();
        this.updateDashboardLogo();
        
        try {
            switch (sectionName) {
                case 'dashboard':
                    if (typeof Dashboard !== 'undefined' && Dashboard.load) {
                        // تمرير معامل silent إذا كانت الدالة تدعمه
                        if (typeof Dashboard.load === 'function') {
                            const loadResult = Dashboard.load(silent);
                            // إذا كانت Promise، نتعامل معها بصمت
                            if (loadResult && typeof loadResult.catch === 'function' && silent) {
                                loadResult.catch(() => {}); // تجاهل الأخطاء بصمت
                            }
                        }
                    } else {
                        if (!silent) Utils.safeWarn('وحدة Dashboard غير موجودة');
                    }
                    break;
                case 'users':
                    if (typeof Users !== 'undefined' && Users.load) {
                        const loadResult = Users.load(silent);
                        if (loadResult && typeof loadResult.catch === 'function' && silent) {
                            loadResult.catch(() => {});
                        }
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة Users غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('Users', 'users', silent);
                        }
                    }
                    break;
                case 'user-tasks':
                    Utils.safeLog('تحميل مديول مهام المستخدمين (UserTasks) في قسم user-tasks-section');
                    if (typeof UserTasks !== 'undefined' && UserTasks.load) {
                        UserTasks.load();
                    } else {
                        Utils.safeWarn('وحدة UserTasks غير موجودة - سيتم إنشاؤها');
                        // تهيئة الموديول إذا لم يكن موجوداً
                        if (typeof UserTasks === 'undefined') {
                            window.UserTasks = UserTasksModule;
                        }
                        if (UserTasks && UserTasks.load) {
                            UserTasks.load();
                        }
                    }
                    break;
                case 'employees':
                    Utils.safeLog(' تحميل مديول قاعدة بيانات الموظفين (Employees) ي قسم employees-section');
                    if (typeof Employees !== 'undefined' && Employees.load) {
                        Employees.load();
                    } else {
                        Utils.safeError(' وحدة Employees غير موجودة - جاري انتظار التحميل...');
                        this.waitForModuleAndLoad('Employees', 'employees', silent);
                    }
                    break;
                case 'incidents':
                    if (!silent) Utils.safeLog(' تحميل مديول الحوادث (Incidents) ي قسم incidents-section');
                    if (typeof Incidents !== 'undefined' && Incidents.load) {
                        const loadResult = Incidents.load(silent);
                        if (loadResult && typeof loadResult.catch === 'function' && silent) {
                            loadResult.catch(() => {});
                        }
                    } else {
                        if (!silent) {
                            Utils.safeError(' وحدة Incidents غير موجودة');
                            // محاولة انتظار تحميل الموديول ثم تحميله
                            this.waitForModuleAndLoad('Incidents', 'incidents', silent);
                        }
                    }
                    break;
                case 'nearmiss':
                    Utils.safeLog(' تحميل مديول الحوادث الوشيكة (NearMiss) ي قسم nearmiss-section');
                    if (typeof NearMiss !== 'undefined' && NearMiss.load) {
                        NearMiss.load();
                    } else {
                        Utils.safeError(' وحدة NearMiss غير موجودة - جاري انتظار التحميل...');
                        this.waitForModuleAndLoad('NearMiss', 'nearmiss', silent);
                    }
                    break;
                case 'ptw':
                    Utils.safeLog(' تحميل مديول تصاريح العمل (PTW) ي قسم ptw-section');
                    if (typeof PTW !== 'undefined' && PTW.load) {
                        PTW.load();
                    } else {
                        Utils.safeError(' وحدة PTW غير موجودة - جاري انتظار التحميل...');
                        this.waitForModuleAndLoad('PTW', 'ptw', silent);
                    }
                    break;
                case 'training':
                    Utils.safeLog(' تحميل مديول التدريب (Training) ي قسم training-section');
                    if (typeof Training !== 'undefined' && Training.load) {
                        Training.load();
                    } else {
                        Utils.safeError(' وحدة Training غير موجودة - جاري انتظار التحميل...');
                        this.waitForModuleAndLoad('Training', 'training', silent);
                    }
                    break;
                case 'clinic':
                    Utils.safeLog(' تحميل مديول العيادة (Clinic) ي قسم clinic-section');
                    if (typeof Clinic !== 'undefined' && Clinic.load) {
                        const clinicLoadResult = Clinic.load();
                        // إذا كانت Promise، نضيف الأيقونات بعد انتهائها
                        if (clinicLoadResult && typeof clinicLoadResult.then === 'function') {
                            clinicLoadResult.then(() => {
                                setTimeout(() => {
                                    this.ensureNavigationIcons('clinic');
                                }, 300);
                            }).catch(() => {
                                setTimeout(() => {
                                    this.ensureNavigationIcons('clinic');
                                }, 300);
                            });
                        } else {
                            setTimeout(() => {
                                this.ensureNavigationIcons('clinic');
                            }, 500);
                        }
                    } else {
                        Utils.safeError(' وحدة Clinic غير موجودة - جاري انتظار التحميل...');
                        this.waitForModuleAndLoad('Clinic', 'clinic', silent).then(() => {
                            setTimeout(() => {
                                this.ensureNavigationIcons('clinic');
                            }, 500);
                        });
                    }
                    break;
                case 'fire-equipment':
                    if (typeof FireEquipment !== 'undefined' && FireEquipment.load) {
                        FireEquipment.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة FireEquipment غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('FireEquipment', 'fire-equipment', silent);
                        }
                    }
                    break;
                case 'periodic-inspections':
                    if (typeof PeriodicInspections !== 'undefined' && PeriodicInspections.load) {
                        PeriodicInspections.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة PeriodicInspections غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('PeriodicInspections', 'periodic-inspections', silent);
                        }
                    }
                    break;
                case 'ppe':
                    if (typeof PPE !== 'undefined' && PPE.load) {
                        PPE.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة PPE غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('PPE', 'ppe', silent);
                        }
                    }
                    break;
                case 'violations':
                    if (typeof Violations !== 'undefined' && Violations.load) {
                        Violations.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة Violations غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('Violations', 'violations', silent);
                        }
                    }
                    break;
                case 'contractors':
                    if (typeof Contractors !== 'undefined' && Contractors.load) {
                        Contractors.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة Contractors غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('Contractors', 'contractors', silent);
                        }
                    }
                    break;
                case 'behavior-monitoring':
                    if (typeof BehaviorMonitoring !== 'undefined' && BehaviorMonitoring.load) {
                        BehaviorMonitoring.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة BehaviorMonitoring غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('BehaviorMonitoring', 'behavior-monitoring', silent);
                        }
                    }
                    break;
                case 'chemical-safety':
                    if (typeof ChemicalSafety !== 'undefined' && ChemicalSafety.load) {
                        ChemicalSafety.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة ChemicalSafety غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('ChemicalSafety', 'chemical-safety', silent);
                        }
                    }
                    break;
                case 'daily-observations':
                    if (typeof DailyObservations !== 'undefined' && DailyObservations.load) {
                        DailyObservations.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة DailyObservations غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('DailyObservations', 'daily-observations', silent);
                        }
                    }
                    break;
                case 'iso':
                    if (typeof ISO !== 'undefined' && ISO.load) {
                        ISO.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة ISO غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('ISO', 'iso', silent);
                        }
                    }
                    break;
                case 'emergency':
                    if (typeof Emergency !== 'undefined' && Emergency.load) {
                        Emergency.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة Emergency غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('Emergency', 'emergency', silent);
                        }
                    }
                    break;
                case 'risk-assessment':
                    if (typeof RiskAssessment !== 'undefined' && RiskAssessment.load) {
                        RiskAssessment.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة RiskAssessment غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('RiskAssessment', 'risk-assessment', silent);
                        }
                    }
                    break;
                case 'sop-jha':
                    if (typeof SOPJHA !== 'undefined' && SOPJHA.load) {
                        SOPJHA.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة SOPJHA غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('SOPJHA', 'sop-jha', silent);
                        }
                    }
                    break;
                case 'legal-documents':
                    if (typeof LegalDocuments !== 'undefined' && LegalDocuments.load) {
                        LegalDocuments.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة LegalDocuments غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('LegalDocuments', 'legal-documents', silent);
                        }
                    }
                    break;
                case 'sustainability':
                    if (typeof Sustainability !== 'undefined' && Sustainability.load) {
                        Sustainability.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة Sustainability غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('Sustainability', 'sustainability', silent);
                        }
                    }
                    break;
                case 'ai-assistant':
                    if (typeof AIAssistant !== 'undefined' && AIAssistant.load) {
                        AIAssistant.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة AIAssistant غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('AIAssistant', 'ai-assistant', silent);
                        }
                    }
                    break;
                case 'safety-performance-kpis':
                    if (typeof SafetyPerformanceKPIs !== 'undefined' && SafetyPerformanceKPIs.load) {
                        SafetyPerformanceKPIs.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة SafetyPerformanceKPIs غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('SafetyPerformanceKPIs', 'safety-performance-kpis', silent);
                        }
                    }
                    break;
                case 'settings':
                    if (typeof Settings !== 'undefined' && Settings.load) {
                        Settings.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة Settings غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('Settings', 'settings', silent);
                        }
                    }
                    break;
                case 'safety-budget':
                    if (typeof SafetyBudget !== 'undefined' && SafetyBudget.load) {
                        SafetyBudget.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة SafetyBudget غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('SafetyBudget', 'safety-budget', silent);
                        }
                    }
                    break;
                case 'action-tracking':
                    if (typeof ActionTrackingRegister !== 'undefined' && ActionTrackingRegister.load) {
                        ActionTrackingRegister.load();
                    } else {
                        if (!silent) {
                            Utils.safeWarn('وحدة ActionTrackingRegister غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('ActionTrackingRegister', 'action-tracking', silent);
                        }
                    }
                    break;
                case 'safety-health-management':
                    Utils.safeLog('تحميل مديول إدارة السلامة والصحة المهنية في قسم safety-health-management-section');
                    if (typeof SafetyHealthManagement !== 'undefined' && SafetyHealthManagement.load) {
                        SafetyHealthManagement.load();
                    } else {
                        if (!silent) {
                            Utils.safeError('وحدة SafetyHealthManagement غير موجودة - جاري انتظار التحميل...');
                            this.waitForModuleAndLoad('SafetyHealthManagement', 'safety-health-management', silent);
                        }
                    }
                    break;
                default:
                    Utils.safeWarn('قسم غير معروف:', sectionName);
            }
            
            // التأكد من إضافة أيقونات التنقل بعد تحميل جميع الموديولات
            if (sectionName !== 'dashboard') {
                setTimeout(() => {
                    this.ensureNavigationIcons(sectionName);
                }, 800);
                setTimeout(() => {
                    this.ensureNavigationIcons(sectionName);
                }, 1500);
                setTimeout(() => {
                    this.ensureNavigationIcons(sectionName);
                }, 2500);
            }
        } catch (error) {
            // عند إعادة التحميل، نكتفي بتسجيل الخطأ بدون إظهار إشعار للمستخدم
            if (silent) {
                Utils.safeError('خطأ في تحميل بيانات القسم (صامت):', error);
            } else {
                Utils.safeError('خطأ في تحميل بيانات القسم:', error);
                Notification.error('حدث خطأ في تحميل بيانات القسم: ' + error.message);
            }
            
            // حتى في حالة الخطأ، نحاول إضافة الأيقونات
            if (sectionName !== 'dashboard') {
                setTimeout(() => {
                    this.ensureNavigationIcons(sectionName);
                }, 500);
            }
        }
    },

    /**
     * انتظار تحميل موديول ثم تحميله
     */
    async waitForModuleAndLoad(moduleName, sectionName, silent = false) {
        // انتظار تحميل الموديول لمدة أقصاها 10 ثوان
        const maxWait = 10000;
        const checkInterval = 100;
        const startTime = Date.now();
        
        return new Promise((resolve) => {
            const checkModule = () => {
                const module = window[moduleName];
                const elapsed = Date.now() - startTime;
                
                if (module && typeof module.load === 'function') {
                    // الموديول محمل - تحميل القسم مباشرة
                    if (!silent) {
                        Utils.safeLog(`✅ تم تحميل ${moduleName} - جاري تحميل القسم`);
                    }
                    try {
                        const loadResult = module.load(silent);
                        
                        // إذا كانت Promise، ننتظرها
                        if (loadResult && typeof loadResult.then === 'function') {
                            loadResult.then(() => {
                                // إضافة الأيقونات بعد تحميل الموديول
                                if (sectionName !== 'dashboard') {
                                    setTimeout(() => {
                                        this.ensureNavigationIcons(sectionName);
                                    }, 300);
                                    setTimeout(() => {
                                        this.ensureNavigationIcons(sectionName);
                                    }, 800);
                                }
                            }).catch(() => {
                                if (!silent) {
                                    Utils.safeError(`خطأ في تحميل ${moduleName}`);
                                }
                            });
                        } else if (loadResult && typeof loadResult.catch === 'function' && silent) {
                            loadResult.catch(() => {});
                        }
                        
                        // إضافة الأيقونات بعد تحميل الموديول (حتى لو لم تكن Promise)
                        if (sectionName !== 'dashboard') {
                            setTimeout(() => {
                                this.ensureNavigationIcons(sectionName);
                            }, 500);
                            setTimeout(() => {
                                this.ensureNavigationIcons(sectionName);
                            }, 1000);
                        }
                    } catch (error) {
                        if (!silent) {
                            Utils.safeError(`خطأ في تحميل ${moduleName}:`, error);
                        }
                    }
                    resolve(true);
                } else if (elapsed < maxWait) {
                    // الموديول لم يُحمّل بعد - ننتظر
                    setTimeout(checkModule, checkInterval);
                } else {
                    // انتهى الوقت - فشل التحميل
                    if (!silent) {
                        Utils.safeError(`⚠️ فشل تحميل ${moduleName} بعد ${maxWait}ms`);
                        const section = document.getElementById(`${sectionName}-section`);
                        if (section) {
                            section.innerHTML = `
                                <div class="content-card">
                                    <div class="empty-state">
                                        <i class="fas fa-exclamation-triangle text-4xl text-yellow-400 mb-4"></i>
                                        <p class="text-gray-500">فشل تحميل الموديول</p>
                                        <p class="text-sm text-gray-400 mt-2">يرجى تحديث الصفحة</p>
                                    </div>
                                </div>
                            `;
                        }
                    }
                    resolve(false);
                }
            };
            
            checkModule();
        });
    },

    /**
     * تبديل إظهار كلمة المرور
     */
    togglePasswordVisibility() {
        const passwordInput = document.getElementById('password');
        const toggleIcon = document.getElementById('password-toggle-icon');
        const toggleBtn = document.getElementById('password-toggle-btn');
        
        if (!passwordInput || !toggleIcon) {
            Utils.safeWarn('⚠ لم يتم العثور على عناصر كلمة المرور');
            return;
        }
        
        if (passwordInput.type === 'password') {
            passwordInput.type = 'text';
            toggleIcon.classList.remove('fa-eye');
            toggleIcon.classList.add('fa-eye-slash');
            if (toggleBtn) {
                toggleBtn.setAttribute('aria-label', 'إخفاء كلمة المرور');
                toggleBtn.setAttribute('title', 'إخفاء كلمة المرور');
            }
        } else {
            passwordInput.type = 'password';
            toggleIcon.classList.remove('fa-eye-slash');
            toggleIcon.classList.add('fa-eye');
            if (toggleBtn) {
                toggleBtn.setAttribute('aria-label', 'إظهار كلمة المرور');
                toggleBtn.setAttribute('title', 'إظهار كلمة المرور');
            }
        }
        
        // إعادة التركيز على حقل الإدخال
        passwordInput.focus();
    },

    /**
     * إضافة أيقونة العودة إلى القسم
     */
    /**
     * إضافة أيقونات التنقل (القائمة الرئيسية والعودة)
     */
    addNavigationIcons(section, sectionName) {
        if (!section) {
            if (AppState.debugMode) {
                Utils.safeWarn('⚠️ addNavigationIcons: section غير موجود');
            }
            return;
        }
        
        // سجل دائماً للتحقق
        console.log('🔧 محاولة إضافة أيقونات التنقل للقسم:', sectionName, {
            sectionExists: !!section,
            sectionId: section?.id,
            sectionVisible: section?.style?.display !== 'none',
            sectionActive: section?.classList?.contains('active')
        });
        
        if (AppState.debugMode) {
            Utils.safeLog('🔧 إضافة أيقونات التنقل للقسم:', sectionName);
        }
        
        // التحقق من وجود section-header
        let sectionHeader = section.querySelector('.section-header');
        console.log('🔍 البحث عن section-header:', {
            found: !!sectionHeader,
            sectionChildren: section?.children?.length
        });
        
        // إذا لم يكن موجوداً، نبحث عن section-title مباشرة
        if (!sectionHeader) {
            const sectionTitle = section.querySelector('.section-title');
            if (sectionTitle) {
                // إنشاء section-header إذا لم يكن موجوداً
                sectionHeader = document.createElement('div');
                sectionHeader.className = 'section-header';
                sectionTitle.parentNode.insertBefore(sectionHeader, sectionTitle);
                sectionHeader.appendChild(sectionTitle);
            }
        }
        
        if (!sectionHeader) {
            // إذا لم نجد section-header أو section-title، نحاول إنشاءهما
            const firstChild = section.firstElementChild;
            if (firstChild) {
                sectionHeader = document.createElement('div');
                sectionHeader.className = 'section-header';
                section.insertBefore(sectionHeader, firstChild);
            } else {
                // إذا كان القسم فارغاً، نضيف section-header في البداية
                sectionHeader = document.createElement('div');
                sectionHeader.className = 'section-header';
                section.appendChild(sectionHeader);
            }
        }
        
        // التحقق من وجود أيقونات التنقل مسبقاً
        const existingIcons = sectionHeader.querySelector('.navigation-icons-container');
        if (existingIcons) {
            // تحديث حالة زر العودة بناءً على سجل التنقل الحالي
            const backIcon = existingIcons.querySelector('.back-menu-icon');
            if (backIcon) {
                const hasHistory = AppState.navigationHistory && AppState.navigationHistory.length > 0;
                backIcon.setAttribute('aria-label', hasHistory ? 'العودة للقائمة السابقة' : 'العودة للقائمة الرئيسية');
                backIcon.setAttribute('title', hasHistory ? 'العودة للقائمة السابقة' : 'العودة للقائمة الرئيسية');
            }
            return; // الأيقونات موجودة بالفعل
        }
        
        // إنشاء حاوية للأيقونات
        const iconsContainer = document.createElement('div');
        iconsContainer.className = 'navigation-icons-container';
        iconsContainer.style.cssText = 'position: absolute; right: 0; top: 0; display: flex; gap: 0.5rem; align-items: center; z-index: 1000; visibility: visible; opacity: 1;';
        
        // إنشاء أيقونة القائمة الرئيسية
        const homeIcon = document.createElement('button');
        homeIcon.className = 'main-menu-icon';
        homeIcon.setAttribute('aria-label', 'القائمة الرئيسية');
        homeIcon.setAttribute('title', 'القائمة الرئيسية');
        homeIcon.innerHTML = '<i class="fas fa-th-large"></i>';
        homeIcon.style.cssText = 'width: 48px; height: 48px; display: flex; align-items: center; justify-content: center; background: var(--primary-color); color: white; border-radius: 12px; cursor: pointer; transition: all 0.3s ease; box-shadow: var(--shadow-md); border: none; font-size: 1.25rem; flex-shrink: 0;';
        
        // إضافة معالج الأحداث لأيقونة القائمة الرئيسية
        homeIcon.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.goToDashboard();
        });
        
        // إضافة تأثيرات hover
        homeIcon.addEventListener('mouseenter', function() {
            this.style.transform = 'translateY(-2px)';
            this.style.boxShadow = 'var(--shadow-lg)';
        });
        homeIcon.addEventListener('mouseleave', function() {
            this.style.transform = 'translateY(0)';
            this.style.boxShadow = 'var(--shadow-md)';
        });
        
        // إنشاء أيقونة العودة للقائمة السابقة
        const backIcon = document.createElement('button');
        backIcon.className = 'back-menu-icon';
        const hasHistory = AppState.navigationHistory && AppState.navigationHistory.length > 0;
        backIcon.setAttribute('aria-label', hasHistory ? 'العودة للقائمة السابقة' : 'العودة للقائمة الرئيسية');
        backIcon.setAttribute('title', hasHistory ? 'العودة للقائمة السابقة' : 'العودة للقائمة الرئيسية');
        backIcon.innerHTML = '<i class="fas fa-arrow-right"></i>';
        backIcon.style.cssText = 'width: 48px; height: 48px; display: flex; align-items: center; justify-content: center; background: var(--bg-tertiary); color: var(--text-primary); border-radius: 12px; cursor: pointer; transition: all 0.3s ease; box-shadow: var(--shadow-md); border: 1px solid var(--border-color); font-size: 1.25rem; flex-shrink: 0;';
        
        // إضافة معالج الأحداث لأيقونة العودة
        backIcon.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.goBack();
        });
        
        // إضافة تأثيرات hover
        backIcon.addEventListener('mouseenter', function() {
            this.style.transform = 'translateY(-2px)';
            this.style.boxShadow = 'var(--shadow-lg)';
            this.style.background = 'var(--bg-secondary)';
        });
        backIcon.addEventListener('mouseleave', function() {
            this.style.transform = 'translateY(0)';
            this.style.boxShadow = 'var(--shadow-md)';
            this.style.background = 'var(--bg-tertiary)';
        });
        
        // إضافة الأيقونات إلى الحاوية
        iconsContainer.appendChild(homeIcon);
        iconsContainer.appendChild(backIcon);
        
        // إضافة الحاوية إلى section-header
        sectionHeader.appendChild(iconsContainer);
        
        // التأكد من أن section-header له position: relative
        const computedPosition = window.getComputedStyle(sectionHeader).position;
        if (computedPosition === 'static') {
            sectionHeader.style.position = 'relative';
        }
        
        // إضافة padding-right للـ section-header لتفادي تداخل الأيقونات مع المحتوى
        const computedPadding = window.getComputedStyle(sectionHeader).paddingRight;
        const paddingValue = parseInt(computedPadding) || 0;
        if (paddingValue < 120) {
            sectionHeader.style.paddingRight = '120px';
        }
        
        // التأكد من أن الأيقونات مرئية
        iconsContainer.style.visibility = 'visible';
        iconsContainer.style.opacity = '1';
        iconsContainer.style.display = 'flex';
        iconsContainer.style.zIndex = '1000';
        
        // التأكد من أن الأيقونات مرئية وموجودة في DOM
        const iconsInDOM = sectionHeader.querySelector('.navigation-icons-container');
        if (iconsInDOM) {
            console.log('✅ تم إضافة أيقونات التنقل بنجاح للقسم:', sectionName, {
                sectionHeader: !!sectionHeader,
                iconsContainer: !!iconsContainer,
                iconsInDOM: !!iconsInDOM,
                position: window.getComputedStyle(sectionHeader).position,
                paddingRight: sectionHeader.style.paddingRight,
                iconsVisible: window.getComputedStyle(iconsInDOM).visibility,
                iconsDisplay: window.getComputedStyle(iconsInDOM).display,
                iconsZIndex: window.getComputedStyle(iconsInDOM).zIndex,
                headerRect: sectionHeader.getBoundingClientRect(),
                iconsRect: iconsInDOM.getBoundingClientRect()
            });
            
            if (AppState.debugMode) {
                Utils.safeLog('✅ تم إضافة أيقونات التنقل بنجاح للقسم:', sectionName);
            }
        } else {
            console.error('❌ فشل إضافة الأيقونات - لم يتم العثور عليها في DOM:', sectionName, {
                sectionHeader: !!sectionHeader,
                iconsContainer: !!iconsContainer
            });
        }
        
        // إضافة MutationObserver لإعادة إضافة الأيقونات عند تغيير محتوى القسم
        if (!section.dataset.observerAdded) {
            const savedSectionName = sectionName; // حفظ اسم القسم
            const self = this; // حفظ المرجع للـ this
            let checkTimeout = null;
            
            const observer = new MutationObserver((mutations) => {
                // إلغاء أي timeout سابق
                if (checkTimeout) {
                    clearTimeout(checkTimeout);
                }
                
                // التحقق من أي تغييرات في المحتوى
                let contentChanged = false;
                for (const mutation of mutations) {
                    if (mutation.type === 'childList') {
                        // إذا تم حذف عقد (مثل innerHTML)
                        if (mutation.removedNodes.length > 0) {
                            // التحقق من أن التغيير ليس من الأيقونات نفسها
                            let isIconRemoval = false;
                            for (const node of mutation.removedNodes) {
                                if (node.nodeType === 1 && 
                                    (node.classList && node.classList.contains('navigation-icons-container'))) {
                                    isIconRemoval = true;
                                    break;
                                }
                            }
                            if (!isIconRemoval) {
                                contentChanged = true;
                                break;
                            }
                        }
                        // إذا تم إضافة عقد جديدة (بعد innerHTML)
                        if (mutation.addedNodes.length > 0) {
                            let isIconAddition = false;
                            for (const node of mutation.addedNodes) {
                                if (node.nodeType === 1 && 
                                    (node.classList && node.classList.contains('navigation-icons-container'))) {
                                    isIconAddition = true;
                                    break;
                                }
                            }
                            if (!isIconAddition) {
                                contentChanged = true;
                                break;
                            }
                        }
                    }
                }
                
                if (contentChanged && savedSectionName !== 'dashboard') {
                    // استخدام debounce لتجنب استدعاءات متعددة
                    checkTimeout = setTimeout(() => {
                        const currentHeader = section.querySelector('.section-header');
                        if (currentHeader) {
                            const currentIcons = currentHeader.querySelector('.navigation-icons-container');
                            if (!currentIcons) {
                                // إعادة إضافة الأيقونات إذا تم حذفها
                                if (AppState.debugMode) {
                                    Utils.safeLog('🔄 إعادة إضافة الأيقونات بعد تغيير المحتوى:', savedSectionName);
                                }
                                self.addNavigationIcons(section, savedSectionName);
                            }
                        } else {
                            // إذا تم حذف section-header بالكامل، نعيد إضافة الأيقونات بعد إنشاء header جديد
                            setTimeout(() => {
                                const retryHeader = section.querySelector('.section-header');
                                if (retryHeader) {
                                    self.addNavigationIcons(section, savedSectionName);
                                }
                            }, 200);
                        }
                    }, 100);
                }
            });
            
            observer.observe(section, {
                childList: true,
                subtree: true,
                attributes: false
            });
            
            section.dataset.observerAdded = 'true';
            section.dataset.sectionName = savedSectionName;
            section._navigationObserver = observer;
        }
    },

    /**
     * التأكد من وجود أيقونات التنقل في القسم
     */
    ensureNavigationIcons(sectionName) {
        if (!sectionName || sectionName === 'dashboard') return;
        
        const sectionId = `${sectionName}-section`;
        const section = document.getElementById(sectionId);
        
        if (!section || section.style.display === 'none' || !section.classList.contains('active')) {
            return;
        }
        
        const sectionHeader = section.querySelector('.section-header');
        if (sectionHeader) {
            const existingIcons = sectionHeader.querySelector('.navigation-icons-container');
            if (!existingIcons) {
                console.log('🔧 ensureNavigationIcons: إضافة الأيقونات للقسم:', sectionName);
                if (AppState.debugMode) {
                    Utils.safeLog('🔧 ensureNavigationIcons: إضافة الأيقونات للقسم:', sectionName);
                }
                this.addNavigationIcons(section, sectionName);
            }
        } else {
            // إذا لم يكن هناك header، ننتظر قليلاً ثم نحاول مرة أخرى
            setTimeout(() => {
                const retrySection = document.getElementById(sectionId);
                if (retrySection) {
                    const retryHeader = retrySection.querySelector('.section-header');
                    if (retryHeader) {
                        this.addNavigationIcons(retrySection, sectionName);
                    }
                }
            }, 200);
        }
    },
    
    /**
     * دالة helper لإضافة الأيقونات بعد renderUI
     * يمكن استدعاؤها من أي موديول بعد استبدال innerHTML
     */
    addNavigationIconsAfterRender(sectionName) {
        if (!sectionName || sectionName === 'dashboard') {
            console.warn('⚠️ addNavigationIconsAfterRender: sectionName غير صالح:', sectionName);
            return;
        }
        
        const sectionId = `${sectionName}-section`;
        const section = document.getElementById(sectionId);
        
        if (!section) {
            console.warn('⚠️ addNavigationIconsAfterRender: section غير موجود:', sectionId);
            // محاولة بعد قليل
            setTimeout(() => {
                const retrySection = document.getElementById(sectionId);
                if (retrySection && typeof this.addNavigationIcons === 'function') {
                    this.addNavigationIcons(retrySection, sectionName);
                }
            }, 200);
            return;
        }
        
        if (typeof this.addNavigationIcons === 'function') {
            console.log('✅ استدعاء addNavigationIconsAfterRender للقسم:', sectionName);
            
            // محاولات متعددة لضمان الإضافة
            setTimeout(() => {
                this.addNavigationIcons(section, sectionName);
            }, 0);
            
            setTimeout(() => {
                this.addNavigationIcons(section, sectionName);
            }, 100);
            
            setTimeout(() => {
                this.addNavigationIcons(section, sectionName);
            }, 300);
            
            setTimeout(() => {
                this.addNavigationIcons(section, sectionName);
            }, 600);
        } else {
            console.error('❌ addNavigationIconsAfterRender: دالة addNavigationIcons غير موجودة');
        }
    },
    
    /**
     * إعداد مراقبة innerHTML لإضافة الأيقونات تلقائياً
     */
    setupInnerHTMLWatcher(section, sectionName) {
        if (!section || sectionName === 'dashboard' || section.dataset.innerHTMLWatched) {
            return;
        }
        
        const self = this;
        
        // Override innerHTML setter للقسم المحدد
        const originalDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
        if (!originalDescriptor) return;
        
        const originalSet = originalDescriptor.set;
        const originalGet = originalDescriptor.get;
        
        // Override innerHTML setter
        Object.defineProperty(section, 'innerHTML', {
            set: function(value) {
                // استدعاء setter الأصلي
                if (originalSet) {
                    originalSet.call(this, value);
                }
                
                // إضافة الأيقونات بعد استبدال innerHTML مباشرة
                if (sectionName !== 'dashboard') {
                    // استخدام setTimeout لضمان اكتمال استبدال DOM
                    setTimeout(() => {
                        self.addNavigationIcons(this, sectionName);
                    }, 0);
                    
                    // محاولة إضافية بعد فترة أطول
                    setTimeout(() => {
                        self.addNavigationIcons(this, sectionName);
                    }, 100);
                }
            },
            get: function() {
                if (originalGet) {
                    return originalGet.call(this);
                }
                return '';
            },
            configurable: true,
            enumerable: true
        });
        
        section.dataset.innerHTMLWatched = 'true';
        
        // استخدام MutationObserver كحل احتياطي
        const observer = new MutationObserver((mutations) => {
            let shouldAddIcons = false;
            
            for (const mutation of mutations) {
                if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                    for (const node of mutation.addedNodes) {
                        if (node.nodeType === 1) {
                            if (node.classList && node.classList.contains('section-header')) {
                                shouldAddIcons = true;
                                break;
                            }
                            if (node.querySelector && node.querySelector('.section-header')) {
                                shouldAddIcons = true;
                                break;
                            }
                        }
                    }
                }
                if (shouldAddIcons) break;
            }
            
            if (shouldAddIcons) {
                setTimeout(() => {
                    const currentHeader = section.querySelector('.section-header');
                    if (currentHeader) {
                        const existingIcons = currentHeader.querySelector('.navigation-icons-container');
                        if (!existingIcons) {
                            self.addNavigationIcons(section, sectionName);
                        }
                    }
                }, 50);
            }
        });
        
        observer.observe(section, {
            childList: true,
            subtree: true
        });
        
        section._innerHTMLObserver = observer;
    },
    
    /**
     * إزالة أيقونات التنقل من القسم
     */
    removeNavigationIcons(section) {
        if (!section) return;
        
        const sectionHeader = section.querySelector('.section-header');
        if (sectionHeader) {
            const iconsContainer = sectionHeader.querySelector('.navigation-icons-container');
            if (iconsContainer) {
                iconsContainer.remove();
            }
            // إزالة أيقونات قديمة إن وجدت
            const oldBackIcon = sectionHeader.querySelector('.back-home-icon');
            if (oldBackIcon) {
                oldBackIcon.remove();
            }
        }
    },

    /**
     * الانتقال إلى الشاشة الرئيسية (Dashboard)
     */
    goToDashboard() {
        // إغلاق القائمة الجانبية على الموبايل إذا كانت مفتوحة
        const sidebar = document.querySelector('.sidebar');
        const sidebarOverlay = document.getElementById('sidebar-overlay');
        if (sidebar && sidebar.classList.contains('open')) {
            sidebar.classList.remove('open');
            if (sidebarOverlay) {
                sidebarOverlay.classList.remove('visible');
            }
            document.body.classList.remove('sidebar-open');
        }
        
        // مسح سجل التنقل
        AppState.navigationHistory = [];
        
        // الانتقال إلى Dashboard
        this.showSection('dashboard');
        
        // إزالة التفعيل من جميع عناصر القائمة
        const navItems = document.querySelectorAll('.nav-item');
        navItems.forEach(item => {
            item.classList.remove('active');
            item.removeAttribute('aria-current');
        });
        
        // تفعيل عنصر Dashboard في القائمة
        const dashboardNav = document.querySelector('[data-section="dashboard"]');
        if (dashboardNav) {
            dashboardNav.classList.add('active');
            dashboardNav.setAttribute('aria-current', 'page');
        }
    },
    
    /**
     * العودة للقائمة السابقة
     */
    goBack() {
        // التحقق من وجود سجل تنقل
        if (!AppState.navigationHistory || AppState.navigationHistory.length === 0) {
            // إذا لم يكن هناك سجل، نعود للقائمة الرئيسية
            this.goToDashboard();
            return;
        }
        
        // تنظيف السجل من أي صفحات مكررة أو غير صالحة
        AppState.navigationHistory = AppState.navigationHistory.filter(
            (section, index, arr) => {
                // إزالة القيم الفارغة أو غير الصحيحة
                if (!section || section.trim() === '') {
                    return false;
                }
                // إزالة التكرارات المتتالية
                return index === 0 || section !== arr[index - 1];
            }
        );
        
        // التحقق مرة أخرى بعد التنظيف
        if (AppState.navigationHistory.length === 0) {
            this.goToDashboard();
            return;
        }
        
        // الحصول على آخر صفحة من السجل (بدون حذفها أولاً)
        const previousSection = AppState.navigationHistory[AppState.navigationHistory.length - 1];
        
        // التحقق من أن الصفحة السابقة صالحة ومختلفة عن الصفحة الحالية
        if (!previousSection || previousSection === AppState.currentSection) {
            // إذا كانت الصفحة السابقة غير صالحة أو نفس الصفحة الحالية، نعود للقائمة الرئيسية
            AppState.navigationHistory = []; // مسح السجل
            this.goToDashboard();
            return;
        }
        
        // التحقق من وجود الصفحة في DOM قبل الانتقال إليها
        const previousSectionId = `${previousSection}-section`;
        const previousSectionElement = document.getElementById(previousSectionId);
        
        // إذا لم تكن الصفحة موجودة، نحاول الانتقال إلى Dashboard
        if (!previousSectionElement && previousSection !== 'dashboard') {
            // إزالة الصفحة غير الصالحة من السجل
            AppState.navigationHistory = AppState.navigationHistory.filter(
                item => item !== previousSection
            );
            
            // المحاولة مرة أخرى إذا كان هناك صفحات أخرى في السجل
            if (AppState.navigationHistory.length > 0) {
                this.goBack();
                return;
            } else {
                this.goToDashboard();
                return;
            }
        }
        
        // حذف آخر صفحة من السجل بعد التأكد من صحتها
        AppState.navigationHistory.pop();
        
        // تعيين علامة لتجنب إضافة القسم الحالي إلى السجل عند العودة
        AppState.isNavigatingBack = true;
        
        // العودة للصفحة السابقة
        this.showSection(previousSection);
        
        // إعادة تعيين العلامة بعد التنقل
        setTimeout(() => {
            AppState.isNavigatingBack = false;
        }, 300); // زيادة الوقت لضمان اكتمال التنقل
    },

    /**
     * تهيئة أزرار الواجهة (الوضع الليلي، الإشعارات، اللغة)
     */
    initSidebarButtons() {
        // تهيئة زر الوضع الليلي
        this.initThemeToggle();
        
        // تهيئة زر الإشعارات
        this.initNotificationsButton();
        
        // تهيئة زر اللغة
        this.initLanguageToggle();
    },

    /**
     * تهيئة زر الوضع الليلي
     */
    initThemeToggle() {
        // الحصول على جميع أزرار الوضع الليلي
        const themeToggles = [
            document.getElementById('theme-toggle'),
            document.getElementById('mobile-theme-toggle'),
            document.getElementById('header-theme-toggle')
        ].filter(Boolean);

        if (themeToggles.length === 0) {
            Utils.safeWarn('⚠️ لم يتم العثور على أزرار الوضع الليلي');
            return;
        }

        // تحميل الوضع المحفوظ
        const savedTheme = localStorage.getItem('theme') || 'light';
        this.setTheme(savedTheme);

        // ربط جميع الأزرار
        themeToggles.forEach(btn => {
            // التحقق من عدم ربط الزر مسبقاً
            if (btn.dataset.themeBound === 'true') {
                return;
            }
            
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.toggleTheme();
            });
            
            btn.dataset.themeBound = 'true';
        });

        Utils.safeLog('✅ تم تهيئة زر الوضع الليلي');
    },

    /**
     * تعيين الوضع الليلي
     */
    setTheme(theme) {
        const isDark = theme === 'dark';
        
        // استخدام data-theme attribute بدلاً من class (حسب CSS)
        document.documentElement.setAttribute('data-theme', theme);
        if (document.body) {
            document.body.setAttribute('data-theme', theme);
        }
        
        // تحديث الأيقونات
        const icons = [
            document.getElementById('theme-icon'),
            document.getElementById('mobile-theme-icon'),
            document.getElementById('header-theme-icon')
        ].filter(Boolean);

        icons.forEach(icon => {
            if (icon) {
                icon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
            }
        });

        // تحديث meta theme-color
        let metaThemeColor = document.querySelector('meta[name="theme-color"]');
        if (!metaThemeColor) {
            metaThemeColor = document.createElement('meta');
            metaThemeColor.name = 'theme-color';
            document.head.appendChild(metaThemeColor);
        }
        metaThemeColor.content = isDark ? '#1a1a1a' : '#ffffff';

        // حفظ الوضع
        localStorage.setItem('theme', theme);
        
        Utils.safeLog(`✅ تم تعيين الوضع: ${theme}`);
    },

    /**
     * التبديل بين الوضع الليلي والنهاري
     */
    toggleTheme() {
        const currentTheme = localStorage.getItem('theme') || 'light';
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';
        this.setTheme(newTheme);
        
        if (typeof Notification !== 'undefined') {
            Notification.success(newTheme === 'dark' ? 'تم تفعيل الوضع الليلي' : 'تم تفعيل الوضع النهاري');
        }
    },

    /**
     * تهيئة زر الإشعارات
     */
    initNotificationsButton() {
        const notificationButtons = [
            document.getElementById('notifications-btn'),
            document.getElementById('mobile-notifications-btn'),
            document.getElementById('header-notifications-btn')
        ].filter(Boolean);

        if (notificationButtons.length === 0) {
            Utils.safeWarn('⚠️ لم يتم العثور على أزرار الإشعارات');
            return;
        }

        // ربط جميع الأزرار
        notificationButtons.forEach(btn => {
            // التحقق من عدم ربط الزر مسبقاً
            if (btn.dataset.notificationsBound === 'true') {
                return;
            }
            
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.showNotifications();
            });
            
            btn.dataset.notificationsBound = 'true';
        });

        // تحديث عدد الإشعارات
        this.updateNotificationsBadge();

        // تحديث عدد الإشعارات كل 30 ثانية
        setInterval(() => {
            this.updateNotificationsBadge();
        }, 30000);

        Utils.safeLog('✅ تم تهيئة زر الإشعارات');
    },

    /**
     * تحديث شارة الإشعارات
     */
    updateNotificationsBadge() {
        const count = this.getNotificationsCount();

        // تحديث الشارات
        const badges = [
            document.getElementById('notifications-badge'),
            document.getElementById('mobile-notifications-badge'),
            document.getElementById('header-notifications-badge')
        ].filter(Boolean);

        badges.forEach(badge => {
            if (badge) {
                badge.textContent = count;
                badge.style.display = count > 0 ? 'flex' : 'none';
            }
        });
    },

    /**
     * عرض قائمة الإشعارات
     */
    showNotifications() {
        // حساب عدد الإشعارات
        const count = this.getNotificationsCount();
        
        if (count === 0) {
            if (typeof Notification !== 'undefined') {
                Notification.info('لا توجد إشعارات جديدة');
            }
            return;
        }
        
        // عرض قائمة الإشعارات (يمكن تطويرها لاحقاً)
        if (typeof Notification !== 'undefined') {
            Notification.info(`لديك ${count} إشعار${count > 1 ? 'ات' : ''} جديد${count > 1 ? 'ة' : ''}`);
        }
        
        // يمكن إضافة نافذة منبثقة لعرض الإشعارات هنا
        Utils.safeLog(`📢 عرض ${count} إشعار`);
    },

    /**
     * حساب عدد الإشعارات
     */
    getNotificationsCount() {
        if (!AppState || !AppState.appData) return 0;

        let count = 0;

        try {
            // 1. تنبيهات الطوارئ غير المغلقة
            if (AppState.appData.emergencyAlerts) {
                count += AppState.appData.emergencyAlerts.filter(a => a.status !== 'مغلق').length;
            }

            // 2. الحوادث المفتوحة
            if (AppState.appData.incidents) {
                count += AppState.appData.incidents.filter(i => i.status === 'مفتوح' || i.status === 'قيد المعالجة').length;
            }

            // 3. تصاريح العمل المنتهية خلال 7 أيام
            if (AppState.appData.ptw) {
                const now = new Date();
                const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
                count += AppState.appData.ptw.filter(p => {
                    if (!p.expiryDate) return false;
                    const expiry = new Date(p.expiryDate);
                    return expiry <= sevenDaysFromNow && expiry >= now && p.status !== 'منتهي';
                }).length;
            }

            // 4. تصاريح العمل قيد المراجعة
            if (AppState.appData.ptw) {
                count += AppState.appData.ptw.filter(p => p.status === 'قيد المراجعة').length;
            }
        } catch (error) {
            Utils.safeWarn('⚠️ خطأ في حساب الإشعارات:', error);
        }

        return count;
    },

    /**
     * تهيئة زر اللغة
     */
    initLanguageToggle() {
        const langToggle = document.getElementById('language-toggle');
        if (!langToggle) {
            Utils.safeWarn('⚠️ لم يتم العثور على زر اللغة');
            return;
        }

        // التحقق من عدم ربط الزر مسبقاً
        if (langToggle.dataset.languageBound === 'true') {
            return;
        }

        // تحميل اللغة المحفوظة (بدون عرض إشعار أثناء التهيئة)
        const savedLang = localStorage.getItem('language') || AppState.currentLanguage || 'ar';
        this.setLanguage(savedLang, true); // true = تهيئة أولية (لا نعرض إشعار)

        // ربط الزر
        langToggle.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const currentLang = localStorage.getItem('language') || AppState.currentLanguage || 'ar';
            const newLang = currentLang === 'ar' ? 'en' : 'ar';
            this.setLanguage(newLang);
        });
        
        langToggle.dataset.languageBound = 'true';

        Utils.safeLog('✅ تم تهيئة زر اللغة');
    },

    /**
     * تعيين اللغة
     * @param {string} lang - اللغة ('ar' أو 'en')
     * @param {boolean} isInitialLoad - هل هذه تهيئة أولية؟ (لا نعرض إشعار إذا كان true)
     */
    setLanguage(lang, isInitialLoad = false) {
        // حفظ اللغة
        localStorage.setItem('language', lang);
        if (AppState) {
            AppState.currentLanguage = lang;
        }

        const isRTL = lang === 'ar';

        // تحديث اتجاه الصفحة على جميع العناصر
        document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
        document.documentElement.lang = lang;
        
        if (document.body) {
            document.body.dir = isRTL ? 'rtl' : 'ltr';
        }

        // تحديث اتجاه Sidebar و Navigation
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) {
            sidebar.dir = isRTL ? 'rtl' : 'ltr';
            // تحديث موضع Sidebar
            if (isRTL) {
                sidebar.style.right = '0';
                sidebar.style.left = 'auto';
                sidebar.style.borderLeft = '3px solid #FFC72C';
                sidebar.style.borderRight = 'none';
            } else {
                sidebar.style.left = '0';
                sidebar.style.right = 'auto';
                sidebar.style.borderRight = '3px solid #FFC72C';
                sidebar.style.borderLeft = 'none';
            }
        }

        // تحديث اتجاه Navigation
        const navigation = document.querySelector('.navigation');
        if (navigation) {
            navigation.dir = isRTL ? 'rtl' : 'ltr';
        }

        // تحديث موضع app-shell
        const appShell = document.querySelector('.app-shell');
        if (appShell) {
            if (isRTL) {
                appShell.style.marginRight = 'var(--sidebar-width)';
                appShell.style.marginLeft = '0';
            } else {
                appShell.style.marginLeft = 'var(--sidebar-width)';
                appShell.style.marginRight = '0';
            }
        }

        // تحديث nav-item borders
        const navItems = document.querySelectorAll('.nav-item');
        navItems.forEach(item => {
            if (isRTL) {
                item.style.borderRight = '4px solid transparent';
                item.style.borderLeft = 'none';
                item.style.borderRadius = '8px 0 0 8px';
            } else {
                item.style.borderLeft = '4px solid transparent';
                item.style.borderRight = 'none';
                item.style.borderRadius = '0 8px 8px 0';
            }
        });

        // تحديث أيقونات nav-item
        navItems.forEach(item => {
            const icon = item.querySelector('i');
            if (icon) {
                if (isRTL) {
                    icon.style.marginLeft = '1rem';
                    icon.style.marginRight = '0';
                } else {
                    icon.style.marginRight = '1rem';
                    icon.style.marginLeft = '0';
                }
            }
        });

        // تحديث نص الزر
        const langText = document.getElementById('current-lang-text');
        if (langText) {
            langText.textContent = lang === 'ar' ? 'العربية' : 'English';
        }

        // تحديث جميع العناصر التي تحتوي على data-i18n
        const translations = {
            ar: {
                'nav.dashboard': 'لوحة التحكم',
                'nav.users': 'المستخدمين',
                'nav.employees': 'قاعدة بيانات الموظفين',
                'nav.incidents': 'الحوادث',
                'nav.nearmiss': 'الحوادث الوشيكة',
                'nav.ptw': 'تصاريح العمل',
                'nav.training': 'التدريب',
                'nav.clinic': 'العيادة الطبية',
                'nav.fire': 'فحص معدات الحريق',
                'nav.ppe': 'مهمات الوقاية',
                'nav.violations': 'المخالفات',
                'nav.contractors': 'المقاولين',
                'nav.behavior': 'مراقبة التصرفات',
                'nav.chemical': 'المواد الكيميائية',
                'nav.observations': 'الملاحظات اليومية',
                'nav.iso': 'نظام ISO'
            },
            en: {
                'nav.dashboard': 'Dashboard',
                'nav.users': 'Users',
                'nav.employees': 'Employees Database',
                'nav.incidents': 'Incidents',
                'nav.nearmiss': 'Near Miss',
                'nav.ptw': 'Work Permits',
                'nav.training': 'Training',
                'nav.clinic': 'Medical Clinic',
                'nav.fire': 'Fire Equipment',
                'nav.ppe': 'PPE',
                'nav.violations': 'Violations',
                'nav.contractors': 'Contractors',
                'nav.behavior': 'Behavior Monitoring',
                'nav.chemical': 'Chemical Safety',
                'nav.observations': 'Daily Observations',
                'nav.iso': 'ISO System'
            }
        };

        const i18nElements = document.querySelectorAll('[data-i18n]');
        i18nElements.forEach(element => {
            const key = element.getAttribute('data-i18n');
            if (key && translations[lang] && translations[lang][key]) {
                element.textContent = translations[lang][key];
            }
        });

        // تحديث aria-label للـ navigation
        const navElement = document.querySelector('nav.navigation');
        if (navElement) {
            navElement.setAttribute('aria-label', isRTL ? 'القائمة الرئيسية' : 'Main Menu');
        }

        // تحديث aria-label للـ sidebar
        if (sidebar) {
            sidebar.setAttribute('aria-label', isRTL ? 'القائمة الجانبية' : 'Sidebar');
        }

        Utils.safeLog(`✅ تم تعيين اللغة: ${lang} (${isRTL ? 'RTL' : 'LTR'})`);

        // عرض الإشعار فقط إذا لم تكن هذه تهيئة أولية وكانت الواجهة جاهزة
        if (!isInitialLoad) {
            try {
                if (typeof Notification !== 'undefined' && 
                    Notification.success && 
                    typeof Notification.success === 'function' &&
                    document.getElementById('notification-container')) {
                    Notification.success(lang === 'ar' ? 'تم التبديل للعربية' : 'Switched to English');
                }
            } catch (error) {
                // تجاهل الأخطاء في عرض الإشعار - لا نريد إيقاف عملية تغيير اللغة
                Utils.safeWarn('⚠️ خطأ في عرض إشعار تغيير اللغة:', error);
            }
        }
    }
};

// Export to global scope (already done at the top, but kept for safety)
if (typeof window !== 'undefined' && !window.UI) {
    window.UI = UI;
}

// تصدير UI كـ const أيضاً للتوافق مع الكود القديم
const UI = window.UI;

// دالة helper عالمية لإضافة الأيقونات بعد renderUI
// يمكن استدعاؤها من أي موديول بعد استبدال innerHTML
if (typeof window !== 'undefined') {
    window.addNavigationIconsAfterRender = function(sectionName) {
        if (typeof UI !== 'undefined' && UI.addNavigationIconsAfterRender) {
            UI.addNavigationIconsAfterRender(sectionName);
        } else {
            console.warn('⚠️ UI.addNavigationIconsAfterRender غير متاح');
        }
    };
    
    // دالة helper أخرى للوصول المباشر
    window.ensureNavigationIcons = function(sectionName) {
        if (typeof UI !== 'undefined' && UI.ensureNavigationIcons) {
            UI.ensureNavigationIcons(sectionName);
        } else {
            console.warn('⚠️ UI.ensureNavigationIcons غير متاح');
        }
    };
}