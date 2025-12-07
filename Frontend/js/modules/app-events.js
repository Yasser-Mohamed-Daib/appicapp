// ===== Inline Authentication Helper Functions =====

/**
 * إنشاء مستخدمين افتراضيين
 */
async function createDefaultUsers() {
    // تعريف المستخدمين الافتراضيين
    const defaultUsers = [
        {
            id: Utils.generateId('USER'),
            name: 'مدير النظام',
            email: 'admin@hse.local',
            password: 'admin123',
            role: 'admin',
            department: 'إدارة السلامة والصحة المهنية',
            createdAt: new Date().toISOString(),
            status: 'نشط',
            lastLogin: null,
            isFirstLogin: true,
            needsPasswordChange: true
        }
    ];
    
    // تشفير كلمات المرور
    for (const user of defaultUsers) {
        if (user.password) {
            user.passwordHash = await Utils.hashPassword(user.password);
            delete user.password;
        }
    }
    
    // حفظ المستخدمين في AppState
    AppState.appData.users = defaultUsers;
    
    // حفظ البيانات باستخدام window.DataManager
    if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
        window.DataManager.save();
    } else {
        Utils.safeError('❌ DataManager غير متاح - فشل حفظ المستخدمين الافتراضيين');
        throw new Error('نظام إدارة البيانات غير جاهز');
    }
    
    Utils.safeLog('✅ تم إنشاء المستخدمين الافتراضيين:', defaultUsers.length);
}

/**
 * تحويل كلمات المرور النصية إلى مشفرة
 */
async function migrateUsersToHashedPasswords() {
    if (!AppState.appData.users || !Array.isArray(AppState.appData.users)) {
        return;
    }
    
    const usersToMigrate = AppState.appData.users.filter(user => {
        // تخطي المستخدمين الذين لديهم passwordHash بالفعل
        if (user.passwordHash) return false;
        // تحويل المستخدمين الذين لديهم password نصي فقط
        return user.password && typeof user.password === 'string';
    });

    if (usersToMigrate.length === 0) {
        // لا يوجد مستخدمون بحاجة للتحويل
        return;
    }

    Utils.safeLog(`🔄 بدء تحويل ${usersToMigrate.length} مستخدم إلى passwordHash...`);

    for (const user of usersToMigrate) {
        try {
            // تشفير كلمة المرور
            user.passwordHash = await Utils.hashPassword(user.password);
            // حذف كلمة المرور النصية
            delete user.password;
            Utils.safeLog(`✅ تم تحويل كلمة المرور للمستخدم: ${user.email}`);
        } catch (error) {
            Utils.safeError(`❌ فشل تحويل كلمة المرور للمستخدم ${user.email}:`, error);
        }
    }

    // حفظ التغييرات باستخدام window.DataManager
    if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
        window.DataManager.save();
    } else {
        Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ التغييرات');
    }
    Utils.safeLog(`✅ تم تحويل ${usersToMigrate.length} مستخدم بنجاح`);
}

// ===== Event Listeners =====
// Note: App initialization is handled in modules-loader.js
// This file only contains inline helper functions

// Export helper functions to global scope
if (typeof window !== 'undefined') {
    window.createDefaultUsers = createDefaultUsers;
    window.migrateUsersToHashedPasswords = migrateUsersToHashedPasswords;
}
