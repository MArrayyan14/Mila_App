// US-1.5 (part 1): ask for a reset link. The answer is always the same message.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import { api } from '../api.js';
import { EMAIL_DOMAINS_TEXT, EMAIL_PLACEHOLDER, isValidUniversityEmail } from '../utils/validation.js';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!isValidUniversityEmail(email)) {
      setError(`Enter your university email (${EMAIL_DOMAINS_TEXT})`);
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/auth/forgot-password', { universityEmail: email.trim() });
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <AuthLayout title="Check your email">
        <p>If this email exists, a reset link has been sent.</p>
        <p className="muted">The link works once and expires in 1 hour.</p>
        <p className="auth-switch"><Link to="/login">Back to log in</Link></p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Forgot your password?" subtitle="Enter your university email and we will send a reset link.">
      <form onSubmit={handleSubmit} noValidate>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <div className="field">
          <label htmlFor="email">University email</label>
          <input
            id="email" type="email" autoComplete="email" value={email}
            placeholder={EMAIL_PLACEHOLDER}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
      <p className="auth-switch"><Link to="/login">Back to log in</Link></p>
    </AuthLayout>
  );
}
