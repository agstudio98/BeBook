const express = require('express');
const router = express.Router();
const { getMyOrders, addOrderItems, getOrder, mercadopagoWebhook, confirmDelivery, listTrackingOrders, createTestTrackingOrder, deleteTestTrackingOrder, advanceTracking, retryDelivery, listCarrierMessages, createCarrierMessage } = require('../controllers/orderController');
const { protect, admin } = require('../middleware/authMiddleware');

/**
 * @route   POST /api/orders
 * @desc    Create new order
 * @access  Private
 */
router.route('/').post(protect, addOrderItems);
router.post('/mercadopago/webhook', mercadopagoWebhook);

/**
 * @route   GET /api/orders/myorders
 * @desc    Get logged in user orders
 * @access  Private
 */
router.route('/myorders').get(protect, getMyOrders);
router.post('/:id/delivery-confirmation', protect, confirmDelivery);
router.get('/admin/tracking', protect, admin, listTrackingOrders);
router.post('/admin/tracking/test-order', protect, admin, createTestTrackingOrder);
router.delete('/admin/tracking/:id/test-order', protect, admin, deleteTestTrackingOrder);
router.patch('/admin/tracking/:id/advance', protect, admin, advanceTracking);
router.patch('/admin/tracking/:id/retry', protect, admin, retryDelivery);
router.get('/admin/carriers/:provider/orders/:orderId/messages', protect, admin, listCarrierMessages);
router.post('/admin/carriers/:provider/orders/:orderId/messages', protect, admin, createCarrierMessage);
router.get('/:id', protect, getOrder);

module.exports = router;
