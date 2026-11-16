// Password input with a show/hide button and optional live rule hints.
// Hints turn green when a rule is met and red when it is not (once the user starts typing).
import { useState } from 'react';
import { passwordRules } from '../utils/validation.js';

export default function PasswordField({
  id, label, value, onChange, error, showHints = false, autoComplete = 'new-password',
}) {
  const [visible, setVisible] = useState(false);
  const typing = value.length > 0;

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password-wrap">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          aria-invalid={error ? 'true' : 'false'}
        />
        <button
          type="button"
          className="toggle-visibility"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>

      {showHints && (
        <ul className="hints">
          {passwordRules(value).map((rule) => (
            <li key={rule.id} className={!typing ? 'neutral' : rule.met ? 'met' : 'unmet'}>
              <span aria-hidden="true">{!typing ? '•' : rule.met ? '✓' : '✗'}</span> {rule.label}
            </li>
          ))}
        </ul>
      )}

      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
