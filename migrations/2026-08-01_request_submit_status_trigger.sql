CREATE OR REPLACE FUNCTION public.enforce_request_submit_status()
RETURNS trigger AS $$
BEGIN
  IF LOWER(COALESCE(NEW.sr_status, '')) IN ('submit', 'submitted', 'pending approval') THEN
    NEW.sr_status := 'Submitted';

    IF LOWER(COALESCE(NEW.tier_1_status, '')) IN ('', 'not started yet', 'pending approval') THEN
      NEW.tier_1_status := 'Pending Approval';
    END IF;

    IF NEW.sr_submitted_date IS NULL THEN
      NEW.sr_submitted_date := CURRENT_TIMESTAMP;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_request_submit_status ON public.request;

CREATE TRIGGER trg_request_submit_status
BEFORE INSERT OR UPDATE OF sr_status, tier_1_status
ON public.request
FOR EACH ROW
EXECUTE FUNCTION public.enforce_request_submit_status();

UPDATE public.request
SET sr_status = 'Submitted',
    tier_1_status = 'Pending Approval',
    sr_submitted_date = COALESCE(sr_submitted_date, CURRENT_TIMESTAMP)
WHERE LOWER(COALESCE(sr_status, '')) IN ('submit', 'submitted', 'pending approval')
  AND LOWER(COALESCE(tier_1_status, '')) IN ('', 'not started yet', 'pending approval')
  AND (
    sr_status IS DISTINCT FROM 'Submitted'
    OR tier_1_status IS DISTINCT FROM 'Pending Approval'
  );

UPDATE public.request
SET tier_1_update_date = NULL
WHERE LOWER(COALESCE(sr_status, '')) = 'submitted'
  AND LOWER(COALESCE(tier_1_status, '')) = 'pending approval';
