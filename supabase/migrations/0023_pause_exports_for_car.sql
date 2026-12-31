-- 0023_pause_exports_for_car: for chargers that charge from spare power (such
-- as a zappi in Eco mode), an export Kelpwatt starts can go into the car
-- instead of the grid, even when Intelligent Octopus has nothing planned.
-- With this on, the exports also count the car as plugged in when Octopus
-- says it is, not only when charging is planned. Off by default: other
-- chargers only charge in Octopus's slots, so their exports carry on.
-- app_server's existing table grants already cover the new column.
alter table private.user_settings
  add column pause_exports_for_car boolean not null default false;
