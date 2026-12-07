// The app's structure in one place (project user-flows/app-structure-proposal.md, approved Dec 5 2026).
// Two moods: Explore is for dreaming and playing, Plan is for anything with a cost, a date or a decision.
// Home answers "are we okay, and what's next?". Rule for new features: play in Explore, keep in Plan.
export type Role = "owner" | "collaborator" | "funder" | "viewer" | "vendor";

export type NavLink = { key: string; label: string; href: string; match?: string[]; exact?: boolean };
export type Nav = {
  places: NavLink[]; // across the top: Home (the logo), Plan, Explore
  plan: NavLink[]; // tabs under Plan
  explore: NavLink[]; // tabs under Explore
  account: NavLink[]; // the avatar menu
};

const DAY_MS = 86_400_000;

export function navFor(opts: { weddingId: string; role: Role | null; weddingDate: string | null; today: string }): Nav {
  const base = `/w/${opts.weddingId}`;
  if (opts.role === "funder") {
    // Shorter version: no guest data, no greyed-out items.
    return {
      places: [
        { key: "home", label: "Home", href: base, exact: true },
        { key: "budget", label: "Budget", href: `${base}/budget`, match: [`${base}/budget`, `${base}/c`] },
        { key: "contribution", label: "My contribution", href: `${base}/people` },
      ],
      plan: [],
      explore: [],
      account: [
        { key: "settings", label: "Settings", href: `${base}/settings` },
        { key: "help", label: "Help & sample wedding", href: "/help" },
      ],
    };
  }
  const daysOut = opts.weddingDate
    ? (Date.parse(`${opts.weddingDate}T12:00:00Z`) - Date.parse(`${opts.today}T12:00:00Z`)) / DAY_MS
    : Infinity;
  const plan: NavLink[] = [
    { key: "todo", label: "To-do", href: `${base}/plan`, exact: true },
    { key: "budget", label: "Budget", href: `${base}/budget`, match: [`${base}/budget`, `${base}/c`] },
    { key: "guests", label: "Guests", href: `${base}/guests` },
    { key: "vendors", label: "Vendors", href: `${base}/vendors` },
    { key: "day", label: "The Day", href: `${base}/plan/day` },
    { key: "book", label: "Wedding book", href: `${base}/book` },
    { key: "website", label: "Website", href: `${base}/website` },
  ];
  // In the final three months The Day moves to the front.
  if (daysOut <= 92 && daysOut >= -1) plan.unshift(plan.splice(4, 1)[0]);
  return {
    places: [
      { key: "home", label: "Home", href: base, exact: true },
      { key: "plan", label: "Plan", href: `${base}/plan`, match: plan.flatMap((p) => p.match ?? [p.href]) },
      { key: "explore", label: "Explore", href: `${base}/explore` },
    ],
    plan,
    explore: [
      { key: "for-you", label: "For you", href: `${base}/explore`, exact: true },
      { key: "ideas", label: "Ideas", href: `${base}/explore/ideas`, match: [`${base}/explore/ideas`, `${base}/explore/guides`] },
      { key: "vendors", label: "Vendors & venues", href: `${base}/explore/vendors`, match: [`${base}/explore/vendors`, `${base}/explore/venues`, `${base}/explore/place`] },
      { key: "tools", label: "Tools", href: `${base}/explore/tools`, match: [`${base}/explore/tools`, `${base}/explore/cost`] },
      { key: "saved", label: "Saved", href: `${base}/explore/saved` },
    ],
    account: [
      { key: "people", label: "People", href: `${base}/people` },
      { key: "settings", label: "Settings", href: `${base}/settings` },
      { key: "help", label: "Help & sample wedding", href: "/help" },
    ],
  };
}

/** Longest matching prefix wins, so /plan/day beats /plan and /explore/ideas beats /explore. */
export function activeKey(links: NavLink[], pathname: string): string | undefined {
  let best: { key: string; len: number } | undefined;
  for (const l of links) {
    for (const m of l.match ?? [l.href]) {
      if (pathname === m || (!l.exact && pathname.startsWith(`${m}/`))) {
        if (!best || m.length > best.len) best = { key: l.key, len: m.length };
      }
    }
  }
  return best?.key;
}
