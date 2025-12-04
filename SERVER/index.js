const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');

const publicRoutesFactory = require('./routes/public');
const adminRoutesFactory = require('./routes/admin');
const requireAdmin = require('./middleware/supabaseAuth');

const PORT = process.env.PORT || 3000;
const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const app = express();
app.use(cors());
app.use(bodyParser.json());

app.set('supabase', supabase);

app.get('/health', (req, res) => res.json({ ok: true }));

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
