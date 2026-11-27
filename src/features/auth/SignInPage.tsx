import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ROLE_LABEL } from '../../../shared/models';
import { errorMessage, useGetDemoUsersQuery, useSignInMutation } from '../../app/api';
import { Footer, SITE_URL, Wordmark } from '../../components/Brand';
import { initials } from '../../components/format';
import { IconChevron } from '../../components/icons';

const BLURB: Record<string, string> = {
  'u-marit': 'Sees every ticket, device and the service dashboard for her company.',
  'u-dustin': 'Raises tickets and follows his own. Works from the Warman office.',
  'tech-priya': 'Works the queue for all clients: assigns, escalates, adds internal notes.',
  'u-rachel': 'A second client company, to show that data never crosses between clients.',
};

export default function SignInPage() {
  const { data: people, isLoading, isError } = useGetDemoUsersQuery();
  const [signIn, { isLoading: signingIn, error }] = useSignInMutation();
  const [pending, setPending] = useState<string>();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  async function choose(userId: string) {
    setPending(userId);
    try {
      await signIn({ userId }).unwrap();
      const next = params.get('next');
      navigate(next && next.startsWith('/') && !next.startsWith('//') ? next : '/tickets', { replace: true });
    } catch {
      setPending(undefined);
    }
  }

  return (
    <div className="signin">
      <main id="main" className="signin-main">
        <div className="signin-head">
          <Wordmark />
          <h1>Client Portal</h1>
          <p className="signin-lede">Raise a ticket, follow it to resolution and see the state of your devices, in one place with the EinsITS service desk.</p>
        </div>

        <section className="signin-card" aria-labelledby="who">
          <h2 id="who">Sign in as</h2>
          <p className="muted signin-note">This is a working demo with sample data, so there is no password. Pick a person to see the portal from their side.</p>
          {isError && <p role="alert">The demo server did not answer. Refresh to try again.</p>}
          <ul className="people" aria-busy={isLoading}>
            {isLoading && [0, 1, 2, 3].map((i) => <li key={i} className="person-skeleton" aria-hidden="true" />)}
            {people?.map((p) => (
              <li key={p.id}>
                <button type="button" className="person" onClick={() => choose(p.id)} disabled={signingIn} aria-describedby={`blurb-${p.id}`}>
                  <span className={p.role === 'technician' ? 'avatar avatar-lg avatar-tech' : 'avatar avatar-lg'} aria-hidden="true">
                    {initials(p.name)}
                  </span>
                  <span className="person-text">
                    <span className="person-name">{p.name}</span>
                    <span className="person-role">
                      {ROLE_LABEL[p.role]} · {p.company}
                    </span>
                    <span className="person-blurb" id={`blurb-${p.id}`}>
                      {BLURB[p.id]}
                    </span>
                  </span>
                  <span className="person-go" aria-hidden="true">
                    {pending === p.id ? <span className="spinner" /> : <IconChevron />}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {error && <p role="alert" className="form-error">{errorMessage(error)}</p>}
        </section>

        <p className="signin-hours">
          Service desk Monday to Friday, 9:00 to 18:00 · <a href="tel:+16396380555">639-638-0555</a> ·{' '}
          <a href={SITE_URL}>Back to einsits.ca</a>
        </p>
      </main>
      <Footer />
    </div>
  );
}
