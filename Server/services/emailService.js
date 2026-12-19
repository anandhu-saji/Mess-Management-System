const nodemailer = require('nodemailer');

const DEFAULT_SENDER = 'sajianandhu043@gmail.com';

const createTransporter = () => {
    const user = (process.env.SMTP_USER || DEFAULT_SENDER).trim();
    const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');

    if (!user || !pass) {
        const err = new Error(
            `Email service is not configured. Add the Gmail App Password for ${user} to SMTP_PASS in Server/.env.`
        );
        err.statusCode = 500;
        throw err;
    }

    if (process.env.SMTP_HOST) {
        return {
            user,
            transporter: nodemailer.createTransport({
                host: process.env.SMTP_HOST,
                port: Number(process.env.SMTP_PORT || 587),
                secure: Number(process.env.SMTP_PORT) === 465,
                auth: { user, pass },
            }),
        };
    }

    return {
        user,
        transporter: nodemailer.createTransport({
            service: 'gmail',
            auth: { user, pass },
        }),
    };
};

const sendOtpEmail = async ({ to, name, otp }) => {
    const { user, transporter } = createTransporter();

    await transporter.sendMail({
        from: process.env.SMTP_FROM || `MessMate <${user}>`,
        to,
        subject: 'MessMate PIN Recovery Code',
        text: `Hi ${name || 'Member'},\n\nYour 4-digit MessMate verification code is: ${otp}\nThis code is valid for 1 minute 30 seconds.\n`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 440px; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
                <h2 style="color: #086646; margin: 0 0 12px;">MessMate PIN Recovery</h2>
                <p style="color: #334155; font-size: 14px;">Hi ${name || 'Member'},</p>
                <p style="color: #334155; font-size: 14px;">Use this 4-digit verification code to reset your MessMate PIN:</p>
                <div style="margin: 18px 0; padding: 14px; text-align: center; background: #f3f6f8; border-radius: 10px; font-size: 28px; font-weight: 700; letter-spacing: 8px; color: #0f172a;">
                    ${otp}
                </div>
                <p style="color: #64748b; font-size: 12px;">This code is valid for 1 minute 30 seconds. If you didn&apos;t request this, you can ignore this email.</p>
            </div>
        `,
    });
};

module.exports = { sendOtpEmail };
