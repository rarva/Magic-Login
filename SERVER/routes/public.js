const express = require('express');

module.exports = function (supabase) {
  const router = express.Router();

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

  return router;
};
