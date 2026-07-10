const express = require("express");
const mongoose = require('mongoose');
const dotenv = require("dotenv");
const connectDB = require("./config/db");
const userRoutes = require('./routes/userRoutes');
const postRoutes = require('./routes/postRoutes');
const adminRoutes = require('./routes/adminRoutes');
const path = require('path');
const uploadRoutes = require('./routes/uploadRoutes');
const logger = require('morgan');
const { title } = require("process");
const PORT = process.env.PORT || 3000;
dotenv.config();
// Connect to MongoDB
connectDB();

// Initialize Express app
const app = express();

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

// app.get("/", (req, res) => {
//   res.send("API Running");
// });

app.get("/", (req, res) => {
    res.render("index",{
      title : "Home"
    });
});
// Use routes
app.use('/api/users', userRoutes);
app.use('/api/posts', postRoutes);
app.use('/admin', adminRoutes);
app.use('/assets', express.static(path.join(__dirname, 'assets')));
app.use('/api/upload', uploadRoutes);


app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});