import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    fetchLoginLockStatus,
    resetForgotPin,
    sendForgotPinOtp,
    verifyForgotPinOtp,
} from '../api/messApi.js';
import '../Styles/pages/ForgotPasswordPage.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_VALIDITY_SECONDS = 90;

function formatOtpTimer(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${String(secs).padStart(2, '0')}`;
}

const STEP_LABELS = ['Enter Mail ID', 'Verify OTP Code', 'Set New PIN'];

const LEFT_CONTENT = {
    1: {
        title: 'Account Recovery',
        desc: 'Verify your registered mail ID with a one-time code to set a new 4-digit PIN.',
    },
    2: {
        title: 'OTP Verification',
        desc: 'We sent a 4-digit verification code via email to your registered mail ID.',
    },
    3: {
        title: 'Create New PIN',
        desc: 'Your mail ID and OTP are verified. Set a new 4-digit PIN to secure your account.',
    },
};

function EyeIcon({ visible }) {
    if (visible) {
        return (
            <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.8 21.8 0 0 1 5.06-6.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19" />
                <line x1="1" x2="23" y1="1" y2="23" />
            </svg>
        );
    }

    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
        </svg>
    );
}

function ForgotPasswordPage() {
    const navigate = useNavigate();
    const [step, setStep] = useState(1);
    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState(['', '', '', '']);
    const [resetToken, setResetToken] = useState('');
    const [newPin, setNewPin] = useState('');
    const [confirmPin, setConfirmPin] = useState('');
    const [showNewPin, setShowNewPin] = useState(false);
    const [showConfirmPin, setShowConfirmPin] = useState(false);
    const [otpExpiresAtMs, setOtpExpiresAtMs] = useState(null);
    const [resendCooldown, setResendCooldown] = useState(0);
    const [deviceBlockedUntilMs, setDeviceBlockedUntilMs] = useState(null);
    const [deviceSecondsLeft, setDeviceSecondsLeft] = useState(0);
    const [error, setError] = useState('');
    const [info, setInfo] = useState('');
    const [loading, setLoading] = useState(false);

    const otpRefs = useRef([]);
    const isDeviceBlocked = Boolean(deviceBlockedUntilMs && deviceSecondsLeft > 0);

    useEffect(() => {
        let active = true;
        const syncDeviceLock = async () => {
            try {
                const data = await fetchLoginLockStatus('');
                if (!active) return;
                if (data.locked && data.lockType === 'device' && data.lockedUntil) {
                    const ms = new Date(data.lockedUntil).getTime();
                    if (Number.isFinite(ms) && ms > Date.now()) {
                        setDeviceBlockedUntilMs(ms);
                        setDeviceSecondsLeft(Math.ceil((ms - Date.now()) / 1000));
                        setError(data.message || 'Requests from this device are blocked.');
                    }
                }
            } catch {
                // Ignore transient network errors
            }
        };
        syncDeviceLock();
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        if (!deviceBlockedUntilMs) {
            setDeviceSecondsLeft(0);
            return;
        }
        const update = () => {
            const diff = Math.ceil((deviceBlockedUntilMs - Date.now()) / 1000);
            if (diff <= 0) {
                setDeviceBlockedUntilMs(null);
                setDeviceSecondsLeft(0);
                setError('');
                return;
            }
            setDeviceSecondsLeft(diff);
        };
        update();
        const id = setInterval(update, 1000);
        return () => clearInterval(id);
    }, [deviceBlockedUntilMs]);

    useEffect(() => {
        if (!otpExpiresAtMs) {
            setResendCooldown(0);
            return;
        }

        const updateCountdown = () => {
            const diff = Math.ceil((otpExpiresAtMs - Date.now()) / 1000);
            if (diff <= 0) {
                setResendCooldown(0);
                setOtpExpiresAtMs(null);
                return;
            }
            setResendCooldown(diff);
        };

        updateCountdown();
        const intervalId = setInterval(updateCountdown, 1000);
        return () => clearInterval(intervalId);
    }, [otpExpiresAtMs]);

    const handleSendOtp = async (e) => {
        e?.preventDefault();
        setError('');
        setInfo('');

        const cleanEmail = email.trim().toLowerCase();
        if (!EMAIL_REGEX.test(cleanEmail)) {
            setError('Please enter a valid registered mail ID.');
            return;
        }

        try {
            setLoading(true);
            const data = await sendForgotPinOtp(cleanEmail);
            const expiresMs = data?.expiresAt
                ? new Date(data.expiresAt).getTime()
                : Date.now() + OTP_VALIDITY_SECONDS * 1000;
            setEmail(cleanEmail);
            setOtp(['', '', '', '']);
            setOtpExpiresAtMs(expiresMs);
            setResendCooldown(OTP_VALIDITY_SECONDS);
            setStep(2);
            setTimeout(() => otpRefs.current[0]?.focus(), 50);
        } catch (err) {
            if (
                err?.response?.status === 429 &&
                err?.response?.data?.lockType === 'device' &&
                err?.response?.data?.lockedUntil
            ) {
                const ms = new Date(err.response.data.lockedUntil).getTime();
                if (Number.isFinite(ms) && ms > Date.now()) {
                    setDeviceBlockedUntilMs(ms);
                    setDeviceSecondsLeft(Math.ceil((ms - Date.now()) / 1000));
                }
            }
            setError(
                err?.response?.data?.message ||
                    'Could not send OTP. Please check your mail ID.'
            );
        } finally {
            setLoading(false);
        }
    };

    const handleOtpChange = (index, value) => {
        const digitsOnly = value.replace(/\D/g, '');
        setError('');

        if (digitsOnly.length > 1) {
            const nextOtp = [...otp];
            digitsOnly
                .slice(0, 4 - index)
                .split('')
                .forEach((digit, offset) => {
                    nextOtp[index + offset] = digit;
                });
            setOtp(nextOtp);
            const nextFocus = Math.min(index + digitsOnly.length, 3);
            otpRefs.current[nextFocus]?.focus();
            return;
        }

        const nextOtp = [...otp];
        nextOtp[index] = digitsOnly;
        setOtp(nextOtp);

        if (digitsOnly && index < 3) {
            otpRefs.current[index + 1]?.focus();
        }
    };

    const handleOtpKeyDown = (index, e) => {
        if (e.key === 'Backspace' && !otp[index] && index > 0) {
            otpRefs.current[index - 1]?.focus();
        } else if (e.key === 'ArrowLeft' && index > 0) {
            otpRefs.current[index - 1]?.focus();
        } else if (e.key === 'ArrowRight' && index < 3) {
            otpRefs.current[index + 1]?.focus();
        }
    };

    const handleOtpPaste = (e) => {
        e.preventDefault();
        const pasted = e.clipboardData
            .getData('text')
            .replace(/\D/g, '')
            .slice(0, 4);
        if (!pasted) return;

        const nextOtp = ['', '', '', ''];
        pasted.split('').forEach((digit, idx) => {
            nextOtp[idx] = digit;
        });
        setOtp(nextOtp);
        setError('');
        const focusIdx = Math.min(pasted.length - 1, 3);
        otpRefs.current[focusIdx]?.focus();
    };

    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        setError('');
        setInfo('');

        const fullOtp = otp.join('');
        if (fullOtp.length !== 4) {
            setError('Please enter the 4-digit verification code.');
            return;
        }

        if (resendCooldown <= 0) {
            setError(
                'OTP expired (valid for 1 minute 30 seconds). Please click Resend OTP.'
            );
            return;
        }

        try {
            setLoading(true);
            const data = await verifyForgotPinOtp({
                email,
                otp: fullOtp,
            });
            setOtpExpiresAtMs(null);
            setResetToken(data.resetToken);
            setStep(3);
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                    'Invalid or expired verification code.'
            );
        } finally {
            setLoading(false);
        }
    };

    const handleResetPin = async (e) => {
        e.preventDefault();
        setError('');
        setInfo('');

        if (!/^\d{4}$/.test(newPin)) {
            setError('New PIN must be exactly 4 digits.');
            return;
        }

        if (newPin !== confirmPin) {
            setError('PINs do not match.');
            return;
        }

        try {
            setLoading(true);
            const data = await resetForgotPin({
                resetToken,
                newPin,
                confirmPin,
            });
            setInfo(data.message || 'PIN updated successfully.');
            setTimeout(() => {
                navigate('/login', { replace: true });
            }, 1400);
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                    'Could not save new PIN. Please try again.'
            );
        } finally {
            setLoading(false);
        }
    };

    const leftCopy = LEFT_CONTENT[step];

    return (
        <div className="recovery-page">
            <div className="recovery-card">
                <aside className="recovery-left">
                    <div>
                        <div className="recovery-brand">
                            <div
                                className="recovery-brand-icon"
                                aria-hidden="true"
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
                                    <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
                                    <path d="M7 2v20" />
                                    <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
                                </svg>
                            </div>
                            <span className="recovery-brand-name">MessMate</span>
                        </div>

                        <div className="recovery-left-copy">
                            <h2 className="recovery-left-title">
                                {leftCopy.title}
                            </h2>
                            <p className="recovery-left-desc">{leftCopy.desc}</p>
                        </div>

                        <ol className="recovery-steps">
                            {STEP_LABELS.map((label, index) => {
                                const stepNumber = index + 1;
                                const isDone = step > stepNumber;
                                const isActive = step === stepNumber;

                                return (
                                    <li
                                        key={label}
                                        className={`recovery-step-item ${
                                            isDone
                                                ? 'done'
                                                : isActive
                                                  ? 'active'
                                                  : ''
                                        }`}
                                    >
                                        <span className="recovery-step-circle">
                                            {isDone ? '✓' : stepNumber}
                                        </span>
                                        <span>{label}</span>
                                    </li>
                                );
                            })}
                        </ol>
                    </div>
                </aside>

                <div className="recovery-right">
                    <div className="recovery-top-row">
                        <span className="recovery-step-eyebrow">
                            Step {step} of 3
                        </span>
                        <button
                            type="button"
                            className="recovery-back-link"
                            onClick={() => navigate('/login')}
                        >
                            Back to Sign In
                        </button>
                    </div>

                    {step === 1 && (
                        <>
                            <h1 className="recovery-title">Forgot PIN?</h1>
                            <form
                                className="recovery-form"
                                onSubmit={handleSendOtp}
                                noValidate
                            >
                                <div className="recovery-field">
                                    <label
                                        className="recovery-label"
                                        htmlFor="recovery-email"
                                    >
                                        Enter Mail ID
                                    </label>
                                    <div
                                        className={`recovery-input-box ${
                                            isDeviceBlocked
                                                ? 'recovery-input-box--blocked'
                                                : ''
                                        }`}
                                    >
                                        <input
                                            id="recovery-email"
                                            type="email"
                                            className="recovery-input"
                                            placeholder="you@example.com"
                                            value={email}
                                            disabled={isDeviceBlocked}
                                            onChange={(e) => {
                                                setError('');
                                                setEmail(e.target.value);
                                            }}
                                            autoComplete="email"
                                        />
                                    </div>
                                </div>

                                {error && (
                                    <div
                                        className="recovery-alert recovery-alert--error"
                                        role="alert"
                                    >
                                        {error}
                                    </div>
                                )}

                                <button
                                    type="submit"
                                    className={`recovery-submit-btn ${
                                        isDeviceBlocked
                                            ? 'recovery-submit-btn--blocked'
                                            : ''
                                    }`}
                                    disabled={loading || isDeviceBlocked}
                                >
                                    {isDeviceBlocked
                                        ? `Device Blocked (${formatOtpTimer(
                                              deviceSecondsLeft
                                          )})`
                                        : loading
                                          ? 'Sending OTP...'
                                          : 'OK — Send OTP'}
                                </button>
                            </form>
                        </>
                    )}

                    {step === 2 && (
                        <>
                            <h1 className="recovery-title">
                                Enter Verification Code
                            </h1>
                            <p className="recovery-subtitle">
                                Sent to <strong>{email}</strong>
                            </p>

                            <form
                                className="recovery-form"
                                onSubmit={handleVerifyOtp}
                                noValidate
                            >
                                <div
                                    className="recovery-otp-grid"
                                    onPaste={handleOtpPaste}
                                >
                                    {otp.map((digit, index) => (
                                        <input
                                            key={index}
                                            ref={(el) => {
                                                otpRefs.current[index] = el;
                                            }}
                                            type="text"
                                            inputMode="numeric"
                                            maxLength={1}
                                            className="recovery-otp-box"
                                            value={digit}
                                            onChange={(e) =>
                                                handleOtpChange(
                                                    index,
                                                    e.target.value
                                                )
                                            }
                                            onKeyDown={(e) =>
                                                handleOtpKeyDown(index, e)
                                            }
                                            aria-label={`OTP digit ${index + 1}`}
                                        />
                                    ))}
                                </div>

                                <div className="recovery-resend-row">
                                    <span>
                                        {resendCooldown > 0
                                            ? `OTP valid for ${formatOtpTimer(
                                                  resendCooldown
                                              )}`
                                            : 'OTP expired — you can resend now'}
                                    </span>
                                    <button
                                        type="button"
                                        className="recovery-resend-btn"
                                        disabled={loading || resendCooldown > 0}
                                        onClick={handleSendOtp}
                                    >
                                        {resendCooldown > 0
                                            ? `Resend OTP (${formatOtpTimer(
                                                  resendCooldown
                                              )})`
                                            : 'Resend OTP'}
                                    </button>
                                </div>

                                {error && (
                                    <div
                                        className="recovery-alert recovery-alert--error"
                                        role="alert"
                                    >
                                        {error}
                                    </div>
                                )}

                                <button
                                    type="submit"
                                    className="recovery-submit-btn"
                                    disabled={loading}
                                >
                                    {loading
                                        ? 'Verifying...'
                                        : 'Verify & Continue'}
                                </button>
                            </form>
                        </>
                    )}

                    {step === 3 && (
                        <>
                            <h1 className="recovery-title">Set New PIN</h1>
                            <p className="recovery-subtitle">
                                Enter and confirm your new 4-digit PIN below.
                            </p>

                            <form
                                className="recovery-form"
                                onSubmit={handleResetPin}
                                noValidate
                            >
                                <div className="recovery-field">
                                    <label
                                        className="recovery-label"
                                        htmlFor="new-pin-input"
                                    >
                                        Enter New 4-Digit PIN
                                    </label>
                                    <div className="recovery-input-box">
                                        <input
                                            id="new-pin-input"
                                            type={
                                                showNewPin ? 'text' : 'password'
                                            }
                                            inputMode="numeric"
                                            maxLength={4}
                                            className="recovery-input"
                                            placeholder="••••"
                                            value={newPin}
                                            onChange={(e) => {
                                                setError('');
                                                setNewPin(
                                                    e.target.value.replace(
                                                        /\D/g,
                                                        ''
                                                    )
                                                );
                                            }}
                                        />
                                        <button
                                            type="button"
                                            className="recovery-eye-btn"
                                            onClick={() =>
                                                setShowNewPin((prev) => !prev)
                                            }
                                            aria-label={
                                                showNewPin
                                                    ? 'Hide PIN'
                                                    : 'Show PIN'
                                            }
                                        >
                                            <EyeIcon visible={showNewPin} />
                                        </button>
                                    </div>
                                </div>

                                <div className="recovery-field">
                                    <label
                                        className="recovery-label"
                                        htmlFor="confirm-pin-input"
                                    >
                                        Confirm 4-Digit PIN
                                    </label>
                                    <div className="recovery-input-box">
                                        <input
                                            id="confirm-pin-input"
                                            type={
                                                showConfirmPin
                                                    ? 'text'
                                                    : 'password'
                                            }
                                            inputMode="numeric"
                                            maxLength={4}
                                            className="recovery-input"
                                            placeholder="••••"
                                            value={confirmPin}
                                            onChange={(e) => {
                                                setError('');
                                                setConfirmPin(
                                                    e.target.value.replace(
                                                        /\D/g,
                                                        ''
                                                    )
                                                );
                                            }}
                                        />
                                        <button
                                            type="button"
                                            className="recovery-eye-btn"
                                            onClick={() =>
                                                setShowConfirmPin(
                                                    (prev) => !prev
                                                )
                                            }
                                            aria-label={
                                                showConfirmPin
                                                    ? 'Hide PIN'
                                                    : 'Show PIN'
                                            }
                                        >
                                            <EyeIcon visible={showConfirmPin} />
                                        </button>
                                    </div>
                                </div>

                                {error && (
                                    <div
                                        className="recovery-alert recovery-alert--error"
                                        role="alert"
                                    >
                                        {error}
                                    </div>
                                )}

                                {info && (
                                    <div
                                        className="recovery-alert recovery-alert--info"
                                        role="status"
                                    >
                                        {info}
                                    </div>
                                )}

                                <button
                                    type="submit"
                                    className="recovery-submit-btn"
                                    disabled={loading}
                                >
                                    {loading ? 'Saving...' : 'Save New PIN'}
                                </button>
                            </form>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

export default ForgotPasswordPage;
