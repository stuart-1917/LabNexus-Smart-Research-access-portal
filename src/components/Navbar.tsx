import { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, ChevronDown } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { canAccessRole } from '../utils/bookingRules';

interface NavbarProps {
  onOpenBookings?: () => void;
}

export function Navbar({ onOpenBookings }: NavbarProps) {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleLogout = async () => {
    setMenuOpen(false);
    setMobileOpen(false);
    await logout();
    navigate('/');
  };

  const navLinks = [
    { to: '/', label: 'Catalog', end: true, show: true },
    { to: '/my-bookings', label: 'My Bookings', end: false, show: isAuthenticated },
    {
      to: '/approvals',
      label: 'Approvals',
      end: false,
      show: canAccessRole(user?.role, ['faculty', 'admin']),
    },
    {
      to: '/admin',
      label: 'Admin',
      end: false,
      show: canAccessRole(user?.role, ['admin']),
    },
  ].filter((l) => l.show);

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#080C10]/95">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <Link
          to="/"
          className="font-display text-lg font-semibold tracking-tight text-[#F4F7FA] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00BFA6] rounded"
        >
          OptimusPrime
        </Link>

        {/* Zone 2: Clean single-line text nav links */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
          {navLinks.map((link) =>
            link.to === '/my-bookings' && onOpenBookings ? (
              <button
                key={link.to}
                type="button"
                onClick={onOpenBookings}
                className="text-sm font-medium whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 text-[#93A4B4] border-transparent hover:text-[#F4F7FA]"
              >
                {link.label}
              </button>
            ) : (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `text-sm font-medium whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                    isActive
                      ? 'text-[#F4F7FA] border-[#00BFA6]'
                      : 'text-[#93A4B4] border-transparent hover:text-[#F4F7FA]'
                  }`
                }
              >
                {link.label}
              </NavLink>
            )
          )}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {isAuthenticated && user ? (
            <div className="relative hidden md:block" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#F4F7FA] rounded-lg border border-[#233547] bg-[#101820] hover:border-[#0B6E7C] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00BFA6]"
              >
                <span className="max-w-[140px] truncate">{user.fullName}</span>
                <ChevronDown className="w-4 h-4 text-[#93A4B4]" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-xl border border-[#223446] bg-[#101820] shadow-xl p-2 z-50"
                >
                  <div className="px-3 py-2 border-b border-[#1C2B3A]">
                    <p className="text-sm font-medium text-[#F4F7FA] truncate">{user.fullName}</p>
                    <p className="text-xs text-[#93A4B4] capitalize mt-0.5">
                      {user.role} · {user.department}
                    </p>
                  </div>
                  <div className="py-1">
                    <Link
                      to="/my-bookings"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="block px-3 py-2 text-sm text-[#D1DCE6] hover:bg-[#162330] rounded-lg transition-colors"
                    >
                      My Bookings
                    </Link>
                    {canAccessRole(user.role, ['faculty', 'admin']) && (
                      <Link
                        to="/approvals"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="block px-3 py-2 text-sm text-[#D1DCE6] hover:bg-[#162330] rounded-lg transition-colors"
                      >
                        Faculty Approvals
                      </Link>
                    )}
                    {canAccessRole(user.role, ['admin']) && (
                      <Link
                        to="/admin"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="block px-3 py-2 text-sm text-[#D1DCE6] hover:bg-[#162330] rounded-lg transition-colors"
                      >
                        Admin Console
                      </Link>
                    )}
                  </div>
                  <div className="pt-1 border-t border-[#1C2B3A]">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-rose-300 hover:bg-rose-500/10 rounded-lg transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              className="hidden md:inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg bg-[#00BFA6] text-[#071217] hover:bg-[#26D5BE] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00BFA6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1014]"
            >
              Sign In
            </Link>
          )}

          {/* Mobile menu button */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[#223446] text-[#F4F7FA] hover:border-[#0B6E7C]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#1A2A3A] bg-[#0D151D] px-5 py-4 space-y-2">
          {navLinks.map((link) =>
            link.to === '/my-bookings' && onOpenBookings ? (
              <button
                key={link.to}
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenBookings();
                }}
                className="w-full text-left block px-3 py-2.5 rounded-lg text-sm font-medium text-[#D1DCE6] hover:bg-[#14202C]"
              >
                {link.label}
              </button>
            ) : (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block px-3 py-2.5 rounded-lg text-sm font-medium ${
                    isActive ? 'bg-[#132538] text-[#00BFA6]' : 'text-[#D1DCE6] hover:bg-[#14202C]'
                  }`
                }
              >
                {link.label}
              </NavLink>
            )
          )}
          <div className="pt-3 border-t border-[#1A2A3A]">
            {isAuthenticated && user ? (
              <div className="space-y-2">
                <div className="px-3 text-xs text-[#93A4B4]">
                  Signed in as <span className="text-[#F4F7FA] font-medium">{user.fullName}</span> ({user.role})
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-rose-300 hover:bg-rose-500/10"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="block text-center px-4 py-2.5 rounded-lg text-sm font-medium bg-[#00BFA6] text-[#071217]"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
