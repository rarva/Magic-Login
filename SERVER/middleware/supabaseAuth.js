const fetch = require('node-fetch');

module.exports = function (supabase) {
  return async function requireAdmin(req, res, next) {
    try {
      const auth = req.headers.authorization || '';
      const match = auth.match(/^Bearer (.+)$/i);
      if (!match) return res.status(401).json({ error: 'Missing Bearer token' });

      const token = match[1];
      const supabaseUrl = process.env.SUPABASE_URL;
      if (!supabaseUrl) return res.status(500).json({ error: 'SUPABASE_URL not configured' });

      const resp = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}` } });
      if (!resp.ok) return res.status(401).json({ error: 'Invalid token' });
      const userInfo = await resp.json();
      const userId = userInfo?.id;
      if (!userId) return res.status(401).json({ error: 'Unable to resolve user id' });

      const { data, error } = await supabase.from('admins').select('user_id,role').eq('user_id', userId).limit(1);
      if (error) return next(error);
      const isAdmin = Array.isArray(data) && data.length > 0;
      if (!isAdmin) return res.status(403).json({ error: 'Admin privileges required' });

      req.user = { id: userId, isAdmin: true };
      next();
    } catch (err) {
      next(err);
    }
  };
};
