import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    fetchGoogleConfig,
    fetchLoginLockStatus,
} from '../api/messApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import '../Styles/pages/LoginPage.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LOCK_STORAGE_KEY = 'messmate_login_lock';

function formatCountdown(totalSeconds) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const pad = (n) => String(n).padStart(2, '0');
    if (hours > 0) {
        return `${hours}h ${pad(minutes)}m ${pad(seconds)}s`;
    }
    return `${minutes}m ${pad(seconds)}s`;
}

function getStoredLock() {
    try {
        const raw = localStorage.getItem(LOCK_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        const unlockTime = new Date(parsed.lockedUntil).getTime();
        if (!Number.isFinite(unlockTime) || unlockTime <= Date.now()) {
            localStorage.removeItem(LOCK_STORAGE_KEY);
            return null;
        }
        return {
            email: parsed.email || '',
            unlockTime,
            lockType: parsed.lockType || 'account',
            message: parsed.message || '',
        };
    } catch {
        localStorage.removeItem(LOCK_STORAGE_KEY);
        return null;
    }
}

function GoogleIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
        </svg>
    );
}

function LoginPage() {
    const initialLock = getStoredLock();
    const [email, setEmail] = useState(initialLock?.email || '');
    const [pin, setPin] = useState(['', '', '', '']);
    const [lockedUntilMs, setLockedUntilMs] = useState(
        initialLock?.unlockTime || null
    );
    const [lockType, setLockType] = useState(initialLock?.lockType || null);
    const [remainingSeconds, setRemainingSeconds] = useState(() =>
        initialLock
            ? Math.max(
                  0,
                  Math.ceil((initialLock.unlockTime - Date.now()) / 1000)
              )
            : 0
    );
    const [error, setError] = useState(
        initialLock
            ? initialLock.message ||
                  'Too many wrong attempts. Temporarily blocked.'
            : ''
    );
    const [info, setInfo] = useState('');
    const [loading, setLoading] = useState(false);
    const [googleClientId, setGoogleClientId] = useState(
        import.meta.env.VITE_GOOGLE_CLIENT_ID || ''
    );
    const [gsiLoaded, setGsiLoaded] = useState(
        Boolean(typeof window !== 'undefined' && window.google?.accounts?.id)
    );

    const pinRefs = useRef([]);
    const googleButtonRef = useRef(null);
    const { login, googleLogin } = useAuth();
    const navigate = useNavigate();

    const isLocked = Boolean(lockedUntilMs && remainingSeconds > 0);

    const applyLockError = useCallback((err, attemptedEmail = '') => {
        const status = err?.response?.status;
        const lockedUntil = err?.response?.data?.lockedUntil;
        const nextLockType = err?.response?.data?.lockType || 'account';
        const serverMsg =
            err?.response?.data?.message ||
            err?.message ||
            'Sign in failed. Please try again.';

        if (status === 429 && lockedUntil) {
            const unlockTime = new Date(lockedUntil).getTime();
            if (Number.isFinite(unlockTime) && unlockTime > Date.now()) {
                setLockedUntilMs(unlockTime);
                setLockType(nextLockType);
                setRemainingSeconds(
                    Math.ceil((unlockTime - Date.now()) / 1000)
                );
                localStorage.setItem(
                    LOCK_STORAGE_KEY,
                    JSON.stringify({
                        email:
                            nextLockType === 'device' ? '' : attemptedEmail,
                        lockedUntil,
                        lockType: nextLockType,
                        message: serverMsg,
                    })
                );
            }
        }
        setError(serverMsg);
    }, []);

    useEffect(() => {
        let active = true;
        const syncLock = async () => {
            try {
                const data = await fetchLoginLockStatus(
                    initialLock?.email || ''
                );
                if (!active) return;

                if (!data.locked || !data.lockedUntil) {
                    if (initialLock) {
                        localStorage.removeItem(LOCK_STORAGE_KEY);
                        setLockedUntilMs(null);
                        setLockType(null);
                        setRemainingSeconds(0);
                        setError('');
                    }
                    return;
                }

                const serverUnlockMs = new Date(data.lockedUntil).getTime();
                if (Number.isFinite(serverUnlockMs)) {
                    setLockedUntilMs(serverUnlockMs);
                    setLockType(data.lockType || 'account');
                    setRemainingSeconds(
                        Math.max(
                            0,
                            Math.ceil((serverUnlockMs - Date.now()) / 1000)
                        )
                    );
                    if (data.message) {
                        setError(data.message);
                    }
                    localStorage.setItem(
                        LOCK_STORAGE_KEY,
                        JSON.stringify({
                            email:
                                data.lockType === 'device'
                                    ? ''
                                    : initialLock?.email || '',
                            lockedUntil: data.lockedUntil,
                            lockType: data.lockType || 'account',
                            message: data.message || '',
                        })
                    );
                }
            } catch {
                // Keep existing local lock state if server check fails
            }
        };

        syncLock();
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        if (googleClientId) return;
        let active = true;
        fetchGoogleConfig()
            .then((data) => {
                if (active && data?.clientId) {
                    setGoogleClientId(data.clientId);
                }
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, [googleClientId]);

    useEffect(() => {
        if (gsiLoaded) return;
        const timer = setInterval(() => {
            if (window.google?.accounts?.id) {
                setGsiLoaded(true);
                clearInterval(timer);
            }
        }, 250);
        return () => clearInterval(timer);
    }, [gsiLoaded]);

    const handleGoogleCredential = useCallback(
        async (response) => {
            if (!response?.credential || isLocked) return;
            setError('');
            setInfo('');
            try {
                setLoading(true);
                const loggedInUser = await googleLogin(response.credential);
                localStorage.removeItem(LOCK_STORAGE_KEY);
                navigate(
                    loggedInUser.role === 'admin' ? '/admin' : '/member',
                    { replace: true }
                );
            } catch (err) {
                applyLockError(err);
            } finally {
                setLoading(false);
            }
        },
        [applyLockError, googleLogin, isLocked, navigate]
    );

    useEffect(() => {
        if (
            !googleClientId ||
            !gsiLoaded ||
            isLocked ||
            !googleButtonRef.current ||
            !window.google?.accounts?.id
        ) {
            return;
        }

        window.google.accounts.id.initialize({
            client_id: googleClientId,
            callback: handleGoogleCredential,
        });

        googleButtonRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(googleButtonRef.current, {
            type: 'standard',
            theme: 'outline',
            size: 'large',
            text: 'continue_with',
            shape: 'rectangular',
            width: Math.min(354, googleButtonRef.current.offsetWidth || 354),
        });
    }, [googleClientId, gsiLoaded, isLocked, handleGoogleCredential]);

    useEffect(() => {
        if (!lockedUntilMs) {
            setRemainingSeconds(0);
            return;
        }

        const updateTimer = () => {
            const diffSec = Math.ceil((lockedUntilMs - Date.now()) / 1000);
            if (diffSec <= 0) {
                setLockedUntilMs(null);
                setLockType(null);
                setRemainingSeconds(0);
                setError('');
                localStorage.removeItem(LOCK_STORAGE_KEY);
                return;
            }
            setRemainingSeconds(diffSec);
        };

        updateTimer();
        const intervalId = setInterval(updateTimer, 1000);
        return () => clearInterval(intervalId);
    }, [lockedUntilMs]);

    const handleEmailChange = (e) => {
        if (isLocked) return;
        setError('');
        setEmail(e.target.value);
    };

    const handlePinChange = (index, value) => {
        if (isLocked) return;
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
        if (isLocked) return;
        if (e.key === 'Backspace' && !pin[index] && index > 0) {
            pinRefs.current[index - 1]?.focus();
        } else if (e.key === 'ArrowLeft' && index > 0) {
            pinRefs.current[index - 1]?.focus();
        } else if (e.key === 'ArrowRight' && index < 3) {
            pinRefs.current[index + 1]?.focus();
        }
    };

    const handlePinPaste = (e) => {
        if (isLocked) return;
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
        navigate('/forgot-password');
    };

    const handleSwitchAccount = () => {
        if (lockType === 'device') return;
        localStorage.removeItem(LOCK_STORAGE_KEY);
        setLockedUntilMs(null);
        setLockType(null);
        setRemainingSeconds(0);
        setEmail('');
        setPin(['', '', '', '']);
        setError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isLocked) return;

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
            localStorage.removeItem(LOCK_STORAGE_KEY);
            navigate(loggedInUser.role === 'admin' ? '/admin' : '/member', {
                replace: true,
            });
        } catch (err) {
            setPin(['', '', '', '']);
            if (err?.response?.status !== 429) {
                setTimeout(() => pinRefs.current[0]?.focus(), 0);
            }
            applyLockError(err, cleanEmail);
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
                        <div
                            className={`login-input-wrapper ${
                                isLocked ? 'login-input-wrapper--blocked' : ''
                            }`}
                        >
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
                                disabled={isLocked}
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
                                    className={`login-pin-box ${
                                        isLocked ? 'login-pin-box--blocked' : ''
                                    }`}
                                    value={digit}
                                    onChange={(e) =>
                                        handlePinChange(index, e.target.value)
                                    }
                                    onKeyDown={(e) => handlePinKeyDown(index, e)}
                                    disabled={isLocked}
                                    aria-label={`PIN digit ${index + 1}`}
                                />
                            ))}
                        </div>
                    </div>

                    {error && (
                        <div className="login-alert login-alert--error" role="alert">
                            <div>{error}</div>
                            {isLocked && lockType !== 'device' && (
                                <button
                                    type="button"
                                    className="login-switch-account-btn"
                                    onClick={handleSwitchAccount}
                                >
                                    Try a different mail ID
                                </button>
                            )}
                        </div>
                    )}

                    {info && (
                        <div className="login-alert login-alert--info" role="status">
                            {info}
                        </div>
                    )}

                    <button
                        type="submit"
                        className={`login-submit-btn ${
                            isLocked ? 'login-submit-btn--blocked' : ''
                        }`}
                        disabled={loading || isLocked}
                    >
                        <span>
                            {isLocked
                                ? `${
                                      lockType === 'device'
                                          ? 'Device Blocked'
                                          : 'Blocked'
                                  } (${formatCountdown(remainingSeconds)})`
                                : loading
                                  ? 'Signing In...'
                                  : 'Sign In'}
                        </span>
                        {!loading && !isLocked && (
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

                <div className="login-divider">
                    <span>or</span>
                </div>

                {googleClientId && gsiLoaded && !isLocked ? (
                    <div
                        className="login-google-slot"
                        ref={googleButtonRef}
                    />
                ) : (
                    <button
                        type="button"
                        className={`login-google-btn ${
                            isLocked ? 'login-google-btn--blocked' : ''
                        }`}
                        disabled={loading || isLocked}
                        onClick={() => {
                            if (!googleClientId) {
                                setError(
                                    'Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID in Server/.env.'
                                );
                            } else {
                                setError(
                                    'Google Sign-In script is loading. Please try again in a moment.'
                                );
                            }
                        }}
                    >
                        <GoogleIcon />
                        <span>Continue with Google</span>
                    </button>
                )}

                <p className="login-footer-note">
                    Need access? Contact your Mess Administrator to register your
                    mail ID.
                </p>
            </div>
        </div>
    );
}

export default LoginPage;
