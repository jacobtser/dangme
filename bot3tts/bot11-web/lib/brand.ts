/**
 * One source of truth for the system's name and positioning.
 *
 * Kwēnɔ̄kĩ́ is more than a language-learning app: it is an integrated platform
 * for Dangme language and cultural preservation, learning, research,
 * consultancy and community. Use these strings anywhere the system names
 * itself so the login page, legal pages, metadata and share cards agree.
 */

export const SYSTEM_NAME = "Kwēnɔ̄kĩ́";

export const SYSTEM_SHORT_DESCRIPTION =
  "Dangme language and cultural preservation, learning, research, consultancy and community.";

export const SYSTEM_DESCRIPTION =
  "Kwēnɔ̄kĩ́ is an integrated platform for Dangme language and cultural preservation, learning, research, consultancy and community.";

export const SYSTEM_LEARNING_LINE =
  "Learn Dangme through translation, speech, stories, structured study and games.";

/** Kept separate because the app is used by schools as well as researchers. */
export const SYSTEM_AUDIENCES = [
  "Learners and schools",
  "Families and communities",
  "Researchers and universities",
  "Cultural institutions and consultants",
] as const;
