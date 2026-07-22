const mongoose = require('mongoose');
const Post = require('../models/postModel');
const User = require('../models/userModel');
const { verifyToken } = require('../utils/jwt');
const paginate = require('../utils/pagination');

// @desc    Create a new post
// @route   POST /api/posts
// @access  Private
const createPost = async (req, res) => {
    try {
        const { title, content, featuredImage, categories, status, publishDate } = req.body;

        const postData = {
            title,
            content,
            featuredImage: featuredImage || '',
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

        const filter = {};
        if (status) filter.status = status;
        if (author) filter.author = author;
        if (category) filter.categories = { $in: [category] };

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

// @desc    Get a single post by ID
// @route   GET /api/posts/:id
// @access  Public
const getPostById = async (req, res) => {
    try {
        const { id } = req.params;

        // Try extracting user optionally for EJS template compatibility
        let user = req.user || null;
        if (!user && req.cookies && req.cookies.token) {
            try {
                const decoded = verifyToken(req.cookies.token);
                if (decoded) {
                    user = await User.findById(decoded.id).select('-password');
                }
            } catch (e) {}
        }
        res.locals.user = user;

        const post = await Post.findById(id).populate('author', 'name email');
        if (!post) {
            if (req.accepts('html', 'json') === 'html') {
                return res.status(404).render('404', { title: 'Not Found', user });
            }
            return res.status(404).json({
                success: false,
                message: 'Post not found',
            });
        }

        // Increment views
        post.views += 1;
        await post.save();

        if (req.accepts('html', 'json') === 'html') {
            return res.render('show', {
                title: post.title,
                post,
                user
            });
        }

        res.status(200).json({
            success: true,
            data: post,
        });
    } catch (error) {
        console.error(error);
        if (req.accepts('html', 'json') === 'html') {
            return res.status(500).render('500', { title: 'Server Error', user: req.user || null });
        }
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
        const { title, content, featuredImage, categories, status, publishDate } = req.body;

        let post = await Post.findById(id);
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
            });
        }

        // Authorization: only author or admin
        if (post.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to update this post',
            });
        }

        // Update fields
        post.title = title || post.title;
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

        // Authorization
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