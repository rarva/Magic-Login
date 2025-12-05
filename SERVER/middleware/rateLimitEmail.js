// Simple in-memory rate limiter for magic-link sends.
// Harmless, no external deps. Works for single-process dev servers.
// Enforces per-email cooldown (seconds) and daily send limit.
module.exports = function rateLimitEmail(opts) {
  const perEmailSec = (opts && opts.perEmailSec) || 60;
  const perEmailDaily = (opts && opts.perEmailDaily) || 10;
  const mapByEmail = new Map(); // email -> { lastSentAt, day, count }

  return function (req, res, next) {
    try {
      const raw = (req.body && req.body.email) || '';
      const email = ('' + raw).trim().toLowerCase();
      if (!email) return next();

      const now = Date.now();
      const today = new Date().toISOString().slice(0, 10);
      let entry = mapByEmail.get(email);
      if (!entry) entry = { lastSentAt: 0, day: today, count: 0 };
      if (entry.day !== today) { entry.day = today; entry.count = 0; }

      const since = now - (entry.lastSentAt || 0);
      if (since < perEmailSec * 1000) {
        const retry = Math.ceil((perEmailSec * 1000 - since) / 1000);
        res.set('Retry-After', String(retry));
        return res.status(429).json({ error: 'Too many requests. Please wait before requesting another magic link.' });
      }

      if (entry.count >= perEmailDaily) {
        return res.status(429).json({ error: 'Daily send limit reached for this email.' });
      }

      // update counters
      entry.lastSentAt = now;
      entry.count = (entry.count || 0) + 1;
      mapByEmail.set(email, entry);

      // log to app.locals for quick inspection
      try {
        req.app.locals.lastAuthLogs = req.app.locals.lastAuthLogs || [];
        req.app.locals.lastAuthLogs.push({ time: new Date().toISOString(), email, type: 'rate-allowed' });
        if (req.app.locals.lastAuthLogs.length > 200) req.app.locals.lastAuthLogs.shift();
      } catch (e) {
        // ignore
      }

      next();
    } catch (err) {
      // fail-open on unexpected errors
      next();
    }
  };
};
// Simple in-memory rate limiter for magic-link sends.
// Harmless, no external deps. Works for single-process dev servers.
// Enforces per-email cooldown (seconds) and daily send limit.
module.exports = function rateLimitEmail(opts) {
  const perEmailSec = (opts && opts.perEmailSec) || 60;
  const perEmailDaily = (opts && opts.perEmailDaily) || 10;
  const mapByEmail = new Map(); // email -> { lastSentAt, day, count }

  return function (req, res, next) {
    try {
      const raw = (req.body && req.body.email) || '';
      const email = ('' + raw).trim().toLowerCase();
      if (!email) return next();

      const now = Date.now();
      const today = new Date().toISOString().slice(0, 10);
      let entry = mapByEmail.get(email);
      if (!entry) entry = { lastSentAt: 0, day: today, count: 0 };
      if (entry.day !== today) { entry.day = today; entry.count = 0; }

      const since = now - (entry.lastSentAt || 0);
      if (since < perEmailSec * 1000) {
        const retry = Math.ceil((perEmailSec * 1000 - since) / 1000);
        res.set('Retry-After', String(retry));
        return res.status(429).json({ error: 'Too many requests. Please wait before requesting another magic link.' });
      }

      if (entry.count >= perEmailDaily) {
        return res.status(429).json({ error: 'Daily send limit reached for this email.' });
      }

      // update counters
      entry.lastSentAt = now;
      entry.count = (entry.count || 0) + 1;
      mapByEmail.set(email, entry);

      // log to app.locals for quick inspection
      try {
        req.app.locals.lastAuthLogs = req.app.locals.lastAuthLogs || [];
        req.app.locals.lastAuthLogs.push({ time: new Date().toISOString(), email, type: 'rate-allowed' });
        if (req.app.locals.lastAuthLogs.length > 200) req.app.locals.lastAuthLogs.shift();
      } catch (e) {
        // ignore
      }

      next();
    } catch (err) {
      // fail-open on unexpected errors
      next();
    }
  };
};
