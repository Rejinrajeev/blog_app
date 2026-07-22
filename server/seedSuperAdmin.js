const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/userModel');
const path = require('path');

// Load environment variables
dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/blogapp';

async function seedSuperAdmin() {
    try {
        console.log('Connecting to database...');
        await mongoose.connect(MONGO_URI);
        console.log('Database connected successfully.');

        const adminEmail = 'admin@example.com';
        const defaultPassword = 'adminpassword123';

        // Check if user already exists
        let adminUser = await User.findOne({ email: adminEmail });

        if (adminUser) {
            console.log(`User with email "${adminEmail}" already exists.`);
            // Update role to superadmin if it's not already
            if (adminUser.role !== 'superadmin' && adminUser.role !== 'admin') {
                adminUser.role = 'admin';
                await adminUser.save();
                console.log(`User role updated to "admin".`);
            } else {
                console.log(`User already has "${adminUser.role}" role.`);
            }
        } else {
            // Create new admin user
            adminUser = await User.create({
                name: 'System Administrator',
                email: adminEmail,
                password: defaultPassword, // Will be hashed by userModel pre-save hook
                role: 'admin'
            });

            console.log('\n=============================================');
            console.log('🎉 Super Admin Seeded Successfully!');
            console.log(`📧 Email:    ${adminEmail}`);
            console.log(`🔑 Password: ${defaultPassword}`);
            console.log('=============================================\n');
        }

    } catch (error) {
        console.error('Error seeding admin user:', error);
    } finally {
        // Disconnect Mongoose
        await mongoose.disconnect();
        console.log('Database disconnected.');
        process.exit(0);
    }
}

seedSuperAdmin();
