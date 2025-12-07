/**
 * Approval Circuits Service
 * Handles approval workflow circuits and user management
 */

const ApprovalCircuits = {
    _ensureStore() {
        if (!AppState.companySettings) {
            AppState.companySettings = {};
        }
        if (!AppState.companySettings.approvalCircuits || typeof AppState.companySettings.approvalCircuits !== 'object') {
            AppState.companySettings.approvalCircuits = {};
        }
        return AppState.companySettings.approvalCircuits;
    },

    _normalizeOwnerKey(ownerId) {
        if (!ownerId || ownerId === '__default__') {
            return '__default__';
        }
        return String(ownerId);
    },

    getAll() {
        return this._ensureStore();
    },

    getCircuit(ownerId) {
        const circuits = this.getAll();
        const key = this._normalizeOwnerKey(ownerId);
        return circuits[key] || null;
    },

    getCircuitForUser(userId) {
        const circuits = this.getAll();
        const key = this._normalizeOwnerKey(userId);
        if (key !== '__default__' && circuits[key]) {
            return circuits[key];
        }
        return circuits.__default__ || null;
    },

    listOwners() {
        const circuits = this.getAll();
        return Object.keys(circuits);
    },

    createEmptyCircuit(ownerId = '__default__') {
        return {
            id: Utils.generateId('CIR'),
            ownerId: this._normalizeOwnerKey(ownerId),
            name: ownerId === '__default__' ? 'الدائرة الافتراضية العامة' : '',
            steps: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
    },

    saveCircuit(circuit) {
        if (!circuit || !circuit.ownerId) return;
        const circuits = this.getAll();
        const key = this._normalizeOwnerKey(circuit.ownerId);
        circuits[key] = Object.assign({}, circuit, {
            ownerId: key,
            updatedAt: new Date().toISOString()
        });
        DataManager.saveCompanySettings();
        DataManager.save();
    },

    deleteCircuit(ownerId) {
        const circuits = this.getAll();
        const key = this._normalizeOwnerKey(ownerId);
        if (circuits[key]) {
            delete circuits[key];
            DataManager.saveCompanySettings();
            DataManager.save();
        }
    },

    getUsersList() {
        const users = Array.isArray(AppState.appData.users) ? [...AppState.appData.users] : [];
        return users.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar', { sensitivity: 'base' }));
    },

    getUserById(userId) {
        if (!userId) return null;
        const users = Array.isArray(AppState.appData.users) ? AppState.appData.users : [];
        return users.find(user => user && (user.id === userId || user.email === userId));
    },

    toCandidate(user) {
        if (!user) return null;
        return {
            id: user.id || user.email || '',
            name: user.name || user.fullName || user.displayName || user.email || '',
            email: user.email || '',
            role: user.role || ''
        };
    },

    buildUserSnapshot(user) {
        if (!user) return null;
        return {
            id: user.id || '',
            name: user.name || user.fullName || user.displayName || '',
            email: user.email || '',
            role: user.role || ''
        };
    },

    _createApprovalFromStep(step, order = 0, ownerId = '__default__') {
        const userIds = Array.isArray(step?.userIds) ? step.userIds.filter(Boolean) : [];
        const candidates = userIds
            .map(id => this.toCandidate(this.getUserById(id)))
            .filter(Boolean);

        const singleCandidate = candidates.length === 1 ? candidates[0] : null;

        return {
            role: step?.name || step?.role || '',
            required: step?.required !== false,
            status: 'pending',
            order,
            approverId: singleCandidate?.id || '',
            approver: singleCandidate?.name || '',
            approverEmail: singleCandidate?.email || '',
            candidates,
            history: [],
            assignedAt: singleCandidate ? new Date().toISOString() : '',
            assignedBy: null,
            isSafetyOfficer: step?.isSafetyOfficer === true,
            circuitOwnerId: ownerId
        };
    },

    enrichApprovals(approvals = [], ownerId = '__default__') {
        return approvals.map((approval, index) => this._attachMetadataToApproval(approval, index, ownerId));
    },

    _attachMetadataToApproval(approval, order = 0, ownerId = '__default__') {
        const normalized = Object.assign({}, approval);
        normalized.order = typeof normalized.order === 'number' ? normalized.order : order;
        normalized.status = normalized.status || (normalized.approved ? 'approved' : normalized.rejected ? 'rejected' : 'pending');
        normalized.required = normalized.required !== false;
        normalized.circuitOwnerId = normalized.circuitOwnerId || ownerId;

        if (Array.isArray(normalized.candidates)) {
            normalized.candidates = normalized.candidates
                .map(candidate => {
                    if (!candidate) return null;
                    if (candidate.id && candidate.name && candidate.email !== undefined) {
                        return candidate;
                    }
                    return this.toCandidate(this.getUserById(candidate.id || candidate));
                })
                .filter(Boolean);
        } else {
            normalized.candidates = [];
        }

        if (normalized.approverId && !normalized.approver) {
            const user = this.getUserById(normalized.approverId);
            if (user) {
                normalized.approver = user.name || '';
                normalized.approverEmail = user.email || '';
            }
        }

        if (!normalized.approverId && normalized.approverEmail) {
            const candidate = normalized.candidates.find(c => c.email && c.email.toLowerCase() === normalized.approverEmail.toLowerCase());
            if (candidate) {
                normalized.approverId = candidate.id;
            }
        }

        normalized.history = Array.isArray(normalized.history) ? normalized.history : [];
        normalized.assignedAt = normalized.assignedAt || '';
        normalized.assignedBy = normalized.assignedBy || null;

        return normalized;
    },

    generateApprovalsForUser(userId) {
        const circuit = this.getCircuitForUser(userId);
        if (!circuit || !Array.isArray(circuit.steps) || circuit.steps.length === 0) {
            if (typeof PTW !== 'undefined' && PTW.getDefaultApprovals) {
                return {
                    approvals: this.enrichApprovals(PTW.getDefaultApprovals(), '__default__'),
                    circuitOwnerId: '__default__',
                    circuitName: 'الدائرة الافتراضية العامة'
                };
            }
            return { approvals: [], circuitOwnerId: '__default__', circuitName: 'الدائرة الافتراضية العامة' };
        }

        const steps = [...circuit.steps].sort((a, b) => (a.order || 0) - (b.order || 0));
        const approvals = steps.map((step, index) => this._attachMetadataToApproval(
            this._createApprovalFromStep(step, index, circuit.ownerId || '__default__'),
            index,
            circuit.ownerId || '__default__'
        ));

        return {
            approvals,
            circuitOwnerId: circuit.ownerId || '__default__',
            circuitName: circuit.name || ''
        };
    },

    buildHistoryEntry(action, details = {}) {
        return Object.assign({
            id: Utils.generateId('APRLOG'),
            action,
            timestamp: new Date().toISOString()
        }, details);
    }
};

// Export to global window (for script tag loading)
if (typeof window !== 'undefined') {
    window.ApprovalCircuits = ApprovalCircuits;
}

