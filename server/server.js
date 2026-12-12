require('dotenv').config();
const app = require('./app');
const connectDb = require('./config/db');
const { startMonitoringJob, stopMonitoringJob } = require('./jobs/monitoringJob');

const port = Number(process.env.PORT || 5000);

async function start() {
  await connectDb();
  const server = app.listen(port, () => {
    console.log(`SystemPulse API listening on port ${port}`);
  });
  startMonitoringJob();

  const shutdown = () => {
    stopMonitoringJob();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((error) => {
  console.error('Failed to start SystemPulse:', error.message);
  process.exit(1);
});
