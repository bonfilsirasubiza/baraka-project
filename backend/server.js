require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { loadUser, seedAdmin } = require('./lib/auth');
const { notFound, errorHandler } = require('./lib/http');
const authRoutes = require('./routes/auth');
const publicRoutes = require('./routes/public');
const customerRoutes = require('./routes/customer');
const adminRoutes = require('./routes/admin');

const app = express();
const root = path.resolve(__dirname, '..');
const port = Number(process.env.PORT || 4000);

app.set('trust proxy', 1);
app.disable('x-powered-by');

// CORS - yemerera frontend ya Render kuvugana na backend
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:4000',
  credentials: true
}));

app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use('/api', loadUser);
app.use('/api/auth', authRoutes);
app.use('/api', publicRoutes);
app.use('/api', customerRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', notFound);
app.use(express.static(root, { index: false }));
app.get('*', (req, res) => res.sendFile(path.join(root, 'index.html')));
app.use(errorHandler);

seedAdmin()
  .then(() => {
    app.listen(port, () => {
      console.log(`BARAKA SHOP running on port ${port}`);
    });
  })
  .catch((error) => {
    console.error('Startup failed:', error.message);
    process.exit(1);
  });