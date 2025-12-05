// DB/db_shared.js
// Small helpers for server-side DB checks (admin flag)
module.exports = function (supabase) {
  return {
    async isAdminForUserId(userId) {
      if (!userId) return false;
      const { data, error } = await supabase.from('admins').select('user_id').eq('user_id', userId).limit(1);
      if (error) throw error;
      return Array.isArray(data) && data.length > 0;
    }
  };
};
