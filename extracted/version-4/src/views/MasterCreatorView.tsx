import React, { useState, useMemo } from 'react';
import {
  Download,
  Lock,
  Megaphone,
  RotateCcw,
  Users,
  Layers,
  CreditCard,
  TrendingUp,
  Search,
  Check,
  X,
  ShieldAlert,
  ShieldCheck,
  Save,
} from 'lucide-react';
import { useCommtee } from '../context/CommteeContext';
import { usePermissions } from '../hooks/usePermissions';
import { PermissionGuard } from '../components/PermissionGuard';
import { formatCurrency, downloadCsv } from '../utils/format';
import { BroadcastMessage } from '../types';

interface DirectoryEntity {
  uid: string;
  name: string;
  role: 'Foreman Admin' | 'Committee Member' | 'Collection Manager';
  kycStatus: 'Verified' | 'Pending KYC' | 'Blocked';
  groupsEnrolled: number;
  turnover: number;
}

const INITIAL_ENTITIES: DirectoryEntity[] = [
  { uid: 'ENT-DEL-1001', name: 'Sunil Kumar Sharma', role: 'Foreman Admin', kycStatus: 'Verified', groupsEnrolled: 6, turnover: 6850000 },
  { uid: 'ENT-DEL-1042', name: 'Vikram Verma', role: 'Foreman Admin', kycStatus: 'Verified', groupsEnrolled: 4, turnover: 4120000 },
  { uid: 'ENT-MUM-2219', name: 'Ramesh V. Parekh', role: 'Committee Member', kycStatus: 'Pending KYC', groupsEnrolled: 2, turnover: 540000 },
  { uid: 'ENT-JPR-3108', name: 'Ganesh Builders Corp', role: 'Committee Member', kycStatus: 'Verified', groupsEnrolled: 3, turnover: 2450000 },
  { uid: 'ENT-AJM-4410', name: 'Amit Singh (Manager #M03)', role: 'Collection Manager', kycStatus: 'Pending KYC', groupsEnrolled: 5, turnover: 1890000 },
  { uid: 'ENT-LKO-5902', name: 'Maheshwari Traders', role: 'Committee Member', kycStatus: 'Blocked', groupsEnrolled: 1, turnover: 120000 },
];

export const MasterCreatorView: React.FC = () => {
  const {
    state,
    toggleMaintenanceMode,
    sendBroadcast,
    toggleBanner,
    resetDemoData,
  } = useCommtee();
  const { assignment, hasPermission } = usePermissions();
  const { notation, maintenanceMode, groups, banners, broadcasts, ledgerEntries } = state;

  const [entities, setEntities] = useState<DirectoryEntity[]>(INITIAL_ENTITIES);
  const [entityFilter, setEntityFilter] = useState<'all' | 'pending' | 'blocked'>('all');
  const [entitySearch, setEntitySearch] = useState('');

  // Subscription plan controls
  const [freeMaxGroups, setFreeMaxGroups] = useState(2);
  const [premiumMonthlyFee, setPremiumMonthlyFee] = useState(499);
  const [planSaved, setPlanSaved] = useState(false);

  // Broadcast form
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastAudience, setBroadcastAudience] = useState('All Verified Members (9,840)');
  const [broadcastChannel, setBroadcastChannel] = useState<BroadcastMessage['channel']>('In-App & SMS');

  const activeBannersRevenue = banners.filter((b) => b.active).reduce((s, b) => s + b.monthlyRevenue, 0);

  const filteredEntities = useMemo(() => {
    return entities.filter((e) => {
      if (entityFilter === 'pending' && e.kycStatus !== 'Pending KYC') return false;
      if (entityFilter === 'blocked' && e.kycStatus !== 'Blocked') return false;
      if (entitySearch.trim()) {
        const q = entitySearch.toLowerCase();
        return e.name.toLowerCase().includes(q) || e.uid.toLowerCase().includes(q) || e.role.toLowerCase().includes(q);
      }
      return true;
    });
  }, [entities, entityFilter, entitySearch]);

  const updateEntityKyc = (uid: string, nextStatus: DirectoryEntity['kycStatus']) => {
    setEntities((prev) => prev.map((e) => (e.uid === uid ? { ...e, kycStatus: nextStatus } : e)));
  };

  const handleCommitPlans = (e: React.FormEvent) => {
    e.preventDefault();
    setPlanSaved(true);
    setTimeout(() => setPlanSaved(false), 2400);
  };

  const handleBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim()) return;
    sendBroadcast(broadcastTitle.trim(), broadcastAudience, broadcastChannel, assignment);
    setBroadcastTitle('');
  };

  const handleMasterAuditExport = () => {
    downloadCsv(
      'commtee-master-audit-export.csv',
      ['Txn ID', 'Date', 'Account', 'Type', 'Debit', 'Credit', 'Mode', 'Status', 'Approver'],
      ledgerEntries.map((e) => [
        e.txnId,
        e.date,
        e.accountName,
        e.type,
        e.debit,
        e.credit,
        e.mode,
        e.status,
        e.approverAudit,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
        <div>
          <div className="text-xs text-slate-500">
            Super-Admin Root Governance · Multi-Tenant Compliance Ledger (Sample Preview)
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0B192C] tracking-tight mt-1">
            Master Creator Panel
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PermissionGuard permission="platform.settings.manage">
            <button
              onClick={() => toggleMaintenanceMode(assignment)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded border transition-colors whitespace-nowrap ${
                maintenanceMode
                  ? 'bg-[#D97706] text-white border-[#D97706]'
                  : 'bg-white text-[#0B192C] border-[#CBD5E1] hover:bg-[#F1F5F9]'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{maintenanceMode ? 'Maintenance Lock: Active' : 'Enable Read-Only Lock'}</span>
            </button>
          </PermissionGuard>

          <PermissionGuard permission="platform.audit.view">
            <button
              onClick={handleMasterAuditExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Master Audit</span>
            </button>
          </PermissionGuard>
        </div>
      </div>

      {/* Platform Role Boundary Governance Notice */}
      <div className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-4 py-3 flex items-start gap-2.5 text-xs text-slate-700">
        <ShieldCheck className="w-4 h-4 text-[#00875A] shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-[#0B192C]">Platform-Level Governance Scope:</span>{' '}
          Master App Creator oversees platform settings, subscriptions, partner ads, and global announcements. Private committee payouts, dual-admin withdrawal approvals, and member passbooks remain strictly isolated to authorized group signatories.
        </div>
      </div>

      {/* Platform KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Ecosystem Users</span>
            <Users className="w-4 h-4 text-[#1E3E62]" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#0B192C]">14,250</div>
          <div className="text-xs text-slate-500 mt-1">
            9,840 active (69.0%) · +8.4% MoM
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Groups &amp; Rotations</span>
            <Layers className="w-4 h-4 text-[#1E3E62]" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#0B192C]">
            {409 + groups.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {325 + groups.length} Active · 84 Closed · Avg 44.6 seats
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Subscription Monthly Run</span>
            <CreditCard className="w-4 h-4 text-[#00875A]" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#00875A]">
            {formatCurrency(1845000, notation)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            6,050 Paid Subscribers · ARR {formatCurrency(22140000, notation, { compact: true })}
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Active Ad &amp; Promo Net</span>
            <TrendingUp className="w-4 h-4 text-[#1E3E62]" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#0B192C]">
            {formatCurrency(activeBannersRevenue, notation)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {banners.filter((b) => b.active).length} active partner placements / month
          </div>
        </div>
      </div>

      {/* Global User & Entity KYC Governance Table (from Stitch Master Creator Panel) */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-semibold text-base text-[#0B192C]">
              Global Entity &amp; KYC Compliance Directory
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Review tenant KYC standing, audit ledger turnover, and unblock or suspend accounts
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center bg-[#F1F5F9] p-0.5 rounded border border-[#E2E8F0]">
              <button
                onClick={() => setEntityFilter('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap ${
                  entityFilter === 'all' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600'
                }`}
              >
                All ({entities.length})
              </button>
              <button
                onClick={() => setEntityFilter('pending')}
                className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap ${
                  entityFilter === 'pending' ? 'bg-white text-[#D97706] shadow-xs' : 'text-slate-600'
                }`}
              >
                Pending KYC ({entities.filter((e) => e.kycStatus === 'Pending KYC').length})
              </button>
              <button
                onClick={() => setEntityFilter('blocked')}
                className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap ${
                  entityFilter === 'blocked' ? 'bg-white text-[#E11D48] shadow-xs' : 'text-slate-600'
                }`}
              >
                Blocked ({entities.filter((e) => e.kycStatus === 'Blocked').length})
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={entitySearch}
                onChange={(e) => setEntitySearch(e.target.value)}
                placeholder="Search UID or entity..."
                className="h-8 pl-8 pr-3 text-xs border border-[#CBD5E1] rounded bg-white text-[#0B192C] w-48 focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-5">UID / Entity</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4">KYC Status</th>
                <th className="py-2.5 px-4 text-right">Groups Enrolled</th>
                <th className="py-2.5 px-4 text-right">Ledger Turnover</th>
                <th className="py-2.5 px-5 text-right">Status / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredEntities.map((ent) => (
                <tr key={ent.uid} className="hover:bg-[#F8FAFC]">
                  <td className="py-3 px-5">
                    <div className="font-semibold text-[#0B192C]">{ent.name}</div>
                    <div className="font-mono text-[11px] text-slate-500">{ent.uid}</div>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{ent.role}</td>
                  <td className="py-3 px-4 font-semibold">
                    <span
                      className={
                        ent.kycStatus === 'Verified'
                          ? 'text-[#00875A]'
                          : ent.kycStatus === 'Pending KYC'
                          ? 'text-[#D97706]'
                          : 'text-[#E11D48]'
                      }
                    >
                      {ent.kycStatus}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0B192C]">
                    {ent.groupsEnrolled}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0B192C]">
                    {formatCurrency(ent.turnover, notation)}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <PermissionGuard permission="platform.support.manage">
                      {ent.kycStatus === 'Pending KYC' && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => updateEntityKyc(ent.uid, 'Verified')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-[#00875A] hover:bg-emerald-700 rounded"
                          >
                            <Check className="w-3 h-3" />
                            <span>Verify KYC</span>
                          </button>
                          <button
                            onClick={() => updateEntityKyc(ent.uid, 'Blocked')}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#E11D48] border border-rose-200 hover:bg-rose-50 rounded"
                          >
                            <X className="w-3 h-3" />
                            <span>Block</span>
                          </button>
                        </div>
                      )}
                      {ent.kycStatus === 'Blocked' && (
                        <button
                          onClick={() => updateEntityKyc(ent.uid, 'Verified')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#1E3E62] border border-[#CBD5E1] hover:bg-slate-50 rounded"
                        >
                          <ShieldAlert className="w-3 h-3" />
                          <span>Unblock KYC</span>
                        </button>
                      )}
                      {ent.kycStatus === 'Verified' && (
                        <button
                          onClick={() => updateEntityKyc(ent.uid, 'Blocked')}
                          className="text-[11px] font-medium text-slate-500 hover:text-[#E11D48]"
                        >
                          Suspend
                        </button>
                      )}
                    </PermissionGuard>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Three-Part Governance Controls: Broadcast + Plan Config + Paid Banners */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Global Broadcast Composer */}
        <div className="xl:col-span-6 bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#1E3E62]" />
            <h2 className="font-display font-semibold text-base text-[#0B192C]">Global Fiduciary Broadcast</h2>
          </div>

          <form onSubmit={handleBroadcast} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Target Audience</label>
                <select
                  value={broadcastAudience}
                  onChange={(e) => setBroadcastAudience(e.target.value)}
                  className="w-full h-9 px-2.5 border border-[#CBD5E1] rounded bg-white text-[#0B192C]"
                >
                  <option>All Verified Members (9,840)</option>
                  <option>Committee Admins (412)</option>
                  <option>Overdue Grace Cohort (148)</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Dispatch Channel</label>
                <select
                  value={broadcastChannel}
                  onChange={(e) => setBroadcastChannel(e.target.value as BroadcastMessage['channel'])}
                  className="w-full h-9 px-2.5 border border-[#CBD5E1] rounded bg-white text-[#0B192C]"
                >
                  <option value="In-App & SMS">In-App &amp; SMS</option>
                  <option value="WhatsApp Official">WhatsApp Official</option>
                  <option value="Admin Console">Admin Console</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Announcement Notice *</label>
              <textarea
                rows={2}
                required
                value={broadcastTitle}
                onChange={(e) => setBroadcastTitle(e.target.value)}
                placeholder="Write a statutory compliance alert or cycle reminder..."
                className="w-full p-2.5 border border-[#CBD5E1] rounded bg-white text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
              />
            </div>

            <PermissionGuard permission="platform.announcements.manage">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded"
              >
                Dispatch to Target Cohort
              </button>
            </PermissionGuard>
          </form>

          <div className="pt-3 border-t border-[#E2E8F0] space-y-2.5">
            <div className="text-xs font-semibold text-slate-600">Recent Dispatches</div>
            {broadcasts.map((bc) => (
              <div key={bc.id} className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded text-xs">
                <div className="font-medium text-[#0B192C]">{bc.title}</div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {bc.audience} · {bc.channel} · {bc.sentAt}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Stack: Paid Banners + Subscription Plan Limits */}
        <div className="xl:col-span-6 space-y-6">
          <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8F0]">
              <h2 className="font-display font-semibold text-base text-[#0B192C]">
                Paid Banners &amp; Partner Ad Approvals
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Approve, pause, or review sponsor inventory across tenant consoles
              </p>
            </div>

            <div className="divide-y divide-[#E2E8F0]">
              {banners.map((b) => (
                <div key={b.id} className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-[#0B192C]">{b.sponsor}</div>
                    <div className="text-slate-500 mt-0.5">
                      {b.placement} · {b.impressions.toLocaleString('en-IN')} impressions
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono tabular-nums font-semibold text-[#0B192C]">
                      {formatCurrency(b.monthlyRevenue, notation)}/mo
                    </span>
                    <PermissionGuard permission="platform.ads.manage">
                      <button
                        onClick={() => toggleBanner(b.id, assignment)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded border transition-colors ${
                          b.active
                            ? 'bg-emerald-50 text-[#00875A] border-emerald-200'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {b.active ? 'Active' : 'Approve Ad'}
                      </button>
                    </PermissionGuard>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Subscription Plan Editor + Local Reset */}
          <form onSubmit={handleCommitPlans} className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-sm text-[#0B192C]">
                Subscription Tier Governance
              </h3>
              {planSaved && <span className="text-[#00875A] font-semibold">Plan changes committed</span>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Free Tier Group Limit</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={freeMaxGroups}
                  onChange={(e) => setFreeMaxGroups(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full h-9 px-3 font-mono border border-[#CBD5E1] rounded bg-white text-[#0B192C]"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Premium Foreman Fee (₹ / mo)</label>
                <input
                  type="number"
                  min={99}
                  step={50}
                  value={premiumMonthlyFee}
                  onChange={(e) => setPremiumMonthlyFee(Math.max(99, Number(e.target.value) || 99))}
                  className="w-full h-9 px-3 font-mono border border-[#CBD5E1] rounded bg-white text-[#0B192C]"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={resetDemoData}
                disabled={!hasPermission('platform.settings.manage')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#CBD5E1] hover:bg-slate-50 rounded disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Demo Dataset</span>
              </button>
              <PermissionGuard permission="platform.subscriptions.manage">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Commit Plan Changes</span>
                </button>
              </PermissionGuard>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
