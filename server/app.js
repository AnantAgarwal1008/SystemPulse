const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const serviceRoutes = require('./routes/serviceRoutes');
const monitoringRoutes = require('./routes/monitoringRoutes');
const incidentRoutes = require('./routes/incidentRoutes');
const runbookRoutes = require('./routes/runbookRoutes');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }));

app.get('/health', (req, res) => res.json({ success: true, data: { status: 'UP' } }));
app.get('/demo/healthy', (req, res) => res.json({ success: true, data: { name: 'healthy-demo', status: 'UP' } }));
app.get('/demo/slow', async (req, res) => {
  await new Promise((resolve) => setTimeout(resolve, 2000));
  res.json({ success: true, data: { name: 'slow-demo', status: 'DEGRADED' } });
});
app.get('/demo/failing', (req, res) => res.status(503).json({ success: false, error: { code: 'DEMO_FAILURE', message: 'Predictable demo failure' } }));

app.use('/api/services', serviceRoutes);
app.use('/api/monitoring', monitoringRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/runbooks', runbookRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
