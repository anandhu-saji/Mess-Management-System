import { useEffect, useState } from 'react';
import {
    createMember,
    deleteMember,
    getMembers,
    restoreMember,
    toggleBlockMember,
    updateMember,
} from '../../api/messApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import '../../Styles/admin/ManageMembers.css';

const EMPTY_FORM = {
    name: '',
    email: '',
    room: '',
    mobile: '',
    pin: '',
    diet: 'Non-Veg',
    cycleStatus: 'Active',
    role: 'member',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatRoom(room) {
    if (!room) return null;
    return /^room\s+/i.test(room) ? room : `Room ${room}`;
}

function formatMobile(mobile = '') {
    const digits = mobile.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10) return mobile;
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}

function formatDate(isoString) {
    if (!isoString) return '—';
    return new Date(isoString).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

function ManageMembers({
    addModalOpen,
    onCloseAddModal,
    onTotalChange,
}) {
    const { user: currentUser } = useAuth();
    const [viewMode, setViewMode] = useState('active');
    const [members, setMembers] = useState([]);
    const [activeCount, setActiveCount] = useState(0);
    const [trashCount, setTrashCount] = useState(0);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [pageError, setPageError] = useState('');
    const [pageInfo, setPageInfo] = useState('');

    const [editingMember, setEditingMember] = useState(null);
    const [removingMember, setRemovingMember] = useState(null);
    const [busyMemberId, setBusyMemberId] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const loadMembers = async (mode = viewMode) => {
        try {
            setLoading(true);
            setPageError('');
            const data = await getMembers('', mode === 'trash');
            setMembers(data.members || []);
            const nextActive = data.activeCount ?? data.total ?? 0;
            const nextTrash = data.trashCount ?? 0;
            setActiveCount(nextActive);
            setTrashCount(nextTrash);
            onTotalChange?.(nextActive);
        } catch (err) {
            setPageError(
                err?.response?.data?.message || 'Failed to load members.'
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadMembers(viewMode);
    }, [viewMode]);

    useEffect(() => {
        if (addModalOpen) {
            setEditingMember(null);
            setForm(EMPTY_FORM);
            setFormError('');
        }
    }, [addModalOpen]);

    const openEditModal = (member) => {
        setEditingMember(member);
        setForm({
            name: member.name || '',
            email: member.email || '',
            room: member.room || '',
            mobile: member.mobile || '',
            pin: '',
            diet: member.diet || 'Non-Veg',
            cycleStatus: member.cycleStatus || 'Active',
            role: member.role || 'member',
        });
        setFormError('');
    };

    const closeFormModal = () => {
        setEditingMember(null);
        setFormError('');
        onCloseAddModal?.();
    };

    const handleFormChange = (field, value) => {
        setFormError('');
        setForm((prev) => ({ ...prev, [field]: value }));
    };

    const handleSaveMember = async (e) => {
        e.preventDefault();
        setFormError('');
        setPageInfo('');

        const cleanName = form.name.trim();
        const cleanEmail = form.email.trim().toLowerCase();
        const rawMobile = form.mobile.trim();
        const cleanMobile = rawMobile.replace(/\D/g, '').slice(-10);
        const cleanPin = form.pin.trim();

        if (!cleanName) {
            setFormError('Please enter the member name.');
            return;
        }
        if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
            setFormError('Please enter a valid mail ID.');
            return;
        }
        if (rawMobile && cleanMobile.length !== 10) {
            setFormError('Mobile number must be 10 digits.');
            return;
        }
        if (!editingMember && !/^\d{4}$/.test(cleanPin)) {
            setFormError('Please enter a 4-digit PIN for the new member.');
            return;
        }
        if (editingMember && cleanPin && !/^\d{4}$/.test(cleanPin)) {
            setFormError('New PIN must be exactly 4 digits.');
            return;
        }

        const payload = {
            name: cleanName,
            email: cleanEmail,
            room: form.room.trim(),
            mobile: rawMobile ? cleanMobile : '',
            diet: form.diet,
            cycleStatus: form.cycleStatus,
            role: form.role,
        };
        if (cleanPin) {
            payload.pin = cleanPin;
        }

        try {
            setSubmitting(true);
            if (editingMember) {
                const data = await updateMember(editingMember._id, payload);
                setMembers((prev) =>
                    prev.map((m) =>
                        m._id === editingMember._id ? data.member : m
                    )
                );
                setPageInfo(`Updated ${data.member.name}.`);
            } else {
                const data = await createMember(payload);
                if (viewMode !== 'active') {
                    setViewMode('active');
                } else {
                    setMembers((prev) => [...prev, data.member]);
                }
                setActiveCount((prev) => {
                    const next = prev + 1;
                    onTotalChange?.(next);
                    return next;
                });
                setPageInfo(`Added ${data.member.name}.`);
            }
            closeFormModal();
        } catch (err) {
            setFormError(
                err?.response?.data?.message ||
                    'Could not save member. Please try again.'
            );
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleBlock = async (member) => {
        const nextBlocked = !(member.isBlocked || member.isTempLocked);
        try {
            setBusyMemberId(member._id);
            setPageError('');
            setPageInfo('');
            const data = await toggleBlockMember(member._id, nextBlocked);
            setMembers((prev) =>
                prev.map((m) => (m._id === member._id ? data.member : m))
            );
            setPageInfo(data.message);
        } catch (err) {
            setPageError(
                err?.response?.data?.message ||
                    'Failed to update block status.'
            );
        } finally {
            setBusyMemberId(null);
        }
    };

    const handleConfirmRemove = async () => {
        if (!removingMember) return;
        try {
            setSubmitting(true);
            setPageError('');
            setPageInfo('');
            const data = await deleteMember(removingMember._id);
            setMembers((prev) =>
                prev.filter((m) => m._id !== removingMember._id)
            );
            setActiveCount((prev) => {
                const next = Math.max(0, prev - 1);
                onTotalChange?.(next);
                return next;
            });
            setTrashCount((prev) => prev + 1);
            setPageInfo(data.message || 'Member moved to Trash Bin.');
            setRemovingMember(null);
        } catch (err) {
            setPageError(
                err?.response?.data?.message || 'Failed to move member to Trash.'
            );
            setRemovingMember(null);
        } finally {
            setSubmitting(false);
        }
    };

    const handleRestore = async (member) => {
        try {
            setBusyMemberId(member._id);
            setPageError('');
            setPageInfo('');
            const data = await restoreMember(member._id);
            setMembers((prev) => prev.filter((m) => m._id !== member._id));
            setTrashCount((prev) => Math.max(0, prev - 1));
            setActiveCount((prev) => {
                const next = prev + 1;
                onTotalChange?.(next);
                return next;
            });
            setPageInfo(data.message || 'Member restored from Trash Bin.');
        } catch (err) {
            setPageError(
                err?.response?.data?.message || 'Failed to restore member.'
            );
        } finally {
            setBusyMemberId(null);
        }
    };

    const normalizedQuery = search.trim().toLowerCase();
    const filteredMembers = members.filter((member) => {
        if (!normalizedQuery) return true;
        const roomLabel = (formatRoom(member.room) || '').toLowerCase();
        return (
            (member.name || '').toLowerCase().includes(normalizedQuery) ||
            (member.email || '').toLowerCase().includes(normalizedQuery) ||
            roomLabel.includes(normalizedQuery) ||
            (member.mobile || '').includes(
                normalizedQuery.replace(/\D/g, '') || normalizedQuery
            )
        );
    });

    const isFormModalOpen = Boolean(addModalOpen || editingMember);

    return (
        <>
            <section className="members-card">
                <div className="members-toolbar">
                    <div className="members-search-box">
                        <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <circle cx="11" cy="11" r="8" />
                            <path d="m21 21-4.3-4.3" />
                        </svg>
                        <input
                            type="text"
                            className="members-search-input"
                            placeholder="Search by name, mail, room, or phone..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    <div className="members-view-tabs" role="tablist">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={viewMode === 'active'}
                            className={`members-view-tab ${
                                viewMode === 'active' ? 'active' : ''
                            }`}
                            onClick={() => setViewMode('active')}
                        >
                            <span>Members</span>
                            <span className="members-tab-count">
                                {activeCount}
                            </span>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={viewMode === 'trash'}
                            className={`members-view-tab ${
                                viewMode === 'trash' ? 'active' : ''
                            }`}
                            onClick={() => setViewMode('trash')}
                        >
                            <svg
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <path d="M3 6h18" />
                                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                            </svg>
                            <span>Trash Bin</span>
                            <span className="members-tab-count members-tab-count--trash">
                                {trashCount}
                            </span>
                        </button>
                    </div>
                </div>

                {pageError && (
                    <div className="members-error-banner" role="alert">
                        {pageError}
                    </div>
                )}

                {pageInfo && (
                    <div className="members-info-banner" role="status">
                        {pageInfo}
                    </div>
                )}

                {loading ? (
                    <div className="members-state-box">
                        {viewMode === 'trash'
                            ? 'Loading Trash Bin...'
                            : 'Loading members...'}
                    </div>
                ) : filteredMembers.length === 0 ? (
                    <div className="members-state-box">
                        {search
                            ? 'No members match your search.'
                            : viewMode === 'trash'
                              ? 'Trash Bin is empty.'
                              : 'No members found. Click "Add Member" to add one.'}
                    </div>
                ) : (
                    <div className="members-table-wrap">
                        <table className="members-table">
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Room</th>
                                    <th>Mobile Number</th>
                                    <th>Diet</th>
                                    <th>
                                        {viewMode === 'trash'
                                            ? 'Removed On'
                                            : 'Cycle Status'}
                                    </th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredMembers.map((member) => {
                                    const isSelf =
                                        String(member._id) ===
                                        String(currentUser?._id);
                                    const formattedRoom = formatRoom(member.room);
                                    const isRestricted =
                                        member.isBlocked || member.isTempLocked;
                                    const isBusy = busyMemberId === member._id;

                                    return (
                                        <tr
                                            key={member._id}
                                            className={
                                                member.isBlocked
                                                    ? 'member-row--blocked'
                                                    : ''
                                            }
                                        >
                                            <td>
                                                <div className="member-name-wrap">
                                                    <div className="member-name-cell">
                                                        <span>{member.name}</span>
                                                        {member.role ===
                                                            'admin' && (
                                                            <span className="member-role-tag">
                                                                Admin
                                                            </span>
                                                        )}
                                                        {member.isBlocked && (
                                                            <span className="member-blocked-tag">
                                                                Blocked
                                                            </span>
                                                        )}
                                                        {!member.isBlocked &&
                                                            member.isTempLocked && (
                                                                <span className="member-locked-tag">
                                                                    5-Attempt Locked
                                                                </span>
                                                            )}
                                                    </div>
                                                    {member.email && (
                                                        <span className="member-email-sub">
                                                            {member.email}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td>
                                                {formattedRoom ? (
                                                    formattedRoom
                                                ) : (
                                                    <span className="member-room-empty">
                                                        Not set
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                {member.mobile ? (
                                                    formatMobile(member.mobile)
                                                ) : (
                                                    <span className="member-room-empty">
                                                        Not set
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                <span className="diet-badge">
                                                    {member.diet || 'Non-Veg'}
                                                </span>
                                            </td>
                                            <td>
                                                {viewMode === 'trash' ? (
                                                    formatDate(member.deletedAt)
                                                ) : (
                                                    <span
                                                        className={`cycle-badge ${
                                                            member.cycleStatus ===
                                                            'Due'
                                                                ? 'cycle-badge--due'
                                                                : 'cycle-badge--active'
                                                        }`}
                                                    >
                                                        {member.cycleStatus ||
                                                            'Active'}
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                {viewMode === 'trash' ? (
                                                    <div className="member-actions">
                                                        <button
                                                            type="button"
                                                            className="member-action-btn member-action-btn--restore"
                                                            disabled={isBusy}
                                                            onClick={() =>
                                                                handleRestore(
                                                                    member
                                                                )
                                                            }
                                                        >
                                                            {isBusy
                                                                ? 'Restoring...'
                                                                : 'Restore'}
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <div className="member-actions">
                                                        <button
                                                            type="button"
                                                            className="member-action-btn member-action-btn--edit"
                                                            onClick={() =>
                                                                openEditModal(
                                                                    member
                                                                )
                                                            }
                                                        >
                                                            Edit
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className={`member-action-btn ${
                                                                isRestricted
                                                                    ? 'member-action-btn--unblock'
                                                                    : 'member-action-btn--block'
                                                            }`}
                                                            disabled={
                                                                isSelf || isBusy
                                                            }
                                                            title={
                                                                isSelf
                                                                    ? 'Cannot block your active admin account'
                                                                    : isRestricted
                                                                      ? 'Unblock member'
                                                                      : 'Block member'
                                                            }
                                                            onClick={() =>
                                                                handleToggleBlock(
                                                                    member
                                                                )
                                                            }
                                                        >
                                                            {isBusy
                                                                ? '...'
                                                                : isRestricted
                                                                  ? 'Unblock'
                                                                  : 'Block'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="member-action-btn member-action-btn--remove"
                                                            disabled={isSelf}
                                                            title={
                                                                isSelf
                                                                    ? 'Cannot move your active admin account to Trash'
                                                                    : 'Move to Trash Bin'
                                                            }
                                                            onClick={() =>
                                                                setRemovingMember(
                                                                    member
                                                                )
                                                            }
                                                        >
                                                            Remove
                                                        </button>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {isFormModalOpen && (
                <div className="modal-backdrop" onClick={closeFormModal}>
                    <div
                        className="modal-card"
                        onClick={(e) => e.stopPropagation()}
                        role="dialog"
                        aria-modal="true"
                        aria-label={
                            editingMember ? 'Edit Member' : 'Add Member'
                        }
                    >
                        <div className="modal-header">
                            <h3 className="modal-title">
                                {editingMember ? 'Edit Member' : 'Add New Member'}
                            </h3>
                            <button
                                type="button"
                                className="modal-close-btn"
                                onClick={closeFormModal}
                                aria-label="Close"
                            >
                                &times;
                            </button>
                        </div>

                        <form className="member-form" onSubmit={handleSaveMember}>
                            <div className="member-form-row">
                                <div className="member-form-field">
                                    <label
                                        className="member-form-label"
                                        htmlFor="member-name"
                                    >
                                        Full Name
                                    </label>
                                    <input
                                        id="member-name"
                                        type="text"
                                        className="member-form-input"
                                        placeholder="e.g. Rahul S."
                                        value={form.name}
                                        onChange={(e) =>
                                            handleFormChange(
                                                'name',
                                                e.target.value
                                            )
                                        }
                                    />
                                </div>

                                <div className="member-form-field">
                                    <label
                                        className="member-form-label"
                                        htmlFor="member-email"
                                    >
                                        Mail ID
                                    </label>
                                    <input
                                        id="member-email"
                                        type="email"
                                        className="member-form-input"
                                        placeholder="e.g. rahul@gmail.com"
                                        value={form.email}
                                        onChange={(e) =>
                                            handleFormChange(
                                                'email',
                                                e.target.value
                                            )
                                        }
                                    />
                                </div>
                            </div>

                            <div className="member-form-row">
                                <div className="member-form-field">
                                    <label
                                        className="member-form-label"
                                        htmlFor="member-room"
                                    >
                                        Room
                                    </label>
                                    <input
                                        id="member-room"
                                        type="text"
                                        className="member-form-input"
                                        placeholder="e.g. Room 101"
                                        value={form.room}
                                        onChange={(e) =>
                                            handleFormChange(
                                                'room',
                                                e.target.value
                                            )
                                        }
                                    />
                                </div>

                                <div className="member-form-field">
                                    <label
                                        className="member-form-label"
                                        htmlFor="member-mobile"
                                    >
                                        Mobile Number (Optional)
                                    </label>
                                    <input
                                        id="member-mobile"
                                        type="tel"
                                        className="member-form-input"
                                        placeholder="10-digit number"
                                        value={form.mobile}
                                        onChange={(e) =>
                                            handleFormChange(
                                                'mobile',
                                                e.target.value
                                            )
                                        }
                                    />
                                </div>
                            </div>

                            <div className="member-form-row">
                                <div className="member-form-field">
                                    <label
                                        className="member-form-label"
                                        htmlFor="member-pin"
                                    >
                                        {editingMember
                                            ? 'Reset 4-Digit PIN (Optional)'
                                            : '4-Digit PIN'}
                                    </label>
                                    <input
                                        id="member-pin"
                                        type="password"
                                        inputMode="numeric"
                                        maxLength={4}
                                        className="member-form-input"
                                        placeholder={
                                            editingMember
                                                ? 'Leave blank to keep'
                                                : 'e.g. 1234'
                                        }
                                        value={form.pin}
                                        onChange={(e) =>
                                            handleFormChange(
                                                'pin',
                                                e.target.value.replace(/\D/g, '')
                                            )
                                        }
                                    />
                                </div>

                                <div className="member-form-field">
                                    <label
                                        className="member-form-label"
                                        htmlFor="member-diet"
                                    >
                                        Diet Preference
                                    </label>
                                    <select
                                        id="member-diet"
                                        className="member-form-select"
                                        value={form.diet}
                                        onChange={(e) =>
                                            handleFormChange(
                                                'diet',
                                                e.target.value
                                            )
                                        }
                                    >
                                        <option value="Non-Veg">Non-Veg</option>
                                        <option value="Veg">Veg</option>
                                        <option value="Eggetarian">
                                            Eggetarian
                                        </option>
                                    </select>
                                </div>
                            </div>

                            <div className="member-form-row">
                                <div className="member-form-field">
                                    <label
                                        className="member-form-label"
                                        htmlFor="member-cycle"
                                    >
                                        Cycle Status
                                    </label>
                                    <select
                                        id="member-cycle"
                                        className="member-form-select"
                                        value={form.cycleStatus}
                                        onChange={(e) =>
                                            handleFormChange(
                                                'cycleStatus',
                                                e.target.value
                                            )
                                        }
                                    >
                                        <option value="Active">Active</option>
                                        <option value="Due">Due</option>
                                    </select>
                                </div>

                                <div className="member-form-field">
                                    <label
                                        className="member-form-label"
                                        htmlFor="member-role"
                                    >
                                        Role
                                    </label>
                                    <select
                                        id="member-role"
                                        className="member-form-select"
                                        value={form.role}
                                        onChange={(e) =>
                                            handleFormChange(
                                                'role',
                                                e.target.value
                                            )
                                        }
                                    >
                                        <option value="member">Member</option>
                                        <option value="admin">Admin</option>
                                    </select>
                                </div>
                            </div>

                            {formError && (
                                <div className="members-error-banner" role="alert">
                                    {formError}
                                </div>
                            )}

                            <div className="member-modal-footer">
                                <button
                                    type="button"
                                    className="member-btn-secondary"
                                    onClick={closeFormModal}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="member-btn-primary"
                                    disabled={submitting}
                                >
                                    {submitting
                                        ? 'Saving...'
                                        : editingMember
                                          ? 'Save Changes'
                                          : 'Add Member'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {removingMember && (
                <div
                    className="modal-backdrop"
                    onClick={() => setRemovingMember(null)}
                >
                    <div
                        className="modal-card"
                        onClick={(e) => e.stopPropagation()}
                        role="dialog"
                        aria-modal="true"
                        aria-label="Move Member to Trash Bin"
                    >
                        <div className="modal-header">
                            <h3 className="modal-title">Move to Trash Bin</h3>
                            <button
                                type="button"
                                className="modal-close-btn"
                                onClick={() => setRemovingMember(null)}
                                aria-label="Close"
                            >
                                &times;
                            </button>
                        </div>

                        <p className="admin-card-subtitle">
                            Move <strong>{removingMember.name}</strong> (
                            {removingMember.email ||
                                formatMobile(removingMember.mobile)}
                            ) to the Trash Bin? Their data stays saved in the
                            database and you can restore them anytime.
                        </p>

                        <div
                            className="member-modal-footer"
                            style={{ marginTop: 18 }}
                        >
                            <button
                                type="button"
                                className="member-btn-secondary"
                                onClick={() => setRemovingMember(null)}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="member-btn-danger"
                                disabled={submitting}
                                onClick={handleConfirmRemove}
                            >
                                {submitting ? 'Moving...' : 'Move to Trash'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

export default ManageMembers;
