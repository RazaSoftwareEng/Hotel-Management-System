import type { ReactNode } from 'react';
import { Link } from 'react-router';

export function PageHero({ title, crumb, children }: { title: string; crumb: string; children?: ReactNode }) {
  return (
    <section className="page-hero">
      <div className="container">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link> <span aria-hidden="true">/</span> <span aria-current="page">{crumb}</span>
        </nav>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
    </section>
  );
}
