const express = require('express');
const router = express.Router();
const { getProducts, getProductById, getCategories } = require('../controllers/productController');
const { createSubmission, getMySubmissions, updateMySubmission, deleteMySubmission, getModerationQueue, approveSubmission, rejectSubmission } = require('../controllers/productSubmissionController');
const { protect, admin } = require('../middleware/authMiddleware');
const { uploadProductPdf, streamProductPdf, productPdfUpload } = require('../controllers/productFileController');

router.post('/submissions/file', protect, productPdfUpload, uploadProductPdf);
router.get('/files/:id', streamProductPdf);
router.route('/submissions').post(protect, createSubmission);
router.route('/submissions/mine').get(protect, getMySubmissions);
router.route('/submissions/:id').put(protect, updateMySubmission).delete(protect, deleteMySubmission);
router.route('/moderation').get(protect, admin, getModerationQueue);
router.route('/moderation/:id/approve').post(protect, admin, approveSubmission);
router.route('/moderation/:id/reject').post(protect, admin, rejectSubmission);

/**
 * @route   GET /api/products/categories
 * @desc    Get all product categories
 * @access  Public
 */
router.route('/categories').get(getCategories);

/**
 * @route   GET /api/products
 * @desc    Get all products
 * @access  Public
 */
router.route('/').get(getProducts);

/**
 * @route   GET /api/products/:id
 * @desc    Get product by ID
 * @access  Public
 */
router.route('/:id').get(getProductById);

module.exports = router;
