const express = require('express');

module.exports = function (supabase) {
  const router = express.Router();

  // mount /auth routes (send-magic-link)
  try {
    const authRoutes = require('./auth');
    router.use('/', authRoutes(supabase));
  } catch (e) {
    // ignore if missing
  }

  // mount /me route (returns { isAdmin, user }) if available
  try {
    const meRoutes = require('./me');
    router.use('/', meRoutes(supabase));
  } catch (e) {
    // ignore if route file missing
  }

  router.get('/providers', async (req, res, next) => {
    try {
      const { data, error } = await supabase.from('providers').select('*').order('id', { ascending: true }).limit(200);
      if (error) return next(error);
      res.json({ providers: data });
    } catch (err) {
      next(err);
    }
  });

  router.get('/events', async (req, res, next) => {
    try {
      const { data, error } = await supabase.from('events').select('*').order('created_at', { ascending: false }).limit(200);
      if (error) return next(error);
      res.json({ events: data });
    } catch (err) {
      next(err);
    }
  });

  // Internal helper: return last auth debug logs (only for local debugging)
  router.get('/internal/last-auth-log', (req, res) => {
    const logs = (req.app && req.app.locals && req.app.locals.lastAuthLogs) || [];
    res.json({ logs });
  });

  return router;
};
