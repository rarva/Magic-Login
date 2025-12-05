const express = require('express');

module.exports = function (supabase) {
  const router = express.Router();

  // POST /api/auth/send-magic-link
  router.post('/auth/send-magic-link', async (req, res, next) => {
    try {
      const { email, redirectTo } = req.body || {};
      if (!email) return res.status(400).json({ error: 'Missing email' });

      // Basic server-side normalization (use shared helper if available)
      let normalized = ('' + email).trim().toLowerCase();
      try {
        const validators = require('../../EMAIL/email_validations');
        if (validators && typeof validators.normalizeEmail === 'function') normalized = validators.normalizeEmail(email);
      } catch (e) {
        // ignore, fallback used
      }

      // Use Supabase client (service role) to send magic link
      // Using supabase.auth.signInWithOtp if available. Fallback: attempt REST call.
      if (typeof supabase.auth?.signInWithOtp === 'function') {
        const opts = {};
        if (redirectTo) opts.emailRedirectTo = redirectTo;
        const { data, error } = await supabase.auth.signInWithOtp({ email: normalized, options: opts });
        if (error) {
          // Log full error for local debugging — do not leak service-role keys.
          console.error('[auth.send-magic-link] Supabase error:', error);
          try {
            req.app.locals.lastAuthLogs = req.app.locals.lastAuthLogs || [];
            req.app.locals.lastAuthLogs.push({ time: new Date().toISOString(), type: 'supabase-error', detail: error });
            // keep last 20
            if (req.app.locals.lastAuthLogs.length > 20) req.app.locals.lastAuthLogs.shift();
          } catch (e) {
            // ignore
          }
          return res.status(400).json({ error: error.message || error });
        }
        return res.json({ ok: true, data });
      }

      // Fallback: call REST endpoint directly
      const fetch = require('node-fetch');
      const url = `${process.env.SUPABASE_URL}/auth/v1/otp`; // best-effort; adjust if your Supabase setup differs
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`
        },
        body: JSON.stringify({ email: normalized, redirect_to: redirectTo })
      });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        console.error('[auth.send-magic-link] REST fallback error', resp.status, body);
        try {
          req.app.locals.lastAuthLogs = req.app.locals.lastAuthLogs || [];
          req.app.locals.lastAuthLogs.push({ time: new Date().toISOString(), type: 'rest-error', status: resp.status, detail: body });
          if (req.app.locals.lastAuthLogs.length > 20) req.app.locals.lastAuthLogs.shift();
        } catch (e) {}
        return res.status(resp.status).json({ error: body || 'Failed to send magic link' });
      }
      res.json({ ok: true, data: body });
    } catch (err) {
      next(err);
    }
  });

  return router;
};
