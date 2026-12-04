import React from 'react';
import { Landmark, ShieldCheck, AlertCircle, LogIn, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const {
    user,
    authLoading,
    signingIn,
    authError,
    projectId,
    demoPreviewAllowed,
    signInWithGoogle,
    clearAuthError,
    enterDemoPreview,
  } = useAuth();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="bg-white border border-[#E2E8F0] rounded-lg px-6 py-5 text-center space-y-2 max-w-sm w-full">
          <div className="w-8 h-8 rounded bg-[#0B192C] flex items-center justify-center mx-auto">
            <Landmark className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="font-display font-semibold text-sm text-[#0B192C]">
            Verifying Firebase Session
          </div>
          <p className="text-xs text-slate-500">Connecting to project {projectId}...</p>
        </div>
      </div>
    );
  }

  if (user || demoPreviewAllowed) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="bg-white border border-[#CBD5E1] rounded-lg w-full max-w-md overflow-hidden">
        <div className="bg-[#0B192C] px-6 py-5 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-[#1E3E62] border border-white/15 flex items-center justify-center">
              <Landmark className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <div className="font-display font-bold tracking-tight text-base leading-none">COMMTEE</div>
              <div className="text-[11px] text-slate-300 mt-0.5">Institutional ROSCA &amp; Chit Fund Ledger</div>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <h1 className="font-display font-bold text-lg text-[#0B192C]">Sign in to COMMTEE</h1>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Authenticate with your Google account via Firebase Authentication (Project:{' '}
              <span className="font-mono text-[#0B192C]">{projectId}</span>). New accounts initialize with standard{' '}
              <span className="font-mono">member</span> privileges; admin and manager roles are assigned strictly via backend governance.
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded border border-rose-200 bg-rose-50 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1">
                <div>{authError}</div>
                <button onClick={clearAuthError} className="underline mt-1 text-[11px]">
                  Dismiss
                </button>
              </div>
            </div>
          )}

          <button
            onClick={signInWithGoogle}
            disabled={signingIn}
            className="w-full py-2.5 px-4 bg-[#0B192C] hover:bg-[#1E3E62] disabled:opacity-60 text-white text-xs font-semibold rounded flex items-center justify-center gap-2 transition-colors"
          >
            <LogIn className="w-4 h-4 text-emerald-400" />
            <span>{signingIn ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
          </button>

          <div className="pt-4 border-t border-[#E2E8F0] space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-[#1E3E62] shrink-0" />
              <span>Phase A Foundation · Local demo data remains isolated from Firestore</span>
            </div>
            <button
              onClick={enterDemoPreview}
              className="w-full py-2 px-4 text-xs font-medium text-[#0B192C] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#CBD5E1] rounded flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Inspect Local Demo Screens</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
