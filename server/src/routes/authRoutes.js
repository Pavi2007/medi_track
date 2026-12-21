
const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');

const {
  registerUser,
  loginUser,
} = require('../controllers/authController');

// Registration API
router.post('/register', registerUser);

// Login API
router.post('/login', loginUser);

// Protected profile API
router.get('/profile', authMiddleware, (req, res) => {
  res.status(200).json({
    success: true,
    message: 'User authenticated successfully',
    user: {
      userId: req.user.userId,
      role: req.user.role,
    },
  });
});

module.exports = router;
