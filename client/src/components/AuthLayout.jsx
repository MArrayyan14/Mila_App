// Two-column layout for Sign Up, Login, Forgot and Reset Password.
// Left: the Mila? brand panel with two item tags. Right: the form.
export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="auth-page">
      <aside className="auth-brand">
        <p className="brand-name">Mila?</p>
        <h2 className="brand-headline">Lost it on campus? Someone may have found it.</h2>
        <p className="brand-sub">Making lost and found information easier to find.</p>

        <div className="tag-stack" aria-hidden="true">
          <div className="item-tag item-tag-found">
            <span className="tag-label">Found</span>
            <strong>Black North Face backpack</strong>
            <span>Library, 2 days ago</span>
          </div>
          <div className="item-tag item-tag-lost">
            <span className="tag-label">Lost</span>
            <strong>Silver house keys</strong>
            <span>Cafeteria, today</span>
          </div>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <h1>{title}</h1>
          {subtitle && <p className="muted auth-subtitle">{subtitle}</p>}
          {children}
        </div>
      </main>
    </div>
  );
}
