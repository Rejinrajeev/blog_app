// routes/postRoutes.js
const express = require('express');
const router = express.Router();
const {
    createPost,
    getPosts,
    getPostById,
    updatePost,
    deletePost,
} = require('../controllers/postController');
const { protect } = require('../middleware/auth');

// Public routes (no authentication required)
router.get('/', getPosts);
router.get('/:slug', getPostById);

// Private routes (authentication required)
router.post('/', protect, createPost);
router.put('/:id', protect, updatePost);
router.delete('/:id', protect, deletePost);

module.exports = router;