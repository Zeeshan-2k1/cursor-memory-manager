export type ProjectRole = "VIEWER" | "DEVELOPER" | "MANAGER";

export function isManagerOrAbove(
  role: ProjectRole | null | undefined,
  isSuperAdmin: boolean,
): boolean {
  if (isSuperAdmin) return true;
  return role === "MANAGER";
}
