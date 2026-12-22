const express = require('express');
const router = express.Router();
const { 
  authUser, 
  registerUser, 
  verifyEmail,
  sendPhoneVerificationCode,
  verifyPhone,
  requestPasswordReset,
  verifyPasswordResetCode,
  resetPassword,
  getUserProfile, 
  updateUserProfile,
  googleAuth
} = require('../controllers/userController');
const { getUserActivities, getUserStats, syncUserActivities } = require('../controllers/activityController');
const { protect } = require('../middleware/authMiddleware');

// Debug logging
router.use((req, res, next) => {
  console.log(`[USER ROUTE] ${req.method} ${req.url}`);
  next();
});

// Auth Routes
router.post('/login', authUser);
router.post('/google', googleAuth);
router.post('/', registerUser);
router.post('/verify-email', verifyEmail);
router.post('/phone/send-code', protect, sendPhoneVerificationCode);
router.post('/phone/verify-code', protect, verifyPhone);
router.post('/password-reset/request', requestPasswordReset);
router.post('/password-reset/verify', verifyPasswordResetCode);
router.post('/password-reset/complete', resetPassword);

// Profile Routes
router.get('/profile', protect, getUserProfile);
router.put('/profile', protect, updateUserProfile);

// Activity & Stats Routes
router.get('/activities', protect, getUserActivities);
router.post('/activities/sync', protect, syncUserActivities);
router.get('/stats', protect, getUserStats);

module.exports = router;
