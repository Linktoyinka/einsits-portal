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
