const express = require('express');

module.exports = function (supabase) {
  const router = express.Router();

  // GET /api/me
  router.get('/me', async (req, res, next) => {
    try {
      const auth = req.headers.authorization || '';
      const match = auth.match(/^Bearer (.+)$/i);
      if (!match) return res.json({ isAdmin: false });

      const token = match[1];
      const supabaseUrl = process.env.SUPABASE_URL;
      if (!supabaseUrl) return res.status(500).json({ error: 'SUPABASE_URL not configured' });

      const fetch = require('node-fetch');
      const resp = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}` } });
      if (!resp.ok) return res.status(200).json({ isAdmin: false });
      const userInfo = await resp.json();
      const userId = userInfo?.id;
      if (!userId) return res.status(200).json({ isAdmin: false });

      const { data, error } = await supabase.from('admins').select('user_id,role').eq('user_id', userId).limit(1);
      if (error) return next(error);
      const isAdmin = Array.isArray(data) && data.length > 0;
      res.json({ isAdmin: !!isAdmin, user: { id: userId } });
    } catch (err) {
      next(err);
    }
  });

  return router;
};
