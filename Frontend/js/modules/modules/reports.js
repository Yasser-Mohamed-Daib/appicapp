/**
 * Reports Module
 * ØªÙ… Ø§Ø³ØªØ®Ø±Ø§Ø¬Ù‡ Ù…Ù† app-modules.js
 */
const Reports = {
    async generateAndExport(type) {
        // إنشاء تقرير PDF حسب النوع
        const data = AppState.appData;
        let title = '';
        let content = '';

        switch (type) {
            case 'incidents':
                title = 'تقرير الحوادث';
                content = this.generateIncidentsReport(data.incidents || []);
                break;
            case 'training':
                title = 'تقرير التدريب';
                content = this.generateTrainingReport(data.training || []);
                break;
            case 'full':
                title = 'التقرير الشامل';
                content = this.generateFullReport(data);
                break;
            default:
                throw new Error('نوع التقرير غير معروف');
        }

        // استخدام FormHeader.generatePDFHTML لإضافة الشعار والفوتر         
        const formCode = `REPORT-${type.toUpperCase()}-${new Date().toISOString().slice(0, 10)}`;
        const htmlContent = typeof FormHeader !== 'undefined' && FormHeader.generatePDFHTML
            ? FormHeader.generatePDFHTML(formCode, title, content, false, true, { version: '1.0' }, new Date().toISOString(), new Date().toISOString())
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
                    }, 1000);
                }, 500);
            };
        } else {
            Notification.error('يرجى السماح للنوافذ المنبثقة لعرض التقرير');
        }
    },

    generateIncidentsReport(incidents) {
        return `
            <div class="section-title">إجمالي الحوادث: ${incidents.length}</div>
            <p style="margin-bottom: 20px; color: #666;">تاريخ الإنشاء: ${new Date().toLocaleDateString('ar-SA')}</p>
            <table>
                <thead>
                    <tr>
                        <th>كود ISO</th>
                        <th>التاريخ</th>
                        <th>الموقع</th>
                        <th>الخطورة</th>
                        <th>الحالة</th>
                        <th>الوص</th>
                    </tr>
                </thead>
                <tbody>
                    ${incidents.map(incident => `
                        <tr>
                            <td>${Utils.escapeHTML(incident.isoCode || '')}</td>
                            <td>${incident.date ? Utils.formatDate(incident.date) : ''}</td>
                            <td>${Utils.escapeHTML(incident.location || '')}</td>
                            <td>${Utils.escapeHTML(incident.severity || '')}</td>
                            <td>${Utils.escapeHTML(incident.status || '')}</td>
                            <td>${Utils.escapeHTML((incident.description || '').substring(0, 100))}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    },

    generateTrainingReport(training) {
        return `
            <div class="section-title">إجمالي برامج التدريب: ${training.length}</div>
            <p style="margin-bottom: 20px; color: #666;">تاريخ الإنشاء: ${new Date().toLocaleDateString('ar-SA')}</p>
            <table>
                <thead>
                    <tr>
                        <th>اسم البرنامج</th>
                        <th>التاريخ</th>
                        <th>المدرب</th>
                        <th>عدد المشاركين</th>
                        <th>الحالة</th>
                    </tr>
                </thead>
                <tbody>
                    ${training.map(t => `
                        <tr>
                            <td>${Utils.escapeHTML(t.name || '')}</td>
                            <td>${t.startDate ? Utils.formatDate(t.startDate) : ''}</td>
                            <td>${Utils.escapeHTML(t.trainer || '')}</td>
                            <td>${t.participants?.length || t.participantsCount || 0}</td>
                            <td>${Utils.escapeHTML(t.status || '')}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    },

    generateFullReport(data) {
        // حساب إحصائيات التدريب
        const training = data.training || [];
        const allParticipants = [];
        let totalTrainingHours = 0;

        training.forEach(t => {
            if (t.participants && Array.isArray(t.participants)) {
                t.participants.forEach(p => {
                    if (!allParticipants.find(ap => (ap.code || ap.employeeNumber) === (p.code || p.employeeNumber))) {
                        allParticipants.push(p);
                    }
                });
            }
            // حساب ساعات التدريب (إذا كان موجوداً)
            if (t.hours) {
                totalTrainingHours += parseFloat(t.hours) || 0;
            } else if (t.duration) {
                totalTrainingHours += parseFloat(t.duration) || 0;
            } else if (t.startTime && t.endTime) {
                // حساب الرق بين الوقتين
                try {
                    const start = new Date(`2000-01-01 ${t.startTime}`);
                    const end = new Date(`2000-01-01 ${t.endTime}`);
                    const diff = (end - start) / (1000 * 60 * 60); // تحويل إلى ساعات
                    totalTrainingHours += diff || 0;
                } catch (e) {
                    // تجاهل الأخطاء
                }
            }
        });

        const uniqueTrainees = allParticipants.length || training.reduce((acc, t) => acc + (t.participantsCount || 0), 0);
        const avgTrainingHours = uniqueTrainees > 0 ? (totalTrainingHours / uniqueTrainees).toFixed(2) : 0;

        // حساب إحصائيات المخالات
        const violations = data.violations || [];
        const employeeViolations = violations.filter(v => v.violationType === 'موظفين' || v.category === 'موظفين' || (!v.contractorName && v.employeeName));
        const contractorViolations = violations.filter(v => v.violationType === 'مقاولين' || v.category === 'مقاولين' || v.contractorName);
        const violationsByDepartment = {};
        const violationsByType = {};

        violations.forEach(v => {
            const dept = v.department || v.employeeDepartment || 'غير محدد';
            violationsByDepartment[dept] = (violationsByDepartment[dept] || 0) + 1;
            const vType = (v.violationType || 'غير محدد').trim() || 'غير محدد';
            violationsByType[vType] = (violationsByType[vType] || 0) + 1;
        });

        const violationsByDeptHTML = Object.keys(violationsByDepartment).map(dept =>
            `<tr><td>${Utils.escapeHTML(dept)}</td><td>${violationsByDepartment[dept]}</td></tr>`
        ).join('');
        const violationsByTypeHTML = Object.keys(violationsByType).map(type =>
            `<tr><td>${Utils.escapeHTML(type)}</td><td>${violationsByType[type]}</td></tr>`
        ).join('');

        return `
            <div class="section-title">الإحصائيات العامة</div>
            <p style="margin-bottom: 20px; color: #666;">تاريخ الإنشاء: ${new Date().toLocaleDateString('ar-SA')}</p>
            
            <h3 style="margin-top: 30px; margin-bottom: 15px; font-weight: bold; color: #333;">الإحصائيات الأساسية</h3>
            <table style="margin-bottom: 30px;">
                <thead>
                    <tr>
                        <th>النوع</th>
                        <th>الإجمالي</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>الحوادث</td>
                        <td>${(data.incidents || []).length}</td>
                    </tr>
                    <tr>
                        <td>الحوادث الوشيكة</td>
                        <td>${(data.nearmiss || []).length}</td>
                    </tr>
                    <tr>
                        <td>تصاريح العمل</td>
                        <td>${(data.ptw || []).length}</td>
                    </tr>
                    <tr>
                        <td>برامج التدريب</td>
                        <td>${training.length}</td>
                    </tr>
                    <tr>
                        <td>المخالفات</td>
                        <td>${violations.length}</td>
                    </tr>
                    <tr>
                        <td>الزيارات الطبية</td>
                        <td>${(data.clinicVisits || []).length}</td>
                    </tr>
                </tbody>
            </table>
            
            <h3 style="margin-top: 30px; margin-bottom: 15px; font-weight: bold; color: #333;">بند التدريب</h3>
            <table style="margin-bottom: 30px;">
                <thead>
                    <tr>
                        <th>المؤشر</th>
                        <th>القيمة</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>عدد المتدربين</td>
                        <td>${uniqueTrainees}</td>
                    </tr>
                    <tr>
                        <td>متوسط ساعات التدريب للموظفين</td>
                        <td>${avgTrainingHours} ساعة</td>
                    </tr>
                    <tr>
                        <td>إجمالي ساعات التدريب لجميع الموظفين</td>
                        <td>${totalTrainingHours.toFixed(2)} ساعة</td>
                    </tr>
                </tbody>
            </table>
            
            <h3 style="margin-top: 30px; margin-bottom: 15px; font-weight: bold; color: #333;">بند المخالفات</h3>
            <table style="margin-bottom: 30px;">
                <thead>
                    <tr>
                        <th>المؤشر</th>
                        <th>القيمة</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>عدد المخالفات للموظفين</td>
                        <td>${employeeViolations.length}</td>
                    </tr>
                    <tr>
                        <td>عدد المخالفات للمقاولين</td>
                        <td>${contractorViolations.length}</td>
                    </tr>
                </tbody>
            </table>
            
            ${violationsByTypeHTML ? `
            <h3 style="margin-top: 30px; margin-bottom: 15px; font-weight: bold; color: #333;">المخالفات حسب النوع</h3>
            <table style="margin-bottom: 30px;">
                <thead>
                    <tr>
                        <th>نوع المخالفة</th>
                        <th>عدد المخالفات</th>
                    </tr>
                </thead>
                <tbody>
                    ${violationsByTypeHTML}
                </tbody>
            </table>
            ` : ''}
            
            ${violationsByDeptHTML ? `
            <h3 style="margin-top: 30px; margin-bottom: 15px; font-weight: bold; color: #333;">المخالفات حسب الإدارة</h3>
            <table style="margin-bottom: 30px;">
                <thead>
                    <tr>
                        <th>الإدارة</th>
                        <th>عدد المخالفات</th>
                    </tr>
                </thead>
                <tbody>
                    ${violationsByDeptHTML}
                </tbody>
            </table>
            ` : ''}
        `;
    }
};

// ===== Settings Module =====
// Export module to global scope
if (typeof window !== 'undefined') {
    window.Reports = Reports;
}