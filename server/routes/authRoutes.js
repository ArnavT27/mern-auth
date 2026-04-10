const router = require("express").Router();
const authController = require('./../controller/authController.js');

// Public routes
router.post("/login", authController.login);
router.post("/signup", authController.signup);
router.post('/forgot-password', authController.forgotPassword);
router.post('/forgot-password/:token', authController.resetPassword);

// Authenticated routes (all roles)
router.get('/check-auth', authController.verifyToken, authController.checkAuth);
router.post("/logout", authController.logout);
router.post('/verify-email', authController.verifyToken, authController.verifyEmail);

// Admin only routes
router.get('/users', authController.verifyToken, authController.restrictTo('admin'), authController.getAllUsers);
router.get('/stats', authController.verifyToken, authController.restrictTo('admin'), authController.getStats);
router.delete('/users/:userId', authController.verifyToken, authController.restrictTo('admin'), authController.deleteUser);
router.patch('/users/:userId/role', authController.verifyToken, authController.restrictTo('admin'), authController.updateUserRole);

// Admin and Moderator routes
router.get('/users/:userId', authController.verifyToken, authController.restrictTo('admin', 'moderator'), authController.getUserById);
router.patch('/users/:userId/verify', authController.verifyToken, authController.restrictTo('admin', 'moderator'), authController.verifyUserEmail);
router.patch('/users/:userId/ban', authController.verifyToken, authController.restrictTo('admin', 'moderator'), authController.banUser);
router.patch('/users/:userId/unban', authController.verifyToken, authController.restrictTo('admin', 'moderator'), authController.unbanUser);
router.patch('/users/:userId/profile', authController.verifyToken, authController.restrictTo('admin', 'moderator'), authController.updateUserProfile);

module.exports = router;
