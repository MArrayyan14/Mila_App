// US-1.6 view and edit profile, US-1.7 profile picture and counters, US-1.8 change password.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../components/Avatar.jsx';
import PasswordField from '../components/PasswordField.jsx';
import { api, ApiError } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { checkImageFile, uploadImage } from '../utils/cloudinary.js';
import { isValidContactNumber, isValidPassword } from '../utils/validation.js';

function ProfileForm() {
  const { user, refresh } = useAuth();
  const toast = useToast();

  const [fullName, setFullName] = useState(user.fullName);
  const [contactNumber, setContactNumber] = useState(user.contactNumber || '');
  const [pictureUrl, setPictureUrl] = useState(user.profilePicture || '');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Free the temporary preview link when it is replaced.
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const handleFile = (event) => {
    const chosen = event.target.files[0];
    if (!chosen) return;
    const problem = checkImageFile(chosen);
    if (problem) {
      setErrors((current) => ({ ...current, picture: problem }));
      event.target.value = '';
      return;
    }
    setErrors((current) => ({ ...current, picture: undefined }));
    setFile(chosen);
    setPreview(URL.createObjectURL(chosen));
  };

  const removePicture = () => {
    setFile(null);
    setPreview('');
    setPictureUrl('');
  };

  const handleSave = async (event) => {
    event.preventDefault();
    const found = {};
    if (!fullName.trim()) found.fullName = 'Enter your full name';
    if (contactNumber.trim() && !isValidContactNumber(contactNumber)) {
      found.contactNumber = 'Enter a valid phone number (digits, +, -, spaces)';
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      // 1. Upload a newly chosen picture to Cloudinary. 2. Save the link in our database.
      const url = file ? await uploadImage(file) : pictureUrl;
      await api.put('/users/me', { fullName, contactNumber, profilePicture: url });
      await refresh();
      setPictureUrl(url);
      setFile(null);
      setPreview('');
      toast('Profile saved.');
    } catch (err) {
      if (err instanceof ApiError && err.data.errors) {
        setErrors(err.data.errors);
      } else {
        toast(err.message, 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card" onSubmit={handleSave} noValidate>
      <h2>Your details</h2>

      <div className="picture-row">
        <Avatar name={fullName || user.fullName} src={preview || pictureUrl} size={84} />
        <div>
          <label className="btn btn-ghost btn-small" htmlFor="picture">Choose a picture</label>
          <input id="picture" className="visually-hidden" type="file" accept="image/jpeg,image/png" onChange={handleFile} />
          {(preview || pictureUrl) && (
            <button type="button" className="btn-link remove-picture" onClick={removePicture}>Remove</button>
          )}
          <p className="field-hint">JPEG or PNG, up to 5 MB.</p>
          {errors.picture && <p className="field-error" role="alert">{errors.picture}</p>}
          {errors.profilePicture && <p className="field-error" role="alert">{errors.profilePicture}</p>}
        </div>
      </div>

      <div className="field">
        <label htmlFor="fullName">Full name</label>
        <input id="fullName" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        {errors.fullName && <p className="field-error" role="alert">{errors.fullName}</p>}
      </div>

      <div className="field">
        <label htmlFor="contactNumber">Contact number</label>
        <input
          id="contactNumber" type="tel" value={contactNumber} placeholder="03001234567"
          onChange={(e) => setContactNumber(e.target.value)}
        />
        {errors.contactNumber && <p className="field-error" role="alert">{errors.contactNumber}</p>}
      </div>

      <div className="field">
        <label htmlFor="universityEmail">University email</label>
        <input id="universityEmail" type="email" value={user.universityEmail} readOnly disabled />
        <p className="field-hint">Your email cannot be changed.</p>
      </div>

      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? 'Saving…' : 'Save changes'}
      </button>
    </form>
  );
}

function ChangePasswordForm() {
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const found = {};
    if (!currentPassword) found.currentPassword = 'Enter your current password';
    if (!isValidPassword(newPassword)) {
      found.newPassword = 'Password must be at least 8 characters and include a letter and a number';
    } else if (newPassword !== confirmPassword) {
      found.confirmPassword = 'Passwords do not match';
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      await api.put('/users/me/password', { currentPassword, newPassword, confirmPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast('Password changed.');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setErrors({ currentPassword: 'Your current password is incorrect' });
      } else if (err instanceof ApiError && err.data.errors) {
        setErrors(err.data.errors);
      } else {
        toast(err.message, 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card" onSubmit={handleSubmit} noValidate>
      <h2>Change password</h2>
      <PasswordField
        id="currentPassword" label="Current password" value={currentPassword}
        onChange={setCurrentPassword} error={errors.currentPassword} autoComplete="current-password"
      />
      <PasswordField
        id="newPassword" label="New password" value={newPassword}
        onChange={setNewPassword} error={errors.newPassword} showHints
      />
      <PasswordField
        id="confirmNewPassword" label="Confirm new password" value={confirmPassword}
        onChange={setConfirmPassword} error={errors.confirmPassword}
      />
      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? 'Saving…' : 'Change password'}
      </button>
    </form>
  );
}

export default function Profile() {
  const { user } = useAuth();

  return (
    <>
      <div className="page-header profile-header">
        <Avatar name={user.fullName} src={user.profilePicture} size={64} />
        <div>
          <h1>{user.fullName}</h1>
          <p className="muted">{user.universityEmail} <span className="role-badge">{user.role}</span></p>
        </div>
      </div>

      <div className="counter-grid">
        <Link to="/my-listings" className="counter">
          <span className="counter-number">{user.listingCount}</span>
          <span>My Listings</span>
        </Link>
        <Link to="/my-claims" className="counter">
          <span className="counter-number">{user.claimCount}</span>
          <span>My Claims</span>
        </Link>
      </div>

      <div className="profile-grid">
        {/* key makes the form restart with fresh values after the profile reloads */}
        <ProfileForm key={user.userId} />
        <ChangePasswordForm />
      </div>
    </>
  );
}
