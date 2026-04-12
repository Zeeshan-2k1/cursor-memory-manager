/**
 * Canonical form for comparing git remote URLs across SSH/HTTPS and .git suffixes.
 */
export function normalizeGitRemote(url: string): string {
  const s = url.trim();
  if (!s) return "";

  const ssh = /^git@([^:]+):(.+)$/.exec(s);
  if (ssh) {
    const host = ssh[1].toLowerCase();
    const path = ssh[2].replace(/\.git$/i, "").replace(/\/$/, "");
    return `https://${host}/${path}`;
  }

  try {
    const u = new URL(s);
    const host = u.hostname.toLowerCase();
    let path = u.pathname.replace(/\.git$/i, "").replace(/\/$/, "");
    if (!path.startsWith("/")) path = `/${path}`;
    return `https://${host}${path}`;
  } catch {
    return s.toLowerCase().replace(/\.git$/i, "").replace(/\/$/, "");
  }
}
