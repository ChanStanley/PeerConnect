// ===== Flashcard storage + stats helpers =====
// Shared by the Flashcards page and the Profile page (streak, cards mastered).
// Everything is saved in the browser (localStorage) and keyed by user id,
// so two accounts on the same computer don't share study progress.
import { COURSES } from "./flashcardCourses";

// ----- Storage keys (one set per user) -----
export const storeKeys = (userId) => ({
  data: `peerconnect_fc_data_${userId}`,   // { custom: [decks], progress: { deckId: { cardIndex: "mastered" | "review" } } }
  quiz: `peerconnect_fc_quiz_${userId}`,   // { deckId: { last, best } }
  extra: `peerconnect_fc_extra_${userId}`, // { folders, exams, goal, daily: { "YYYY-MM-DD": reviewCount } }
});

// ----- Safe localStorage read (falls back if missing or corrupted) -----
export function readStore(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value && typeof value === "object" ? { ...fallback, ...value } : fallback;
  } catch {
    return fallback;
  }
}

// ----- Date helper: local date as "YYYY-MM-DD" -----
export function dateString(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// ----- Stats for the Profile page -----
export function getFlashcardStats(userId) {
  const keys = storeKeys(userId);
  const data = readStore(keys.data, { custom: [], progress: {} });
  const extra = readStore(keys.extra, { folders: [], exams: [], goal: 15, daily: {} });
  const decks = [...COURSES, ...(data.custom || [])];

  const totalCards = decks.reduce((n, d) => n + d.cards.length, 0);
  const mastered = decks.reduce(
    (n, d) => n + d.cards.filter((_, i) => data.progress?.[d.id]?.[i] === "mastered").length, 0
  );

  // Streak = consecutive days with at least one review.
  // If nothing is reviewed yet today, the streak still counts through yesterday.
  const daily = extra.daily || {};
  const day = new Date();
  if (!daily[dateString(day)]) day.setDate(day.getDate() - 1);
  let streak = 0;
  while (daily[dateString(day)] > 0) {
    streak++;
    day.setDate(day.getDate() - 1);
  }

  return {
    streak,
    reviewedToday: daily[dateString()] || 0,
    goal: extra.goal || 15,
    totalReviews: Object.values(daily).reduce((a, b) => a + b, 0),
    mastered,
    totalCards,
  };
}
