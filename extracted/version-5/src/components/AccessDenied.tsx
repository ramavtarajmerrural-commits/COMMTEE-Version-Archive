import React from 'react';
import { ShieldAlert, ArrowLeft, Lock } from 'lucide-react';
import { useCommtee } from '../context/CommteeContext';
import { usePermissions } from '../hooks/usePermissions';
import { ROLE_DISPLAY_META } from '../config/rolePermissions';
import { NavView } from '../types';

interface AccessDeniedProps {
  title?: string;
  resourceLabel?: string;
  reason?: string;
  fallbackView?: NavView;
}

export const AccessDenied: React.FC<AccessDeniedProps> = ({
  title = 'Access Restricted',
  resourceLabel,
  reason,
  fallbackView,
}) => {
  const { state, setActiveView } = useCommtee();
  const { effectiveRole, activeMembership, defaultAuthorizedView } = usePermissions();

  const roleMeta = ROLE_DISPLAY_META[effectiveRole];
  const activeGroup = state.groups.find((g) => g.id === state.activeGroupId);
  const targetView = fallbackView ?? defaultAuthorizedView;

  return (
    <div className="min-h-[60vh] flex items-center justify-center py-10 px-4">
      <div className="bg-white border border-[#CBD5E1] rounded-lg max-w-lg w-full overflow-hidden">
        <div className="bg-[#0B192C] px-6 py-4 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-[#1E3E62] border border-white/15 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
            </div>
            <div>
              <div className="font-display font-bold text-sm leading-tight">{title}</div>
              {resourceLabel && (
                <div className="text-[11px] text-slate-300 mt-0.5">{resourceLabel}</div>
              )}
            </div>
          </div>
          <Lock className="w-4 h-4 text-slate-400 shrink-0" />
        </div>

        <div className="p-6 space-y-4 text-xs">
          <p className="text-sm text-slate-700 leading-relaxed">
            {reason ||
              'Your current role or group membership does not authorize access to this screen or action.'}
          </p>

          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded p-3.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Current Active Role</span>
              <span className="font-semibold text-[#0B192C]">{roleMeta.label}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Selected Committee</span>
              <span className="font-mono text-[#0B192C]">
                {activeMembership && activeGroup
                  ? `${activeGroup.name} (${activeGroup.code})`
                  : 'No active membership in selected group'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Enforcement Policy</span>
              <span className="font-mono text-slate-600">Fail-Closed RBAC Guard</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <span className="text-[11px] text-slate-500">
              Server-side Firestore &amp; Cloud Functions enforcement arrives in Phase D.
            </span>
            {effectiveRole !== 'unassigned' && (
              <button
                type="button"
                onClick={() => setActiveView(targetView)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Authorized View</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
