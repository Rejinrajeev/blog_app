const Comment = require('../models/commentModel');
const Post = require('../models/postModel');

// @desc    Add a comment to a post
// @route   POST /api/posts/:id/comments
// @access  Private
const addComment = async (req, res) => {
    try {
        const { content, parentComment } = req.body;
        const postId = req.params.id;

        // Verify post exists
        const post = await Post.findById(postId);
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
            });
        }

        // Create comment
        const comment = await Comment.create({
            post: postId,
            user: req.user._id,
            content,
            parentComment: parentComment || null,
        });

        // Populate user details for returning
        const populatedComment = await Comment.findById(comment._id).populate('user', 'name email');

        res.status(201).json({
            success: true,
            data: populatedComment,
        });
    } catch (error) {
        console.error('Error adding comment:', error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

// @desc    Get comments for a post
// @route   GET /api/posts/:id/comments
// @access  Public
const getCommentsByPost = async (req, res) => {
    try {
        const postId = req.params.id;

        // Get comments sorted chronologically
        const comments = await Comment.find({ post: postId, status: 'approved' })
            .populate('user', 'name email')
            .sort({ createdAt: 1 });

        res.status(200).json({
            success: true,
            count: comments.length,
            data: comments,
        });
    } catch (error) {
        console.error('Error fetching comments:', error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

// @desc    Delete a comment
// @route   DELETE /api/posts/comments/:commentId
// @access  Private (Comment author or Admin)
const deleteComment = async (req, res) => {
    try {
        const { commentId } = req.params;

        const comment = await Comment.findById(commentId);
        if (!comment) {
            return res.status(404).json({
                success: false,
                message: 'Comment not found',
            });
        }

        // Check ownership or admin role
        if (comment.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to delete this comment',
            });
        }

        await comment.deleteOne();

        res.status(200).json({
            success: true,
            message: 'Comment deleted successfully',
        });
    } catch (error) {
        console.error('Error deleting comment:', error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

module.exports = {
    addComment,
    getCommentsByPost,
    deleteComment,
};
