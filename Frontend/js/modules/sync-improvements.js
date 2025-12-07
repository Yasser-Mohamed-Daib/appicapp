/**
 * تحسينات المزامنة مع Google Sheets
 * Sync Improvements Module
 * 
 * Features:
 * - Batch processing للتخفيف من الحمل
 * - Progress indicator لعرض التقدم
 * - Auto-save بعد كل دفعة
 * - Error handling محسّن
 */

(function() {
    'use strict';
    
    const SyncImprovements = {
        /**
         * إنشاء مؤشر التقدم
         */
        createProgressIndicator(totalSheets) {
            // حذف أي مؤشر قديم أولاً
            this.removeProgressIndicator();
            
            const progressIndicator = document.createElement('div');
            progressIndicator.id = 'sync-progress-indicator';
            progressIndicator.style.cssText = `
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                background: white;
                padding: 30px;
                border-radius: 12px;
                box-shadow: 0 10px 40px rgba(0,0,0,0.3);
                z-index: 10001;
                text-align: center;
                min-width: 350px;
                direction: rtl;
            `;
            progressIndicator.innerHTML = `
                <div style="margin-bottom: 20px;">
                    <i class="fas fa-sync fa-spin" style="font-size: 36px; color: #3B82F6;"></i>
                </div>
                <div style="font-size: 18px; font-weight: 600; margin-bottom: 15px; color: #1F2937;">
                    جاري المزامنة مع Google Sheets
                </div>
                <div style="margin-bottom: 15px;">
                    <div style="background: #E5E7EB; height: 8px; border-radius: 4px; overflow: hidden;">
                        <div id="sync-progress-bar" style="background: #3B82F6; height: 100%; width: 0%; transition: width 0.3s;"></div>
                    </div>
                </div>
                <div id="sync-progress-text" style="color: #6B7280; font-size: 14px;">
                    0 من ${totalSheets} (0%)
                </div>
                <div style="margin-top: 15px; color: #9CA3AF; font-size: 12px;">
                    يرجى عدم إغلاق المتصفح أو إعادة تحميل الصفحة
                </div>
            `;
            document.body.appendChild(progressIndicator);
            return progressIndicator;
        },
        
        /**
         * تحديث مؤشر التقدم
         */
        updateProgress(completed, total) {
            const percent = Math.round((completed / total) * 100);
            const progressBar = document.getElementById('sync-progress-bar');
            const progressText = document.getElementById('sync-progress-text');
            if (progressBar) progressBar.style.width = `${percent}%`;
            if (progressText) progressText.textContent = `${completed} من ${total} (${percent}%)`;
        },
        
        /**
         * إزالة مؤشر التقدم
         */
        removeProgressIndicator() {
            const progressIndicator = document.getElementById('sync-progress-indicator');
            if (progressIndicator && progressIndicator.parentNode) {
                progressIndicator.parentNode.removeChild(progressIndicator);
            }
        },
        
        /**
         * معالجة دفعة من الأوراق
         */
        async processBatch(batch, readFromSheetsFunc, sheetMapping, shouldLog) {
            const results = await Promise.allSettled(
                batch.map(sheetName =>
                    readFromSheetsFunc(sheetName)
                        .then(data => ({ sheetName, data, success: true }))
                        .catch(error => ({ sheetName, error, success: false }))
                )
            );
            
            let syncedInBatch = 0;
            const failedInBatch = [];
            
            results.forEach(result => {
                if (result.status === 'fulfilled') {
                    const { sheetName, data, error, success } = result.value;
                    const key = sheetMapping[sheetName];
                    
                    if (!key) {
                        if (shouldLog) {
                            Utils.safeWarn(`⚠ لم يتم تعيين مفتاح لـ ورقة العمل ${sheetName}`);
                        }
                        return;
                    }
                    
                    if (!success || error) {
                        failedInBatch.push(sheetName);
                        if (shouldLog) {
                            Utils.safeWarn(`⚠ فشل تحميل ${sheetName}:`, error?.message || error);
                        }
                        return;
                    }
                    
                    if (Array.isArray(data)) {
                        AppState.appData[key] = data;
                        if (data.length > 0) {
                            syncedInBatch++;
                            if (shouldLog) {
                                Utils.safeLog(`✅ تم تحميل ${data.length} سجل من ${sheetName}`);
                            }
                        } else if (shouldLog) {
                            Utils.safeLog(`✅ ${sheetName} فارغة (تم التخطي بشكل آمن)`);
                        }
                    } else {
                        AppState.appData[key] = [];
                        if (shouldLog) {
                            Utils.safeLog(`✅ ${sheetName} فارغة وتطبيق بـ array فارغ كقيمة افتراضية آمنة`);
                        }
                    }
                }
            });
            
            return { syncedInBatch, failedInBatch };
        }
    };
    
    // تصدير للاستخدام العام
    window.SyncImprovements = SyncImprovements;
    
    // Monkey patch لدالة syncData في GoogleIntegration
    // ننتظر حتى يتم تحميل GoogleIntegration ثم نقوم بالـ patch
    document.addEventListener('DOMContentLoaded', function() {
        // استخدام setTimeout للتأكد من تحميل جميع الملفات
        setTimeout(function() {
            if (typeof GoogleIntegration !== 'undefined' && GoogleIntegration.syncData) {
                const originalSyncData = GoogleIntegration.syncData;
                
                GoogleIntegration.syncData = async function(options = {}) {
                    const {
                        silent = false,
                        showLoader = false,
                        notifyOnSuccess = !silent,
                        notifyOnError = !silent,
                        includeUsersSheet = true
                    } = options;
                    
                    if (!AppState.googleConfig.appsScript.enabled || !AppState.googleConfig.appsScript.scriptUrl) {
                        if (!silent) {
                            Utils.safeLog('Google Sheets غير مفعل أو لا يوجد رابط سكريبت - سيتم استخدام البيانات المحلية');
                            Notification.warning('Google Sheets غير مفعل. يتم استخدام البيانات المحلية فقط');
                        }
                        return false;
                    }
                    
                    try {
                        const shouldLog = AppState.debugMode && !silent;
                        if (shouldLog) {
                            Utils.safeLog('🔄 بدء مزامنة البيانات مع Google Sheets...');
                        }
                        
                        if (showLoader && typeof Loading !== 'undefined') {
                            Loading.show();
                        }
                        
                        // جلب قائمة الأوراق (نسخة من الكود الأصلي)
                        const baseSheets = [
                            'Users', 'Incidents', 'NearMiss', 'PTW', 'Training',
                            'ClinicVisits', 'Medications', 'SickLeave', 'Injuries', 'ClinicInventory',
                            'FireEquipment', 'FireEquipmentAssets', 'FireEquipmentInspections',
                            'PeriodicInspectionCategories', 'PeriodicInspectionRecords', 'PeriodicInspectionSchedules', 'PeriodicInspectionChecklists',
                            'PPE', 'ViolationTypes', 'Violations',
                            'Contractors', 'ApprovedContractors', 'ContractorEvaluations',
                            'Employees', 'BehaviorMonitoring', 'ChemicalSafety', 'DailyObservations',
                            'ISODocuments', 'ISOProcedures', 'ISOForms', 'SOPJHA', 'RiskAssessments',
                            'LegalDocuments', 'HSEAudits', 'HSENonConformities', 'HSECorrectiveActions',
                            'HSEObjectives', 'HSERiskAssessments', 'EnvironmentalAspects', 'EnvironmentalMonitoring',
                            'Sustainability', 'CarbonFootprint', 'WasteManagement', 'EnergyEfficiency',
                            'WaterManagement', 'RecyclingPrograms', 'EmergencyAlerts', 'EmergencyPlans',
                            'SafetyTeamMembers', 'SafetyOrganizationalStructure', 'SafetyJobDescriptions',
                            'SafetyTeamKPIs', 'SafetyTeamAttendance', 'SafetyTeamLeaves', 'SafetyTeamTasks',
                            'SafetyBudgets', 'SafetyBudgetTransactions', 'SafetyPerformanceKPIs',
                            'ActionTrackingRegister', 'UserActivityLog'
                        ];
                        
                        // تطبيق نفس منطق التصفية من الكود الأصلي
                        let sheets = baseSheets.slice();
                        const sheetMapping = {
                            'Users': 'users', 'Incidents': 'incidents', 'NearMiss': 'nearmiss',
                            'PTW': 'ptw', 'Training': 'training', 'ClinicVisits': 'clinicVisits',
                            'Medications': 'medications', 'SickLeave': 'sickLeave', 'Injuries': 'injuries',
                            'ClinicInventory': 'clinicInventory', 'FireEquipment': 'fireEquipment',
                            'FireEquipmentAssets': 'fireEquipmentAssets', 'FireEquipmentInspections': 'fireEquipmentInspections',
                            'PeriodicInspectionCategories': 'periodicInspectionCategories',
                            'PeriodicInspectionRecords': 'periodicInspectionRecords',
                            'PeriodicInspectionSchedules': 'periodicInspectionSchedules',
                            'PeriodicInspectionChecklists': 'periodicInspectionChecklists',
                            'PPE': 'ppe', 'ViolationTypes': 'violationTypes', 'Violations': 'violations',
                            'Contractors': 'contractors', 'ApprovedContractors': 'approvedContractors',
                            'ContractorEvaluations': 'contractorEvaluations', 'Employees': 'employees',
                            'BehaviorMonitoring': 'behaviorMonitoring', 'ChemicalSafety': 'chemicalSafety',
                            'DailyObservations': 'dailyObservations', 'ISODocuments': 'isoDocuments',
                            'ISOProcedures': 'isoProcedures', 'ISOForms': 'isoForms',
                            'SOPJHA': 'sopJHA', 'RiskAssessments': 'riskAssessments',
                            'LegalDocuments': 'legalDocuments', 'HSEAudits': 'hseAudits',
                            'HSENonConformities': 'hseNonConformities', 'HSECorrectiveActions': 'hseCorrectiveActions',
                            'HSEObjectives': 'hseObjectives', 'HSERiskAssessments': 'hseRiskAssessments',
                            'EnvironmentalAspects': 'environmentalAspects', 'EnvironmentalMonitoring': 'environmentalMonitoring',
                            'Sustainability': 'sustainability', 'CarbonFootprint': 'carbonFootprint',
                            'WasteManagement': 'wasteManagement', 'EnergyEfficiency': 'energyEfficiency',
                            'WaterManagement': 'waterManagement', 'RecyclingPrograms': 'recyclingPrograms',
                            'EmergencyAlerts': 'emergencyAlerts', 'EmergencyPlans': 'emergencyPlans',
                            'SafetyTeamMembers': 'safetyTeamMembers',
                            'SafetyOrganizationalStructure': 'safetyOrganizationalStructure',
                            'SafetyJobDescriptions': 'safetyJobDescriptions',
                            'SafetyTeamKPIs': 'safetyTeamKPIs', 'SafetyTeamAttendance': 'safetyTeamAttendance',
                            'SafetyTeamLeaves': 'safetyTeamLeaves', 'SafetyTeamTasks': 'safetyTeamTasks',
                            'SafetyBudgets': 'safetyBudgets', 'SafetyBudgetTransactions': 'safetyBudgetTransactions',
                            'SafetyPerformanceKPIs': 'safetyPerformanceKPIs',
                            'ActionTrackingRegister': 'actionTrackingRegister',
                            'UserActivityLog': 'user_activity_log'
                        };
                        
                        // تطبيق صلاحيات المستخدم (منطق مبسط)
                        if (AppState.currentUser && AppState.currentUser.role !== 'admin' && typeof Permissions !== 'undefined') {
                            const accessibleModules = Permissions.getAccessibleModules(true);
                            const moduleSheetsMap = {
                                'users': ['Users'], 'incidents': ['Incidents'], 'nearmiss': ['NearMiss'],
                                'ptw': ['PTW'], 'training': ['Training'],
                                'clinic': ['ClinicVisits', 'Medications', 'SickLeave', 'Injuries', 'ClinicInventory'],
                                'fire-equipment': ['FireEquipment', 'FireEquipmentAssets', 'FireEquipmentInspections'],
                                'periodic-inspections': ['PeriodicInspectionCategories', 'PeriodicInspectionRecords', 'PeriodicInspectionSchedules', 'PeriodicInspectionChecklists'],
                                'ppe': ['PPE'], 'violations': ['Violations', 'ViolationTypes'],
                                'contractors': ['Contractors', 'ApprovedContractors', 'ContractorEvaluations'],
                                'employees': ['Employees'], 'behavior-monitoring': ['BehaviorMonitoring'],
                                'chemical-safety': ['ChemicalSafety'], 'daily-observations': ['DailyObservations'],
                                'iso': ['ISODocuments', 'ISOProcedures', 'ISOForms', 'HSEAudits'],
                                'sop-jha': ['SOPJHA'], 'risk-assessment': ['RiskAssessments', 'HSERiskAssessments'],
                                'legal-documents': ['LegalDocuments'],
                                'sustainability': ['Sustainability', 'EnvironmentalAspects', 'EnvironmentalMonitoring', 'CarbonFootprint', 'WasteManagement', 'EnergyEfficiency', 'WaterManagement', 'RecyclingPrograms'],
                                'emergency': ['EmergencyAlerts', 'EmergencyPlans'],
                                'safety-budget': ['SafetyBudgets', 'SafetyBudgetTransactions'],
                                'safety-performance-kpis': ['SafetyPerformanceKPIs', 'SafetyTeamKPIs'],
                                'safety-health-management': ['SafetyTeamMembers', 'SafetyOrganizationalStructure', 'SafetyJobDescriptions', 'SafetyTeamKPIs', 'SafetyTeamAttendance', 'SafetyTeamLeaves', 'SafetyTeamTasks'],
                                'action-tracking': ['ActionTrackingRegister', 'HSECorrectiveActions', 'HSENonConformities', 'HSEObjectives']
                            };
                            
                            const allowedSheets = new Set(includeUsersSheet ? ['Users'] : []);
                            accessibleModules.forEach(module => {
                                const moduleSheets = moduleSheetsMap[module];
                                if (Array.isArray(moduleSheets)) {
                                    moduleSheets.forEach(sheet => allowedSheets.add(sheet));
                                }
                            });
                            sheets = sheets.filter(sheet => allowedSheets.has(sheet));
                        }
                        
                        if (sheets.length === 0) {
                            if (showLoader && typeof Loading !== 'undefined') {
                                Loading.hide();
                            }
                            if (shouldLog) {
                                Utils.safeLog('❌ لا يوجد أوراق عمل للمزامنة');
                            }
                            return true;
                        }
                        
                        // ========================================
                        // البدء في المعالجة المحسّنة
                        // ========================================
                        const BATCH_SIZE = 5;
                        let syncedCount = 0;
                        const failedSheets = [];
                        
                        // عرض مؤشر التقدم
                        if (showLoader) {
                            SyncImprovements.createProgressIndicator(sheets.length);
                        }
                        
                        // معالجة الأوراق على دفعات
                        for (let i = 0; i < sheets.length; i += BATCH_SIZE) {
                            const batch = sheets.slice(i, Math.min(i + BATCH_SIZE, sheets.length));
                            const batchNumber = Math.floor(i / BATCH_SIZE) + 1;
                            const totalBatches = Math.ceil(sheets.length / BATCH_SIZE);
                            
                            if (shouldLog) {
                                Utils.safeLog(`🔄 معالجة الدفعة ${batchNumber} من ${totalBatches} (${batch.length} أوراق)`);
                            }
                            
                            // معالجة الدفعة
                            const { syncedInBatch, failedInBatch } = await SyncImprovements.processBatch(
                                batch,
                                GoogleIntegration.readFromSheets.bind(GoogleIntegration),
                                sheetMapping,
                                shouldLog
                            );
                            
                            syncedCount += syncedInBatch;
                            failedSheets.push(...failedInBatch);
                            
                            // تحديث مؤشر التقدم
                            if (showLoader) {
                                SyncImprovements.updateProgress(Math.min(i + BATCH_SIZE, sheets.length), sheets.length);
                            }
                            
                            // حفظ البيانات بعد كل دفعة
                            const dm = (typeof window !== 'undefined' && window.DataManager) || 
                                       (typeof DataManager !== 'undefined' && DataManager);
                            if (dm && typeof dm.save === 'function') {
                                dm.save();
                            }
                            
                            // إضافة تأخير بسيط بين الدفعات
                            if (i + BATCH_SIZE < sheets.length) {
                                await new Promise(resolve => setTimeout(resolve, 500));
                            }
                        }
                        
                        // إزالة مؤشر التقدم
                        if (showLoader) {
                            SyncImprovements.removeProgressIndicator();
                        }
                        
                        // التهيئة النهائية
                        if (typeof ViolationTypesManager !== 'undefined') {
                            ViolationTypesManager.ensureInitialized();
                        }
                        if (typeof PeriodicInspectionStore !== 'undefined') {
                            PeriodicInspectionStore.ensureInitialized();
                        }
                        
                        // حفظ نهائي
                        const dm = (typeof window !== 'undefined' && window.DataManager) || 
                                   (typeof DataManager !== 'undefined' && DataManager);
                        if (dm && typeof dm.save === 'function') {
                            dm.save();
                        }
                        
                        if (showLoader && typeof Loading !== 'undefined') {
                            Loading.hide();
                        }
                        
                        const success = failedSheets.length === 0;
                        
                        if (success) {
                            if (notifyOnSuccess && syncedCount > 0) {
                                Notification.success('تم مزامنة البيانات مع Google Sheets بنجاح');
                            } else if (shouldLog) {
                                Utils.safeLog(`✅ مزامنة البيانات: ${syncedCount} ورقة تحتوي على بيانات`);
                            }
                        } else {
                            if (notifyOnError) {
                                Notification.warning(`فشل مزامنة بعض الأوراق: ${failedSheets.join(', ')}`);
                            }
                            if (shouldLog) {
                                Utils.safeWarn('⚠ الأوراق التي فشلت في المزامنة:', failedSheets);
                            }
                        }
                        
                        return success || syncedCount > 0;
                    } catch (error) {
                        if (showLoader) {
                            SyncImprovements.removeProgressIndicator();
                            if (typeof Loading !== 'undefined') {
                                Loading.hide();
                            }
                        }
                        Utils.safeError('خطأ في المزامنة:', error);
                        if (notifyOnError) {
                            Notification.error('خطأ في المزامنة مع Google Sheets: ' + error.message);
                        }
                        return false;
                    }
                };
                
                Utils.safeLog('✅ تم تطبيق تحسينات المزامنة بنجاح');
            }
        }, 2000); // انتظار 2 ثانية للتأكد من تحميل جميع الملفات
    });
})();
