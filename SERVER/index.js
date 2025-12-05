const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
// Load local env file in development if present. Wrapped in try/catch so missing
// `dotenv` in production doesn't crash startup.
try {
  require('dotenv').config({ path: process.env.DOTENV_PATH || '.env.local' });
} catch (e) {
  // dotenv not installed or no .env.local present — continue using process.env
}
const { createClient } = require('@supabase/supabase-js');

const publicRoutesFactory = require('./ROUTES/public');
const adminRoutesFactory = require('./ROUTES/admin');
const requireAdmin = require('./MIDDLEWARE/supabaseAuth');
// Simple in-memory rate limiter for magic-link sends
const rateLimitEmail = require('../SERVER/MIDDLEWARE/rateLimitEmail');

const PORT = process.env.PORT || 3000;
const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const app = express();
app.use(cors());
app.use(bodyParser.json());

app.set('supabase', supabase);

app.get('/health', (req, res) => res.json({ ok: true }));

// Serve runtime env for the browser as JS (keeps public keys only)
app.get('/HELPERS/env.js', (req, res) => {
  const apiBase = process.env.API_BASE || `${req.protocol}://${req.get('host')}`;
  const payload = {
    SUPABASE_URL: process.env.SUPABASE_URL || '',
    SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY || '',
    API_BASE: apiBase
  };
  res.set('Content-Type', 'application/javascript; charset=UTF-8');
  res.send(`window.__ENV = ${JSON.stringify(payload)};`);
});

// Mount rate limiter on the magic-link send endpoint to enforce 60s cooldown per email.
app.use('/api/auth/send-magic-link', rateLimitEmail({ perEmailSec: 60, perEmailDaily: 10 }));
app.use('/api', publicRoutesFactory(supabase));
app.use('/api/admin', requireAdmin(supabase), adminRoutesFactory(supabase));

app.use((err, req, res, next) => {
  console.error(err && err.stack ? err.stack : err);
  res.status(500).json({ error: err?.message || 'Internal Server Error' });
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`API server listening on ${PORT}`));
}

module.exports = app;
