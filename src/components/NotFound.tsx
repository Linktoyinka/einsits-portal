import { Link } from 'react-router';

export default function NotFound() {
  return (
    <div className="page page-narrow">
      <h1>Page not found</h1>
      <p>
        That address does not match anything in the portal. <Link to="/tickets">Go to tickets</Link>.
      </p>
    </div>
  );
}
