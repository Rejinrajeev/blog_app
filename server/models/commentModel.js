// models/Comment.js
const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
    {
        post: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Post',
            required: true,
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        content: {
            type: String,
            required: true,
            trim: true,
            maxlength: 500, // Keep it simple
        },
        parentComment: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Comment', // For replies (nested)
            default: null,
        },
        status: {
            type: String,
            enum: ['pending', 'approved', 'spam'],
            default: 'approved', // or 'pending' if you want moderation
        },
    },
    { timestamps: true }
);

// Index for fetching comments quickly by post
commentSchema.index({ post: 1, createdAt: -1 });

module.exports = mongoose.model('Comment', commentSchema);