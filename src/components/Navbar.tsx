import { useState } from 'react';
import { Menu, Settings, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import type { UserAccount, VerificationScenario } from '../types/verification';

export type AppRoute =
  | { page: 'home' }
  | { page: 'analyze'; initialTab?: 'media' | 'text' | 'url'; scenario?: VerificationScenario }
  | { page: 'scenarios' }
  | { page: 'methodology' }
  | { page: 'about' }
  | { page: 'settings' }
  | { page: 'result'; reportId: string }
  | { page: 'history' }
  | { page: 'guides'; articleId?: string }
  | { page: 'login'; mode: 'login' | 'signup' };

interface NavbarProps {
  route: AppRoute;
  user: UserAccount | null;
  reportCount: number;
  onNavigate: (next: AppRoute) => void;
  onSignOut: () => void;
}

export function Navbar({
  route,
  user,
  reportCount,
  onNavigate,
  onSignOut,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (action: () => void) => {
    setMobileOpen(false);
    action();
  };

  const linkClass = (active: boolean) =>
    `whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${
      active ? 'text-indigo-600 font-semibold' : ''
    }`;

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav(() => onNavigate({ page: 'home' }))}
          className="inline-flex items-center whitespace-nowrap shrink-0 rounded-lg py-1 focus-visible:outline-2 focus-visible:outline-offset-2"
          aria-label="CipherPol Home"
        >
          <BrandLogo size="md" />
        </button>

        {/* Zone 2: Crisp Single-Line Nav Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onNavigate({ page: 'scenarios' })}
            className={linkClass(route.page === 'scenarios')}
          >
            Scenarios
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'history' })}
            className={linkClass(route.page === 'history' || route.page === 'result')}
          >
            Archive ({reportCount})
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'methodology' })}
            className={linkClass(route.page === 'methodology')}
          >
            Methodology
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'about' })}
            className={linkClass(route.page === 'about')}
          >
            About
          </button>
          {user ? (
            <button
              type="button"
              onClick={() => onNavigate({ page: 'settings' })}
              className={`inline-flex items-center gap-1.5 ${linkClass(route.page === 'settings')}`}
              title={`Account settings for ${user.email}`}
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{user.name.split(' ')[0]}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate({ page: 'login', mode: 'login' })}
              className={linkClass(route.page === 'login')}
            >
              Log In
            </button>
          )}
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Trigger */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleNav(() => onNavigate({ page: 'analyze' }))}
            className="gradient-brand-btn inline-flex items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold text-white transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            Start Analysis
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 lg:hidden hover:bg-slate-50"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Drawer */}
      {mobileOpen && (
        <div className="border-b border-slate-200 bg-white px-4 py-4 shadow-lg lg:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => handleNav(() => onNavigate({ page: 'analyze' }))}
              className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Analyze Content
            </button>
            <button
              type="button"
              onClick={() => handleNav(() => onNavigate({ page: 'scenarios' }))}
              className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Scenarios
            </button>
            <button
              type="button"
              onClick={() => handleNav(() => onNavigate({ page: 'history' }))}
              className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Verification Archive ({reportCount})
            </button>
            <button
              type="button"
              onClick={() => handleNav(() => onNavigate({ page: 'methodology' }))}
              className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Methodology
            </button>
            <button
              type="button"
              onClick={() => handleNav(() => onNavigate({ page: 'about' }))}
              className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              About Project
            </button>
            <button
              type="button"
              onClick={() => handleNav(() => onNavigate({ page: 'guides' }))}
              className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Guides
            </button>
            <div className="my-1 border-t border-slate-100" />
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => handleNav(() => onNavigate({ page: 'settings' }))}
                  className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  Account &amp; Settings ({user.name.split(' ')[0]})
                </button>
                <button
                  type="button"
                  onClick={() => handleNav(onSignOut)}
                  className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleNav(() => onNavigate({ page: 'login', mode: 'login' }))}
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-2.5 text-center text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => handleNav(() => onNavigate({ page: 'login', mode: 'signup' }))}
                  className="flex-1 rounded-lg bg-slate-900 px-3 py-2.5 text-center text-sm font-medium text-white hover:bg-slate-800"
                >
                  Sign Up
                </button>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
