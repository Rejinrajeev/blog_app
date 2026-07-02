const mongoose = require('mongoose');

const postSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
        },
        slug: {
            type: String,
            unique: true,
            lowercase: true,
            trim: true,
        },
        excerpt: {
            type: String,
            required: true,
            maxlength: 200,
        },
        content: {
            type: String,
            required: true,
        },
        featuredImage: {
            type: String,
            default: '',
        },
        author: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        categories: {
            type: [String],
            default: [],
        },
        status: {
            type: String,
            enum: ['draft', 'published', 'archived'],
            default: 'draft',
        },
        publishDate: {
            type: Date,
            default: null,
        },
        views: {
            type: Number,
            default: 0,
        },
    },
    { timestamps: true }
);

postSchema.pre('save', function() {
    if (!this.slug && this.title) {
        this.slug = this.title
            .toLowerCase()
            .replace(/[^a-zA-Z0-9]/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '');
    }
    // No next() needed – Mongoose will continue automatically
});

module.exports = mongoose.model('Post', postSchema);