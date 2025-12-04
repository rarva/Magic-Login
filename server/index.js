const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const publicRoutesFactory = require('./routes/public');
const adminRoutesFactory = require('./routes/admin');
const requireAdmin = require('./middleware/supabaseAuth');

const PORT = process.env.PORT || 3000;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.warn('Warning: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set. Server routes will fail without them.');
}

const supabase = createClient(SUPABASE_URL || '', SUPABASE_SERVICE_ROLE_KEY || '');

const app = express();
app.use(cors());
app.use(bodyParser.json());

app.set('supabase', supabase);

app.get('/health', (req, res) => res.json({ ok: true, env: process.env.NODE_ENV || 'development' }));

app.use('/api', publicRoutesFactory(supabase));

// Admin routes require authentication and admin check
app.use('/api/admin', requireAdmin(supabase), adminRoutesFactory(supabase));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err?.message || 'Internal Server Error' });
});

app.listen(PORT, () => {
  console.log(`API server listening on port ${PORT}`);
});

module.exports = app;
