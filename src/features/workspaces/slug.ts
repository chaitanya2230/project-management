export function slugifyWorkspaceName(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 56);

  if (base.length >= 3) {
    return base;
  }
  const padded = base.length > 0 ? `${base}-ws` : "workspace";
  return padded;
}
