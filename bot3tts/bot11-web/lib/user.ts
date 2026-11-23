/**
 * Display names for the signed-in learner.
 *
 * The backend stores `full_names` as either a JSON list or a single string and
 * always returns a non-empty array from `/api/user`. The original app joined
 * every part with a space, so "Ama" + "Mensah" became "Ama Mensah" — we keep
 * that behaviour everywhere a welcome message is shown.
 */

export type NamedUser = {
  username: string;
  full_names?: string[];
};

export function displayName(user?: NamedUser | null): string {
  if (!user) return "";
  const names = (user.full_names || [])
    .map((name) => String(name).trim())
    .filter(Boolean);
  return names.length > 0 ? names.join(" ") : user.username;
}
