const mongoose = require('mongoose');

const deviceBlockSchema = new mongoose.Schema(
    {
        deviceKey: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },
        wrongEmailAttempts: {
            type: Number,
            default: 0,
        },
        blockedUntil: {
            type: Date,
            default: null,
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model('DeviceBlock', deviceBlockSchema);
