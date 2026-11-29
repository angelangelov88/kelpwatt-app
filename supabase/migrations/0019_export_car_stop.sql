-- 0019_export_car_stop: stop an export Kelpwatt started if the car is
-- plugged in while it runs.
--
-- one_off_auto: the running Export until battery % slot was started by
-- Automatic export or the export before a happy hour, not from the
-- dashboard. While one of those runs, the 5-minute check stops it early once
-- Intelligent Octopus has charging planned, so the battery doesn't empty into
-- the car during a cheap slot. One the user started themselves is left alone.
alter table private.automation_state
  add column one_off_auto boolean not null default false;
