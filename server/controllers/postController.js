const mongoose = require('mongoose');
const Post = require('../models/postModel');
const paginate = require('../utils/pagination');

// @desc    Create a new post
// @route   POST /api/posts
// @access  Private
const createPost = async (req, res) => {
    try {
        const { title, slug, excerpt, content, featuredImage, categories, status, publishDate } = req.body;

        // Ensure author is the logged-in user
        const postData = {
            title,
            slug,
            excerpt,
            content,
            featuredImage,
            categories: categories || [],
            status,
            publishDate,
            author: req.user._id,
        };

        const post = await Post.create(postData);

        res.status(201).json({
            success: true,
            data: post,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

// @desc    Get all posts with pagination & filters
// @route   GET /api/posts
// @access  Public
const getPosts = async (req, res) => {
    try {
        const { page, limit, sort, status, category, author } = req.query;

        // Build filter
        const filter = {};
        if (status) filter.status = status;
        if (author) filter.author = author;
        if (category) filter.categories = { $in: [category] };

        // Pagination options
        const options = {
            page: page || 1,
            limit: limit || 10,
            sort: sort ? { [sort]: -1 } : { createdAt: -1 },
            populate: 'author',
            select: '-__v',
        };

        const result = await paginate(Post, filter, options);

        res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

// @desc    Get a single post by ID or slug
// @route   GET /api/posts/:id
// @access  Public
const getPostById = async (req, res) => {
    try {
        const { id } = req.params;
        let post;

        // Try to find by ID, else by slug
        if (mongoose.Types.ObjectId.isValid(id)) {
            post = await Post.findById(id).populate('author', 'name email');
        } else {
            post = await Post.findOne({ slug: id }).populate('author', 'name email');
        }

        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
            });
        }

        // Increment views (optional)
        post.views += 1;
        await post.save();

        res.status(200).json({
            success: true,
            data: post,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

// @desc    Update a post
// @route   PUT /api/posts/:id
// @access  Private (only author or admin)
const updatePost = async (req, res) => {
    try {
        const { id } = req.params;
        const { title, slug, excerpt, content, featuredImage, categories, status, publishDate } = req.body;

        let post = await Post.findById(id);
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
            });
        }

        // Check authorization: only author or admin can update
        if (post.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to update this post',
            });
        }

        // Update fields
        post.title = title || post.title;
        post.slug = slug || post.slug;
        post.excerpt = excerpt || post.excerpt;
        post.content = content || post.content;
        post.featuredImage = featuredImage || post.featuredImage;
        post.categories = categories || post.categories;
        post.status = status || post.status;
        post.publishDate = publishDate || post.publishDate;

        await post.save();

        res.status(200).json({
            success: true,
            data: post,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

// @desc    Delete a post
// @route   DELETE /api/posts/:id
// @access  Private (only author or admin)
const deletePost = async (req, res) => {
    try {
        const { id } = req.params;

        const post = await Post.findById(id);
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
            });
        }

        // Check authorization
        if (post.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to delete this post',
            });
        }

        await post.deleteOne();

        res.status(200).json({
            success: true,
            message: 'Post deleted successfully',
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

module.exports = {
    createPost,
    getPosts,
    getPostById,
    updatePost,
    deletePost,
};