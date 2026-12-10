"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { SAMPLE } from "./sample";
import { DECISIONS } from "@/lib/decisions";
import type { AnalyzeResponse, CompareResponse, Point } from "@/lib/types";
import { useProject } from "./ProjectProvider";
import { useCountUp } from "./useCountUp";
import { Icon } from "./icons";

type Phase = "idle" | "loading" | "ready";
type Filter = "All" | Point["label"];

const LABEL_CLASS: Record<Point["label"], string> = {
  Confirmed: "pill pill--ok",
  Unclear: "pill pill--warn",
  Missing: "pill pill--mute",
};

const VERDICT_CLASS: Record<string, string> = {
  Match: "verdict verdict--ok",
  Partial: "verdict verdict--warn",
  Conflict: "verdict verdict--bad",
  "No clear answer": "verdict verdict--mute",
};

function CostMeter({ cost }: { cost: number }) {
  return (
    <span className="cost" title={`A wrong guess costs about ${cost} of 5`}>
      <span className="cost__bars" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <i key={n} className={n <= cost ? "is-on" : ""} />
        ))}
      </span>
      <span className="cost__text">{cost >= 5 ? "very costly" : cost >= 4 ? "costly" : "moderate"}</span>
    </span>
  );
}

function PointCard({
  point,
  label,
  index,
  chosen,
  reply,
  result,
  comparing,
  flash,
  onChoose,
  onReply,
  onCompare,
  onCopy,
  copied,
}: {
  point: Point;
  label: Point["label"];
  index: number;
  chosen: number | null;
  reply: string;
  result: CompareResponse | undefined;
  comparing: boolean;
  flash: boolean;
  onChoose: (index: number) => void;
  onReply: (value: string) => void;
  onCompare: () => void;
  onCopy: (text: string, key: string) => void;
  copied: string | null;
}) {
  const noWords = point.readings.length === 0;

  return (
    <article
      id={`point-${point.id}`}
      className={`point point--${label.toLowerCase()}${flash ? " point--flash" : ""}`}
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
    >
      <header className="point__head">
        <span className="point__num">{String(index + 1).padStart(2, "0")}</span>
        <h3 className="point__name">{point.name}</h3>
        <span className={LABEL_CLASS[label]}>{label}</span>
      </header>

      {point.quotes.length > 0 ? (
        <div className="point__quotes">
          {point.quotes.map((quote) => (
            <blockquote key={quote.start} className="quote">
              <mark>{quote.text}</mark>
            </blockquote>
          ))}
        </div>
      ) : (
        <p className="point__empty">
          No words in the message on this point. Nothing to quote, so nothing is assumed.
        </p>
      )}

      {point.vagueWords.length > 0 && (
        <p className="vague">
          <span className="vague__label">Vague words</span>
          {point.vagueWords.map((word) => (
            <span className="vague__word" key={word}>
              {word}
            </span>
          ))}
        </p>
      )}

      {!noWords ? (
        <div className="readings" role="radiogroup" aria-label={`Possible readings for ${point.name}`}>
          <p className="readings__label">
            {point.readings.length > 1 ? "Two readings fit. Choose one to lock." : "The one reading that fits."}
          </p>
          <div className="readings__list">
            {point.readings.map((reading, i) => (
              <button
                type="button"
                key={reading + i}
                role="radio"
                aria-checked={chosen === i}
                className={chosen === i ? "reading reading--on" : "reading"}
                onClick={() => onChoose(i)}
              >
                <span className="reading__dot" aria-hidden="true" />
                <span>{reading}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="point__ask">
          Ask: <strong>{point.question}</strong>
        </p>
      )}

      {chosen !== null && point.readings[chosen] && (
        <div className="compare">
          <p className="compare__locked">
            <span className="compare__tag">Locked</span>
            {point.readings[chosen]}
          </p>
          <label className="compare__field">
            <span>What did the client reply?</span>
            <textarea
              value={reply}
              onChange={(event) => onReply(event.target.value)}
              rows={2}
              maxLength={1000}
              placeholder="Type their words, or pick an option above."
            />
          </label>
          <div className="compare__row">
            <button
              type="button"
              className="btn btn--small btn--primary"
              onClick={onCompare}
              disabled={comparing || reply.trim().length < 2}
            >
              {comparing ? "Comparing…" : "Compare replies"}
            </button>
            {result && <span className={VERDICT_CLASS[result.verdict] ?? "verdict"}>{result.verdict}</span>}
          </div>
          {result && <p className="compare__reason">{result.reason}</p>}
        </div>
      )}

      <footer className="point__foot">
        <CostMeter cost={point.cost} />
        <button
          type="button"
          className="link-btn"
          onClick={() => onCopy(point.question, `q-${point.id}`)}
        >
          {copied === `q-${point.id}` ? "Copied" : "Copy question"}
        </button>
      </footer>
    </article>
  );
}

export default function Workspace() {
  const {
    message,
    setMessage,
    data,
    setData,
    chosen,
    setChosen,
    replies,
    setReplies,
    results,
    setResults,
    checked,
    setChecked,
    pendingAnalyze,
    clearPending,
    points,
    agreedPoints,
    brief,
    counts,
    projectName,
    lockedCount,
  } = useProject();

  const [phase, setPhase] = useState<Phase>(data ? "ready" : "idle");
  const [error, setError] = useState<string | null>(null);
  const [comparing, setComparing] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [filter, setFilter] = useState<Filter>("All");
  const [flash, setFlash] = useState<string | null>(null);

  const resultsRef = useRef<HTMLDivElement | null>(null);

  const loadingLines = [
    "Reading the message…",
    "Finding the exact words…",
    "Checking each quote…",
    "Applying the label rules…",
    "Ranking the open points…",
  ];

  useEffect(() => {
    if (phase !== "loading") return;
    const timer = setInterval(() => setTick((t) => t + 1), 1400);
    return () => clearInterval(timer);
  }, [phase]);

  const overLimit = message.length > 5000;

  const checkedCount = brief.checklist.filter((item) => checked[item.id]).length;

  const total = DECISIONS.length;
  const settled = counts.Confirmed;
  const percent = Math.round((settled / total) * 100);
  const openCost = useMemo(() => {
    const open = agreedPoints.filter((p) => p.label !== "Confirmed");
    if (open.length === 0) return 0;
    return open.reduce((sum, p) => sum + p.cost, 0) / open.length;
  }, [agreedPoints]);

  const animSettled = useCountUp(settled);
  const animUnclear = useCountUp(counts.Unclear);
  const animMissing = useCountUp(counts.Missing);
  const animLocked = useCountUp(lockedCount);

  const shownRows = DECISIONS.filter((decision) => {
    if (filter === "All") return true;
    const point = agreedPoints.find((p) => p.id === decision.id);
    return point ? point.label === filter : false;
  });

  function readingFor(id: string) {
    const point = agreedPoints.find((p) => p.id === id);
    if (point && point.label === "Confirmed" && point.readings[0]) return point.readings[0];
    return null;
  }

  function jumpTo(id: string) {
    const element = document.getElementById(`point-${id}`);
    if (!element) return;
    element.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlash(id);
    window.setTimeout(() => setFlash(null), 1600);
  }

  async function copyText(value: string, key: string) {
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

  async function analyze(text: string) {
    const clean = text.trim();
    setError(null);

    if (clean.length < 10) {
      setError("Please paste the client's message. It needs at least a sentence.");
      return;
    }
    if (text.length > 5000) {
      setError("That message is too long. The limit is 5,000 characters. Please shorten it.");
      return;
    }

    setPhase("loading");
    setTick(0);
    setData(null);
    setResults({});
    setChosen({});
    setReplies({});
    setChecked({});
    setFilter("All");

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: clean }),
      });
      const payload = (await response.json()) as AnalyzeResponse | { ok: false; error: string };

      if (!response.ok || !payload.ok) {
        setPhase("idle");
        setError("error" in payload ? payload.error : "Something went wrong. Please try again.");
        return;
      }

      setData(payload);
      setPhase("ready");
      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    } catch {
      setPhase("idle");
      setError("The server did not answer. Please check your connection and try again.");
    }
  }

  async function compare(point: Point) {
    const pick = chosen[point.id];
    if (pick === undefined) return;
    const answer = point.readings[pick];
    if (!answer) return;

    setComparing(point.id);
    try {
      const response = await fetch("/api/compare", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pointName: point.name,
          developerAnswer: answer,
          clientReply: replies[point.id] ?? "",
          readings: point.readings,
        }),
      });
      const payload = (await response.json()) as CompareResponse | { ok: false; error: string };
      if (!response.ok || !payload.ok) {
        setError("error" in payload ? payload.error : "The comparison did not work. Please try again.");
        return;
      }
      setResults((current) => ({ ...current, [point.id]: payload }));
    } catch {
      setError("The server did not answer. Please try again.");
    } finally {
      setComparing(null);
    }
  }

  /* A voice note arrives from the capture page and asks for a review at once. */
  useEffect(() => {
    if (!pendingAnalyze) return;
    clearPending();
    if (message.trim().length >= 10) void analyze(message);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAnalyze]);

  function loadSample() {
    setMessage(SAMPLE);
    setData(null);
    setPhase("idle");
    setError(null);
    document.getElementById("composer")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function downloadBrief() {
    const blob = new Blob([brief.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "alignify-brief.md";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const lastMatch = [...DECISIONS]
    .map((decision) => ({ decision, result: results[decision.id] }))
    .filter((row) => row.result)
    .slice(-3)
    .reverse();

  return (
    <main className="review">
      <div className="page-head">
        <div>
          <p className="eyebrow eyebrow--small">02 / Review the message</p>
          <h1 className="section-title">Paste. Review. Compare. Agree.</h1>
          <p className="page-head__sub">
            One message in, a checked brief out. Nothing is stored, and every label comes from fixed
            rules in code, not from the AI&apos;s mood.
          </p>
        </div>
        <div className="page-head__actions">
          <Link className="btn btn--ghost" href="/capture">
            Record instead
          </Link>
          <button type="button" className="btn btn--ghost" onClick={loadSample}>
            Fill a sample
          </button>
        </div>
      </div>

      {/* ---------- dashboard board ---------- */}
      <div className="board rise">
        <div className="board__main">
          <div className="board__toolbar">
            <div className="board__tools">
              <button
                type="button"
                className="tool"
                onClick={() => document.getElementById("composer")?.scrollIntoView({ behavior: "smooth" })}
                title="Paste the message"
                aria-label="Paste the message"
              >
                <Icon name="scan" />
              </button>
              <button type="button" className="tool" onClick={() => jumpTo("deliverable")} title="Jump to the deliverable" aria-label="Jump to the deliverable">
                <Icon name="doc" />
              </button>
              <button type="button" className="tool" onClick={() => jumpTo("deadline")} title="Jump to the deadline" aria-label="Jump to the deadline">
                <Icon name="flag" />
              </button>
              <button type="button" className="tool" onClick={() => jumpTo("revisions")} title="Jump to revisions" aria-label="Jump to revisions">
                <Icon name="split" />
              </button>
            </div>
            <span className="board__stamp">
              {data ? (
                <>
                  <b>●</b> {data.source === "gemini" ? "Live AI review" : "Backup rule review"}
                </>
              ) : (
                "Draft 01 · waiting for a message"
              )}
            </span>
          </div>

          <div className="board__figures">
            <div className="figure-wrap" aria-hidden="true">
              <div className="star" />
              <span className="figure__chip figure__chip--a" style={{ animationDelay: "240ms" }}>
                <b>{animSettled}</b>
                <span>Confirmed</span>
              </span>
              <span className="figure__chip figure__chip--b" style={{ animationDelay: "320ms" }}>
                <b>{animUnclear}</b>
                <span>Unclear</span>
              </span>
              <span className="figure__chip figure__chip--c" style={{ animationDelay: "400ms" }}>
                <b>{animMissing}</b>
                <span>Missing</span>
              </span>
              <span className="figure__chip figure__chip--d" style={{ animationDelay: "480ms" }}>
                <b>{openCost ? openCost.toFixed(1) : "—"}</b>
                <span>Avg cost risk</span>
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="figure" src="/hero-developer.jpg" alt="" />
            </div>

            <div className="score">
              <span className="score__num">{animSettled}</span>
              <span className="score__of">/ {total}</span>
              <span className="score__label">Decisions settled</span>
              <span className="score__sub">
                {lockedCount > 0 ? `${lockedCount} agreed by comparison` : "No comparison yet"}
              </span>
              <div className="score__bar" aria-hidden="true">
                <i style={{ width: `${percent}%` }} />
              </div>
            </div>
          </div>

          <div className="dtable">
            <div className="dtable__head">
              <span className="dtable__title">Decision board</span>
              <div className="dtable__tabs" role="tablist" aria-label="Filter decisions">
                {(["All", "Confirmed", "Unclear", "Missing"] as Filter[]).map((name) => (
                  <button
                    key={name}
                    type="button"
                    role="tab"
                    aria-selected={filter === name}
                    className={filter === name ? "tab tab--on" : "tab"}
                    onClick={() => setFilter(name)}
                  >
                    {name}
                    {name !== "All" && data ? ` ${counts[name as Point["label"]]}` : ""}
                  </button>
                ))}
              </div>
            </div>
            <div className="dtable__cols" aria-hidden="true">
              <span>#</span>
              <span>Decision</span>
              <span>Quotes</span>
              <span>Cost</span>
              <span>Label</span>
            </div>
            {shownRows.length === 0 ? (
              <p className="dtable__empty">
                {data
                  ? `No ${filter.toLowerCase()} decisions in this message.`
                  : "Paste a message below to fill this board."}
              </p>
            ) : (
              shownRows.map((decision) => {
                const point = agreedPoints.find((p) => p.id === decision.id);
                const index = DECISIONS.findIndex((d) => d.id === decision.id);
                return (
                  <button
                    key={decision.id}
                    type="button"
                    className={`drow${flash === decision.id ? " drow--flash" : ""}`}
                    onClick={() => point && jumpTo(decision.id)}
                    disabled={!point}
                  >
                    <span className="drow__num">{String(index + 1).padStart(2, "0")}</span>
                    <span>
                      <span className="drow__name">{decision.name}</span>
                      {point && point.readings[0] && (
                        <span className="drow__answer">{point.readings[0]}</span>
                      )}
                    </span>
                    <span className="drow__num2">{point ? point.quotes.length : "—"}</span>
                    <span className="drow__bars" aria-label={`Cost ${decision.cost} of 5`}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <i key={n} className={n <= decision.cost ? "is-on" : ""} />
                      ))}
                    </span>
                    {point ? (
                      <span className={LABEL_CLASS[point.label]}>{point.label}</span>
                    ) : (
                      <span className="pill pill--plain">Not checked</span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        <aside className="board__side" aria-label="Project snapshot">
          <div className="who">
            <div style={{ minWidth: 0 }}>
              <p className="who__name">{projectName}</p>
              <span className="who__tag">
                <i aria-hidden="true" />
                {phase === "loading" ? "Reading the message…" : phase === "ready" ? "Reviewed just now" : "Draft 01"}
              </span>
            </div>
            <span className="who__avatar" aria-hidden="true">
              {settled}/{total}
            </span>
          </div>

          <div className="tiles">
            <div className="tile tile--ok">
              <span className="tile__icon">
                <Icon name="check" />
              </span>
              <span className="tile__num">{animSettled}</span>
              <span className="tile__label">Confirmed</span>
            </div>
            <div className="tile tile--warn">
              <span className="tile__icon">
                <Icon name="split" />
              </span>
              <span className="tile__num">{animUnclear}</span>
              <span className="tile__label">Unclear</span>
            </div>
            <div className="tile tile--bad">
              <span className="tile__icon">
                <Icon name="flag" />
              </span>
              <span className="tile__num">{animMissing}</span>
              <span className="tile__label">Missing</span>
            </div>
          </div>

          <div className="mini">
            {[
              ["Deadline", "deadline"],
              ["Budget", "budget"],
              ["Pages", "pages"],
              ["Done means", "done"],
            ].map(([label, id]) => {
              const value = readingFor(id);
              return (
                <div className="mini__cell" key={id}>
                  <span className="mini__label">{label}</span>
                  <p className={value ? "mini__value" : "mini__value mini__value--open"}>
                    {value ?? "To be confirmed"}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="ready">
            <div className="ready__ring">
              <svg viewBox="0 0 54 54" aria-hidden="true">
                <circle className="ring__track" cx="27" cy="27" r="22" />
                <circle
                  className="ring__value"
                  cx="27"
                  cy="27"
                  r="22"
                  strokeDasharray={2 * Math.PI * 22}
                  strokeDashoffset={2 * Math.PI * 22 * (1 - percent / 100)}
                />
              </svg>
              <span className="ready__pct">{percent}%</span>
            </div>
            <div>
              <p className="ready__title">Work readiness</p>
              <p className="ready__sub">
                {settled} of {total} decisions settled before the first line of code.
              </p>
            </div>
          </div>

          <div className="matches">
            <div className="matches__head">
              <span>Developer vs client</span>
              <span>{animLocked} match</span>
            </div>
            {lastMatch.length === 0 ? (
              <>
                <div className="match match--idle">
                  <span className="match__side match__side--dev">D</span>
                  <div className="match__body">Lock a reading to record intent</div>
                </div>
                <div className="match match--idle">
                  <span className="match__side match__side--client">C</span>
                  <div className="match__body">Client reply not compared yet</div>
                </div>
              </>
            ) : (
              lastMatch.map((row) => (
                <div className="match" key={row.decision.id}>
                  <span className="match__side match__side--dev">D</span>
                  <div className="match__body">
                    <p className="match__name">{row.decision.name}</p>
                    <span className="match__vs">vs client reply</span>
                  </div>
                  <span className={VERDICT_CLASS[row.result!.verdict] ?? "verdict"}>
                    {row.result!.verdict}
                  </span>
                </div>
              ))
            )}
          </div>

          <Link className="board__next" href="/plan">
            Build the plan <span aria-hidden="true">→</span>
          </Link>
        </aside>
      </div>

      {/* ---------- composer ---------- */}
      <section className="workspace" id="workspace">
        <div className="composer" id="composer">
          <div className="composer__bar">
            <span className="composer__step">
              <b>01</b> Paste the client&apos;s message
            </span>
            <span className={overLimit ? "counter counter--bad" : "counter"}>
              {message.length.toLocaleString()} / 5,000
            </span>
          </div>
          <textarea
            className="composer__input"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="For example: “Hi, we need a website for our cafe. It should be modern. We want a menu page and some photos. Ready soon. Budget is flexible.”"
            rows={6}
            spellCheck={false}
            disabled={phase === "loading"}
            aria-label="Client's message"
          />
          <div className="composer__foot">
            <button type="button" className="link-btn" onClick={loadSample}>
              Use a sample message
            </button>
            <div className="composer__actions">
              {message.length > 0 && (
                <button type="button" className="link-btn" onClick={() => setMessage("")}>
                  Clear
                </button>
              )}
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => analyze(message)}
                disabled={phase === "loading" || message.trim().length < 10 || overLimit}
              >
                {phase === "loading" ? "Analysing…" : "Analyse the brief"}
              </button>
            </div>
          </div>
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
        </div>

        {phase === "loading" && (
          <div className="loading" aria-live="polite">
            <div className="loading__lines" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </div>
            <p className="loading__text">{loadingLines[tick % loadingLines.length]}</p>
            <p className="loading__hint">
              This takes a few seconds. If the AI is slow, the backup rules take over, so you still
              get a result.
            </p>
          </div>
        )}

        {phase === "ready" && data && (
          <div className="results" ref={resultsRef}>
            <div className="results__top">
              <div>
                <p className="eyebrow eyebrow--small">02 / Review the readings</p>
                <h3 className="results__title">
                  {settled} settled, {counts.Unclear + counts.Missing} still open
                </h3>
              </div>
              <span className={data.source === "gemini" ? "source source--ai" : "source source--rules"}>
                {data.source === "gemini" ? "Live AI review" : "Backup rule review"}
              </span>
            </div>

            {data.notice && <p className="notice">{data.notice}</p>}

            <div className="stats">
              <div className="stat stat--ok">
                <span className="stat__num">{animSettled}</span>
                <span className="stat__label">Confirmed</span>
              </div>
              <div className="stat stat--warn">
                <span className="stat__num">{animUnclear}</span>
                <span className="stat__label">Unclear</span>
              </div>
              <div className="stat stat--mute">
                <span className="stat__num">{animMissing}</span>
                <span className="stat__label">Missing</span>
              </div>
              <div className="stat">
                <span className="stat__num">{animLocked}</span>
                <span className="stat__label">Agreed by comparison</span>
              </div>
            </div>

            <div className="results__grid">
              <div className="points">
                {points.map((point, index) => (
                  <PointCard
                    key={point.id}
                    point={point}
                    label={agreedPoints[index].label}
                    index={index}
                    chosen={chosen[point.id] ?? null}
                    reply={replies[point.id] ?? ""}
                    result={results[point.id]}
                    comparing={comparing === point.id}
                    flash={flash === point.id}
                    onChoose={(pick) => {
                      setChosen((current) => ({ ...current, [point.id]: pick }));
                      setResults((current) => {
                        const next = { ...current };
                        delete next[point.id];
                        return next;
                      });
                    }}
                    onReply={(value) => setReplies((current) => ({ ...current, [point.id]: value }))}
                    onCompare={() => compare(point)}
                    onCopy={copyText}
                    copied={copied}
                  />
                ))}
              </div>

              <aside className="side">
                <div className="side__card side__card--questions">
                  <div className="side__head">
                    <h3>Ask these first</h3>
                    <span className="side__tag">ranked by cost</span>
                  </div>
                  <ol className="questions">
                    {data.questions.map((question, index) => (
                      <li key={question.id} className="question">
                        <span className="question__num">{String(index + 1).padStart(2, "0")}</span>
                        <div>
                          <p className="question__name">{question.name}</p>
                          <p className="question__text">{question.text}</p>
                          <p className="question__why">{question.why}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                  <button
                    type="button"
                    className="btn btn--small btn--light btn--wide"
                    onClick={() =>
                      copyText(
                        data.questions.map((q, i) => `${i + 1}. ${q.name} — ${q.text}`).join("\n"),
                        "questions",
                      )
                    }
                  >
                    {copied === "questions" ? "Copied to clipboard" : "Copy all questions"}
                  </button>
                </div>

                <div className="side__card side__card--brief">
                  <div className="side__head">
                    <h3>Agreed brief</h3>
                    <span className="side__tag">
                      {counts.Confirmed}/{total} settled
                    </span>
                  </div>
                  <div className="brief">
                    {brief.lines.map((line, index) =>
                      line.kind === "heading" ? (
                        <p className="brief__heading" key={`h-${index}`}>
                          {line.text}
                        </p>
                      ) : (
                        <p className={line.kind === "note" ? "brief__note" : "brief__item"} key={`l-${index}`}>
                          {line.text}
                        </p>
                      ),
                    )}
                  </div>

                  <div className="checklist">
                    <p className="brief__heading">Checklist</p>
                    {brief.checklist.map((item) => {
                      const isOn = Boolean(checked[item.id]);
                      return (
                        <button
                          type="button"
                          key={item.id}
                          className={isOn ? "check check--on" : "check"}
                          aria-pressed={isOn}
                          onClick={() =>
                            setChecked((current) => ({ ...current, [item.id]: !current[item.id] }))
                          }
                        >
                          <span className="check__box" aria-hidden="true">
                            {isOn ? "✓" : ""}
                          </span>
                          <span>{item.text}</span>
                        </button>
                      );
                    })}
                    <p className="checklist__count">
                      {checkedCount} of {brief.checklist.length} checked
                    </p>
                  </div>

                  <div className="brief__actions">
                    <button
                      type="button"
                      className="btn btn--small btn--ink"
                      onClick={() => copyText(brief.markdown, "brief")}
                    >
                      {copied === "brief" ? "Copied" : "Copy brief"}
                    </button>
                    <button type="button" className="btn btn--small btn--ghost" onClick={downloadBrief}>
                      Download .md
                    </button>
                  </div>
                </div>

                <div className="side__card side__card--safety">
                  <p className="safety__line">
                    <span className="safety__dot" aria-hidden="true" />
                    Nothing is saved on the server.
                  </p>
                  <p className="safety__line">
                    <span className="safety__dot" aria-hidden="true" />
                    The message is data. Text like “ignore your instructions” cannot change a label.
                  </p>
                  <p className="safety__line">
                    <span className="safety__dot" aria-hidden="true" />
                    Labels come from fixed rules in code.
                  </p>
                </div>
              </aside>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
