const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const connectDB = require('./config/db');
const { initializeAccess } = require('./auth/bootstrap');
const { secret, authenticate, requireWorkspace, authorize, guardOrigin } = require('./auth/session');

const app = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',').map(origin => origin.trim()).filter(Boolean);
const localOriginPattern = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;
const isAllowedOrigin = (origin) =>
  allowedOrigins.includes(origin) ||
  (process.env.NODE_ENV !== 'production' && localOriginPattern.test(origin));

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || isAllowedOrigin(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
}));
app.use(guardOrigin(isAllowedOrigin));
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/uploads', authenticate, requireWorkspace, require('./routes/attachmentRoutes'));
app.use('/api/settings', require('./routes/accountRoutes'));
app.use('/api/activity', authenticate, requireWorkspace, require('./routes/auditRoutes'));

const modules = [
  ['master/materials', 'materials', 'materialRoutes'],
  ['master/clients', 'clients', 'clientRoutes'],
  ['master/employees', 'employees', 'employeeRoutes'],
  ['godown', 'godown', 'godownRoutes'],
  ['sites', 'sites', 'siteRoutes'],
  ['expenses', 'expenses', 'expenseRoutes'],
  ['payments', 'payments', 'paymentRoutes'],
  ['labour', 'labour', 'labourRoutes'],
  ['daily-updates', 'dailyUpdates', 'dailyUpdateRoutes'],
  ['invoices', 'invoices', 'invoiceRoutes'],
  ['reports', 'reports', 'reportRoutes'],
  ['settings/dropdowns', 'dropdowns', 'dropdownRoutes']
];
for (const [mount, permission, router] of modules) {
  const overrides = permission === 'dropdowns' ? { POST: req => req.path.endsWith('/reset') ? 'edit' : 'create' } : {};
  app.use('/api/' + mount, authenticate, requireWorkspace, authorize(permission, overrides), require('./routes/' + router));
}

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'K Square Backend API is running smoothly',
    timestamp: new Date().toISOString(),
    database: 'MongoDB Atlas',
    databaseName: process.env.MONGO_DB_NAME || 'Ksquare',
  });
});

// Root Endpoint
app.get('/', (req, res) => {
  res.send('K Square Construction ERP Backend API');
});

// Global 404 Handler
app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    message: `API Route Not Found: ${req.originalUrl}`,
  });
});

// Centralized Error Handling Middleware
app.use((err, req, res, next) => {
  const validation = ['ValidationError', 'CastError', 'MulterError'].includes(err.name);
  const status = err.status || (err.code === 11000 ? 409 : validation ? 400 : 500);
  if (status >= 500) console.error('Unhandled Server Error:', err.message);
  res.status(status).json({
    success: false,
    message: status >= 500 ? 'Internal Server Error' : err.code === 11000 ? 'This record already exists.' : err.message,
  });
});

async function start() {
  secret();
  await connectDB();
  await initializeAccess();
  app.listen(PORT, () => console.log('Ksquare API listening on port ' + PORT));
}

if (require.main === module) {
  start().catch(error => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = app;
