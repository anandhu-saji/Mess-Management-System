import { useAuth } from '../context/AuthContext.jsx';

function MemberDashboard() {
    const { user, logout } = useAuth();

    return (
        <main style={{ padding: '2rem', maxWidth: 720, margin: '0 auto' }}>
            <h1>Member Dashboard</h1>
            <p style={{ margin: '0.75rem 0', color: '#475569' }}>
                Signed in as <strong>{user?.name}</strong> ({user?.email})
                {user?.mobile ? ` · +91 ${user.mobile}` : ''} — Role:{' '}
                <strong>{user?.role}</strong>
            </p>
            <button
                onClick={logout}
                style={{
                    padding: '10px 18px',
                    background: '#086646',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 8,
                    cursor: 'pointer',
                    fontWeight: 600,
                }}
            >
                Sign Out
            </button>
        </main>
    );
}

export default MemberDashboard;
