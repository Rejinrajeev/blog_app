const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const { protect } = require('../middleware/auth');

// @desc    Upload an image
// @route   POST /api/upload
// @access  Private (only authenticated users)
router.post('/', protect, upload.single('image'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No image file provided'
            });
        }

        // Return the file path (relative URL)
        const imageUrl = `/assets/${req.file.filename}`;

        res.status(200).json({
            success: true,
            url: imageUrl,
            data: {
                filename: req.file.filename,
                path: imageUrl,
                fullUrl: `${req.protocol}://${req.get('host')}${imageUrl}`
            }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error during upload'
        });
    }
});

module.exports = router;