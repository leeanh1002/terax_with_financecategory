CREATE INDEX IF NOT EXISTS idx_request_lower_requester ON request (LOWER(requester));
CREATE INDEX IF NOT EXISTS idx_request_lower_sr_creater ON request (LOWER(sr_creater));
CREATE INDEX IF NOT EXISTS idx_request_lower_tier_1 ON request (LOWER(tier_1_approval));
CREATE INDEX IF NOT EXISTS idx_request_lower_tier_2 ON request (LOWER(tier_2_approval));
CREATE INDEX IF NOT EXISTS idx_request_lower_tier_3 ON request (LOWER(tier_3_approval));
CREATE INDEX IF NOT EXISTS idx_request_lower_sr_owner ON request (LOWER(sr_owner));
