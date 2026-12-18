import '../../Styles/common/Navbar.css';

function getInitials(name = '') {
    const cleaned = name.replace(/\(.*?\)/g, '').trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'MM';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
}

function getCleanName(name = '') {
    return name.replace(/\(.*?\)/g, '').trim() || 'User';
}

function Navbar({
    subtitle = 'Control Panel',
    navItems = [],
    activeTab,
    onSelectTab,
    user,
    roleLabel = 'Member',
    isOpen = false,
    onClose,
}) {
    const handleSelect = (id) => {
        onSelectTab(id);
        onClose?.();
    };

    return (
        <>
            <div
                className={`sidebar-overlay ${isOpen ? 'open' : ''}`}
                onClick={onClose}
                aria-hidden="true"
            />
            <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
                <div className="sidebar-top">
                    <div className="sidebar-brand">
                        <div className="sidebar-brand-icon" aria-hidden="true">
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
                                <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
                                <path d="M7 2v20" />
                                <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
                            </svg>
                        </div>
                        <div className="sidebar-brand-text">
                            <span className="sidebar-brand-name">MessMate</span>
                            <span className="sidebar-brand-sub">{subtitle}</span>
                        </div>
                    </div>

                    <nav className="sidebar-nav" aria-label="Sidebar Navigation">
                        {navItems.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                className={`sidebar-nav-item ${
                                    activeTab === item.id ? 'active' : ''
                                }`}
                                onClick={() => handleSelect(item.id)}
                            >
                                <span className="sidebar-nav-icon" aria-hidden="true">
                                    {item.icon}
                                </span>
                                <span>{item.label}</span>
                            </button>
                        ))}
                    </nav>
                </div>

                <button
                    type="button"
                    className="sidebar-user-card"
                    onClick={() => handleSelect('profile')}
                    title="View profile & sign out"
                >
                    <div className="sidebar-avatar">{getInitials(user?.name)}</div>
                    <div className="sidebar-user-info">
                        <span className="sidebar-user-name">
                            {getCleanName(user?.name)}
                        </span>
                        <span className="sidebar-user-role">{roleLabel}</span>
                    </div>
                </button>
            </aside>
        </>
    );
}

export default Navbar;
