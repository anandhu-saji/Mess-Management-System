import { useEffect, useState } from 'react';
import {
    createMember,
    deleteMember,
    getMembers,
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

function ManageMembers({
    addModalOpen,
    onCloseAddModal,
    onTotalChange,
}) {
    const { user: currentUser } = useAuth();
    const [members, setMembers] = useState([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [pageError, setPageError] = useState('');

    const [editingMember, setEditingMember] = useState(null);
    const [removingMember, setRemovingMember] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const loadMembers = async () => {
        try {
            setLoading(true);
            setPageError('');
            const data = await getMembers();
            setMembers(data.members || []);
            onTotalChange?.(data.total ?? (data.members?.length || 0));
        } catch (err) {
            setPageError(
                err?.response?.data?.message || 'Failed to load members.'
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadMembers();
    }, []);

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
            } else {
                const data = await createMember(payload);
                setMembers((prev) => {
                    const updated = [...prev, data.member];
                    onTotalChange?.(updated.length);
                    return updated;
                });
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

    const handleConfirmRemove = async () => {
        if (!removingMember) return;
        try {
            setSubmitting(true);
            setPageError('');
            await deleteMember(removingMember._id);
            setMembers((prev) => {
                const updated = prev.filter(
                    (m) => m._id !== removingMember._id
                );
                onTotalChange?.(updated.length);
                return updated;
            });
            setRemovingMember(null);
        } catch (err) {
            setPageError(
                err?.response?.data?.message || 'Failed to remove member.'
            );
            setRemovingMember(null);
        } finally {
            setSubmitting(false);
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
            (member.mobile || '').includes(normalizedQuery.replace(/\D/g, '') || normalizedQuery)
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
                </div>

                {pageError && (
                    <div className="members-error-banner" role="alert">
                        {pageError}
                    </div>
                )}

                {loading ? (
                    <div className="members-state-box">Loading members...</div>
                ) : filteredMembers.length === 0 ? (
                    <div className="members-state-box">
                        {search
                            ? 'No members match your search.'
                            : 'No members found. Click "+ Add Member" to add one.'}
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
                                    <th>Cycle Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredMembers.map((member) => {
                                    const isSelf =
                                        String(member._id) ===
                                        String(currentUser?._id);
                                    const formattedRoom = formatRoom(member.room);

                                    return (
                                        <tr key={member._id}>
                                            <td>
                                                <div className="member-name-wrap">
                                                    <div className="member-name-cell">
                                                        <span>{member.name}</span>
                                                        {member.role === 'admin' && (
                                                            <span className="member-role-tag">
                                                                Admin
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
                                                <span
                                                    className={`cycle-badge ${
                                                        member.cycleStatus === 'Due'
                                                            ? 'cycle-badge--due'
                                                            : 'cycle-badge--active'
                                                    }`}
                                                >
                                                    {member.cycleStatus || 'Active'}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="member-actions">
                                                    <button
                                                        type="button"
                                                        className="member-action-btn member-action-btn--edit"
                                                        onClick={() =>
                                                            openEditModal(member)
                                                        }
                                                    >
                                                        Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="member-action-btn member-action-btn--remove"
                                                        disabled={isSelf}
                                                        title={
                                                            isSelf
                                                                ? 'Cannot remove your active admin account'
                                                                : 'Remove member'
                                                        }
                                                        onClick={() =>
                                                            setRemovingMember(member)
                                                        }
                                                    >
                                                        Remove
                                                    </button>
                                                </div>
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
                        aria-label="Confirm Remove Member"
                    >
                        <div className="modal-header">
                            <h3 className="modal-title">Remove Member</h3>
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
                            Are you sure you want to remove{' '}
                            <strong>{removingMember.name}</strong> (
                            {removingMember.email ||
                                formatMobile(removingMember.mobile)}
                            )? They will no longer be able to sign in.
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
                                {submitting ? 'Removing...' : 'Remove'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

export default ManageMembers;
