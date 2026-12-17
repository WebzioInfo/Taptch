-- Required before 0048 links business profiles to employees.
CREATE TABLE IF NOT EXISTS "team_members" (
  id varchar(64) PRIMARY KEY,
  business_account_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id text REFERENCES organizations(id) ON DELETE SET NULL,
  department_id varchar(64) REFERENCES departments(id) ON DELETE SET NULL,
  full_name varchar(128) NOT NULL,
  email varchar(255) NOT NULL,
  phone varchar(32),
  designation varchar(128) NOT NULL,
  employee_id varchar(64),
  profile_id varchar(64) REFERENCES profiles(id) ON DELETE SET NULL,
  nfc_card_id varchar(64),
  status varchar(32) NOT NULL DEFAULT 'ACTIVE',
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
