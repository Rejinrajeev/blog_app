const dotenv = require('dotenv');
dotenv.config();

const connectDB = require('./config/db');
const User = require('./models/userModel');

const seedSuperAdmin = async () => {
  try {
    await connectDB();

    const existingAdmin = await User.findOne({ email: 'superadmin@example.com' });

    if (existingAdmin) {
      console.log('Super admin already exists.');
      process.exit(0);
    }

    const newAdmin = await User.create({
      name: 'Super Admin',
      email: 'superadmin@example.com',
      password: 'SuperAdmin123!',
      role: 'superadmin',
    });

    console.log('Super admin created successfully:', {
      id: newAdmin._id,
      email: newAdmin.email,
      role: newAdmin.role,
    });
  } catch (error) {
    console.error('Failed to seed super admin:', error.message);
    process.exit(1);
  }
};

seedSuperAdmin();
