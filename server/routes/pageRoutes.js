const express = require('express');
const router = express.Router();

// Expose token to all templates rendered via pageRoutes
router.use((req, res, next) => {
    res.locals.token = req.cookies?.token || null;
    next();
});

const Post = require('../models/postModel');
const User = require('../models/userModel');
const Comment = require('../models/commentModel');
const { verifyToken } = require('../utils/jwt');
const { getPostById } = require('../controllers/postController');

// Helper to translate redirect error query parameters into user-friendly messages
function getFriendlyError(code) {
    switch (code) {
        case 'login_required': return 'Please sign in to access this page.';
        case 'invalid_session': return 'Your session has expired. Please sign in again.';
        case 'admin_required': return 'Access denied. Administrator privileges required.';
        case 'user_not_found': return 'User account not found.';
        case 'server_error': return 'An unexpected server error occurred.';
        case 'post_not_found': return 'Requested blog post was not found.';
        case 'missing_fields': return 'Please fill in all required fields.';
        case 'email_taken': return 'This email address is already in use.';
        case 'password_too_short': return 'Password must be at least 6 characters long.';
        case 'incorrect_password': return 'The current password you entered is incorrect.';
        case 'unauthorized': return 'You are not authorized to perform this action.';
        default: return 'An error occurred.';
    }
}

// Helper to translate redirect success query parameters into user-friendly messages
function getFriendlySuccess(code) {
    switch (code) {
        case 'logged_out': return 'You have logged out successfully.';
        case 'post_created': return 'Article created successfully!';
        case 'post_updated': return 'Article updated successfully!';
        case 'post_deleted': return 'Article deleted successfully!';
        case 'user_updated': return 'User role updated successfully!';
        case 'user_deleted': return 'User account deleted successfully!';
        case 'profile_updated': return 'Your profile details have been updated successfully!';
        case 'password_updated': return 'Your password has been changed successfully!';
        default: return 'Operation completed successfully.';
    }
}

// ============================================
// Page Authentication Middleware
// ============================================
const protectPage = async (req, res, next) => {
    try {
        let token = req.cookies.token;
        if (!token) {
            return res.redirect('/?error=login_required');
        }

        const decoded = verifyToken(token);
        if (!decoded) {
            return res.redirect('/?error=invalid_session');
        }

        const user = await User.findById(decoded.id).select('-password');
        if (!user) {
            return res.redirect('/?error=user_not_found');
        }

        req.user = user;
        res.locals.user = user; // Expose user to EJS
        next();
    } catch (error) {
        console.error('Page authentication error:', error);
        res.redirect('/?error=server_error');
    }
};

const adminPage = (req, res, next) => {
    if (req.user && (req.user.role === 'admin' || req.user.role === 'superadmin')) {
        next();
    } else {
        res.redirect('/?error=admin_required');
    }
};

// Optional: Extract logged in user if cookie is present (for navbar toggle)
const extractUserOptionally = async (req, res, next) => {
    try {
        let token = req.cookies.token;
        if (token) {
            const decoded = verifyToken(token);
            if (decoded) {
                const user = await User.findById(decoded.id).select('-password');
                if (user) {
                    req.user = user;
                    res.locals.user = user;
                }
            }
        }
    } catch (e) {}
    next();
};

// ============================================
// Public Page Routes
// ============================================

// @desc    Render home page with paginated published posts
// @route   GET / and GET /posts
const renderHome = async (req, res) => {
    try {
        const errorMsg = req.query.error ? getFriendlyError(req.query.error) : null;
        const successMsg = req.query.success ? getFriendlySuccess(req.query.success) : null;

        const page = parseInt(req.query.page, 10) || 1;
        const limit = 6;
        const skip = (page - 1) * limit;
        
        const total = await Post.countDocuments({ status: 'published' });
        const totalPages = Math.ceil(total / limit);

        const posts = await Post.find({ status: 'published' })
            .populate('author', 'name email')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        res.render("index", {
            title: "Home",
            posts,
            currentPage: page,
            totalPages,
            error: errorMsg,
            success: successMsg
        });
    } catch (error) {
        console.error('Error loading home page:', error);
        res.status(500).send('Server error');
    }
};

router.get('/', extractUserOptionally, renderHome);
router.get('/posts', extractUserOptionally, renderHome);

// @desc    Render single post page (using getPostById controller)
// @route   GET /posts/:id
router.get('/posts/:id', getPostById);

// @desc    Render user dashboard page
// @route   GET /dashboard
router.get('/dashboard', protectPage, async (req, res) => {
    try {
        const errorMsg = req.query.error ? getFriendlyError(req.query.error) : null;
        const successMsg = req.query.success ? getFriendlySuccess(req.query.success) : null;

        // Fetch user's own posts
        const posts = await Post.find({ author: req.user._id }).sort({ createdAt: -1 });

        // Calculate stats
        const totalPosts = posts.length;
        const publishedPosts = posts.filter(p => p.status === 'published').length;
        const drafts = posts.filter(p => p.status === 'draft').length;
        const totalViews = posts.reduce((sum, p) => sum + (p.views || 0), 0);

        res.render('pages/dashboard', { 
            title: 'Dashboard',
            user: req.user,
            posts,
            stats: {
                totalPosts,
                publishedPosts,
                drafts,
                totalViews
            },
            error: errorMsg,
            success: successMsg
        });
    } catch (error) {
        console.error('Error loading user dashboard:', error);
        res.status(500).render('500', { title: 'Server Error', user: req.user || null });
    }
});

// ============================================
// Admin Dashboard & CRUD Page Routes
// ============================================

// @desc    Render admin dashboard
// @route   GET /admin
router.get('/admin', protectPage, adminPage, async (req, res) => {
    try {
        const errorMsg = req.query.error ? getFriendlyError(req.query.error) : null;
        const successMsg = req.query.success ? getFriendlySuccess(req.query.success) : null;

        const totalPosts = await Post.countDocuments();
        const totalUsers = await User.countDocuments();
        const totalComments = await Comment.countDocuments();

        const recentPosts = await Post.find()
            .populate('author', 'name')
            .sort({ createdAt: -1 })
            .limit(5);

        res.render('admin/dashboard', {
            title: 'Admin Dashboard',
            stats: { totalPosts, totalUsers, totalComments },
            recentPosts,
            error: errorMsg,
            success: successMsg
        });
    } catch (error) {
        console.error('Error loading admin dashboard:', error);
        res.status(500).render('500', { title: 'Server Error', user: req.user || null });
    }
});

// @desc    List all posts (admin view)
// @route   GET /admin/posts
router.get('/admin/posts', protectPage, adminPage, async (req, res) => {
    try {
        const errorMsg = req.query.error ? getFriendlyError(req.query.error) : null;
        const successMsg = req.query.success ? getFriendlySuccess(req.query.success) : null;

        const posts = await Post.find()
            .populate('author', 'name')
            .sort({ createdAt: -1 });

        res.render('admin/posts/index', {
            title: 'Manage Posts',
            posts,
            error: errorMsg,
            success: successMsg
        });
    } catch (error) {
        console.error('Error listing admin posts:', error);
        res.status(500).render('500', { title: 'Server Error', user: req.user || null });
    }
});

// @desc    Render create post form
// @route   GET /admin/posts/create
router.get('/admin/posts/create', protectPage, adminPage, (req, res) => {
    res.render('admin/posts/create', {
        title: 'Create New Post',
        post: null
    });
});

// @desc    Create new post submission
// @route   POST /admin/posts
router.post('/admin/posts', protectPage, adminPage, async (req, res) => {
    try {
        const { title, content, excerpt, status, categories, featuredImage } = req.body;
        
        const categoryArray = categories
            ? categories.split(',').map(c => c.trim()).filter(c => c.length > 0)
            : [];

        await Post.create({
            title,
            content,
            excerpt: excerpt || content.replace(/<[^>]*>/g, '').substring(0, 150),
            status: status || 'draft',
            categories: categoryArray,
            featuredImage: featuredImage || '',
            author: req.user._id
        });

        res.redirect('/admin/posts?success=post_created');
    } catch (error) {
        console.error('Error creating post:', error);
        res.status(500).render('500', { title: 'Server Error', user: req.user || null });
    }
});

// @desc    Render edit post form
// @route   GET /admin/posts/:id/edit
router.get('/admin/posts/:id/edit', protectPage, adminPage, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (!post) {
            return res.redirect('/admin/posts?error=post_not_found');
        }

        res.render('admin/posts/edit', {
            title: 'Edit Post',
            post
        });
    } catch (error) {
        console.error('Error fetching post for edit:', error);
        res.status(500).render('500', { title: 'Server Error', user: req.user || null });
    }
});

// @desc    Update post submission
// @route   POST /admin/posts/:id/edit (form action fallback) or PUT /admin/posts/:id
const updatePostHandler = async (req, res) => {
    try {
        const { title, content, excerpt, status, categories, featuredImage } = req.body;
        
        const categoryArray = categories
            ? (Array.isArray(categories) ? categories : categories.split(',').map(c => c.trim()).filter(c => c.length > 0))
            : [];

        const post = await Post.findById(req.params.id);
        if (!post) {
            return res.redirect('/admin/posts?error=post_not_found');
        }

        post.title = title || post.title;
        post.content = content || post.content;
        post.excerpt = excerpt || post.excerpt;
        post.status = status || post.status;
        post.categories = categoryArray;
        post.featuredImage = featuredImage !== undefined ? featuredImage : post.featuredImage;

        await post.save();

        res.redirect('/admin/posts?success=post_updated');
    } catch (error) {
        console.error('Error updating post:', error);
        res.status(500).render('500', { title: 'Server Error', user: req.user || null });
    }
};

router.post('/admin/posts/:id/edit', protectPage, adminPage, updatePostHandler);
router.put('/admin/posts/:id', protectPage, adminPage, updatePostHandler);

// @desc    Delete post
// @route   POST /admin/posts/:id/delete or DELETE /admin/posts/:id
const deletePostHandler = async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (!post) {
            return res.redirect('/admin/posts?error=post_not_found');
        }

        await post.deleteOne();
        res.redirect('/admin/posts?success=post_deleted');
    } catch (error) {
        console.error('Error deleting post:', error);
        res.status(500).render('500', { title: 'Server Error', user: req.user || null });
    }
};

router.post('/admin/posts/:id/delete', protectPage, adminPage, deletePostHandler);
router.delete('/admin/posts/:id', protectPage, adminPage, deletePostHandler);

// ============================================
// Admin User Management Routes
// ============================================

// @desc    List all users
// @route   GET /admin/users
router.get('/admin/users', protectPage, adminPage, async (req, res) => {
    try {
        const errorMsg = req.query.error ? getFriendlyError(req.query.error) : null;
        const successMsg = req.query.success ? getFriendlySuccess(req.query.success) : null;

        const users = await User.find().select('-password').sort({ createdAt: -1 });

        res.render('admin/users/index', {
            title: 'Manage Users',
            users,
            error: errorMsg,
            success: successMsg
        });
    } catch (error) {
        console.error('Error listing users:', error);
        res.status(500).render('500', { title: 'Server Error', user: req.user || null });
    }
});

// @desc    Render user edit form
// @route   GET /admin/users/:id/edit
router.get('/admin/users/:id/edit', protectPage, adminPage, async (req, res) => {
    try {
        const user = await User.findById(req.params.id).select('-password');
        if (!user) {
            return res.redirect('/admin/users?error=user_not_found');
        }

        res.render('admin/users/edit', {
            title: 'Edit User Role',
            profileUser: user
        });
    } catch (error) {
        console.error('Error loading edit user page:', error);
        res.status(500).render('500', { title: 'Server Error', user: req.user || null });
    }
});

// @desc    Update user role submission
// @route   POST /admin/users/:id/edit or PUT /admin/users/:id
const updateUserHandler = async (req, res) => {
    try {
        const { role } = req.body;
        
        // Prevent editing self
        if (req.params.id === req.user._id.toString() && role !== req.user.role) {
            return res.redirect('/admin/users?error=cannot_demote_self');
        }

        const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true });
        if (!user) {
            return res.redirect('/admin/users?error=user_not_found');
        }

        res.redirect('/admin/users?success=user_updated');
    } catch (error) {
        console.error('Error updating user:', error);
        res.status(500).render('500', { title: 'Server Error', user: req.user || null });
    }
};

router.post('/admin/users/:id/edit', protectPage, adminPage, updateUserHandler);
router.put('/admin/users/:id', protectPage, adminPage, updateUserHandler);

// @desc    Delete user
// @route   POST /admin/users/:id/delete or DELETE /admin/users/:id
const deleteUserHandler = async (req, res) => {
    try {
        if (req.params.id === req.user._id.toString()) {
            return res.redirect('/admin/users?error=cannot_delete_self');
        }

        const user = await User.findById(req.params.id);
        if (!user) {
            return res.redirect('/admin/users?error=user_not_found');
        }

        await user.deleteOne();
        res.redirect('/admin/users?success=user_deleted');
    } catch (error) {
        console.error('Error deleting user:', error);
        res.status(500).render('500', { title: 'Server Error', user: req.user || null });
    }
};

router.post('/admin/users/:id/delete', protectPage, adminPage, deleteUserHandler);
router.delete('/admin/users/:id', protectPage, adminPage, deleteUserHandler);

// ============================================
// User Workspace CRUD Routes
// ============================================

// @desc    Create new post (HTML form handler)
// @route   POST /posts
router.post('/posts', protectPage, async (req, res) => {
    try {
        const { title, content, excerpt, status, categories, featuredImage } = req.body;

        if (!title || !content) {
            return res.redirect('/dashboard?error=missing_fields');
        }

        const categoryArray = categories 
            ? categories.split(',').map(c => c.trim()).filter(c => c)
            : [];

        await Post.create({
            title,
            content,
            excerpt: excerpt || '',
            featuredImage: featuredImage || '',
            categories: categoryArray,
            status: status || 'draft',
            author: req.user._id
        });

        res.redirect('/dashboard?success=post_created');
    } catch (error) {
        console.error('Error creating post:', error);
        res.redirect('/dashboard?error=server_error');
    }
});

// @desc    Render user post edit form page
// @route   GET /posts/:id/edit
router.get('/posts/:id/edit', protectPage, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (!post) {
            return res.redirect('/dashboard?error=post_not_found');
        }

        // Check ownership (only owner or admins can edit)
        if (post.author.toString() !== req.user._id.toString() && req.user.role !== 'admin' && req.user.role !== 'superadmin') {
            return res.redirect('/dashboard?error=unauthorized');
        }

        res.render('pages/editPost', {
            title: 'Edit Post',
            user: req.user,
            post
        });
    } catch (error) {
        console.error('Error loading edit post page:', error);
        res.status(500).render('500', { title: 'Server Error', user: req.user || null });
    }
});

// @desc    Update post (HTML form handler)
// @route   POST /posts/:id/edit
router.post('/posts/:id/edit', protectPage, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (!post) {
            return res.redirect('/dashboard?error=post_not_found');
        }

        // Check ownership
        if (post.author.toString() !== req.user._id.toString() && req.user.role !== 'admin' && req.user.role !== 'superadmin') {
            return res.redirect('/dashboard?error=unauthorized');
        }

        const { title, content, excerpt, status, categories, featuredImage } = req.body;
        if (!title || !content) {
            return res.redirect(`/posts/${req.params.id}/edit?error=missing_fields`);
        }

        const categoryArray = categories 
            ? categories.split(',').map(c => c.trim()).filter(c => c)
            : [];

        post.title = title;
        post.content = content;
        post.excerpt = excerpt || '';
        post.featuredImage = featuredImage || '';
        post.categories = categoryArray;
        post.status = status || 'draft';

        await post.save();
        res.redirect('/dashboard?success=post_updated');
    } catch (error) {
        console.error('Error updating post:', error);
        res.redirect('/dashboard?error=server_error');
    }
});

// @desc    Delete post (HTML form handler)
// @route   POST /posts/:id/delete
router.post('/posts/:id/delete', protectPage, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (!post) {
            return res.redirect('/dashboard?error=post_not_found');
        }

        // Check ownership
        if (post.author.toString() !== req.user._id.toString() && req.user.role !== 'admin' && req.user.role !== 'superadmin') {
            return res.redirect('/dashboard?error=unauthorized');
        }

        await post.deleteOne();
        res.redirect('/dashboard?success=post_deleted');
    } catch (error) {
        console.error('Error deleting post:', error);
        res.redirect('/dashboard?error=server_error');
    }
});

// @desc    Update profile (HTML form handler)
// @route   POST /dashboard/profile
router.post('/dashboard/profile', protectPage, async (req, res) => {
    try {
        const { name, email } = req.body;
        if (!name || !email) {
            return res.redirect('/dashboard?error=missing_fields');
        }

        // Check if email already used by another user
        const emailExists = await User.findOne({ email, _id: { $ne: req.user._id } });
        if (emailExists) {
            return res.redirect('/dashboard?error=email_taken');
        }

        await User.findByIdAndUpdate(req.user._id, { name, email });
        res.redirect('/dashboard?success=profile_updated');
    } catch (error) {
        console.error('Error updating profile:', error);
        res.redirect('/dashboard?error=server_error');
    }
});

// @desc    Change password (HTML form handler)
// @route   POST /dashboard/password
router.post('/dashboard/password', protectPage, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword) {
            return res.redirect('/dashboard?error=missing_fields');
        }

        if (newPassword.length < 6) {
            return res.redirect('/dashboard?error=password_too_short');
        }

        // Fetch user with password
        const user = await User.findById(req.user._id).select('+password');
        const isMatch = await user.comparePassword(currentPassword);
        if (!isMatch) {
            return res.redirect('/dashboard?error=incorrect_password');
        }

        user.password = newPassword; // Will be hashed automatically by user schema pre-save hook
        await user.save();

        res.redirect('/dashboard?success=password_updated');
    } catch (error) {
        console.error('Error changing password:', error);
        res.redirect('/dashboard?error=server_error');
    }
});

// @desc    Logout user and clear session cookies
// @route   GET /logout
router.get('/logout', (req, res) => {
    res.clearCookie('token');
    res.redirect('/?success=logged_out');
});

module.exports = router;