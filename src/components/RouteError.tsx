import { Link, isRouteErrorResponse, useRouteError } from 'react-router';

export function RouteError() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : 'This page failed to load.';
  return (
    <div className="page page-narrow">
      <h1>Something went wrong</h1>
      <p>{message} Refresh the page, or go back to your tickets.</p>
      <p>
        <Link to="/tickets">Back to tickets</Link>
      </p>
    </div>
  );
}
