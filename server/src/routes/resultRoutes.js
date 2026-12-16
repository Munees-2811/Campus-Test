const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const { reviewQuestion } = require('../controllers/aiCodeReviewController');

const router = express.Router();
router.post('/results/:resultId/questions/:questionId/ai-review', protect, authorize('student'), reviewQuestion);

module.exports = router;
