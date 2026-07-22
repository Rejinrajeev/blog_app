const User = require('../models/userModel');
const { generateToken } = require('../utils/jwt');


// @desc    Register a new user
// @route   POST /api/users/register
// @access  Public
const register = async (req, res) => {
    try {
        const { username, name, email, password, role } = req.body;
        
        const finalEmail = email || (username && username.includes('@') ? username : `${username || 'user'}_${Date.now()}@example.com`);
        const finalName = name || username || 'User';

        if (!finalEmail || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide username/email and password',
            });
        }

        // Check if user already exists
        const userExists = await User.findOne({ $or: [{ email: finalEmail }, { name: finalName }] });
        if (userExists) {
            return res.status(400).json({
                success: false,
                message: 'User already exists',
            });
        }

        // Create user (password will be hashed automatically via pre-save hook)
        const user = await User.create({
            name: finalName,
            email: finalEmail,
            password,
            role: role || 'user', // Default to 'user' if not provided
        });

        // Generate token
        const token = generateToken(user._id);

        // Send response (exclude password)
        res.status(201).json({
            success: true,
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                createdAt: user.createdAt,
            },
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

// @desc    Login user
// @route   POST /api/users/login
// @access  Public
const login = async (req, res) => {
    try {
        const { username, email, password } = req.body;
        const lookup = email || username;

        // Validate credentials exist
        if (!lookup || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide username/email and password',
            });
        }

        // Find user and explicitly select password (since we excluded it in schema)
        const user = await User.findOne({ $or: [{ email: lookup }, { name: lookup }] }).select('+password');
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials',
            });
        }

        // Check password using the comparePassword method we added earlier
        const isPasswordMatch = await user.comparePassword(password);
        if (!isPasswordMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials',
            });
        }

        // Generate token
        const token = generateToken(user._id);

        // Send response (exclude password)
        res.status(200).json({
            success: true,
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                createdAt: user.createdAt,
            },
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

// @desc    Get current user profile
// @route   GET /api/users/me
// @access  Private (requires token)
const getMe = async (req, res) => {
    try {
        // req.user is already attached by the protect middleware
        res.status(200).json({
            success: true,
            user: req.user,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};

// @desc    Update user profile 
// @route   PUT /api/users/me
// @access  Private
const updateMe = async (req, res) => {
    try {
        const { name, email } = req.body;

        // Find and update
        const user = await User.findByIdAndUpdate(
            req.user._id,
            { name, email },
            { new: true, runValidators: true }
        ).select('-password');

        res.status(200).json({
            success: true,
            user,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};


// @desc    Change user password
// @route   PUT /api/users/change-password
// @access  Private
const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        // Validate input
        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: 'Please provide current password and new password',
            });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'New password must be at least 6 characters long',
            });
        }

        // Find user and explicitly select the password field
        const user = await User.findById(req.user._id).select('+password');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found',
            });
        }

        // Verify current password
        const isPasswordMatch = await user.comparePassword(currentPassword);
        if (!isPasswordMatch) {
            return res.status(401).json({
                success: false,
                message: 'Current password is incorrect',
            });
        }

        // Set new password 
        user.password = newPassword;
        await user.save();

         const token = generateToken(user._id);

        res.status(200).json({
            success: true,
            message: 'Password changed successfully',
            token,
            user: { id: user._id, name: user.name, email: user.email }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error',
        });
    }
};


// @desc    Logout user
// @route   POST /api/users/logout
// @access  Private

const logout = async(req, res) => {
    res.status(200).json({
        success : true,
        message : 'Logged out successfully',
    });
}


module.exports = {
    register,
    login,
    getMe,
    updateMe,
    changePassword,
    logout,
    
};