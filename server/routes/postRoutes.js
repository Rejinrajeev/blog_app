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
const {
    addComment,
    getCommentsByPost,
    deleteComment,
} = require('../controllers/commentController');
const {
    toggleLike,
    getLikeInfo,
} = require('../controllers/likeController');
const { protect } = require('../middleware/auth');

// Public routes
router.get('/', getPosts);
router.get('/:id', getPostById);
router.get('/:id/comments', getCommentsByPost);
router.get('/:id/likes', getLikeInfo);

// Private routes
router.post('/', protect, createPost);
router.put('/:id', protect, updatePost);
router.delete('/:id', protect, deletePost);
router.post('/:id/comments', protect, addComment);
router.delete('/comments/:commentId', protect, deleteComment);
router.post('/:id/likes', protect, toggleLike);

module.exports = router;