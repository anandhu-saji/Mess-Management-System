const express = require('express');
const {
    login,
    getMe,
    getLockStatus,
    getGoogleConfig,
    googleLogin,
    sendForgotPinOtp,
    verifyForgotPinOtp,
    resetForgotPin,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/login', login);
router.get('/me', protect, getMe);
router.post('/lock-status', getLockStatus);
router.get('/google-config', getGoogleConfig);
router.post('/google', googleLogin);
router.post('/forgot-pin/send-otp', sendForgotPinOtp);
router.post('/forgot-pin/verify-otp', verifyForgotPinOtp);
router.post('/forgot-pin/reset', resetForgotPin);

module.exports = router;
