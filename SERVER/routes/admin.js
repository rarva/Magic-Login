const express = require('express');

module.exports = function (supabase) {
  const router = express.Router();

  router.get('/providers', async (req, res, next) => {
    try {
      const { data, error } = await supabase.from('providers').select('*').order('id', { ascending: true });
      if (error) return next(error);
      res.json({ providers: data });
    } catch (err) {
      next(err);
    }
  });

  router.post('/providers', async (req, res, next) => {
    try {
      const payload = req.body;
      const { data, error } = await supabase.from('providers').insert([payload]).select();
      if (error) return next(error);
      res.status(201).json({ provider: data[0] });
    } catch (err) {
      next(err);
    }
  });

  return router;
};
