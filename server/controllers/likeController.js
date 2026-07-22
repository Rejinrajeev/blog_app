const Like = require('../models/likeModel');
const Post = require('../models/postModel');
const { verifyToken } = require('../utils/jwt');

// @desc    Toggle like for a post (Like/Unlike)
// @route   POST /api/posts/:id/likes
// @access  Private
const toggleLike = async (req, res) => {
    try {
        const postId = req.params.id;
        const userId = req.user._id;

        // Verify post exists
        const post = await Post.findById(postId);
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
            });
        }

        // Check if already liked
        const existingLike = await Like.findOne({ post: postId, user: userId });

        let liked = false;
        if (existingLike) {
            // Already liked, so unlike it
            await existingLike.deleteOne();
            liked = false;
        } else {
            // Not liked yet, so like it
            await Like.create({ post: postId, user: userId });
            liked = true;
        }

        // Get total likes count
        const likeCount = await Like.countDocuments({ post: postId });

        res.status(200).json({
            success: true,
            liked,
            likeCount,
        });
    } catch (error) {
        console.error('Error toggling like:', error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

// @desc    Get like information for a post
// @route   GET /api/posts/:id/likes
// @access  Public (Optional auth)
const getLikeInfo = async (req, res) => {
    try {
        const postId = req.params.id;

        // Get total likes count
        const likeCount = await Like.countDocuments({ post: postId });

        // Optional: Check if request includes authorization token to see if current user liked it
        let hasLiked = false;
        let token;
        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }

        if (token) {
            const decoded = verifyToken(token);
            if (decoded) {
                const existingLike = await Like.findOne({ post: postId, user: decoded.id });
                if (existingLike) {
                    hasLiked = true;
                }
            }
        }

        res.status(200).json({
            success: true,
            likeCount,
            hasLiked,
        });
    } catch (error) {
        console.error('Error getting like info:', error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

module.exports = {
    toggleLike,
    getLikeInfo,
};
