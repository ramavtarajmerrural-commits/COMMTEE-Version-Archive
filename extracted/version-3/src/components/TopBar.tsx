import React from 'react';
import { Menu, Zap, ChevronDown, Lock, LogIn, LogOut, Shield } from 'lucide-react';
import { useCommtee } from '../context/CommteeContext';
import { useAuth } from '../context/AuthContext';
import { usePermissions } from '../hooks/usePermissions';
import { PermissionGuard } from './PermissionGuard';
import { ROLE_DISPLAY_META } from '../config/rolePermissions';
import { t } from '../utils/format';

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

const VIEW_LABELS: Record<string, { en: string; hi: string }> = {
  dashboard: { en: 'Executive Dashboard', hi: 'कार्यकारी डैशबोर्ड' },
  'quick-pay': { en: 'Quick Pay Installments', hi: 'त्वरित किश्त भुगतान' },
  'create-group': { en: 'Group Scheme Creation', hi: 'नया समूह सृजन' },
  'dual-approval': { en: 'Dual-Approval Desk', hi: 'दोहरी स्वीकृति डेस्क' },
  passbook: { en: 'Digital Passbook & Ledger', hi: 'डिजिटल पासबुक और लेजर' },
  'calculation-engines': { en: 'Actuarial Calculation Engines', hi: 'वित्तीय गणना इंजन' },
  'member-space': { en: 'Member Personal Passbook', hi: 'सदस्य पासबुक' },
  'master-panel': { en: 'Master Creator Panel', hi: 'मास्टर क्रिएटर पैनल' },
};

export const TopBar: React.FC<TopBarProps> = ({ onOpenMobileMenu }) => {
  const { state, setActiveGroupId, setLanguage, setNotation, setActiveView } = useCommtee();
  const { user, profile, signingIn, signInWithGoogle, signOut } = useAuth();
  const { effectiveRole, accessibleGroupIds, hasPermission } = usePermissions();
  const { language, notation, groups, activeGroupId, activeView, maintenanceMode } = state;

  // Users may only switch between committee groups where they hold an active membership
  const authorizedGroups = groups.filter((g) => accessibleGroupIds.includes(g.id));
  const activeGroup =
    authorizedGroups.find((g) => g.id === activeGroupId) ?? authorizedGroups[0] ?? null;
  const currentViewLabel = VIEW_LABELS[activeView]?.[language] ?? 'Executive Dashboard';
  const roleMeta = ROLE_DISPLAY_META[effectiveRole];
  const isPlatformOnly = effectiveRole === 'master_creator' && authorizedGroups.length === 0;

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E2E8F0] px-4 lg:px-8 flex items-center justify-between gap-3">
      {/* Left: Mobile Trigger + Context Breadcrumb & Authorized Committee Selector */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-[#0B192C] rounded"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="hidden sm:flex items-center gap-2 text-sm min-w-0">
          <span className="text-slate-500 whitespace-nowrap">Commtee</span>
          <span className="text-slate-300" aria-hidden="true">/</span>
          <span className="font-display font-semibold text-[#0B192C] truncate">{currentViewLabel}</span>
        </div>

        <div className="hidden md:block h-4 w-px bg-slate-200 mx-0.5" />

        {/* Authorized Committee Selector */}
        {authorizedGroups.length > 0 ? (
          <div className="relative flex items-center min-w-0 max-w-[200px] lg:max-w-[250px]">
            <select
              value={activeGroup?.id ?? ''}
              onChange={(e) => setActiveGroupId(e.target.value)}
              aria-label="Select authorized committee"
              className="appearance-none w-full bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#CBD5E1] rounded pl-3 pr-8 py-1.5 text-xs font-medium text-[#0B192C] truncate focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
            >
              {authorizedGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {language === 'hi' ? g.nameHi : g.name} ({g.code})
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 pointer-events-none" />
          </div>
        ) : (
          <div className="hidden sm:flex items-center px-2.5 py-1.5 text-xs font-mono text-slate-500 bg-[#F8FAFC] border border-[#E2E8F0] rounded whitespace-nowrap">
            {isPlatformOnly ? 'Platform Scope (No Group Admin Role)' : 'No Authorized Group'}
          </div>
        )}

        {/* Active Role Indicator */}
        <div
          className={`hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-semibold whitespace-nowrap shrink-0 ${roleMeta.accentClass}`}
          title={`Role: ${roleMeta.label} (${roleMeta.scope})${activeGroup ? ` · Group: ${activeGroup.name}` : ''}`}
        >
          <Shield className="w-3 h-3 shrink-0" />
          <span>{roleMeta.shortLabel}</span>
        </div>
      </div>

      {/* Right: Notation, Dual Language EN/HI, Quick Pay, Auth Controls */}
      <div className="flex items-center gap-2 shrink-0">
        {maintenanceMode && (
          <button
            onClick={() =>
              hasPermission('platform.master_panel.access') && setActiveView('master-panel')
            }
            className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-[#D97706] hover:underline whitespace-nowrap shrink-0"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Read-Only Lock</span>
          </button>
        )}

        {/* Notation Switch */}
        <div
          className="hidden 2xl:flex items-center bg-[#F1F5F9] p-0.5 rounded border border-[#E2E8F0]"
          role="group"
          aria-label="Number notation"
        >
          <button
            onClick={() => setNotation('indian')}
            className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              notation === 'indian' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            ₹ Lakhs
          </button>
          <button
            onClick={() => setNotation('standard')}
            className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              notation === 'standard' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            Standard
          </button>
        </div>

        {/* Dual-Language EN / HI Switch */}
        <div
          className="flex items-center bg-[#F1F5F9] p-0.5 rounded border border-[#E2E8F0]"
          role="group"
          aria-label="Language switch"
        >
          <button
            onClick={() => setLanguage('en')}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
              language === 'en' ? 'bg-[#0B192C] text-white' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            EN
          </button>
          <button
            onClick={() => setLanguage('hi')}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
              language === 'hi' ? 'bg-[#0B192C] text-white' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            हिन्दी
          </button>
        </div>

        {/* Quick Pay Action (Permission Gated) */}
        <PermissionGuard anyOf={['installment.submit', 'installment.verify']}>
          <button
            onClick={() => setActiveView('quick-pay')}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0B192C] hover:bg-[#1E3E62] text-white text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0"
          >
            <Zap className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">{t('quickPayBtn', language)}</span>
          </button>
        </PermissionGuard>

        {/* Firebase Auth Control */}
        {user ? (
          <div className="flex items-center gap-2 pl-2 border-l border-[#E2E8F0]">
            <div className="hidden xl:block text-right leading-tight max-w-[140px]">
              <div className="text-xs font-semibold text-[#0B192C] truncate">
                {user.displayName || user.email}
              </div>
              <div className="text-[10px] text-slate-500 font-mono truncate">
                Auth: {profile?.globalRole ?? 'member'}
              </div>
            </div>
            <button
              onClick={signOut}
              title="Sign out"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#CBD5E1] hover:bg-slate-50 rounded whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Sign Out</span>
            </button>
          </div>
        ) : (
          <button
            onClick={signInWithGoogle}
            disabled={signingIn}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0B192C] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded transition-colors whitespace-nowrap shrink-0"
          >
            <LogIn className="w-3.5 h-3.5 text-[#1E3E62]" />
            <span>{signingIn ? 'Signing in...' : 'Sign In'}</span>
          </button>
        )}
      </div>
    </header>
  );
};
