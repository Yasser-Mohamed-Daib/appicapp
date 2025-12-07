/**
 * Google Integration Service
 * Handles Google Apps Script integration, data synchronization, and Google Sheets operations
 */

const GoogleIntegration = {
    // المزامنة في التقدم - المستخدمين والآخرين
    _syncInProgress: {
        users: false,
        lastSyncStart: null,
        lastSyncEnd: null
    },
    
    /**
     * التحقق من المزامنة في التقدم
     */
    isSyncing(sheetName = 'users') {
        const key = sheetName.toLowerCase();
        return this._syncInProgress[key] === true;
    },
    
    /**
     * تعيين حالة المزامنة في التقدم
     */
    _setSyncState(sheetName, inProgress) {
        const key = sheetName.toLowerCase();
        this._syncInProgress[key] = inProgress;
        if (inProgress) {
            this._syncInProgress.lastSyncStart = Date.now();
        } else {
            this._syncInProgress.lastSyncEnd = Date.now();
        }
    },
    
    prepareSheetPayload(sheetName, data) {
        if (sheetName !== 'Users') {
            return data;
        }

        const sanitizeUser = (user) => {
            if (!user || typeof user !== 'object') return user;
            const sanitized = { ...user };
            const canCheckHash = typeof Utils !== 'undefined' && Utils && typeof Utils.isSha256Hex === 'function';
            const hasHash = sanitized.passwordHash && sanitized.passwordHash.trim() !== '';
            const passwordValue = sanitized.password || '';

            // التحقق من هل هو passwordHash
            if (hasHash && canCheckHash && Utils.isSha256Hex(sanitized.passwordHash.trim())) {
                // passwordHash موجود - يتم تخزينه
            } else if (!hasHash && passwordValue && passwordValue !== '***' && canCheckHash && Utils.isSha256Hex(passwordValue)) {
                // لا يوجد passwordHash - يتم تخزينه في passwordHash
                sanitized.passwordHash = passwordValue.trim();
            } else if (passwordValue && passwordValue !== '***' && !canCheckHash) {
                // لا يوجد passwordHash - يتم تخزينه في password
                // لا يوجد passwordHash - يتم تخزينه في passwordHash
            }
            
            // يتم تخزين password
            sanitized.password = '***';
            
            // يتم التحقق من هل هو passwordHash
            if (sanitized.passwordHash && sanitized.passwordHash.trim() === '') {
                delete sanitized.passwordHash;
            } else if (sanitized.passwordHash && canCheckHash && !Utils.isSha256Hex(sanitized.passwordHash.trim())) {
                // لا يوجد passwordHash - يتم حذفه
                delete sanitized.passwordHash;
            }
            
            return sanitized;
        };

        if (Array.isArray(data)) {
            return data.map(item => sanitizeUser(item));
        }

        if (data && typeof data === 'object') {
            return sanitizeUser(data);
        }

        return data;
    },

    /**
     * التحقق من المزامنة في التقدم باستخدام Google Sheets
     * التحقق من المزامنة في التقدم باستخدام Google Sheets
     */
    async autoSave(sheetName, data) {
        if (!AppState.googleConfig.appsScript.enabled || !AppState.googleConfig.appsScript.scriptUrl) {
            // لا يوجد Google Apps Script - يتم تخزينه في التقدم
            if (typeof DataManager !== 'undefined' && DataManager.addToPendingSync) {
                DataManager.addToPendingSync(sheetName, data);
            }
            return;
        }

        try {
            const spreadsheetId = AppState.googleConfig.sheets?.spreadsheetId;
            if (!spreadsheetId || spreadsheetId.trim() === '' || spreadsheetId === 'YOUR_SPREADSHEET_ID_HERE') {
                // لا يوجد spreadsheetId - يتم تخزينه في التقدم
                Utils.safeWarn(`فشل تحميل الملف إلى Google Sheets - يتم تخزينه في التقدم ${sheetName}`);
                if (typeof DataManager !== 'undefined' && DataManager.addToPendingSync) {
                    DataManager.addToPendingSync(sheetName, data);
                }
                return;
            }

            const preparedData = this.prepareSheetPayload(sheetName, data);

            // يتم التحقق من هل هو spreadsheetId
            await this.sendToAppsScript('saveToSheet', {
                sheetName,
                data: preparedData,
                spreadsheetId: spreadsheetId.trim()
            });
            
            // يتم حذف الملف من التقدم
            if (typeof DataManager !== 'undefined' && DataManager.removeFromPendingSync) {
                DataManager.removeFromPendingSync(sheetName);
            }
            
            Utils.safeLog(`تم تحميل الملف إلى Google Sheets ${sheetName}`);
        } catch (error) {
            // فشل تحميل الملف إلى Google Sheets
            Utils.safeWarn(`فشل تحميل الملف إلى Google Sheets ${sheetName}:`, error.message);
            
            if (typeof DataManager !== 'undefined' && DataManager.addToPendingSync) {
                DataManager.addToPendingSync(sheetName, data);
                Utils.safeLog(`فشل تحميل الملف إلى Google Sheets ${sheetName}`);
            }
        }
    },

    /**
     * التحقق من المزامنة في التقدم باستخدام Google Sheets
     * @param {string} action - نوع العملية (addUser, updateUser)
     * @param {any} data - البيانات
     * @param {number} maxRetries - عدد المحاولات (3)
     * @returns {Promise<object>} - النتيجة
     */
    async immediateSyncWithRetry(action, data, maxRetries = 3) {
        if (!AppState.googleConfig.appsScript.enabled || !AppState.googleConfig.appsScript.scriptUrl) {
            return {
                success: false,
                message: 'Google Apps Script غير مفعل',
                shouldDefer: true
            };
        }

        let lastError = null;
        
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                Utils.safeLog(`تحقق من المزامنة في التقدم باستخدام Google Sheets ${attempt}/${maxRetries} ${action}...`);
                
                const result = await this.sendToAppsScript(action, data);
                
                if (result && result.success) {
                    Utils.safeLog(`تم تحقق من المزامنة في التقدم باستخدام Google Sheets ${action} ${attempt}`);
                    return result;
                }
                
                        // فشل تحقق من المزامنة في التقدم باستخدام Google Sheets
                lastError = new Error(result?.message || 'فشل تحقق من المزامنة في التقدم باستخدام Google Sheets');
                Utils.safeWarn(`فشل تحقق من المزامنة في التقدم باستخدام Google Sheets ${action} ${attempt}: ${result?.message}`);
                
                // التحقق من هل هو invalid
                if (result?.message && (
                    result.message.includes('invalid') ||
                    result.message.includes('invalid') ||
                    result.message.includes('invalid')
                )) {
                    return result; // التحقق من هل هو invalid
                }
                
            } catch (error) {
                lastError = error;
                Utils.safeWarn(`فشل تحقق من المزامنة في التقدم باستخدام Google Sheets ${attempt}/${maxRetries} ${action}:`, error.message);
                
                // التحقق من هل هو invalid
                if (attempt < maxRetries) {
                    const waitTime = 500 * attempt; // التحقق من هل هو invalid
                    Utils.safeLog(`فشل تحقق من المزامنة في التقدم باستخدام Google Sheets ${waitTime}ms ${action}...`);
                    await new Promise(resolve => setTimeout(resolve, waitTime));
                }
            }
        }
        
        // فشل تحقق من المزامنة في التقدم باستخدام Google Sheets
        return {
            success: false,
            message: lastError?.message || 'فشل تحقق من المزامنة في التقدم باستخدام Google Sheets',
            shouldDefer: true,
            lastError: lastError
        };
    },

    /**
     * التحقق من هل هو Google Apps Script URL
     */
    isValidGoogleAppsScriptUrl(url) {
        try {
            const urlObj = new URL(url);
            
            // التحقق من هل هو valid Hostname
            const validHostnames = [
                'script.google.com',
                'script.googleusercontent.com'
            ];
            
            const isValidHostname = validHostnames.some(hostname => 
                urlObj.hostname === hostname || 
                urlObj.hostname.endsWith('.' + hostname)
            );
            
            if (!isValidHostname) {
                return false;
            }
            
            // التحقق من هل هو valid Pathname
            if (!urlObj.pathname.endsWith('/exec')) {
                return false;
            }
            
            // التحقق من هل هو valid Protocol
            if (urlObj.protocol !== 'https:') {
                return false;
            }
            
            return true;
        } catch (error) {
            return false;
        }
    },

    /**
     * التحقق من هل هو CSRF Token
     */
    getOrCreateCSRFToken() {
        let token = sessionStorage.getItem('csrf_token');
        if (!token) {
            // لا يوجد token - يتم توليده
            const array = new Uint8Array(32);
            crypto.getRandomValues(array);
            token = Array.from(array).map(b => b.toString(16).padStart(2, '0')).join('');
            sessionStorage.setItem('csrf_token', token);
        }
        return token;
    },

    /**
     * ============================================
     * التحقق من المزامنة في التقدم باستخدام Google Sheets
     * ============================================
     */
    
    // Request Queue System
    _requestQueue: [],
    _isProcessingQueue: false,
    _lastRequestTime: null,
    
    // Circuit Breaker
    _circuitBreaker: {
        isOpen: false,
        failureCount: 0,
        lastFailureTime: null,
        openUntil: null,
        successCount: 0
    },
    
    // Request deduplication
    _activeRequests: new Map(), // التحقق من هل هو activeRequests
    
    /**
     * Circuit Breaker: التحقق من هل هو Circuit Breaker
     */
    _openCircuitBreaker() {
        this._circuitBreaker.isOpen = true;
        this._circuitBreaker.openUntil = Date.now() + 30000; // 30 ثانية
        Utils.safeWarn('فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو Circuit Breaker');
    },
    
    /**
     * Circuit Breaker: التحقق من هل هو Circuit Breaker
     */
    _closeCircuitBreaker() {
        if (this._circuitBreaker.isOpen) {
            this._circuitBreaker.isOpen = false;
            this._circuitBreaker.failureCount = 0;
            this._circuitBreaker.openUntil = null;
            Utils.safeLog('تم التحقق من هل هو Circuit Breaker');
        }
    },
    
    /**
     * Circuit Breaker: التحقق من هل هو Circuit Breaker
     */
    _checkCircuitBreaker() {
        if (this._circuitBreaker.isOpen) {
            if (this._circuitBreaker.openUntil && Date.now() < this._circuitBreaker.openUntil) {
                const remainingTime = Math.ceil((this._circuitBreaker.openUntil - Date.now()) / 1000);
                throw new Error(`فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو Circuit Breaker - ${remainingTime} ثانية`);
            } else {
                // فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو Circuit Breaker
                this._closeCircuitBreaker();
            }
        }
    },
    
    /**
     * Circuit Breaker: التحقق من هل هو Circuit Breaker
     */
    _recordSuccess() {
        this._circuitBreaker.successCount++;
        if (this._circuitBreaker.successCount >= 3) {
            this._closeCircuitBreaker();
            this._circuitBreaker.successCount = 0;
        }
        this._circuitBreaker.failureCount = 0;
    },
    
    /**
     * Circuit Breaker: التحقق من هل هو Circuit Breaker
     */
    _recordFailure() {
        this._circuitBreaker.failureCount++;
        this._circuitBreaker.lastFailureTime = Date.now();
        this._circuitBreaker.successCount = 0;
        
        // فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو Circuit Breaker
        if (this._circuitBreaker.failureCount >= 5) {
            this._openCircuitBreaker();
        }
    },
    
    /**
     * التحقق من هل هو getRequestKey
     */
    _getRequestKey(action, data) {
        const dataStr = JSON.stringify(data || {});
        return `${action}_${dataStr}`;
    },
    
    /**
     * التحقق من المزامنة في التقدم باستخدام Google Sheets
     */
    async _processRequestQueue() {
        if (this._isProcessingQueue || this._requestQueue.length === 0) {
            return;
        }
        
        this._isProcessingQueue = true;
        
        while (this._requestQueue.length > 0) {
            const request = this._requestQueue.shift();
            
            const requestKey = this._getRequestKey(request.action, request.data);
            
            try {
                // التحقق من هل هو Circuit Breaker
                this._checkCircuitBreaker();
                
                // Throttling: التحقق من هل هو Throttling
                if (this._lastRequestTime) {
                    const timeSinceLastRequest = Date.now() - this._lastRequestTime;
                    const minDelay = 300; // 300ms التحقق من هل هو Throttling (429)
                    if (timeSinceLastRequest < minDelay) {
                        await new Promise(resolve => setTimeout(resolve, minDelay - timeSinceLastRequest));
                    }
                }
                this._lastRequestTime = Date.now();
                
                // التحقق من المزامنة في التقدم باستخدام Google Sheets
                const result = await this._executeRequest(request.action, request.data, request.retryCount || 0);
                
                // التحقق من هل هو recordSuccess
                this._recordSuccess();
                
                // التحقق من هل هو pendingPromises
                if (request.pendingPromises) {
                    request.pendingPromises.forEach(({ resolve }) => resolve(result));
                }
                
            } catch (error) {
                    // التحقق من هل هو recordFailure
                this._recordFailure();
                
                // التحقق من هل هو pendingPromises
                if (request.pendingPromises) {
                    request.pendingPromises.forEach(({ reject }) => reject(error));
                }
            } finally {
                // التحقق من هل هو activeRequests
                this._activeRequests.delete(requestKey);
            }
        }
        
        this._isProcessingQueue = false;
    },
    
    /**
     * التحقق من هل هو addToQueue
     */
    async _addToQueue(action, data, retryCount = 0) {
        return new Promise((resolve, reject) => {
            const requestKey = this._getRequestKey(action, data);
            
            // التحقق من هل هو existingRequest
            const existingRequest = this._requestQueue.find(r => this._getRequestKey(r.action, r.data) === requestKey);
            if (existingRequest) {
                // التحقق من هل هو pendingPromises
                existingRequest.pendingPromises.push({ resolve, reject });
                return;
            }
            
            // التحقق من هل هو activeRequests
            if (this._activeRequests.has(requestKey)) {
                // التحقق من هل هو activeRequest
                const activeRequest = this._activeRequests.get(requestKey);
                if (activeRequest && activeRequest.pendingPromises) {
                    activeRequest.pendingPromises.push({ resolve, reject });
                    return;
                }
            }
            
            // التحقق من هل هو request
            const request = {
                action,
                data,
                retryCount,
                pendingPromises: [{ resolve, reject }],
                timestamp: Date.now()
            };
            
            // التحقق من هل هو requestQueue
            this._requestQueue.push(request);
            this._activeRequests.set(requestKey, request);
            
            // التحقق من هل هو processRequestQueue
            this._processRequestQueue().catch(err => {
                Utils.safeError('فشل المزامنة في التقدم باستخدام Google Sheets:', err);
            });
        });
    },
    
    /**
     * التحقق من هل هو executeRequest
     */
    async _executeRequest(action, data, retryCount = 0) {
        if (!AppState.googleConfig.appsScript.enabled || !AppState.googleConfig.appsScript.scriptUrl) {
                return Promise.reject(new Error('Google Apps Script غير مفعل'));
        }

        const scriptUrl = AppState.googleConfig.appsScript.scriptUrl.trim();
        
        // التحقق من هل هو valid Google Apps Script URL
        if (!this.isValidGoogleAppsScriptUrl(scriptUrl)) {
            throw new Error('URL غير معرف - التحقق من هل هو valid Google Apps Script URL');
        }

        try {
            // التحقق من هل هو CSRF Token
            const csrfToken = this.getOrCreateCSRFToken();
            
            // التحقق من هل هو payload
            // Google Apps Script غير مفعل - التحقق من هل هو valid Google Apps Script URL
            const payload = {
                action,
                data,
                csrfToken,
                timestamp: new Date().toISOString()
            };

                // التحقق من هل هو spreadsheetId
            // التحقق من هل هو AppState
            let spreadsheetId = AppState.googleConfig.sheets?.spreadsheetId;
            
            // التحقق من هل هو data
            if (data && typeof data === 'object' && data.spreadsheetId) {
                spreadsheetId = data.spreadsheetId;
            }
            
            // التحقق من هل هو spreadsheetId
            if (spreadsheetId && spreadsheetId.trim() !== '' && spreadsheetId !== 'YOUR_SPREADSHEET_ID_HERE') {
                payload.spreadsheetId = spreadsheetId.trim();
                // التحقق من هل هو _spreadsheetId
                payload._spreadsheetId = spreadsheetId.trim();
            } else if (action !== 'initializeSheets') {
                // التحقق من هل هو initializeSheets
                // التحقق من هل هو spreadsheetId
                // التحقق من هل هو actions
                const actionsRequiringSpreadsheetId = [
                    'saveToSheet', 'appendToSheet', 'readFromSheet'
                ];
                
                // التحقق من هل هو action
                const requiresSpreadsheetId = actionsRequiringSpreadsheetId.includes(action) ||
                    action.startsWith('add') ||
                    action.startsWith('save') ||
                    action.startsWith('update');
                
                if (requiresSpreadsheetId) {
                    // التحقق من هل هو getSpreadsheetId
                    Utils.safeWarn('فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو getSpreadsheetId');
                } else {
                    Utils.safeWarn('فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو spreadsheetId');
                }
            }

            // التحقق من هل هو timeout
            const controller = new AbortController();
            const timeoutId = setTimeout(() => {
                if (!controller.signal.aborted) {
                    controller.abort();
                }
            }, 30000); // 30 ثانية

            let response;
            try {
                // التحقق من هل هو fetch
                // التحقق من هل هو CSRF Token
                // التحقق من هل هو payload
                // التحقق من هل هو headers
                // التحقق من هل هو preflight requests
                response = await fetch(scriptUrl, {
                    method: 'POST',
                    mode: 'cors',
                    credentials: 'omit',
                    headers: { 
                        'Content-Type': 'text/plain;charset=utf-8'
                        // التحقق من هل هو 'X-CSRF-Token'
                        // التحقق من هل هو CSRF Token
                        // التحقق من هل هو payload.csrfToken
                    },
                    body: JSON.stringify(payload),
                    signal: controller.signal
                }).catch(error => {
                    // التحقق من هل هو AbortController
                    if (error.name === 'AbortError') {
                        throw new Error('فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو AbortError');
                    }
                    // التحقق من هل هو Chrome Extensions
                    if (error.message && (
                        error.message.includes('runtime.lastError') ||
                        error.message.includes('message port closed') ||
                        error.message.includes('Receiving end does not exist') ||
                        error.message.includes('Could not establish connection') ||
                        error.message.includes('Extension context invalidated')
                    )) {
                        // التحقق من هل هو Chrome Extensions
                        throw new Error('فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو Chrome Extensions');
                    }
                    throw error;
                });
                
                // التحقق من هل هو timeout
                if (timeoutId) {
                    clearTimeout(timeoutId);
                }
            } catch (fetchError) {
                // التحقق من هل هو timeout
                if (timeoutId) {
                    clearTimeout(timeoutId);
                }
                
                // التحقق من هل هو connection timeout
                const errorMsg = fetchError.message || fetchError.toString() || '';
                if (errorMsg.includes('ERR_CONNECTION_TIMED_OUT') || 
                    errorMsg.includes('CONNECTION_TIMED_OUT') ||
                    errorMsg.includes('timeout') ||
                    errorMsg.includes('timed out') ||
                    fetchError.name === 'AbortError' ||
                    fetchError.message?.includes('aborted')) {
                    
                    // إعادة المحاولة في حالة timeout
                    const maxRetries = 2;
                    if (retryCount < maxRetries) {
                        const delay = Math.pow(2, retryCount + 1) * 1000; // 2s, 4s
                        Utils.safeLog(`⏱️ انتهت مهلة الاتصال. إعادة المحاولة بعد ${delay/1000} ثانية (المحاولة ${retryCount + 1}/${maxRetries})`);
                        await new Promise(resolve => setTimeout(resolve, delay));
                        return this._executeRequest(action, data, retryCount + 1);
                    }
                    
                    throw new Error('انتهت مهلة الاتصال بخادم Google Apps Script. يرجى التحقق من:\n' +
                        '1. الاتصال بالإنترنت\n' +
                        '2. رابط Google Apps Script صحيح (يجب أن ينتهي بـ /exec)\n' +
                        '3. Google Apps Script مفعّل ومُنشَر\n' +
                        '4. عدم وجود قيود على الشبكة');
                }
                
                // التحقق من هل هو Chrome Extensions
                if (fetchError.message && (
                    fetchError.message.includes('runtime.lastError') ||
                    fetchError.message.includes('message port closed') ||
                    fetchError.message.includes('Receiving end does not exist') ||
                    fetchError.message.includes('Could not establish connection') ||
                    fetchError.message.includes('Extension context invalidated')
                )) {
                    // التحقق من هل هو Chrome Extensions
                    throw new Error('فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو Chrome Extensions');
                }
                
                throw fetchError;
            }

            // التحقق من هل هو response
            if (!response || !response.ok) {
                // التحقق من هل هو 429 Too Many Requests
                if (response?.status === 429) {
                    const maxRetries = 3;
                    if (retryCount < maxRetries) {
                        // التحقق من هل هو Exponential backoff: 2s, 4s, 8s
                        const delay = Math.pow(2, retryCount + 1) * 1000;
                        Utils.safeWarn(`فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو 429 Too Many Requests - التحقق من هل هو Exponential backoff: 2s, 4s, 8s ${delay}ms (المحاولة ${retryCount + 1}/${maxRetries})`);
                        await new Promise(resolve => setTimeout(resolve, delay));
                        return this._executeRequest(action, data, retryCount + 1);
                    } else {
                        throw new Error('فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو Exponential backoff: 2s, 4s, 8s - التحقق من هل هو maxRetries');
                    }
                }
                
                // التحقق من هل هو errorMessage
                let errorMessage = `HTTP error! status: ${response?.status || 0}`;
                try {
                    const errorData = await response.text();
                    if (errorData && errorData.trim() !== '') {
                        try {
                            const parsed = JSON.parse(errorData);
                            errorMessage = parsed.message || errorMessage;
                        } catch (parseError) {
                            // التحقق من هل هو parseError
                            errorMessage = errorData.substring(0, 200);
                        }
                    }
                } catch (e) {
                    // التحقق من هل هو e
                }
                
                throw new Error(errorMessage);
            }

            const resultText = await response.text();
            
            if (!resultText || resultText.trim() === '') {
                throw new Error('فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو resultText');
            }
            
            let result;
            try {
                result = JSON.parse(resultText);
            } catch (e) {
                // التحقق من هل هو e
                throw new Error(`فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو resultText: ${resultText.substring(0, 200)}`);
            }

            if (!result || typeof result !== 'object') {
                throw new Error('فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو result');
            }

            if (result.success === false) {
                // التحقق من هل هو errorMessage
                const errorMessage = result.message || 'فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو errorMessage';
                if (errorMessage.includes('فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو errorMessage')) {
                    // التحقق من هل هو spreadsheetId
                    // التحقق من هل هو getSpreadsheetId
                    // التحقق من هل هو fallback
                    Utils.safeWarn('فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو spreadsheetId');
                    // التحقق من هل هو console
                    throw new Error(errorMessage);
                }
                throw new Error(errorMessage);
            }

            return result;
        } catch (error) {
            // التحقق من هل هو Chrome extensions
            const chromeExtensionErrors = [
                'runtime.lastError',
                'message port closed',  // التحقق من هل هو message port closed
                'Extension context invalidated',  // التحقق من هل هو Extension context invalidated
                'Receiving end does not exist',  // التحقق من هل هو Receiving end does not exist
                'Could not establish connection',  // التحقق من هل هو Could not establish connection
                'The message port closed before a response was received',  // التحقق من هل هو The message port closed before a response was received
                'Unchecked runtime.lastError'
            ];
            
            const errorMessage = error?.message || error?.toString() || '';
            const isChromeExtensionError = chromeExtensionErrors.some(err => 
                errorMessage.includes(err)
            );
            
            if (isChromeExtensionError) {
                // التحقق من هل هو Chrome extensions
                // فقط نعيد الخطأ بدون تسجيل
                return Promise.reject(new Error('فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو Chrome extensions'));
            }
            
            // تسجيل الخطأ فقط إذا لم يكن خطأ متوقع أو عندما يكون Google Apps Script مفعّل
            const errorMsg = error.message || 'خطأ غير معروف';
            const isGoogleAppsScriptEnabled = AppState.googleConfig?.appsScript?.enabled && AppState.googleConfig?.appsScript?.scriptUrl;
            const isExpectedError = errorMsg.includes('معرف Google Sheets غير محدد') || 
                                   errorMsg.includes('Google Sheets غير مفعّل') ||
                                   errorMsg.includes('Google Apps Script') ||
                                   (!isGoogleAppsScriptEnabled && (errorMsg.includes('Failed to fetch') || errorMsg.includes('NetworkError')));
            
            if (!isExpectedError && isGoogleAppsScriptEnabled) {
                Utils.safeError('❌ خطأ في طلب Google Sheets:', error);
            }
            
            // استخدام رسالة الخطأ من الكائن
            const finalErrorMsg = errorMsg || 'خطأ غير معروف';
            
            // منطق إعادة المحاولة
            const maxRetries = 2;
            if (retryCount < maxRetries) {
                // إعادة المحاولة فقط للأخطاء الشبكية
                if (errorMsg && (
                    errorMsg.includes('Failed to fetch') || 
                    errorMsg.includes('NetworkError') || 
                    errorMsg.includes('Network request failed') ||
                    errorMsg.includes('ERR_CONNECTION_TIMED_OUT') ||
                    errorMsg.includes('CONNECTION_TIMED_OUT') ||
                    errorMsg.includes('timeout') ||
                    errorMsg.includes('timed out') ||
                    errorMsg.includes('429') ||
                    errorMsg.includes('Too Many Requests')
                )) {
                    const delay = Math.pow(2, retryCount + 1) * 1000; // 2s, 4s
                    Utils.safeLog(`🔄 إعادة المحاولة بعد ${delay}ms (المحاولة ${retryCount + 1}/${maxRetries})`);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    return this._executeRequest(action, data, retryCount + 1);
                }
            }
            
            // التحقق من هل هو errorMsg
            let finalErrorMessage = errorMsg;
            
            // التحقق من هل هو connection timeout
            if (errorMsg && (
                errorMsg.includes('ERR_CONNECTION_TIMED_OUT') ||
                errorMsg.includes('CONNECTION_TIMED_OUT') ||
                (errorMsg.includes('timeout') && errorMsg.includes('connection'))
            )) {
                finalErrorMessage = 'انتهت مهلة الاتصال بخادم Google Apps Script. يرجى التحقق من:\n' +
                    '1. الاتصال بالإنترنت\n' +
                    '2. رابط Google Apps Script صحيح (يجب أن ينتهي بـ /exec)\n' +
                    '3. Google Apps Script مفعّل ومُنشَر\n' +
                    '4. عدم وجود قيود على الشبكة';
            } else if (errorMsg && (
                errorMsg.includes('Failed to fetch') || 
                errorMsg.includes('NetworkError') || 
                errorMsg.includes('CORS') ||
                errorMsg.includes('blocked by CORS policy') ||
                errorMsg.includes('Access-Control-Allow-Origin') ||
                error.name === 'TypeError' ||
                errorMsg.includes('Network request failed')
            )) {
                // التحقق من هل هو CORS
                finalErrorMessage = `فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو CORS`;
            } else if (errorMsg && (
                errorMsg.includes('429') || 
                errorMsg.includes('Too Many Requests')
            )) {
                // التحقق من هل هو 429
                finalErrorMessage = 'فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو 429';
            } else if (errorMsg && errorMsg.includes('HTTP error')) {
                finalErrorMessage = `فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو HTTP error`;
            } else if (errorMsg && (errorMsg.includes('AbortError') || errorMsg.includes('aborted'))) {
                finalErrorMessage = 'انتهت مهلة الاتصال بخادم Google Apps Script. يرجى التحقق من الاتصال بالإنترنت وإعدادات Google Apps Script';
            }
            
            return Promise.reject(new Error(finalErrorMessage));
        }
    },
    
    /**
     * التحقق من هل هو sendToAppsScript
     */
    async sendToAppsScript(action, data, retryCount = 0) {
        // التحقق من هل هو Circuit Breaker
        try {
            this._checkCircuitBreaker();
        } catch (error) {
            // التحقق من هل هو Circuit Breaker
            const localData = this.getLocalData(action, data);
            if (localData !== null) {
                Utils.safeLog(`فشل المزامنة في التقدم باستخدام Google Sheets - التحقق من هل هو Circuit Breaker: ${action}`);
                return localData;
            }
            return Promise.reject(error);
        }
        
                // التحقق من هل هو addToQueue
        return this._addToQueue(action, data, retryCount);
    },

/**
 * دوال ربط ومعالجة Google Apps Script (wrapper حول sendToAppsScript)
 * التعامل مع البيانات والعمليات المرتبطة بالنماذج، قواعد البيانات،
 * والتكامل مع Google Sheets بشكل آمن ومستقر.
 *
 * الوظائف تشمل:
 * - إرسال واستقبال البيانات بين الويب وApps Script
 * - معالجة النتائج مع التحقق من الأخطاء
 * - إعادة المحاولة عند الفشل (Retry + Circuit Breaker)
 * - دعم حفظ البيانات والمزامنة التلقائية
 */
    async sendRequest(requestData) {
        const { action, data } = requestData;
        if (!action) {
            throw new Error('يجب إدخال action في الطلب');
        }
        
        // Check if Google Apps Script is enabled
        if (!AppState.googleConfig?.appsScript?.enabled || !AppState.googleConfig?.appsScript?.scriptUrl) {
            // Try to get data from local storage as fallback
            const localData = this.getLocalData(action, data);
            if (localData !== null) {
                Utils.safeLog(`✅ تم استخدام البيانات المحلية من التخزين المؤقت للعملية: ${action}`);
                return localData;
            }
            
            // If no local data and Google Apps Script is not enabled, throw error
            const errorMessage = 'Google Apps Script غير مفعّل. يرجى تفعيله في الإعدادات.';
            throw new Error(errorMessage);
        }
        
        try {
            // تنفيذ الطلب عبر sendToAppsScript
            const result = await this.sendToAppsScript(action, data || {});
            
            // في حال رجع الرد ولم يكن ناجحاً
            if (result && typeof result === 'object') {
                if (result.success === false) {
                    const localData = this.getLocalData(action, data);
                    if (localData !== null) {
                        Utils.safeLog(`تم استخدام البيانات المحلية كبديل عند فشل المزامنة: ${action}`);
                        return localData;
                    }
                    throw new Error(result.message || 'فشل في المزامنة مع Google Apps Script');
                }
            }
            
            // Save successful data to local storage as cache
            this.saveLocalData(action, result);
            
            return result;
        } catch (error) {
            // معالجة الأخطاء وإرجاع رسالة واضحة
            const errorMessage = error.message || 'حدث خطأ غير معروف أثناء تنفيذ الطلب';
            
            // Check if it's an "Action not recognized" error from Google Apps Script
            if (errorMessage.includes('الإجراء غير معروف') || errorMessage.includes('Action not recognized') || errorMessage.includes('ACTION_NOT_RECOGNIZED')) {
                // This means Google Apps Script is enabled but the action is not recognized
                let detailedMessage = errorMessage;
                
                // Add helpful context for Safety Health Management actions
                if (action.includes('SafetyTeam') || action.includes('SafetyHealthManagement') || action.includes('Organizational')) {
                    detailedMessage = `Error while processing request for action "${action}". Check Web App deployment and script permissions.`;
                }
                
                // فشل الطلب من Apps Script وتم إرجاع رسالة خطأ
                Utils.safeError(`Request Failed (${action}): ${detailedMessage}`);
                throw new Error(detailedMessage);
            }
            
            // Try local data as fallback if Google Apps Script fails due to network/connection issues
            if (errorMessage.includes('Google Apps Script غير متاح') || 
                errorMessage.includes('Failed to fetch') || 
                errorMessage.includes('NetworkError') ||
                errorMessage.includes('CORS') ||
                errorMessage.includes('blocked by CORS policy') ||
                errorMessage.includes('Access-Control-Allow-Origin') ||
                errorMessage.includes('429') ||
                errorMessage.includes('Too Many Requests') ||
                errorMessage.includes('فشل الاتصال بالشبكة') ||
                errorMessage.includes('Network request failed')) {
                const localData = this.getLocalData(action, data);
                if (localData !== null) {
                    Utils.safeLog(`تم استخدام البيانات المحلية كبديل عند فشل الاتصال: ${action} (الخطأ: ${errorMessage.substring(0, 50)})`);
                    return localData;
                }
            }
            
            // استدعاء دوال الطوارئ والنسخ الاحتياطي
            // في حال حدوث خطأ أثناء تنفيذ الطلب سيتم تسجيله عبر safeError
            // ثم يتم إعادة رمي الخطأ ليتم التعامل معه في المستوى الأعلى
            Utils.safeError(`sendRequest (${action}):`, errorMessage);
            throw new Error(errorMessage);
        }
    },

    /**
     * جلب البيانات المحلية من localStorage
     */
    getLocalData(action, data) {
        try {
            const storageKey = `hse_local_${action}`;
            const stored = localStorage.getItem(storageKey);
            if (stored) {
                const parsed = JSON.parse(stored);
                // Check if data is still valid (not older than 24 hours)
                if (parsed.timestamp && (Date.now() - parsed.timestamp < 24 * 60 * 60 * 1000)) {
                    return parsed.data;
                }
            }
        } catch (error) {
            Utils.safeWarn('خطأ في قراءة البيانات المحلية من localStorage:', error);
        }
        return null;
    },

    /**
     * حفظ البيانات المحلية في localStorage
     */
    saveLocalData(action, result) {
        try {
            const storageKey = `hse_local_${action}`;
            const dataToStore = {
                data: result,
                timestamp: Date.now()
            };
            localStorage.setItem(storageKey, JSON.stringify(dataToStore));
        } catch (error) {
            Utils.safeWarn('خطأ في حفظ البيانات المحلية في localStorage:', error);
        }
    },

    /**
     * قراءة البيانات من Google Sheets باستخدام Apps Script
     */
    async readFromSheets(sheetName, timeout = 30000) {
        // التحقق من تفعيل Google Apps Script قبل إجراء الطلب
        if (!AppState.googleConfig?.appsScript?.enabled || !AppState.googleConfig?.appsScript?.scriptUrl) {
            // إذا لم يكن Google Apps Script مفعّل، نعيد مصفوفة فارغة بدون إظهار أخطاء
            return [];
        }
        
        // استخدام timeout للطلب
        try {
            const payload = {
                action: 'readFromSheet',
                data: {
                    sheetName: sheetName
                }
            };
            
            if (AppState.googleConfig.sheets?.spreadsheetId) {
                payload.data.spreadsheetId = AppState.googleConfig.sheets.spreadsheetId;
            }
            
            // إعداد timeout للطلب
            const timeoutPromise = new Promise((_, reject) => {
                setTimeout(() => reject(new Error(`انتهت مهلة قراءة البيانات من ${sheetName}`)), timeout);
            });
            
            const requestPromise = this.sendRequest(payload);
            
            const result = await Promise.race([requestPromise, timeoutPromise]);
            
            if (result && result.success && result.data) {
                return result.data;
            } else if (result && result.success && Array.isArray(result)) {
                return result;
            }
            
            return [];
        } catch (error) {
            // قمع الأخطاء المتوقعة (عندما يكون Google Apps Script غير مفعّل أو الورقة غير موجودة)
            const errorMsg = error.message || 'خطأ غير معروف';
            const isGoogleAppsScriptEnabled = AppState.googleConfig?.appsScript?.enabled && AppState.googleConfig?.appsScript?.scriptUrl;
            
            // قائمة الأخطاء المتوقعة التي لا يجب عرضها للمستخدم
            const isExpectedError = !isGoogleAppsScriptEnabled || 
                                   errorMsg.includes('معرف Google Sheets غير محدد') || 
                                   errorMsg.includes('Google Sheets غير مفعّل') ||
                                   errorMsg.includes('انتهت مهلة قراءة البيانات') ||
                                   errorMsg.includes('timeout') ||
                                   errorMsg.includes('Timeout') ||
                                   errorMsg.includes('not found') ||
                                   errorMsg.includes('غير موجود') ||
                                   errorMsg.includes('Failed to fetch') ||
                                   errorMsg.includes('NetworkError') ||
                                   errorMsg.includes('Network request failed');
            
            // عرض التحذير فقط للأخطاء غير المتوقعة وفي وضع التطوير
            if (!isExpectedError && AppState.debugMode) {
                Utils.safeWarn(`⚠️ فشل قراءة البيانات من ${sheetName}:`, error.message || error);
            }
            return [];
        }
    },

    /**
     * دالة قديمة - استبدلت بـ sendRequest
     * @deprecated استخدم sendRequest بدلاً من هذه الدالة
     */
    async _readFromSheets_OLD(sheetName) {
        if (!AppState.googleConfig.appsScript.enabled || !AppState.googleConfig.appsScript.scriptUrl) {
            return Promise.reject(new Error('Google Apps Script غير مفعّل'));
        }

        // التحقق من صحة URL
        const scriptUrl = AppState.googleConfig.appsScript.scriptUrl.trim();
        if (!this.isValidGoogleAppsScriptUrl(scriptUrl)) {
            return Promise.reject(new Error('URL غير صحيح أو غير صالح. يجب أن يكون الرابط رابط Google Apps Script وينتهي بـ /exec'));
        }

        // التحقق من وجود spreadsheetId إذا كان Google Sheets مفعّل
        const isSheetsEnabled = AppState.googleConfig.sheets?.enabled !== false; // افتراض true إذا لم يكن محدداً
        let spreadsheetId = AppState.googleConfig.sheets?.spreadsheetId;
        
        if (isSheetsEnabled) {
            if (!spreadsheetId || spreadsheetId.trim() === '' || spreadsheetId === 'YOUR_SPREADSHEET_ID_HERE') {
                return Promise.reject(new Error('معرف Google Sheets غير محدد. يجب تحديد معرف Google Sheets في الإعدادات'));
            }
        } else {
            // إذا لم يكن Google Sheets مفعّل، لا نحتاج spreadsheetId
            // لكن يمكن تمريره إذا كان موجوداً في Config.gs
            spreadsheetId = spreadsheetId || '';
        }

        try {
            const url = new URL(scriptUrl);
            url.searchParams.append('action', 'getData');
            url.searchParams.append('sheetName', sheetName);
            if (spreadsheetId && spreadsheetId.trim() !== '') {
                url.searchParams.append('spreadsheetId', spreadsheetId.trim());
            }

            // إعداد timeout للطلب
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 ثانية

            let response;
            try {
                response = await fetch(url.toString(), {
                    method: 'GET',
                    mode: 'cors',
                    credentials: 'omit',
                    headers: {
                        'Accept': 'application/json'
                    },
                    signal: controller.signal
                });
                clearTimeout(timeoutId);
            } catch (networkError) {
                clearTimeout(timeoutId);
                // معالجة أخطاء الشبكة المختلفة
                if (networkError.name === 'AbortError') {
                    throw new Error(`انتهت مهلة انتظار الاستجابة من Google Apps Script لقراءة البيانات من ${sheetName}. يرجى التحقق من الاتصال بالإنترنت`);
                } else if (networkError.message.includes('Failed to fetch') || networkError.message.includes('NetworkError')) {
                    throw new Error(`فشل الاتصال بـ Google Apps Script لقراءة البيانات من ${sheetName}. يرجى التحقق من:
1. تعيين Web App على "Who has access: Anyone"
2. إعادة نشر التطبيق من Google Apps Script (New deployment)
3. التحقق من أن URL صحيح (يجب أن ينتهي بـ /exec)
4. التحقق من تفعيل Google Apps Script`);
                } else {
                    throw new Error(`فشل الاتصال لقراءة البيانات من ${sheetName}: ${networkError.message}`);
                }
            }

            if (!response) {
                throw new Error(`لم يتم الحصول على استجابة من Google Apps Script لقراءة البيانات من ${sheetName}`);
            }

            if (!response.ok) {
                // محاولة قراءة رسالة الخطأ من الاستجابة إن أمكن
                let errorMessage = `HTTP ${response.status} فشل قراءة البيانات من ${sheetName}`;
                try {
                    const errorText = await response.text();
                    if (errorText) {
                        const errorData = JSON.parse(errorText);
                        errorMessage = errorData.message || errorMessage;
                    }
                } catch (e) {
                    // في حالة فشل parsing، نستخدم الرسالة الافتراضية
                }
                
                throw new Error(`${errorMessage}. يرجى التحقق من:
1. تفعيل Google Apps Script
2. وجود Google Sheets صحيح
3. وجود ورقة "${sheetName}" في الجدول`);
            }

            const resultText = await response.text();
            if (!resultText || resultText.trim() === '') {
                throw new Error(`استجابة فارغة من Google Apps Script لقراءة البيانات من ${sheetName}`);
            }

            let result;
            try {
                result = JSON.parse(resultText);
            } catch (parseError) {
                throw new Error(`لا يمكن تحليل الاستجابة من Google Apps Script: ${sheetName}: ${resultText.substring(0, 100)}`);
            }

            if (!result || typeof result !== 'object') {
                throw new Error(`لا يمكن قراءة البيانات من Google Apps Script: ${sheetName}`);
            }

            if (result.success === false) {
                throw new Error(result.message || `فشل قراءة البيانات من Google Sheets: ${sheetName}`);
            }

            // إرجاع البيانات (أو مصفوفة فارغة إذا لم تكن البيانات مصفوفة)
            return Array.isArray(result.data) ? result.data : [];
        } catch (error) {
            Utils.safeError('خطأ في قراءة البيانات من Google Apps Script:', error);
            
            // إعادة رمي الأخطاء المتعلقة بالإعدادات
            if (error.message.includes('spreadsheetId')) {
                throw error; // خطأ في spreadsheetId
            } else if (error.message.includes('URL')) {
                throw error; // خطأ في URL
            } else {
                throw new Error(`فشل قراءة البيانات من Google Sheets: "${sheetName}": ${error.message}`);
            }
        }
    },

    /**
     * جلب البيانات من Google Apps Script (Google Apps Script)
     * sendToAppsScript تم استبدالها بـ sendRequest (Google Apps Script)
     
    async fetchData(action, data = {}) {
        try {
            const result = await this.sendToAppsScript(action, data);
            return result;
        } catch (error) {
            Utils.safeError('Error in fetchData:', error);
            throw error;
        }
    },

    /**
     * استدعاء الدالة في الخادم (Google Apps Script)
     * wrapper لـ sendRequest تم استبدالها بـ sendRequest (Google Apps Script)
     * @param {string} action - اسم الإجراء
     * @param {object} data - البيانات المرسلة
     * @returns {Promise<object>} - النتيجة المستلمة
     */
    async callBackend(action, data = {}) {
        try {
            return await this.sendRequest({ action, data });
        } catch (error) {
            Utils.safeError(`خطأ في callBackend (${action}):`, error);
            throw error;
        }
    },
    
    /**
     * رفع ملف إلى Google Drive من Base64 أو نص
     * @param {string} base64Data - البيانات بصيغة Base64
     * @param {string} fileName - اسم الملف
     * @param {string} mimeType - نوع الملف
     * @param {string} moduleName - اسم الوحدة (اختياري)
     * @returns {Promise<object>} {success, fileId, directLink, shareableLink}
     */
    async uploadFileToDrive(base64Data, fileName, mimeType, moduleName = null) {
        try {
            if (!base64Data || !fileName || !mimeType) {
                throw new Error('معاملات غير كافية. يجب توفير base64Data, fileName, و mimeType');
            }
            
            if (typeof Loading !== 'undefined' && Loading.show) {
                Loading.show('جاري رفع الملف إلى Google Drive...');
            }
            
            const result = await this.sendToAppsScript('uploadFileToDrive', {
                base64Data: base64Data,
                fileName: fileName,
                mimeType: mimeType,
                moduleName: moduleName
            });
            
            if (typeof Loading !== 'undefined' && Loading.hide) {
                Loading.hide();
            }
            
            if (result && result.success) {
                return {
                    success: true,
                    fileId: result.fileId,
                    directLink: result.directLink,
                    shareableLink: result.shareableLink,
                    fileName: result.fileName
                };
            } else {
                throw new Error(result?.message || 'فشل رفع الملف إلى Google Drive');
            }
        } catch (error) {
            if (typeof Loading !== 'undefined' && Loading.hide) {
                Loading.hide();
            }
            if (typeof Utils !== 'undefined' && Utils.safeError) {
                Utils.safeError('خطأ في رفع الملف إلى Google Drive:', error);
            }
            throw error;
        }
    },
    
    /**
     * رفع عدة ملفات إلى Google Drive
     * @param {Array} files - مصفوفة الملفات [{base64Data, fileName, mimeType}, ...]
     * @param {string} moduleName - اسم الوحدة (اختياري)
     * @returns {Promise<object>} {success, uploadedFiles, failedFiles}
     */
    async uploadMultipleFilesToDrive(files, moduleName = null) {
        try {
            if (!Array.isArray(files) || files.length === 0) {
                throw new Error('يجب توفير مصفوفة من الملفات');
            }
            
            if (typeof Loading !== 'undefined' && Loading.show) {
                Loading.show(`جاري رفع ${files.length} ملف إلى Google Drive...`);
            }
            
            const result = await this.sendToAppsScript('uploadFileToDrive', {
                files: files,
                moduleName: moduleName
            });
            
            if (typeof Loading !== 'undefined' && Loading.hide) {
                Loading.hide();
            }
            
            return result;
        } catch (error) {
            if (typeof Loading !== 'undefined' && Loading.hide) {
                Loading.hide();
            }
            if (typeof Utils !== 'undefined' && Utils.safeError) {
                Utils.safeError('خطأ في رفع الملفات إلى Google Drive:', error);
            }
            throw error;
        }
    },
    
    /**
     * معالجة attachments - تحويل Base64 إلى روابط Google Drive
     * @param {Array} attachments - مصفوفة المرفقات
     * @param {string} moduleName - اسم الوحدة
     * @returns {Promise<Array>} مصفوفة المرفقات مع روابط Google Drive بدلاً من Base64
     */
    async processAttachments(attachments, moduleName) {
        try {
            if (!Array.isArray(attachments) || attachments.length === 0) {
                return [];
            }
            
            const processedAttachments = [];
            
            for (const attachment of attachments) {
                // إذا كان المرفق يحتوي على رابط موجود (لا يحتاج رفع)
                if (attachment.directLink || attachment.shareableLink || attachment.cloudLink) {
                    processedAttachments.push({
                        id: attachment.id || (typeof Utils !== 'undefined' && Utils.generateId ? Utils.generateId('ATT') : 'ATT_' + Date.now()),
                        name: attachment.name || 'attachment',
                        type: attachment.type || 'application/octet-stream',
                        directLink: attachment.directLink || attachment.shareableLink || attachment.cloudLink?.url,
                        shareableLink: attachment.shareableLink || attachment.cloudLink?.url || attachment.directLink,
                        fileId: attachment.fileId || attachment.cloudLink?.id,
                        size: attachment.size || 0,
                        uploadedAt: attachment.uploadedAt || new Date().toISOString()
                    });
                    continue;
                }
                
                // إذا كان المرفق يحتوي على Base64، ارفعه إلى Google Drive
                if (attachment.data || attachment.base64Data) {
                    try {
                        const uploadResult = await this.uploadFileToDrive(
                            attachment.data || attachment.base64Data,
                            attachment.name || 'attachment',
                            attachment.type || 'application/octet-stream',
                            moduleName
                        );
                        
                        if (uploadResult.success) {
                            processedAttachments.push({
                                id: attachment.id || (typeof Utils !== 'undefined' && Utils.generateId ? Utils.generateId('ATT') : 'ATT_' + Date.now()),
                                name: uploadResult.fileName || attachment.name,
                                type: attachment.type || 'application/octet-stream',
                                directLink: uploadResult.directLink,
                                shareableLink: uploadResult.shareableLink,
                                fileId: uploadResult.fileId,
                                size: attachment.size || 0,
                                uploadedAt: new Date().toISOString()
                            });
                        } else {
                            // في حالة الفشل، نحتفظ بالمرفق بصيغة Base64
                            if (typeof Utils !== 'undefined' && Utils.safeWarn) {
                                Utils.safeWarn('فشل رفع المرفق إلى Google Drive:', attachment.name);
                            }
                            processedAttachments.push(attachment);
                        }
                    } catch (uploadError) {
                        if (typeof Utils !== 'undefined' && Utils.safeWarn) {
                            Utils.safeWarn('خطأ في رفع المرفق إلى Google Drive:', uploadError);
                        }
                        // في حالة الخطأ، نحتفظ بالمرفق بصيغة Base64
                        processedAttachments.push(attachment);
                    }
                } else {
                    // إذا لم يكن هناك Base64 أو رابط، نحتفظ بالمرفق كما هو
                    processedAttachments.push(attachment);
                }
            }
            
            return processedAttachments;
        } catch (error) {
            if (typeof Utils !== 'undefined' && Utils.safeError) {
                Utils.safeError('خطأ في معالجة المرفقات:', error);
            }
            // في حالة الخطأ، نعيد المرفقات الأصلية
            return attachments;
        }
    },
    
    /**
     * حفظ البيانات في Google Sheets (Google Sheets)
     */
    async saveToSheets(sheetName, data) {
        if (!AppState.googleConfig.appsScript.enabled) {
            Utils.safeWarn('Google Apps Script غير مفعّل');
            return { success: false, message: 'Google Apps Script غير مفعّل' };
        }

        try {
            const preparedData = this.prepareSheetPayload(sheetName, data);
            const result = await this.sendToAppsScript('saveToSheet', { 
                sheetName, 
                data: preparedData 
            });
            return result;
        } catch (error) {
            Utils.safeWarn('فشل حفظ البيانات في Google Sheets:', error);
            return { success: false, message: error.message };
        }
    },

    /**
     * إضافة البيانات الجديدة إلى Google Sheets (بدون استبدال)
     */
    async appendToSheets(sheetName, data) {
        if (!AppState.googleConfig.appsScript.enabled || !AppState.googleConfig.appsScript.scriptUrl) {
            Utils.safeWarn('Google Apps Script غير مفعّل');
            return { success: false, message: 'Google Apps Script غير مفعّل' };
        }

        try {
            // إضافة spreadsheetId إذا كان موجوداً في الإعدادات
            const preparedData = this.prepareSheetPayload(sheetName, data);
            const payload = { 
                sheetName, 
                data: preparedData 
            };
            
            if (AppState.googleConfig.sheets.spreadsheetId) {
                payload.spreadsheetId = AppState.googleConfig.sheets.spreadsheetId;
            }
            
            const result = await this.sendToAppsScript('appendToSheet', payload);
            
            if (result && result.success) {
                Utils.safeLog(`✅ تم إضافة البيانات إلى Google Sheets: ${sheetName}`);
            } else {
                Utils.safeWarn(`⚠️ فشل إضافة البيانات إلى Google Sheets: ${sheetName}:`, result?.message || 'خطأ غير معروف');
            }
            
            return result;
        } catch (error) {   
            Utils.safeWarn('⚠️ فشل إضافة البيانات إلى Google Sheets:', error);
            return { success: false, message: error.message };
        }
    },

    async syncUsers(force = false) {
        if (!AppState.googleConfig.appsScript.enabled || !AppState.googleConfig.appsScript.scriptUrl) {
            return false;
        }

        // إيقاف نظام عدم النشاط أثناء مزامنة المستخدمين
        let inactivityWasPaused = false;
        if (typeof InactivityManager !== 'undefined' && AppState.currentUser) {
            inactivityWasPaused = InactivityManager.isPaused;
            if (!inactivityWasPaused) {
                InactivityManager.pause('مزامنة المستخدمين مع Google Sheets');
            }
        }

        // التحقق من المزامنة الجارية
        if (this.isSyncing('users')) {
            Utils.safeLog('⏳ مزامنة المستخدمين جارية بالفعل، في انتظار اكتمالها...');
            // انتظار المزامنة الجارية (بحد أقصى 30 ثانية)
            const maxWait = 30000;
            const startWait = Date.now();
            while (this.isSyncing('users') && (Date.now() - startWait) < maxWait) {
                await new Promise(resolve => setTimeout(resolve, 100));
            }
            if (this.isSyncing('users')) {
                Utils.safeWarn('⚠️ انتهت مهلة انتظار المزامنة الجارية');
                // إعادة تشغيل نظام عدم النشاط
                if (typeof InactivityManager !== 'undefined' && AppState.currentUser && !inactivityWasPaused) {
                    InactivityManager.resume();
                }
                return false;
            }
        }

        const now = Date.now();
        const lastSync = AppState.syncMeta?.users || 0;
        const hasUsers = Array.isArray(AppState.appData.users) && AppState.appData.users.length > 0;
        const CACHE_TTL = 5 * 60 * 1000; // 5 دقائق

        if (!force && hasUsers && (now - lastSync) < CACHE_TTL) {
            Utils.safeLog('✅ البيانات موجودة في الكاش، لا حاجة للمزامنة');
            return true;
        }

        // تعيين حالة المزامنة
        this._setSyncState('users', true);
        
        // مسح Cache القديم من localStorage
        Utils.safeLog('🔄 مسح Cache القديم من localStorage...');
        AppState.syncMeta = AppState.syncMeta || {};
        AppState.syncMeta.users = 0; // مسح timestamp القديم قبل بدء المزامنة
        
        // مسح أي بيانات محفوظة في localStorage/sessionStorage
        try {
            const cachedUsers = localStorage.getItem('hse_cached_users');
            if (cachedUsers) {
                localStorage.removeItem('hse_cached_users');
                Utils.safeLog('✅ تم مسح Cache القديم من localStorage');
            }
        } catch (e) {
            Utils.safeWarn('⚠️ خطأ في مسح Cache من localStorage:', e);
        }

        const previousUsersMap = {};
        const defaultUserEmails = ['admin@hse.local', 'admin@americana.com', 'safety@americana.com'];
        const defaultUsersBackup = []; // نسخة احتياطية من المستخدمين الافتراضيين
        
        // حفظ نسخة احتياطية من جميع البيانات المحلية قبل المزامنة
        const localUsersBackup = Array.isArray(AppState.appData.users) 
            ? AppState.appData.users.map(u => ({ ...u })) 
            : [];
            
        if (Array.isArray(AppState.appData.users)) {
            AppState.appData.users.forEach(user => {
                const emailKey = user?.email ? user.email.toLowerCase().trim() : '';
                if (emailKey) {
                    previousUsersMap[emailKey] = user;
                    // حفظ نسخة من المستخدمين الافتراضيين للاحتياط
                    if (defaultUserEmails.includes(emailKey)) {
                        defaultUsersBackup.push({ ...user }); // نسخة مستقلة لتجنب التعديلات
                    }
                }
            });
        }

        try {
            Utils.safeLog('🔄 جاري قراءة المستخدمين من Google Sheets...');
            const data = await this.readFromSheets('Users');
            
            // التحقق من وجود البيانات المستلمة
            if (!data) {
                Utils.safeWarn('⚠️ البيانات المستلمة من Google Sheets كانت null');
                // استخدام البيانات المحلية الاحتياطية إذا كانت متوفرة
                if (localUsersBackup.length > 0) {
                    Utils.safeLog('⚠️ استخدام البيانات المحلية الاحتياطية...');
                    AppState.appData.users = localUsersBackup.map(u => ({ ...u }));
                    AppState.syncMeta = AppState.syncMeta || {};
                    AppState.syncMeta.users = Date.now() - (10 * 60 * 1000); // 10 دقائق مضت
                    try {
                        DataManager.save();
                        Utils.safeLog('✅ تم حفظ البيانات المحلية الاحتياطية');
                    } catch (saveError) {
                        Utils.safeWarn('⚠️ خطأ في حفظ البيانات المحلية الاحتياطية:', saveError);
                    }
                    this._setSyncState('users', false);
                    if (typeof InactivityManager !== 'undefined' && AppState.currentUser && !inactivityWasPaused) {
                        InactivityManager.resume();
                    }
                    return true;
                }
                return false;
            }
            
            if (!Array.isArray(data)) {
                Utils.safeWarn('⚠️ البيانات المستلمة ليست مصفوفة:', typeof data);
                // استخدام البيانات المحلية الاحتياطية إذا كانت متوفرة
                if (localUsersBackup.length > 0) {
                    Utils.safeLog('⚠️ استخدام البيانات المحلية الاحتياطية...');
                    AppState.appData.users = localUsersBackup.map(u => ({ ...u }));
                    AppState.syncMeta = AppState.syncMeta || {};
                    AppState.syncMeta.users = Date.now() - (10 * 60 * 1000); // 10 دقائق مضت
                    try {
                        DataManager.save();
                        Utils.safeLog('✅ تم حفظ البيانات المحلية الاحتياطية');
                    } catch (saveError) {
                        Utils.safeWarn('⚠️ خطأ في حفظ البيانات المحلية الاحتياطية:', saveError);
                    }
                    this._setSyncState('users', false);
                    if (typeof InactivityManager !== 'undefined' && AppState.currentUser && !inactivityWasPaused) {
                        InactivityManager.resume();
                    }
                    return true;
                }
                return false;
            }
            
            Utils.safeLog('📊 البيانات المستلمة من Google Sheets:', {
                dataType: 'array',
                dataLength: data.length,
                firstUserSample: data.length > 0 ? {
                    email: data[0].email || 'غير محدد',
                    hasId: !!data[0].id,
                    hasName: !!data[0].name,
                    hasEmail: !!data[0].email,
                    hasPasswordHash: !!data[0].passwordHash,
                    passwordHashLength: data[0].passwordHash?.length || 0,
                    passwordHashPrefix: data[0].passwordHash && typeof data[0].passwordHash === 'string' ? (data[0].passwordHash.substring(0, 20) + '...') : 'غير محدد',
                    hasPassword: !!data[0].password,
                    passwordValue: data[0].password && typeof data[0].password === 'string' ? (data[0].password.substring(0, 10) + '...') : (typeof data[0].password),
                    keys: Object.keys(data[0] || {}),
                    allKeys: Object.keys(data[0] || {})
                } : null,
                sampleUsers: data.slice(0, 3).map(u => ({
                    email: u.email || 'غير محدد',
                    hasPasswordHash: !!u.passwordHash,
                    passwordHashLength: u.passwordHash?.length || 0
                }))
            });
            
            if (Array.isArray(data) && data.length > 0) {
                let restoredPasswords = false;
                
                // تصفية المستخدمين الصالحين (الذين لديهم email صحيح)
                const validUsers = data.filter(user => {
                    if (!user || typeof user !== 'object') {
                        Utils.safeWarn('⚠️ مستخدم غير صالح (ليس كائن):', user);
                        return false;
                    }
                    const email = user.email ? String(user.email).trim() : '';
                    if (!email || email === '') {
                        Utils.safeWarn('⚠️ مستخدم بدون email:', user);
                        return false;
                    }
                    return true;
                });
                
                if (validUsers.length === 0) {
                    Utils.safeWarn('⚠️ لا يوجد مستخدمين صالحين في البيانات المستلمة');
                    return false;
                }
                
                Utils.safeLog(`✅ تم تصفية ${validUsers.length} مستخدم صالح من ${data.length} مستخدم`);
                
                const normalizedUsers = await Promise.all(validUsers.map(async user => {
                    // تحويل المستخدم إلى كائن معين
                    const normalized = {};
                    Object.keys(user).forEach(key => {
                        normalized[key] = user[key];
                    });
                    
                    // ????? email
                    if (normalized.email) {
                        normalized.email = String(normalized.email).trim().toLowerCase();
                    }
                    
                    const emailKey = normalized.email || '';
                    const previous = previousUsersMap[emailKey];

                    // التحقق من وجود Utils ودالة isSha256Hex
                    const canCheckHash = typeof Utils !== 'undefined' && Utils && typeof Utils.isSha256Hex === 'function';
                    // التحقق من وجود passwordHash
                    let incomingHash = '';
                    
                    // 1. التحقق من وجود passwordHash
                    if (normalized.passwordHash) {
                        let hashValue = normalized.passwordHash;
                        
                        // ??? ??? passwordHash object? ?????? ?????? ???
                        if (typeof hashValue === 'object' && hashValue !== null) {
                            if (hashValue.value) {
                                hashValue = String(hashValue.value).trim();
                                Utils.safeLog(`تم تحويل passwordHash إلى String: ${normalized.email}`); // التحقق من وجود Utils ودالة isSha256Hex والتحقق من وجود passwordHash      
                            } else {
                                // التحقق من وجود القيم في الكائن
                                const values = Object.values(hashValue);
                                if (values.length === 1 && typeof values[0] === 'string') {
                                    hashValue = String(values[0]).trim();
                                    Utils.safeLog(`تم تحويل passwordHash إلى String: ${normalized.email}`);
                                } else {
                                    hashValue = String(hashValue).trim();
                                }
                            }
                        } else if (typeof hashValue === 'string') {
                            hashValue = hashValue.trim();
                        }
                        
                        if (hashValue && hashValue !== '' && hashValue !== '***') {
                            if (canCheckHash && Utils.isSha256Hex(hashValue)) {
                                incomingHash = hashValue;
                            } else {
                                Utils.safeWarn(`?? passwordHash ??? ???? ????????: ${normalized.email} - ????? ??? ????`);
                            }
                        }
                    }
                    
                    // 2. التحقق من وجود passwordHash
                    if (!incomingHash && normalized.password && normalized.password !== '***') {
                        let passwordValue = normalized.password;
                        
                        // التحقق من وجود password object
                        if (typeof passwordValue === 'object' && passwordValue !== null) {
                            if (passwordValue.value) {
                                passwordValue = String(passwordValue.value).trim();
                                Utils.safeLog(`تم تحويل password إلى String: ${normalized.email}`);
                            } else {
                                const values = Object.values(passwordValue);
                                if (values.length === 1 && typeof values[0] === 'string') {
                                    passwordValue = String(values[0]).trim();
                                    Utils.safeLog(`تم تحويل password إلى String: ${normalized.email}`);
                                } else {
                                    passwordValue = String(passwordValue).trim();
                                }
                            }
                        } else if (typeof passwordValue === 'string') {
                            passwordValue = passwordValue.trim();
                        }
                        
                        if (canCheckHash && Utils.isSha256Hex(passwordValue)) {
                            incomingHash = passwordValue;
                            Utils.safeLog(`تم تحويل passwordHash إلى String: ${normalized.email}`);
                        }
                    }
                    
                    // 3. التحقق من وجود previousHash
                    let previousHash = '';
                    if (previous) {
                        if (previous.passwordHash && previous.passwordHash.trim() !== '' && previous.passwordHash.trim() !== '***') {
                            const prevHashValue = previous.passwordHash.trim();
                            if (canCheckHash && Utils.isSha256Hex(prevHashValue)) {
                                previousHash = prevHashValue;
                            }
                        } else if (previous.password && previous.password !== '***') {
                            const prevPasswordValue = previous.password.trim();
                            if (canCheckHash && Utils.isSha256Hex(prevPasswordValue)) {
                                previousHash = prevPasswordValue;
                            }
                        }
                    }

                    // التحقق من وجود incomingHash
                    if (!incomingHash && normalized.password && normalized.password !== '***' && !Utils.isSha256Hex(normalized.password)) {
                        Utils.safeWarn(`خطأ في التحقق من وجود incomingHash: ${normalized.email}`);
                        incomingHash = await Utils.hashPassword(normalized.password);
                        restoredPasswords = true;
                    }

                    if (!previousHash && previous?.password && previous.password !== '***' && !Utils.isSha256Hex(previous.password)) {
                        Utils.safeWarn(`خطأ في التحقق من وجود previousHash: ${previous.email}`);
                        previousHash = await Utils.hashPassword(previous.password);
                        restoredPasswords = true;
                    }

                    // التحقق من وجود incomingHash
                    if (incomingHash && !Utils.isSha256Hex(incomingHash)) {
                        Utils.safeWarn(`خطأ في التحقق من وجود incomingHash: ${normalized.email} - خطأ في التحقق من وجود hash`);
                        incomingHash = '';
                    }

                    let resolvedHash = incomingHash || previousHash || '';
                    
                    Utils.safeLog(`?? ??? passwordHash ???????? ${normalized.email}:`, {
                        hasIncomingHash: !!incomingHash,
                        incomingHashLength: incomingHash?.length || 0,
                        incomingHashPrefix: incomingHash ? (incomingHash.substring(0, 20) + '...') : '????',
                        incomingHashSuffix: incomingHash ? ('...' + incomingHash.substring(incomingHash.length - 10)) : '????',
                        isIncomingHashValid: incomingHash ? Utils.isSha256Hex(incomingHash) : false,
                        hasPreviousHash: !!previousHash,
                        previousHashLength: previousHash?.length || 0,
                        previousHashPrefix: previousHash ? (previousHash.substring(0, 20) + '...') : '????',
                        previousHashSuffix: previousHash ? ('...' + previousHash.substring(previousHash.length - 10)) : '????',
                        isPreviousHashValid: previousHash ? Utils.isSha256Hex(previousHash) : false,
                        resolvedHash: resolvedHash ? (resolvedHash.substring(0, 20) + '...') : '????',
                        resolvedHashLength: resolvedHash?.length || 0,
                        resolvedHashSuffix: resolvedHash ? ('...' + resolvedHash.substring(resolvedHash.length - 10)) : '????',
                        isResolvedHashValid: resolvedHash ? Utils.isSha256Hex(resolvedHash) : false,
                        normalizedKeys: Object.keys(normalized),
                        hasPasswordHashInNormalized: 'passwordHash' in normalized,
                        hasPasswordInNormalized: 'password' in normalized
                    });
                    
                    // ?????? ???? ?????? ???????? hash ?????????? ?????? ?????????? ?????? ???? ???????? ???????????? ?????????? ?????? ?????????? ??????????
                    if (!resolvedHash || !Utils.isSha256Hex(resolvedHash)) {
                        normalized.forcePasswordChange = true;
                        Utils.safeWarn(`?????? ???????????????? ${normalized.email} ?????????? ?????? ?????????? ?????????? ???????? ????????????`);
                    }

                    if ((!normalized.createdAt || normalized.createdAt === '') && previous?.createdAt) {
                        normalized.createdAt = previous.createdAt;
                    }

                    if ((!normalized.updatedAt || normalized.updatedAt === '') && previous?.updatedAt) {
                        normalized.updatedAt = previous.updatedAt;
                    }

                    if (!normalized.loginHistory && previous?.loginHistory) {
                        normalized.loginHistory = previous.loginHistory;
                    }

                    // ?????? ?? ?? passwordHash ???? ??? ?????
                    if (resolvedHash && Utils.isSha256Hex(resolvedHash)) {
                        normalized.passwordHash = resolvedHash;
                        normalized.password = '***';
                        normalized.forcePasswordChange = normalized.forcePasswordChange ?? previous?.forcePasswordChange ?? false;
                        normalized.passwordChanged = normalized.passwordChanged ?? previous?.passwordChanged ?? false;
                        
                        Utils.safeLog(`? ?? ????? passwordHash ???????? ${normalized.email}:`, {
                            passwordHashLength: normalized.passwordHash?.length || 0,
                            passwordHashPrefix: normalized.passwordHash ? (normalized.passwordHash.substring(0, 20) + '...') : '????',
                            isPasswordHashValid: true,
                            forcePasswordChange: normalized.forcePasswordChange
                        });
                    } else {
                        // ??? ?? ??? ???? passwordHash ????? ??? ????? ??? ?????? ?????? ???? ??????
                        normalized.passwordHash = '';
                        normalized.password = '***';
                        normalized.forcePasswordChange = true;
                        normalized.passwordChanged = false;
                        
                        Utils.safeWarn(`?? ???????? ${normalized.email} ?? ???? passwordHash ???? - ?????? ??? ????? ????? ???? ??????`);
                    }

                    if (typeof normalized.permissions === 'string' && normalized.permissions.trim() !== '') {
                        try {
                            normalized.permissions = JSON.parse(normalized.permissions);
                        } catch (error) {
                            Utils.safeWarn('??? ?????? ?????????? ?????????????? ???????????????? ?????????? ????????????????:', error);
                        }
                    }

                    if (typeof normalized.loginHistory === 'string' && normalized.loginHistory.trim() !== '') {
                        try {
                            normalized.loginHistory = JSON.parse(normalized.loginHistory);
                        } catch (error) {
                            Utils.safeWarn('??? ?????? ?????????? ?????? ???????????? ???????????????? ?????????? ????????????????:', error);
                            normalized.loginHistory = [];
                        }
                    }

                    return normalized;
                }));

                // دمج المستخدمين الافتراضيين مع المستخدمين من Google Sheets
                // نحتفظ بالمستخدمين الافتراضيين الذين لم يتم العثور عليهم في Google Sheets
                const defaultUsersToKeep = [];
                
                // التحقق من المستخدمين الافتراضيين وإضافتهم إذا لم يكونوا موجودين
                defaultUsersBackup.forEach(defaultUser => {
                    if (defaultUser && defaultUser.email) {
                        const emailKey = defaultUser.email.toLowerCase().trim();
                        // التحقق من وجود المستخدم الافتراضي في المستخدمين المزامنين من Google Sheets
                        const existsInSynced = normalizedUsers.some(u => 
                            u && u.email && u.email.toLowerCase().trim() === emailKey
                        );
                        if (!existsInSynced) {
                            // إضافة المستخدم الافتراضي إلى القائمة
                            defaultUsersToKeep.push(defaultUser);
                            Utils.safeLog(`✅ تم الاحتفاظ بالمستخدم الافتراضي: ${defaultUser.email}`);
                        } else {
                            Utils.safeLog(`ℹ️ المستخدم الافتراضي ${defaultUser.email} موجود في Google Sheets، سيتم استخدام البيانات من Google Sheets`);
                        }
                    }
                });
                
                // الدمج النهائي: المستخدمون من Google Sheets + المستخدمون الافتراضيون
                // النتيجة النهائية في AppState.appData.users مع جميع المستخدمين
                const finalUsers = [...normalizedUsers, ...defaultUsersToKeep];
                
                // تحديث AppState.appData.users - نسخ عميقة لتجنب التعديلات المباشرة
                AppState.appData.users = finalUsers.map(u => ({ ...u }));
                
                // تحديث timestamp المزامنة
                AppState.syncMeta = AppState.syncMeta || {};
                AppState.syncMeta.users = now;
                
                // حفظ البيانات محلياً
                try {
                    DataManager.save();
                    Utils.safeLog('✅ تم حفظ البيانات المستخدمين محلياً');
                } catch (saveError) {
                    Utils.safeWarn('⚠️ خطأ في حفظ البيانات المستخدمين محلياً:', saveError);
                }
                
                // مسح Cache القديم من التخزين المحلي
                try {
                    // مسح من localStorage
                    localStorage.removeItem('hse_cached_users');
                    // مسح من sessionStorage (إن وجد)
                    sessionStorage.removeItem('hse_cached_users');
                    Utils.safeLog('✅ تم مسح Cache القديم من التخزين المحلي');
                } catch (cacheError) {
                    Utils.safeWarn('⚠️ خطأ في مسح Cache:', cacheError);
                }
                
                // سجل المزامنة
                Utils.safeLog(`✅ ===== اكتملت مزامنة المستخدمين =====`, {
                    totalUsers: finalUsers.length,
                    fromGoogleSheets: normalizedUsers.length,
                    defaultUsers: defaultUsersToKeep.length,
                    syncTimestamp: new Date(now).toISOString(),
                    usersList: finalUsers.map(u => ({
                        email: u.email,
                        hasPasswordHash: !!u.passwordHash && u.passwordHash !== '***',
                        passwordHashValid: u.passwordHash ? Utils.isSha256Hex(u.passwordHash) : false
                    })).slice(0, 5) // أول 5 مستخدمين فقط
                });
                
                // إلغاء حالة المزامنة
                this._setSyncState('users', false);
                
                Utils.safeLog(`✅ اكتملت مزامنة المستخدمين (${normalizedUsers.length} من Google Sheets + ${defaultUsersToKeep.length} افتراضي)`);

                // تحديث passwordHash في Google Sheets إذا لزم الأمر
                // تحديث البيانات في Google Sheets إذا تم إنشاء hash جديد
                const needsPasswordUpdate = restoredPasswords || normalizedUsers.some(u => {
                    const hash = (u.passwordHash || '').trim();
                    return !hash || !Utils.isSha256Hex(hash);
                });
                
                if (needsPasswordUpdate) {
                    setTimeout(() => {
                        // تنظيف البيانات قبل الحفظ (إزالة password غير مشفر)
                        const cleanedUsers = AppState.appData.users.map(user => {
                            const cleaned = { ...user };
                            if (cleaned.password && cleaned.password !== '***') {
                                delete cleaned.password;
                            }
                            return cleaned;
                        });
                        
                        this.autoSave('Users', cleanedUsers).catch(err => {
                            Utils.safeWarn('⚠️ فشل تحديث passwordHash في Google Sheets بعد المزامنة:', err);
                        });
                    }, 500);
                }

                // إعادة تشغيل نظام عدم النشاط بعد اكتمال المزامنة
                if (typeof InactivityManager !== 'undefined' && AppState.currentUser && !inactivityWasPaused) {
                    InactivityManager.resume();
                }

                // إلغاء حالة المزامنة
                this._setSyncState('users', false);
                
                return true;
            }
            
            // إعادة تشغيل نظام عدم النشاط
            if (typeof InactivityManager !== 'undefined' && AppState.currentUser && !inactivityWasPaused) {
                InactivityManager.resume();
            }

            // إلغاء حالة المزامنة - لا توجد بيانات
            this._setSyncState('users', false);
            return false;
        } catch (error) {
            // إعادة تشغيل نظام عدم النشاط حتى في حالة الخطأ
            if (typeof InactivityManager !== 'undefined' && AppState.currentUser && !inactivityWasPaused) {
                InactivityManager.resume();
            }

            // إلغاء حالة المزامنة - خطأ
            this._setSyncState('users', false);
            
            // التحقق من نوع الخطأ
            const errorMsg = error?.message || error?.toString() || '';
            const isTimeoutError = errorMsg.includes('ERR_CONNECTION_TIMED_OUT') ||
                                 errorMsg.includes('CONNECTION_TIMED_OUT') ||
                                 errorMsg.includes('timeout') ||
                                 errorMsg.includes('timed out') ||
                                 errorMsg.includes('AbortError');
            
            // إذا كان هناك بيانات محلية احتياطية، نستخدمها
            if (localUsersBackup.length > 0) {
                Utils.safeLog('⚠️ فشلت المزامنة، استخدام البيانات المحلية الاحتياطية...');
                
                // استعادة البيانات المحلية
                AppState.appData.users = localUsersBackup.map(u => ({ ...u }));
                
                // تحديث timestamp المزامنة (لكن بعلامة فشل)
                AppState.syncMeta = AppState.syncMeta || {};
                AppState.syncMeta.users = Date.now() - (10 * 60 * 1000); // 10 دقائق مضت (لإجبار المزامنة التالية)
                
                // حفظ البيانات المحلية للتأكد من استمراريتها
                try {
                    DataManager.save();
                    Utils.safeLog('✅ تم حفظ البيانات المحلية الاحتياطية');
                } catch (saveError) {
                    Utils.safeWarn('⚠️ خطأ في حفظ البيانات المحلية الاحتياطية:', saveError);
                }
                
                if (isTimeoutError) {
                    Utils.safeWarn('⚠️ انتهت مهلة الاتصال أثناء مزامنة المستخدمين. تم استخدام البيانات المحلية المحفوظة.');
                } else {
                    Utils.safeWarn('⚠️ فشل مزامنة المستخدمين من Google Sheets. تم استخدام البيانات المحلية المحفوظة:', error);
                }
                
                // إرجاع true لأن البيانات المحلية متوفرة
                return true;
            }
            
            // إذا لم تكن هناك بيانات محلية، نعيد false
            Utils.safeWarn('⚠️ فشل مزامنة المستخدمين من Google Sheets:', error);
            Utils.safeError('❌ خطأ في مزامنة المستخدمين:', {
                errorMessage: error.message,
                errorStack: error.stack,
                timestamp: new Date().toISOString(),
                isTimeoutError: isTimeoutError
            });
            
            return false;
        }
    },
    
    /**
     * ?????? ???????? ???????????????? ???? Google Sheets (?????????????? ????????)
     */
    async saveAllToSheets() {
        if (!AppState.googleConfig.appsScript.enabled || !AppState.googleConfig.appsScript.scriptUrl) {
            return { success: false, message: 'Google Apps Script ?????? ??????????' };
        }

        try {
            Loading.show();
            const sheets = {
                'Users': AppState.appData.users || [],
                'Incidents': AppState.appData.incidents || [],
                'NearMiss': AppState.appData.nearmiss || [],
                'PTW': AppState.appData.ptw || [],
                'Training': AppState.appData.training || [],
                'ClinicVisits': AppState.appData.clinicVisits || [],
                'Medications': AppState.appData.medications || [],
                'SickLeave': AppState.appData.sickLeave || [],
                'Injuries': AppState.appData.injuries || [],
                'ClinicInventory': AppState.appData.clinicInventory || [],
                'FireEquipment': AppState.appData.fireEquipment || [],
                'FireEquipmentAssets': AppState.appData.fireEquipmentAssets || [],
                'FireEquipmentInspections': AppState.appData.fireEquipmentInspections || [],
                'PeriodicInspectionCategories': AppState.appData.periodicInspectionCategories || [],
                'PeriodicInspectionRecords': AppState.appData.periodicInspectionRecords || [],
                'PeriodicInspectionSchedules': AppState.appData.periodicInspectionSchedules || [],
                'PeriodicInspectionChecklists': AppState.appData.periodicInspectionChecklists || [],
                'PPE': AppState.appData.ppe || [],
                'ViolationTypes': AppState.appData.violationTypes || [],
                'Violations': AppState.appData.violations || [],
                'Contractors': AppState.appData.contractors || [],
                'ApprovedContractors': AppState.appData.approvedContractors || [],
                'ContractorEvaluations': AppState.appData.contractorEvaluations || [],
                'Employees': AppState.appData.employees || [],
                'BehaviorMonitoring': AppState.appData.behaviorMonitoring || [],
                'ChemicalSafety': AppState.appData.chemicalSafety || [],
                'DailyObservations': AppState.appData.dailyObservations || [],
                'ISODocuments': AppState.appData.isoDocuments || [],
                'ISOProcedures': AppState.appData.isoProcedures || [],
                'ISOForms': AppState.appData.isoForms || [],
                'SOPJHA': AppState.appData.sopJHA || [],
                'RiskAssessments': AppState.appData.riskAssessments || [],
                'LegalDocuments': AppState.appData.legalDocuments || [],
                'HSEAudits': AppState.appData.hseAudits || [],
                'HSENonConformities': AppState.appData.hseNonConformities || [],
                'HSECorrectiveActions': AppState.appData.hseCorrectiveActions || [],
                'HSEObjectives': AppState.appData.hseObjectives || [],
                'HSERiskAssessments': AppState.appData.hseRiskAssessments || [],
                'EnvironmentalAspects': AppState.appData.environmentalAspects || [],
                'EnvironmentalMonitoring': AppState.appData.environmentalMonitoring || [],
                'Sustainability': AppState.appData.sustainability || [],
                'CarbonFootprint': AppState.appData.carbonFootprint || [],
                'WasteManagement': AppState.appData.wasteManagement || [],
                'EnergyEfficiency': AppState.appData.energyEfficiency || [],
                'WaterManagement': AppState.appData.waterManagement || [],
                'RecyclingPrograms': AppState.appData.recyclingPrograms || [],
                'EmergencyAlerts': AppState.appData.emergencyAlerts || [],
                'EmergencyPlans': AppState.appData.emergencyPlans || [],
                'SafetyTeamMembers': AppState.appData.safetyTeamMembers || [],
                'SafetyOrganizationalStructure': AppState.appData.safetyOrganizationalStructure || [],
                'SafetyJobDescriptions': AppState.appData.safetyJobDescriptions || [],
                'SafetyTeamKPIs': AppState.appData.safetyTeamKPIs || [],
                'SafetyTeamAttendance': AppState.appData.safetyTeamAttendance || [],
                'SafetyTeamLeaves': AppState.appData.safetyTeamLeaves || [],
                'SafetyTeamTasks': AppState.appData.safetyTeamTasks || [],
                'SafetyBudgets': AppState.appData.safetyBudgets || [],
                'SafetyBudgetTransactions': AppState.appData.safetyBudgetTransactions || [],
                'SafetyPerformanceKPIs': AppState.appData.safetyPerformanceKPIs || [],
                'ActionTrackingRegister': AppState.appData.actionTrackingRegister || [],
                'UserActivityLog': AppState.appData.user_activity_log || []
            };

            let successCount = 0;
            let failCount = 0;

            const spreadsheetId = AppState.googleConfig.sheets.spreadsheetId;
            
            if (!spreadsheetId || spreadsheetId.trim() === '') {
                Loading.hide();
                Notification.error('???????? ?????????? ???????? Google Sheets ???? ?????????????????? ??????????');
                return { success: false, message: '?????? Google Sheets ?????? ????????' };
            }

            for (const [sheetName, data] of Object.entries(sheets)) {
                try {
                    await this.sendToAppsScript('saveToSheet', {
                        sheetName,
                        data,
                        spreadsheetId: spreadsheetId.trim()
                    });
                    successCount++;
                } catch (error) {
                    Utils.safeWarn(`?????? ?????? ${sheetName}:`, error);
                    failCount++;
                }
            }

            Loading.hide();
            
            if (failCount === 0) {
                Notification.success(`???? ?????? ???????? ???????????????? ???? Google Sheets ??????????`);
                return { success: true };
            } else {
                Notification.warning(`???? ?????? ${successCount} ?????????? ???? ${failCount} ????????`);
                return { success: false, message: `?????? ???? ${failCount} ????????` };
            }
        } catch (error) {
            Loading.hide();
            Notification.error('?????? ???? ????????????????: ' + error.message);
            return { success: false, message: error.message };
        }
    },

    /**
     * ?????????? ???????? ?????????????? ???????????????? ???????????????? ?? Google Sheets
     */
    async initializeSheets() {
        if (!AppState.googleConfig.appsScript.enabled || !AppState.googleConfig.appsScript.scriptUrl) {
            return Promise.reject(new Error('Google Apps Script ?????? ????????'));
        }

        try {
            Loading.show();
            const spreadsheetId = AppState.googleConfig.sheets.spreadsheetId || '';
            
            const result = await this.sendToAppsScript('initializeSheets', { 
                spreadsheetId: spreadsheetId || undefined
            });

            Loading.hide();
            if (result.success) {
                Notification.success('???? ?????????? ???????? ?????????????? ??????????');
                return true;
            } else {
                Notification.error('?????? ?????????? ??????????????: ' + result.message);
                return false;
            }
        } catch (error) {
            Loading.hide();
            Notification.error('?????? ?????????? ??????????????: ' + error.message);
            return Promise.reject(error);
        }
    },

    /**
     * ???????????? ???????????????? ???? Google Sheets
     */
    async syncData(options = {}) {
        const {
            silent = false,
            showLoader = false,
            notifyOnSuccess = !silent,
            notifyOnError = !silent,
            includeUsersSheet = true
        } = options;

        if (!AppState.googleConfig.appsScript.enabled || !AppState.googleConfig.appsScript.scriptUrl) {
            if (!silent) {
                Utils.safeLog('Google Sheets غير مفعّل - سيتم استخدام البيانات المحلية فقط');
                Notification.warning('Google Sheets غير مفعّل. سيتم استخدام البيانات المحلية فقط.');
            }
            return false;
        }

        // إيقاف نظام عدم النشاط أثناء المزامنة
        let inactivityWasPaused = false;
        if (typeof InactivityManager !== 'undefined' && AppState.currentUser) {
            inactivityWasPaused = InactivityManager.isPaused;
            if (!inactivityWasPaused) {
                InactivityManager.pause('مزامنة البيانات مع Google Sheets');
            }
        }

        try {
            const shouldLog = AppState.debugMode && !silent;
            if (shouldLog) {
            Utils.safeLog('🔄 بدء مزامنة البيانات مع Google Sheets...');
            }

            if (showLoader && typeof Loading !== 'undefined') {
                Loading.show('جاري مزامنة البيانات مع Google Sheets...', 0);
            }

            const baseSheets = [
                'Users',
                'Incidents',
                'NearMiss',
                'PTW',
                'Training',
                'ClinicVisits',
                'Medications',
                'SickLeave',
                'Injuries',
                'ClinicInventory',
                'FireEquipment',
                'FireEquipmentAssets',
                'FireEquipmentInspections',
                'PeriodicInspectionCategories',
                'PeriodicInspectionRecords',
                'PeriodicInspectionSchedules',
                'PeriodicInspectionChecklists',
                'PPE',
                'ViolationTypes',
                'Violations',
                'Contractors',
                'ApprovedContractors',
                'ContractorEvaluations',
                'Employees',
                'BehaviorMonitoring',
                'ChemicalSafety',
                'DailyObservations',
                'ISODocuments',
                'ISOProcedures',
                'ISOForms',
                'SOPJHA',
                'RiskAssessments',
                'LegalDocuments',
                'HSEAudits',
                'HSENonConformities',
                'HSECorrectiveActions',
                'HSEObjectives',
                'HSERiskAssessments',
                'EnvironmentalAspects',
                'EnvironmentalMonitoring',
                'Sustainability',
                'CarbonFootprint',
                'WasteManagement',
                'EnergyEfficiency',
                'WaterManagement',
                'RecyclingPrograms',
                'EmergencyAlerts',
                'EmergencyPlans',
                'SafetyTeamMembers',
                'SafetyOrganizationalStructure',
                'SafetyJobDescriptions',
                'SafetyTeamKPIs',
                'SafetyTeamAttendance',
                'SafetyTeamLeaves',
                'SafetyTeamTasks',
                'SafetyBudgets',
                'SafetyBudgetTransactions',
                'SafetyPerformanceKPIs',
                'ActionTrackingRegister',
                'UserActivityLog'
            ];

            let sheets = baseSheets.slice();
            const sheetMapping = {
                'Users': 'users',
                'Incidents': 'incidents',
                'NearMiss': 'nearmiss',
                'PTW': 'ptw',
                'Training': 'training',
                'ClinicVisits': 'clinicVisits',
                'Medications': 'medications',
                'SickLeave': 'sickLeave',
                'Injuries': 'injuries',
                'ClinicInventory': 'clinicInventory',
                'FireEquipment': 'fireEquipment',
                'FireEquipmentAssets': 'fireEquipmentAssets',
                'FireEquipmentInspections': 'fireEquipmentInspections',
                'PeriodicInspectionCategories': 'periodicInspectionCategories',
                'PeriodicInspectionRecords': 'periodicInspectionRecords',
                'PeriodicInspectionSchedules': 'periodicInspectionSchedules',
                'PeriodicInspectionChecklists': 'periodicInspectionChecklists',
                'PPE': 'ppe',
                'ViolationTypes': 'violationTypes',
                'Violations': 'violations',
                'Contractors': 'contractors',
                'ApprovedContractors': 'approvedContractors',
                'ContractorEvaluations': 'contractorEvaluations',
                'Employees': 'employees',
                'BehaviorMonitoring': 'behaviorMonitoring',
                'ChemicalSafety': 'chemicalSafety',
                'DailyObservations': 'dailyObservations',
                'ISODocuments': 'isoDocuments',
                'ISOProcedures': 'isoProcedures',
                'ISOForms': 'isoForms',
                'SOPJHA': 'sopJHA',
                'RiskAssessments': 'riskAssessments',
                'LegalDocuments': 'legalDocuments',
                'HSEAudits': 'hseAudits',
                'HSENonConformities': 'hseNonConformities',
                'HSECorrectiveActions': 'hseCorrectiveActions',
                'HSEObjectives': 'hseObjectives',
                'HSERiskAssessments': 'hseRiskAssessments',
                'EnvironmentalAspects': 'environmentalAspects',
                'EnvironmentalMonitoring': 'environmentalMonitoring',
                'Sustainability': 'sustainability',
                'CarbonFootprint': 'carbonFootprint',
                'WasteManagement': 'wasteManagement',
                'EnergyEfficiency': 'energyEfficiency',
                'WaterManagement': 'waterManagement',
                'RecyclingPrograms': 'recyclingPrograms',
                'EmergencyAlerts': 'emergencyAlerts',
                'EmergencyPlans': 'emergencyPlans',
                'SafetyTeamMembers': 'safetyTeamMembers',
                'SafetyOrganizationalStructure': 'safetyOrganizationalStructure',
                'SafetyJobDescriptions': 'safetyJobDescriptions',
                'SafetyTeamKPIs': 'safetyTeamKPIs',
                'SafetyTeamAttendance': 'safetyTeamAttendance',
                'SafetyTeamLeaves': 'safetyTeamLeaves',
                'SafetyTeamTasks': 'safetyTeamTasks',
                'SafetyBudgets': 'safetyBudgets',
                'SafetyBudgetTransactions': 'safetyBudgetTransactions',
                'SafetyPerformanceKPIs': 'safetyPerformanceKPIs',
                'ActionTrackingRegister': 'actionTrackingRegister',
                'UserActivityLog': 'user_activity_log'
            };

            const moduleSheetsMap = {
                'dashboard': [],
                'users': ['Users'],
                'incidents': ['Incidents'],
                'nearmiss': ['NearMiss'],
                'ptw': ['PTW'],
                'training': ['Training'],
                'clinic': ['ClinicVisits', 'Medications', 'SickLeave', 'Injuries', 'ClinicInventory'],
                'fire-equipment': ['FireEquipment', 'FireEquipmentAssets', 'FireEquipmentInspections'],
                'periodic-inspections': ['PeriodicInspectionCategories', 'PeriodicInspectionRecords', 'PeriodicInspectionSchedules', 'PeriodicInspectionChecklists'],
                'ppe': ['PPE'],
                'violations': ['Violations', 'ViolationTypes'],
                'contractors': ['Contractors', 'ApprovedContractors', 'ContractorEvaluations'],
                'employees': ['Employees'],
                'behavior-monitoring': ['BehaviorMonitoring'],
                'chemical-safety': ['ChemicalSafety'],
                'daily-observations': ['DailyObservations'],
                'iso': ['ISODocuments', 'ISOProcedures', 'ISOForms', 'HSEAudits'],
                'sop-jha': ['SOPJHA'],
                'risk-assessment': ['RiskAssessments', 'HSERiskAssessments'],
                'legal-documents': ['LegalDocuments'],
                'sustainability': ['Sustainability', 'EnvironmentalAspects', 'EnvironmentalMonitoring', 'CarbonFootprint', 'WasteManagement', 'EnergyEfficiency', 'WaterManagement', 'RecyclingPrograms'],
                'emergency': ['EmergencyAlerts', 'EmergencyPlans'],
                'safety-budget': ['SafetyBudgets', 'SafetyBudgetTransactions'],
                'safety-performance-kpis': ['SafetyPerformanceKPIs', 'SafetyTeamKPIs'],
                'safety-health-management': ['SafetyTeamMembers', 'SafetyOrganizationalStructure', 'SafetyJobDescriptions', 'SafetyTeamKPIs', 'SafetyTeamAttendance', 'SafetyTeamLeaves', 'SafetyTeamTasks'],
                'action-tracking': ['ActionTrackingRegister', 'HSECorrectiveActions', 'HSENonConformities', 'HSEObjectives']
            };

            if (AppState.currentUser && AppState.currentUser.role !== 'admin') {
                const accessibleModules = Permissions.getAccessibleModules(true);
                const allowedSheets = new Set(includeUsersSheet ? ['Users'] : []);

                accessibleModules.forEach(module => {
                    const moduleSheets = moduleSheetsMap[module];
                    if (Array.isArray(moduleSheets)) {
                        moduleSheets.forEach(sheet => allowedSheets.add(sheet));
                    }
                });

                if (!Permissions.hasAccess('users') && !AppState.debugMode) {
                    allowedSheets.delete('Users');
                }

                sheets = sheets.filter(sheet => allowedSheets.has(sheet));

                if (sheets.length === 0 && includeUsersSheet) {
                    sheets.push('Users');
                }

                if (shouldLog) {
                    Utils.safeLog('Checking sheets:', sheets);
                }
            } else if (includeUsersSheet && !sheets.includes('Users')) {
                sheets.unshift('Users');
            }

            if (sheets.length === 0) {
                if (showLoader && typeof Loading !== 'undefined') {
                    Loading.hide();
                }
                if (shouldLog) {
                    Utils.safeLog('لا يوجد وراق لقراءة البيانات من Google Sheets');
                }
                return true;
            }

            // ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ·ط·آ¢ط¢آ­ط·آ·ط¢آ·ط·آ¢ط¢آ³ط·آ·ط¢آ¸ط·آ¸ط¢آ¹ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ  ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آ²ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ ط·آ·ط¢آ·ط·آ¢ط¢آ©: ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آ¹ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ·ط·آ¢ط¢آ¬ط·آ·ط¢آ·ط·آ¢ط¢آ© ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آ¬ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آ¹ط·آ·ط¢آ·ط·آ¢ط¢آ© (batch processing) ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آ¹ ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ·ط·آ¢ط¢آ¨ط·آ·ط¢آ·ط·آ¢ط¢آ¹ ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¹â€کط·آ·ط¢آ·ط·آ¢ط¢آ¯ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦
            // معالجة الأوراق بشكل متوازي (batch processing) لتحسين الأداء - زيادة حجم الدفعة لتقليل الوقت
            const BATCH_SIZE = 10; // زيادة من 5 إلى 10 لتقليل عدد الطلبات وتسريع المزامنة // ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آ²ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ ط·آ·ط¢آ·ط·آ¢ط¢آ© 5 ط·آ·ط¢آ·ط·آ¢ط¢آ¬ط·آ·ط¢آ·ط·آ¢ط¢آ¯ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع† ط·آ·ط¢آ¸ط·آ¸ط¢آ¾ط·آ·ط¢آ¸ط·آ¸ط¢آ¹ ط·آ·ط¢آ¸ط·آ¦أ¢â‚¬â„¢ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع† ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آ±ط·آ·ط¢آ·ط·آ¢ط¢آ© ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ·ط·آ¢ط¢آ³ط·آ·ط¢آ·ط·آ¢ط¢آ±ط·آ·ط¢آ¸ط·آ¸ط¢آ¹ط·آ·ط¢آ·ط·آ¢ط¢آ¹ ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ·ط·آ¢ط¢آ¹ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ¸ط·آ¸ط¢آ¹ط·آ·ط¢آ·ط·آ¢ط¢آ©
            const totalSheets = sheets.length;
            let syncedCount = 0;
            const failedSheets = [];
            const results = [];

            // معالجة الأوراق بشكل متوازي (batch processing) لتحسين الأداء
            for (let i = 0; i < sheets.length; i += BATCH_SIZE) {
                const batch = sheets.slice(i, i + BATCH_SIZE);
                const batchNumber = Math.floor(i / BATCH_SIZE) + 1;
                const totalBatches = Math.ceil(totalSheets / BATCH_SIZE);
                
                // تحديث شريط التقدم
                const progress = Math.round((i / totalSheets) * 100);
                if (showLoader && typeof Loading !== 'undefined') {
                    Loading.setProgress(progress, `جاري مزامنة البيانات... (${i + 1}/${totalSheets}) - الدفعة ${batchNumber}/${totalBatches}`);
                }
                
                // قراءة البيانات من الأوراق بشكل متوازي
                const batchResults = await Promise.allSettled(
                    batch.map(sheetName =>
                        this.readFromSheets(sheetName)
                            .then(data => ({ sheetName, data, success: true }))
                            .catch(error => ({ sheetName, error, success: false }))
                    )
                );
                
                // تحويل Promise.allSettled results إلى format موحد
                const normalizedBatchResults = batchResults.map((result, idx) => {
                    if (result.status === 'fulfilled') {
                        return result.value; // { sheetName, data, success: true } أو { sheetName, error, success: false }
                    } else {
                        // في حالة rejection، نعيد sheetName من batch
                        return {
                            sheetName: batch[idx],
                            error: result.reason?.message || result.reason || 'خطأ غير معروف',
                            success: false
                        };
                    }
                });
                
                results.push(...normalizedBatchResults);
                
                // تحديث شريط التقدم بعد اكتمال الدفعة
                const currentProgress = Math.round(((i + batch.length) / totalSheets) * 100);
                if (showLoader && typeof Loading !== 'undefined') {
                    Loading.setProgress(currentProgress, `جاري مزامنة البيانات... (${Math.min(i + batch.length, totalSheets)}/${totalSheets})`);
                }
            }

            // ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آ¹ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ·ط·آ¢ط¢آ¬ط·آ·ط¢آ·ط·آ¢ط¢آ© ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ·ط·آ¢ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آ¬
            results.forEach((result, index) => {
                // النتائج الآن في format موحد: { sheetName, data, error, success }
                const { sheetName, data, error } = result;
                const key = sheetMapping[sheetName];

                if (!key) {
                    if (shouldLog) {
                        Utils.safeWarn(`ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ·ط·آ¢ط¢آ§ ط·آ·ط¢آ¸ط·آ¸ط¢آ¹ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ·ط·آ¢ط¢آ¬ط·آ·ط¢آ·ط·آ¢ط¢آ¯ mapping ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ·ط·آ¢ط¢آ¬ط·آ·ط¢آ·ط·آ¢ط¢آ¯ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†: ${sheetName}`);
                    }
                    return;
                }

                if (error) {
                    failedSheets.push(sheetName);
                    Utils.safeWarn(`ط·آ·ط¢آ¸ط·آ¸ط¢آ¾ط·آ·ط¢آ·ط·آ¢ط¢آ´ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع† ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آ²ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ ط·آ·ط¢آ·ط·آ¢ط¢آ© ${sheetName}:`, error.message || error);
                    return;
                }

                if (Array.isArray(data)) {
                    AppState.appData[key] = data;
                    if (data.length > 0) {
                        syncedCount++;
                        if (shouldLog) {
                            Utils.safeLog(`ط·آ£ط¢آ¢ط·آ¥أ¢â‚¬إ“ط£آ¢أ¢â€ڑآ¬ط¢آ¦ ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آ²ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ ط·آ·ط¢آ·ط·آ¢ط¢آ© ${data.length} ط·آ·ط¢آ·ط·آ¢ط¢آ³ط·آ·ط¢آ·ط·آ¢ط¢آ¬ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع† ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ  ${sheetName}`);
                        }
                    } else if (shouldLog) {
                        Utils.safeLog(`ط·آ£ط¢آ¢ط·آ¥أ¢â‚¬إ“ط£آ¢أ¢â€ڑآ¬ط¢آ¦ ${sheetName} ط·آ·ط¢آ¸ط·آ¸ط¢آ¾ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ·ط·آ¢ط¢آ±ط·آ·ط¢آ·ط·آ·أ¢â‚¬ط› (ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ·ط·آ¢ط¢آ§ ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ·ط·آ¢ط¢آ¬ط·آ·ط¢آ·ط·آ¢ط¢آ¯ ط·آ·ط¢آ·ط·آ¢ط¢آ¨ط·آ·ط¢آ¸ط·آ¸ط¢آ¹ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ·ط·آ¹ط¢آ¾ ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آ²ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ ط·آ·ط¢آ·ط·آ¢ط¢آ©)`);
                    }
                } else {
                    AppState.appData[key] = [];
                    if (shouldLog) {
                        Utils.safeLog(`ط·آ£ط¢آ¢ط·آ¥أ¢â‚¬إ“ط£آ¢أ¢â€ڑآ¬ط¢آ¦ ${sheetName} ط·آ·ط¢آ¸ط·آ¸ط¢آ¾ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ·ط·آ¢ط¢آ±ط·آ·ط¢آ·ط·آ·أ¢â‚¬ط› - ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط·إ’ط·آ·ط¢آ¸ط·آ¸ط¢آ¹ط·آ·ط¢آ·ط·آ¢ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آ© ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آµط·آ·ط¢آ¸ط·آ¸ط¢آ¾ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ¸ط·آ¸ط¢آ¾ط·آ·ط¢آ·ط·آ¢ط¢آ©`);
                    }
                }
            });

            // حفظ البيانات في localStorage
            if (showLoader && typeof Loading !== 'undefined') {
                Loading.setProgress(95, 'جاري حفظ البيانات في التخزين المحلي...');
            }

            ViolationTypesManager.ensureInitialized();
            PeriodicInspectionStore.ensureInitialized();

            DataManager.save();

            // اكتمال المزامنة
            if (showLoader && typeof Loading !== 'undefined') {
                Loading.setProgress(100, 'اكتملت المزامنة بنجاح!');
                // إخفاء شريط التقدم بعد ثانية واحدة
                setTimeout(() => {
                    Loading.hide();
                }, 1000);
            } else if (showLoader && typeof Loading !== 'undefined') {
                Loading.hide();
            }

            const success = failedSheets.length === 0;

            if (success) {
                if (notifyOnSuccess && syncedCount > 0) {
                    Notification.success(`ط·آ·ط¹آ¾ط·آ¸أ¢â‚¬آ¦ ط·آ¸أ¢â‚¬آ¦ط·آ·ط¢آ²ط·آ·ط¢آ§ط·آ¸أ¢â‚¬آ¦ط·آ¸أ¢â‚¬آ ط·آ·ط¢آ© ${syncedCount} ط·آ·ط¢آ¬ط·آ·ط¢آ¯ط·آ¸ط«â€ ط·آ¸أ¢â‚¬â€چ ط·آ¸أ¢â‚¬آ¦ط·آ¸أ¢â‚¬آ  Google Sheets ط·آ·ط¢آ¨ط·آ¸أ¢â‚¬آ ط·آ·ط¢آ¬ط·آ·ط¢آ§ط·آ·ط¢آ­`);
                } else if (shouldLog) {
                    Utils.safeLog(`ط£آ¢ط¥â€œأ¢â‚¬آ¦ ط·آ·ط¢آ§ط·آ¸ط¦â€™ط·آ·ط¹آ¾ط·آ¸أ¢â‚¬آ¦ط·آ¸أ¢â‚¬â€چط·آ·ط¹آ¾ ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ¸أ¢â‚¬آ¦ط·آ·ط¢آ²ط·آ·ط¢آ§ط·آ¸أ¢â‚¬آ¦ط·آ¸أ¢â‚¬آ ط·آ·ط¢آ©: ${syncedCount} ط·آ·ط¢آ¬ط·آ·ط¢آ¯ط·آ·ط¢آ§ط·آ¸ط«â€ ط·آ¸أ¢â‚¬â€چ ط·آ·ط¹آ¾ط·آ¸أ¢â‚¬آ¦ ط·آ¸أ¢â‚¬آ¦ط·آ·ط¢آ²ط·آ·ط¢آ§ط·آ¸أ¢â‚¬آ¦ط·آ¸أ¢â‚¬آ ط·آ·ط¹آ¾ط·آ¸أ¢â‚¬طŒط·آ·ط¢آ§ ط·آ·ط¢آ¨ط·آ¸أ¢â‚¬آ ط·آ·ط¢آ¬ط·آ·ط¢آ§ط·آ·ط¢آ­`);
                }
            } else {
                if (notifyOnError) {
                    Notification.warning(`ط·آ¸ط¸آ¾ط·آ·ط¢آ´ط·آ¸أ¢â‚¬â€چ ط·آ¸أ¢â‚¬آ¦ط·آ·ط¢آ²ط·آ·ط¢آ§ط·آ¸أ¢â‚¬آ¦ط·آ¸أ¢â‚¬آ ط·آ·ط¢آ© ط·آ·ط¢آ¨ط·آ·ط¢آ¹ط·آ·ط¢آ¶ ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ·ط¢آ¬ط·آ·ط¢آ¯ط·آ·ط¢آ§ط·آ¸ط«â€ ط·آ¸أ¢â‚¬â€چ: ${failedSheets.join(', ')}`);
                }
                if (shouldLog) {
                    Utils.safeWarn('ط£آ¢ط¹â€کط¢آ ط£آ¯ط¢آ¸ط¹ث† ط·آ·ط¢آ¨ط·آ·ط¢آ¹ط·آ·ط¢آ¶ ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ·ط¢آ¬ط·آ·ط¢آ¯ط·آ·ط¢آ§ط·آ¸ط«â€ ط·آ¸أ¢â‚¬â€چ ط·آ¸ط¸آ¾ط·آ·ط¢آ´ط·آ¸أ¢â‚¬â€چط·آ·ط¹آ¾ ط·آ¸ط¸آ¾ط·آ¸ط¸آ¹ ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ¸أ¢â‚¬آ¦ط·آ·ط¢آ²ط·آ·ط¢آ§ط·آ¸أ¢â‚¬آ¦ط·آ¸أ¢â‚¬آ ط·آ·ط¢آ©:', failedSheets);
                }
            }

            // إعادة تشغيل نظام عدم النشاط بعد اكتمال المزامنة
            if (typeof InactivityManager !== 'undefined' && AppState.currentUser && !inactivityWasPaused) {
                InactivityManager.resume();
            }

            return success || syncedCount > 0;
        } catch (error) {
            if (showLoader && typeof Loading !== 'undefined') {
                Loading.hide();
            }
            
            // إعادة تشغيل نظام عدم النشاط حتى في حالة الخطأ
            if (typeof InactivityManager !== 'undefined' && AppState.currentUser && !inactivityWasPaused) {
                InactivityManager.resume();
            }
            
            // قمع الأخطاء المتوقعة (عندما يكون Google Apps Script غير مفعّل)
            const errorMsg = error.message || 'خطأ غير معروف';
            const isGoogleAppsScriptEnabled = AppState.googleConfig?.appsScript?.enabled && AppState.googleConfig?.appsScript?.scriptUrl;
            const isExpectedError = !isGoogleAppsScriptEnabled || 
                                   errorMsg.includes('معرف Google Sheets غير محدد') || 
                                   errorMsg.includes('Google Sheets غير مفعّل') ||
                                   (!isGoogleAppsScriptEnabled && (errorMsg.includes('Failed to fetch') || errorMsg.includes('NetworkError')));
            
            if (!isExpectedError) {
                Utils.safeError('❌ خطأ في مزامنة البيانات:', error);
            }
            
            if (notifyOnError && !isExpectedError) {
                Notification.error('خطأ في المزامنة مع Google Sheets: ' + error.message);
            }
            return false;
        }
    },

    /**
     * يتم حفظ البيانات إلى Google Sheets عند توفر الاتصال
     * @param {string} sheetName - اسم الورقة في Google Sheets
     * @param {Array|Object} data - البيانات المراد حفظها
     * @param {Object} options - خيارات الحفظ
     * @returns {Promise<Object>} نتيجة الحفظ
     */
    async autoSave(sheetName, data, options = {}) {
        const {
            retryCount = 3,
            silent = true,
            useQueue = false
        } = options;
        
        // التحقق من تفعيل Google Apps Script
        if (!AppState.googleConfig.appsScript.enabled || !AppState.googleConfig.appsScript.scriptUrl) {
            if (!silent) {
                Utils.safeWarn('Google Apps Script غير مفعّل - سيتم حفظ البيانات محلياً');
            }
            // إضافة البيانات إلى قائمة الانتظار للمزامنة
            if (typeof DataManager !== 'undefined' && DataManager.addToPendingSync) {
                DataManager.addToPendingSync(sheetName, data);
            }
            return { success: false, shouldDefer: true, message: 'Google Apps Script غير مفعّل' };
        }
        
        // التحقق من spreadsheetId
        const spreadsheetId = AppState.googleConfig.sheets?.spreadsheetId?.trim();
        if (!spreadsheetId || spreadsheetId === '' || spreadsheetId === 'YOUR_SPREADSHEET_ID_HERE') {
            if (!silent) {
                Utils.safeWarn('معرف Google Sheets غير محدد - سيتم حفظ البيانات محلياً');
            }
            if (typeof DataManager !== 'undefined' && DataManager.addToPendingSync) {
                DataManager.addToPendingSync(sheetName, data);
            }
            return { success: false, shouldDefer: true, message: 'معرف Google Sheets غير محدد' };
        }
        
        try {
            // محاولة الحفظ مع إعادة المحاولة
            let lastError = null;
            
            for (let attempt = 1; attempt <= retryCount; attempt++) {
                try {
                    const result = await this.sendRequest({
                        action: 'saveToSheet',
                        data: {
                            sheetName: sheetName,
                            data: data,
                            spreadsheetId: spreadsheetId
                        }
                    });
                    
                    if (result && result.success) {
                        // نجحت العملية - إزالة من قائمة الانتظار إن وجدت
                        if (typeof DataManager !== 'undefined' && DataManager.removeFromPendingSync) {
                            DataManager.removeFromPendingSync(sheetName);
                        }
                        
                        if (!silent) {
                            Utils.safeLog(`✅ تم حفظ ${sheetName} في Google Sheets بنجاح`);
                        }
                        
                        return { success: true, message: 'تم الحفظ بنجاح' };
                    } else {
                        lastError = result?.message || 'خطأ غير معروف';
                        
                        if (attempt < retryCount) {
                            // انتظار قبل إعادة المحاولة (exponential backoff)
                            const delay = Math.pow(2, attempt) * 500; // 500ms, 1s, 2s
                            await new Promise(resolve => setTimeout(resolve, delay));
                        }
                    }
                } catch (attemptError) {
                    lastError = attemptError;
                    
                    if (attempt < retryCount) {
                        const delay = Math.pow(2, attempt) * 500;
                        await new Promise(resolve => setTimeout(resolve, delay));
                    }
                }
            }
            
            // فشلت جميع المحاولات - إضافة إلى قائمة الانتظار
            if (typeof DataManager !== 'undefined' && DataManager.addToPendingSync) {
                DataManager.addToPendingSync(sheetName, data);
            }
            
            if (!silent) {
                Utils.safeWarn(`⚠️ فشل حفظ ${sheetName} بعد ${retryCount} محاولات - سيتم المحاولة لاحقاً`);
            }
            
            return { 
                success: false, 
                shouldDefer: true, 
                message: lastError?.message || lastError?.toString() || 'فشل الحفظ بعد المحاولات' 
            };
            
        } catch (error) {
            // في حالة الخطأ، إضافة إلى قائمة الانتظار
            if (typeof DataManager !== 'undefined' && DataManager.addToPendingSync) {
                DataManager.addToPendingSync(sheetName, data);
            }
            
            if (!silent) {
                Utils.safeError('❌ خطأ في autoSave:', error);
            }
            
            return { 
                success: false, 
                shouldDefer: true, 
                message: error.message || error.toString() 
            };
        }
    }
};

// Export to global window (for script tag loading)
if (typeof window !== 'undefined') {
    window.GoogleIntegration = GoogleIntegration;
}
