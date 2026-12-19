const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const jwt = require('jsonwebtoken');
const DeviceBlock = require('../Models/DeviceBlock');
const User = require('../Models/user');
const { sendOtpEmail } = require('../services/emailService');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_DURATION_MS = 2 * 60 * 60 * 1000;
const MAX_WRONG_EMAIL_ATTEMPTS = 5;
const DEVICE_BLOCK_MS = 60 * 60 * 1000;
const OTP_VALIDITY_MS = 90 * 1000;

const formatRemainingLock = (remainingMs) => {
    const totalMinutes = Math.max(1, Math.ceil(remainingMs / (60 * 1000)));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (hours > 0 && minutes > 0) {
        return `${hours}h ${minutes}m`;
    }
    if (hours > 0) {
        return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
    }
    return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
};

const getDeviceKey = (req) => {
    const forwarded = req.headers?.['x-forwarded-for'];
    const rawIp =
        (forwarded ? String(forwarded).split(',')[0] : '') ||
        req.ip ||
        req.socket?.remoteAddress ||
        'unknown';
    let ip = String(rawIp).trim().replace(/^::ffff:/, '');
    if (ip === '::1') {
        ip = '127.0.0.1';
    }
    return `ip:${ip}`;
};

const checkDeviceBlocked = async (req) => {
    const deviceKey = getDeviceKey(req);
    const record = await DeviceBlock.findOne({ deviceKey });
    if (!record) {
        return { blocked: false, blockedUntil: null, deviceKey };
    }

    const now = new Date();
    if (record.blockedUntil && record.blockedUntil > now) {
        return {
            blocked: true,
            blockedUntil: record.blockedUntil,
            deviceKey,
        };
    }

    if (record.blockedUntil && record.blockedUntil <= now) {
        record.wrongEmailAttempts = 0;
        record.blockedUntil = null;
        await record.save();
    }

    return { blocked: false, blockedUntil: null, deviceKey };
};

const recordWrongEmailAttempt = async (req) => {
    const deviceKey = getDeviceKey(req);
    let record = await DeviceBlock.findOne({ deviceKey });
    if (!record) {
        record = new DeviceBlock({ deviceKey, wrongEmailAttempts: 0 });
    }

    record.wrongEmailAttempts = (record.wrongEmailAttempts || 0) + 1;

    if (record.wrongEmailAttempts > MAX_WRONG_EMAIL_ATTEMPTS) {
        record.blockedUntil = new Date(Date.now() + DEVICE_BLOCK_MS);
        await record.save();
        return {
            blocked: true,
            blockedUntil: record.blockedUntil,
            attempts: record.wrongEmailAttempts,
        };
    }

    await record.save();
    return {
        blocked: false,
        blockedUntil: null,
        attempts: record.wrongEmailAttempts,
    };
};

const clearWrongEmailAttempts = async (req) => {
    const deviceKey = getDeviceKey(req);
    const record = await DeviceBlock.findOne({ deviceKey });
    if (record && (record.wrongEmailAttempts > 0 || record.blockedUntil)) {
        record.wrongEmailAttempts = 0;
        record.blockedUntil = null;
        await record.save();
    }
};

const generateToken = (user) => {
    return jwt.sign(
        { id: user._id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '30d' }
    );
};

// POST /api/auth/login
const login = async (req, res) => {
    const deviceStatus = await checkDeviceBlocked(req);
    if (deviceStatus.blocked) {
        const remainingText = formatRemainingLock(
            deviceStatus.blockedUntil.getTime() - Date.now()
        );
        return res.status(429).json({
            message: `Too many wrong mail ID attempts. Requests from this device are blocked for ${remainingText}.`,
            lockedUntil: deviceStatus.blockedUntil,
            lockType: 'device',
            remainingAttempts: 0,
        });
    }

    const { email, pin } = req.body;

    const cleanEmail = String(email || '')
        .trim()
        .toLowerCase();
    const cleanPin = String(pin || '').trim();

    if (!EMAIL_REGEX.test(cleanEmail) || !/^\d{4}$/.test(cleanPin)) {
        if (!EMAIL_REGEX.test(cleanEmail)) {
            const wrongResult = await recordWrongEmailAttempt(req);
            if (wrongResult.blocked) {
                return res.status(429).json({
                    message:
                        'Wrong mail ID entered more than 5 times. Requests from this device are blocked for 1 hour.',
                    lockedUntil: wrongResult.blockedUntil,
                    lockType: 'device',
                    remainingAttempts: 0,
                });
            }
        }
        res.status(400);
        throw new Error('Enter a valid mail ID and 4-digit PIN');
    }

    const user = await User.findOne({ email: cleanEmail });

    if (!user || user.isDeleted) {
        const wrongResult = await recordWrongEmailAttempt(req);
        if (wrongResult.blocked) {
            return res.status(429).json({
                message:
                    'Wrong mail ID entered more than 5 times. Requests from this device are blocked for 1 hour.',
                lockedUntil: wrongResult.blockedUntil,
                lockType: 'device',
                remainingAttempts: 0,
            });
        }

        res.status(401);
        throw new Error('Invalid mail ID or PIN');
    }

    await clearWrongEmailAttempts(req);

    if (user.isBlocked) {
        res.status(403);
        throw new Error(
            'Your account has been blocked by the Mess Administrator.'
        );
    }

    if (!user.isActive) {
        res.status(403);
        throw new Error(
            'Account is deactivated. Contact your Mess Administrator.'
        );
    }

    const now = new Date();
    if (user.lockUntil && user.lockUntil > now) {
        const remainingText = formatRemainingLock(
            user.lockUntil.getTime() - now.getTime()
        );
        return res.status(429).json({
            message: `Too many wrong attempts. Your account is blocked for ${remainingText}.`,
            lockedUntil: user.lockUntil,
            lockType: 'account',
            remainingAttempts: 0,
        });
    }

    if (user.lockUntil && user.lockUntil <= now) {
        user.failedLoginAttempts = 0;
        user.lockUntil = null;
    }

    const isPinValid = await user.matchPin(cleanPin);
    if (!isPinValid) {
        user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;

        if (user.failedLoginAttempts >= MAX_LOGIN_ATTEMPTS) {
            user.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
            await user.save();

            return res.status(429).json({
                message:
                    'Too many wrong attempts (5/5). Your account is blocked for 2 hours.',
                lockedUntil: user.lockUntil,
                lockType: 'account',
                remainingAttempts: 0,
            });
        }

        await user.save();
        const remainingAttempts = MAX_LOGIN_ATTEMPTS - user.failedLoginAttempts;
        return res.status(401).json({
            message: `Invalid mail ID or PIN. ${remainingAttempts} ${
                remainingAttempts === 1 ? 'attempt' : 'attempts'
            } remaining before a 2-hour block.`,
            remainingAttempts,
        });
    }

    if (user.failedLoginAttempts > 0 || user.lockUntil) {
        user.failedLoginAttempts = 0;
        user.lockUntil = null;
        await user.save();
    }

    res.json({
        token: generateToken(user),
        user: {
            _id: user._id,
            name: user.name,
            email: user.email,
            mobile: user.mobile || '',
            role: user.role,
        },
    });
};

// GET /api/auth/me
const getMe = async (req, res) => {
    res.json({ user: req.user });
};

// POST /api/auth/lock-status
const getLockStatus = async (req, res) => {
    const deviceStatus = await checkDeviceBlocked(req);
    if (deviceStatus.blocked) {
        const remainingText = formatRemainingLock(
            deviceStatus.blockedUntil.getTime() - Date.now()
        );
        return res.json({
            locked: true,
            lockedUntil: deviceStatus.blockedUntil,
            lockType: 'device',
            message: `Too many wrong mail ID attempts. Requests from this device are blocked for ${remainingText}.`,
        });
    }

    const cleanEmail = String(req.body?.email || '')
        .trim()
        .toLowerCase();

    if (!EMAIL_REGEX.test(cleanEmail)) {
        return res.json({ locked: false, lockedUntil: null, lockType: null });
    }

    const user = await User.findOne({ email: cleanEmail }).select('lockUntil');
    if (!user || !user.lockUntil || user.lockUntil <= new Date()) {
        return res.json({ locked: false, lockedUntil: null, lockType: null });
    }

    return res.json({
        locked: true,
        lockedUntil: user.lockUntil,
        lockType: 'account',
        message: 'Too many wrong attempts. Your account is temporarily blocked.',
    });
};

// POST /api/auth/forgot-pin/send-otp
const sendForgotPinOtp = async (req, res) => {
    const deviceStatus = await checkDeviceBlocked(req);
    if (deviceStatus.blocked) {
        const remainingText = formatRemainingLock(
            deviceStatus.blockedUntil.getTime() - Date.now()
        );
        return res.status(429).json({
            message: `Too many wrong mail ID attempts. Requests from this device are blocked for ${remainingText}.`,
            lockedUntil: deviceStatus.blockedUntil,
            lockType: 'device',
        });
    }

    const cleanEmail = String(req.body?.email || '')
        .trim()
        .toLowerCase();

    if (!EMAIL_REGEX.test(cleanEmail)) {
        const wrongResult = await recordWrongEmailAttempt(req);
        if (wrongResult.blocked) {
            return res.status(429).json({
                message:
                    'Wrong mail ID entered more than 5 times. Requests from this device are blocked for 1 hour.',
                lockedUntil: wrongResult.blockedUntil,
                lockType: 'device',
            });
        }
        res.status(400);
        throw new Error('Enter a valid mail ID');
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user || user.isDeleted) {
        const wrongResult = await recordWrongEmailAttempt(req);
        if (wrongResult.blocked) {
            return res.status(429).json({
                message:
                    'Wrong mail ID entered more than 5 times. Requests from this device are blocked for 1 hour.',
                lockedUntil: wrongResult.blockedUntil,
                lockType: 'device',
            });
        }
        res.status(404);
        throw new Error('No active account found with this mail ID');
    }

    await clearWrongEmailAttempts(req);

    if (user.isBlocked || !user.isActive) {
        res.status(403);
        throw new Error(
            'Account is blocked or deactivated. Contact your Mess Administrator.'
        );
    }

    const otp = String(crypto.randomInt(1000, 10000));
    user.resetOtpHash = await bcrypt.hash(otp, 10);
    user.resetOtpExpiresAt = new Date(Date.now() + OTP_VALIDITY_MS);
    await user.save();

    try {
        await sendOtpEmail({
            to: user.email,
            name: user.name,
            otp,
        });
    } catch (err) {
        user.resetOtpHash = null;
        user.resetOtpExpiresAt = null;
        await user.save();
        res.status(err.statusCode || 500);
        throw new Error(err.message || 'Failed to send verification email');
    }

    res.json({
        message: `Verification code sent to ${user.email}`,
        email: user.email,
        expiresAt: user.resetOtpExpiresAt,
        expiresInSeconds: 90,
    });
};

// POST /api/auth/forgot-pin/verify-otp
const verifyForgotPinOtp = async (req, res) => {
    const deviceStatus = await checkDeviceBlocked(req);
    if (deviceStatus.blocked) {
        const remainingText = formatRemainingLock(
            deviceStatus.blockedUntil.getTime() - Date.now()
        );
        return res.status(429).json({
            message: `Too many wrong mail ID attempts. Requests from this device are blocked for ${remainingText}.`,
            lockedUntil: deviceStatus.blockedUntil,
            lockType: 'device',
        });
    }

    const cleanEmail = String(req.body?.email || '')
        .trim()
        .toLowerCase();
    const cleanOtp = String(req.body?.otp || '').trim();

    if (!EMAIL_REGEX.test(cleanEmail) || !/^\d{4}$/.test(cleanOtp)) {
        res.status(400);
        throw new Error('Enter a valid mail ID and 4-digit OTP code');
    }

    const user = await User.findOne({ email: cleanEmail });
    if (
        !user ||
        user.isDeleted ||
        user.isBlocked ||
        !user.isActive ||
        !user.resetOtpHash ||
        !user.resetOtpExpiresAt
    ) {
        res.status(400);
        throw new Error('OTP expired or not requested. Please resend OTP.');
    }

    if (user.resetOtpExpiresAt <= new Date()) {
        user.resetOtpHash = null;
        user.resetOtpExpiresAt = null;
        await user.save();
        res.status(400);
        throw new Error(
            'OTP expired (valid for 1 minute 30 seconds). Please resend OTP.'
        );
    }

    const isMatch = await bcrypt.compare(cleanOtp, user.resetOtpHash);
    if (!isMatch) {
        res.status(401);
        throw new Error('Invalid verification code');
    }

    user.resetOtpHash = null;
    user.resetOtpExpiresAt = null;
    await user.save();

    const resetToken = jwt.sign(
        { id: user._id, purpose: 'pin-reset' },
        process.env.JWT_SECRET,
        { expiresIn: '10m' }
    );

    res.json({
        message: 'OTP verified successfully',
        resetToken,
    });
};

// POST /api/auth/forgot-pin/reset
const resetForgotPin = async (req, res) => {
    const { resetToken, newPin, confirmPin } = req.body || {};

    if (!resetToken) {
        res.status(400);
        throw new Error('Missing reset session token');
    }

    const cleanPin = String(newPin || '').trim();
    const cleanConfirm = String(confirmPin || '').trim();

    if (!/^\d{4}$/.test(cleanPin)) {
        res.status(400);
        throw new Error('New PIN must be exactly 4 digits');
    }

    if (cleanPin !== cleanConfirm) {
        res.status(400);
        throw new Error('PINs do not match');
    }

    let decoded;
    try {
        decoded = jwt.verify(resetToken, process.env.JWT_SECRET);
    } catch {
        res.status(401);
        throw new Error('Reset session expired. Please verify OTP again.');
    }

    if (decoded?.purpose !== 'pin-reset') {
        res.status(401);
        throw new Error('Invalid reset session token');
    }

    const user = await User.findById(decoded.id);
    if (!user || user.isDeleted || user.isBlocked || !user.isActive) {
        res.status(404);
        throw new Error('Account not found or inactive');
    }

    user.pin = cleanPin;
    user.resetOtpHash = null;
    user.resetOtpExpiresAt = null;
    await user.save();

    res.json({
        message: 'New PIN saved successfully. You can now sign in.',
    });
};

// GET /api/auth/google-config
const getGoogleConfig = (req, res) => {
    res.json({
        clientId: String(process.env.GOOGLE_CLIENT_ID || '').trim(),
    });
};

// POST /api/auth/google
const googleLogin = async (req, res) => {
    const deviceStatus = await checkDeviceBlocked(req);
    if (deviceStatus.blocked) {
        const remainingText = formatRemainingLock(
            deviceStatus.blockedUntil.getTime() - Date.now()
        );
        return res.status(429).json({
            message: `Too many wrong mail ID attempts. Requests from this device are blocked for ${remainingText}.`,
            lockedUntil: deviceStatus.blockedUntil,
            lockType: 'device',
            remainingAttempts: 0,
        });
    }

    const clientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
    if (!clientId) {
        res.status(500);
        throw new Error(
            'Google Sign-In is not configured. Add GOOGLE_CLIENT_ID to Server/.env.'
        );
    }

    const credential = String(req.body?.credential || '').trim();
    if (!credential) {
        res.status(400);
        throw new Error('Missing Google credential token');
    }

    let payload;
    try {
        const client = new OAuth2Client(clientId);
        const ticket = await client.verifyIdToken({
            idToken: credential,
            audience: clientId,
        });
        payload = ticket.getPayload();
    } catch {
        res.status(401);
        throw new Error('Google verification failed. Please try again.');
    }

    const cleanEmail = String(payload?.email || '')
        .trim()
        .toLowerCase();

    if (!cleanEmail || !payload?.email_verified) {
        res.status(401);
        throw new Error('Google account email is not verified');
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user || user.isDeleted) {
        const wrongResult = await recordWrongEmailAttempt(req);
        if (wrongResult.blocked) {
            return res.status(429).json({
                message:
                    'Wrong mail ID entered more than 5 times. Requests from this device are blocked for 1 hour.',
                lockedUntil: wrongResult.blockedUntil,
                lockType: 'device',
                remainingAttempts: 0,
            });
        }

        res.status(403);
        throw new Error(
            'No active MessMate account found for this Google mail ID. Contact your Mess Administrator.'
        );
    }

    await clearWrongEmailAttempts(req);

    if (user.isBlocked) {
        res.status(403);
        throw new Error(
            'Your account has been blocked by the Mess Administrator.'
        );
    }

    if (!user.isActive) {
        res.status(403);
        throw new Error(
            'Account is deactivated. Contact your Mess Administrator.'
        );
    }

    const now = new Date();
    if (user.lockUntil && user.lockUntil > now) {
        const remainingText = formatRemainingLock(
            user.lockUntil.getTime() - now.getTime()
        );
        return res.status(429).json({
            message: `Too many wrong attempts. Your account is blocked for ${remainingText}.`,
            lockedUntil: user.lockUntil,
            lockType: 'account',
            remainingAttempts: 0,
        });
    }

    let shouldSave = false;
    if (payload.sub && user.googleId !== payload.sub) {
        user.googleId = payload.sub;
        shouldSave = true;
    }
    if (user.failedLoginAttempts > 0 || user.lockUntil) {
        user.failedLoginAttempts = 0;
        user.lockUntil = null;
        shouldSave = true;
    }
    if (shouldSave) {
        await user.save();
    }

    res.json({
        token: generateToken(user),
        user: {
            _id: user._id,
            name: user.name,
            email: user.email,
            mobile: user.mobile || '',
            role: user.role,
        },
    });
};

module.exports = {
    login,
    getMe,
    getLockStatus,
    getGoogleConfig,
    googleLogin,
    sendForgotPinOtp,
    verifyForgotPinOtp,
    resetForgotPin,
};
