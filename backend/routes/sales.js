const express = require('express');
const {
  getSalesOverview,
  getSalesCatalog,
  listCustomers,
  createCustomer,
  listOrders,
  createOrder,
  handleOrderAction,
  payInvoice,
  listSessions,
  openSession,
  closeSession,
  listPosTransactions,
  postPosCheckout,
  getSalesAnalysis,
} = require('../controllers/salesController');

const router = express.Router();

router.get('/overview', getSalesOverview);
router.get('/catalog', getSalesCatalog);
router.get('/customers', listCustomers);
router.post('/customers', createCustomer);
router.get('/orders', listOrders);
router.post('/orders', createOrder);
router.post('/orders/:id/action', handleOrderAction);
router.post('/invoices/:id/pay', payInvoice);
router.get('/sessions', listSessions);
router.post('/sessions/open', openSession);
router.post('/sessions/:id/close', closeSession);
router.get('/pos-transactions', listPosTransactions);
router.post('/pos-checkout', postPosCheckout);
router.get('/analysis', getSalesAnalysis);

module.exports = router;
