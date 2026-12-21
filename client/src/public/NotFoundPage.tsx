import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <section className="container not-found">
      <b>404</b>
      <h1>Page not found</h1>
      <p className="muted">The page you are looking for doesn't exist or has moved.</p>
      <Link to="/" className="btn btn--primary">
        Back to home
      </Link>
    </section>
  );
}
