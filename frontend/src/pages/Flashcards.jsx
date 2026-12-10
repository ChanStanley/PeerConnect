// ===== Flashcards page =====
// Ported from the standalone app on the flashcards-feature branch.
// Her sidebar/topbar are replaced by the shared Layout plus a tab row.
// Data is saved in the browser per user (see utils/flashcardStore.js).
import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import Layout from "../components/Layout";
import { COURSES } from "../utils/flashcardCourses";
import { storeKeys, readStore, dateString } from "../utils/flashcardStore";
import "./Flashcards.css";

// ===== Small helpers =====
function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Builds the quiz. Cards that share a concept group (card[2]) are variations of one concept.
// Picks `limit` concepts, then asks up to 3 variations of each (round by round).
function makeQuiz(cards, limit) {
  const groups = new Map();
  cards.forEach((card, i) => {
    const key = card[2] ?? `custom-${i}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(card);
  });
  const chosen = shuffle([...groups.values()]).slice(0, limit);
  const result = [];
  for (let round = 0; round < 3; round++) {
    for (const group of shuffle(chosen)) {
      const card = group[round];
      if (!card) continue;
      const [question, answer, topic] = card;
      // Wrong answers come from other cards of the same kind
      const pool = cards.filter(c => c[1] !== answer && (c[2] === undefined || typeof c[2] === typeof topic));
      let wrong = [...new Set(pool.map(c => c[1]))];
      if (/^\d+$/.test(answer)) {
        const n = Number(answer);
        wrong = [...new Set([n + 1, n + 2, Math.max(0, n - 1), n + 3].map(String))].filter(x => x !== answer);
      } else if (answer.includes("/") && topic === "fractions") {
        wrong = ["1/4", "1/2", "3/4", "1", "2/3"].filter(x => x !== answer);
      } else if (typeof topic === "number") {
        const short = round === 1;
        wrong = [...new Set(cards.filter((c, i) =>
          c[1] !== answer && (short ? i >= groups.size && i < groups.size * 2 : i < groups.size)
        ).map(c => c[1]))];
      }
      result.push({ question, answer, topic: topic ?? question, options: shuffle([answer, ...shuffle(wrong).slice(0, 3)]) });
    }
  }
  return result;
}

function daysUntil(date) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(`${date}T00:00:00`);
  return Math.round((target - start) / 86400000);
}

// ===== Tabs shown above the page =====
const TABS = [
  ["overview", "Overview"],
  ["library", "Course library"],
  ["mydecks", "My decks"],
  ["quizzes", "Quiz center"],
  ["folders", "My folders"],
  ["planner", "Study planner"],
];
const CATEGORIES = ["All", "Computer Science", "Mathematics", "Political Science", "Custom"];

// ===== Deck tile (top-level so it isn't re-created on every render) =====
function DeckCard({ deck, progress, onOpen }) {
  const count = deck.cards.filter((_, i) => progress?.[deck.id]?.[i] === "mastered").length;
  const percent = deck.cards.length ? (count / deck.cards.length) * 100 : 0;
  return (
    <button className="fc-deck" onClick={() => onOpen(deck.id)}>
      <div className="fc-deck-top">
        <span className="fc-code">{deck.code}</span>
        <span className="fc-category">{deck.category}</span>
      </div>
      <h3>{deck.name}</h3>
      <div className="fc-deck-bottom">
        <div>{deck.cards.length} cards · {count} mastered</div>
        <div className="fc-track"><div style={{ width: `${percent}%` }} /></div>
      </div>
    </button>
  );
}

export default function Flashcards() {
  const { user } = useOutletContext();
  const keys = storeKeys(user.id);

  // ===== Saved data (loaded once, written back on every change) =====
  const [data, setData] = useState(() => readStore(keys.data, { custom: [], progress: {} }));
  const [history, setHistory] = useState(() => readStore(keys.quiz, {}));
  const [extra, setExtra] = useState(() =>
    readStore(keys.extra, { folders: [], exams: [], goal: 15, daily: {} })
  );

  // ===== Navigation / study state =====
  const [page, setPage] = useState("overview");
  const [activeId, setActiveId] = useState(null);
  const [mode, setMode] = useState("study");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [position, setPosition] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [order, setOrder] = useState(null);
  const [practiceOnly, setPracticeOnly] = useState(false);

  // ===== Form state =====
  const [deckName, setDeckName] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [folderId, setFolderId] = useState(null);
  const [examName, setExamName] = useState("");
  const [examDate, setExamDate] = useState("");
  const [examDecks, setExamDecks] = useState([]);

  // ===== Quiz state =====
  const [quiz, setQuiz] = useState([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [responses, setResponses] = useState([]);
  const [finished, setFinished] = useState(false);
  const [reaction, setReaction] = useState(null); // null | "skip" | "giveup"
  const [quizLength, setQuizLength] = useState(10);

  // ===== Save to localStorage whenever data changes =====
  useEffect(() => { localStorage.setItem(keys.data, JSON.stringify(data)); }, [data]);
  useEffect(() => { localStorage.setItem(keys.quiz, JSON.stringify(history)); }, [history]);
  useEffect(() => { localStorage.setItem(keys.extra, JSON.stringify(extra)); }, [extra]);

  // ===== Derived values =====
  const decks = [...COURSES, ...(data.custom || [])];
  const active = decks.find(d => d.id === activeId);
  const cards = active?.cards || [];
  const sequence = order || cards.map((_, i) => i);
  const cardIndex = sequence[position];
  const card = cards[cardIndex];
  const progress = data.progress?.[activeId] || {};

  const mastered = cards.filter((_, i) => progress[i] === "mastered").length;
  const reviewed = cards.filter((_, i) => progress[i]).length;
  const score = responses.filter(r => r.correct).length;
  const totalCards = decks.reduce((n, d) => n + d.cards.length, 0);
  const totalMastered = decks.reduce(
    (n, d) => n + d.cards.filter((_, i) => data.progress?.[d.id]?.[i] === "mastered").length, 0
  );
  const today = dateString();
  const dailyCount = extra.daily?.[today] || 0;
  const dailyGoal = extra.goal || 15;
  const goalPercent = Math.min(100, Math.round((dailyCount / dailyGoal) * 100));
  const upcoming = [...(extra.exams || [])]
    .filter(e => daysUntil(e.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  const currentFolder = extra.folders.find(f => f.id === folderId);
  const visibleDecks = decks
    .filter(d => page !== "mydecks" || d.custom)
    .filter(d => filter === "All" || d.category === filter)
    .filter(d => `${d.name} ${d.code}`.toLowerCase().includes(search.toLowerCase()));

  // ===== Navigation =====
  function navigate(to) {
    setPage(to);
    setActiveId(null);
    setFolderId(null);
    setSearch("");
    setFilter("All");
    window.scrollTo(0, 0);
  }

  function openDeck(id, selectedMode = "study") {
    const deck = decks.find(d => d.id === id);
    if (!deck) return;
    setActiveId(id);
    setPosition(0);
    setOrder(null);
    setFlipped(false);
    setShowForm(false);
    setPracticeOnly(false);
    setMode(selectedMode);
    if (selectedMode === "quiz") startQuiz(deck);
    window.scrollTo(0, 0);
  }

  // ===== Study actions =====
  function moveCard(direction) {
    setPosition(i => Math.max(0, Math.min(sequence.length - 1, i + direction)));
    setFlipped(false);
  }

  // Saves the rating and counts it toward today's goal (this also feeds the Profile streak)
  function rateCard(value) {
    setData(old => ({
      ...old,
      progress: { ...old.progress, [activeId]: { ...old.progress?.[activeId], [cardIndex]: value } },
    }));
    setExtra(old => ({ ...old, daily: { ...old.daily, [today]: (old.daily?.[today] || 0) + 1 } }));
    if (position < sequence.length - 1) moveCard(1);
  }

  // ===== Custom decks and cards =====
  function createDeck(e) {
    e.preventDefault();
    if (!deckName.trim()) return;
    const id = crypto.randomUUID();
    const deck = { id, name: deckName.trim(), code: "PERSONAL", category: "Custom", custom: true, cards: [] };
    setData(old => ({ ...old, custom: [...(old.custom || []), deck] }));
    setDeckName("");
    setPage("mydecks");
    setActiveId(id);
    setPosition(0);
    setOrder(null);
    setFlipped(false);
    setMode("study");
  }

  function saveCard(e) {
    e.preventDefault();
    if (!question.trim() || !answer.trim()) return;
    setData(old => ({
      ...old,
      custom: old.custom.map(d => {
        if (d.id !== activeId) return d;
        const updated = [...d.cards];
        if (editing === null) updated.push([question.trim(), answer.trim()]);
        else updated[editing] = [question.trim(), answer.trim()];
        return { ...d, cards: updated };
      }),
      // Editing a card resets this deck's progress (same behavior as the original)
      progress: { ...old.progress, [activeId]: editing === null ? old.progress?.[activeId] || {} : {} },
    }));
    setQuestion("");
    setAnswer("");
    setEditing(null);
    setShowForm(false);
    setPosition(0);
    setOrder(null);
    setFlipped(false);
  }

  function deleteCard() {
    if (!confirm("Delete this flashcard?")) return;
    setData(old => ({
      ...old,
      custom: old.custom.map(d =>
        d.id === activeId ? { ...d, cards: d.cards.filter((_, i) => i !== cardIndex) } : d
      ),
      progress: { ...old.progress, [activeId]: {} },
    }));
    setPosition(0);
    setOrder(null);
    setFlipped(false);
  }

  function deleteDeck() {
    if (!confirm("Delete this deck and its flashcards?")) return;
    setData(old => ({
      ...old,
      custom: old.custom.filter(d => d.id !== activeId),
      progress: Object.fromEntries(Object.entries(old.progress || {}).filter(([id]) => id !== activeId)),
    }));
    setExtra(old => ({
      ...old,
      folders: old.folders.map(f => ({ ...f, deckIds: f.deckIds.filter(id => id !== activeId) })),
    }));
    navigate("mydecks");
  }

  // ===== Folders =====
  function createFolder(e) {
    e.preventDefault();
    if (!folderName.trim()) return;
    const folder = { id: crypto.randomUUID(), name: folderName.trim(), deckIds: [] };
    setExtra(old => ({ ...old, folders: [...old.folders, folder] }));
    setFolderName("");
  }

  function toggleFolderDeck(id, deckId) {
    setExtra(old => ({
      ...old,
      folders: old.folders.map(f => {
        if (f.id !== id) return f;
        return {
          ...f,
          deckIds: f.deckIds.includes(deckId) ? f.deckIds.filter(x => x !== deckId) : [...f.deckIds, deckId],
        };
      }),
    }));
  }

  function deleteFolder(id) {
    if (!confirm("Delete this folder? Your actual study sets will stay saved.")) return;
    setExtra(old => ({ ...old, folders: old.folders.filter(f => f.id !== id) }));
    setFolderId(null);
  }

  function renameFolder(id) {
    const folder = extra.folders.find(f => f.id === id);
    const name = prompt("New folder name:", folder?.name);
    if (!name?.trim()) return;
    setExtra(old => ({ ...old, folders: old.folders.map(f => (f.id === id ? { ...f, name: name.trim() } : f)) }));
  }

  // ===== Exams =====
  function addExam(e) {
    e.preventDefault();
    if (!examName.trim() || !examDate) return;
    setExtra(old => ({
      ...old,
      exams: [...old.exams, { id: crypto.randomUUID(), name: examName.trim(), date: examDate, deckIds: [...examDecks] }],
    }));
    setExamName("");
    setExamDate("");
    setExamDecks([]);
  }

  function removeExam(id) {
    setExtra(old => ({ ...old, exams: old.exams.filter(x => x.id !== id) }));
  }

  // ===== Quiz =====
  function startQuiz(deck = active) {
    if (!deck || deck.cards.length < 4) return;
    setQuiz(makeQuiz(deck.cards, quizLength));
    setReaction(null);
    setQuizIndex(0);
    setSelected(null);
    setResponses([]);
    setFinished(false);
    setMode("quiz");
  }

  function chooseAnswer(option) {
    if (selected !== null) return;
    setSelected(option);
    setResponses(old => [...old, {
      question: quiz[quizIndex].question,
      answer: quiz[quizIndex].answer,
      selected: option,
      correct: option === quiz[quizIndex].answer,
    }]);
  }

  // Skip: the question goes to the back of the line
  function skipQuestion() {
    if (selected !== null || reaction) return;
    setReaction("skip");
  }

  function giveUp() {
    if (selected !== null || reaction) return;
    setReaction("giveup");
    chooseAnswer("Gave up");
  }

  function nextQuestion() {
    if (reaction === "skip") {
      if (quizIndex < quiz.length - 1) {
        setQuiz(old => [...old.slice(0, quizIndex), ...old.slice(quizIndex + 1), old[quizIndex]]);
      }
      setReaction(null);
      return;
    }
    setReaction(null);
    if (quizIndex < quiz.length - 1) {
      // Missed a question: its related variations move up next
      if (selected !== quiz[quizIndex].answer) {
        setQuiz(old => {
          const tail = old.slice(quizIndex + 1);
          const related = tail.filter(q => q.topic === old[quizIndex].topic);
          return [...old.slice(0, quizIndex + 1), ...related, ...tail.filter(q => q.topic !== old[quizIndex].topic)];
        });
      }
      setQuizIndex(i => i + 1);
      setSelected(null);
    } else {
      const percentage = Math.round((score / quiz.length) * 100);
      setHistory(old => ({
        ...old,
        [activeId]: { last: percentage, best: Math.max(old[activeId]?.best || 0, percentage) },
      }));
      setFinished(true);
    }
  }

  // ===== Render =====
  const deckGrid = list => (
    <div className="fc-grid">
      {list.map(d => <DeckCard key={d.id} deck={d} progress={data.progress} onOpen={openDeck} />)}
    </div>
  );

  return (
    <Layout title="Study Tools" >
      <div></div>
      <div className="fc">

        {/* ----- Tab row (hidden while studying a deck) ----- */}
        {!active && (
          <div className="fc-tabs">
            {TABS.map(([id, label]) => (
              <button key={id} className={page === id ? "active" : ""} onClick={() => navigate(id)}>{label}</button>
            ))}
          </div>
        )}

        {/* ----- Overview ----- */}
        {!active && page === "overview" && (
          <>
            <div className="fc-stats">
              <div className="fc-stat"><span>Study sets</span><strong>{decks.length}</strong></div>
              <div className="fc-stat"><span>Flashcards</span><strong>{totalCards}</strong></div>
              <div className="fc-stat"><span>Cards mastered</span><strong>{totalMastered}</strong></div>
            </div>

            <div className="fc-two-col">
              <section className="fc-panel">
                <h2>Today's study goal</h2>
                <div className="fc-goal">
                  <strong>{dailyCount} / {dailyGoal}</strong>
                  <p className="fc-note">Flashcard reviews completed today</p>
                  <div className="fc-track"><div style={{ width: `${goalPercent}%` }} /></div>
                </div>
                <div className="fc-actions">
                  <button className="fc-btn" onClick={() => navigate("library")}>Start studying</button>
                  <button className="fc-btn alt" onClick={() => navigate("planner")}>Change goal</button>
                </div>
              </section>

              <section className="fc-panel">
                <h2>Coming up next</h2>
                {upcoming.length ? (
                  <>
                    <p className="fc-big">{upcoming[0].name}</p>
                    <p className="fc-note">{daysUntil(upcoming[0].date)} days remaining</p>
                    <button className="fc-btn alt" onClick={() => navigate("planner")}>View study planner</button>
                  </>
                ) : (
                  <>
                    <p className="fc-note">Add an exam date and see your countdown here.</p>
                    <button className="fc-btn alt" onClick={() => navigate("planner")}>Add exam date</button>
                  </>
                )}
              </section>
            </div>

            <div className="fc-section-head">
              <h2>From the course library</h2>
              <button className="fc-btn alt small" onClick={() => navigate("library")}>View all</button>
            </div>
            {deckGrid(decks.slice(0, 6))}
          </>
        )}

        {/* ----- Course library / My decks ----- */}
        {!active && (page === "library" || page === "mydecks") && (
          <>
            <p className="fc-note">
              {page === "library"
                ? "Explore premade flashcards across different subjects."
                : "Create and manage your own flashcard collections."}
            </p>
            <div className="fc-toolbar">
              <input className="fc-input" placeholder="Search courses..." value={search}
                onChange={e => setSearch(e.target.value)} />
              <span className="fc-small">{visibleDecks.length} study sets</span>
            </div>

            {page === "library" && (
              <div className="fc-filters">
                {CATEGORIES.map(c => (
                  <button key={c} className={filter === c ? "active" : ""} onClick={() => setFilter(c)}>{c}</button>
                ))}
              </div>
            )}

            {deckGrid(visibleDecks)}
            {!visibleDecks.length && <div className="fc-empty">No study sets found.</div>}

            <section className="fc-panel fc-gap">
              <h2>Create a study set</h2>
              <p className="fc-note">Make a new deck and add your own questions and answers.</p>
              <form className="fc-form-row" onSubmit={createDeck}>
                <input className="fc-input" required placeholder="e.g. Midterm review"
                  value={deckName} onChange={e => setDeckName(e.target.value)} />
                <button className="fc-btn">Create deck</button>
              </form>
            </section>
          </>
        )}

        {/* ----- Folders ----- */}
        {!active && page === "folders" && (
          <>
            <p className="fc-note">Organize study sets by subject, semester, favorites, or anything else.</p>
            {!currentFolder ? (
              <>
                <section className="fc-panel fc-gap">
                  <h2>Create a folder</h2>
                  <form className="fc-form-row" onSubmit={createFolder}>
                    <input className="fc-input" required placeholder="e.g. Fall 2026 or Need to Practice"
                      value={folderName} onChange={e => setFolderName(e.target.value)} />
                    <button className="fc-btn">Create folder</button>
                  </form>
                </section>
                <div className="fc-grid">
                  {extra.folders.map(f => (
                    <button className="fc-deck" key={f.id} onClick={() => setFolderId(f.id)}>
                      <h3>{f.name}</h3>
                      <div className="fc-deck-bottom">{f.deckIds.length} study sets · Open folder</div>
                    </button>
                  ))}
                </div>
                {!extra.folders.length && <div className="fc-empty">No folders yet. Create one above to get started.</div>}
              </>
            ) : (
              <>
                <button className="fc-back" onClick={() => setFolderId(null)}>← All folders</button>
                <h2 className="fc-title">{currentFolder.name}</h2>
                <div className="fc-actions fc-gap">
                  <button className="fc-btn alt" onClick={() => renameFolder(currentFolder.id)}>Rename folder</button>
                  <button className="fc-btn danger" onClick={() => deleteFolder(currentFolder.id)}>Delete folder</button>
                </div>
                <div className="fc-two-col">
                  <section>
                    <div className="fc-section-head"><h2>Study sets in this folder</h2></div>
                    {deckGrid(decks.filter(d => currentFolder.deckIds.includes(d.id)))}
                    {!currentFolder.deckIds.length && <p className="fc-note">No sets added yet.</p>}
                  </section>
                  <section className="fc-panel">
                    <h2>Add or remove sets</h2>
                    <p className="fc-note">Check the classes you want in this folder. One class can be in multiple folders.</p>
                    {decks.map(d => (
                      <label className="fc-folder-select" key={d.id}>
                        <input type="checkbox" checked={currentFolder.deckIds.includes(d.id)}
                          onChange={() => toggleFolderDeck(currentFolder.id, d.id)} />
                        {d.name}
                      </label>
                    ))}
                  </section>
                </div>
              </>
            )}
          </>
        )}

        {/* ----- Study planner ----- */}
        {!active && page === "planner" && (
          <>
            <p className="fc-note">Keep track of your exams and set a daily study goal.</p>
            <div className="fc-two-col">
              <section className="fc-panel">
                <h2>Add an exam</h2>
                <form className="fc-form" onSubmit={addExam}>
                  <label className="fc-label">Exam name</label>
                  <input className="fc-input" required placeholder="e.g. Operating Systems Final"
                    value={examName} onChange={e => setExamName(e.target.value)} />
                  <label className="fc-label">Exam date</label>
                  <input className="fc-input" type="date" required value={examDate}
                    onChange={e => setExamDate(e.target.value)} />
                  <label className="fc-label">Related study sets (optional)</label>
                  <div className="fc-checklist">
                    {decks.map(d => (
                      <label className="fc-check" key={d.id}>
                        <input type="checkbox" checked={examDecks.includes(d.id)}
                          onChange={() => setExamDecks(old =>
                            old.includes(d.id) ? old.filter(id => id !== d.id) : [...old, d.id]
                          )} />
                        <span><strong>{d.name}</strong><small>{d.code} · {d.cards.length} cards</small></span>
                      </label>
                    ))}
                  </div>
                  <p className="fc-note">{examDecks.length} study sets selected</p>
                  <button className="fc-btn">Save exam</button>
                </form>
              </section>

              <section className="fc-panel">
                <h2>Daily study goal</h2>
                <p className="fc-note">Choose how many flashcards you want to review each day.</p>
                <label className="fc-label">Cards per day</label>
                <input className="fc-input" type="number" min="1" max="500" value={extra.goal || 15}
                  onChange={e => setExtra(old => ({ ...old, goal: Math.max(1, Number(e.target.value) || 1) }))} />
                <div className="fc-goal fc-gap">
                  <strong>{dailyCount} / {dailyGoal}</strong>
                  <p className="fc-note">Today's completed reviews</p>
                  <div className="fc-track"><div style={{ width: `${goalPercent}%` }} /></div>
                </div>
              </section>
            </div>

            <div className="fc-section-head"><h2>Upcoming exams</h2></div>
            {upcoming.map(e => (
              <div className="fc-exam" key={e.id}>
                <div>
                  <strong>{e.name}</strong>
                  <p>{new Date(`${e.date}T00:00:00`).toLocaleDateString()}</p>
                  <div className="fc-actions">
                    {(e.deckIds || []).map(id => {
                      const linked = decks.find(d => d.id === id);
                      return linked ? (
                        <button className="fc-btn small" key={id} onClick={() => openDeck(id)}>Study {linked.name}</button>
                      ) : null;
                    })}
                    <button className="fc-btn danger small" onClick={() => removeExam(e.id)}>Remove</button>
                  </div>
                </div>
                <div className="fc-count">{daysUntil(e.date)}<small>days left</small></div>
              </div>
            ))}
            {!upcoming.length && <div className="fc-empty">No upcoming exams. Add one above.</div>}

            {extra.exams.some(e => daysUntil(e.date) < 0) && (
              <>
                <div className="fc-section-head"><h2>Past exams</h2></div>
                {extra.exams.filter(e => daysUntil(e.date) < 0).map(e => (
                  <div className="fc-exam" key={e.id}>
                    <div><strong>{e.name}</strong><p>{e.date}</p></div>
                    <button className="fc-btn danger small" onClick={() => removeExam(e.id)}>Remove</button>
                  </div>
                ))}
              </>
            )}
          </>
        )}

        {/* ----- Quiz center ----- */}
        {!active && page === "quizzes" && (
          <>
            <p className="fc-note">Practice with multiple-choice questions created from your flashcards.</p>
            <section className="fc-panel fc-gap">
              <h2>Quiz settings</h2>
              <div className="fc-form-row">
                <label className="fc-label">Concepts per quiz</label>
                <select className="fc-input fc-select" value={quizLength}
                  onChange={e => setQuizLength(Number(e.target.value))}>
                  <option value={5}>5 concepts</option>
                  <option value={10}>10 concepts</option>
                  <option value={20}>20 concepts</option>
                </select>
              </div>
              <p className="fc-note">Each built-in concept has three question variations. Miss one and the related questions come up next. Personal decks use their available cards.</p>
            </section>
            {decks.map(d => (
              <div className="fc-quiz-row" key={d.id}>
                <div>
                  <span className="fc-code">{d.code}</span>
                  <h3>{d.name}</h3>
                  <p>{d.cards.length} cards · Best score: {history[d.id]?.best !== undefined ? `${history[d.id].best}%` : "Not attempted"}</p>
                </div>
                <button className="fc-btn" disabled={d.cards.length < 4} onClick={() => openDeck(d.id, "quiz")}>Start quiz</button>
              </div>
            ))}
          </>
        )}

        {/* ----- Open deck (study + practice quiz) ----- */}
        {active && (
          <>
            <button className="fc-back" onClick={() => navigate(active.custom ? "mydecks" : "library")}>
              ← Back to {active.custom ? "My decks" : "Course library"}
            </button>
            <p className="fc-code">{active.code} / {active.category}</p>
            <h2 className="fc-title">{active.name}</h2>
            <p className="fc-note">{cards.length} flashcards in this study set.</p>

            <div className="fc-tabs fc-gap">
              <button className={mode === "study" ? "active" : ""} onClick={() => setMode("study")}>Flashcards</button>
              <button className={mode === "quiz" ? "active" : ""} disabled={cards.length < 4}
                onClick={() => startQuiz()}>Practice quiz</button>
            </div>

            {/* Study mode */}
            {mode === "study" && (
              <div className="fc-study-grid">
                <section>
                  {cards.length ? (
                    <>
                      <button className={`fc-flashcard ${flipped ? "flipped" : ""}`} onClick={() => setFlipped(!flipped)}>
                        <small>{flipped ? "ANSWER" : "QUESTION"} · CLICK TO FLIP</small>
                        <strong>{flipped ? card[1] : card[0]}</strong>
                        <small>{position + 1} / {sequence.length}</small>
                      </button>
                      <div className="fc-controls">
                        <button className="fc-btn alt" disabled={position === 0} onClick={() => moveCard(-1)}>← Previous</button>
                        <span className="fc-small">Card {position + 1} of {sequence.length}</span>
                        <button className="fc-btn alt" disabled={position === sequence.length - 1} onClick={() => moveCard(1)}>Next →</button>
                      </div>
                      <div className="fc-rating">
                        <button onClick={() => rateCard("review")}>Need practice</button>
                        <button onClick={() => rateCard("mastered")}>Got it / Mastered</button>
                      </div>
                      {active.custom && (
                        <div className="fc-actions">
                          <button className="fc-btn alt" onClick={() => {
                            setEditing(cardIndex);
                            setQuestion(card[0]);
                            setAnswer(card[1]);
                            setShowForm(true);
                          }}>Edit this card</button>
                          <button className="fc-btn danger" onClick={deleteCard}>Delete this card</button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="fc-panel fc-empty">
                      <h2>No flashcards yet</h2>
                      <p>Add your first question and answer below.</p>
                    </div>
                  )}

                  {/* Add / edit card form (custom decks only) */}
                  {active.custom && (
                    <div className="fc-panel fc-gap">
                      <h2>{editing !== null ? "Edit flashcard" : "Add flashcards"}</h2>
                      {!showForm ? (
                        <button className="fc-btn" onClick={() => {
                          setEditing(null);
                          setQuestion("");
                          setAnswer("");
                          setShowForm(true);
                        }}>+ Add a card</button>
                      ) : (
                        <form className="fc-form" onSubmit={saveCard}>
                          <label className="fc-label">Question</label>
                          <textarea className="fc-input fc-textarea" required value={question}
                            onChange={e => setQuestion(e.target.value)} />
                          <label className="fc-label">Answer</label>
                          <textarea className="fc-input fc-textarea" required value={answer}
                            onChange={e => setAnswer(e.target.value)} />
                          <div className="fc-actions">
                            <button className="fc-btn">Save flashcard</button>
                            <button type="button" className="fc-btn alt" onClick={() => {
                              setShowForm(false);
                              setEditing(null);
                            }}>Cancel</button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </section>

                {/* Progress side panel */}
                <aside className="fc-panel fc-side">
                  <p className="fc-small">Study progress</p>
                  <div className="fc-percent">{cards.length ? Math.round((mastered / cards.length) * 100) : 0}%</div>
                  <div className="fc-track">
                    <div style={{ width: `${cards.length ? (mastered / cards.length) * 100 : 0}%` }} />
                  </div>
                  <div className="fc-progress-row"><span>Mastered</span><b>{mastered}</b></div>
                  <div className="fc-progress-row"><span>Need practice</span><b>{cards.filter((_, i) => progress[i] === "review").length}</b></div>
                  <div className="fc-progress-row"><span>Not reviewed</span><b>{cards.length - reviewed}</b></div>

                  <div className="fc-actions fc-col">
                    <button className="fc-btn alt" onClick={() => {
                      setOrder(shuffle(cards.map((_, i) => i)));
                      setPosition(0);
                      setFlipped(false);
                      setPracticeOnly(false);
                    }}>Shuffle cards</button>
                    <button className="fc-btn alt" onClick={() => {
                      const weak = cards.map((_, i) => i).filter(i => progress[i] === "review");
                      if (!weak.length) {
                        alert("Mark some cards as Need practice first.");
                        return;
                      }
                      setOrder(shuffle(weak));
                      setPosition(0);
                      setFlipped(false);
                      setPracticeOnly(true);
                    }}>Review difficult cards</button>
                    {practiceOnly && (
                      <button className="fc-btn alt" onClick={() => {
                        setOrder(null);
                        setPosition(0);
                        setPracticeOnly(false);
                      }}>Show all cards</button>
                    )}
                    {active.custom && <button className="fc-btn danger" onClick={deleteDeck}>Delete deck</button>}
                  </div>
                </aside>
              </div>
            )}

            {/* Quiz mode */}
            {mode === "quiz" && (
              <div className="fc-panel fc-quiz">
                {finished ? (
                  <>
                    <p className="fc-small">Quiz complete</p>
                    <h2>Quiz results</h2>
                    <div className="fc-percent">{Math.round((score / quiz.length) * 100)}%</div>
                    <p>{score} correct out of {quiz.length} questions</p>
                    <p className="fc-note">Personal best: {history[activeId]?.best}%</p>
                    {responses.some(r => !r.correct) && (
                      <>
                        <h2 className="fc-gap">Questions to review</h2>
                        {responses.filter(r => !r.correct).map((r, i) => (
                          <div className="fc-review" key={i}>
                            <strong>{r.question}</strong>
                            <p>Your answer: {r.selected}</p>
                            <p>Correct answer: {r.answer}</p>
                          </div>
                        ))}
                      </>
                    )}
                    <div className="fc-actions">
                      <button className="fc-btn" onClick={() => startQuiz()}>Retake quiz</button>
                      <button className="fc-btn alt" onClick={() => setMode("study")}>Review flashcards</button>
                    </div>
                  </>
                ) : quiz.length > 0 && (
                  <>
                    <div className="fc-form-row fc-between">
                      <span className="fc-small">Question {quizIndex + 1} / {quiz.length}</span>
                      <span className="fc-small">{score} correct</span>
                    </div>
                    <div className="fc-track"><div style={{ width: `${((quizIndex + 1) / quiz.length) * 100}%` }} /></div>
                    <h2 className="fc-question">{quiz[quizIndex].question}</h2>
                    {quiz[quizIndex].options.map((option, i) => (
                      <button key={i} disabled={selected !== null || reaction !== null}
                        className={`fc-option ${selected !== null
                          ? option === quiz[quizIndex].answer ? "correct"
                            : option === selected ? "wrong" : ""
                          : ""}`}
                        onClick={() => chooseAnswer(option)}>
                        {String.fromCharCode(65 + i)}. {option}
                      </button>
                    ))}
                    {selected === null && !reaction && (
                      <div className="fc-actions">
                        <button className="fc-btn alt" disabled={quizIndex === quiz.length - 1} onClick={skipQuestion}>Skip and come back later</button>
                        <button className="fc-btn danger" onClick={giveUp}>Give up</button>
                      </div>
                    )}
                    {reaction && (
                      <div className="fc-comic" role="status">
                        <svg viewBox="0 0 160 120" width="160" aria-hidden="true">
                          <g className="fc-comic-face">
                            <ellipse cx="80" cy="59" rx="48" ry="43" fill="#f5ca75" stroke="#49382c" strokeWidth="3" />
                            <path d="M48 45 l17 8 M112 45 l-17 8" stroke="#49382c" strokeWidth="5" strokeLinecap="round" />
                            <ellipse cx="80" cy="80" rx="13" ry="15" fill="#49382c" />
                            <path className="fc-comic-tear" d="M55 55 Q40 83 55 90 Q70 83 55 55 M105 55 Q90 83 105 90 Q120 83 105 55" fill="#68b9e7" />
                          </g>
                        </svg>
                        <strong>{reaction === "skip" ? "Not the dramatic exit!" : "BOOOHOOO!"}</strong>
                        <p>{reaction === "skip" ? "This question is going to the back of the line." : "Even the study mascot is devastated. You can still get the next one!"}</p>
                        {reaction === "skip" && <button className="fc-btn" onClick={nextQuestion}>Continue quiz</button>}
                      </div>
                    )}
                    {selected !== null && (
                      <div className="fc-feedback">
                        <h3>{selected === quiz[quizIndex].answer ? "Correct!" : "Not quite."}</h3>
                        <p>Correct answer: {quiz[quizIndex].answer}</p>
                        <button className="fc-btn" onClick={nextQuestion}>
                          {quizIndex === quiz.length - 1 ? "View results" : "Next question →"}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}
