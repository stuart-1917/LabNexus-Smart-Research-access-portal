import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/portal';
import { canAccessRole } from '../utils/bookingRules';
import { getDefaultRouteForRole } from '../utils/authUtils';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { isAuthenticated, authStatus, user } = useAuth();
  const location = useLocation();

  if (authStatus === 'initializing') {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-[#00BFA6] animate-spin" aria-label="Verifying session" />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (allowedRoles && !canAccessRole(user.role, allowedRoles)) {
    const fallbackRoute = getDefaultRouteForRole(user.role);
    return (
      <div className="max-w-xl mx-auto px-5 py-20 text-center space-y-5">
        <div className="w-12 h-12 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6 text-amber-400" />
        </div>
        <h1 className="font-display text-2xl font-semibold text-[#F5F8FB]">
          Restricted access
        </h1>
        <p className="text-sm text-[#95A7B8] leading-relaxed">
          Your current role (<strong className="text-[#F5F8FB] capitalize">{user.role}</strong>) does
          not have permission to open this workspace.
        </p>
        <Link
          to={fallbackRoute}
          className="inline-flex items-center px-5 py-2.5 rounded-lg text-sm font-medium bg-[#00BFA6] text-[#051114] hover:bg-[#26D5BE] transition-colors"
        >
          Return to My Workspace
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
