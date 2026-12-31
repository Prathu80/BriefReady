-- PostgreSQL design for a future database adapter. The app does NOT use this yet. Never run against a real database here.
CREATE TABLE users (id uuid PRIMARY KEY, email text UNIQUE NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE projects (id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES users, name text NOT NULL);
CREATE TABLE memberships (project_id uuid REFERENCES projects ON DELETE CASCADE, user_id uuid REFERENCES users ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner','developer','client')), PRIMARY KEY (project_id, user_id));
CREATE TABLE share_links (id uuid PRIMARY KEY, project_id uuid NOT NULL REFERENCES projects ON DELETE CASCADE,
  client_hash text UNIQUE NOT NULL, owner_hash text UNIQUE NOT NULL, expires_at timestamptz NOT NULL, revoked_at timestamptz,
  status text NOT NULL, note text NOT NULL DEFAULT '', snapshot jsonb NOT NULL);
CREATE TABLE responses (id uuid PRIMARY KEY, share_id uuid NOT NULL REFERENCES share_links ON DELETE CASCADE,
  kind text NOT NULL, question_id text, body text NOT NULL CHECK (length(body) <= 2000), decision text, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE events (id bigserial PRIMARY KEY, share_id uuid NOT NULL REFERENCES share_links ON DELETE CASCADE,
  message text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
