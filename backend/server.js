const express = require('express');
const cors = require('cors');
const store = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const materialRoutes = require('./routes/materialRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const lotRoutes = require('./routes/lotRoutes');
const movementRoutes = require('./routes/movementRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const integrationRoutes = require('./routes/integrationRoutes');
const somRoutes = require('./routes/somRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

const corsOptions = {
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json({ limit: '4mb' }));

// Shared store: every API request works on the latest saved state (PostgreSQL when DATABASE_URL is set) and
// writes it back once before the response is sent. Requests are handled one at a time per server instance.
let queue = Promise.resolve();
app.use('/api', (req, res, next) => {
  let release;
  const turn = new Promise((resolve) => { release = resolve; });
  const prev = queue;
  queue = queue.then(() => turn);
  prev.then(async () => {
    res.on('finish', release);
    res.on('close', release);
    try {
      await store.sync();
    } catch (err) {
      console.error('[STORE] Database tidak dapat dihubungi:', err.message);
      return res.status(503).json({ error: 'Database tidak dapat dihubungi.' });
    }
    const json = res.json.bind(res);
    res.json = (body) => {
      store.flush().then(
        () => json(body),
        (err) => { res.status(err.statusCode || 500); json({ error: err.message || 'Gagal menyimpan data.' }); }
      );
      return res;
    };
    next();
  });
});

app.get('/api/health', (req, res) => {
  try {
    const state = store.getState();
    const counts = {
      users: state.users.length,
      materials: state.materials.length,
      serial_lots: state.serial_lots.length,
      stock_movements: state.stock_movements.length,
      mock_purchase_orders: state.mock_purchase_orders.length,
      mock_spk_orders: state.mock_spk_orders.length,
    };
    res.json({
      status: 'ok',
      service: 'PT Megah Abadi ERP — MM + SOM API',
      storage: store.USE_DB ? 'postgresql' : 'json-file',
      runtime: store.IS_VERCEL ? 'vercel-serverless' : 'local-node',
      timestamp: new Date().toISOString(),
      counts,
    });
  } catch (err) {
    res.status(500).json({ status: 'error', error: err.message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/materials', materialRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/lots', lotRoutes);
app.use('/api/movements', movementRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/integration', integrationRoutes);
app.use('/api/som', somRoutes);

app.use((req, res) => {
  res.status(404).json({ error: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.` });
});

app.use((err, req, res, next) => {
  console.error('[Unhandled Error]', err);
  res.status(500).json({ error: 'Terjadi kesalahan internal pada server ERP.' });
});

if (!process.env.VERCEL && require.main === module) {
  app.listen(PORT, () => {
    console.log(`[SERVER] PT Megah Abadi ERP Backend berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;
