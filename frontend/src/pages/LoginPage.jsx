import { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import BrandMark from '../components/BrandMark.jsx';
import { useAuth } from '../auth/useAuth.js';

function getEmailError(email) {
  if (!email.trim()) return 'Enter your work email.';
  if (email.trim().length > 254) return 'Email address must be 254 characters or fewer.';
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Enter a valid email address.';
  return '';
}

function getPasswordError(password) {
  if (!password) return 'Enter your password.';
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (new TextEncoder().encode(password).length > 72) {
    return 'Password must not exceed 72 UTF-8 bytes.';
  }
  return '';
}

export default function LoginPage() {
  const { login, authMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setApiError('');

    const errors = {
      email: getEmailError(email),
      password: getPasswordError(password),
    };
    setFieldErrors(errors);
    if (errors.email || errors.password) return;

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      const destination = location.state?.from?.pathname || '/dashboard';
      navigate(destination, { replace: true });
    } catch (error) {
      setApiError(
        error.response?.data?.message ||
        'We could not reach MarketPulse. Check the API connection and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-screen">
      <section className="login-story">
        <div className="login-story-top">
          <BrandMark />
          <span className="login-edition">REVENUE INTELLIGENCE</span>
        </div>

        <div className="login-story-copy">
          <span className="eyebrow"><span className="eyebrow-line" /> A clearer signal for growth</span>
          <h1>See intent.<br />Find opportunity.<br /><span>Drive growth.</span></h1>
          <p>Know which accounts are moving, what matters to them, and where your team should focus next.</p>
        </div>

        <div className="signal-preview" aria-label="Illustrative intent signal preview">
          <div className="signal-preview-header">
            <div>
              <span className="preview-label">SIGNAL MOMENTUM</span>
              <strong>Intent is building</strong>
            </div>
            <span className="preview-live"><i /> SAMPLE</span>
          </div>
          <div className="preview-chart" aria-hidden="true">
            <span className="preview-grid-line line-one" />
            <span className="preview-grid-line line-two" />
            <span className="preview-grid-line line-three" />
            <svg viewBox="0 0 520 132" preserveAspectRatio="none">
              <defs>
                <linearGradient id="previewFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#52c9eb" stopOpacity=".25" />
                  <stop offset="100%" stopColor="#52c9eb" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0 104 C34 95 43 90 76 94 S125 76 151 82 S204 69 228 74 S273 59 301 64 S346 43 369 50 S417 28 442 39 S485 12 520 15 L520 132 L0 132Z" fill="url(#previewFill)" />
              <path d="M0 104 C34 95 43 90 76 94 S125 76 151 82 S204 69 228 74 S273 59 301 64 S346 43 369 50 S417 28 442 39 S485 12 520 15" fill="none" stroke="#61d6f2" strokeWidth="2.5" />
              <circle cx="442" cy="39" r="4" fill="#61d6f2" />
            </svg>
          </div>
          <div className="preview-footer">
            <span>ACCOUNT SIGNAL INDEX</span>
            <strong>+28.6% <small>over 12 weeks</small></strong>
          </div>
        </div>

        <div className="login-story-footer">
          <span><ShieldCheck size={15} /> Built for focused revenue teams</span>
          <span>MARKETPULSE · 01</span>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-panel-top">
          <span>Workspace access</span>
          <span className="secure-label"><LockKeyhole size={13} /> SECURE SIGN IN</span>
        </div>

        <div className="login-form-wrap">
          <div className="login-form-heading">
            <span className="form-kicker">WELCOME BACK</span>
            <h2>Sign in to MarketPulse</h2>
            <p>Use your internal workspace account to continue.</p>
          </div>

          {(authMessage || apiError) && (
            <div className="form-alert" role="alert">
              <span className="alert-indicator" />
              {apiError || authMessage}
            </div>
          )}

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <label className="field-label" htmlFor="email">Work email</label>
            <div className={`input-shell${fieldErrors.email ? ' input-invalid' : ''}`}>
              <Mail size={17} aria-hidden="true" />
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                placeholder="you@company.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setFieldErrors((current) => ({ ...current, email: '' }));
                  setApiError('');
                }}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'email-error' : undefined}
              />
            </div>
            {fieldErrors.email && <span className="field-error" id="email-error">{fieldErrors.email}</span>}

            <div className="password-label-row">
              <label className="field-label" htmlFor="password">Password</label>
            </div>
            <div className={`input-shell${fieldErrors.password ? ' input-invalid' : ''}`}>
              <LockKeyhole size={17} aria-hidden="true" />
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setFieldErrors((current) => ({ ...current, password: '' }));
                  setApiError('');
                }}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? 'password-error' : undefined}
              />
              <button
                className="password-visibility"
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {fieldErrors.password && <span className="field-error" id="password-error">{fieldErrors.password}</span>}

            <button className="sign-in-button" type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <span className="button-spinner" />
                  <span>Verifying access</span>
                </>
              ) : (
                <>
                  <span>Sign in to workspace</span>
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          <div className="login-security-note">
            <ShieldCheck size={16} />
            <p>Your credentials are sent to the configured MarketPulse API. This interface does not log the password or save it in browser storage.</p>
          </div>
        </div>

        <div className="login-panel-footer">
          <span>© MarketPulse · Revenue intelligence</span>
          <span>Internal access only</span>
        </div>
      </section>
    </main>
  );
}
