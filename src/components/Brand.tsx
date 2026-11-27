/** The EinsITS website this portal belongs to. */
export const SITE_URL = 'https://einsits-site-concept.vercel.app';

export function Wordmark({ small }: { small?: boolean }) {
  return (
    <span className={small ? 'wordmark wordmark-sm' : 'wordmark'}>
      EinsITS<span className="wordmark-tld">.ca</span>
    </span>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <p>Concept by Abdullahi Afolabi. Sample data. Not affiliated with EinsITS.</p>
    </footer>
  );
}

/** Same markup as the static placeholder in index.html, so nothing moves while the session loads. */
export function BootBar() {
  return (
    <div className="boot" aria-busy="true">
      <Wordmark small />
      <span className="boot-sub">Client Portal</span>
    </div>
  );
}
