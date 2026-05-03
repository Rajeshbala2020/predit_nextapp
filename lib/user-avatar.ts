import type { User } from "@supabase/supabase-js";

export function getUserAvatarUrl(user: User): string | null {
  const m = user.user_metadata as Record<string, unknown> | undefined;
  if (!m) return null;
  const candidates = [m.avatar_url, m.picture, m.avatar, m.image];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim().length > 0) return c.trim();
  }
  return null;
}

/** Two-letter fallback from full name metadata or email local part. */
export function getUserInitials(user: User): string {
  const m = user.user_metadata as Record<string, unknown> | undefined;
  const rawName = m?.full_name ?? m?.name ?? m?.display_name;
  const name = typeof rawName === "string" ? rawName.trim() : "";
  if (name.length >= 2) {
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      const a = parts[0]?.[0] ?? "";
      const b = parts[parts.length - 1]?.[0] ?? "";
      return `${a}${b}`.toUpperCase().slice(0, 2);
    }
    return name.slice(0, 2).toUpperCase();
  }
  const email = user.email ?? "?";
  const local = email.split("@")[0] ?? email;
  const cleaned = local.replace(/[^a-zA-Z0-9]/g, "");
  if (cleaned.length >= 2) return cleaned.slice(0, 2).toUpperCase();
  return email.slice(0, 2).toUpperCase();
}
