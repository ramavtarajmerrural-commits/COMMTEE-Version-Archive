import React, { useState, useEffect } from 'react';
import { CheckCircle2, AlertTriangle, X, Info } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CommteeProvider, useCommtee } from './context/CommteeContext';
import { RbacProvider } from './context/RbacContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PermissionGuard } from './components/PermissionGuard';
import { DemoRoleSwitcherBar } from './components/DemoRoleSwitcherBar';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { JoinByCodeModal } from './components/JoinByCodeModal';
import { ExecutiveDashboard } from './views/ExecutiveDashboard';
import { QuickPayView } from './views/QuickPayView';
import { CreateGroupView } from './views/CreateGroupView';
import { DualApprovalView } from './views/DualApprovalView';
import { DigitalPassbookView } from './views/DigitalPassbookView';
import { CalculationEnginesView } from './views/CalculationEnginesView';
import { MemberSpaceView } from './views/MemberSpaceView';
import { MasterCreatorView } from './views/MasterCreatorView';
import { NavView } from './types';

const VALID_NAV_VIEWS: readonly NavView[] = [
  'dashboard',
  'quick-pay',
  'create-group',
  'dual-approval',
  'passbook',
  'calculation-engines',
  'member-space',
  'master-panel',
];

function parseViewFromLocation(): NavView | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const queryView = params.get('view');
  if (queryView && VALID_NAV_VIEWS.includes(queryView as NavView)) {
    return queryView as NavView;
  }
  const hashView = window.location.hash.replace(/^#\/?/, '').trim();
  if (hashView && VALID_NAV_VIEWS.includes(hashView as NavView)) {
    return hashView as NavView;
  }
  return null;
}

const CommteeShell: React.FC = () => {
  const { state, toast, clearToast, setActiveView } = useCommtee();
  const { user, profileSyncNote, authError, clearAuthError } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);

  // Sync direct URL navigation (?view=... or #<view>) so restricted direct URLs hit PermissionGuard -> AccessDenied
  useEffect(() => {
    const syncFromUrl = () => {
      const requested = parseViewFromLocation();
      if (requested) {
        setActiveView(requested);
      }
    };
    syncFromUrl();
    window.addEventListener('hashchange', syncFromUrl);
    window.addEventListener('popstate', syncFromUrl);
    return () => {
      window.removeEventListener('hashchange', syncFromUrl);
      window.removeEventListener('popstate', syncFromUrl);
    };
  }, [setActiveView]);

  const renderView = () => {
    switch (state.activeView) {
      case 'dashboard':
        return (
          <PermissionGuard view="dashboard" mode="page" resourceLabel="Executive Admin Dashboard">
            <ExecutiveDashboard />
          </PermissionGuard>
        );
      case 'quick-pay':
        return (
          <PermissionGuard view="quick-pay" mode="page" resourceLabel="Quick Pay Installments">
            <QuickPayView />
          </PermissionGuard>
        );
      case 'create-group':
        return (
          <PermissionGuard view="create-group" mode="page" resourceLabel="Create Group & Calculation Engine">
            <CreateGroupView />
          </PermissionGuard>
        );
      case 'dual-approval':
        return (
          <PermissionGuard view="dual-approval" mode="page" resourceLabel="Dual-Approval Desk & Settlements">
            <DualApprovalView />
          </PermissionGuard>
        );
      case 'passbook':
        return (
          <PermissionGuard view="passbook" mode="page" resourceLabel="Digital Passbook & Ledger Register">
            <DigitalPassbookView />
          </PermissionGuard>
        );
      case 'calculation-engines':
        return (
          <PermissionGuard
            view="calculation-engines"
            mode="page"
            resourceLabel="Calculation Engines & Accounting Desk"
          >
            <CalculationEnginesView />
          </PermissionGuard>
        );
      case 'member-space':
        return (
          <PermissionGuard view="member-space" mode="page" resourceLabel="Member Dashboard & Personal Passbook">
            <MemberSpaceView />
          </PermissionGuard>
        );
      case 'master-panel':
        return (
          <PermissionGuard view="master-panel" mode="page" resourceLabel="Master Creator Panel">
            <MasterCreatorView />
          </PermissionGuard>
        );
      default:
        return (
          <PermissionGuard view="dashboard" mode="page" resourceLabel="Executive Admin Dashboard">
            <ExecutiveDashboard />
          </PermissionGuard>
        );
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onOpenJoinModal={() => setJoinModalOpen(true)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <DemoRoleSwitcherBar />
        <TopBar onOpenMobileMenu={() => setMobileOpen(true)} />

        {/* Transparent Preview Data & Auth Sync Notice */}
        <div className="bg-[#F1F5F9] border-b border-[#E2E8F0] px-4 sm:px-6 lg:px-8 py-2 text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Info className="w-3.5 h-3.5 text-[#1E3E62] shrink-0" />
            <span>
              <strong className="font-semibold text-[#0B192C]">Demo Preview Data:</strong> Ledger figures shown are isolated local sample records (not migrated to Firestore).
              {user && profileSyncNote ? ` · ${profileSyncNote}` : ''}
            </span>
          </div>
          {authError && (
            <div className="flex items-center gap-2 text-[#E11D48] font-medium">
              <span>{authError}</span>
              <button onClick={clearAuthError} className="underline">
                Dismiss
              </button>
            </div>
          )}
        </div>

        <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {renderView()}
        </main>
      </div>

      <JoinByCodeModal open={joinModalOpen} onClose={() => setJoinModalOpen(false)} />

      {/* Action Notification Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 max-w-md bg-[#0B192C] text-white border border-white/15 rounded-lg shadow-lg px-4 py-3 flex items-center gap-3 text-xs"
        >
          {toast.type === 'warning' || toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="leading-snug">{toast.message}</span>
          <button
            onClick={clearToast}
            className="text-slate-400 hover:text-white ml-1"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CommteeProvider>
          <RbacProvider>
            <ProtectedRoute>
              <CommteeShell />
            </ProtectedRoute>
          </RbacProvider>
        </CommteeProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
};

export default App;
