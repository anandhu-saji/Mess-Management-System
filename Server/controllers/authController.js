const jwt = require('jsonwebtoken');
const User = require('../Models/user');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const generateToken = (user) => {
    return jwt.sign(
        { id: user._id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '30d' }
    );
};

// POST /api/auth/login
const login = async (req, res) => {
    const { email, pin } = req.body;

    const cleanEmail = String(email || '')
        .trim()
        .toLowerCase();
    const cleanPin = String(pin || '').trim();

    if (!EMAIL_REGEX.test(cleanEmail) || !/^\d{4}$/.test(cleanPin)) {
        res.status(400);
        throw new Error('Enter a valid mail ID and 4-digit PIN');
    }

    const user = await User.findOne({ email: cleanEmail });

    if (!user || !(await user.matchPin(cleanPin))) {
        res.status(401);
        throw new Error('Invalid mail ID or PIN');
    }

    if (!user.isActive) {
        res.status(403);
        throw new Error(
            'Account is deactivated. Contact your Mess Administrator.'
        );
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

module.exports = { login, getMe };
