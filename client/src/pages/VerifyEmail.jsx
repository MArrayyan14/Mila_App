// US-1.2: the page the verification link in the email opens.
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import { api } from '../api.js';
import { useToast } from '../context/ToastContext.jsx';
import { EMAIL_DOMAINS_TEXT, EMAIL_PLACEHOLDER, isValidUniversityEmail } from '../utils/validation.js';

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const toast = useToast();
  const started = useRef(false); // React StrictMode runs effects twice in development
  const [status, setStatus] = useState(token ? 'loading' : 'error');
  const [message, setMessage] = useState(token ? '' : 'This verification link is missing its token.');
  const [email, setEmail] = useState('');

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    api.post('/auth/verify-email', { token })
      .then(() => setStatus('success'))
      .catch((err) => {
        setStatus('error');
        setMessage(err.message);
      });
  }, [token]);

  const resend = async (event) => {
    event.preventDefault();
    if (!isValidUniversityEmail(email)) {
      toast(`Enter your university email (${EMAIL_DOMAINS_TEXT})`, 'error');
      return;
    }
    try {
      await api.post('/auth/resend-verification', { universityEmail: email });
      toast('If the account needs verification, a new link has been sent.');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <AuthLayout title={status === 'success' ? 'Email verified' : 'Verify your email'}>
      {status === 'loading' && <div className="spinner" role="status" aria-label="Verifying" />}

      {status === 'success' && (
        <>
          <p>Your account is active. You can log in now.</p>
          <Link className="btn btn-primary btn-block" to="/login">Log in</Link>
        </>
      )}

      {status === 'error' && (
        <>
          <div className="alert alert-error" role="alert">{message}</div>
          <p className="muted">Enter your email and we will send a new link.</p>
          <form onSubmit={resend} noValidate>
            <div className="field">
              <label htmlFor="resendEmail">University email</label>
              <input
                id="resendEmail" type="email" value={email}
                placeholder={EMAIL_PLACEHOLDER}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-block">Send a new link</button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
