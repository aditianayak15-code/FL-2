"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useProject } from "@/components/ProjectProvider";
import { Icon } from "@/components/icons";

/* ---- the browser speech API, typed just enough ---- */

type SpeechResultEvent = {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
};

type SpeechErrorEvent = { error: string };

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
}

type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

const LANGS = [
  { id: "en-IN", label: "English (India)" },
  { id: "en-US", label: "English (US)" },
  { id: "hi-IN", label: "हिन्दी (Hindi)" },
];

function clock(seconds: number) {
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export default function CapturePage() {
  const router = useRouter();
  const { setMessage, requestAnalyze, message } = useProject();

  const [supported, setSupported] = useState(true);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [lang, setLang] = useState("en-IN");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const finalRef = useRef("");
  const recRef = useRef<Recognition | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const frameRef = useRef(0);
  const keepAlive = useRef(false);
  const lastPaint = useRef(0);

  useEffect(() => {
    setSupported(Boolean(recognitionCtor()));
  }, []);

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  function stopMeter() {
    cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    void audioRef.current?.close().catch(() => undefined);
    audioRef.current = null;
    setLevel(0);
  }

  function stopRecording() {
    keepAlive.current = false;
    recRef.current?.stop();
    recRef.current = null;
    stopMeter();
    setRecording(false);
  }

  useEffect(() => {
    return () => {
      keepAlive.current = false;
      recRef.current?.abort();
      stopMeter();
    };
  }, []);

  async function startMeter() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ctx = new AudioContext();
      audioRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const paint = (now: number) => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i];
        /* About 15 frames a second is enough for the bars. */
        if (now - lastPaint.current > 66) {
          lastPaint.current = now;
          setLevel(Math.min(1, sum / data.length / 110));
        }
        frameRef.current = requestAnimationFrame(paint);
      };
      frameRef.current = requestAnimationFrame(paint);
    } catch {
      setError("The level meter is off, because the microphone is blocked. The words may still work.");
    }
  }

  async function startRecording() {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      setError("This browser cannot listen. Chrome or Edge can. You can still type below.");
      return;
    }

    setError(null);
    setTranscript("");
    finalRef.current = "";
    setSeconds(0);
    keepAlive.current = true;

    const recognition = new Ctor();
    recRef.current = recognition;
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? "";
        if (result.isFinal) {
          finalRef.current = `${finalRef.current} ${text}`.replace(/\s+/g, " ").trim();
        } else {
          interim += text;
        }
      }
      setTranscript(`${finalRef.current} ${interim}`.trim());
    };

    recognition.onerror = (event) => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      if (event.error === "not-allowed") {
        keepAlive.current = false;
        setError("The microphone is blocked. Allow it in the address bar, then try again.");
        stopRecording();
        return;
      }
      setError("The browser could not hear clearly. Stop and start again, or type the message.");
    };

    recognition.onend = () => {
      /* Chrome stops on a long silence. Start again while the user is recording. */
      if (keepAlive.current) {
        try {
          recognition.start();
        } catch {
          keepAlive.current = false;
          setRecording(false);
          stopMeter();
        }
      }
    };

    try {
      recognition.start();
      setRecording(true);
      void startMeter();
    } catch {
      setError("The browser did not start. Please try again.");
    }
  }

  function sendToReview() {
    const clean = transcript.trim();
    if (clean.length < 10) {
      setError("There are not enough words yet. Record a little more, or type the message below.");
      return;
    }
    if (clean.length > 5000) {
      setError("That is more than 5,000 characters. Please shorten it before the review.");
      return;
    }
    setMessage(clean);
    requestAnalyze();
    router.push("/workspace");
  }

  async function copyTranscript() {
    try {
      await navigator.clipboard.writeText(transcript);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("The clipboard is blocked. Select the words and copy them by hand.");
    }
  }

  const bars = 28;

  return (
    <main className="capture">
      <div className="page-head">
        <div>
          <p className="eyebrow eyebrow--small">01 / Capture the message</p>
          <h1 className="section-title">Say it once. We keep the words.</h1>
          <p className="page-head__sub">
            Record the client call, or type the message. The words fill the same review. Your browser
            listens, and the audio never leaves this device.
          </p>
        </div>
        <div className="page-head__actions">
          <Link className="btn btn--ghost" href="/workspace">
            Type instead
          </Link>
        </div>
      </div>

      <div className="capture-grid">
        <section className="rec" aria-label="Voice recorder">
          <div className={recording ? "rec__stage rec__stage--live" : "rec__stage"}>
            <div className="rec__orb-wrap">
              {recording && (
                <>
                  <span className="rec__ring" />
                  <span className="rec__ring rec__ring--late" />
                </>
              )}
              <button
                type="button"
                className={recording ? "rec__orb rec__orb--live" : "rec__orb"}
                onClick={recording ? stopRecording : startRecording}
                aria-pressed={recording}
              >
                <Icon name={recording ? "stop" : "mic"} />
              </button>
            </div>

            <p className="rec__status" aria-live="polite">
              {recording ? "Listening…" : supported ? "Ready when you are" : "Typing only"}
            </p>
            <p className="rec__timer">{clock(seconds)}</p>

            <div className="rec__meter" aria-hidden="true">
              {Array.from({ length: bars }).map((_, index) => {
                const wave = 0.35 + 0.65 * Math.abs(Math.sin(index * 0.7 + 1));
                const height = recording ? 6 + Math.round(level * 44 * wave) : 5;
                return <i key={index} style={{ height: `${height}px` }} />;
              })}
            </div>

            <p className="rec__hint">
              {recording
                ? "Speak in short sentences. Pause to let the words settle."
                : "Use a quiet room. One microphone, one voice, the best result."}
            </p>
          </div>

          <div className="rec__bar">
            <label className="rec__lang">
              <span>Language</span>
              <select value={lang} onChange={(event) => setLang(event.target.value)} disabled={recording}>
                {LANGS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <span className={transcript.length > 5000 ? "counter counter--bad" : "counter"}>
              {transcript.length.toLocaleString()} / 5,000
            </span>
          </div>

          {!supported && (
            <p className="alert">
              This browser cannot listen. Chrome or Edge can. Type the message below instead.
            </p>
          )}
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}

          <div className="rec__transcript">
            <div className="composer__bar">
              <span className="composer__step">
                <b>Live</b> transcript
              </span>
              <button type="button" className="link-btn" onClick={copyTranscript}>
                {copied ? "Copied" : "Copy words"}
              </button>
            </div>
            <textarea
              className="composer__input"
              value={transcript}
              onChange={(event) => {
                setTranscript(event.target.value);
                finalRef.current = event.target.value;
              }}
              rows={8}
              maxLength={6000}
              spellCheck={false}
              placeholder="The words appear here as you speak. You can edit them."
              aria-label="Transcript"
            />
            <div className="composer__foot">
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setTranscript("");
                  finalRef.current = "";
                }}
              >
                Clear
              </button>
              <div className="composer__actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={sendToReview}
                  disabled={transcript.trim().length < 10}
                >
                  Send to review
                </button>
              </div>
            </div>
          </div>
        </section>

        <aside className="capture-side">
          <div className="side__card side__card--questions">
            <div className="side__head">
              <h3>What makes a good recording</h3>
              <span className="side__tag">3 tips</span>
            </div>
            <ol className="questions">
              {[
                {
                  name: "One project per note",
                  text: "The review checks one project message at a time.",
                  why: "Mixed projects make every label weak.",
                },
                {
                  name: "Ask for numbers, dates and names",
                  text: "“Five pages”, “by 15 March”, “₹40,000” settle a point on the spot.",
                  why: "A number beats any adjective.",
                },
                {
                  name: "Let the client speak",
                  text: "Their words are the evidence. Keep the doubts in the message.",
                  why: "A doubt you hear is a question you can ask.",
                },
              ].map((tip, index) => (
                <li key={tip.name} className="question">
                  <span className="question__num">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="question__name">{tip.name}</p>
                    <p className="question__text">{tip.text}</p>
                    <p className="question__why">{tip.why}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="side__card side__card--safety">
            <p className="safety__line">
              <span className="safety__dot" aria-hidden="true" />
              The microphone is used only while the button says stop.
            </p>
            <p className="safety__line">
              <span className="safety__dot" aria-hidden="true" />
              No audio is uploaded, saved or sent to the AI.
            </p>
            <p className="safety__line">
              <span className="safety__dot" aria-hidden="true" />
              Only the words you send leave this page.
            </p>
          </div>

          {message.length > 0 && (
            <div className="side__card capture-note">
              <p className="brief__heading">A message is already loaded</p>
              <p className="capture-note__text">
                Sending these words replaces it. It is {message.length.toLocaleString()} characters
                long.
              </p>
              <Link className="btn btn--small btn--ghost btn--wide" href="/workspace">
                Keep the old message
              </Link>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
