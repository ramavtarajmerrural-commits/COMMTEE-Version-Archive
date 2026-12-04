import React from 'react';
import {
  LayoutDashboard,
  CreditCard,
  PlusCircle,
  KeyRound,
  ShieldCheck,
  BookOpen,
  Calculator,
  UserSquare2,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Landmark,
  X,
} from 'lucide-react';
import { useCommtee } from '../context/CommteeContext';
import { usePermissions } from '../hooks/usePermissions';
import { ROLE_DISPLAY_META } from '../config/rolePermissions';
import { NavView } from '../types';
import { t } from '../utils/format';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenJoinModal: () => void;
}

interface NavItemConfig {
  id: NavView;
  labelKey: string;
  icon: React.FC<{ className?: string }>;
  count?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenJoinModal,
}) => {
  const { state, setActiveView } = useCommtee();
  const {
    canAccessScreen,
    hasPermission,
    effectiveRole,
    defaultAuthorizedView,
  } = usePermissions();
  const {
    language,
    activeView,
    pendingVerifications,
    withdrawalRequests,
    dueInstallments,
    dualApprovalRecords,
  } = state;

  const canApproveDual = hasPermission('withdrawal.approve');
  const pendingDualCount = canApproveDual
    ? withdrawalRequests.filter((w) => w.status === 'Awaiting Dual-Sign').length +
      dualApprovalRecords.filter(
        (r) =>
          !r.linkedEntityId &&
          (r.requestStatus === 'pending' || r.requestStatus === 'first_approval_received')
      ).length +
      pendingVerifications.filter((v) => v.status === 'Pending').length
    : pendingVerifications.filter((v) => v.status === 'Pending').length;

  const activeDueCount = dueInstallments.filter((d) => d.status !== 'Paid').length;
  const canRequestJoining = hasPermission('member.joining.request');

  const sections: { titleKey: string; items: NavItemConfig[] }[] = [
    {
      titleKey: 'overview',
      items: [
        { id: 'dashboard', labelKey: 'dashboard', icon: LayoutDashboard },
        { id: 'quick-pay', labelKey: 'quickPay', icon: CreditCard, count: activeDueCount },
      ],
    },
    {
      titleKey: 'committeeOps',
      items: [
        { id: 'create-group', labelKey: 'createGroup', icon: PlusCircle },
        { id: 'member-space', labelKey: 'memberSpace', icon: UserSquare2 },
      ],
    },
    {
      titleKey: 'approvalsSection',
      items: [
        { id: 'dual-approval', labelKey: 'dualApproval', icon: ShieldCheck, count: pendingDualCount },
        { id: 'passbook', labelKey: 'digitalPassbook', icon: BookOpen },
      ],
    },
    {
      titleKey: 'financialEngine',
      items: [{ id: 'calculation-engines', labelKey: 'calcEngines', icon: Calculator }],
    },
    {
      titleKey: 'governance',
      items: [{ id: 'master-panel', labelKey: 'masterPanel', icon: SlidersHorizontal }],
    },
  ];

  const handleSelect = (view: NavView) => {
    setActiveView(view);
    onCloseMobile();
  };

  const roleMeta = ROLE_DISPLAY_META[effectiveRole];

  const navContent = (
    <div className="flex flex-col h-full bg-[#0B192C] text-slate-200 select-none">
      {/* Brand Lockup */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <button
          onClick={() => handleSelect(defaultAuthorizedView)}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded"
        >
          <div className="w-8 h-8 rounded bg-[#1E3E62] border border-white/15 flex items-center justify-center shrink-0">
            <Landmark className="w-4 h-4 text-emerald-400" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-display font-bold text-white tracking-tight text-base leading-none whitespace-nowrap">
                COMMTEE
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 whitespace-nowrap">
                {t('brandSub', language)}
              </div>
            </div>
          )}
        </button>

        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>

        <button
          onClick={onToggleCollapse}
          className="hidden lg:flex p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded transition-colors"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation Sections (Permission-Filtered) */}
      <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-5">
        {sections.map((section) => {
          const visibleItems = section.items.filter((item) => canAccessScreen(item.id).allowed);
          const showJoinButton = section.titleKey === 'committeeOps' && canRequestJoining;

          if (visibleItems.length === 0 && !showJoinButton) {
            return null;
          }

          return (
            <div key={section.titleKey}>
              {!collapsed && (
                <div className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400 tracking-wide">
                  {t(section.titleKey, language)}
                </div>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelect(item.id)}
                      title={collapsed ? t(item.labelKey, language) : undefined}
                      className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded text-[13px] font-medium transition-colors ${
                        isActive
                          ? 'bg-[#1E3E62] text-white'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                        {!collapsed && <span className="truncate">{t(item.labelKey, language)}</span>}
                      </span>
                      {!collapsed && typeof item.count === 'number' && item.count > 0 && (
                        <span className="font-mono tabular-nums text-[11px] text-amber-300 shrink-0">
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}

                {showJoinButton && (
                  <button
                    onClick={() => {
                      onOpenJoinModal();
                      onCloseMobile();
                    }}
                    title={collapsed ? t('joinByCode', language) : undefined}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-[13px] font-medium text-slate-300 hover:bg-white/5 hover:text-white transition-colors"
                  >
                    <KeyRound className="w-4 h-4 shrink-0 text-slate-400" />
                    {!collapsed && <span className="truncate">{t('joinByCode', language)}</span>}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Statutory & Active Role Footer Anchor */}
      {!collapsed && (
        <div className="p-3.5 border-t border-white/10 text-[11px] text-slate-400 space-y-1">
          <div className="text-slate-200 font-medium">{roleMeta.label}</div>
          <div>Chit Fund Act 1982 · {roleMeta.scope}</div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Rail */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-[#0B192C] transition-[width] duration-150 ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full shadow-xl">{navContent}</div>
          <div className="flex-1 bg-slate-900/50" onClick={onCloseMobile} />
        </div>
      )}
    </>
  );
};

