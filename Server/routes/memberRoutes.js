const express = require('express');
const {
    getMembers,
    createMember,
    updateMember,
    deleteMember,
} = require('../controllers/memberController');
const { adminOnly, protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, adminOnly);

router.route('/').get(getMembers).post(createMember);
router.route('/:id').put(updateMember).delete(deleteMember);

module.exports = router;
