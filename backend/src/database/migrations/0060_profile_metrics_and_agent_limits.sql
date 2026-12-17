-- Store daily counts only. No visitor identifiers or query strings are retained.
CREATE TABLE IF NOT EXISTS profile_action_counts (
  profile_id varchar(64) NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT CURRENT_DATE,
  source text NOT NULL CHECK (source IN ('direct','referral','nfc','qr')),
  action text NOT NULL CHECK (action IN ('view','click','save','whatsapp','lead','share','phone','email','pdf')),
  total integer NOT NULL DEFAULT 1,
  PRIMARY KEY(profile_id,day,source,action)
);
CREATE TABLE IF NOT EXISTS reseller_limits (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  quota integer NOT NULL CHECK (quota BETWEEN 0 AND 100000),
  used integer NOT NULL DEFAULT 0 CHECK (used >= 0),
  expires_at timestamptz NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  updated_by text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE profile_action_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE reseller_limits ENABLE ROW LEVEL SECURITY;
