/**
 * Modules Loader
 * محمل الموديولات - يقوم بتحميل جميع الموديولات المقسمة
 * 
 * هذا الملف يحل محل app-modules.js بعد التقسيم
 */

// قائمة الموديولات المطلوب تحميلها (31 موديول)
const MODULES_TO_LOAD = [
    'users',
    'incidents',
    'nearmiss',
    'ptw',
    'training',
    'reports',
    'settings',
    'clinic',
    'fireequipment',
    'ppe',
    'periodicinspections',
    'violations',
    'contractors',
    'employees',
    'behaviormonitoring',
    'chemicalsafety',
    'dailyobservations',
    'iso',
    'emergency',
    'safetybudget',
    'actiontrackingregister',
    'hse',
    'safetyperformancekpis',
    'sustainability',
    'riskassessment',
    'legaldocuments',
    'safetyhealthmanagement',
    'usertasks',
    'sopjha',
    'aiassistant',
    'useraiassistant'
];

/**
 * تحميل جميع الموديولات
 */
async function loadAllModules() {
    const basePath = 'js/modules/modules/';
    const log = (typeof Utils !== 'undefined' && Utils.safeLog) ? Utils.safeLog : console.log;
    const logError = (typeof Utils !== 'undefined' && Utils.safeError) ? Utils.safeError : console.error;
    
    const promises = MODULES_TO_LOAD.map(moduleName => {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = `${basePath}${moduleName}.js`;
            script.defer = true;
            script.onload = () => {
                log(`✅ تم تحميل الموديول: ${moduleName}`);
                resolve();
            };
            script.onerror = () => {
                logError(`❌ فشل تحميل الموديول: ${moduleName}`);
                reject(new Error(`Failed to load module: ${moduleName}`));
            };
            document.head.appendChild(script);
        });
    });

    try {
        await Promise.all(promises);
        log('✅ تم تحميل جميع الموديولات بنجاح');
    } catch (error) {
        logError('❌ حدث خطأ في تحميل الموديولات:', error);
    }
}

// تحميل الموديولات عند جاهزية DOM
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAllModules);
} else {
    loadAllModules();
}
