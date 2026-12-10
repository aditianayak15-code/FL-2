"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useProject } from "@/components/ProjectProvider";
import { buildPlan, planMarkdown } from "@/lib/plan";

function money(hours: number, rate: number) {
  return `₹${Math.round(hours * rate).toLocaleString("en-IN")}`;
}

export default function PlanPage() {
  const { data, agreedPoints, projectName, counts } = useProject();
  const [rate, setRate] = useState(750);
  const [copied, setCopied] = useState<string | null>(null);

  const plan = useMemo(() => buildPlan(agreedPoints), [agreedPoints]);
  const total = plan.lines.length;

  async function copy(value: string, key: string) {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(key);
    window.setTimeout(() => setCopied(null), 1600);
  }

  function download() {
    const blob = new Blob([planMarkdown(plan, projectName, rate)], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "alignify-plan.md";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  if (!data) {
    return (
      <main className="plan">
        <div className="page-head">
          <div>
            <p className="eyebrow eyebrow--small">03 / Plan and quote</p>
            <h1 className="section-title">A plan you can defend.</h1>
            <p className="page-head__sub">
              The plan uses confirmed details only. Every other point stays open, with its hours kept
              aside.
            </p>
          </div>
        </div>
        <div className="empty-state">
          <span className="empty-state__num">00</span>
          <h2>No message reviewed yet</h2>
          <p>
            Capture the client&apos;s words first, then review them. The plan appears here with the
            same message, because the pages share one project.
          </p>
          <div className="empty-state__actions">
            <Link className="btn btn--primary" href="/capture">
              Record the call
            </Link>
            <Link className="btn btn--ghost" href="/workspace">
              Paste the message
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="plan">
      <div className="page-head">
        <div>
          <p className="eyebrow eyebrow--small">03 / Plan and quote</p>
          <h1 className="section-title">A plan you can defend.</h1>
          <p className="page-head__sub">
            {projectName}. {counts.Confirmed} of {total} decisions are settled, so only those build
            hours sit in the price.
          </p>
        </div>
        <div className="page-head__actions">
          <Link className="btn btn--ghost" href="/workspace">
            Back to review
          </Link>
          <button type="button" className="btn btn--primary" onClick={download}>
            Download plan
          </button>
        </div>
      </div>

      <div className="plan-grid">
        <div className="plan-main">
          <div className="plan-card">
            <div className="side__head">
              <h3>Build order</h3>
              <span className="side__tag">{counts.Confirmed} ready</span>
            </div>
            <div className="phases">
              {plan.phases.map((phase) => (
                <article className="phase" key={phase.id}>
                  <span className="phase__num">{phase.num}</span>
                  <div>
                    <h4>{phase.title}</h4>
                    <p className="phase__text">{phase.text}</p>
                    <ul className="phase__list">
                      {phase.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="plan-card">
            <div className="side__head">
              <h3>Every decision</h3>
              <span className="side__tag">confirmed details only</span>
            </div>
            <div className="scope">
              <div className="scope__cols" aria-hidden="true">
                <span>Decision</span>
                <span>Agreed or open</span>
                <span>Hours</span>
                <span>Status</span>
              </div>
              {plan.lines.map((line) => (
                <div className="scope__row" key={line.id}>
                  <span className="scope__name">{line.name}</span>
                  <span
                    className={
                      line.value === "To be confirmed" ? "scope__value scope__value--open" : "scope__value"
                    }
                  >
                    {line.value}
                  </span>
                  <span className="scope__hours">{line.hours} h</span>
                  <span
                    className={
                      line.status === "Settle first"
                        ? "pill pill--mute"
                        : line.status === "Set the terms"
                          ? "pill pill--warn"
                          : "pill pill--ok"
                    }
                  >
                    {line.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="plan-side">
          <div className="side__card guard">
            <div className="side__head">
              <h3>Quote guard</h3>
              <span className="side__tag">guide only</span>
            </div>

            <label className="rate">
              <span>Your hourly rate</span>
              <span className="rate__field">
                <span aria-hidden="true">₹</span>
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={rate}
                  onChange={(event) => setRate(Math.max(0, Number(event.target.value) || 0))}
                  aria-label="Hourly rate in rupees"
                />
              </span>
            </label>

            <div className="guard__row guard__row--ok">
              <span>Confirmed work</span>
              <b>{money(plan.hoursReady, rate)}</b>
              <small>{plan.hoursReady} hours you can quote</small>
            </div>
            <div className={plan.hoursOpen > 0 ? "guard__row guard__row--bad" : "guard__row guard__row--ok"}>
              <span>Not yet covered</span>
              <b>{money(plan.hoursOpen, rate)}</b>
              <small>
                {plan.hoursOpen > 0
                  ? `${plan.hoursOpen} hours kept out of the price`
                  : "Every decision is settled"}
              </small>
            </div>

            <p className={plan.blocking.length > 0 ? "guard__warn" : "guard__safe"}>
              {plan.blocking.length > 0
                ? `Do not fix the price yet. ${plan.blocking.length} costly point${
                    plan.blocking.length > 1 ? "s are" : " is"
                  } still open.`
                : "No costly point is open. The quote is safe to send."}
            </p>

            <div className="guard__actions">
              <button
                type="button"
                className="btn btn--small btn--ink"
                onClick={() => copy(planMarkdown(plan, projectName, rate), "plan")}
              >
                {copied === "plan" ? "Copied" : "Copy plan"}
              </button>
              <button type="button" className="btn btn--small btn--ghost" onClick={download}>
                Download .md
              </button>
            </div>
            <p className="guard__note">
              Hours are a starting guide for a normal build, not a promise. Change them to match your
              own work.
            </p>
          </div>

          <div className="side__card">
            <div className="side__head">
              <h3>Ask before you quote</h3>
              <span className="side__tag">{plan.blocking.length} costly</span>
            </div>
            {plan.blocking.length === 0 ? (
              <p className="capture-note__text">
                Nothing costly is open. Send the plan with the brief and start.
              </p>
            ) : (
              <ul className="guard__list">
                {plan.blocking.map((line) => (
                  <li key={line.id}>
                    <p>{line.name}</p>
                    <span>{line.question}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
