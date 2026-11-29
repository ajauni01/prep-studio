"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2, ChevronDown, Clock3, Code2, FileText, ListChecks, MessageCircleQuestion, Mic, Moon, Sun, X } from "lucide-react";
import { COMPANY_LINK_LIMITS, validateCompanyLinks } from "@/lib/company-links";
import type { PrepPreferences, Profile } from "@/lib/types";
import { initialProfile, STACK_SUGGESTIONS } from "@/lib/types";
import { ROLE_FAMILIES, inferRoleFamily, isRoleFamily, roleFamilyDetails } from "@/lib/role-families";
import { isReferralCode } from "@/lib/referrals";
import { recordPrepStudioEvent } from "@/lib/analytics-client";
import HeroWorkflowPreview from "./HeroWorkflowPreview";
import LandingSections from "./LandingSections";
import RolePractice from "./RolePractice";

type Stage = "welcome" | "tour" | "exercise" | "survey" | "review";
type Props = {
  accountKey: string;
  signal: AbortSignal;
  dark: boolean;
  onToggleTheme: () => void;
  signedIn: boolean;
  accountMenu?: ReactNode;
  authReady: boolean;
  onSignIn: () => void;
  onDashboard?: () => void;
  onExploreDemo: () => void;
  onPrepare: (profile: Profile, mode: "free" | "research") => void;
  onLater: () => void;
  landingDetails?: ReactNode;
};

const DEFAULT_PREFS: PrepPreferences = { technical: true, behavioral: true, spokenMock: true, panelQuestions: true };
const STAGES: Stage[] = ["welcome", "tour", "exercise", "survey", "review"];
const STEPS = [
  { title: "Try", description: "Answer a free question for your role.", icon: MessageCircleQuestion },
  { title: "Plan", description: "Add a company and job title to find what to study.", icon: FileText },
  { title: "Practice", description: "Rehearse out loud and get feedback you can use.", icon: Mic },
];
const TOUR = [
  { title: "Find what to study", description: "Use public company sources and the job posting to focus your plan.", example: "Read the company’s engineering blog. Review release and rollback strategies." },
  { title: "Practice a realistic question", description: "Work through a scenario you might discuss on the job.", example: "Two buyers try to check out with the last item in stock. How would you prevent overselling?" },
  { title: "Rehearse and improve", description: "Say your answer out loud, then use feedback to improve it.", example: "You explained the rollout clearly. Add a number to show how much it reduced failures." },
];
const ANSWERS = [
  { label: "Disable the purchase button after the first click", feedback: "This stops a double-click on one device. Two different buyers could still place an order at the same time." },
  { label: "Reserve the item with an atomic database operation", feedback: "Update the stock only if an item is still available, then check whether the update succeeded. Handle retries so buyers aren’t charged twice." },
  { label: "Refresh inventory every few seconds", feedback: "Buyers see fresher data, but two orders can still arrive between refreshes." },
];
const TRACKS: { id: keyof PrepPreferences; name: string; icon: typeof Code2 }[] = [
  { id: "technical", name: "Role questions", icon: Code2 },
  { id: "behavioral", name: "Behavioral questions", icon: BookOpen },
  { id: "spokenMock", name: "Spoken mock interviews", icon: Mic },
  { id: "panelQuestions", name: "Questions for the interviewer", icon: MessageCircleQuestion },
];

/** Guide visitors through the product example and role setup while keeping the draft scoped to the active account. */
export default function OnboardingExperience({ accountKey, signal, dark, onToggleTheme, signedIn, accountMenu, authReady, onSignIn, onDashboard, onExploreDemo, onPrepare, onLater, landingDetails }: Props) {
  const [stage, setStage] = useState<Stage>("welcome");
  const [history, setHistory] = useState<Stage[]>([]);
  const [tour, setTour] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const [profile, setProfile] = useState<Profile>({ ...initialProfile, roleFamily: undefined, preferences: { ...DEFAULT_PREFS } });
  const [stackEntry, setStackEntry] = useState("");
  const [validation, setValidation] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [invited, setInvited] = useState(false);
  const destination = useRef<string | null>(null);
  const main = useRef<HTMLElement>(null);
  const landingTracked = useRef(false);
  const themeAction = dark ? "Switch to light mode" : "Switch to dark mode";
  const enabledTracks = TRACKS.filter(track => profile.preferences?.[track.id] ?? true);
  const reviewLinks = stage === "review" ? validateCompanyLinks(profile) : null;

  // Restore the account's draft, including saved sessions that used the old review stage name.
  useEffect(() => {
    try {
      const stored = localStorage.getItem("roleready:onboarding-stage:" + accountKey);
      const savedStage = stored === "unlock" ? "review" : stored;
      const saved = localStorage.getItem("roleready:onboarding-profile:" + accountKey);
      const parsed = saved ? JSON.parse(saved) : null;
      if (parsed && typeof parsed.company === "string") {
        setProfile({
          ...initialProfile,
          ...parsed,
          companyUrl: typeof parsed.companyUrl === "string" ? parsed.companyUrl : "",
          jobUrl: typeof parsed.jobUrl === "string" ? parsed.jobUrl : "",
          roleFamily: isRoleFamily(parsed.roleFamily) ? parsed.roleFamily : undefined,
          preferences: { ...DEFAULT_PREFS, ...parsed.preferences }
        });
      }
      // An older draft can resume editing when its links are still missing.
      if (savedStage === "review") setStage(validateCompanyLinks(parsed).ok ? "review" : "survey");
      else if (savedStage && STAGES.includes(savedStage as Stage)) setStage(savedStage as Stage);
    } catch {
      // Setup can continue when browser storage is unavailable.
    }
    setLoaded(true);
  }, [accountKey]);

  // A well-formed referral code enables the welcome message without changing the setup flow.
  useEffect(() => {
    setInvited(isReferralCode(new URLSearchParams(window.location.search).get("ref")));
  }, []);

  useEffect(() => {
    if (stage === "welcome" && !landingTracked.current) {
      landingTracked.current = true;
      recordPrepStudioEvent('landing_view');
    }
  }, [stage]);

  // Wait for restoration to finish before saving so the defaults do not overwrite a draft.
  useEffect(() => {
    if (!loaded || signal.aborted) return;
    try {
      localStorage.setItem("roleready:onboarding-stage:" + accountKey, stage);
      localStorage.setItem("roleready:onboarding-profile:" + accountKey, JSON.stringify(profile));
    } catch {
      // Setup can continue when browser storage is unavailable.
    }
  }, [accountKey, loaded, profile, signal, stage]);

  // Move keyboard focus and scroll after React has mounted the requested stage or landing section.
  useLayoutEffect(() => {
    const id = destination.current;
    if (!id) return;
    destination.current = null;
    const target = id === "main" ? main.current : document.getElementById(id);
    target?.focus({ preventScroll: true });
    if (id === "main") window.scrollTo(0, 0);
    else target?.scrollIntoView();
  }, [stage]);

  /** Advance to a stage, remembering its predecessor and the next keyboard focus target. */
  function step(next: Stage, target = "main") {
    if (stage === next) return;
    if (stage === "welcome" && ["#free-practice", "#how-it-works"].includes(window.location.hash)) {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
    destination.current = target;
    setValidation("");
    setHistory(previous => [...previous, stage]);
    setStage(next);
  }

  /** Restore the previous stage, with predictable defaults if the draft was reloaded. */
  function goBack() {
    destination.current = "main";
    setValidation("");
    setStage(history.at(-1) ?? (stage === "review" ? "survey" : "welcome"));
    setHistory(previous => previous.slice(0, -1));
  }

  /** Mount the landing page before navigating to its section while preserving modified link clicks. */
  function openLandingSection(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (stage === "welcome" || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    step("welcome", id);
  }

  /** Normalize a skill entry and append it once while keeping the list at 18 items or fewer. */
  function addTech(raw: string) {
    const value = raw.trim().replace(/,$/, "");
    if (value) setProfile(previous => ({ ...previous, stack: [...new Set([...previous.stack, value])].slice(0, 18) }));
    setStackEntry("");
  }

  /** Toggle one practice type while preserving the other selections and filling in missing defaults. */
  function toggleTrack(id: keyof PrepPreferences) {
    setProfile(previous => ({
      ...previous,
      preferences: { ...DEFAULT_PREFS, ...previous.preferences, [id]: !(previous.preferences?.[id] ?? true) }
    }));
  }

  /** Validate the required interview details and enabled practice types before showing the review. */
  function finalize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const company = profile.company.trim();
    const role = profile.role.trim();
    if (company.length < 2 || role.length < 2) {
      setValidation("Enter a company and job title with at least two characters each.");
      return;
    }
    const links = validateCompanyLinks(profile);
    if (!links.ok) {
      setValidation(links.message);
      event.currentTarget.querySelector<HTMLInputElement>(`input[name="${links.field}"]`)?.focus();
      return;
    }
    if (!enabledTracks.length) {
      setValidation("Choose at least one practice type.");
      return;
    }
    setProfile(previous => ({ ...previous, company, role, companyUrl: links.companyUrl, jobUrl: links.jobUrl }));
    step("review");
  }

  /** Carry the reviewed profile to plan creation, returning to the form if either link needs attention. */
  function prepare(mode: "free" | "research") {
    if (!reviewLinks?.ok) {
      goBack();
      if (reviewLinks) setValidation(reviewLinks.message);
      return;
    }
    onPrepare({ ...profile, companyUrl: reviewLinks.companyUrl, jobUrl: reviewLinks.jobUrl }, mode);
  }

  function startPlan() {
    recordPrepStudioEvent('plan_started');
    step("survey");
  }

  const setup = stage === "survey" || stage === "review";
  const roleFamily = profile.roleFamily || inferRoleFamily(profile.role);
  const suggestedSkills = [...new Set([...roleFamilyDetails(roleFamily).skills, ...STACK_SUGGESTIONS])]
    .filter(skill => !profile.stack.includes(skill)).slice(0, 6);

  return <div className="rr-onboarding" data-theme={dark ? "dark" : "light"} data-stage={stage}>
    <header className="rr-head">
      <button className="rr-logo" type="button" onClick={() => {
        if (stage === "welcome") window.scrollTo(0, 0);
        else step("welcome");
      }} aria-label="Prep Studio home"><span className="rr-logo-mark">p<span>.</span></span><span>prep</span><small>studio</small></button>
      <nav className="rr-head-actions" aria-label="Welcome navigation" data-has-dashboard={onDashboard ? "true" : undefined}>
        <a href="#how-it-works" onClick={event => openLandingSection(event, "how-it-works")}>How it works</a>
        <a href="#free-practice" onClick={event => openLandingSection(event, "free-practice")}>Free practice</a>
        <a href="/community">Community</a>
        <button type="button" className="rr-theme-toggle" aria-label={themeAction} title={themeAction} onClick={onToggleTheme}>
          {dark ? <Sun size={18} aria-hidden="true"/> : <Moon size={18} aria-hidden="true"/>}
        </button>
        {onDashboard && <button type="button" onClick={onDashboard}>My Dashboard</button>}
        {signedIn ? accountMenu : authReady && <button type="button" className="rr-signin" onClick={onSignIn}>Sign in <ArrowRight size={14} aria-hidden="true"/></button>}
      </nav>
    </header>

    {stage !== "welcome" && <div className="rr-steps">
      <button type="button" className="rr-back-link" onClick={goBack}><ArrowLeft size={15} aria-hidden="true"/> Back</button>
      {setup && <ol className="journey-progress" aria-label="Plan setup">
        <li aria-current={stage === "survey" ? "step" : undefined}><span>{stage === "review" ? <Check size={13} aria-hidden="true"/> : "1"}</span> Your role</li>
        <li aria-current={stage === "review" ? "step" : undefined}><span>2</span> Review</li>
      </ol>}
    </div>}

    <main ref={main} className="rr-main" tabIndex={-1}>
      {stage === "welcome" && <>
        <section className="rr-welcome">
          <div className="rr-welcome-copy">
            {invited && <p className="journey-invite">You’re invited to try Prep Studio.</p>}
            <h1>Remove the clutter. <em>Prepare with confidence.</em></h1>
            <p>Build a clear interview plan from the job post, your résumé, and company research. Practice the skills that matter, rehearse your answers, and know what to focus on next.</p>
            <div className="rr-cta-line">
              <button type="button" className="rr-btn rr-btn-primary" onClick={startPlan}>Build My Preparation Plan <ArrowRight size={18} aria-hidden="true"/></button>
              <button type="button" className="rr-btn rr-btn-outline" onClick={() => { recordPrepStudioEvent('demo_opened'); onExploreDemo(); }}>Explore a Sample Plan</button>
            </div>
            <div className="rr-welcome-proof"><Check size={15} aria-hidden="true"/> No sign-in for free practice</div>
          </div>
          <HeroWorkflowPreview/>
        </section>

        <section id="how-it-works" className="journey-how" aria-labelledby="how-it-works-heading" tabIndex={-1}>
          <div className="journey-section-title">
            <h2 id="how-it-works-heading">How it works</h2>
            <button type="button" className="rr-quiet-link" onClick={() => { setTour(0); step("tour"); }}>Walk through an example <ArrowRight size={15} aria-hidden="true"/></button>
          </div>
          <ol className="journey-how-steps">
            {STEPS.map(({ title, description, icon: Icon }) => <li key={title}>
              <span className="journey-step-icon"><Icon size={19} aria-hidden="true"/></span>
              <div><h3>{title}</h3><p>{description}</p></div>
            </li>)}
          </ol>
        </section>
        <RolePractice onStart={family => {
          // Carry the scenario's career field into setup so the skill suggestions stay relevant.
          recordPrepStudioEvent('practice_started');
          setProfile(previous => ({ ...previous, roleFamily: family }));
          step("survey");
        }}/>
        <LandingSections onBuildPlan={startPlan} onExploreDemo={onExploreDemo}/>
        {landingDetails}
      </>}

      {stage === "tour" && <section className="rr-tour journey-tour">
        <div className="rr-page-title"><h1>See a practice session</h1><p>From company research to your next rehearsal.</p></div>
        <div className="rr-tour-grid">
          <div className="rr-tour-list">
            {TOUR.map(({ title }, index) => <button key={title} type="button" className={tour === index ? "rr-tour-item active" : "rr-tour-item"} aria-pressed={tour === index} onClick={() => setTour(index)}>
              <span>{index + 1}</span><div><strong>{title}</strong></div><ArrowRight size={17} aria-hidden="true"/>
            </button>)}
            <div className="rr-actions">
              <button type="button" className="rr-btn rr-btn-primary" onClick={() => tour < TOUR.length - 1 ? setTour(tour + 1) : step("exercise")}>
                {tour < TOUR.length - 1 ? "Next" : "Try the example"} <ArrowRight size={16} aria-hidden="true"/>
              </button>
              <button type="button" className="rr-btn rr-btn-text" onClick={() => step("survey")}>Skip tour</button>
            </div>
          </div>
          <article className="rr-tour-panel" aria-live="polite">
            <div className="rr-tour-panel-top">Example workspace</div>
            <div className="rr-tour-panel-main">
              <h2>{TOUR[tour].title}</h2><p>{TOUR[tour].description}</p>
              <blockquote>{TOUR[tour].example}</blockquote>
            </div>
          </article>
        </div>
      </section>}

      {stage === "exercise" && <section className="rr-exercise">
        <div className="rr-exercise-intro">
          <h1>Try an example</h1><p>Pick an answer to see the reasoning.</p>
          <div className="rr-demo-caption"><Clock3 size={16} aria-hidden="true"/> About a minute · No signup needed</div>
        </div>
        <div className="rr-exercise-card">
          <div className="rr-situation"><strong>Sample scenario</strong><p>Two buyers check out at the same time. Your store has one item left.</p></div>
          <h2>How would you stop both orders from going through?</h2>
          <div className="rr-answer-options">
            {ANSWERS.map((option, index) => <button key={option.label} type="button" onClick={() => setAnswer(index)} className={answer === index ? "selected" : ""} aria-pressed={answer === index}>
              <span aria-hidden="true">{"ABC"[index]}</span><strong>{option.label}</strong>{answer === index && <CheckCircle2 size={18} aria-hidden="true"/>}
            </button>)}
          </div>
          {answer !== null && <div className={answer === 1 ? "rr-answer-feedback right" : "rr-answer-feedback try"} role="status">
            <div><strong>{answer === 1 ? "That works" : "This leaves a gap"}</strong><p>{ANSWERS[answer].feedback}</p></div>
          </div>}
          <div className="rr-exercise-footer"><button type="button" className="rr-btn rr-btn-primary" onClick={startPlan}>Build my plan <ArrowRight size={16} aria-hidden="true"/></button></div>
        </div>
      </section>}

      {stage === "survey" && <section className="rr-survey journey-setup">
        <div className="rr-page-title"><h1>What’s the interview for?</h1><p>Add the company, job title, and both links.</p></div>
        <form className="rr-form-sheet" onSubmit={finalize}>
          <div className="rr-fields">
            <label>Company name<input value={profile.company} required minLength={2} maxLength={120} placeholder="e.g. Dynamics Inc." onChange={event => {
              setProfile(previous => ({ ...previous, company: event.target.value }));
              setValidation("");
            }}/></label>
            <label>Job title<input value={profile.role} required minLength={2} maxLength={120} placeholder="e.g. Software Engineer" onChange={event => {
              setProfile(previous => ({ ...previous, role: event.target.value }));
              setValidation("");
            }}/></label>
            <label>Company website<input name="companyUrl" type="url" value={profile.companyUrl} required maxLength={COMPANY_LINK_LIMITS.companyUrl} placeholder="https://company.com" onChange={event => {
              setProfile(previous => ({ ...previous, companyUrl: event.target.value }));
              setValidation("");
            }}/></label>
            <label>Job posting link<input name="jobUrl" type="url" value={profile.jobUrl} required maxLength={COMPANY_LINK_LIMITS.jobUrl} placeholder="https://company.com/jobs/role" onChange={event => {
              setProfile(previous => ({ ...previous, jobUrl: event.target.value }));
              setValidation("");
            }}/></label>
          </div>
          <details className="journey-details">
            <summary>Add job details <span>Optional</span><ChevronDown size={17} aria-hidden="true"/></summary>
            <div className="journey-details-body">
              <div className="rr-field-split">
                <label>Career field<select value={roleFamily} onChange={event => setProfile(previous => ({ ...previous, roleFamily: event.target.value as Profile["roleFamily"] }))}>
                  {ROLE_FAMILIES.map(family => <option key={family.id} value={family.id}>{family.label}</option>)}
                </select></label>
                <label>Experience level<select value={profile.level} onChange={event => setProfile(previous => ({ ...previous, level: event.target.value as Profile["level"] }))}>
                  {["Intern", "Junior", "Mid-level", "Senior", "Staff / Lead"].map(level => <option key={level}>{level}</option>)}
                </select></label>
              </div>
              <div className="rr-field-split">
                <label>Interview date<input type="date" value={profile.interviewDate} onChange={event => setProfile(previous => ({ ...previous, interviewDate: event.target.value }))}/></label>
                <label>Question style<select value={profile.questionStyle || "mixed"} onChange={event => setProfile(previous => ({ ...previous, questionStyle: event.target.value as Profile["questionStyle"] }))}>
                  <option value="mixed">A mix of both</option><option value="short">Short answers</option><option value="scenario">Real-world scenarios</option>
                </select></label>
              </div>
              <label>Job description<textarea rows={3} maxLength={9000} value={profile.jobDescription} onChange={event => setProfile(previous => ({ ...previous, jobDescription: event.target.value }))}/></label>
              <label>Your experience<textarea rows={3} maxLength={4500} value={profile.background} placeholder="Add a project or paste résumé highlights." onChange={event => setProfile(previous => ({ ...previous, background: event.target.value }))}/></label>
              <label htmlFor="journey-skill">Tools and skills</label>
              <div className="rr-stack-entry">
                <input id="journey-skill" value={stackEntry} placeholder="e.g. SQL" onChange={event => setStackEntry(event.target.value)} onKeyDown={event => {
                  if (event.key === "Enter" || event.key === ",") { event.preventDefault(); addTech(stackEntry); }
                }}/>
                <button type="button" onClick={() => addTech(stackEntry)} aria-label="Add skill">Add <ArrowRight size={15} aria-hidden="true"/></button>
              </div>
              <div className="rr-stack-tags">
                {profile.stack.map(skill => <button key={skill} type="button" className="selected" aria-label={"Remove " + skill} onClick={() => setProfile(previous => ({ ...previous, stack: previous.stack.filter(item => item !== skill) }))}>
                  {skill} <X size={12} aria-hidden="true"/>
                </button>)}
                {suggestedSkills.map(skill => <button key={skill} type="button" onClick={() => addTech(skill)}>+ {skill}</button>)}
              </div>
            </div>
          </details>
          <details className="journey-details">
            <summary>Choose practice types <span>{enabledTracks.length} selected</span><ChevronDown size={17} aria-hidden="true"/></summary>
            <div className="rr-tracks journey-details-body">
              {TRACKS.map(({ id, name, icon: Icon }) => {
                const enabled = profile.preferences?.[id] ?? true;
                return <button key={id} type="button" className={enabled ? "enabled" : ""} role="checkbox" aria-checked={enabled} onClick={() => { toggleTrack(id); setValidation(""); }}>
                  <Icon size={18} aria-hidden="true"/><span><strong>{name}</strong></span><i aria-hidden="true">{enabled && <Check size={14}/>}</i>
                </button>;
              })}
            </div>
          </details>
          {validation && <p className="rr-error" role="alert">{validation}</p>}
          <div className="rr-survey-actions"><button type="submit" className="rr-btn rr-btn-primary">Review my plan <ArrowRight size={17} aria-hidden="true"/></button></div>
        </form>
      </section>}

      {stage === "review" && <section className="rr-unlock journey-review">
        <div className="rr-unlock-intro">
          <h1>Review your plan</h1><p>Check the details before you start practicing.</p>
          <dl className="rr-plan-summary">
            <div><dt>Company</dt><dd>{profile.company || "Your company"}</dd></div>
            <div><dt>Job title</dt><dd>{profile.role || "Your role"}</dd></div>
            {reviewLinks?.ok && <>
              <div><dt>Company website</dt><dd><a href={reviewLinks.companyUrl} target="_blank" rel="noreferrer">{new URL(reviewLinks.companyUrl).hostname}</a></dd></div>
              <div><dt>Job posting</dt><dd><a href={reviewLinks.jobUrl} target="_blank" rel="noreferrer">{new URL(reviewLinks.jobUrl).hostname}</a></dd></div>
            </>}
            <div><dt>Practice types</dt><dd>{enabledTracks.map(track => track.name).join(", ")}</dd></div>
          </dl>
          <button type="button" className="rr-quiet-link" onClick={goBack}><ArrowLeft size={14} aria-hidden="true"/> Edit details</button>
        </div>
        <div className="rr-unlock-card">
          <ListChecks size={24} aria-hidden="true"/>
          <h2>Personalize your plan</h2>
          <p>Upload your résumé on the next step so your roadmap and practice fit your experience.</p>
          <button type="button" className="rr-btn rr-btn-primary rr-wide" onClick={() => prepare("free")}>Continue to my plan <ArrowRight size={17} aria-hidden="true"/></button>
          <div className="journey-research-option">
            <button type="button" className="rr-btn rr-btn-outline rr-wide" onClick={() => prepare("research")}>Continue with company research <ArrowRight size={16} aria-hidden="true"/></button>
            <p>{signedIn ? "Build a plan using cited public sources." : "Sign in to build a plan using cited public sources."}</p>
          </div>
          <button type="button" className="rr-free-link" onClick={onExploreDemo}>Explore a sample workspace</button>
        </div>
      </section>}
    </main>
    <footer className="rr-foot"><span>Prep Studio © 2026</span><span><button type="button" onClick={onLater}>Open workspace</button><a href="/community">Community</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></span></footer>
  </div>;
}
