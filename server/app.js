const express = require("express");
const mongoose = require('mongoose');
const dotenv = require("dotenv");
const connectDB = require("./config/db");
const userRoutes = require('./routes/userRoutes');
const postRoutes = require('./routes/postRoutes');
const adminRoutes = require('./routes/adminRoutes');
const path = require('path');
const uploadRoutes = require('./routes/uploadRoutes');
const PORT = process.env.PORT || 3000;
dotenv.config();

connectDB();

const app = express();

app.use(express.json());

app.get("/", (req, res) => {
  res.send("API Running");
});

app.use('/api/users', userRoutes);
app.use('/api/posts', postRoutes);
app.use('/admin', adminRoutes);
app.use('/assets', express.static(path.join(__dirname, 'assets')));
app.use('/api/upload', uploadRoutes);
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});