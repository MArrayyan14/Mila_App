// US-1.5 (part 2): choose a new password using the one-hour, single-use link.
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import PasswordField from '../components/PasswordField.jsx';
import { api, ApiError } from '../api.js';
import { useToast } from '../context/ToastContext.jsx';
import { isValidPassword } from '../utils/validation.js';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const navigate = useNavigate();
  const toast = useToast();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [linkProblem, setLinkProblem] = useState(!token);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const found = {};
    if (!isValidPassword(newPassword)) {
      found.newPassword = 'Password must be at least 8 characters and include a letter and a number';
    } else if (newPassword !== confirmPassword) {
      found.confirmPassword = 'Passwords do not match';
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword, confirmPassword });
      toast('Password updated. Log in with your new password.');
      navigate('/login', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 400 && err.data.errors) {
        setErrors(err.data.errors);
      } else if (err instanceof ApiError && err.status === 400) {
        setLinkProblem(true);
      } else {
        setErrors({ newPassword: err.message });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (linkProblem) {
    return (
      <AuthLayout title="This link no longer works">
        <div className="alert alert-error" role="alert">
          The reset link is invalid, already used or expired.
        </div>
        <Link className="btn btn-primary btn-block" to="/forgot-password">Get a new reset link</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Choose a new password">
      <form onSubmit={handleSubmit} noValidate>
        <PasswordField
          id="newPassword" label="New password" value={newPassword}
          onChange={setNewPassword} error={errors.newPassword} showHints
        />
        <PasswordField
          id="confirmPassword" label="Confirm new password" value={confirmPassword}
          onChange={setConfirmPassword} error={errors.confirmPassword}
        />
        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Saving…' : 'Save new password'}
        </button>
      </form>
    </AuthLayout>
  );
}
