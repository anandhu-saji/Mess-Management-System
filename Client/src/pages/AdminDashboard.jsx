import { useEffect, useState } from 'react';
import { getMembers } from '../api/messApi.js';
import ManageMembers from '../components/admin/ManageMembers.jsx';
import NealTriggerPanel from '../components/admin/NealTriggerPanel.jsx';
import Navbar from '../components/common/Navbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import '../Styles/pages/AdminDashboard.css';

const ADMIN_NAV_ITEMS = [
    {
        id: 'home',
        label: 'Home',
        icon: (
            <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
        ),
    },
    {
        id: 'attendance',
        label: 'Attendance',
        icon: (
            <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
                <line x1="16" x2="16" y1="2" y2="6" />
                <line x1="8" x2="8" y1="2" y2="6" />
                <line x1="3" x2="21" y1="10" y2="10" />
            </svg>
        ),
    },
    {
        id: 'members',
        label: 'Manage Members',
        icon: (
            <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
        ),
    },
    {
        id: 'payment',
        label: 'Payment',
        icon: (
            <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <rect width="20" height="14" x="2" y="5" rx="2" />
                <line x1="2" x2="22" y1="10" y2="10" />
            </svg>
        ),
    },
    {
        id: 'profile',
        label: 'Profile',
        icon: (
            <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
            </svg>
        ),
    },
];

const INITIAL_CUT_REQUESTS = [
    { id: 1, name: 'Arjun M.', room: 'Room 104', meals: 'Lunch, Dinner' },
    { id: 2, name: 'Rahul S.', room: 'Room 203', meals: 'Breakfast, Lunch' },
    { id: 3, name: 'Nikhil P.', room: 'Room 112', meals: 'Dinner' },
];

const PENDING_RENEWALS = [
    { id: 1, name: 'Vishnu K.', room: 'Room 108', due: 3000 },
    { id: 2, name: 'Vivek V.', room: 'Room 210', due: 3000 },
];

function AdminDashboard() {
    const { user, logout } = useAuth();
    const [activeTab, setActiveTab] = useState('home');
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [showCutModal, setShowCutModal] = useState(false);
    const [cutRequests, setCutRequests] = useState(INITIAL_CUT_REQUESTS);
    const [memberTotal, setMemberTotal] = useState(0);
    const [addMemberOpen, setAddMemberOpen] = useState(false);

    useEffect(() => {
        const fetchMemberCount = async () => {
            try {
                const data = await getMembers();
                setMemberTotal(data.total ?? (data.members?.length || 0));
            } catch {
                // Keep 0 if request fails
            }
        };
        fetchMemberCount();
    }, []);

    const formattedDate = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });

    const handleCutDecision = (id) => {
        setCutRequests((prev) => prev.filter((item) => item.id !== id));
    };

    const pageTitleMap = {
        home: 'Admin Dashboard',
        attendance: 'Attendance',
        members: 'Manage Members',
        payment: 'Payment & Cycles',
        profile: 'Admin Profile',
    };

    return (
        <div className="admin-shell">
            <Navbar
                subtitle="Admin Control Panel"
                navItems={ADMIN_NAV_ITEMS}
                activeTab={activeTab}
                onSelectTab={setActiveTab}
                user={user}
                roleLabel="Mess Admin"
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            <div className="admin-main">
                <header className="admin-topbar">
                    <div className="admin-topbar-left">
                        <button
                            type="button"
                            className="admin-menu-btn"
                            onClick={() => setSidebarOpen(true)}
                            aria-label="Open menu"
                        >
                            <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <line x1="3" x2="21" y1="6" y2="6" />
                                <line x1="3" x2="21" y1="12" y2="12" />
                                <line x1="3" x2="21" y1="18" y2="18" />
                            </svg>
                        </button>
                        <h1 className="admin-page-title">
                            {pageTitleMap[activeTab]}
                        </h1>
                        {activeTab === 'members' ? (
                            <span className="admin-total-pill">
                                {memberTotal} Total
                            </span>
                        ) : (
                            <span className="admin-active-pill">
                                {memberTotal} Active Members
                            </span>
                        )}
                    </div>

                    {activeTab === 'members' ? (
                        <button
                            type="button"
                            className="admin-add-member-btn"
                            onClick={() => setAddMemberOpen(true)}
                        >
                            <svg
                                width="15"
                                height="15"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                                <circle cx="9" cy="7" r="4" />
                                <line x1="19" x2="19" y1="8" y2="14" />
                                <line x1="22" x2="16" y1="11" y2="11" />
                            </svg>
                            <span>Add Member</span>
                        </button>
                    ) : (
                        <span className="admin-topbar-date">{formattedDate}</span>
                    )}
                </header>

                <main className="admin-content">
                    {activeTab === 'home' && (
                        <>
                            <NealTriggerPanel />

                            <div className="admin-grid">
                                <section className="admin-card">
                                    <div className="admin-card-header">
                                        <div>
                                            <h2 className="admin-card-title">
                                                Today&apos;s Kitchen Headcount
                                            </h2>
                                            <p className="admin-card-subtitle">
                                                Live meal counts after approved mess cuts
                                            </p>
                                        </div>

                                        <button
                                            type="button"
                                            className="meal-cut-btn"
                                            onClick={() => setShowCutModal(true)}
                                        >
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
                                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                                <polyline points="14 2 14 8 20 8" />
                                                <line x1="16" x2="8" y1="13" y2="13" />
                                                <line x1="16" x2="8" y1="17" y2="17" />
                                            </svg>
                                            <span>
                                                View Meal Cut Details ({cutRequests.length}{' '}
                                                Requests)
                                            </span>
                                        </button>
                                    </div>

                                    <div className="headcount-grid">
                                        <div className="headcount-tile headcount-tile--mint">
                                            <div className="headcount-tile-top">
                                                <span>Breakfast</span>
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
                                                    <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
                                                    <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
                                                </svg>
                                            </div>
                                            <div>
                                                <div className="headcount-tile-value">8</div>
                                                <div className="headcount-tile-unit">
                                                    Plates
                                                </div>
                                            </div>
                                        </div>

                                        <div className="headcount-tile headcount-tile--mint">
                                            <div className="headcount-tile-top">
                                                <span>Lunch</span>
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
                                                    <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
                                                    <path d="M7 2v20" />
                                                    <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
                                                </svg>
                                            </div>
                                            <div>
                                                <div className="headcount-tile-value">7</div>
                                                <div className="headcount-tile-unit">
                                                    Plates
                                                </div>
                                            </div>
                                        </div>

                                        <div className="headcount-tile headcount-tile--peach">
                                            <div className="headcount-tile-top">
                                                <span>Dinner</span>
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
                                                    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                                                </svg>
                                            </div>
                                            <div>
                                                <div className="headcount-tile-value">3</div>
                                                <div className="headcount-tile-unit">
                                                    Plates
                                                </div>
                                            </div>
                                        </div>

                                        <div className="headcount-tile headcount-tile--amber">
                                            <div className="headcount-tile-top">
                                                <span>On Cut</span>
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
                                                    <rect
                                                        width="18"
                                                        height="18"
                                                        x="3"
                                                        y="4"
                                                        rx="2"
                                                    />
                                                    <line x1="3" x2="21" y1="10" y2="10" />
                                                    <line x1="9" x2="15" y1="14" y2="18" />
                                                </svg>
                                            </div>
                                            <div>
                                                <div className="headcount-tile-value">1</div>
                                                <div className="headcount-tile-unit">
                                                    Plates
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </section>

                                <section className="admin-card">
                                    <div className="dues-header">
                                        <h2 className="admin-card-title">
                                            Cycle Collections &amp; Dues
                                        </h2>
                                        <span className="dues-paid-count">
                                            8 / 10 Paid
                                        </span>
                                    </div>

                                    <div className="dues-total-row">
                                        <span className="dues-total-amount">
                                            &#8377;24,000
                                        </span>
                                        <span className="dues-total-label">
                                            collected
                                        </span>
                                    </div>

                                    <div className="dues-pending-heading">
                                        Pending Renewals ({PENDING_RENEWALS.length})
                                    </div>

                                    <div className="dues-pending-list">
                                        {PENDING_RENEWALS.map((member) => (
                                            <div
                                                key={member.id}
                                                className="dues-pending-item"
                                            >
                                                <div>
                                                    <div className="dues-member-name">
                                                        {member.name}
                                                    </div>
                                                    <div className="dues-member-room">
                                                        {member.room}
                                                    </div>
                                                </div>
                                                <span className="dues-due-amount">
                                                    &#8377;{member.due.toLocaleString('en-IN')}{' '}
                                                    Due
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            </div>
                        </>
                    )}

                    {activeTab === 'members' && (
                        <ManageMembers
                            addModalOpen={addMemberOpen}
                            onCloseAddModal={() => setAddMemberOpen(false)}
                            onTotalChange={setMemberTotal}
                        />
                    )}

                    {activeTab === 'profile' && (
                        <section className="admin-placeholder-card">
                            <h2 className="admin-card-title">Admin Account</h2>
                            <p className="admin-card-subtitle">
                                Signed in as <strong>{user?.name}</strong> (
                                {user?.email})
                                {user?.mobile ? ` · +91 ${user.mobile}` : ''}
                            </p>
                            <button
                                type="button"
                                className="admin-signout-btn"
                                onClick={logout}
                            >
                                Sign Out
                            </button>
                        </section>
                    )}

                    {(activeTab === 'attendance' || activeTab === 'payment') && (
                        <section className="admin-placeholder-card">
                            <h2 className="admin-card-title">
                                {pageTitleMap[activeTab]}
                            </h2>
                            <p className="admin-card-subtitle">
                                Ready for Step 3 backend &amp; UI integration.
                            </p>
                        </section>
                    )}
                </main>
            </div>

            {showCutModal && (
                <div
                    className="modal-backdrop"
                    onClick={() => setShowCutModal(false)}
                >
                    <div
                        className="modal-card"
                        onClick={(e) => e.stopPropagation()}
                        role="dialog"
                        aria-modal="true"
                        aria-label="Meal Cut Requests"
                    >
                        <div className="modal-header">
                            <h3 className="modal-title">
                                Meal Cut Requests ({cutRequests.length})
                            </h3>
                            <button
                                type="button"
                                className="modal-close-btn"
                                onClick={() => setShowCutModal(false)}
                                aria-label="Close"
                            >
                                &times;
                            </button>
                        </div>

                        {cutRequests.length === 0 ? (
                            <p className="admin-card-subtitle">
                                No pending meal cut requests right now.
                            </p>
                        ) : (
                            <div className="cut-request-list">
                                {cutRequests.map((req) => (
                                    <div key={req.id} className="cut-request-item">
                                        <div>
                                            <div className="dues-member-name">
                                                {req.name}
                                            </div>
                                            <div className="cut-request-meta">
                                                {req.room} &middot; {req.meals}
                                            </div>
                                        </div>
                                        <div className="cut-request-actions">
                                            <button
                                                type="button"
                                                className="cut-action-btn cut-action-btn--approve"
                                                onClick={() =>
                                                    handleCutDecision(req.id)
                                                }
                                            >
                                                Approve
                                            </button>
                                            <button
                                                type="button"
                                                className="cut-action-btn cut-action-btn--reject"
                                                onClick={() =>
                                                    handleCutDecision(req.id)
                                                }
                                            >
                                                Reject
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default AdminDashboard;
