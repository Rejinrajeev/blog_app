const Post = require('../models/postModel');
const Category = require('../models/categoryModel');
const slugify = require('slugify');
const mongoose = require('mongoose');

// @desc    Create a new post
// @route   POST /api/posts
// @access  Private (Authenticated user)
const createPost = async (req, res) => {
    try {
        const { title, excerpt, content, categories, status, publishDate, featuredImage } = req.body;

        // Validate required fields
        if (!title || !content) {
            return res.status(400).json({
                success: false,
                message: 'Title and content are required',
            });
        }

        // Generate slug from title (or use provided slug)
        let slug = slugify(title, { lower: true, strict: true });
        // Ensure slug uniqueness (if slug already exists, append a number)
        const existingPost = await Post.findOne({ slug });
        if (existingPost) {
            slug = `${slug}-${Date.now().toString().slice(-4)}`;
        }

        // If categories are provided, verify they exist 
        if (categories && categories.length > 0) {
            const categoryCount = await Category.countDocuments({ _id: { $in: categories } });
            if (categoryCount !== categories.length) {
                return res.status(400).json({
                    success: false,
                    message: 'One or more categories do not exist',
                });
            }
        }

        // Create post
        const post = await Post.create({
            title,
            slug,
            excerpt: excerpt || content.substring(0, 200), // Auto-generate excerpt if not provided
            content,
            author: req.user._id, // From protect middleware
            categories: categories || [],
            status: status || 'draft',
            publishDate: status === 'published' ? (publishDate || Date.now()) : null,
            featuredImage: featuredImage || '',
        });

        // Populate author and categories for response
        const populatedPost = await Post.findById(post._id)
            .populate('author', 'name email')
            .populate('categories', 'name slug');

        res.status(201).json({
            success: true,
            post: populatedPost,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

// @desc    Get all posts (with filtering and pagination)
// @route   GET /api/posts
// @access  Public 
const getPosts = async (req, res) => {
    try {
        // Query parameters for filtering
        const { status, category, author, search, page = 1, limit = 10 } = req.query;

        // Build filter object
        const filter = {};

        // If user is not authenticated, only show published posts
        if (!req.user) {
            filter.status = 'published';
        } else {
            // If authenticated, allow filtering by status
            if (status) {
                filter.status = status;
            } else {
                if (!req.query.status) {
                    filter.status = { $in: ['published', 'draft'] };
                }
            }
        }

        // Filter by category
        if (category) {
            filter.categories = category;
        }

        // Filter by author
        if (author) {
            filter.author = author;
        }

        // Search in title and excerpt
        if (search) {
            filter.$or = [
                { title: { $regex: search, $options: 'i' } },
                { excerpt: { $regex: search, $options: 'i' } },
                { content: { $regex: search, $options: 'i' } },
            ];
        }

        // If authenticated user is not admin, and they request drafts, only show their own drafts
        if (req.user && req.user.role !== 'admin' && status === 'draft') {
            filter.author = req.user._id;
        }

        // Pagination
        const skip = (page - 1) * limit;
        const total = await Post.countDocuments(filter);

        const posts = await Post.find(filter)
            .populate('author', 'name email')
            .populate('categories', 'name slug')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(parseInt(limit));

        res.status(200).json({
            success: true,
            total,
            page: parseInt(page),
            limit: parseInt(limit),
            totalPages: Math.ceil(total / limit),
            posts,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

// @desc    Get a single post by slug or ID
// @route   GET /api/posts/:slug
// @access  Public (but only published posts, or if author/admin, can see draft)
const getPostById = async (req, res) => {
    try {
        const { slug } = req.params;

        // Find by slug or fallback to ID if slug is an ObjectId
        let post;
        if (mongoose.Types.ObjectId.isValid(slug)) {
            post = await Post.findById(slug);
        } else {
            post = await Post.findOne({ slug });
        }

        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
            });
        }

        // Check visibility: if status is draft, only author or admin can view
        if (post.status === 'draft') {
            if (!req.user || (req.user._id.toString() !== post.author.toString() && req.user.role !== 'admin')) {
                return res.status(403).json({
                    success: false,
                    message: 'You do not have permission to view this post',
                });
            }
        }

        // Increment views (optional)
        // post.views += 1;
        // await post.save({ validateBeforeSave: false });

        await post.populate('author', 'name email');
        await post.populate('categories', 'name slug');

        res.status(200).json({
            success: true,
            post,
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
// @access  Private (Author or Admin)
const updatePost = async (req, res) => {
    try {
        const { id } = req.params;
        const { title, excerpt, content, categories, status, publishDate, featuredImage } = req.body;

        // Find the post
        const post = await Post.findById(id);
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
            });
        }

        // Authorization: only author or admin can update
        if (post.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'You are not authorized to update this post',
            });
        }

        // Update fields
        if (title) {
            post.title = title;
            // Regenerate slug if title changes
            let newSlug = slugify(title, { lower: true, strict: true });
            // Check uniqueness (exclude current post)
            const existingPost = await Post.findOne({ slug: newSlug, _id: { $ne: id } });
            if (existingPost) {
                newSlug = `${newSlug}-${Date.now().toString().slice(-4)}`;
            }
            post.slug = newSlug;
        }

        if (excerpt !== undefined) post.excerpt = excerpt;
        if (content) post.content = content;
        if (categories) {
            // Verify categories exist
            const categoryCount = await Category.countDocuments({ _id: { $in: categories } });
            if (categoryCount !== categories.length) {
                return res.status(400).json({
                    success: false,
                    message: 'One or more categories do not exist',
                });
            }
            post.categories = categories;
        }
        if (status) {
            post.status = status;
            if (status === 'published') {
                post.publishDate = publishDate || Date.now();
            } else {
                post.publishDate = null;
            }
        }
        if (featuredImage !== undefined) post.featuredImage = featuredImage;

        await post.save();

        // Populate for response
        await post.populate('author', 'name email');
        await post.populate('categories', 'name slug');

        res.status(200).json({
            success: true,
            post,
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
// @access  Private (Author or Admin)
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
                message: 'You are not authorized to delete this post',
            });
        }

        await post.deleteOne();

        // Optionally delete associated likes and comments (cascade)
        // await Interaction.deleteMany({ post: id });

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