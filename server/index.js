require('dns').setServers(['8.8.8.8', '1.1.1.1']);
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');
const { router: authRoutes } = require('./auth');

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/auth', authRoutes);
app.use('/api/events', require('./events'));
app.use('/api/public', require('./public'));

app.use((err, req, res, next) => {
  console.error(err);
  if (['MulterError', 'ValidationError', 'CastError'].includes(err.name)) {
    return res.status(400).json({ error: err.message });
  }
  res.status(err.status || 500).json({ error: 'Something went wrong' });
});

mongoose.connect(process.env.MONGO_URI)
  .then(() => app.listen(process.env.PORT || 5000, () => console.log('API running')))
  .catch((err) => { console.error(err); process.exit(1); });
