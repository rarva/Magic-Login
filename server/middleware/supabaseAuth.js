const fetch = require('node-fetch');

/**
 * Middleware factory to require an authenticated admin user.
 * Uses Supabase `/auth/v1/user` to resolve the bearer token to a user id,
 * then checks the `admins` table via the provided service-role supabase client.
 */
module.exports = function (supabase) {
  return async function requireAdmin(req, res, next) {
    try {
      const auth = req.headers.authorization || '';
      const match = auth.match(/^Bearer (.+)$/i);
      if (!match) return res.status(401).json({ error: 'Missing Bearer token' });

      const token = match[1];
      const supabaseUrl = process.env.SUPABASE_URL;
      if (!supabaseUrl) return res.status(500).json({ error: 'SUPABASE_URL not configured' });

      // Verify token with Supabase auth endpoint
      const resp = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!resp.ok) return res.status(401).json({ error: 'Invalid token' });
      const userInfo = await resp.json();
      const userId = userInfo?.id;
      if (!userId) return res.status(401).json({ error: 'Unable to resolve user id' });

      // Check admins table using service role client
      const { data, error } = await supabase.from('admins').select('user_id, role').eq('user_id', userId).limit(1);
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
