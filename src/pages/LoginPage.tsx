import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock,
  Loader2,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useFirebaseAuth } from '../components/FirebaseProvider';
import type { UserAccount } from '../types/verification';
import { formatFirebaseAuthError } from '../utils/auth';

interface LoginPageProps {
  initialMode?: 'login' | 'signup';
  onAuthSuccess: (account: UserAccount) => void;
  onContinueAsGuest: () => void;
}

export function LoginPage({
  initialMode = 'login',
  onAuthSuccess,
  onContinueAsGuest,
}: LoginPageProps) {
  const { account, authReady, signInWithGoogle, signOutUser } = useFirebaseAuth();
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isSignup = initialMode === 'signup';

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const signedIn = await signInWithGoogle();
      onAuthSuccess(signedIn);
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await signOutUser();
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-[calc(100vh-4rem)] grid-cols-1 lg:grid-cols-2">
      {/* Left Brand Showcase Panel */}
      <div className="bg-radar-grid hero-light-wash flex flex-col justify-center border-b border-slate-200/80 px-6 py-16 sm:px-12 lg:border-b-0 lg:border-r lg:px-16 xl:px-24">
        <div className="mx-auto w-full max-w-md">
          <BrandLogo size="lg" />

          <h1 className="mt-8 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:leading-[1.12] [text-wrap:balance]">
            The platform that
            <span className="mt-1 block gradient-brand-text">verifies digital reality</span>
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Detect AI-generated manipulation and verify multimodal misinformation in seconds.
          </p>

          <ul className="mt-10 space-y-4">
            {[
              { icon: Clock, text: 'Multimodal results in seconds' },
              { icon: Lock, text: 'Private per-user history synced with Firebase' },
              { icon: Check, text: 'Live web search citations · Free to use' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.text} className="flex items-center gap-3.5 text-sm text-slate-700">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-indigo-100 bg-white text-indigo-600 shadow-2xs">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="font-medium">{item.text}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="flex items-center justify-center bg-[#F8FAFC] px-4 py-14 sm:px-8">
        <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-7 shadow-[0_18px_40px_-24px_rgba(15,23,42,0.12)] sm:p-9">
          {!authReady ? (
            <div className="flex flex-col items-center py-8 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              <p className="mt-3 text-sm text-slate-500">Checking session status...</p>
            </div>
          ) : account ? (
            <div className="space-y-6">
              <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/75 px-4 py-3 text-emerald-900">
                <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">Signed in to CipherPol</p>
                  <p className="truncate text-xs text-emerald-700">{account.email}</p>
                </div>
              </div>

              <div className="flex items-center gap-3.5">
                {account.photoUrl ? (
                  <img
                    src={account.photoUrl}
                    alt={account.name}
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 rounded-full border border-slate-200 object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 font-display text-lg font-bold text-indigo-700">
                    {account.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-bold text-slate-900">
                    {account.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    Your verification reports are synced to your private account.
                  </p>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => onAuthSuccess(account)}
                  className="gradient-brand-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white transition-all active:scale-[0.98]"
                >
                  Open Analyze Workspace
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSignOut()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                {isSignup ? 'Create Your Account' : 'Sign In to CipherPol'}
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">
                Use your Google account to securely sign in and sync your saved verification reports
                across sessions.
              </p>

              {errorMsg && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleGoogleSignIn()}
                className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-slate-800 shadow-xs transition-all hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                ) : (
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                )}
                <span>{submitting ? 'Signing in...' : 'Continue with Google'}</span>
              </button>

              <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
                <div className="h-px flex-1 bg-slate-200" />
                <span>or</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                onClick={onContinueAsGuest}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
              >
                Continue as Guest
                <ArrowRight className="h-4 w-4" />
              </button>

              <p className="mt-6 text-center text-xs leading-relaxed text-slate-500">
                Secured with Firebase Authentication. Your saved reports are private to your
                account.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
