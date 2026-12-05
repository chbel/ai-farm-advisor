import { useState } from "react";
import { Link } from "react-router-dom";
import { get } from "../api/client";
import type { FarmPlan, PlanAction, PlanPriority } from "../api/types";
import { useAsync } from "../hooks/useAsync";
import { useI18n } from "../i18n";
import { actionText } from "../i18n/plan";
import { Badge, Card, ErrorBox, Spinner } from "./ui";

const DONE_KEY = "afa.plan.done";
const PRIORITIES: PlanPriority[] = ["urgent", "this_week", "info"];

/** Action ids the farmer ticked as done, kept on this device. */
function loadDone(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(DONE_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

export function ActionPlan({ farmId }: { farmId: number }) {
  const { t } = useI18n();
  const plan = useAsync(() => get<FarmPlan>(`/advisor/farms/${farmId}/plan`), [farmId]);
  const [done, setDone] = useState<Set<string>>(loadDone);

  function toggle(id: string) {
    const next = new Set(done);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    // Keep the list short: ids are date-stamped, old ones are useless.
    localStorage.setItem(DONE_KEY, JSON.stringify([...next].slice(-200)));
    setDone(next);
  }

  const titles: Record<PlanPriority, string> = {
    urgent: t("priorityUrgent"), this_week: t("priorityThisWeek"), info: t("priorityInfo"),
  };
  const tones = { urgent: "bad", this_week: "warn", info: "info" } as const;

  return (
    <Card
      className="plan"
      title={<>🗓️ {t("planTitle")}</>}
      actions={plan.data && (
        <div className="plan-summary">
          {PRIORITIES.filter((p) => plan.data!.summary[p] > 0).map((p) => (
            <Badge key={p} tone={tones[p]}>{plan.data!.summary[p]} · {titles[p]}</Badge>
          ))}
        </div>
      )}
    >
      <p className="muted small">{t("planSubtitle")}</p>
      {plan.loading && <Spinner />}
      {plan.error ? <ErrorBox error={plan.error} onRetry={plan.reload} /> : null}
      {plan.data && plan.data.actions.length === 0 && <p className="empty">{t("planEmpty")}</p>}
      {plan.data && PRIORITIES.map((priority) => {
        const actions = plan.data!.actions.filter((a) => a.priority === priority);
        if (actions.length === 0) return null;
        return (
          <section key={priority} className={`plan-group plan-${priority}`}>
            <h3>{titles[priority]}</h3>
            <ul className="plan-list">
              {actions.map((a) => (
                <PlanItem key={a.id} action={a} farmId={farmId} done={done.has(a.id)} onToggle={() => toggle(a.id)} />
              ))}
            </ul>
          </section>
        );
      })}
      {plan.data && plan.data.unavailable.length > 0 && (
        <p className="alert alert-info small">{t("planUnavailable")}: {plan.data.unavailable.join(", ")}</p>
      )}
      {plan.data && <p className="muted tiny">{t("planDisclaimer")}</p>}
    </Card>
  );
}

function PlanItem({ action, farmId, done, onToggle }: {
  action: PlanAction; farmId: number; done: boolean; onToggle: () => void;
}) {
  const { t, lang, locale } = useI18n();
  const text = actionText(action, lang, locale);
  const question = `${text.title}. ${text.detail}`;

  return (
    <li className={`plan-item ${done ? "done" : ""}`}>
      <span className="plan-icon" aria-hidden>{text.icon}</span>
      <div className="plan-body">
        <strong>{text.title}</strong>
        <p>{text.detail}</p>
        {(action.rule || action.source) && (
          <details>
            <summary>{t("why")}</summary>
            {action.rule && <p className="small"><code>{action.rule}</code></p>}
            {action.source && <p className="small muted">{action.source}</p>}
            <Link className="btn btn-small btn-ghost" to={`/assistant?farm=${farmId}&q=${encodeURIComponent(question)}`}>
              💬 {t("askWhy")}
            </Link>
          </details>
        )}
      </div>
      <button className={`btn btn-small ${done ? "" : "btn-ghost"}`} onClick={onToggle} aria-pressed={done}>
        {done ? `↺ ${t("undo")}` : `✓ ${t("markDone")}`}
      </button>
    </li>
  );
}
