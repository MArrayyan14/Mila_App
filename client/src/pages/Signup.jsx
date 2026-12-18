// US-1.1 Sign up with validation. US-1.2 explains the next step (verify email).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import PasswordField from '../components/PasswordField.jsx';
import { api, ApiError } from '../api.js';
import { useToast } from '../context/ToastContext.jsx';
import { EMAIL_DOMAINS_TEXT, EMAIL_PLACEHOLDER, isValidPassword, isValidUniversityEmail } from '../utils/validation.js';

const emptyForm = { fullName: '', universityEmail: '', role: 'Student', password: '', confirmPassword: '' };

function validate(form) {
  const errors = {};
  if (!form.fullName.trim()) errors.fullName = 'Enter your full name';
  if (!isValidUniversityEmail(form.universityEmail)) {
    errors.universityEmail = `Use your university email (${EMAIL_DOMAINS_TEXT})`;
  }
  if (!isValidPassword(form.password)) {
    errors.password = 'Password must be at least 8 characters and include a letter and a number';
  } else if (form.password !== form.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match';
  }
  return errors;
}

export default function Signup() {
  const toast = useToast();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdEmail, setCreatedEmail] = useState('');

  const update = (field) => (value) => setForm((current) => ({ ...current, [field]: value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await api.post('/auth/signup', form);
      setCreatedEmail(form.universityEmail.trim().toLowerCase());
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Same wording the server sends; it does not say whether the account is verified.
        setErrors({ universityEmail: 'An account with this email already exists' });
      } else if (err instanceof ApiError && err.status === 400 && err.data.errors) {
        setErrors(err.data.errors);
      } else {
        setFormError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resend = async () => {
    try {
      await api.post('/auth/resend-verification', { universityEmail: createdEmail });
      toast('If the account needs verification, a new link has been sent.');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  if (createdEmail) {
    return (
      <AuthLayout title="Check your email">
        <p>
          We sent a verification link to <strong>{createdEmail}</strong>. Open it to activate your
          account, then log in.
        </p>
        <p className="muted">The link works for 24 hours.</p>
        <button type="button" className="btn btn-ghost" onClick={resend}>Send the link again</button>
        <p className="auth-switch"><Link to="/login">Go to log in</Link></p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create your account" subtitle="Use your university email to join Mila?.">
      <form onSubmit={handleSubmit} noValidate>
        {formError && <div className="alert alert-error" role="alert">{formError}</div>}

        <div className="field">
          <label htmlFor="fullName">Full name</label>
          <input
            id="fullName" type="text" autoComplete="name" value={form.fullName}
            onChange={(e) => update('fullName')(e.target.value)}
            aria-invalid={errors.fullName ? 'true' : 'false'}
          />
          {errors.fullName && <p className="field-error" role="alert">{errors.fullName}</p>}
        </div>

        <div className="field">
          <label htmlFor="universityEmail">University email</label>
          <input
            id="universityEmail" type="email" autoComplete="email" value={form.universityEmail}
            placeholder={EMAIL_PLACEHOLDER}
            onChange={(e) => update('universityEmail')(e.target.value)}
            aria-invalid={errors.universityEmail ? 'true' : 'false'}
          />
          {errors.universityEmail && <p className="field-error" role="alert">{errors.universityEmail}</p>}
        </div>

        <div className="field">
          <label htmlFor="role">I am a</label>
          <select id="role" value={form.role} onChange={(e) => update('role')(e.target.value)}>
            <option value="Student">Student</option>
            <option value="Staff">Staff member</option>
          </select>
          {errors.role && <p className="field-error" role="alert">{errors.role}</p>}
        </div>

        <PasswordField
          id="password" label="Password" value={form.password}
          onChange={update('password')} error={errors.password} showHints
        />
        <PasswordField
          id="confirmPassword" label="Confirm password" value={form.confirmPassword}
          onChange={update('confirmPassword')} error={errors.confirmPassword}
        />

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="auth-switch">Already have an account? <Link to="/login">Log in</Link></p>
    </AuthLayout>
  );
}
