const User = require('../Models/user');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sanitizeUser = (user) => {
    const now = new Date();
    const isTempLocked = Boolean(user.lockUntil && user.lockUntil > now);

    return {
        _id: user._id,
        name: user.name,
        email: user.email || '',
        room: user.room || '',
        mobile: user.mobile || '',
        diet: user.diet || 'Non-Veg',
        cycleStatus: user.cycleStatus || 'Active',
        role: user.role,
        isActive: user.isActive,
        isBlocked: Boolean(user.isBlocked),
        blockedAt: user.blockedAt || null,
        isTempLocked,
        lockUntil: isTempLocked ? user.lockUntil : null,
        isDeleted: Boolean(user.isDeleted),
        deletedAt: user.deletedAt || null,
        createdAt: user.createdAt,
    };
};

// GET /api/members?trashed=true|false&search=...
const getMembers = async (req, res) => {
    const search = String(req.query.search || '').trim();
    const showTrashed = req.query.trashed === 'true';

    const activeFilter = { isDeleted: { $ne: true } };
    const trashFilter = { isDeleted: true };
    const baseFilter = showTrashed ? trashFilter : activeFilter;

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

    const sortOrder = showTrashed ? { deletedAt: -1 } : { createdAt: 1 };

    const [members, activeCount, trashCount] = await Promise.all([
        User.find(queryFilter).select('-pin').sort(sortOrder),
        User.countDocuments(activeFilter),
        User.countDocuments(trashFilter),
    ]);

    res.json({
        members: members.map(sanitizeUser),
        total: activeCount,
        activeCount,
        trashCount,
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
        if (existingEmail.isDeleted) {
            res.status(409);
            throw new Error(
                'A member with this mail ID is in the Trash Bin. Restore them from Trash instead.'
            );
        }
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
    if (!member || member.isDeleted) {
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
            throw new Error(
                duplicateEmail.isDeleted
                    ? 'This mail ID belongs to a member in Trash Bin'
                    : 'Another member already uses this mail ID'
            );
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

// PATCH /api/members/:id/block
const toggleBlockMember = async (req, res) => {
    const member = await User.findById(req.params.id);
    if (!member || member.isDeleted) {
        res.status(404);
        throw new Error('Member not found');
    }

    if (String(member._id) === String(req.user._id)) {
        res.status(400);
        throw new Error('You cannot block your own active admin account');
    }

    const shouldBlock =
        typeof req.body?.blocked === 'boolean'
            ? req.body.blocked
            : !member.isBlocked;

    if (shouldBlock) {
        member.isBlocked = true;
        member.blockedAt = new Date();
    } else {
        member.isBlocked = false;
        member.blockedAt = null;
        member.failedLoginAttempts = 0;
        member.lockUntil = null;
    }

    await member.save();

    res.json({
        message: shouldBlock
            ? `${member.name} has been blocked`
            : `${member.name} has been unblocked`,
        member: sanitizeUser(member),
    });
};

// DELETE /api/members/:id (Soft delete -> moves to Trash Bin, never removes from MongoDB)
const deleteMember = async (req, res) => {
    const member = await User.findById(req.params.id);
    if (!member || member.isDeleted) {
        res.status(404);
        throw new Error('Member not found');
    }

    if (String(member._id) === String(req.user._id)) {
        res.status(400);
        throw new Error('You cannot move your own active admin account to Trash');
    }

    member.isDeleted = true;
    member.deletedAt = new Date();
    member.isActive = false;
    await member.save();

    res.json({
        message: `${member.name} moved to Trash Bin`,
        member: sanitizeUser(member),
    });
};

// PATCH /api/members/:id/restore
const restoreMember = async (req, res) => {
    const member = await User.findById(req.params.id);
    if (!member || !member.isDeleted) {
        res.status(404);
        throw new Error('Trashed member not found');
    }

    member.isDeleted = false;
    member.deletedAt = null;
    member.isActive = true;
    await member.save();

    res.json({
        message: `${member.name} restored from Trash Bin`,
        member: sanitizeUser(member),
    });
};

module.exports = {
    getMembers,
    createMember,
    updateMember,
    toggleBlockMember,
    deleteMember,
    restoreMember,
};
