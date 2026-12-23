const Order = require('../models/Order');
const User = require('../models/User');
const Product = require('../models/Product');
const asyncHandler = require('../middleware/asyncHandler');
const { logActivity } = require('./activityController');
const { createPreference, getPayment, verifyWebhookSignature } = require('../services/mercadoPagoService');
const CarrierMessage = require('../models/CarrierMessage');

/**
 * @desc    Get logged in user orders
 * @route   GET /api/orders/myorders
 * @access  Private
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 */
const getMyOrders = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const orders = await Order.find({ user: userId });
  res.json(orders);
});

/**
 * @desc    Create new order
 * @route   POST /api/orders
 * @access  Private
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 */
const addOrderItems = asyncHandler(async (req, res) => {
  const requestedItems = req.body?.orderItems;
  if (!Array.isArray(requestedItems) || requestedItems.length < 1 || requestedItems.length > 20) {
    res.status(400); throw new Error('La orden debe tener entre 1 y 20 productos.');
  }
  const normalizedItems = requestedItems.map(item => ({ productId: String(item?.product || ''), qty: Number(item?.qty) }));
  if (normalizedItems.some(item => !/^[a-f\d]{24}$/i.test(item.productId) || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 10)) {
    res.status(400); throw new Error('La lista de productos o cantidades no es válida.');
  }
  const productIds = [...new Set(normalizedItems.map(item => item.productId))];
  const products = await Product.find({ _id: { $in: productIds } });
  if (products.length !== productIds.length) { res.status(404); throw new Error('Uno de los productos ya no está disponible.'); }
  const productMap = new Map(products.map(product => [product._id.toString(), product]));
  const orderItems = normalizedItems.map(({ productId, qty }) => {
    const product = productMap.get(productId);
    if (product.isTestOnly || product.isFree || !Number.isFinite(product.price) || product.price <= 0) {
      res.status(400); throw new Error('La orden contiene un producto que no requiere un pago válido.');
    }
    if (product.countInStock < qty) { res.status(409); throw new Error(`${product.name} ya no tiene stock suficiente.`); }
    return { product: product._id, name: product.name, image: product.image || '', qty, price: product.price };
  });
  const totalPrice = Number(orderItems.reduce((total, item) => total + item.price * item.qty, 0).toFixed(2));
  if (!Number.isFinite(totalPrice) || totalPrice <= 0) { res.status(400); throw new Error('El importe de la orden no es válido.'); }
  const rawAddress = req.body?.shippingAddress || {};
  const shippingAddress = Object.fromEntries(['address', 'city', 'state', 'postalCode', 'country'].map(key => [key, typeof rawAddress[key] === 'string' ? rawAddress[key].trim() : '']));
  if (shippingAddress.address.length < 5 || shippingAddress.address.length > 120 || shippingAddress.city.length < 2 || shippingAddress.city.length > 80 || shippingAddress.state.length < 2 || shippingAddress.state.length > 80 || shippingAddress.postalCode.length < 3 || shippingAddress.postalCode.length > 20 || shippingAddress.country.length < 2 || shippingAddress.country.length > 80) {
    res.status(400); throw new Error('Completá una dirección de entrega válida antes de pagar.');
  }
  const user = await User.findById(req.user._id);
  if (!user) { res.status(404); throw new Error('Usuario no encontrado.'); }
  const order = await Order.create({
    orderItems, user: user._id, shippingAddress,
    paymentMethod: 'Mercado Pago', paymentProvider: 'mercadopago', paymentStatus: 'pending', totalPrice, isPaid: false,
  });
  try {
    const preference = await createPreference(order, user);
    order.preferenceId = preference.id;
    await order.save();
    res.status(201).json({ orderId: order._id, checkoutUrl: preference.url, paymentStatus: order.paymentStatus });
  } catch (error) {
    await Order.deleteOne({ _id: order._id, isPaid: false });
    throw error;
  }
});

const getOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) { res.status(404); throw new Error('Orden no encontrada.'); }
  res.json(order);
});

const mercadopagoWebhook = asyncHandler(async (req, res) => {
  const dataId = req.query['data.id'] || req.body?.data?.id;
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) { res.status(503); throw new Error('El webhook de pagos no está configurado.'); }
  if (!verifyWebhookSignature(req.headers['x-signature'], req.headers['x-request-id'], dataId, secret)) {
    res.status(401); throw new Error('Firma de notificación inválida.');
  }
  if (req.body?.type !== 'payment' && req.query.type !== 'payment') return res.sendStatus(200);
  const payment = await getPayment(dataId);
  const order = await Order.findById(payment.external_reference);
  if (!order || order.paymentProvider !== 'mercadopago') return res.sendStatus(200);
  const amountMatches = Math.round(Number(payment.transaction_amount) * 100) === Math.round(order.totalPrice * 100);
  if (payment.currency_id !== 'ARS' || !amountMatches) {
    res.status(400); throw new Error('El importe o la moneda del pago no coincide con la orden.');
  }
  if (order.isPaid && !['refunded', 'charged_back'].includes(payment.status)) return res.sendStatus(200);
  const previousPaidState = order.isPaid;
  order.paymentId = String(payment.id);
  const statusMap = { approved: 'approved', rejected: 'rejected', cancelled: 'cancelled', refunded: 'refunded', charged_back: 'refunded', in_process: 'in_process', pending: 'pending' };
  order.paymentStatus = statusMap[payment.status] || 'pending';
  order.paymentStatusDetail = String(payment.status_detail || '').slice(0, 120);
  order.paymentMethod = payment.payment_method_id ? `Mercado Pago (${payment.payment_method_id})` : 'Mercado Pago';
  order.isPaid = payment.status === 'approved';
  order.paidAt = order.isPaid ? (order.paidAt || new Date()) : undefined;
  if (order.isPaid && !order.trackingHistory.length) {
    order.trackingStage = 1;
    order.trackingStatus = 'preparing';
    order.deliveryConfirmation = 'pending';
    order.trackingHistory.push({ stage: 1, status: 'preparing', message: 'Pago confirmado. El pedido se está preparando.' });
  }
  await order.save();
  if (!previousPaidState && order.isPaid) {
    await logActivity(order.user, 'PURCHASE', `Compraste ${order.orderItems.length} libro(s) por $${order.totalPrice}`, order._id, order.totalPrice, { count: order.orderItems.length });
  }
  res.sendStatus(200);
});

const confirmDelivery = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id, isPaid: true });
  if (!order) { res.status(404); throw new Error('Pedido no encontrado.'); }
  if (order.trackingStage !== 4 || order.trackingStatus !== 'arrived_at_home') { res.status(409); throw new Error('El pedido todavía no figura como llegado al domicilio.'); }
  if (req.body.received === true) {
    order.deliveryConfirmation = 'received'; order.isDelivered = true; order.deliveredAt = new Date(); order.deliveryIssue = '';
    order.trackingHistory.push({ stage: 4, status: 'delivered', message: 'El cliente confirmó que recibió el pedido.' });
  } else {
    order.deliveryConfirmation = 'issue_reported'; order.trackingStatus = 'delivery_issue'; order.deliveryIssue = String(req.body.note || 'El cliente indicó que todavía no recibió el pedido.').trim().slice(0, 500);
    order.trackingHistory.push({ stage: 4, status: 'delivery_issue', message: order.deliveryIssue });
  }
  await order.save(); res.json(order);
});

const listTrackingOrders = asyncHandler(async (_req, res) => {
  const orders = await Order.find({ isPaid: true, isDelivered: false }).populate('user', 'name email').sort({ createdAt: 1 });
  res.json(orders);
});

const createTestTrackingOrder = asyncHandler(async (req, res) => {
  const provider = req.body.provider;
  if (!['oca', 'andreani'].includes(provider)) { res.status(400); throw new Error('Seleccioná OCA o Andreani.'); }
  const customerEmail = String(req.body.customerEmail || '').trim().toLowerCase();
  const customer = customerEmail ? await User.findOne({ email: customerEmail }) : req.user;
  if (!customer) { res.status(404); throw new Error('No encontramos esa cuenta. Revisá el correo del comprador.'); }
  let product = await Product.findOne({ isTestOnly: true });
  if (!product) product = await Product.create({ name: 'Libro de prueba de seguimiento', author: 'BeBook · pruebas', sellerPseudonym: 'Equipo BeBook', image: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?q=80&w=900', description: 'Producto interno para probar las cuatro etapas de entrega. No se cobra y no aparece en el catálogo.', category: 'Pruebas', type: 'Libro', price: 100, countInStock: 1, isFree: false, isTestOnly: true });
  const order = await Order.create({ user: customer._id, orderItems: [{ product: product._id, name: product.name, image: product.image, price: product.price, qty: 1 }], shippingAddress: { address: 'Dirección de prueba', city: 'Córdoba', state: 'Córdoba', postalCode: '5000', country: 'Argentina' }, paymentMethod: 'Pago de prueba (sin cobro)', paymentProvider: 'test', paymentStatus: 'approved', totalPrice: product.price, isPaid: true, paidAt: new Date(), trackingProvider: provider, trackingStage: 1, trackingStatus: 'preparing', deliveryConfirmation: 'pending', trackingHistory: [{ stage: 1, status: 'preparing', message: 'Pedido de prueba marcado como pagado (sin cobro).' }], isTestOrder: true });
  res.status(201).json(order);
});

const deleteTestTrackingOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOneAndDelete({ _id: req.params.id, isTestOrder: true });
  if (!order) { res.status(404); throw new Error('Pedido de prueba no encontrado.'); }
  res.json({ message: 'Pedido de prueba eliminado.' });
});

const advanceTracking = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order || !order.isPaid) { res.status(404); throw new Error('Pedido pagado no encontrado.'); }
  if (order.isDelivered || order.trackingStatus === 'delivery_issue') { res.status(409); throw new Error('Resuelve primero la incidencia de entrega.'); }
  if (order.trackingStage >= 4) { res.status(409); throw new Error('El pedido ya está en la etapa de entrega al domicilio.'); }
  const provider = req.body.provider || order.trackingProvider;
  if (!['oca', 'andreani'].includes(provider)) { res.status(400); throw new Error('Seleccioná OCA o Andreani para el envío.'); }
  order.trackingProvider = provider; order.trackingStage += 1;
  const stages = { 2: ['at_distribution_center', 'Llegó al centro de distribución'], 3: ['left_distribution_center', 'Salió del centro de distribución'], 4: ['arrived_at_home', 'El camión llegó al domicilio'] };
  const [status, label] = stages[order.trackingStage]; order.trackingStatus = status;
  order.trackingHistory.push({ stage: order.trackingStage, status, message: `${label} · ${provider === 'oca' ? 'OCA' : 'Andreani'}` });
  await order.save(); res.json(order);
});

const retryDelivery = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order || !order.isPaid) { res.status(404); throw new Error('Pedido pagado no encontrado.'); }
  if (order.trackingStatus !== 'delivery_issue') { res.status(409); throw new Error('El pedido no tiene una incidencia de entrega.'); }
  order.trackingStage = 3; order.trackingStatus = 'left_distribution_center'; order.deliveryConfirmation = 'pending'; order.deliveryIssue = '';
  order.trackingHistory.push({ stage: 3, status: 'left_distribution_center', message: 'El administrador reprogramó el envío para un nuevo intento de entrega.' });
  await order.save(); res.json(order);
});

const listCarrierMessages = asyncHandler(async (req, res) => {
  const { provider, orderId } = req.params;
  if (!['oca', 'andreani'].includes(provider)) { res.status(400); throw new Error('Distribuidor inválido.'); }
  const messages = await CarrierMessage.find({ provider, order: orderId }).sort({ createdAt: 1 });
  res.json(messages);
});

const createCarrierMessage = asyncHandler(async (req, res) => {
  const { provider, orderId } = req.params; const text = String(req.body.text || '').trim();
  if (!['oca', 'andreani'].includes(provider) || !text || text.length > 2000) { res.status(400); throw new Error('Distribuidor o mensaje inválido.'); }
  const order = await Order.findById(orderId);
  if (!order || order.trackingProvider !== provider) { res.status(404); throw new Error('El pedido no pertenece a este distribuidor.'); }
  const message = await CarrierMessage.create({ provider, order: orderId, sender: req.body.sender === 'distributor' ? 'distributor' : 'admin', text });
  res.status(201).json(message);
});

module.exports = { 
  getMyOrders, 
  addOrderItems,
  getOrder,
  mercadopagoWebhook,
  confirmDelivery,
  listTrackingOrders,
  createTestTrackingOrder,
  deleteTestTrackingOrder,
  advanceTracking,
  retryDelivery,
  listCarrierMessages,
  createCarrierMessage,
};
