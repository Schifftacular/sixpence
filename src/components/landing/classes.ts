// Class names for the landing page's stylesheet (landing.css): s.board -> "lp-board".
const s = new Proxy({} as Record<string, string>, { get: (_, k) => (typeof k === "string" ? `lp-${k}` : "") });
export default s;
