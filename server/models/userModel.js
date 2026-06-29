const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,   
            trim: true,
        },
        email: {
            type: String,     
            required: true,   
            unique: true,
            lowercase: true,
            trim: true,
            match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address.'],
        },
        password: {
            type: String,
            required: true,  
            minlength: 6,
            select : false,
        },
        role: {
            type: String,
            enum: ["user", "admin", "superadmin"],
            default: "user", 
        },
    },
    {
        timestamps: true,
    }
);

//Hashing Password Before saving

userSchema.pre('save', async function () {
    if (!this.isModified('password')) return;

    try {
        const salt = await bcrypt.genSalt(10);
        this.password = await bcrypt.hash(this.password, salt);
    } catch (err) {
        throw err;
    }
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model("User", userSchema);