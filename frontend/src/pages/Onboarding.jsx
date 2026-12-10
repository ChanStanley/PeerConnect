import { useState } from 'react'
import { useNavigate, useLocation, useOutletContext } from 'react-router-dom'
import Logo from '../components/Logo.jsx'
import './Onboarding.css'
import { loadDraft, saveDraft, nextOnboardingStep } from '../utils/onboardingDraft.js'

// ===== Constants =====
const TOTAL_STEPS = 5; // Account, Campus, Courses, Goals & style, Availability
const YEARS = ["Freshman", "Sophomore", "Junior", "Senior", "Graduate"];
const GOAL_OPTIONS = [
  "Maintain a 3.5 GPA or higher",
  "Prepare for exams",
  "Study weekly",
  "Finish assignments early",
  "Learn new material",
];
const STYLE_OPTIONS = ["Quiet", "Focused", "Collaborative", "Discussion-heavy", "Relaxed"];
const DESC_MAX = 200; // keeps descriptions short; the backend has no limit

// Courses are stored as { name, description }. Older drafts saved plain name strings,
// so those are turned into objects with an empty description
const toCourse = (c) => (typeof c === "string" ? { name: c, description: "" } : c);

// Heading and subtitle for each step of the questionnaire
const COPY = 
{
  2: { title: "What is your campus?", sub: "We use this to match you with students on your campus." },
  3: { title: "Which courses are you taking?", sub: "Add the classes you'd like study partners for." },
  4: { title: "What are your goals and study style?", sub: "Pick as many as you like." },
};

export default function Onboarding() {
  const navigate = useNavigate();
  const { user } = useOutletContext();
  const location = useLocation();
  // ===== State =====
  const [notice, setNotice] = useState(location.state?.notice ?? '');
  const [draft] = useState(() => loadDraft(user.id));
  // step: which question is showing (2 = Campus, 3 = Courses, 4 = Goals & style)
  const [step, setStep] = useState(() => Math.min(nextOnboardingStep(draft).step, 4));
  // if user input doesn't exist yet, keep it blank
  const [campus, setCampus] = useState(draft.campus ?? "");
  const [year, setYear] = useState(draft.year ?? "");
  const [major, setMajor] = useState(draft.major ??"");
  // courses: [{ name, description }]; courseInput / descInput: what's typed in the two boxes
  const [courses, setCourses] = useState(() => (draft.courses ?? []).map(toCourse));
  const [courseInput, setCourseInput] = useState("");
  const [descInput, setDescInput] = useState("");
  const [goals, setGoals] = useState(draft.goals ?? []);
  const [style, setStyle] = useState(draft.style ?? []);

  // ===== Helpers =====
  // Adds a value to a list if it's missing, removes it if it's already there
  const toggle = (list, setList, value) => {
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  };

  // Adds the typed course (like "CSCI 135") and its optional description to the list,
  // skipping blank and duplicate names
  const addCourse = () => {
    const name = courseInput.trim().toUpperCase().slice(0, 30);
    const description = descInput.trim().slice(0, DESC_MAX);
    if (name && !courses.some((c) => c.name === name)) setCourses([...courses, { name, description }]);
    setCourseInput("");
    setDescInput("");
  };

  // Pressing Enter in either course box adds the course instead of submitting
  const handleCourseKey = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addCourse();
    }
  };

  // ===== Validation =====
  // The Next button stays disabled until the current step has an answer
  const canContinue =
    (step === 2 && campus.trim() !== "") ||
    (step === 3 && courses.length > 0) ||
    (step === 4 && goals.length > 0 && style.length > 0);

  // ===== Navigation =====
  const handleNext = () => {
    // save on every step instead of just the last
    saveDraft(user.id, { campus, year, major, courses, goals, style });
    setNotice('');
    if (step < 4) {
      setStep(step + 1);
      return;
    }
    navigate("/availability");
  };

  const handleBack = () => {
    setNotice('');
    if (step > 2) setStep(step - 1);
  };

  // ===== Sidebar steps =====
  // Details fill in with the user's answers as they go
  const steps = [
    { title: "Account", detail: "Created" },
    { title: "Campus", detail: campus || "Where you study" },
    { title: "Courses", detail: courses.length ? courses.map((c) => c.name).join(" - ") : "Your classes" },
    {
      title: "Goals & style",
      detail: goals.length || style.length ? [...style].join(" - ") || "Your goals" : "How you like to study",
    },
    { title: "Availability", detail: "Coming up next" },
  ];

  // ===== Page layout =====
  return (
    <div className="onb">
      {/* Left: progress sidebar */}
      <aside className="onb-side">
        <Logo />

        <div className="onb-side-body">
          <h2>Build your study profile</h2>
          <p className="onb-side-sub">A few details help us find classmates who fit your rhythm.</p>

          {/* Step list: steps before the current one show as done */}
          <ol className="steps">
            {steps.map((s, i) => {
              const n = i + 1;
              const state = n < step ? "done" : n === step ? "current" : "todo";
              return (
                <li key={s.title} className={`step ${state}`} aria-current={state === "current" ? "step" : undefined}>
                  <span className="marker" aria-hidden="true">
                    {state === "done" ? "✓" : ""}
                  </span>
                  <span>
                    <strong>{s.title}</strong>
                    <small>{s.detail}</small>
                  </span>
                </li>
              );
            })}
          </ol>

          <p className="privacy">
            Your availability is shown only as matching windows, never your full calendar.
          </p>
        </div>
      </aside>

      {/* Right: current question */}
      <main className="onb-main q-main">
        {notice && <p className='flow-notice' role="status">{notice}</p>}
        <p className="step-label">Step {step} of {TOTAL_STEPS}</p>
        <h1>{COPY[step].title}</h1>
        <p className="onb-sub">{COPY[step].sub}</p>

        <section className="panel q-panel">
          <div className="q-form">
            {/* ----- Step 2: Campus ----- */}
            {step === 2 && (
              <>
                <div className="q-field">
                  <label htmlFor="campus">Campus</label>
                  <input
                    id="campus"
                    className="input"
                    placeholder="e.g. Hunter College - CUNY"
                    value={campus}
                    onChange={(e) => setCampus(e.target.value)}
                  />
                </div>

                <div className="q-field">
                  <label htmlFor="year">Year</label>
                  <select id="year" className="input" value={year} onChange={(e) => setYear(e.target.value)}>
                    <option value="">Select your year</option>
                    {YEARS.map((y) => <option key={y}>{y}</option>)}
                  </select>
                </div>

                <div className="q-field">
                  <label htmlFor="major">Major (optional)</label>
                  <input
                    id="major"
                    className="input"
                    placeholder="e.g. Computer Science"
                    value={major}
                    onChange={(e) => setMajor(e.target.value)}
                  />
                </div>
              </>
            )}

            {/* ----- Step 3: Courses ----- */}
            {step === 3 && (
              <>
                <div className="q-field">
                  <label htmlFor="course">Add a course</label>
                  <input
                    id="course"
                    className="input"
                    placeholder="e.g. CSCI 135"
                    value={courseInput}
                    onChange={(e) => setCourseInput(e.target.value)}
                    onKeyDown={handleCourseKey}
                    maxLength={30}
                  />
                </div>

                {/* Optional description, used to find classmates in similar courses */}
                <div className="q-field">
                  <label htmlFor="course-desc">Description (optional)</label>
                  <div className="q-add-row">
                    <input
                      id="course-desc"
                      className="input"
                      placeholder="e.g. Intro to C++ programming"
                      value={descInput}
                      onChange={(e) => setDescInput(e.target.value)}
                      onKeyDown={handleCourseKey}
                      maxLength={DESC_MAX}
                    />
                    <button type="button" className="btn" onClick={addCourse}>Add</button>
                  </div>
                </div>

                {/* Added courses: click one to remove it */}
                <div className="q-chips">
                  {courses.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      className="q-chip on q-course"
                      aria-label={`Remove ${c.name}`}
                      onClick={() => setCourses(courses.filter((x) => x.name !== c.name))}
                    >
                      <span>{c.name} ×</span>
                      {c.description && <small>{c.description}</small>}
                    </button>
                  ))}
                  {courses.length === 0 && <p className="q-hint">No courses added yet.</p>}
                </div>
              </>
            )}

            {/* ----- Step 4: Goals & style ----- */}
            {step === 4 && (
              <>
                <div className="q-field">
                  <span>Semester goals</span>
                  <div className="q-chips">
                    {GOAL_OPTIONS.map((g) => (
                      <button
                        key={g}
                        type="button"
                        className={`q-chip ${goals.includes(g) ? "on" : ""}`}
                        aria-pressed={goals.includes(g)}
                        onClick={() => toggle(goals, setGoals, g)}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="q-field">
                  <span>Study style</span>
                  <div className="q-chips">
                    {STYLE_OPTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`q-chip ${style.includes(s) ? "on" : ""}`}
                        aria-pressed={style.includes(s)}
                        onClick={() => toggle(style, setStyle, s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* ----- Back / Next buttons ----- */}
          <div className="q-actions">
            {/* they don't need to go back after registering (step 1) */}
            {step > 2 && (<button type="button" className="btn" onClick={handleBack}>Back</button>)}
            <button type="button" className="btn btn-primary" onClick={handleNext} disabled={!canContinue}>
              {step === 4 ? "Continue to availability" : "Next"}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}