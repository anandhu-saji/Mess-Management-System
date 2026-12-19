const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Name is required'],
            trim: true,
        },
        email: {
            type: String,
            required: [true, 'Mail ID is required'],
            unique: true,
            trim: true,
            lowercase: true,
            match: [
                /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                'Please enter a valid mail ID',
            ],
        },
        room: {
            type: String,
            trim: true,
            default: '',
        },
        mobile: {
            type: String,
            trim: true,
            default: '',
        },
        pin: {
            type: String,
            required: [true, '4-digit PIN is required'],
        },
        diet: {
            type: String,
            enum: ['Non-Veg', 'Veg', 'Eggetarian'],
            default: 'Non-Veg',
        },
        cycleStatus: {
            type: String,
            enum: ['Active', 'Due'],
            default: 'Active',
        },
        role: {
            type: String,
            enum: ['member', 'admin'],
            default: 'member',
        },
        isActive: {
            type: Boolean,
            default: true,
        },
        isBlocked: {
            type: Boolean,
            default: false,
        },
        blockedAt: {
            type: Date,
            default: null,
        },
        isDeleted: {
            type: Boolean,
            default: false,
        },
        deletedAt: {
            type: Date,
            default: null,
        },
        pushSubscription: {
            type: Object,
            default: null,
        },
        googleId: {
            type: String,
            default: null,
        },
        resetOtpHash: {
            type: String,
            default: null,
        },
        resetOtpExpiresAt: {
            type: Date,
            default: null,
        },
        failedLoginAttempts: {
            type: Number,
            default: 0,
        },
        lockUntil: {
            type: Date,
            default: null,
        },
    },
    { timestamps: true }
);

userSchema.pre('save', async function () {
    if (!this.isModified('pin')) return;
    this.pin = await bcrypt.hash(this.pin, 10);
});

userSchema.methods.matchPin = async function (enteredPin) {
    return bcrypt.compare(String(enteredPin), this.pin);
};

module.exports = mongoose.model('User', userSchema);
