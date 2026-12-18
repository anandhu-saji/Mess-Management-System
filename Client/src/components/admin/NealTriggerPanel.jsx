import { useState } from 'react';
import '../../Styles/admin/NealTriggerPanel.css';

function NealTriggerPanel({ onNotify }) {
    const [sending, setSending] = useState(false);
    const [statusMessage, setStatusMessage] = useState('');

    const handleNotify = async () => {
        try {
            setSending(true);
            setStatusMessage('');
            if (onNotify) {
                await onNotify();
            }
            const sentAt = new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
            });
            setStatusMessage(`Notification sent to active members at ${sentAt}.`);
        } catch (err) {
            setStatusMessage(
                err?.response?.data?.message || 'Failed to send notification.'
            );
        } finally {
            setSending(false);
        }
    };

    return (
        <section className="broadcast-card" aria-label="Meal Broadcast">
            <div className="broadcast-left">
                <div className="broadcast-icon-box" aria-hidden="true">
                    <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path d="m3 11 18-5v12L3 14v-3z" />
                        <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
                    </svg>
                </div>
                <div className="broadcast-text">
                    <h2 className="broadcast-title">Broadcast: Food is Ready!</h2>
                    <p className="broadcast-subtitle">
                        Send an instant push notification to all hostel members that
                        meals are being served.
                    </p>
                    {statusMessage && (
                        <p className="broadcast-feedback" role="status">
                            {statusMessage}
                        </p>
                    )}
                </div>
            </div>

            <button
                type="button"
                className="broadcast-btn"
                onClick={handleNotify}
                disabled={sending}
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
                    <path d="m22 2-7 20-4-9-9-4Z" />
                    <path d="M22 2 11 13" />
                </svg>
                <span>{sending ? 'Sending...' : 'Notify Members'}</span>
            </button>
        </section>
    );
}

export default NealTriggerPanel;
