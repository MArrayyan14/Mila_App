// US-1.3 Log in, US-1.4 lock after 5 failed attempts (with countdown),
// US-1.2 blocks unverified accounts.
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import PasswordField from '../components/PasswordField.jsx';
import { api, ApiError } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const formatCountdown = (seconds) => {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
};

export default function Login() {
  const { user, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state && location.state.from && location.state.from.pathname) || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [lockSeconds, setLockSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Counts the lock down once per second.
  useEffect(() => {
    if (lockSeconds <= 0) return undefined;
    const timer = setInterval(() => setLockSeconds((s) => (s > 1 ? s - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [lockSeconds > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  if (user) return <Navigate to="/" replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setNeedsVerification(false);
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.data.retryAfterSeconds) {
        setLockSeconds(err.data.retryAfterSeconds);
        setError('');
      } else if (err instanceof ApiError && err.data.code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerification(true);
      } else {
        setError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resend = async () => {
    try {
      await api.post('/auth/resend-verification', { universityEmail: email.trim() });
      toast('If the account needs verification, a new link has been sent.');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const locked = lockSeconds > 0;

  return (
    <AuthLayout title="Log in" subtitle="Welcome back to Mila?.">
      <form onSubmit={handleSubmit} noValidate>
        {locked && (
          <div className="alert alert-error" role="alert">
            Too many failed attempts. This account is locked. Try again in{' '}
            <strong>{formatCountdown(lockSeconds)}</strong>.
          </div>
        )}
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        {needsVerification && (
          <div className="alert alert-info" role="alert">
            Please verify your email first. Check your inbox for the link.{' '}
            <button type="button" className="btn-link" onClick={resend}>Resend verification email</button>
          </div>
        )}

        <div className="field">
          <label htmlFor="email">University email</label>
          <input
            id="email" type="email" autoComplete="email" value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <PasswordField
          id="password" label="Password" value={password}
          onChange={setPassword} autoComplete="current-password"
        />

        <p className="forgot-link"><Link to="/forgot-password">Forgot password?</Link></p>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting || locked}>
          {submitting ? 'Logging in…' : locked ? `Locked (${formatCountdown(lockSeconds)})` : 'Log in'}
        </button>
      </form>
      <p className="auth-switch">New to Mila? <Link to="/signup">Create an account</Link></p>
    </AuthLayout>
  );
}
