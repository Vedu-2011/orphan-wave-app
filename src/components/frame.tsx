/** The parts every page shares: name, three links, and the warning that never leaves the screen. */
export const WARNING = "For past waves only. In a real event follow official warnings.";
const LINKS = [["/waves", "Waves"], ["/misses", "Misses"], ["/how", "How it works"]] as const;

export const Nav = ({ here }: { here?: string }) => (
  <header className="top">
    <a className="name" href="/">Orphan Wave</a>
    <nav aria-label="Pages">{LINKS.map(([to, label]) => <a key={to} href={to} aria-current={here === to ? "page" : undefined}>{label}</a>)}</nav>
  </header>
);
export const Warning = () => <footer className="last">{WARNING}</footer>;
export const Page = ({ here, title, children }: { here: string; title: string; children: React.ReactNode }) => (
  <div className="page"><Nav here={here} /><main className="more"><h1>{title}</h1>{children}</main><Warning /></div>
);
