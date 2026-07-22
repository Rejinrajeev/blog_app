const express = require('express');
const router = express.Router();
const {
    getAllUsers,
    updateUserByAdmin,
    deleteUserByAdmin,
    getAllPostsAdmin,
    updatePostByAdmin,
    deletePostByAdmin,
    adminLogin,
} = require('../controllers/adminController');
const { protect, admin } = require('../middleware/auth');


// Public Admin login route
router.post('/login', adminLogin);

// All routes below require authentication AND admin role
router.use(protect, admin);

// User management
router.get('/users', getAllUsers);
router.put('/users/:id', updateUserByAdmin);
router.delete('/users/:id', deleteUserByAdmin);

// Post management
router.get('/posts', getAllPostsAdmin);
router.put('/posts/:id', updatePostByAdmin);
router.delete('/posts/:id', deletePostByAdmin);

module.exports = router;