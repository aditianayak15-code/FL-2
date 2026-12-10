import Link from "next/link";
import { Icon } from "@/components/icons";

const FEATURES: Array<{ href: string; icon: "mic" | "doc" | "split" | "plan"; title: string; text: string; tag: string }> = [
  {
    href: "/capture",
    icon: "mic",
    title: "Voice capture",
    text: "Record the client call in the browser. The words become the message to review, and the audio never leaves the device.",
    tag: "New",
  },
  {
    href: "/workspace",
    icon: "doc",
    title: "Decision board",
    text: "Eleven decisions, each quoted, labelled and ranked by what a wrong guess costs.",
    tag: "Core",
  },
  {
    href: "/workspace",
    icon: "split",
    title: "Developer vs client",
    text: "Keep your own reading private. Ask the client without showing it. Compare the two and get a fair verdict.",
    tag: "Compare",
  },
  {
    href: "/plan",
    icon: "plan",
    title: "Plan and quote guard",
    text: "Turn settled points into a build order, an hours estimate and a price you can defend.",
    tag: "New",
  },
];

export default function HomePage() {
  return (
    <main className="home">
      <section className="hero">
        <div className="hero__copy rise">
          <p className="eyebrow">
            <span className="eyebrow__dot" aria-hidden="true" />
            Project clarity workspace
          </p>
          <h1 className="hero__title">
            Settle it <em>before</em> you build it.
          </h1>
          <p className="stage__lede">
            A client message looks simple until you quote a price. Alignify marks every decision as
            confirmed, unclear or missing, keeps the exact words, and shows what to ask first.
          </p>
          <div className="stage__actions">
            <Link className="btn btn--primary" href="/workspace">
              Review a message
            </Link>
            <Link className="btn btn--ghost" href="/capture">
              Record the call
            </Link>
          </div>
          <ul className="stage__meta">
            <li>11 decisions checked</li>
            <li>Voice or text</li>
            <li>1 agreed brief</li>
          </ul>
        </div>

        <div className="hero__figure rise" style={{ animationDelay: "90ms" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="hero__img"
            src="/hero-developer.jpg"
            alt="A developer holding a checked project checklist"
          />
          <span className="hero__chip hero__chip--ok">
            <b>4</b> confirmed
          </span>
          <span className="hero__chip hero__chip--warn">
            <b>4</b> unclear
          </span>
          <span className="hero__chip hero__chip--bad">
            <b>3</b> missing
          </span>
        </div>
      </section>

      <section className="states" aria-label="The three labels">
        <article className="state-card state-card--ok">
          <span className="pill pill--ok">Confirmed</span>
          <h2>One clear answer</h2>
          <p>One reading fits the words, and a real quote backs it. This goes into the brief.</p>
        </article>
        <article className="state-card state-card--warn">
          <span className="pill pill--warn">Unclear</span>
          <h2>Two readings fit</h2>
          <p>The words allow more than one answer. You lock the one you mean, then check it.</p>
        </article>
        <article className="state-card state-card--bad">
          <span className="pill pill--mute">Missing</span>
          <h2>No words at all</h2>
          <p>Nothing is assumed. The point becomes a question, ranked by what a guess would cost.</p>
        </article>
      </section>

      <section className="features">
        <div className="features__head">
          <div>
            <p className="eyebrow eyebrow--small">Four tools, one thread</p>
            <h2 className="section-title">A hard job, made small steps.</h2>
          </div>
          <p className="features__sub">
            Each page does one part of the work, and the message follows you between them. No account,
            no setup, no stored data.
          </p>
        </div>
        <div className="feature-grid">
          {FEATURES.map((feature) => (
            <Link className="feature" href={feature.href} key={feature.title}>
              <span className="feature__top">
                <span className="feature__icon">
                  <Icon name={feature.icon} />
                </span>
                <span className="feature__tag">{feature.tag}</span>
              </span>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
              <span className="feature__go">
                Open <span aria-hidden="true">→</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="how">
        <div className="how__inner">
          <div className="how__head">
            <div>
              <p className="eyebrow eyebrow--small eyebrow--light">How it works</p>
              <h2 className="section-title section-title--light">Four steps, no guesses.</h2>
            </div>
            <Link className="btn btn--light" href="/workspace">
              Open the workspace
            </Link>
          </div>
          <div className="how__steps">
            {[
              {
                n: "01",
                title: "Capture",
                text: "Type the message, or record the call and read the live transcript.",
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
                title: "Plan",
                text: "The brief and the plan use confirmed details only, and say “to be confirmed” elsewhere.",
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

      <section className="trust">
        <div className="trust__inner">
          <div>
            <p className="eyebrow eyebrow--small">Privacy and limits</p>
            <h2 className="section-title">Small server, few promises, all kept.</h2>
            <p className="trust__text">
              The Gemini key stays on the server, so the browser and the room never see it. Long
              messages are refused, each visitor gets a set number of calls a minute, and a slow AI
              never freezes the page: after about twenty seconds and one retry, the backup takes over.
            </p>
            <p className="trust__text">
              Voice is read by your own browser. The audio is not uploaded, saved or sent anywhere.
            </p>
          </div>
          <div className="trust__table">
            {[
              ["Message limit", "5,000 characters"],
              ["Rate limit", "12 calls a minute per visitor"],
              ["AI wait", "20 seconds, one retry"],
              ["Voice", "Stays in the browser"],
              ["Storage", "None"],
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

      <section className="band">
        <div className="band__inner">
          <p className="eyebrow eyebrow--small eyebrow--light">Start where you are</p>
          <h2 className="band__title">One message. One clear brief.</h2>
          <div className="band__actions">
            <Link className="btn btn--light" href="/capture">
              Record the client call
            </Link>
            <Link className="btn btn--primary" href="/workspace">
              Paste the message
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
