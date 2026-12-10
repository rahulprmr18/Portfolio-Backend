const dotenv = require('dotenv');
dotenv.config();

const express = require('express');
const cors = require('cors');
const contactRouter = require('./routes/contactRouter');

const app = express();
const PORT = process.env.PORT || 5000;

// Render (and most hosts) sit behind one proxy. Trusting exactly one hop makes
// req.ip the real visitor IP for rate limiting, without letting clients spoof it.
app.set('trust proxy', 1);

// Middleware
app.use(cors({ origin: '*' })); // Allow all origins
app.use(express.json({ limit: '20kb' })); // A contact message never needs more

// Default Route (Fixes 404 issue when accessing root URL)
app.get('/', (req, res) => {
  res.send('Server is running. Use /api/contact to send messages.');
});

// Routes
app.use('/api/contact', contactRouter);

// Malformed or oversized JSON gets a short JSON error instead of an HTML stack trace.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
    return res.status(400).json({ message: 'Invalid request.' });
  }
  console.error('Unhandled error:', err);
  return res.status(500).json({ message: 'Something went wrong.' });
});

// Start a server only when run directly (`node index.js`). On Vercel the
// exported app becomes a serverless function, so no listener is needed there.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`✅ Server is running on http://localhost:${PORT}`);
  });
}

module.exports = app;
