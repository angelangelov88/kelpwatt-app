import type { VercelRequest, VercelResponse } from "@vercel/node";
import type { CheckNowResult, LastRuns, RuleId } from "../src/types/Api";
import { checkUser } from "./_lib/automation";
import { checkOrigin } from "./_lib/csrf";
import { withUser } from "./_lib/db";
import { allowMethods, sendError } from "./_lib/http";
import { rateLimit } from "./_lib/rateLimit";
import { requireUser } from "./_lib/session";
import { readAutomationStatus } from "./_lib/userData";

// A check that writes the inverter takes 20–30s.
export const config = { maxDuration: 60 };

// GET → AutomationStatus: what automatic charging last did.
// GET ?view=runs → LastRuns: each rule's latest activity log entry, for the
//   Automations page. Charge during happy hours runs in automatic charging's
//   check, so its entries are the check's that mention a happy hour.
// POST → CheckNowResult. Sync now: the same check as the 5-minute schedule,
//   but it always reads the inverter, and runs even when paused.
const handler = async (req: VercelRequest, res: VercelResponse) => {
  if (!allowMethods(req, res, ["GET", "POST"]) || !checkOrigin(req, res))
    return;
  const user = await requireUser(req, res);
  if (!user) return;
  const { userId } = user;

  if (req.method === "GET" && req.query.view === "runs") {
    if (!(await rateLimit(res, "activity", userId))) return;
    const rows = await withUser(
      userId,
      (tx) => tx<
        {
          rule: RuleId;
          id: string;
          created_at: Date;
          action: string;
          details: unknown;
          ip: string | null;
        }[]
      >`
        select distinct on (rule) rule, id::text as id, created_at, action,
          details, host(ip) as ip
        from (
          select case action
              when 'automation_run' then 'octopus-slots'
              when 'automatic_export_run' then 'export-evening'
              when 'export_restored' then 'export-daily'
              else 'happy-export'
            end as rule, id, created_at, action, details, ip
          from private.audit_log
          where action in ('automation_run', 'automatic_export_run',
            'export_restored', 'happy_export_run')
          union all
          select 'happy-charge', id, created_at, action, details, ip
          from private.audit_log
          where action = 'automation_run'
            and (details->>'happyHours' is not null
              or details->>'result' = 'happy_hours_failed')
        ) runs
        order by rule, id desc`,
    );
    const body: LastRuns = {
      "octopus-slots": null,
      "happy-charge": null,
      "export-evening": null,
      "export-daily": null,
      "happy-export": null,
    };
    for (const r of rows)
      body[r.rule] = {
        id: r.id,
        at: r.created_at.toISOString(),
        action: r.action,
        details: r.details,
        ip: r.ip,
      };
    res.setHeader("Cache-Control", "private, no-store");
    res.json(body);
    return;
  }

  if (req.method === "GET") {
    res.json(await withUser(userId, readAutomationStatus));
    return;
  }

  if (!(await rateLimit(res, "automationRun", userId))) return;
  const { result, plan } = await checkUser(userId, "check_now", req);
  if (result === "skipped" || result === "paused") {
    sendError(
      res,
      409,
      "automation_off",
      "Turn on Charge in Octopus slots in Automations first",
    );
    return;
  }
  const body: CheckNowResult = {
    result,
    plan,
    status: await withUser(userId, readAutomationStatus),
  };
  res.json(body);
};

export default handler;
