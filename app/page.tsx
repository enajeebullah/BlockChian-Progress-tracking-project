import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Blocks,
  Check,
  Clock3,
  GraduationCap,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const highlights = [
  {
    icon: Blocks,
    title: "A history you can verify",
    description:
      "Assignment milestones are designed to be recorded as transparent Sepolia transactions.",
  },
  {
    icon: LockKeyhole,
    title: "The right people, in control",
    description:
      "Wallet-based permissions reserve progress updates for students and reviews for their teacher.",
  },
  {
    icon: Clock3,
    title: "Progress with context",
    description:
      "Keep deadlines, timestamps, and submission status together in one clear assignment record.",
  },
];

export default function Home() {
  return (
    <main className="landing-page">
      <header className="landing-nav">
        <Link aria-label="LedgerLearn home" className="brand" href="/">
          <span className="brand-mark">
            <GraduationCap size={21} strokeWidth={2.2} />
          </span>
          <span>ledger<span className="brand-light">learn</span></span>
        </Link>
        <nav aria-label="Main navigation" className="landing-nav-links">
          <a href="#how-it-works">How it works</a>
          <a href="#for-everyone">For everyone</a>
        </nav>
        <Link className="button button-dark nav-cta" href="/teacher">
          Open dashboard <ArrowUpRight size={16} />
        </Link>
      </header>

      <section className="hero-section">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> BUILT FOR BETTER LEARNING</div>
          <h1>Make every step<br />of learning <span>count.</span></h1>
          <p>
            A clearer way for teachers and students to create, track, and
            review assignments — with a verifiable history on the blockchain.
          </p>
          <div className="hero-actions">
            <Link className="button button-dark button-large" href="/teacher">
              Explore teacher view <ArrowRight size={17} />
            </Link>
            <Link className="button button-outline button-large" href="/student">
              Student dashboard
            </Link>
          </div>
          <div className="hero-note">
            <ShieldCheck size={17} />
            <span>Wallet-based access · Sepolia testnet ready</span>
          </div>
        </div>

        <div aria-label="Assignment progress dashboard preview" className="hero-art">
          <div className="art-glow" />
          <div className="preview-card preview-main">
            <div className="preview-heading">
              <span className="preview-icon"><Blocks size={17} /></span>
              <span className="preview-overline">ASSIGNMENT OVERVIEW</span>
              <span className="preview-menu">•••</span>
            </div>
            <div className="preview-title">Research proposal</div>
            <div className="preview-subtitle">BIO 204 · Due in 4 days</div>
            <div className="preview-progress-row">
              <span>Overall progress</span><strong>68%</strong>
            </div>
            <div className="progress-track"><span style={{ width: "68%" }} /></div>
            <div className="preview-steps">
              <div className="preview-step done"><span><Check size={12} /></span><div><strong>Assignment created</strong><small>Recorded on Sepolia</small></div></div>
              <div className="preview-step current"><span>2</span><div><strong>Work in progress</strong><small>Updated just now</small></div></div>
              <div className="preview-step"><span>3</span><div><strong>Teacher review</strong><small>After submission</small></div></div>
            </div>
            <div className="preview-chain"><span className="chain-pulse" /> PREVIEW · NOT A LIVE TRANSACTION</div>
          </div>
          <div className="preview-card floating-card">
            <div className="floating-icon"><Check size={17} /></div>
            <div><strong>Milestone recorded</strong><small>Student progress updated</small></div>
            <ArrowDownRight className="floating-arrow" size={16} />
          </div>
          <div className="art-caption"><Sparkles size={14} /> A more transparent classroom</div>
        </div>
      </section>

      <section className="trust-strip" id="for-everyone">
        <div><span className="trust-number">01</span><span>Teachers create and assign</span></div>
        <div><span className="trust-number">02</span><span>Students update their progress</span></div>
        <div><span className="trust-number">03</span><span>Submissions get reviewed</span></div>
      </section>

      <section className="feature-section" id="how-it-works">
        <div className="section-heading">
          <div className="eyebrow">A BETTER WAY TO STAY ON TRACK</div>
          <h2>Built around the work,<br />not the paperwork.</h2>
        </div>
        <div className="feature-grid">
          {highlights.map(({ icon: Icon, title, description }, index) => (
            <article className="feature-card" key={title}>
              <div className="feature-icon"><Icon size={20} /></div>
              <span className="feature-number">0{index + 1}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="role-cta">
        <div>
          <div className="eyebrow">YOUR WORKSPACE IS READY</div>
          <h2>Start with your role.</h2>
          <p>Connect a Sepolia wallet to load real assignments and record progress on-chain.</p>
        </div>
        <div className="role-cta-actions">
          <Link className="button button-white" href="/teacher">I&apos;m a teacher <ArrowRight size={16} /></Link>
          <Link className="button button-muted" href="/student">I&apos;m a student <ArrowRight size={16} /></Link>
        </div>
      </section>

      <footer className="landing-footer">
        <Link aria-label="LedgerLearn home" className="brand" href="/">
          <span className="brand-mark"><GraduationCap size={18} /></span>
          <span>ledger<span className="brand-light">learn</span></span>
        </Link>
        <span>Semester project · Sepolia testnet · Never send real funds</span>
      </footer>
    </main>
  );
}
