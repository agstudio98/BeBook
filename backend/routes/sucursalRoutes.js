const express = require('express');
const router = express.Router();
const { getSucursales, getProvinces, getSucursalById } = require('../controllers/sucursalController');
const { createSucursalSubmission, getSucursalModerationQueue, approveSucursalSubmission, rejectSucursalSubmission } = require('../controllers/sucursalSubmissionController');
const { protect, admin } = require('../middleware/authMiddleware');

router.route('/submissions').post(protect, createSucursalSubmission);
router.route('/moderation').get(protect, admin, getSucursalModerationQueue);
router.route('/moderation/:id/approve').post(protect, admin, approveSucursalSubmission);
router.route('/moderation/:id/reject').post(protect, admin, rejectSucursalSubmission);

/**
 * @route   GET /api/sucursales/provinces
 * @desc    Get all unique provinces
 * @access  Public
 */
router.route('/provinces').get(getProvinces);

/**
 * @route   GET /api/sucursales
 * @desc    Get all sucursales with filters and proximity
 * @access  Public
 */
router.route('/').get(getSucursales);

/**
 * @route   GET /api/sucursales/:id
 * @desc    Get sucursal by ID
 * @access  Public
 */
router.route('/:id').get(getSucursalById);

module.exports = router;
