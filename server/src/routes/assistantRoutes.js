const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { askQuestion } = require('../controllers/assistantController');

const router = express.Router();

router.post('/ask', authMiddleware, askQuestion);

module.exports = router;
