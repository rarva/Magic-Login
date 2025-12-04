-- 002_admins.sql: admin table and audit log

-- Admins table keyed by auth.users.id
CREATE TABLE IF NOT EXISTS admins (
  user_id uuid PRIMARY KEY,        -- matches auth.users.id
  email text NOT NULL,
  role text NOT NULL DEFAULT 'admin',
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admins_email_idx ON admins (email);

-- Optional audit table for admin grants/revokes
CREATE TABLE IF NOT EXISTS admin_audit (
  id bigserial PRIMARY KEY,
  user_id uuid,
  action text NOT NULL,           -- 'grant' | 'revoke' | 'update'
  changed_by uuid,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
