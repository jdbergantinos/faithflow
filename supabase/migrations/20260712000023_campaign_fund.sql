-- ============================================================
-- 0023 Link a pledge campaign to a fund so "raised" progress can be
-- computed from real donations to that fund within the campaign
-- window (the design's building-fund progress bar). Nullable — a
-- campaign can still track pledges alone.
-- ============================================================

alter table public.pledge_campaigns
  add column fund_id uuid references public.funds(id) on delete set null;
