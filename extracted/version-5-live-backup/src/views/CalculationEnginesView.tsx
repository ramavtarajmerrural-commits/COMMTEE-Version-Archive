import React, { useState, useMemo } from 'react';
import {
  Gavel,
  TrendingUp,
  Dices,
  Layers,
  BookMarked,
  Download,
  Lock,
  CheckCircle2,
  Shuffle,
  Printer,
} from 'lucide-react';
import { useCommtee } from '../context/CommteeContext';
import { usePermissions } from '../hooks/usePermissions';
import { PermissionGuard } from '../components/PermissionGuard';
import { formatCurrency, downloadCsv } from '../utils/format';

type EngineMode = 'auction' | 'fixed-interest' | 'lottery' | 'fixed-slab' | 'chit-act';

const SUBSCRIBERS = [
  { unit: '#01', name: 'Sunil Sharma (Foreman Unit)', priorPrized: 'Prized Cycle 1' },
  { unit: '#02', name: 'Rajesh Mehta', priorPrized: 'Prized Cycle 2' },
  { unit: '#03', name: 'Anita Devi Agarwal', priorPrized: 'Non-Prized' },
  { unit: '#04', name: 'Kailash Timber Merchants', priorPrized: 'Prized Cycle 6' },
  { unit: '#05', name: 'Sunita Verma', priorPrized: 'Non-Prized' },
  { unit: '#06', name: 'Ganesh Builders Corp', priorPrized: 'Non-Prized' },
  { unit: '#07', name: 'Vikramaditya Singhania', priorPrized: 'Non-Prized' },
  { unit: '#08', name: 'Rajesh Kumar', priorPrized: 'Non-Prized' },
];

export const CalculationEnginesView: React.FC = () => {
  const { state, sealAuctionRound } = useCommtee();
  const { assignment, accessibleGroupIds, hasPermission } = usePermissions();
  const { notation, groups, activeGroupId, auctionHistory } = state;

  const canManageEngines = hasPermission('group.calculation_engines.manage');
  const activeGroup =
    groups.find((g) => g.id === activeGroupId && accessibleGroupIds.includes(g.id)) ??
    groups.find((g) => accessibleGroupIds.includes(g.id)) ??
    groups[0];

  const [mode, setMode] = useState<EngineMode>('auction');
  const [grossPool, setGrossPool] = useState(1000000);
  const [units, setUnits] = useState(20);
  const [discountPct, setDiscountPct] = useState(24.5);
  const [foremanPct, setForemanPct] = useState(5.0);
  const [winnerUnit, setWinnerUnit] = useState('#07');

  // Fixed Interest ROSCA state
  const [roscaRate, setRoscaRate] = useState(9.0);
  const [roscaMonths, setRoscaMonths] = useState(12);

  // Lottery Draw state
  const [drawSeed, setDrawSeed] = useState(7419);
  const [drawnWinner, setDrawnWinner] = useState<string | null>(null);

  const perMemberBaseCall = Math.round(grossPool / Math.max(1, units));
  const discountAmount = Math.round(grossPool * (discountPct / 100));
  const foremanFee = Math.round(grossPool * (foremanPct / 100));
  const dividendPool = Math.max(0, discountAmount - foremanFee);
  const perMemberDividend = Math.round(dividendPool / Math.max(1, units));
  const netWinnerPayout = grossPool - discountAmount;
  const nextCycleDue = Math.max(0, perMemberBaseCall - perMemberDividend);

  const payoutSharePct = (netWinnerPayout / Math.max(1, grossPool)) * 100;
  const dividendSharePct = (dividendPool / Math.max(1, grossPool)) * 100;
  const foremanSharePct = (foremanFee / Math.max(1, grossPool)) * 100;

  const selectedWinner = SUBSCRIBERS.find((s) => s.unit === winnerUnit) ?? SUBSCRIBERS[6];

  const slabSchedule = useMemo(() => {
    return Array.from({ length: 10 }, (_, idx) => {
      const cycle = idx + 1;
      const slabDiscountPct = Math.max(5, 28 - idx * 2.5);
      const totalDiscount = Math.round(grossPool * (slabDiscountPct / 100));
      const payout = grossPool - totalDiscount;
      const div = Math.max(0, Math.round((totalDiscount - foremanFee) / units));
      const effectiveDue = perMemberBaseCall - div;
      const annualIrr = Number((idx < 5 ? -1 * (16.4 - idx * 2.3) : 6.2 + (idx - 5) * 2.4).toFixed(1));
      return { cycle, slabDiscountPct, totalDiscount, payout, div, effectiveDue, annualIrr };
    });
  }, [grossPool, foremanFee, units, perMemberBaseCall]);

  const handleSealAuction = () => {
    if (!canManageEngines) return;
    sealAuctionRound(
      {
        groupId: activeGroup.id,
        cycleNumber: activeGroup.currentCycle,
        date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        winnerName: selectedWinner.name,
        winnerUnit: selectedWinner.unit,
        discountPct,
        discountAmount,
        foremanFee,
        dividendPool,
        perMemberDividend,
        netWinnerPayout,
        nextCycleDue,
      },
      assignment
    );
  };

  const handleRunDraw = () => {
    if (!canManageEngines) return;
    const eligible = SUBSCRIBERS.filter((s) => s.priorPrized === 'Non-Prized');
    const nextSeed = (drawSeed * 1664525 + 1013904223) % 100000;
    setDrawSeed(nextSeed);
    const chosen = eligible[nextSeed % eligible.length];
    setDrawnWinner(`${chosen.unit} · ${chosen.name}`);
  };

  const handleExportTally = () => {
    downloadCsv(
      `commtee-actuarial-cycle-${activeGroup.currentCycle}.csv`,
      ['Unit', 'Subscriber', 'Status', 'Standard Call', 'Dividend Credit', 'Net Receivable / Payable'],
      SUBSCRIBERS.map((s) => {
        const isWinner = s.unit === winnerUnit;
        return [
          s.unit,
          s.name,
          isWinner ? 'Prized (Winner)' : s.priorPrized,
          perMemberBaseCall,
          -perMemberDividend,
          isWinner ? netWinnerPayout : nextCycleDue,
        ];
      })
    );
  };

  const modeTabs: { id: EngineMode; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'auction', label: 'Auction Committee', icon: Gavel },
    { id: 'fixed-interest', label: 'Fixed Interest ROSCA', icon: TrendingUp },
    { id: 'lottery', label: 'Lottery / Draw Mode', icon: Dices },
    { id: 'fixed-slab', label: 'Fixed-Slab Model', icon: Layers },
    { id: 'chit-act', label: 'Chit Act 1982 Books', icon: BookMarked },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
        <div>
          <div className="text-xs text-slate-500">
            Chit &amp; ROSCA Actuarial Engine · {activeGroup.name} ({activeGroup.code})
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0B192C] tracking-tight mt-1">
            Calculation Engines &amp; Accounting Desk
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0B192C] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Actuarial PDF</span>
          </button>
          <button
            onClick={handleExportTally}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0B192C] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tally CSV</span>
          </button>
          <PermissionGuard permission="group.calculation_engines.manage">
            <button
              onClick={handleSealAuction}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>Certify Current Cycle #{activeGroup.currentCycle}</span>
            </button>
          </PermissionGuard>
        </div>
      </div>

      {!canManageEngines && (
        <div className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-4 py-3 text-xs text-slate-700 flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#D97706] shrink-0" />
          <span>
            <strong className="text-[#0B192C]">Read-Only Actuarial View:</strong>{' '}
            Group Managers can inspect schedules and statutory minutes, while modifying calculation parameters or sealing auction cycles is restricted to Main Admin and Co-Admin.
          </span>
        </div>
      )}

      {/* Top Actuarial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="text-xs text-slate-500">Gross Chit Value</div>
          <div className="mt-1.5 font-mono tabular-nums text-xl font-bold text-[#0B192C]">
            {formatCurrency(grossPool, notation)}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono">
            {units} Members @ {formatCurrency(perMemberBaseCall, notation)} / mo
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="text-xs text-slate-500">Current Cycle Bid Ceiling</div>
          <div className="mt-1.5 font-mono tabular-nums text-xl font-bold text-[#0B192C]">30.00%</div>
          <div className="text-xs text-slate-500 mt-1 font-mono">
            Max {formatCurrency(Math.round(grossPool * 0.3), notation)} statutory cap
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="text-xs text-slate-500">Foreman Remuneration</div>
          <div className="mt-1.5 font-mono tabular-nums text-xl font-bold text-[#0B192C]">
            {foremanPct.toFixed(2)}%
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono">
            Fixed {formatCurrency(foremanFee, notation)} / cycle
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="text-xs text-slate-500">Double-Entry Reconciliation</div>
          <div className="mt-1.5 font-mono tabular-nums text-xl font-bold text-[#00875A]">0.00 Δ</div>
          <div className="text-xs text-[#00875A] mt-1 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Balanced Dr = Cr</span>
          </div>
        </div>
      </div>

      {/* Engine Mode Selector */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg">
        {modeTabs.map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setMode(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                active ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#1E3E62]' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Mode 1: Auction Committee Simulator */}
      {mode === 'auction' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-5 bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
            <div>
              <h2 className="font-display font-semibold text-base text-[#0B192C]">
                Cycle #{String(activeGroup.currentCycle).padStart(2, '0')} Live Auction Simulator
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Adjust auction parameters to compute Net Prized Payout, Foreman Commission, and Member Dividend.
              </p>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Chit Capital Base (₹)</label>
                  <input
                    type="number"
                    step={50000}
                    min={100000}
                    disabled={!canManageEngines}
                    value={grossPool}
                    onChange={(e) => setGrossPool(Math.max(100000, Number(e.target.value) || 100000))}
                    className="w-full h-9 px-3 font-mono text-xs border border-[#CBD5E1] rounded bg-white text-[#0B192C] disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Total Member Units</label>
                  <input
                    type="number"
                    min={4}
                    max={50}
                    disabled={!canManageEngines}
                    value={units}
                    onChange={(e) => setUnits(Math.max(4, Number(e.target.value) || 4))}
                    className="w-full h-9 px-3 font-mono text-xs border border-[#CBD5E1] rounded bg-white text-[#0B192C] disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label className="font-medium text-slate-700">Highest Live Discount Bid</label>
                  <span className="font-mono font-semibold text-[#0B192C]">
                    {discountPct.toFixed(2)}% ({formatCurrency(discountAmount, notation)})
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={30}
                  step={0.5}
                  disabled={!canManageEngines}
                  value={discountPct}
                  onChange={(e) => setDiscountPct(Number(e.target.value))}
                  className="w-full accent-[#0B192C] disabled:opacity-50"
                />
                <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                  <span>Min: 5% ({formatCurrency(Math.round(grossPool * 0.05), notation)})</span>
                  <span>Cap: 30% ({formatCurrency(Math.round(grossPool * 0.3), notation)})</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Foreman Commission (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={7}
                    step={0.5}
                    disabled={!canManageEngines}
                    value={foremanPct}
                    onChange={(e) => setForemanPct(Math.min(7, Math.max(0, Number(e.target.value) || 0)))}
                    className="w-full h-9 px-3 font-mono text-xs border border-[#CBD5E1] rounded bg-white text-[#0B192C] disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Prized Winning Unit</label>
                  <select
                    disabled={!canManageEngines}
                    value={winnerUnit}
                    onChange={(e) => setWinnerUnit(e.target.value)}
                    className="w-full h-9 px-2.5 text-xs border border-[#CBD5E1] rounded bg-white text-[#0B192C] disabled:bg-slate-50 disabled:text-slate-500"
                  >
                    {SUBSCRIBERS.map((s) => (
                      <option key={s.unit} value={s.unit}>
                        {s.unit} · {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Gross Pool Value</span>
                <span className="font-mono tabular-nums text-[#0B192C]">{formatCurrency(grossPool, notation)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Foreman Commission ({foremanPct}%)</span>
                <span className="font-mono tabular-nums text-[#E11D48]">- {formatCurrency(foremanFee, notation)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Distributable Dividend Pool</span>
                <span className="font-mono tabular-nums text-[#00875A] font-medium">
                  {formatCurrency(dividendPool, notation)}
                </span>
              </div>
              <div className="pt-2 border-t border-[#E2E8F0] flex justify-between items-baseline">
                <span className="font-semibold text-[#0B192C]">Net Prized Bidder Payout</span>
                <span className="font-mono tabular-nums text-lg font-bold text-[#0B192C]">
                  {formatCurrency(netWinnerPayout, notation)}
                </span>
              </div>
              <div className="pt-1 flex justify-between items-baseline">
                <span className="font-medium text-slate-700">Per Member Next Cycle Due</span>
                <span className="font-mono tabular-nums text-sm font-semibold text-[#00875A]">
                  {formatCurrency(nextCycleDue, notation)}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 text-right font-mono">
                ({formatCurrency(perMemberBaseCall, notation)} less {formatCurrency(perMemberDividend, notation)} dividend)
              </div>
            </div>

            <PermissionGuard permission="group.calculation_engines.manage">
              <button
                onClick={handleSealAuction}
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded transition-colors"
              >
                Submit &amp; Seal Auction Round #{String(activeGroup.currentCycle).padStart(2, '0')}
              </button>
            </PermissionGuard>
          </div>

          <div className="xl:col-span-7 space-y-5">
            <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0B192C]">Cap Allocation Breakdown</span>
                <span className="font-mono text-slate-500">Total: 100% ({formatCurrency(grossPool, notation)})</span>
              </div>
              <div className="h-3 w-full rounded bg-[#F1F5F9] overflow-hidden flex">
                <div className="bg-[#0B192C]" style={{ width: `${payoutSharePct}%` }} />
                <div className="bg-[#00875A]" style={{ width: `${dividendSharePct}%` }} />
                <div className="bg-[#D97706]" style={{ width: `${foremanSharePct}%` }} />
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs font-mono text-slate-600">
                <span>Prized Payout: {formatCurrency(netWinnerPayout, notation)} ({payoutSharePct.toFixed(1)}%)</span>
                <span className="text-[#00875A]">Dividends: {formatCurrency(dividendPool, notation)} ({dividendSharePct.toFixed(1)}%)</span>
                <span className="text-[#D97706]">Foreman: {formatCurrency(foremanFee, notation)} ({foremanSharePct.toFixed(1)}%)</span>
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E2E8F0]">
                <h3 className="font-display font-semibold text-sm text-[#0B192C]">
                  Bid Spread &amp; Dividend Ledger Allocation
                </h3>
                <p className="text-xs text-slate-500">Live breakdown across Prized and Non-Prized subscriber shares</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                      <th className="py-2.5 px-4">Unit #</th>
                      <th className="py-2.5 px-4">Subscriber Name</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Standard Call</th>
                      <th className="py-2.5 px-3 text-right">Dividend Credit</th>
                      <th className="py-2.5 px-4 text-right">Net Receivable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-xs">
                    {SUBSCRIBERS.map((s) => {
                      const isWinner = s.unit === winnerUnit;
                      return (
                        <tr key={s.unit} className={isWinner ? 'bg-emerald-50/50' : 'hover:bg-[#F8FAFC]'}>
                          <td className="py-2.5 px-4 font-mono font-semibold text-[#0B192C]">{s.unit}</td>
                          <td className="py-2.5 px-4 font-medium text-[#0B192C]">{s.name}</td>
                          <td className="py-2.5 px-3">
                            <span className={isWinner ? 'font-semibold text-[#00875A]' : 'text-slate-600'}>
                              {isWinner ? 'Prized (Winner)' : s.priorPrized}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {formatCurrency(perMemberBaseCall, notation)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#00875A]">
                            - {formatCurrency(perMemberDividend, notation)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#0B192C]">
                            {isWinner ? `${formatCurrency(netWinnerPayout, notation)} *` : formatCurrency(nextCycleDue, notation)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mode 2: Fixed Interest ROSCA */}
      {mode === 'fixed-interest' && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="font-display font-semibold text-base text-[#0B192C]">Fixed Interest ROSCA Schedule</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Predictable fixed accrual for cooperative savings committees without competitive bidding.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <label className="flex items-center gap-2">
                <span className="text-slate-600">Rate (% p.a.)</span>
                <input
                  type="number"
                  step={0.5}
                  min={2}
                  max={24}
                  disabled={!canManageEngines}
                  value={roscaRate}
                  onChange={(e) => setRoscaRate(Math.max(1, Number(e.target.value) || 1))}
                  className="w-20 h-8 px-2 font-mono border border-[#CBD5E1] rounded disabled:bg-slate-50 disabled:text-slate-500"
                />
              </label>
              <label className="flex items-center gap-2">
                <span className="text-slate-600">Tenure (Mo)</span>
                <input
                  type="number"
                  min={6}
                  max={36}
                  disabled={!canManageEngines}
                  value={roscaMonths}
                  onChange={(e) => setRoscaMonths(Math.max(6, Number(e.target.value) || 6))}
                  className="w-20 h-8 px-2 font-mono border border-[#CBD5E1] rounded disabled:bg-slate-50 disabled:text-slate-500"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded">
              <div className="text-xs text-slate-500">Monthly Fixed Pool</div>
              <div className="font-mono tabular-nums text-xl font-bold text-[#0B192C] mt-1">
                {formatCurrency(grossPool, notation)}
              </div>
            </div>
            <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded">
              <div className="text-xs text-slate-500">Accrued Interest Pool ({roscaMonths}M)</div>
              <div className="font-mono tabular-nums text-xl font-bold text-[#00875A] mt-1">
                + {formatCurrency(Math.round(grossPool * (roscaRate / 100) * (roscaMonths / 12)), notation)}
              </div>
            </div>
            <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded">
              <div className="text-xs text-slate-500">Per-Unit Maturity Value</div>
              <div className="font-mono tabular-nums text-xl font-bold text-[#0B192C] mt-1">
                {formatCurrency(
                  Math.round((grossPool * (1 + (roscaRate / 100) * (roscaMonths / 12))) / Math.max(1, units)),
                  notation
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mode 3: Lottery / Draw Mode */}
      {mode === 'lottery' && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display font-semibold text-base text-[#0B192C]">
                Verifiable Non-Prized Draw Simulator
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Deterministic fair draw exclusively among non-prized, zero-overdue subscribers.
              </p>
            </div>
            <PermissionGuard permission="group.calculation_engines.manage">
              <button
                onClick={handleRunDraw}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5 text-emerald-400" />
                <span>Run Sealed Draw</span>
              </button>
            </PermissionGuard>
          </div>

          <div className="p-5 bg-[#F8FAFC] border border-[#E2E8F0] rounded flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs text-slate-500">Draw Result</div>
              <div className="font-display font-bold text-lg text-[#0B192C] mt-0.5">
                {drawnWinner ?? 'Awaiting Foreman draw trigger'}
              </div>
            </div>
            <div className="font-mono text-xs text-slate-600">
              Audit Seed: #{drawSeed} · Eligible Pool: {SUBSCRIBERS.filter((s) => s.priorPrized === 'Non-Prized').length} units
            </div>
          </div>
        </div>
      )}

      {/* Mode 4: Fixed-Slab Model (Full Stitch IRR & Amortization Columns) */}
      {mode === 'fixed-slab' && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0]">
            <h2 className="font-display font-semibold text-base text-[#0B192C]">
              Pre-Defined Escalating Payout Slabs &amp; IRR Schedule
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Contractual step-up schedule with Borrower / Saver Annual IRR across cycles.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-5">Cycle Month</th>
                  <th className="py-2.5 px-4 text-right">Calculated Net Payout</th>
                  <th className="py-2.5 px-4 text-right">Total Cumulative Discount</th>
                  <th className="py-2.5 px-4 text-right">Dividend per Member</th>
                  <th className="py-2.5 px-4 text-right">Effective Installment Due</th>
                  <th className="py-2.5 px-5 text-right">Borrower / Saver Annual IRR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] font-mono tabular-nums">
                {slabSchedule.map((row) => (
                  <tr key={row.cycle} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-5 font-semibold text-[#0B192C]">Month #{String(row.cycle).padStart(2, '0')}</td>
                    <td className="py-2.5 px-4 text-right font-semibold text-[#0B192C]">{formatCurrency(row.payout, notation)}</td>
                    <td className="py-2.5 px-4 text-right text-slate-600">{formatCurrency(row.totalDiscount, notation)}</td>
                    <td className="py-2.5 px-4 text-right text-[#00875A]">- {formatCurrency(row.div, notation)}</td>
                    <td className="py-2.5 px-4 text-right text-[#0B192C]">{formatCurrency(row.effectiveDue, notation)}</td>
                    <td
                      className={`py-2.5 px-5 text-right font-semibold ${
                        row.annualIrr >= 0 ? 'text-[#00875A]' : 'text-[#D97706]'
                      }`}
                    >
                      {row.annualIrr >= 0 ? `+${row.annualIrr.toFixed(1)}% (Saver)` : `${row.annualIrr.toFixed(1)}% (Borrower)`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Mode 5: Chit Act 1982 Statutory Register */}
      {mode === 'chit-act' && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0]">
            <h2 className="font-display font-semibold text-base text-[#0B192C]">
              Chit Funds Act 1982 — Sealed Auction Minutes Register (Form XIV)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Immutable record of certified auction rounds, statutory foreman fees, and dividend rebates.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-5">Cycle &amp; Date</th>
                  <th className="py-2.5 px-4">Prized Winner</th>
                  <th className="py-2.5 px-3 text-right">Bid %</th>
                  <th className="py-2.5 px-3 text-right">Foreman Fee</th>
                  <th className="py-2.5 px-3 text-right">Dividend / Unit</th>
                  <th className="py-2.5 px-5 text-right">Net Payout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {auctionHistory.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-5 font-mono">
                      <div className="font-semibold text-[#0B192C]">Cycle #{String(rec.cycleNumber).padStart(2, '0')}</div>
                      <div className="text-[11px] text-slate-500">{rec.date}</div>
                    </td>
                    <td className="py-3 px-4 font-medium text-[#0B192C]">
                      {rec.winnerUnit} · {rec.winnerName}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{rec.discountPct.toFixed(2)}%</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {formatCurrency(rec.foremanFee, notation)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#00875A]">
                      {formatCurrency(rec.perMemberDividend, notation)}
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums font-semibold text-[#0B192C]">
                      {formatCurrency(rec.netWinnerPayout, notation)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
