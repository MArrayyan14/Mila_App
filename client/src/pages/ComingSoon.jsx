// Placeholder for screens built in later sprints.
import { Link } from 'react-router-dom';

export default function ComingSoon({ title, text }) {
  return (
    <section className="empty-state">
      <h1>{title}</h1>
      <p className="muted">{text}</p>
      <Link className="btn btn-primary" to="/">Back to home</Link>
    </section>
  );
}
