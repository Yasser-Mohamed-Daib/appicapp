/**
 * Auth Module - موديول المصادقة
 * تم استخراجه من app-modules.js لتحسين الأداء
 */

// تعريف Auth كمتغير عام (global) ليكون متاحاً لجميع الملفات
window.Auth = {
    // ملاحظة: المستخدمون يجب أن يكونوا من قاعدة البيانات فقط
    // لا يتم تخزين كلمات المرور في الكود لأسباب أمنية
    validUsers: {
        // تم إزالة كلمات المرور من الكود لأسباب أمنية
        // المستخدمون الآن يحملون من قاعدة البيانات فقط
    },

    /**
     * تسجيل الدخول
     */
    async login(email, password, remember = false) {
        // التحقق من وجود DataManager قبل البدء
        if (typeof window.DataManager === 'undefined') {
            Utils.safeError('❌ خطأ فادح: DataManager غير محمل');
            const errorMessage = 'نظام إدارة البيانات غير جاهز. يرجى تحديث الصفحة والمحاولة مرة أخرى.';
            if (typeof window.Notification !== 'undefined') {
                window.Notification.error(errorMessage);
            }
            return { success: false, message: errorMessage };
        }
        
        // إزالة تسجيل المعلومات الحساسة في الإنتاج
        const isProduction = window.location.hostname !== 'localhost' && !window.location.hostname.includes('127.0.0.1');
        if (!isProduction) {
            Utils.safeLog(' بدء تسجيل الدخول:', { email, passwordLength: password?.length, remember });
        }

        if (!email || !password) {
            if (!isProduction) {
                Utils.safeWarn('⚠️ بيانات ناقصة:', { email: !!email, password: !!password });
            }
            const errorMessage = 'يرجى إدخال البريد الإلكتروني وكلمة المرور';
            Notification.error(errorMessage);
            return { success: false, message: errorMessage };
        }

        email = email.trim().toLowerCase();

        // التحقق من Rate Limiting
        try {
            await Utils.RateLimiter.checkLockout(email);
        } catch (error) {
            Notification.error(error.message);
            return { success: false, message: error.message };
        }

        if (!isProduction) {
            Utils.safeLog('✅ البريد بعد التنظيف:', email);
        }

        if (!Utils.isValidEmail(email)) {
            Utils.safeWarn('⚠️ بريد إلكتروني غير صحيح:', email);
            const errorMessage = 'يرجى إدخال بريد إلكتروني صحيح';
            Notification.error(errorMessage);
            return { success: false, message: errorMessage };
        }

        // استخدام البيانات المحلية أولاً لتسريع تسجيل الدخول
        // المزامنة ستحدث في الخلفية بعد تسجيل الدخول الناجح
        const localUsersCount = Array.isArray(AppState.appData.users) ? AppState.appData.users.length : 0;
        if (localUsersCount > 0) {
            Utils.safeLog(`📊 استخدام ${localUsersCount} مستخدم محلي - تسجيل دخول سريع`);
        } else {
            // فقط إذا لم توجد بيانات محلية، نحاول مزامنة سريعة (بدون await)
            if (AppState.googleConfig && AppState.googleConfig.appsScript && AppState.googleConfig.appsScript.enabled && AppState.googleConfig.appsScript.scriptUrl) {
                Utils.safeLog('🔄 لا توجد بيانات محلية - مزامنة سريعة في الخلفية...');
                // مزامنة غير متزامنة (لا ننتظرها)
                GoogleIntegration.syncUsers(true).then(syncResult => {
                    if (syncResult) {
                        Utils.safeLog('✅ تم تحديث قائمة المستخدمين من Google Sheets');
                    }
                }).catch(error => {
                    const errorMsg = error?.message || '';
                    const isNormalError = errorMsg.includes('معرف Google Sheets غير محدد') ||
                        errorMsg.includes('غير متاح') ||
                        errorMsg.includes('not available');
                    if (!isNormalError) {
                        Utils.safeWarn('⚠ فشل تحديث المستخدمين من Google Sheets:', error);
                    }
                });
            } else {
                Utils.safeLog(`📊 Google Sheets غير مفعّل - استخدام ${localUsersCount} مستخدم محلي`);
            }
        }

        // ملاحظة: تم إزالة المستخدمين الثابتين لأسباب أمنية
        // جميع المستخدمين يجب أن يكونوا من قاعدة البيانات قط
        let user = null; // تم إزالة validUsers لأسباب أمنية

        // البحث ي قاعدة بيانات المستخدمين من Google Sheets
        let foundUser = null;
        let users = AppState.appData.users || [];

        // معالجة البيانات إذا كانت تحتوي على JSON strings (من Google Sheets)
        if (users.length > 0) {
            users = users.map(u => {
                // إذا كانت permissions عبارة عن string JSON، نحولها إلى كائن
                if (typeof u.permissions === 'string' && u.permissions.trim() !== '') {
                    try {
                        u.permissions = JSON.parse(u.permissions);
                    } catch (e) {
                        Utils.safeWarn('⚠ شل تحليل permissions:', e);
                        u.permissions = {};
                    }
                }
                // إذا كانت loginHistory عبارة عن string JSON، نحولها إلى مصفوفة
                if (typeof u.loginHistory === 'string' && u.loginHistory.trim() !== '') {
                    try {
                        u.loginHistory = JSON.parse(u.loginHistory);
                    } catch (e) {
                        Utils.safeWarn('⚠ شل تحليل loginHistory:', e);
                        u.loginHistory = [];
                    }
                }
                return u;
            });
        }

        Utils.safeLog(' البحث ي قاعدة البيانات، عدد المستخدمين:', users.length);

        if (users.length > 0) {
            // البحث باستخدام عدة طرق لضمان العثور على المستخدم
            foundUser = users.find(u => {
                if (!u || !u.email) return false;
                const userEmail = typeof u.email === 'string' ? u.email.toLowerCase().trim() : '';
                return userEmail === email;
            });
            Utils.safeLog(' نتيجة البحث ي قاعدة البيانات:', foundUser ? '✅ موجود' : ' غير موجود');

            if (foundUser) {
                Utils.safeLog('📋 بيانات المستخدم الموجود:', {
                    email: foundUser.email,
                    name: foundUser.name,
                    role: foundUser.role,
                    active: foundUser.active,
                    hasPassword: !!foundUser.password
                });
            }
        }

        // إذا لم يتم العثور عليه في المستخدمين الثابتين، نستخدم المستخدم من قاعدة البيانات
        if (!user && foundUser) {
            Utils.safeLog('✅ تم العثور على المستخدم في قاعدة البيانات');
            // التحقق من حالة الحساب (إذا كانت active غير محددة أو true، نعتبرها معّلة)
            if (foundUser.active === false || foundUser.active === 'false') {
                Utils.safeWarn('⚠️ الحساب غير معّل');
                const errorMessage = 'هذا الحساب غير مفعّل. يرجى الاتصال بالمدير';
                Notification.error(errorMessage);
                return { success: false, message: errorMessage };
            }

            // التحقق من وجود passwordHash
            if (!foundUser.passwordHash || foundUser.passwordHash.trim() === '' || foundUser.passwordHash === '***') {
                Utils.safeWarn('⚠️ المستخدم موجود لكن لا يملك passwordHash صحيح');
                const errorMessage = 'يجب تحديث كلمة المرور. يرجى الاتصال بالمدير لإعادة تعيين كلمة المرور.';
                Notification.error(errorMessage);
                return { success: false, message: errorMessage };
            }

            user = {
                name: foundUser.name || 'مستخدم',
                password: foundUser.password || '***',
                passwordHash: foundUser.passwordHash || '',
                role: foundUser.role || 'user',
                department: foundUser.department || '',
                permissions: foundUser.permissions || {},
                id: foundUser.id,
                email: foundUser.email
            };

            Utils.safeLog('📋 بيانات المستخدم المحضرة:', {
                email: user.email,
                name: user.name,
                role: user.role,
                hasPasswordHash: !!user.passwordHash && user.passwordHash !== '***',
                passwordHashLength: user.passwordHash?.length || 0
            });
        } else if (!user && !foundUser) {
            // إذا كانت قاعدة البيانات فارغة، نحاول إنشاء المستخدمين الافتراضيين
            if (users.length === 0) {
                Utils.safeLog('⚠️ قاعدة البيانات فارغة - محاولة إنشاء المستخدمين الافتراضيين...');
                try {
                    // التحقق من وجود createDefaultUsers قبل الاستدعاء
                    if (typeof createDefaultUsers === 'function') {
                    await createDefaultUsers();
                    } else if (typeof window.createDefaultUsers === 'function') {
                        await window.createDefaultUsers();
                    } else {
                        throw new Error('دالة createDefaultUsers غير متاحة');
                    }
                    // إعادة تحميل المستخدمين بعد الإنشاء
                    users = AppState.appData.users || [];
                    // البحث مرة أخرى عن المستخدم
                    foundUser = users.find(u => {
                        if (!u || !u.email) return false;
                        const userEmail = typeof u.email === 'string' ? u.email.toLowerCase().trim() : '';
                        return userEmail === email;
                    });

                    if (foundUser) {
                        Utils.safeLog('✅ تم العثور على المستخدم بعد إنشاء المستخدمين الافتراضيين');
                        // استخدام المستخدم الافتراضي
                        user = {
                            name: foundUser.name || 'مستخدم',
                            password: foundUser.password || '***',
                            passwordHash: foundUser.passwordHash || '',
                            role: foundUser.role || 'user',
                            department: foundUser.department || '',
                            permissions: foundUser.permissions || {},
                            id: foundUser.id,
                            email: foundUser.email
                        };
                    } else {
                        // حتى بعد إنشاء المستخدمين الافتراضيين، المستخدم غير موجود
                        Utils.safeWarn('❌ المستخدم غير موجود حتى بعد إنشاء المستخدمين الافتراضيين');
                        let errorMessage = 'قاعدة البيانات فارغة. تم إنشاء مستخدمين افتراضيين.\n';
                        errorMessage += 'يرجى تسجيل الدخول باستخدام أحد الحسابات الافتراضية ثم إضافة مستخدمين من الإعدادات.\n';
                        errorMessage += 'للمساعدة، يرجى التواصل مع مدير النظام.';
                        Notification.error(errorMessage);
                        return false;
                    }
                } catch (createError) {
                    Utils.safeError('❌ فشل إنشاء المستخدمين الافتراضيين:', createError);
                    
                    // محاولة إنشاء مستخدم افتراضي مباشرة بدون DataManager
                    try {
                        Utils.safeLog('🔄 محاولة إنشاء مستخدم افتراضي مباشرة...');
                        const defaultUser = {
                            id: Utils.generateId('USER'),
                            name: 'مدير النظام',
                            email: 'admin@hse.local',
                            passwordHash: await Utils.hashPassword('admin123'),
                            role: 'admin',
                            department: 'إدارة السلامة والصحة المهنية',
                            active: true,
                            createdAt: new Date().toISOString(),
                            isFirstLogin: true,
                            needsPasswordChange: true
                        };
                        
                        if (!AppState.appData.users) {
                            AppState.appData.users = [];
                        }
                        AppState.appData.users.push(defaultUser);
                        
                        // محاولة الحفظ
                        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                            window.DataManager.save();
                        } else {
                            // حفظ مباشر في localStorage كحل بديل
                            try {
                                localStorage.setItem('hse_app_data', JSON.stringify(AppState.appData));
                                Utils.safeLog('✅ تم حفظ المستخدم الافتراضي في localStorage');
                            } catch (localError) {
                                Utils.safeWarn('⚠️ فشل حفظ في localStorage:', localError);
                            }
                        }
                        
                        // إعادة البحث عن المستخدم
                        users = AppState.appData.users || [];
                        foundUser = users.find(u => {
                            if (!u || !u.email) return false;
                            const userEmail = typeof u.email === 'string' ? u.email.toLowerCase().trim() : '';
                            return userEmail === email;
                        });
                        
                        if (foundUser) {
                            Utils.safeLog('✅ تم إنشاء المستخدم الافتراضي بنجاح');
                            user = {
                                name: foundUser.name || 'مستخدم',
                                password: '***',
                                passwordHash: foundUser.passwordHash || '',
                                role: foundUser.role || 'user',
                                department: foundUser.department || '',
                                permissions: foundUser.permissions || {},
                                id: foundUser.id,
                                email: foundUser.email
                            };
                        } else {
                            throw new Error('فشل إنشاء المستخدم الافتراضي');
                        }
                    } catch (fallbackError) {
                        Utils.safeError('❌ فشل إنشاء المستخدم الافتراضي حتى بالطريقة البديلة:', fallbackError);
                    let errorMessage = 'قاعدة البيانات فارغة وفشل إنشاء المستخدمين الافتراضيين.\n';
                    errorMessage += 'يرجى التحقق من إعدادات Google Sheets أو التواصل مع مدير النظام.\n';
                    errorMessage += 'للمساعدة، يرجى التواصل مع مدير النظام على البريد: Yasser.diab@icapp.com.eg';
                        if (typeof Notification !== 'undefined') {
                    Notification.error(errorMessage);
                        } else {
                            alert(errorMessage);
                        }
                        return { success: false, message: errorMessage };
                    }
                }
            } else {
                // قاعدة البيانات ليست فارغة لكن المستخدم غير موجود
                Utils.safeWarn('❌ المستخدم غير موجود في قاعدة البيانات', {
                    email: email,
                    totalUsers: users.length,
                    userEmails: users.map(u => u.email).filter(Boolean)
                });
                const errorMessage = 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
                Notification.error(errorMessage);
                return { success: false, message: errorMessage };
            }
        }

        // التحقق من وجود المستخدم
        if (!user) {
            Utils.safeError('❌ المستخدم غير موجود بعد البحث في قاعدة البيانات');
            const errorMessage = 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
            Notification.error(errorMessage);
            return { success: false, message: errorMessage };
        }

        const inputPasswordRaw = (password || '').trim();
        let hashedStored = (user.passwordHash || '').trim();

        // إضافة سجلات تفصيلية لمعرفة ما تم استرجاعه
        Utils.safeLog('🔍 فحص كلمة المرور المستخدم:', {
            email: email,
            hasPasswordHash: !!user.passwordHash,
            passwordHashLength: user.passwordHash?.length || 0,
            passwordHashValue: user.passwordHash ? (user.passwordHash.substring(0, 10) + '...') : 'غير موجود',
            isPasswordHashValid: user.passwordHash ? Utils.isSha256Hex(user.passwordHash) : false,
            userDataKeys: Object.keys(user)
        });

        // ===== نظام تسجيل الدخول الأول التلقائي =====
        // دعم تسجيل الدخول بكلمة مرور نصية (أول مرة) ثم تحويلها تلقائياً إلى Hash
        
        let isFirstTimeLogin = false;
        let needsHashUpdate = false;
        let passwordMatch = false;
        
        // معالجة passwordHash كـ Object (من Google Sheets)
        if (typeof hashedStored === 'object' && hashedStored !== null) {
            if (hashedStored.value) {
                hashedStored = String(hashedStored.value).trim();
                Utils.safeLog('✅ تم استخراج passwordHash من object');
            } else {
                const values = Object.values(hashedStored);
                if (values.length === 1 && typeof values[0] === 'string') {
                    hashedStored = String(values[0]).trim();
                    Utils.safeLog('✅ تم استخراج passwordHash من object (أول قيمة)');
                } else {
                    hashedStored = String(hashedStored).trim();
                }
            }
        }
        
        // التحقق من نوع passwordHash
        if (!hashedStored || hashedStored === '***' || hashedStored === '') {
            Utils.safeWarn('⚠️ المستخدم ليس لديه passwordHash');
            const errorMessage = 'حسابك غير مكتمل. يرجى التواصل مع مدير النظام لإعداد كلمة المرور.';
            Notification.error(errorMessage);
            return { success: false, message: errorMessage };
        }
        
        if (Utils.isSha256Hex(hashedStored)) {
            // ✅ Hash صحيح - استخدام التحقق المشفر العادي
            Utils.safeLog('✅ passwordHash صحيح (SHA-256) - استخدام التحقق المشفر');
            
            const normalizedInputPassword = await Utils.normalizePasswordForComparison(inputPasswordRaw, hashedStored);
            const storedPassword = hashedStored.toLowerCase().trim();
            const comparableInput = normalizedInputPassword.toLowerCase().trim();
            
            passwordMatch = (storedPassword === comparableInput);
            
            Utils.safeLog('🔑 التحقق من كلمة المرور المشفرة:', {
                storedPasswordLength: storedPassword?.length || 0,
                comparableInputLength: comparableInput?.length || 0,
                passwordsMatch: passwordMatch
            });
            
        } else {
            // ⚠️ ليس Hash - قد يكون كلمة مرور نصية (تسجيل دخول أول مرة)
            Utils.safeLog('⚠️ passwordHash ليس SHA-256 - قد يكون كلمة مرور نصية');
            Utils.safeLog('الطول:', hashedStored?.length);
            Utils.safeLog('القيمة (أول 10 أحرف):', hashedStored?.substring(0, 10));
            
            // التحقق المباشر من كلمة المرور النصية
            if (hashedStored === inputPasswordRaw) {
                Utils.safeLog('✅ تطابق مباشر مع كلمة المرور النصية!');
                Utils.safeLog('🔄 سيتم تحويل كلمة المرور إلى Hash وتحديث Google Sheets');
                
                passwordMatch = true;
                isFirstTimeLogin = true;
                needsHashUpdate = true;
                
                // تشفير كلمة المرور
                const newHash = await Utils.hashPassword(inputPasswordRaw);
                Utils.safeLog('🔐 Hash الجديد:', newHash);
                
                // تحديث foundUser مؤقتاً
                foundUser.passwordHash = newHash;
                foundUser.requiresPasswordChange = false;
                foundUser.isFirstLogin = false;
                
                // تحديث hashedStored للاستخدام في باقي الكود
                hashedStored = newHash;
                
            } else {
                Utils.safeWarn('⚠️ passwordHash غير صالح وليس كلمة مرور صحيحة');
                const errorMessage = 'بيانات الحساب غير صحيحة. يرجى التواصل مع مدير النظام.';
                Notification.error(errorMessage);
                return { success: false, message: errorMessage };
            }
        }
        
        // التحقق من نتيجة المطابقة
        if (!passwordMatch) {
            // محاولة أخيرة: مزامنة قسرية للتحقق من التحديثات
            if (AppState.googleConfig.appsScript.enabled) {
                Utils.safeLog('🔄 كلمة المرور غير صحيحة - محاولة مزامنة قسرية...');
                try {
                    await GoogleIntegration.syncUsers(true);

                    // إعادة تحميل المستخدم
                    const refreshedUsers = AppState.appData.users || [];
                    const refreshedUser = refreshedUsers.find(u => {
                        if (!u || !u.email) return false;
                        const userEmail = typeof u.email === 'string' ? u.email.toLowerCase().trim() : '';
                        return userEmail === email;
                    });

                    if (refreshedUser && refreshedUser.passwordHash) {
                        const newStoredHash = refreshedUser.passwordHash.trim().toLowerCase();
                        const newComparableInput = (await Utils.normalizePasswordForComparison(inputPasswordRaw, newStoredHash)).toLowerCase().trim();

                        if (newStoredHash === newComparableInput) {
                            Utils.safeLog('✅ نجح تسجيل الدخول بعد المزامنة القسرية');
                            passwordMatch = true;
                            foundUser = refreshedUser;
                            hashedStored = newStoredHash;
                        }
                    }
                } catch (syncError) {
                    Utils.safeWarn('⚠ فشل المزامنة القسرية:', syncError);
                }
            }

            // إعادة التحقق
            if (!passwordMatch) {
                // تسجيل محاولة فاشلة
                try {
                    await Utils.RateLimiter.recordFailedAttempt(email);
                } catch (rateLimitError) {
                    Notification.error(rateLimitError.message);
                    return { success: false, message: rateLimitError.message };
                }

                Utils.safeError('❌ كلمة المرور غير صحيحة');
                const errorMessage = 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
                Notification.error(errorMessage);
                return { success: false, message: errorMessage };
            }
        }

        // إذا نجح تسجيل الدخول، مسح محاولات Rate Limiting
        await Utils.RateLimiter.clearAttempts(email);

        const loginTime = new Date().toISOString();

        // استخدام بيانات المستخدم الكاملة من قاعدة البيانات إن وجدت
        const fullUserData = foundUser || (users.find(u => {
            if (!u || !u.email) return false;
            const userEmail = typeof u.email === 'string' ? u.email.toLowerCase().trim() : '';
            return userEmail === email;
        }));

        let userPermissions = user.permissions || {};
        if (fullUserData && fullUserData.permissions) {
            if (typeof fullUserData.permissions === 'string') {
                try {
                    userPermissions = JSON.parse(fullUserData.permissions);
                } catch (e) {
                    Utils.safeWarn('⚠ فشل تحليل permissions:', e);
                    userPermissions = {};
                }
            } else {
                userPermissions = fullUserData.permissions;
            }
        }

        AppState.currentUser = {
            email,
            name: user.name,
            role: user.role || 'user',
            department: user.department || '',
            permissions: userPermissions,
            id: fullUserData?.id || user.id,
            passwordHash: hashedStored,
            passwordChanged: fullUserData?.passwordChanged ?? false,
            forcePasswordChange: fullUserData?.forcePasswordChange === true,
            loginTime: loginTime
        };

        Utils.safeLog('✅ تسجيل الدخول ناجح:', AppState.currentUser);
        Utils.safeLog('📋 الصلاحيات:', AppState.currentUser.permissions);

        // إذا كان تسجيل دخول أول مرة، حدّث Google Sheets بالـ Hash الجديد
        if (needsHashUpdate) {
            Utils.safeLog('🔄 ===== تحديث Hash في Google Sheets =====');
            try {
                // إعداد البيانات المحدثة
                const updatedUserData = {
                    ...foundUser,
                    password: '***', // إخفاء كلمة المرور النصية
                    passwordHash: hashedStored, // Hash الجديد
                    requiresPasswordChange: false,
                    isFirstLogin: false,
                    updatedAt: new Date().toISOString()
                };
                
                Utils.safeLog('📤 إرسال Hash الجديد إلى Google Sheets...');
                
                // تحديث في Google Sheets
                if (typeof GoogleIntegration !== 'undefined' && GoogleIntegration.updateUser) {
                    GoogleIntegration.updateUser(updatedUserData).then(updateResult => {
                        if (updateResult && updateResult.success) {
                            Utils.safeLog('✅ تم تحديث passwordHash في Google Sheets بنجاح!');
                        } else {
                            Utils.safeWarn('⚠️ فشل تحديث Google Sheets:', updateResult);
                        }
                    }).catch(updateError => {
                        Utils.safeError('❌ خطأ في تحديث Hash:', updateError);
                    });
                }
                
                // تحديث في البيانات المحلية
                const userIndex = AppState.appData.users.findIndex(u => u.email === email);
                if (userIndex !== -1) {
                    AppState.appData.users[userIndex].passwordHash = hashedStored;
                    AppState.appData.users[userIndex].password = '***';
                    AppState.appData.users[userIndex].updatedAt = new Date().toISOString();
                    if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                        window.DataManager.save();
                    }
                    Utils.safeLog('✅ تم تحديث البيانات المحلية');
                }
                
                Utils.safeLog('================================================');
            } catch (updateError) {
                Utils.safeError('❌ خطأ في تحديث Hash:', updateError);
                // نستمر في تسجيل الدخول حتى لو فشل التحديث
            }
        }

        // تسجيل حركة تسجيل الدخول
        if (typeof UserActivityLog !== 'undefined') {
            UserActivityLog.log('login', 'Authentication', null, {
                description: `تسجيل دخول المستخدم ${AppState.currentUser.name || AppState.currentUser.email}`
            }).catch(() => { }); // لا ننتظر حتى لا نبطئ عملية تسجيل الدخول
        }

        // تحديث بيانات تسجيل الدخول للمستخدم في قاعدة البيانات
        const usersList = AppState.appData.users || [];
        const userIndex = usersList.findIndex(u => u.email && u.email.toLowerCase() === email);
        if (userIndex !== -1) {
            usersList[userIndex].lastLogin = loginTime;
            usersList[userIndex].isOnline = true;
            usersList[userIndex].loginHistory = usersList[userIndex].loginHistory || [];
            usersList[userIndex].loginHistory.push({
                time: loginTime,
                ip: 'N/A',
                userAgent: navigator.userAgent.substring(0, 100)
            });
            // الاحتفاظ بآخر 10 عمليات تسجيل دخول فقط
            if (usersList[userIndex].loginHistory.length > 10) {
                usersList[userIndex].loginHistory = usersList[userIndex].loginHistory.slice(-10);
            }
            AppState.appData.users = usersList;
            if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                window.DataManager.save();
            }
            // لا يتم تحديث Google Sheets تلقائياً بعد تسجيل الدخول للحفاظ على السجلات الأصلية
            
            // تحديث جدول المستخدمين فوراً إذا كان مفتوحاً
            if (typeof Users !== 'undefined' && typeof Users.updateUserStatus === 'function') {
                setTimeout(() => {
                    Users.updateUserStatus(usersList[userIndex].id);
                }, 100);
            }
        } else if (!foundUser && user) {
            // إضافة المستخدم إلى قاعدة البيانات (إذا كان جديداً)
            const newUser = {
                id: Utils.generateId('USER'),
                email: email,
                name: user.name,
                password: user.password,
                role: user.role || 'user',
                department: user.department || '',
                active: true,
                permissions: user.permissions || {},
                lastLogin: loginTime,
                isOnline: true,
                loginHistory: [{
                    time: loginTime,
                    ip: 'N/A',
                    userAgent: navigator.userAgent.substring(0, 100)
                }],
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };
            AppState.appData.users.push(newUser);
            if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                window.DataManager.save();
            }
            // لا يتم تحديث Google Sheets تلقائياً بعد تسجيل الدخول للحفاظ على السجلات الأصلية
        }

        // حفظ الجلسة بشكل آمن (بدون passwordHash)
        const safeUserData = {
            email: AppState.currentUser.email,
            name: AppState.currentUser.name,
            role: AppState.currentUser.role,
            department: AppState.currentUser.department,
            permissions: AppState.currentUser.permissions,
            id: AppState.currentUser.id,
            loginTime: AppState.currentUser.loginTime
            // تم إزالة passwordHash لأسباب أمنية
        };

        sessionStorage.setItem('hse_current_session', JSON.stringify(safeUserData));
        Utils.safeLog('💾 تم حفظ الجلسة في sessionStorage');

        // إذا اختار "تذكرني"، نحفظ في localStorage أيضاً
        if (remember) {
            localStorage.setItem('hse_remember_user', JSON.stringify(safeUserData));
            Utils.safeLog('💾 تم حفظ الجلسة في localStorage (تذكرني)');
        } else {
            // إذا لم يختر "تذكرني"، نحذف من localStorage
            localStorage.removeItem('hse_remember_user');
            Utils.safeLog('🗑 تم حذف localStorage (لم يختر تذكرني)');
        }

        // التحقق من التسجيل الأول أو عدم تغيير كلمة المرور
        const requiresPasswordChange = fullUserData?.forcePasswordChange === true;
        const isFirstLogin = !fullUserData?.passwordChanged;

        if (!requiresPasswordChange) {
            Notification.success(`مرحباً ${user.name}`);
        }

        // مزامنة محسّنة بعد تسجيل الدخول - أسرع وأكثر كفاءة
        if (AppState.googleConfig.appsScript.enabled) {
            // مزامنة في الخلفية بعد ثانية واحدة (تقليل من 2 ثانية)
            setTimeout(() => {
                if (typeof GoogleIntegration !== 'undefined' && GoogleIntegration.syncData) {
                    Utils.safeLog('🔄 بدء المزامنة في الخلفية بعد تسجيل الدخول...');
                    GoogleIntegration.syncData({
                        silent: true,
                        showLoader: false,
                        notifyOnSuccess: false,
                        skipCache: false,
                        priority: 'high' // أولوية عالية لتسريع المزامنة
                    }).then(() => {
                        Utils.safeLog('✅ اكتملت المزامنة في الخلفية');
                        // بعد اكتمال المزامنة، نحدّث العرض تلقائياً
                        if (typeof UI !== 'undefined' && typeof UI.refreshCurrentSection === 'function') {
                            UI.refreshCurrentSection();
                        }
                    }).catch(err => {
                        Utils.safeWarn('⚠ فشل المزامنة في الخلفية:', err);
                    });
                }
            }, 1000); // تقليل من 2000ms إلى 1000ms لتسريع المزامنة
        }

        // إرجاع معلومات عن حالة تغيير كلمة المرور
        return {
            success: true,
            requiresPasswordChange: requiresPasswordChange,
            isFirstLogin: isFirstLogin
        };
    },
    logout() {
        // إيقاف نظام عدم النشاط
        if (typeof InactivityManager !== 'undefined') {
            InactivityManager.stop();
        }

        // تسجيل حركة تسجيل الخروج قبل حذف بيانات المستخدم
        if (AppState.currentUser && typeof UserActivityLog !== 'undefined') {
            const userName = AppState.currentUser.name || AppState.currentUser.email || 'مستخدم غير معروف';
            UserActivityLog.log('logout', 'Authentication', null, {
                description: `تسجيل خروج المستخدم ${userName}`
            }).catch(() => { }); // لا ننتظر حتى لا نبطئ عملية تسجيل الخروج
        }

        // تحديث حالة المستخدم إلى غير متصل
        if (AppState.currentUser && AppState.currentUser.email) {
            const users = AppState.appData.users || [];
            const userIndex = users.findIndex(u => u.email && u.email.toLowerCase() === AppState.currentUser.email.toLowerCase());
            if (userIndex !== -1) {
                users[userIndex].isOnline = false;
                users[userIndex].lastLogout = new Date().toISOString();
                AppState.appData.users = users;
                if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
                    window.DataManager.save();
                }
                // لا يتم تحديث Google Sheets تلقائياً بعد تسجيل الخروج
                
                // تحديث جدول المستخدمين فوراً إذا كان مفتوحاً
                if (typeof Users !== 'undefined' && typeof Users.updateUserStatus === 'function') {
                    setTimeout(() => {
                        Users.updateUserStatus(users[userIndex].id);
                    }, 100);
                }
            }
        }

        AppState.currentUser = null;
        
        // مسح جميع بيانات الجلسة
        try {
            localStorage.removeItem('hse_remember_user');
            sessionStorage.removeItem('hse_current_session');
            sessionStorage.removeItem('hse_current_section');
            Utils.safeLog('✅ تم مسح جميع بيانات الجلسة');
        } catch (e) {
            Utils.safeWarn('⚠️ فشل مسح بعض بيانات الجلسة:', e);
        }
        
        if (typeof Notification !== 'undefined') {
            Notification.info('تم تسجيل الخروج بنجاح');
        }
        
        if (typeof UI !== 'undefined') {
            UI.toggleSidebar(false);
            UI.updateUserProfile();
            UI.showLoginScreen();
        }
    },

    /**
     * التحقق من المستخدم المحوظ
     */
    checkRememberedUser() {
        try {
            // أولاً: التحقق من sessionStorage (للمتصح الحالي)
            let sessionData = sessionStorage.getItem('hse_current_session');
            if (sessionData) {
                try {
                    const user = JSON.parse(sessionData);
                    // التحقق من أن البيانات صحيحة وأن المستخدم ما زال موجوداً
                    if (user && user.email) {
                        // التحقق من وجود المستخدم ي قاعدة البيانات
                        const email = user.email.toLowerCase();
                        // تم إزالة validUsers لأسباب أمنية - البحث في قاعدة البيانات فقط
                        const users = AppState.appData.users || [];
                        let foundUser = users.find(u => u.email && u.email.toLowerCase() === email);

                        // فقط إذا وُجد المستخدم وكان غير مفعّل، نمسح الجلسة
                        if (foundUser && foundUser.active === false) {
                            // المستخدم غير معّل
                            sessionStorage.removeItem('hse_current_session');
                            localStorage.removeItem('hse_remember_user');
                            AppState.isPageRefresh = false;
                            return false;
                        }

                        // نقبل المستخدم حتى لو لم نجده في قاعدة البيانات
                        // لأنه قد يكون هناك تأخير في تحميل البيانات من Google Sheets
                        if (foundUser) {
                            // استخدام بيانات المستخدم الكاملة من قاعدة البيانات
                            AppState.currentUser = {
                                ...user,
                                ...foundUser,
                                passwordHash: foundUser.passwordHash || user.passwordHash,
                                password: '***' // إخفاء كلمة المرور
                            };
                        } else {
                            // استخدام بيانات المستخدم من الجلسة المحفوظة
                            AppState.currentUser = user;
                            Utils.safeLog('⚠️ استخدام بيانات المستخدم من الجلسة (لم يُعثر عليه في قاعدة البيانات بعد)');
                        }
                        
                        // حفظ الجلسة مرة أخرى للتأكد من استمراريتها
                        sessionStorage.setItem('hse_current_session', JSON.stringify(AppState.currentUser));
                        Utils.safeLog('✅ تم استعادة الجلسة من sessionStorage - المستخدم مسجل دخول');
                        return true;
                    }
                } catch (e) {
                    Utils.safeWarn('⚠️ خطأ في تحليل بيانات sessionStorage:', e);
                    // في حالة الخطأ، نحاول مسح الجلسة التالفة
                    try {
                        sessionStorage.removeItem('hse_current_session');
                    } catch (clearError) {
                        Utils.safeWarn('⚠️ فشل مسح الجلسة التالفة:', clearError);
                    }
                }
            }

            // ثانياً: التحقق من localStorage (إذا كان اختار "تذكرني")
            const remembered = localStorage.getItem('hse_remember_user');
            if (remembered) {
                try {
                    const user = JSON.parse(remembered);
                    // التحقق من صحة البيانات وأن المستخدم ما زال موجوداً
                    if (user && user.email) {
                        const email = user.email.toLowerCase();
                        // تم إزالة validUsers لأسباب أمنية - البحث في قاعدة البيانات فقط
                        const users = AppState.appData.users || [];
                        let foundUser = users.find(u => u.email && u.email.toLowerCase() === email);

                        // فقط إذا وُجد المستخدم وكان غير مفعّل، نمسح الجلسة
                        if (foundUser && foundUser.active === false) {
                            localStorage.removeItem('hse_remember_user');
                            AppState.isPageRefresh = false;
                            return false;
                        }

                        // نقبل المستخدم حتى لو لم نجده في قاعدة البيانات
                        if (foundUser) {
                            // استخدام بيانات المستخدم الكاملة من قاعدة البيانات
                            AppState.currentUser = {
                                ...user,
                                ...foundUser,
                                passwordHash: foundUser.passwordHash || user.passwordHash,
                                password: '***' // إخفاء كلمة المرور
                            };
                        } else {
                            // استخدام بيانات المستخدم من localStorage
                            AppState.currentUser = user;
                            Utils.safeLog('⚠️ استخدام بيانات المستخدم من localStorage (لم يُعثر عليه في قاعدة البيانات بعد)');
                        }
                        // حفظ في sessionStorage أيضاً
                        sessionStorage.setItem('hse_current_session', JSON.stringify(AppState.currentUser));
                        Utils.safeLog('✅ تم استعادة الجلسة من localStorage - المستخدم مسجل دخول');
                        return true;
                    }
                } catch (e) {
                    Utils.safeWarn('⚠️ خطأ في تحليل بيانات localStorage:', e);
                    // لا نمسح الجلسة هنا - قد تكون مشكلة مؤقتة
                }
            }
        } catch (error) {
            Utils.safeError('خطأ في التحقق من المستخدم:', error);
        }
        AppState.isPageRefresh = false;
        return false;
    },

    /**
     * تحديث جلسة المستخدم الحالي (مفيد عند تحديث الصلاحيات)
     * يقوم بتحديث sessionStorage و localStorage بالبيانات الجديدة من قاعدة البيانات
     */
    updateUserSession() {
        if (!AppState.currentUser || !AppState.currentUser.email) {
            Utils.safeWarn('⚠️ لا يوجد مستخدم حالي لتحديث الجلسة');
            return false;
        }

        try {
            // البحث عن المستخدم في قاعدة البيانات للحصول على أحدث البيانات
            const email = AppState.currentUser.email.toLowerCase();
            const users = AppState.appData.users || [];
            const dbUser = users.find(u => u.email && u.email.toLowerCase() === email);

            if (!dbUser) {
                Utils.safeWarn('⚠️ المستخدم غير موجود في قاعدة البيانات');
                return false;
            }

            // تحديث AppState.currentUser بالبيانات الجديدة من قاعدة البيانات
            AppState.currentUser = {
                ...AppState.currentUser,
                name: dbUser.name || AppState.currentUser.name,
                role: dbUser.role || AppState.currentUser.role,
                department: dbUser.department || AppState.currentUser.department,
                permissions: dbUser.permissions || AppState.currentUser.permissions,
                active: dbUser.active !== undefined ? dbUser.active : AppState.currentUser.active,
                photo: dbUser.photo || AppState.currentUser.photo
            };

            // حفظ الجلسة بشكل آمن (بدون passwordHash)
            const safeUserData = {
                email: AppState.currentUser.email,
                name: AppState.currentUser.name,
                role: AppState.currentUser.role,
                department: AppState.currentUser.department,
                permissions: AppState.currentUser.permissions,
                id: AppState.currentUser.id,
                loginTime: AppState.currentUser.loginTime
            };

            // تحديث sessionStorage
            sessionStorage.setItem('hse_current_session', JSON.stringify(safeUserData));
            Utils.safeLog('✅ تم تحديث الجلسة في sessionStorage');

            // تحديث localStorage إذا كان موجوداً (تذكرني)
            const remembered = localStorage.getItem('hse_remember_user');
            if (remembered) {
                localStorage.setItem('hse_remember_user', JSON.stringify(safeUserData));
                Utils.safeLog('✅ تم تحديث الجلسة في localStorage');
            }

            // تحديث صورة المستخدم في الواجهة
            if (typeof UI !== 'undefined' && typeof UI.updateUserProfilePhoto === 'function') {
                UI.updateUserProfilePhoto();
            }

            // تحديث القائمة الجانبية حسب الصلاحيات الجديدة
            if (typeof Permissions !== 'undefined' && typeof Permissions.updateNavigation === 'function') {
                Permissions.updateNavigation();
                Utils.safeLog('✅ تم تحديث القائمة الجانبية حسب الصلاحيات الجديدة');
            }

            return true;
        } catch (error) {
            Utils.safeError('❌ خطأ في تحديث الجلسة:', error);
            return false;
        }
    },

    /**
     * تغيير كلمة المرور
     */
    async changePassword(email, currentPassword, newPassword) {
        Utils.safeLog('🔑 بدء تغيير كلمة المرور:', { email, currentPasswordLength: currentPassword?.length, newPasswordLength: newPassword?.length });

        if (!email || !currentPassword || !newPassword) {
            Utils.safeWarn(' بيانات ناقصة');
            return false;
        }

        email = email.trim().toLowerCase();

        // البحث عن المستخدم في قاعدة البيانات
        const user = AppState.appData.users.find(u => {
            if (!u || !u.email) return false;
            return u.email.toLowerCase().trim() === email;
        });

        if (!user) {
            Utils.safeWarn(' المستخدم غير موجود:', email);
            return false;
        }

        // إزالة دعم كلمات المرور النصية - الأمان يتطلب التشفير فقط
        const storedHash = (user.passwordHash || '').trim();

        if (!storedHash || storedHash === '***' || !Utils.isSha256Hex(storedHash)) {
            Utils.safeWarn('⚠️ المستخدم لديه كلمة مرور غير مشفرة - يجب إعادة تعيينها');
            Notification.error('يجب إعادة تعيين كلمة المرور. يرجى الاتصال بالمدير.');
            return false;
        }

        // التحقق من كلمة المرور المشفرة فقط
        const currentHash = await Utils.hashPassword(currentPassword);
        const isValidPassword = currentHash.toLowerCase() === storedHash.toLowerCase();

        if (!isValidPassword) {
            Utils.safeWarn(' كلمة المرور الحالية غير صحيحة');
            return false;
        }

        // تحديث كلمة المرور
        const newHash = await Utils.hashPassword(newPassword);
        user.password = '***';
        user.passwordHash = newHash;
        user.passwordChanged = true;
        user.forcePasswordChange = false;
        user.updatedAt = new Date().toISOString();

        if (AppState.currentUser && AppState.currentUser.email === email) {
            AppState.currentUser.passwordHash = newHash;
            AppState.currentUser.passwordChanged = true;
            AppState.currentUser.forcePasswordChange = false;
        }

        // حظ ي قاعدة البيانات
        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            await window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }

        // حفظ في Google Sheets إذا كان معّلاً
        if (AppState.googleConfig && AppState.googleConfig.appsScript && AppState.googleConfig.appsScript.enabled && AppState.googleConfig.sheets && AppState.googleConfig.sheets.spreadsheetId) {
            try {
                await GoogleIntegration.autoSave('Users', AppState.appData.users);
                Utils.safeLog('✅ تم حفظ كلمة المرور الجديدة في Google Sheets');
            } catch (error) {
                Utils.safeWarn('⚠ فشل حظ كلمة المرور ي Google Sheets:', error);
            }
        }

        Utils.safeLog('✅ تم تغيير كلمة المرور بنجاح');
        return true;
    },

    async resetPassword(email, newPassword = null) {
        if (!email || !Utils.isValidEmail(email)) {
            Notification.error('يرجى إدخال بريد إلكتروني صحيح');
            return { success: false, message: 'يرجى إدخال بريد إلكتروني صحيح' };
        }

        email = email.trim().toLowerCase();

        // البحث في قاعدة بيانات المستخدمين
        const user = AppState.appData.users.find(u => {
            if (!u || !u.email) return false;
            return u.email.toLowerCase().trim() === email;
        });

        if (!user) {
            Notification.error('البريد الإلكتروني غير مسجل في النظام');
            return { success: false, message: 'البريد الإلكتروني غير مسجل في النظام' };
        }

        // إنشاء كلمة مرور مؤقتة إذا لم يتم تحديد واحدة
        let tempPassword = newPassword;
        if (!tempPassword) {
            // إنشاء كلمة مرور مؤقتة قوية
            const randomPart = Math.random().toString(36).substring(2, 10);
            const timestamp = Date.now().toString(36).substring(5, 9);
            tempPassword = 'Temp' + randomPart + timestamp + '!';
        }

        // تحديث كلمة المرور
        const hashedTemp = await Utils.hashPassword(tempPassword);
        user.password = '***';
        user.passwordHash = hashedTemp;
        user.passwordChanged = false;
        user.forcePasswordChange = true;
        user.updatedAt = new Date().toISOString();

        // حفظ التغييرات محلياً
        // حفظ البيانات باستخدام window.DataManager
        if (typeof window.DataManager !== 'undefined' && window.DataManager.save) {
            await window.DataManager.save();
        } else {
            Utils.safeWarn('⚠️ DataManager غير متاح - لم يتم حفظ البيانات');
        }

        // تحديث المستخدم الحالي إذا كان هو نفسه
        if (AppState.currentUser && AppState.currentUser.email && AppState.currentUser.email.toLowerCase().trim() === email) {
            AppState.currentUser.passwordHash = hashedTemp;
            AppState.currentUser.passwordChanged = false;
            AppState.currentUser.forcePasswordChange = true;
        }

        // حفظ تلقائياً في Google Sheets
        try {
            if (AppState.googleConfig.appsScript.enabled && AppState.googleConfig.appsScript.scriptUrl) {
                // استخدام resetUserPassword في Backend أولاً
                let result = await GoogleIntegration.sendToAppsScript('resetUserPassword', {
                    userId: user.id,
                    email: user.email,
                    newPassword: tempPassword
                });

                if (result && result.success) {
                    Utils.safeLog('✅ تم تحديث كلمة المرور في Google Sheets بنجاح');
                    // استخدام كلمة المرور المؤقتة من Backend إذا كانت متاحة
                    if (result.tempPassword) {
                        tempPassword = result.tempPassword;
                    }
                } else {
                    // إذا فشل، نحاول updateUser
                    result = await GoogleIntegration.sendToAppsScript('updateUser', {
                        userId: user.id,
                        updateData: {
                            passwordHash: hashedTemp,
                            passwordChanged: false,
                            forcePasswordChange: true,
                            updatedAt: user.updatedAt
                        }
                    });

                    if (result && result.success) {
                        Utils.safeLog('✅ تم تحديث كلمة المرور في Google Sheets بنجاح (عبر updateUser)');
                    } else {
                        // إذا فشل، نحاول autoSave
                        await GoogleIntegration.autoSave('Users', AppState.appData.users);
                    }
                }
            }
        } catch (error) {
            Utils.safeWarn('⚠ فشل تحديث كلمة المرور في Google Sheets:', error);
            // نحاول autoSave كبديل
            try {
                await GoogleIntegration.autoSave('Users', AppState.appData.users);
            } catch (autoSaveError) {
                Utils.safeWarn('⚠ فشل autoSave أيضاً:', autoSaveError);
            }
        }

        Utils.safeLog(`✅ تم إعادة تعيين كلمة المرور للمستخدم: ${email}`);
        return {
            success: true,
            message: 'تم إعادة تعيين كلمة المرور بنجاح',
            tempPassword: tempPassword // إرجاع كلمة المرور المؤقتة للمدير
        };
    }
};

// تصدير Auth للتوافق مع الكود القديم
if (typeof window !== 'undefined') {
    window.Auth = window.Auth || Auth;
}
