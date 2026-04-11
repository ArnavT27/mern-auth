const jwt = require('jsonwebtoken');
const User = require('../model/usersModel');
const templates = require('../mailtrap/emailTemplate.js');
const sendMail = require('../mailtrap/mailtrap.config.js');
const sendWelcomeEmail = require('../mailtrap/mailtrap.config.js');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const generateTokenAndSetCookie = (res, id) => {
    const token = jwt.sign({ id }, process.env.JWT_SECRET_KEY, {
        expiresIn: process.env.JWT_EXPIRE_IN,
    })
    console.log('Setting cookie with token for user:', id);
    console.log('NODE_ENV:', process.env.NODE_ENV);
    res.cookie("token", token, {
        maxAge: 90 * 24 * 60 * 60 * 1000,
        httpOnly: true,
        secure: false, // Set to false for development
        sameSite: "lax",
        path: '/',
    })
    console.log('Cookie set successfully');
    return token;
}


exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            throw new Error("Provide email and password");
        }
        const user = await User.findOne({ email });
        if (!user) {
            throw new Error("Invalid Credentials");
        }
        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            throw new Error("Invalid Credentials");
        }
        generateTokenAndSetCookie(res, user._id);
        user.lastLogin = Date.now();
        await user.save({ validateBeforeSave: false });

        console.log('Login successful, sending response with Set-Cookie header');

        res.status(200).json({
            status: 'success',
            message: 'Logged in successfully',
            user: {
                ...user._doc,
                password: undefined,
            }
        })
    }
    catch (err) {
        return res.status(400).json({
            status: 'fail',
            message: err.message,
        })
    }
}


exports.signup = async (req, res) => {
    try {
        const { email, password, name, passwordConfirm } = req.body;
        if (!email || !password || !passwordConfirm || !name) {
            throw new Error("All fields are necessary");
        }
        const userAlreadyExist = await User.findOne({ email });
        if (userAlreadyExist) {
            throw new Error("User already exists");
        }
        const verificationToken = Math.floor(100000 + Math.random() * 900000).toString();
        const newUser = await User.create({
            name,
            email,
            password,
            passwordConfirm,
            verificationToken,
            verificationTokenExpiresAt: Date.now() + 15 * 60 * 1000,
        })
        const token = generateTokenAndSetCookie(res, newUser._id);
        // await sendMail({
        //     email,
        //     subject:"Verification Code",
        //     html:templates.VERIFICATION_EMAIL_TEMPLATE.replace("{verificationCode}",verificationToken),
        // })
        res.status(201).json({
            status: 'success',
            token,
            data: {
                User: newUser,
            }
        })
    }
    catch (err) {

        return res.status(400).json({
            status: 'fail',
            message: err.message,
        })
    }
}
exports.logout = (req, res) => {
    res.clearCookie("token");
    res.status(200).json({
        status: 'success',
        message: 'Logged out successfully!',
    })
}
exports.verifyEmail = async (req, res) => {

    try {
        const u = await User.findById(req.userId);
        if (u.isVerified) {
            throw new Error("User already verified.");
        }
        const { code } = req.body;
        if (!code) {
            throw new Error("Please enter the verification code");
        }
        const user = await User.findOne({
            verificationToken: code,
            verificationTokenExpiresAt: { $gt: Date.now() }
        })
        if (!user) {
            throw new Error("Invalid or expired verification code.");
        }
        user.isVerified = true;
        user.verificationToken = undefined;
        user.verificationTokenExpiresAt = undefined;
        await user.save({ validateBeforeSave: false });
        // await sendWelcomeEmail({
        //     // email:user.email,
        //     name:user.name,
        // })
        res.status(200).json({
            status: 'success',
            message: 'Your email is verified',
        })
    }
    catch (err) {
        return res.status(400).json({
            status: 'fail',
            message: err.message,
        })
    }
}
exports.forgotPassword = async (req, res) => {
    const { email } = req.body;
    try {
        if (!email) {
            throw new Error("Please enter a valid email.");
        }
        const user = await User.findOne({ email });
        if (!user) {
            throw new Error("Please signup with this email.");
        }
        const resetToken = user.createResetToken();
        await user.save({ validateBeforeSave: false });
        const resetURL = `${process.env.FRONTEND_URL}/forgot-password/${resetToken}`;

        await sendMail({
            email,
            subject: "Reset Password",
            html: templates.PASSWORD_RESET_REQUEST_TEMPLATE.replace("{resetURL}", resetURL),
        })
        res.status(200).json({
            status: 'success',
            message: "Email sent successfully!",
        })
    }
    catch (err) {
        return res.status(400).json({
            status: 'fail',
            message: err.message,
        })
    }
}
exports.resetPassword = async (req, res) => {
    const { password, passwordConfirm } = req.body;
    try {
        const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');
        const user = await User.findOne({ resetPasswordToken: hashedToken, resetPasswordTokenExpiresAt: { $gt: Date.now() } });
        if (!user) {
            throw new Error("Invalid or expired Token");
        }
        user.password = password;
        user.passwordConfirm = passwordConfirm;
        user.resetPasswordToken = undefined;
        user.resetPasswordTokenExpiresAt = undefined;
        await user.save();

        // const token=generateTokenAndSetCookie(res,user._id);
        res.status(200).json({
            status: 'success',
            message: 'Resetted password successfully!',
        })
    }
    catch (err) {
        return res.status(400).json({
            status: 'fail',
            message: err.message,
        })
    }
}

exports.verifyToken = async (req, res, next) => {
    const token = req.cookies.token;
    console.log('Cookies received:', req.cookies);
    console.log('Token:', token);
    try {
        if (!token) {
            throw new Error("Unauthorised-No token provided");
        }
        const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
        if (!decoded) {
            throw new Error("Unauthorised-Invalid token");
        }
        console.log('Token verified, userId:', decoded.id);
        req.userId = decoded.id;
        next();
    }
    catch (err) {
        console.error('Token verification error:', err.message);
        return res.status(401).json({
            status: 'fail',
            message: err.message,
        })
    }
}
exports.checkAuth = async (req, res) => {
    try {
        const user = await User.findById(req.userId).select('-password');
        if (!user) {
            throw new Error("User not found");
        }
        res.status(200).json({
            status: 'success',
            user,
        })
    }
    catch (err) {
        res.status(400).json({
            status: 'fail',
            message: err.message,
        })
    }
}

exports.restrictTo = (...roles) => {
    return async (req, res, next) => {
        try {
            const user = await User.findById(req.userId);
            if (!user) {
                throw new Error("User not found");
            }
            if (!roles.includes(user.role)) {
                return res.status(403).json({
                    status: 'fail',
                    message: 'You do not have permission to perform this action',
                })
            }
            req.user = user;
            next();
        }
        catch (err) {
            res.status(403).json({
                status: 'fail',
                message: err.message,
            })
        }
    }
}

exports.getAllUsers = async (req, res) => {
    try {
        const users = await User.find().select('-password -verificationToken -resetPasswordToken');
        res.status(200).json({
            status: 'success',
            users,
        })
    }
    catch (err) {
        res.status(400).json({
            status: 'fail',
            message: err.message,
        })
    }
}

exports.updateUserRole = async (req, res) => {
    try {
        const { role } = req.body;
        if (!['user', 'admin', 'moderator'].includes(role)) {
            throw new Error("Invalid role");
        }
        const user = await User.findByIdAndUpdate(
            req.params.userId,
            { role },
            { new: true, runValidators: true }
        ).select('-password');
        if (!user) {
            throw new Error("User not found");
        }
        res.status(200).json({
            status: 'success',
            message: 'Role updated successfully',
            user,
        })
    }
    catch (err) {
        res.status(400).json({
            status: 'fail',
            message: err.message,
        })
    }
}

exports.deleteUser = async (req, res) => {
    try {
        const user = await User.findByIdAndDelete(req.params.userId);
        if (!user) {
            throw new Error("User not found");
        }
        res.status(200).json({
            status: 'success',
            message: 'User deleted successfully',
        })
    }
    catch (err) {
        res.status(400).json({
            status: 'fail',
            message: err.message,
        })
    }
}

exports.getUserById = async (req, res) => {
    try {
        const user = await User.findById(req.params.userId).select('-password -verificationToken -resetPasswordToken');
        if (!user) {
            throw new Error("User not found");
        }
        res.status(200).json({
            status: 'success',
            user,
        })
    }
    catch (err) {
        res.status(400).json({
            status: 'fail',
            message: err.message,
        })
    }
}

exports.verifyUserEmail = async (req, res) => {
    try {
        const user = await User.findByIdAndUpdate(
            req.params.userId,
            { isVerified: true, verificationToken: undefined, verificationTokenExpiresAt: undefined },
            { new: true }
        ).select('-password');
        if (!user) {
            throw new Error("User not found");
        }
        res.status(200).json({
            status: 'success',
            message: 'User verified successfully',
            user,
        })
    }
    catch (err) {
        res.status(400).json({
            status: 'fail',
            message: err.message,
        })
    }
}

exports.getStats = async (req, res) => {
    try {
        const totalUsers = await User.countDocuments();
        const verifiedUsers = await User.countDocuments({ isVerified: true });
        const adminCount = await User.countDocuments({ role: 'admin' });
        const moderatorCount = await User.countDocuments({ role: 'moderator' });
        const userCount = await User.countDocuments({ role: 'user' });

        res.status(200).json({
            status: 'success',
            stats: {
                totalUsers,
                verifiedUsers,
                unverifiedUsers: totalUsers - verifiedUsers,
                adminCount,
                moderatorCount,
                userCount,
            }
        })
    }
    catch (err) {
        res.status(400).json({
            status: 'fail',
            message: err.message,
        })
    }
}

exports.updateUserProfile = async (req, res) => {
    try {
        const { name, email } = req.body;
        const updates = {};
        if (name) updates.name = name;
        if (email) updates.email = email;

        const user = await User.findByIdAndUpdate(
            req.params.userId,
            updates,
            { new: true, runValidators: true }
        ).select('-password');

        if (!user) {
            throw new Error("User not found");
        }

        res.status(200).json({
            status: 'success',
            message: 'Profile updated successfully',
            user,
        })
    }
    catch (err) {
        res.status(400).json({
            status: 'fail',
            message: err.message,
        })
    }
}

exports.banUser = async (req, res) => {
    try {
        const user = await User.findByIdAndUpdate(
            req.params.userId,
            { isBanned: true },
            { new: true }
        ).select('-password');

        if (!user) {
            throw new Error("User not found");
        }

        res.status(200).json({
            status: 'success',
            message: 'User banned successfully',
            user,
        })
    }
    catch (err) {
        res.status(400).json({
            status: 'fail',
            message: err.message,
        })
    }
}

exports.unbanUser = async (req, res) => {
    try {
        const user = await User.findByIdAndUpdate(
            req.params.userId,
            { isBanned: false },
            { new: true }
        ).select('-password');

        if (!user) {
            throw new Error("User not found");
        }

        res.status(200).json({
            status: 'success',
            message: 'User unbanned successfully',
            user,
        })
    }
    catch (err) {
        res.status(400).json({
            status: 'fail',
            message: err.message,
        })
    }
}
