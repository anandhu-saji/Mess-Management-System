const jwt = require('jsonwebtoken');
const User = require('../Models/user');

const protect = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401);
        throw new Error('Not authorized, missing token');
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select('-pin');

        if (!user || user.isDeleted || !user.isActive) {
            res.status(401);
            throw new Error('Not authorized, account inactive or not found');
        }

        if (user.isBlocked) {
            res.status(403);
            throw new Error(
                'Account is blocked. Contact your Mess Administrator.'
            );
        }

        req.user = user;
        next();
    } catch (err) {
        res.status(401);
        throw new Error(err.message || 'Not authorized, invalid token');
    }
};

const adminOnly = (req, res, next) => {
    if (req.user && req.user.role === 'admin') {
        return next();
    }
    res.status(403);
    throw new Error('Access denied: Admin only');
};

module.exports = { protect, adminOnly };
