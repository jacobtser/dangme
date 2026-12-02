/**
 * Role-based access.
 *
 * The system has three audiences and they should not see the same furniture:
 *
 * - Student: school and university learners. Study, games, speech, orature,
 *   translation, the leaderboard and the student community (people/messages).
 * - General: everyone learning for pleasure or work. All learning modules and
 *   the research library, but no student-only chat or people directory.
 * - Professional: teachers, researchers, consultants and advanced students.
 *   Study, research papers, speech, orature and translation, but no games and
 *   no student-only community.
 *
 * The backend enforces the community restriction too; this file keeps the
 * interface honest so a hidden link is never the only protection.
 */

export type UserRole = "student" | "general" | "professional";

export type Capability =
  | "study"
  | "games"
  | "speech"
  | "orature"
  | "translate"
  | "leaderboard"
  | "messages"
  | "community"
  | "research"
  | "uploads"
  | "ideas"
  | "settings"
  | "profile";

export const ROLES: {
  id: UserRole;
  label: string;
  short: string;
  description: string;
  highlights: string[];
}[] = [
  {
    id: "student",
    label: "Student",
    short: "School or university learner",
    description:
      "The full learning experience: structured study, games, speech practice, orature, translation and the student community.",
    highlights: ["Study and syllabus", "Games and leaderboard", "Speech and orature", "Student chat and messages"],
  },
  {
    id: "general",
    label: "General",
    short: "Everyday learner",
    description:
      "Every learning module plus the research library. No student-only chat or people directory.",
    highlights: ["Study and syllabus", "Games and leaderboard", "Speech and orature", "Research library"],
  },
  {
    id: "professional",
    label: "Professional",
    short: "Teacher, researcher or consultant",
    description:
      "Structured study, the research library (Bachelor's, Master's, PhD and advanced papers), speech, orature and translation. Games are turned off.",
    highlights: ["Study and syllabus", "Research library", "Speech and orature", "No games"],
  },
];

const ACCESS: Record<UserRole, Capability[]> = {
  student: [
    "study",
    "games",
    "speech",
    "orature",
    "translate",
    "leaderboard",
    "messages",
    "community",
    "uploads",
    "ideas",
    "settings",
    "profile",
  ],
  general: [
    "study",
    "games",
    "speech",
    "orature",
    "translate",
    "leaderboard",
    "research",
    "uploads",
    "ideas",
    "settings",
    "profile",
  ],
  professional: [
    "study",
    "speech",
    "orature",
    "translate",
    "leaderboard",
    "research",
    "uploads",
    "ideas",
    "settings",
    "profile",
  ],
};

export function normalizeRole(value: unknown): UserRole {
  return value === "student" || value === "professional" || value === "general"
    ? value
    : "general";
}

export function roleInfo(role: string | null | undefined) {
  const id = normalizeRole(role);
  return ROLES.find((entry) => entry.id === id) ?? ROLES[1];
}

export function canAccess(role: string | null | undefined, capability: Capability): boolean {
  return ACCESS[normalizeRole(role)].includes(capability);
}

export function isStudent(role: string | null | undefined): boolean {
  return normalizeRole(role) === "student";
}
