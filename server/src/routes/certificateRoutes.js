const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { downloadScorecard, downloadMeritCertificate, verifyCertificate } = require('../controllers/certificateController');

const router = express.Router();
router.get('/verify/:code', verifyCertificate);
router.get('/results/:resultId/scorecard.pdf', protect, downloadScorecard);
router.get('/results/:resultId/certificate.pdf', protect, downloadMeritCertificate);

module.exports = router;
