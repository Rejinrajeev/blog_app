const express = require('express');
const router = express.Router();
const {
    register,
    login,
    getMe,
    updateMe,
    changePassword,
    logout,
} = require('../controllers/userController');
const { protect } = require('../middleware/auth');

// Public routes
router.post('/register', register);
router.post('/login', login);

// Private routes (require authentication)
router.get('/me', protect, getMe);
router.put('/me', protect, updateMe);
router.put('/change-password',protect,changePassword);
router.post('/logout', protect, logout);
module.exports = router;