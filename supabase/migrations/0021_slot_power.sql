-- 0021_slot_power: a charge power of its own for Octopus slots outside the
-- user's own window. Null: they charge at the window's power_rate, as before.
-- Growatt has one charge power for all its charge times, so the automation
-- check switches it to this while such a slot runs, or is the next to start.
-- app_server's existing table grants already cover the new column.
alter table private.user_settings
  add column slot_power smallint check (slot_power between 1 and 100);
