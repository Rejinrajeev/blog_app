const User = require('../models/userModel');
const Post = require('../models/postModel');
const paginate = require('../utils/pagination');
const { generateToken } = require('../utils/jwt');

// ==================== USER MANAGEMENT ====================

// @desc    Get all users (with pagination)
// @route   GET /admin/users
// @access  Private (Admin only)
const getAllUsers = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Admin access required',
            });
        }

        const { page, limit, sort } = req.query;
        const options = {
            page: page || 1,
            limit: limit || 10,
            sort: sort ? { [sort]: -1 } : { createdAt: -1 },
            select: '-password -__v',
        };

        const result = await paginate(User, {}, options);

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

// @desc    Update a user (by admin)
// @route   PUT /admin/users/:id
// @access  Private (Admin only)
const updateUserByAdmin = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Admin access required',
            });
        }

        const { id } = req.params;
        const { name, email, role } = req.body; // status removed – not in schema

        // Prevent admin from demoting themselves
        if (id === req.user._id.toString() && role && role !== 'admin') {
            return res.status(400).json({
                success: false,
                message: 'You cannot demote yourself from admin',
            });
        }

        const user = await User.findByIdAndUpdate(
            id,
            { name, email, role },
            { new: true, runValidators: true }
        ).select('-password');

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found',
            });
        }

        res.status(200).json({
            success: true,
            data: user,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

// @desc    Delete a user (by admin)
// @route   DELETE /admin/users/:id
// @access  Private (Admin only)
const deleteUserByAdmin = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Admin access required',
            });
        }

        const { id } = req.params;

        // Prevent admin from deleting themselves
        if (id === req.user._id.toString()) {
            return res.status(400).json({
                success: false,
                message: 'You cannot delete your own admin account',
            });
        }

        const user = await User.findByIdAndDelete(id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found',
            });
        }

        res.status(200).json({
            success: true,
            message: 'User deleted successfully',
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

// ==================== POST MANAGEMENT ====================

// @desc    Get all posts (admin view – includes all statuses, all authors)
// @route   GET /admin/posts
// @access  Private (Admin only)
const getAllPostsAdmin = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Admin access required',
            });
        }

        const { page, limit, sort, status, author } = req.query;

        const filter = {};
        if (status) filter.status = status;
        if (author) filter.author = author;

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

// @desc    Update ANY post (by admin)
// @route   PUT /admin/posts/:id
// @access  Private (Admin only)
const updatePostByAdmin = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Admin access required',
            });
        }

        const { id } = req.params;
        const { title, content, featuredImage, categories, status, publishDate } = req.body;

        const post = await Post.findById(id);
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
            });
        }

        // Admin can update any field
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

// @desc    Delete ANY post (by admin)
// @route   DELETE /admin/posts/:id
// @access  Private (Admin only)
const deletePostByAdmin = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Admin access required',
            });
        }

        const { id } = req.params;

        const post = await Post.findById(id);
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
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

// @desc    Admin login
// @route   POST /admin/login
// @access  Public
const adminLogin = async (req, res) => {
    try {
        const { username, email, password } = req.body;
        const lookup = email || username;

        if (!lookup || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide username/email and password',
            });
        }

        const user = await User.findOne({ $or: [{ email: lookup }, { name: lookup }] }).select('+password');
        if (!user || (user.role !== 'admin' && user.role !== 'superadmin')) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials or unauthorized access',
            });
        }

        const isPasswordMatch = await user.comparePassword(password);
        if (!isPasswordMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials',
            });
        }

        const token = generateToken(user._id);

        res.status(200).json({
            success: true,
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
            }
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
    getAllUsers,
    updateUserByAdmin,
    deleteUserByAdmin,
    getAllPostsAdmin,
    updatePostByAdmin,
    deletePostByAdmin,
    adminLogin,
};