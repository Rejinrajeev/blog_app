const express = require("express");
const mongoose = require('mongoose');
const dotenv = require("dotenv");
const connectDB = require("./config/db");
const pageRoutes = require('./routes/pageRoutes');
const userRoutes = require('./routes/userRoutes');
const postRoutes = require('./routes/postRoutes');
const adminRoutes = require('./routes/adminRoutes');
const path = require('path');
const uploadRoutes = require('./routes/uploadRoutes');
const logger = require('morgan');
dotenv.config();

// yargs command line parsing
const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');
const argv = yargs(hideBin(process.argv))
    .option('port', {
        alias: 'p',
        description: 'Server port configuration',
        type: 'number'
    })
    .option('seed', {
        alias: 's',
        description: 'Seed admin user configuration',
        type: 'boolean'
    })
    .argv;

const PORT = argv.port || process.env.PORT || 3000;

// Connect to MongoDB
connectDB().then(async () => {
    if (argv.seed) {
        try {
            const User = require('./models/userModel');
            const adminEmail = 'admin@example.com';
            const adminUser = await User.findOne({ email: adminEmail });
            if (!adminUser) {
                await User.create({
                    name: 'System Administrator',
                    email: adminEmail,
                    password: 'adminpassword123',
                    role: 'admin'
                });
                console.log('🎉 Super Admin Seeded successfully!');
            }
        } catch (e) {
            console.error('CLI Seed Error:', e);
        }
    }
});

const cookieParser = require('cookie-parser');
const session = require('express-session');

// Initialize Express app
const app = express();

// Use session middleware
app.use(session({
    secret: process.env.JWT_SECRET || 'secret_session_key',
    resave: false,
    saveUninitialized: true,
    cookie: { secure: false }
}));

// Use cookie parser middleware
app.use(cookieParser());

// Middleware to parse JSON bodies (as sent by API clients)
app.use(express.json());

// Parse URL-encoded bodies (as sent by HTML forms)
app.use(express.urlencoded({ extended: true }));

// Use morgan for logging HTTP requests
app.use(logger('dev'));

// Serve static files from "public"
app.use(express.static('public'));

// Set EJS as the view engine and specify the views directory
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Use routes
app.use('/', pageRoutes);
app.use('/api/users', userRoutes);
app.use('/api/posts', postRoutes);
app.use('/admin', adminRoutes);

// Root-level specification compliance endpoints
app.use('/', userRoutes);
app.use('/posts', postRoutes);
app.use('/assets', express.static(path.join(__dirname, 'assets')));
app.use('/api/upload', uploadRoutes);
// Serve static files (CSS, JS, images)
app.use(express.static(path.join(__dirname, 'public')));



// Catch-all for 404 Not Found
app.use((req, res, next) => {
    res.status(404).render('404', { title: 'Page Not Found', user: req.user || null });
});

// Error-handling middleware for 500 Server Error
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).render('500', { title: 'Server Error', user: req.user || null });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});