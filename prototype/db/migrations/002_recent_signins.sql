ALTER TABLE users ADD COLUMN recent_signins jsonb NOT NULL DEFAULT '[]'::jsonb;
