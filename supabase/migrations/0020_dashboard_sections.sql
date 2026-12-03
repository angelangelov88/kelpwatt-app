-- 0020_dashboard_sections: which parts of the dashboard's status strip the
-- user has hidden (each has its own Hide button). All are shown until the
-- user hides them. show_day_chart is for today's chart (issue #77), added
-- now so that needs no migration of its own. app_server's existing table
-- grants already cover the new columns.
alter table private.user_settings
  add column show_power_now boolean not null default true,
  add column show_status_tiles boolean not null default true,
  add column show_day_chart boolean not null default true;
