import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import '../Styles/pages/LoginPage.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function LoginPage() {
    const [email, setEmail] = useState('');
    const [pin, setPin] = useState(['', '', '', '']);
    const [error, setError] = useState('');
    const [info, setInfo] = useState('');
    const [loading, setLoading] = useState(false);

    const pinRefs = useRef([]);
    const { login } = useAuth();
    const navigate = useNavigate();

    const handleEmailChange = (e) => {
        setError('');
        setEmail(e.target.value);
    };

    const handlePinChange = (index, value) => {
        const digitsOnly = value.replace(/\D/g, '');
        setError('');

        if (digitsOnly.length > 1) {
            const nextPin = [...pin];
            digitsOnly
                .slice(0, 4 - index)
                .split('')
                .forEach((digit, offset) => {
                    nextPin[index + offset] = digit;
                });
            setPin(nextPin);

            const nextFocus = Math.min(index + digitsOnly.length, 3);
            pinRefs.current[nextFocus]?.focus();
            return;
        }

        const nextPin = [...pin];
        nextPin[index] = digitsOnly;
        setPin(nextPin);

        if (digitsOnly && index < 3) {
            pinRefs.current[index + 1]?.focus();
        }
    };

    const handlePinKeyDown = (index, e) => {
        if (e.key === 'Backspace' && !pin[index] && index > 0) {
            pinRefs.current[index - 1]?.focus();
        } else if (e.key === 'ArrowLeft' && index > 0) {
            pinRefs.current[index - 1]?.focus();
        } else if (e.key === 'ArrowRight' && index < 3) {
            pinRefs.current[index + 1]?.focus();
        }
    };

    const handlePinPaste = (e) => {
        e.preventDefault();
        const pasted = e.clipboardData
            .getData('text')
            .replace(/\D/g, '')
            .slice(0, 4);

        if (!pasted) return;

        const nextPin = ['', '', '', ''];
        pasted.split('').forEach((digit, idx) => {
            nextPin[idx] = digit;
        });
        setPin(nextPin);
        setError('');

        const focusIdx = Math.min(pasted.length - 1, 3);
        pinRefs.current[focusIdx]?.focus();
    };

    const handleForgotPin = () => {
        setError('');
        setInfo(
            'Please contact your Mess Administrator to reset your 4-digit PIN.'
        );
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setInfo('');

        const cleanEmail = email.trim().toLowerCase();
        const fullPin = pin.join('');

        if (!EMAIL_REGEX.test(cleanEmail)) {
            setError('Please enter a valid mail ID.');
            return;
        }

        if (fullPin.length !== 4) {
            setError('Please enter your complete 4-digit PIN.');
            return;
        }

        try {
            setLoading(true);
            const loggedInUser = await login({
                email: cleanEmail,
                pin: fullPin,
            });
            navigate(loggedInUser.role === 'admin' ? '/admin' : '/member', {
                replace: true,
            });
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                    err?.message ||
                    'Sign in failed. Please try again.'
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-card">
                <div className="login-brand">
                    <div className="login-brand-icon" aria-hidden="true">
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
                    <span className="login-brand-name">MessMate</span>
                </div>

                <h1 className="login-title">Sign in to MessMate</h1>
                <p className="login-subtitle">
                    Enter your registered mail ID and 4-digit PIN.
                </p>

                <form className="login-form" onSubmit={handleSubmit} noValidate>
                    <div className="login-field">
                        <label className="login-label" htmlFor="email-input">
                            Mail ID
                        </label>
                        <div className="login-input-wrapper">
                            <span className="login-input-icon" aria-hidden="true">
                                <svg
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <rect
                                        width="20"
                                        height="16"
                                        x="2"
                                        y="4"
                                        rx="2"
                                    />
                                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                                </svg>
                            </span>
                            <input
                                id="email-input"
                                type="email"
                                className="login-mobile-input"
                                placeholder="you@example.com"
                                value={email}
                                onChange={handleEmailChange}
                                autoComplete="email"
                            />
                        </div>
                    </div>

                    <div className="login-field">
                        <div className="login-label-row">
                            <label className="login-label" htmlFor="pin-0">
                                4-Digit PIN
                            </label>
                            <button
                                type="button"
                                className="login-forgot-btn"
                                onClick={handleForgotPin}
                            >
                                Forgot PIN?
                            </button>
                        </div>

                        <div className="login-pin-grid" onPaste={handlePinPaste}>
                            {pin.map((digit, index) => (
                                <input
                                    key={index}
                                    id={`pin-${index}`}
                                    ref={(el) => {
                                        pinRefs.current[index] = el;
                                    }}
                                    type="password"
                                    inputMode="numeric"
                                    maxLength={1}
                                    className="login-pin-box"
                                    value={digit}
                                    onChange={(e) =>
                                        handlePinChange(index, e.target.value)
                                    }
                                    onKeyDown={(e) => handlePinKeyDown(index, e)}
                                    aria-label={`PIN digit ${index + 1}`}
                                />
                            ))}
                        </div>
                    </div>

                    {error && (
                        <div className="login-alert login-alert--error" role="alert">
                            {error}
                        </div>
                    )}

                    {info && (
                        <div className="login-alert login-alert--info" role="status">
                            {info}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="login-submit-btn"
                        disabled={loading}
                    >
                        <span>{loading ? 'Signing In...' : 'Sign In'}</span>
                        {!loading && (
                            <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <path d="M5 12h14" />
                                <path d="m12 5 7 7-7 7" />
                            </svg>
                        )}
                    </button>
                </form>

                <p className="login-footer-note">
                    Need access? Contact your Mess Administrator to register your
                    mail ID.
                </p>
            </div>
        </div>
    );
}

export default LoginPage;
