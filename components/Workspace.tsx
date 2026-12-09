"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SAMPLE } from "./sample";
import { buildBrief, projectNameFrom } from "@/lib/brief";
import type { AnalyzeResponse, CompareResponse, Point } from "@/lib/types";

type Phase = "idle" | "loading" | "ready";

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
  onChoose: (index: number) => void;
  onReply: (value: string) => void;
  onCompare: () => void;
  onCopy: (text: string, key: string) => void;
  copied: string | null;
}) {
  const noWords = point.readings.length === 0;

  return (
    <article className={`point point--${label.toLowerCase()}`}>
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
              className="btn btn--small btn--ink"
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
  const [message, setMessage] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [data, setData] = useState<AnalyzeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, CompareResponse>>({});
  const [comparing, setComparing] = useState<string | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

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

  const points = data?.points ?? [];
  const overLimit = message.length > 5000;

  const agreedPoints = useMemo<Point[]>(() => {
    return points.map((point) => {
      const pick = chosen[point.id];
      const verdict = results[point.id]?.verdict;
      if (verdict === "Match" && pick !== undefined && point.readings[pick]) {
        return { ...point, label: "Confirmed", readings: [point.readings[pick]] };
      }
      return point;
    });
  }, [points, chosen, results]);

  const brief = useMemo(
    () => buildBrief(agreedPoints, projectNameFrom(data?.message ?? "")),
    [agreedPoints, data],
  );

  const counts = useMemo(() => {
    return agreedPoints.reduce(
      (acc, point) => {
        acc[point.label] += 1;
        return acc;
      },
      { Confirmed: 0, Unclear: 0, Missing: 0 },
    );
  }, [agreedPoints]);

  const checkedCount = brief.checklist.filter((item) => checked[item.id]).length;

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

  function loadSample() {
    setMessage(SAMPLE);
    setData(null);
    setPhase("idle");
    setError(null);
    document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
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

  const lockedCount = Object.values(results).filter((r) => r.verdict === "Match").length;

  return (
    <>
      <header className="site-head">
        <a className="brand" href="#top">
          <span className="brand__mark" aria-hidden="true">
            A
          </span>
          <span className="brand__word">Alignify</span>
        </a>
        <nav className="site-nav" aria-label="Main">
          <a href="#how">How it works</a>
          <a href="#trust">Privacy</a>
          <a className="site-nav__cta" href="#workspace">
            Open the workspace
          </a>
        </nav>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero__inner">
            <div className="hero__copy">
              <p className="eyebrow">
                <span className="eyebrow__dot" aria-hidden="true" />
                A clarity workspace for clients and builders
              </p>
              <h1 className="hero__title">
                Settle it <em>before</em> you build it.
              </h1>
              <p className="hero__lede">
                Paste the message a client sent. Alignify marks what is clear, quotes the exact
                words, and asks the questions that cost money if you guess.
              </p>
              <div className="hero__actions">
                <a className="btn btn--primary" href="#workspace">
                  Start clarifying
                  <span aria-hidden="true">↓</span>
                </a>
                <button type="button" className="btn btn--ghost" onClick={loadSample}>
                  Try a sample project
                </button>
              </div>
              <ul className="hero__meta">
                <li>11 decisions checked</li>
                <li>2 readings at most</li>
                <li>1 agreed brief</li>
              </ul>
            </div>

            <div className="paper-wrap" aria-hidden="true">
              <div className="paper">
                <div className="paper__head">
                  <span>Project agreement</span>
                  <span>Draft 01</span>
                </div>
                <div className="paper__rows">
                  <div className="paper__row">
                    <span className="paper__label">Deliverable</span>
                    <span className="paper__line paper__line--short" />
                    <span className="stamp stamp--ok">Confirmed</span>
                  </div>
                  <div className="paper__row">
                    <span className="paper__label">Pages</span>
                    <span className="paper__line" />
                    <span className="stamp stamp--warn">Unclear</span>
                  </div>
                  <div className="paper__row">
                    <span className="paper__label">Budget</span>
                    <span className="paper__line paper__line--short" />
                    <span className="stamp stamp--mute">Missing</span>
                  </div>
                  <div className="paper__row">
                    <span className="paper__label">Deadline</span>
                    <span className="paper__line" />
                    <span className="stamp stamp--warn">Unclear</span>
                  </div>
                </div>
                <div className="paper__note">
                  <span className="paper__quote">“should be ready soon”</span>
                  <span className="paper__flag">costly if wrong</span>
                </div>
                <div className="paper__foot">
                  <span>Quotes checked word for word</span>
                  <span className="paper__seal">A</span>
                </div>
              </div>
              <div className="paper__shadow" />
            </div>
          </div>

          <div className="ticker">
            <span>Gemini key stays on the server</span>
            <span aria-hidden="true">·</span>
            <span>No storage</span>
            <span aria-hidden="true">·</span>
            <span>Backup when the AI is down</span>
            <span aria-hidden="true">·</span>
            <span>Labels decided by code</span>
          </div>
        </section>

        <section className="workspace" id="workspace">
          <div className="workspace__inner">
            <header className="workspace__head">
              <p className="eyebrow eyebrow--small">The workspace</p>
              <h2 className="section-title">Paste. Review. Compare. Agree.</h2>
              <p className="workspace__sub">
                One message in. A checked brief out. Nothing is stored, and every label comes
                from fixed rules, not from the AI's mood.
              </p>
            </header>

            <div className="composer">
              <div className="composer__bar">
                <span className="composer__step">01 / Paste the client's message</span>
                <span className={overLimit ? "counter counter--bad" : "counter"}>
                  {message.length.toLocaleString()} / 5,000
                </span>
              </div>
              <textarea
                className="composer__input"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="For example: “Hi, we need a website for our cafe. It should be modern. We want a menu page and some photos. Ready soon. Budget is flexible.”"
                rows={7}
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
                  This takes a few seconds. If the AI is slow, the backup rules take over, so
                  you still get a result.
                </p>
              </div>
            )}

            {phase === "ready" && data && (
              <div className="results" ref={resultsRef}>
                <div className="results__top">
                  <div>
                    <p className="eyebrow eyebrow--small">02 / Review the readings</p>
                    <h3 className="results__title">
                      {counts.Confirmed} settled, {counts.Unclear + counts.Missing} still open
                    </h3>
                  </div>
                  <span className={data.source === "gemini" ? "source source--ai" : "source source--rules"}>
                    {data.source === "gemini" ? "Live AI review" : "Backup rule review"}
                  </span>
                </div>

                {data.notice && <p className="notice">{data.notice}</p>}

                <div className="stats">
                  <div className="stat stat--ok">
                    <span className="stat__num">{counts.Confirmed}</span>
                    <span className="stat__label">Confirmed</span>
                  </div>
                  <div className="stat stat--warn">
                    <span className="stat__num">{counts.Unclear}</span>
                    <span className="stat__label">Unclear</span>
                  </div>
                  <div className="stat stat--mute">
                    <span className="stat__num">{counts.Missing}</span>
                    <span className="stat__label">Missing</span>
                  </div>
                  <div className="stat stat--plain">
                    <span className="stat__num">{lockedCount}</span>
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
                        <h3>Ask these five</h3>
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
                        className="btn btn--small btn--ghost btn--wide"
                        onClick={() =>
                          copyText(
                            data.questions
                              .map(
                                (q, i) =>
                                  `${i + 1}. ${q.name} — ${q.text}`,
                              )
                              .join("\n"),
                            "questions",
                          )
                        }
                      >
                        {copied === "questions" ? "Copied to clipboard" : "Copy all five"}
                      </button>
                    </div>

                    <div className="side__card side__card--brief">
                      <div className="side__head">
                        <h3>Agreed brief</h3>
                        <span className="side__tag">
                          {counts.Confirmed}/11 settled
                        </span>
                      </div>
                      <div className="brief">
                        {brief.lines.map((line, index) =>
                          line.kind === "heading" ? (
                            <p className="brief__heading" key={`h-${index}`}>
                              {line.text}
                            </p>
                          ) : (
                            <p
                              className={line.kind === "note" ? "brief__note" : "brief__item"}
                              key={`l-${index}`}
                            >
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
                        Your message is treated as data. Text like “ignore your instructions”
                        cannot change a label.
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
          </div>
        </section>

        <section className="how" id="how">
          <div className="how__inner">
            <header className="how__head">
              <p className="eyebrow eyebrow--small eyebrow--light">How it works</p>
              <h2 className="section-title section-title--light">Four steps, no guesses.</h2>
            </header>
            <div className="how__steps">
              {[
                {
                  n: "01",
                  title: "Paste",
                  text: "Drop in the message as it arrived. Its exact words are the evidence.",
                },
                {
                  n: "02",
                  title: "Analyse",
                  text: "Eleven decisions are checked. Real quotes are kept, missing points are added.",
                },
                {
                  n: "03",
                  title: "Compare",
                  text: "Lock one reading, then compare the client's reply. The verdict is fair and fast.",
                },
                {
                  n: "04",
                  title: "Agree",
                  text: "The brief uses only confirmed details, and says “to be confirmed” everywhere else.",
                },
              ].map((step) => (
                <div className="how__step" key={step.n}>
                  <span className="how__num">{step.n}</span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="trust" id="trust">
          <div className="trust__inner">
            <div>
              <p className="eyebrow eyebrow--small">Privacy and limits</p>
              <h2 className="section-title">Small server, few promises, all kept.</h2>
              <p className="trust__text">
                The Gemini key stays on the server, so the browser and the room never see it.
                Long messages are refused, each visitor gets a set number of calls a minute,
                and a slow AI never freezes the page: after about twenty seconds and one retry,
                the backup takes over.
              </p>
              <p className="trust__text">
                Error messages are written for people, not raw server text. No database, no
                accounts, no tracking, and nothing written to disk.
              </p>
            </div>
            <div className="trust__table">
              {[
                ["Message limit", "5,000 characters"],
                ["Rate limit", "12 calls a minute per visitor"],
                ["AI wait", "20 seconds, one retry"],
                ["Storage", "None"],
                ["Quotes", "Checked against the message"],
                ["Labels", "Fixed rules in code"],
              ].map(([key, value]) => (
                <div className="trust__row" key={key}>
                  <span>{key}</span>
                  <span>{value}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="site-foot">
        <div className="site-foot__inner">
          <p className="site-foot__brand">Alignify</p>
          <p className="site-foot__tag">Settle it before you build it.</p>
          <p className="site-foot__note">Clear agreements. Considered work.</p>
        </div>
      </footer>
    </>
  );
}
