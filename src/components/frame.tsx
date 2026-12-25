/** The parts every page shares. The warning is in the layout: its own strip at the top edge, with nothing of the page under it at rest. */
export const WARNING = "For past waves only. In a real event follow official warnings.";
const LINKS = [["/waves", "Waves"], ["/misses", "Misses"], ["/how", "How it works"]] as const;

export const Nav = ({ here }: { here?: string }) => (
  <header className="top">
    <a className="name" href="/">Orphan Wave</a>
    <nav aria-label="Pages">{LINKS.map(([to, label]) => <a key={to} href={to} aria-current={here === to ? "page" : undefined}>{label}</a>)}</nav>
  </header>
);
export const Page = ({ here, title, art, open, side, children }: { here?: string; title: string; art?: number; /** the words under the title */ open: React.ReactNode; /** instead of a globe */ side?: React.ReactNode; children?: React.ReactNode }) => (
  <div className="page"><Nav here={here} /><main className="more">
    <div className="opening"><div className="grid"><div className="left"><h1>{title}</h1>{open}</div>
      <div className="right">{side ?? <img className="art" src={`/look/wave-${art}.webp`} alt="" width={900} height={900} decoding="async" />}</div></div></div>
    {children}</main><footer className="foot"><a href="/privacy">Privacy</a></footer></div>
);
