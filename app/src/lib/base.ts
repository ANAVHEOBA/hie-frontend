// The app ships under a sub-path in production (/app/ on the main
// domain, so the session cookie is shared with the login page) and at
// the root in dev. Every root-absolute asset and route link resolves
// through this so both work.
export const withBase = (path: string) =>
  import.meta.env.BASE_URL.replace(/\/$/, '') + path;
