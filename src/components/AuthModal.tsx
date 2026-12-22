import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Lock,
  Mail,
  User as UserIcon,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { recordSignupAbandoned } from '../services/signupEventsService';
import {
  type AccountType,
  COMMON_CERTIFICATIONS,
  type SignupEventMethod,
  type SignupEventStep,
  VALIDATION_LIMITS,
} from '../types/repair';

const STEP_RANK: Record<SignupEventStep, number> = {
  opened_signup: 0,
  selected_role: 1,
  filled_username: 2,
  filled_email: 3,
  google_popup: 4,
  submitted: 5,
  completed: 6,
};

function sanitizeAuthStopReason(raw: string): string {
  if (raw.includes('popup-closed-by-user')) return 'Closed Google sign-up popup';
  if (raw.includes('cancelled-popup-request')) return 'Cancelled Google sign-up popup';
  if (raw.includes('email-already-in-use')) return 'Email already in use';
  if (raw.includes('weak-password')) return 'Password too weak';
  if (raw.includes('invalid-email')) return 'Invalid email format';
  if (raw.includes('operation-not-allowed')) return 'Email sign-up disabled';
  if (raw.includes('network-request-failed')) return 'Network error';
  return raw.slice(0, 140);
}

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onOpenLegalPage?: (page: 'terms' | 'privacy') => void;
}

type AuthMode = 'signin' | 'signup' | 'reset';

export function AuthModal({ open, onClose, onOpenLegalPage }: AuthModalProps) {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, sendResetEmail } = useAuth();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('DIYer');
  const [hasCertification, setHasCertification] = useState(false);
  const [selectedCerts, setSelectedCerts] = useState<string[]>([]);
  const [customCert, setCustomCert] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const signupActiveRef = useRef(false);
  const signupCompletedRef = useRef(false);
  const abandonedSentRef = useRef(false);
  const highestStepRef = useRef<SignupEventStep>('opened_signup');
  const methodRef = useRef<SignupEventMethod>('unknown');
  const snapshotRef = useRef({
    username: '',
    accountType: 'DIYer' as AccountType,
    hasCertification: false,
  });

  useEffect(() => {
    snapshotRef.current = {
      username,
      accountType,
      hasCertification,
    };
  }, [username, accountType, hasCertification]);

  const markStep = useCallback((step: SignupEventStep, method?: SignupEventMethod) => {
    if (method) methodRef.current = method;
    if (STEP_RANK[step] > STEP_RANK[highestStepRef.current]) {
      highestStepRef.current = step;
    }
  }, []);

  const resetAttemptTracking = useCallback(() => {
    signupActiveRef.current = mode === 'signup';
    signupCompletedRef.current = false;
    abandonedSentRef.current = false;
    highestStepRef.current = 'opened_signup';
    methodRef.current = 'unknown';
  }, [mode]);

  const emitAbandoned = useCallback((reason: string, force = false) => {
    if (!signupActiveRef.current || signupCompletedRef.current) return;
    if (!force && abandonedSentRef.current) return;
    abandonedSentRef.current = true;
    const snap = snapshotRef.current;
    void recordSignupAbandoned({
      displayName: snap.username,
      method: methodRef.current,
      accountType: snap.accountType,
      hasCertification: snap.hasCertification,
      stepReached: highestStepRef.current,
      stopReason: sanitizeAuthStopReason(reason),
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    if (mode === 'signup') {
      signupActiveRef.current = true;
      signupCompletedRef.current = false;
      abandonedSentRef.current = false;
      highestStepRef.current = 'opened_signup';
      methodRef.current = 'unknown';
    }
  }, [open, mode]);

  useEffect(() => {
    if (!open) return;
    const handlePageHide = () => {
      if (mode === 'signup') {
        emitAbandoned('Closed tab or navigated away');
      }
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [open, mode, emitAbandoned]);

  function handleCloseModal() {
    if (mode === 'signup') {
      emitAbandoned('Closed signup dialog');
    }
    resetAttemptTracking();
    onClose();
  }

  function handleSwitchMode(nextMode: AuthMode) {
    if (mode === 'signup' && nextMode !== 'signup') {
      emitAbandoned(
        nextMode === 'signin' ? 'Switched from signup to Sign In' : 'Switched to Forgot Password',
      );
      signupActiveRef.current = false;
    }
    if (nextMode === 'signup') {
      signupActiveRef.current = true;
      signupCompletedRef.current = false;
      abandonedSentRef.current = false;
      highestStepRef.current = 'opened_signup';
      methodRef.current = 'unknown';
    }
    setMode(nextMode);
    setError(null);
    setInfo(null);
  }

  if (!open) return null;

  function buildCertificationString(): string {
    if (!hasCertification) return '';
    const items = [...selectedCerts];
    const trimmedCustom = customCert.trim();
    if (trimmedCustom && !items.includes(trimmedCustom)) {
      items.push(trimmedCustom);
    }
    return items.join(', ').slice(0, VALIDATION_LIMITS.certificationMax);
  }

  function toggleCert(cert: string) {
    setSelectedCerts((prev) =>
      prev.includes(cert) ? prev.filter((c) => c !== cert) : [...prev, cert],
    );
  }

  async function handleGoogle() {
    setError(null);
    setInfo(null);
    const certText = buildCertificationString();
    if (mode === 'signup' && hasCertification && !certText) {
      setError('Select or enter at least one certification, or choose "No certification".');
      return;
    }
    if (mode === 'signup') {
      markStep('google_popup', 'google');
    }
    setBusy(true);
    try {
      await signInWithGoogle(
        mode === 'signup' ? { accountType, certification: certText } : undefined,
      );
      signupCompletedRef.current = true;
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      if (mode === 'signup') {
        emitAbandoned(msg, true);
      }
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password);
        onClose();
      } else if (mode === 'signup') {
        markStep('submitted', 'email');
        if (username.trim().length < 2) {
          throw new Error('Choose a username of at least 2 characters.');
        }
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        const certText = buildCertificationString();
        if (hasCertification && !certText) {
          throw new Error(
            'Select or enter at least one certification, or choose "No certification".',
          );
        }
        await signUpWithEmail(email, password, username, {
          accountType,
          certification: certText,
        });
        signupCompletedRef.current = true;
        onClose();
      } else {
        await sendResetEmail(email);
        setInfo('Password reset link sent to your email.');
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Authentication failed.';
      if (mode === 'signup') {
        emitAbandoned(raw, true);
      }
      if (raw.includes('auth/operation-not-allowed')) {
        setError(
          'Email/Password sign-in is not enabled yet in Firebase Console. Enable it under Authentication -> Sign-in method -> Email/Password, or use Google Sign-In below.',
        );
      } else if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
        setError('Invalid email or password.');
      } else if (raw.includes('auth/email-already-in-use')) {
        setError('An account with that email already exists. Try signing in instead.');
      } else {
        setError(raw);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to WrenchItGuide"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-[#131720] border border-white/10 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-white">
              {mode === 'signin' ? (
                <>
                  Sign in to Wrench<span className="text-red-500">It</span>Guide
                </>
              ) : mode === 'signup' ? (
                'Create your shop account'
              ) : (
                'Reset password'
              )}
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Save cars to My Garage, post repair guides, and rate fixes.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Close sign in dialog"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#0B0D10] rounded-xl border border-white/10">
          <button
            type="button"
            onClick={() => handleSwitchMode('signin')}
            className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors ${
              mode === 'signin'
                ? 'bg-[#1D2330] text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('signup')}
            className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors ${
              mode === 'signup'
                ? 'bg-[#1D2330] text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {info && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
            <span>{info}</span>
          </div>
        )}

        {/* Experience & Certification Prompts (Signup only, applies to both Google & Email) */}
        {mode === 'signup' && (
          <div className="space-y-4 p-4 rounded-xl bg-[#0B0D10] border border-white/10">
            <div className="space-y-2">
              <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-[#F97316]" />
                Are you an actual mechanic or a DIYer?
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAccountType('DIYer');
                    markStep('selected_role');
                  }}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors ${
                    accountType === 'DIYer'
                      ? 'bg-[#F97316]/15 border-[#F97316] text-white'
                      : 'bg-[#131720] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-semibold">DIYer</div>
                  <div className="text-[11px] text-slate-400">Owner / weekend wrench</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountType('Mechanic');
                    markStep('selected_role');
                  }}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors ${
                    accountType === 'Mechanic'
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : 'bg-[#131720] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-semibold">Actual Mechanic</div>
                  <div className="text-[11px] text-slate-400">Shop / pro technician</div>
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-white/10">
              <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-blue-400" />
                Do you have any certifications?
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setHasCertification(false)}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium transition-colors ${
                    !hasCertification
                      ? 'bg-[#1D2432] border-white/30 text-white'
                      : 'bg-[#131720] border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  No certification
                </button>
                <button
                  type="button"
                  onClick={() => setHasCertification(true)}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium transition-colors ${
                    hasCertification
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : 'bg-[#131720] border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  Yes, I&apos;m certified
                </button>
              </div>

              {hasCertification && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {COMMON_CERTIFICATIONS.map((cert) => {
                      const active = selectedCerts.includes(cert);
                      return (
                        <button
                          key={cert}
                          type="button"
                          onClick={() => toggleCert(cert)}
                          className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-medium transition-colors ${
                            active
                              ? 'bg-blue-600 border-blue-500 text-white'
                              : 'bg-[#131720] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {cert}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.certificationMax}
                    value={customCert}
                    onChange={(e) => setCustomCert(e.target.value)}
                    placeholder="Other or specific certs (e.g. ASE L1, Red Seal, EPA 609)"
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#131720] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogle}
          disabled={busy}
          className="w-full min-h-[48px] flex items-center justify-center gap-3 rounded-xl bg-white text-slate-950 font-semibold text-sm hover:bg-slate-100 transition-colors disabled:opacity-50"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"
            />
            <path
              fill="#4285F4"
              d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
            />
            <path
              fill="#FBBC05"
              d="M5.3 14.8c-.2-.8-.4-1.8-.4-2.8s.1-2 .4-2.8L1.6 6.4C.6 8.3 0 10.1 0 12s.6 3.7 1.6 5.6l3.7-2.8z"
            />
            <path
              fill="#34A853"
              d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 20.4 7.4 23 12 23z"
            />
          </svg>
          {mode === 'signup' ? 'Sign up for WrenchItGuide with Google' : 'Continue to WrenchItGuide with Google'}
        </button>

        <div className="flex items-center gap-3 text-xs text-slate-500">
          <div className="h-px flex-1 bg-white/10" />
          <span>or use email</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Username</span>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (e.target.value.trim().length > 0) {
                      markStep('filled_username', 'email');
                    }
                  }}
                  placeholder="e.g. GarageWrench99"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            </label>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Email</span>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (mode === 'signup' && e.target.value.trim().length > 0) {
                    markStep('filled_email', 'email');
                  }
                }}
                placeholder="you@example.com"
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
          </label>

          {mode !== 'reset' && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Password</span>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            </label>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition-colors disabled:opacity-50"
          >
            {busy
              ? 'Working...'
              : mode === 'signin'
                ? 'Sign In'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Send Reset Link'}
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 pt-1">
          {mode !== 'reset' ? (
            <button
              type="button"
              onClick={() => handleSwitchMode('reset')}
              className="hover:text-white transition-colors"
            >
              Forgot password?
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSwitchMode('signin')}
              className="hover:text-white transition-colors"
            >
              Back to sign in
            </button>
          )}
          <span className="text-slate-500">Email verification protects posts</span>
        </div>

        <p className="text-[11px] text-center text-slate-500 pt-2 border-t border-white/10 leading-relaxed">
          By continuing, you agree to our{' '}
          <a
            href="/terms"
            onClick={(e) => {
              if (
                onOpenLegalPage &&
                !e.metaKey &&
                !e.ctrlKey &&
                !e.shiftKey &&
                !e.altKey &&
                e.button === 0
              ) {
                e.preventDefault();
                onOpenLegalPage('terms');
              }
            }}
            className="text-slate-300 hover:text-white underline underline-offset-2"
          >
            Terms of Service
          </a>{' '}
          and{' '}
          <a
            href="/privacy"
            onClick={(e) => {
              if (
                onOpenLegalPage &&
                !e.metaKey &&
                !e.ctrlKey &&
                !e.shiftKey &&
                !e.altKey &&
                e.button === 0
              ) {
                e.preventDefault();
                onOpenLegalPage('privacy');
              }
            }}
            className="text-slate-300 hover:text-white underline underline-offset-2"
          >
            Privacy Policy
          </a>
          .
        </p>
      </div>
    </div>
  );
}
