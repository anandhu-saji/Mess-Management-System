const User = require('../Models/user');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sanitizeUser = (user) => ({
    _id: user._id,
    name: user.name,
    email: user.email || '',
    room: user.room || '',
    mobile: user.mobile || '',
    diet: user.diet || 'Non-Veg',
    cycleStatus: user.cycleStatus || 'Active',
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
});

// GET /api/members
const getMembers = async (req, res) => {
    const search = String(req.query.search || '').trim();
    const baseFilter = { isActive: true };

    let queryFilter = baseFilter;
    if (search) {
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escaped, 'i');
        queryFilter = {
            ...baseFilter,
            $or: [
                { name: regex },
                { email: regex },
                { room: regex },
                { mobile: regex },
            ],
        };
    }

    const [members, total] = await Promise.all([
        User.find(queryFilter).select('-pin').sort({ createdAt: 1 }),
        User.countDocuments(baseFilter),
    ]);

    res.json({
        members: members.map(sanitizeUser),
        total,
    });
};

// POST /api/members
const createMember = async (req, res) => {
    const { name, email, room, mobile, pin, diet, cycleStatus, role } =
        req.body;

    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '')
        .trim()
        .toLowerCase();
    const cleanRoom = String(room || '').trim();
    const rawMobile = String(mobile || '').trim();
    const cleanMobile = rawMobile.replace(/\D/g, '').slice(-10);
    const cleanPin = String(pin || '').trim();

    if (!cleanName) {
        res.status(400);
        throw new Error('Member name is required');
    }

    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
        res.status(400);
        throw new Error('Enter a valid mail ID');
    }

    if (rawMobile && cleanMobile.length !== 10) {
        res.status(400);
        throw new Error('Mobile number must be 10 digits');
    }

    if (!/^\d{4}$/.test(cleanPin)) {
        res.status(400);
        throw new Error('Enter a valid 4-digit PIN');
    }

    const existingEmail = await User.findOne({ email: cleanEmail });
    if (existingEmail) {
        res.status(409);
        throw new Error('A member with this mail ID already exists');
    }

    const member = await User.create({
        name: cleanName,
        email: cleanEmail,
        room: cleanRoom,
        mobile: rawMobile ? cleanMobile : '',
        pin: cleanPin,
        diet: ['Non-Veg', 'Veg', 'Eggetarian'].includes(diet)
            ? diet
            : 'Non-Veg',
        cycleStatus: ['Active', 'Due'].includes(cycleStatus)
            ? cycleStatus
            : 'Active',
        role: role === 'admin' ? 'admin' : 'member',
    });

    res.status(201).json({
        member: sanitizeUser(member),
    });
};

// PUT /api/members/:id
const updateMember = async (req, res) => {
    const member = await User.findById(req.params.id);
    if (!member) {
        res.status(404);
        throw new Error('Member not found');
    }

    const { name, email, room, mobile, pin, diet, cycleStatus, role } =
        req.body;

    if (name !== undefined) {
        const cleanName = String(name).trim();
        if (!cleanName) {
            res.status(400);
            throw new Error('Member name cannot be empty');
        }
        member.name = cleanName;
    }

    if (email !== undefined) {
        const cleanEmail = String(email || '')
            .trim()
            .toLowerCase();
        if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
            res.status(400);
            throw new Error('Enter a valid mail ID');
        }
        const duplicateEmail = await User.findOne({
            email: cleanEmail,
            _id: { $ne: member._id },
        });
        if (duplicateEmail) {
            res.status(409);
            throw new Error('Another member already uses this mail ID');
        }
        member.email = cleanEmail;
    }

    if (room !== undefined) {
        member.room = String(room).trim();
    }

    if (mobile !== undefined) {
        const rawMobile = String(mobile || '').trim();
        const cleanMobile = rawMobile.replace(/\D/g, '').slice(-10);
        if (rawMobile && cleanMobile.length !== 10) {
            res.status(400);
            throw new Error('Mobile number must be 10 digits');
        }
        member.mobile = rawMobile ? cleanMobile : '';
    }

    if (pin !== undefined && String(pin).trim() !== '') {
        const cleanPin = String(pin).trim();
        if (!/^\d{4}$/.test(cleanPin)) {
            res.status(400);
            throw new Error('PIN must be 4 digits');
        }
        member.pin = cleanPin;
    }

    if (diet !== undefined && ['Non-Veg', 'Veg', 'Eggetarian'].includes(diet)) {
        member.diet = diet;
    }

    if (cycleStatus !== undefined && ['Active', 'Due'].includes(cycleStatus)) {
        member.cycleStatus = cycleStatus;
    }

    if (role !== undefined && ['member', 'admin'].includes(role)) {
        if (
            String(member._id) === String(req.user._id) &&
            role !== 'admin'
        ) {
            res.status(400);
            throw new Error('You cannot remove admin role from your own account');
        }
        member.role = role;
    }

    await member.save();

    res.json({
        member: sanitizeUser(member),
    });
};

// DELETE /api/members/:id
const deleteMember = async (req, res) => {
    const member = await User.findById(req.params.id);
    if (!member) {
        res.status(404);
        throw new Error('Member not found');
    }

    if (String(member._id) === String(req.user._id)) {
        res.status(400);
        throw new Error('You cannot remove your own active admin account');
    }

    await member.deleteOne();

    res.json({
        message: 'Member removed successfully',
        id: member._id,
    });
};

module.exports = {
    getMembers,
    createMember,
    updateMember,
    deleteMember,
};
