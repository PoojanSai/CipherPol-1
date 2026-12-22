import { useState } from 'react';
import {
  Archive,
  KeyRound,
  LogOut,
  Mail,
  ShieldAlert,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { UserAccount } from '../types/verification';

interface SettingsPageProps {
  user: UserAccount | null;
  savedReportsCount: number;
  onGoToLogin: () => void;
  onGoToArchive: () => void;
  onSignOut: () => void;
  onDeleteAccount: () => Promise<void>;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function SettingsPage({
  user,
  savedReportsCount,
  onGoToLogin,
  onGoToArchive,
  onSignOut,
  onDeleteAccount,
  onNotify,
}: SettingsPageProps) {
  const [resetBusy, setResetBusy] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  if (!user) {
    return (
      <div className="bg-radar-grid min-h-[calc(100vh-4rem)] py-16">
        <div className="mx-auto max-w-lg px-4 text-center sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
            <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-100 bg-indigo-50 text-indigo-600">
              <UserCheck className="h-6 w-6" />
            </span>
            <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
              Sign in to manage account settings
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Guest mode stores analyses locally in your browser. Sign in to sync your private
              verification archive and manage account preferences.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={onGoToLogin}
                className="gradient-brand-btn rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
              >
                Go to Sign In
              </button>
              <button
                type="button"
                onClick={onGoToArchive}
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                View Archive
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isGoogleAccount = user.providerId === 'google.com' || !user.providerId;

  const handlePasswordReset = async () => {
    setResetBusy(true);
    try {
      await sendPasswordResetEmail(auth, user.email);
      onNotify('success', `Password reset email requested for ${user.email}.`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not send password reset email. Please try again.';
      onNotify(
        'info',
        isGoogleAccount
          ? 'Your account signs in with Google. Manage your password directly in your Google Account settings.'
          : msg
      );
    } finally {
      setResetBusy(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    setDeleteBusy(true);
    try {
      await onDeleteAccount();
      setDeleteDialogOpen(false);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="bg-radar-grid min-h-[calc(100vh-4rem)] py-12 sm:py-16">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 space-y-6">
        <div>
          <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
            Account &amp; Privacy
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900">
            Account Settings
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Manage your profile information, private report archive, sign-in security, and data
            deletion controls.
          </p>
        </div>

        {/* Profile Information */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs">
          <h2 className="font-display text-base font-bold text-slate-900">Profile Information</h2>
          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
            {user.photoUrl ? (
              <img
                src={user.photoUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-2xl border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 font-display text-xl font-bold text-indigo-700">
                {user.name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-display text-lg font-bold text-slate-900">{user.name}</p>
              <p className="flex items-center gap-1.5 text-sm text-slate-600">
                <Mail className="h-4 w-4 text-slate-400" />
                <span className="truncate">{user.email}</span>
              </p>
              <p className="font-mono text-xs text-slate-500">
                Provider: {isGoogleAccount ? 'Google Sign-In' : user.providerId} · Account ID:{' '}
                {user.id.slice(0, 10)}…
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-slate-700">
              <Archive className="h-4 w-4 text-indigo-600" />
              <span>
                <strong>{savedReportsCount}</strong> report(s) available in your Verification
                Archive.
              </span>
            </div>
            <button
              type="button"
              onClick={onGoToArchive}
              className="font-semibold text-indigo-600 hover:underline"
            >
              Open Archive →
            </button>
          </div>
        </section>

        {/* Security & Password */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50 text-indigo-600">
              <KeyRound className="h-4 w-4" />
            </span>
            <div className="flex-1">
              <h2 className="font-display text-base font-bold text-slate-900">
                Password &amp; Session Management
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {isGoogleAccount
                  ? 'You are signed in with Google. Passwords and two-factor authentication are managed through your Google Account, or you can request a Firebase password reset link below if you also enabled email credentials.'
                  : 'Request a secure password reset link sent directly to your verified email address.'}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handlePasswordReset()}
                  disabled={resetBusy}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                >
                  {resetBusy ? 'Sending...' : 'Send Password Reset Email'}
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Danger Zone: Account Deletion */}
        <section className="rounded-2xl border border-red-200 bg-red-50/50 p-6">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-red-200 bg-white text-red-600">
              <ShieldAlert className="h-4 w-4" />
            </span>
            <div className="flex-1">
              <h2 className="font-display text-base font-bold text-red-900">
                Delete Account &amp; Private Data
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-red-800/90">
                Permanently removes your private Firestore verification archive, profile record, and
                Firebase Authentication account. This action cannot be undone.
              </p>
              <button
                type="button"
                onClick={() => setDeleteDialogOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete My Account
              </button>
            </div>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Permanently delete your account?"
        description="This deletes all saved verification reports in your private cloud archive, your profile record, and your sign-in account. You may be asked to sign in again if your session is old."
        confirmLabel="Delete Account Permanently"
        requireTypedText="DELETE"
        busy={deleteBusy}
        onConfirm={() => void handleConfirmDeleteAccount()}
        onCancel={() => setDeleteDialogOpen(false)}
      />
    </div>
  );
}
