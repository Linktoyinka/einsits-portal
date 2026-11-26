import { useId, useState } from 'react';
import { ROLE_LABEL } from '../../../shared/models';
import { useGetCompanyUsersQuery } from '../../app/api';
import { useDirectory } from '../../app/usePeople';
import { formatDate, money, relativeTime } from '../../components/format';
import { useNow } from '../../components/useNow';

const HOSTING_FEATURES = {
  'Premium Plan': '10 GB SSD, 30 GB traffic, 3 mailboxes, 3 databases, Let’s Encrypt SSL, Cloudflare',
  'Professional Plan': '20 GB SSD, 50 GB traffic, unlimited mailboxes and databases, daily backups, premium DNS',
} as const;

export default function CompanyPage() {
  const dir = useDirectory();
  const [picked, setPicked] = useState('');
  const companyId = dir.isTech ? picked || dir.companies[0]?.id : dir.me?.companyId;
  const company = companyId ? dir.companyById.get(companyId) : undefined;
  const { data: users, isLoading } = useGetCompanyUsersQuery(companyId ?? '', { skip: !companyId });
  const now = useNow();
  const selectId = useId();

  if (!company) return <div className="page page-loading" aria-busy="true" />;
  const { plan } = company;
  const monthly = (plan.hosting?.monthly ?? 0) + (plan.email ? plan.email.monthly * plan.email.seats : 0);
  const noMfa = users?.filter((u) => !u.mfa) ?? [];

  return (
    <div className="page page-wide">
      <header className="page-head">
        <div>
          <h1>{company.name}</h1>
          <p className="page-sub">
            {company.industry} · {company.address} · EinsITS client since {formatDate(company.clientSince)}
          </p>
        </div>
        {dir.isTech && (
          <div className="filter">
            <label htmlFor={selectId}>Client</label>
            <select id={selectId} value={companyId} onChange={(e) => setPicked(e.target.value)}>
              {dir.companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.short}
                </option>
              ))}
            </select>
          </div>
        )}
      </header>

      <div className="company-layout">
        <section aria-labelledby="people">
          <h2 id="people">People</h2>
          {noMfa.length > 0 && (
            <p className="callout callout-warn">
              {noMfa.length === 1 ? `${noMfa[0].name} does not` : `${noMfa.length} people do not`} have multi-factor sign-in set up yet. Raise a ticket and we will walk them through it.
            </p>
          )}
          <table className="grid people-grid" aria-busy={isLoading}>
            <caption className="sr-only">People at {company.short}</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Portal role</th>
                <th scope="col">MFA</th>
                <th scope="col">Last sign-in</th>
              </tr>
            </thead>
            <tbody>
              {users?.map((u) => (
                <tr key={u.id} className="row">
                  <td>
                    <span className="row-title">{u.name}</span>
                    <span className="row-meta">
                      {u.title} · {u.email}
                    </span>
                  </td>
                  <td data-label="Role">{u.role === 'client_admin' ? ROLE_LABEL[u.role] : 'Staff'}</td>
                  <td data-label="MFA">{u.mfa ? 'On' : <span className="tone-bad">Off</span>}</td>
                  <td data-label="Last sign-in">{u.lastSignIn ? relativeTime(u.lastSignIn, now) : <span className="muted">Never</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section aria-labelledby="plan" className="plan">
          <h2 id="plan">Plan</h2>
          <dl className="plan-list">
            <div>
              <dt>{plan.managed.name}</dt>
              <dd>
                {plan.managed.seats} covered seats, help desk Monday to Friday 9:00 to 18:00
                {plan.managed.afterHours ? ', after-hours support 24x7' : ''}.
              </dd>
            </div>
            {plan.email && (
              <div>
                <dt>
                  {plan.email.name} <span className="plan-price">{money(plan.email.monthly)} per user / month</span>
                </dt>
                <dd>
                  {plan.email.used} of {plan.email.seats} mailboxes in use
                  {plan.email.used >= plan.email.seats ? '. No spare seats: ask us before adding a new hire.' : '.'}
                  <span className="seat-bar" aria-hidden="true">
                    <span style={{ width: `${(plan.email.used / plan.email.seats) * 100}%` }} />
                  </span>
                </dd>
              </div>
            )}
            {plan.hosting && (
              <div>
                <dt>
                  Web hosting, {plan.hosting.name} <span className="plan-price">{money(plan.hosting.monthly)} / month, billed yearly</span>
                </dt>
                <dd>
                  {plan.hosting.domain} · renews {formatDate(plan.hosting.renews)}
                  <br />
                  <span className="muted">{HOSTING_FEATURES[plan.hosting.name]}</span>
                </dd>
              </div>
            )}
          </dl>
          <p className="plan-total">
            Hosting and email: <strong>{money(monthly)}</strong> per month before tax. Managed IT is billed separately per your service agreement.
          </p>
          <p className="muted small">
            Plan names and prices from <a href="https://einsits.ca/hosting.html">einsits.ca/hosting</a>. Seat counts are sample data.
          </p>
        </section>
      </div>
    </div>
  );
}
