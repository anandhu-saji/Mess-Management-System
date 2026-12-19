const express = require('express');
const {
    getMembers,
    createMember,
    updateMember,
    toggleBlockMember,
    deleteMember,
    restoreMember,
} = require('../controllers/memberController');
const { adminOnly, protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, adminOnly);

router.route('/').get(getMembers).post(createMember);
router.route('/:id').put(updateMember).delete(deleteMember);
router.patch('/:id/block', toggleBlockMember);
router.patch('/:id/restore', restoreMember);

module.exports = router;
