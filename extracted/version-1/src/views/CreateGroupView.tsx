import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  Copy,
  RotateCcw,
  ShieldCheck,
  MessageSquare,
  Save,
  Share2,
  AlertCircle,
} from 'lucide-react';
import { useCommtee } from '../context/CommteeContext';
import { useRbac } from '../context/RbacContext';
import { usePermissions } from '../hooks/usePermissions';
import { formatCurrency } from '../utils/format';

const DRAFT_STORAGE_KEY = 'commtee_group_draft_v1';

export const CreateGroupView: React.FC = () => {
  const { state, createGroup, setActiveView } = useCommtee();
  const { registerDemoCreatedGroup } = useRbac();
  const { assignment } = usePermissions();
  const { notation } = state;

  const [groupName, setGroupName] = useState('Shree Ganesh Laxmi Vyapar Committee 2024');
  const [membersCount, setMembersCount] = useState(10);
  const [durationMonths, setDurationMonths] = useState(12);
  const [installmentAmount, setInstallmentAmount] = useState(10000);
  const [frequency, setFrequency] = useState<'Monthly' | 'Fortnightly'>('Monthly');
  const [interestRatePa, setInterestRatePa] = useState(8.0);
  const [advanceSurchargePct, setAdvanceSurchargePct] = useState(5.0);
  const [penaltyFlat, setPenaltyFlat] = useState(350);
  const [receiverName, setReceiverName] = useState('Sunil Kumar Sharma');
  const [receiverUpi, setReceiverUpi] = useState('sunil.escrow@okaxis');
  const [vpaVerified, setVpaVerified] = useState(true);
  const [modelType, setModelType] = useState<'Auction Committee' | 'Fixed Interest ROSCA' | 'Lottery Draw' | 'Fixed-Slab'>('Auction Committee');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [draftSavedNotice, setDraftSavedNotice] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const generatedGroupCode = useMemo(() => {
    const clean = groupName.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 3) || 'CMT';
    return `#${clean}-2024-${String(100 + membersCount * durationMonths).slice(0, 4)}`;
  }, [groupName, membersCount, durationMonths]);

  const generatedInviteCode = useMemo(() => {
    const prefix = groupName.split(' ')[1]?.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 6) || 'LAXMI';
    return `${prefix}-${membersCount}${durationMonths}9`;
  }, [groupName, membersCount, durationMonths]);

  // Actuarial computations
  const targetPool = membersCount * installmentAmount * durationMonths;
  const interestDividend = Math.round(targetPool * (interestRatePa / 100) * (durationMonths / 12));
  const grandLedgerTotal = targetPool + interestDividend;
  const principalRatio = grandLedgerTotal > 0 ? (targetPool / grandLedgerTotal) * 100 : 100;
  const dividendRatio = 100 - principalRatio;

  const handleCopy = (label: string, value: string) => {
    navigator.clipboard?.writeText(value);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleSaveDraft = () => {
    try {
      localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          groupName,
          membersCount,
          durationMonths,
          installmentAmount,
          frequency,
          interestRatePa,
          advanceSurchargePct,
          penaltyFlat,
          receiverName,
          receiverUpi,
          modelType,
        })
      );
      setDraftSavedNotice(true);
      setTimeout(() => setDraftSavedNotice(false), 2500);
    } catch {
      // Ignore storage error
    }
  };

  const handleReset = () => {
    setGroupName('Shree Ganesh Laxmi Vyapar Committee 2024');
    setMembersCount(10);
    setDurationMonths(12);
    setInstallmentAmount(10000);
    setFrequency('Monthly');
    setInterestRatePa(8.0);
    setAdvanceSurchargePct(5.0);
    setPenaltyFlat(350);
    setReceiverName('Sunil Kumar Sharma');
    setReceiverUpi('sunil.escrow@okaxis');
    setVpaVerified(true);
    setFormError(null);
  };

  const handleDeploy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || groupName.trim().length < 4) {
      setFormError('Please enter a descriptive committee name (at least 4 characters).');
      return;
    }
    if (!receiverUpi.includes('@')) {
      setFormError('Escrow Receiver UPI ID must be a valid VPA containing "@".');
      return;
    }
    setFormError(null);
    const created = createGroup(
      {
        code: generatedGroupCode,
        inviteCode: generatedInviteCode,
        name: groupName.trim(),
        nameHi: groupName.trim(),
        membersCount,
        maxMembers: membersCount,
        durationMonths,
        installmentAmount,
        grossPoolValue: membersCount * installmentAmount,
        frequency,
        interestRatePa,
        foremanCommissionPct: 5,
        advanceSurchargePct,
        graceDays: 3,
        penaltyFlat,
        receiverName: receiverName.trim(),
        receiverUpi: receiverUpi.trim(),
        nextAuctionDate: '01 Dec 2024',
        modelType,
      },
      assignment
    );
    if (created) {
      registerDemoCreatedGroup(created.id);
      setActiveView('dashboard');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-[#E2E8F0]">
        <div className="text-xs text-slate-500">Real-Time Actuarial Pool Engine</div>
        <h1 className="font-display text-2xl font-bold text-[#0B192C] tracking-tight mt-1">
          Group Scheme Creation
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Configure ROSCA parameters, statutory reserve brackets, and dual-custody escrow endpoints.
        </p>
      </div>

      {/* Live Calculated Pool Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="text-xs text-slate-500">Target Pool (Principal)</div>
          <div className="mt-1.5 font-mono tabular-nums text-xl font-bold text-[#0B192C]">
            {formatCurrency(targetPool, notation)}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono">
            {membersCount} Members × {durationMonths}M
          </div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="text-xs text-slate-500">Projected Interest Dividend</div>
          <div className="mt-1.5 font-mono tabular-nums text-xl font-bold text-[#00875A]">
            {formatCurrency(interestDividend, notation, { showSign: true })}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono">
            @ {interestRatePa.toFixed(2)}% p.a. pro-rata
          </div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="text-xs text-slate-500">Grand Ledger Total</div>
          <div className="mt-1.5 font-mono tabular-nums text-xl font-bold text-[#0B192C]">
            {formatCurrency(grandLedgerTotal, notation)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Total escrow turnover</div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="text-xs text-slate-500">Settlement Cadence</div>
          <div className="mt-1.5 font-display text-xl font-bold text-[#0B192C]">{frequency}</div>
          <div className="text-xs text-slate-500 mt-1 font-mono">{durationMonths} Total Cycles</div>
        </div>
      </div>

      {/* Main Split: Configuration Form + Live Registration Card */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleDeploy}
          className="xl:col-span-8 bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E2E8F0]">
            <div>
              <h2 className="font-display font-semibold text-base text-[#0B192C]">
                01. Committee Scheme Parameters
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Conforms to State Chit Fund Regulatory Protocol (Cap ₹25L per cycle)
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#00875A]">
              <ShieldCheck className="w-4 h-4" />
              <span>Dual-Signatory Required</span>
            </div>
          </div>

          {formError && (
            <div className="flex items-center gap-2 p-3 rounded border border-rose-200 bg-rose-50 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Group Name *</label>
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                required
                className="w-full h-9 px-3 text-sm border border-[#CBD5E1] rounded bg-white text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Member Capacity (Seats) *</label>
              <input
                type="number"
                min={4}
                max={100}
                value={membersCount}
                onChange={(e) => setMembersCount(Math.max(4, Number(e.target.value) || 4))}
                className="w-full h-9 px-3 font-mono text-sm border border-[#CBD5E1] rounded bg-white text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Scheme Duration *</label>
              <div className="grid grid-cols-4 gap-1.5">
                {[6, 8, 10, 12].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDurationMonths(m)}
                    className={`h-9 text-xs font-medium rounded border transition-colors ${
                      durationMonths === m
                        ? 'bg-[#0B192C] text-white border-[#0B192C]'
                        : 'bg-white text-slate-700 border-[#CBD5E1] hover:bg-slate-50'
                    }`}
                  >
                    {m} Mo
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Installment per Cycle (₹) *</label>
              <div className="flex">
                <span className="inline-flex items-center px-3 h-9 text-xs font-mono bg-[#F8FAFC] border border-r-0 border-[#CBD5E1] rounded-l text-slate-600">
                  ₹
                </span>
                <input
                  type="number"
                  min={1000}
                  step={500}
                  value={installmentAmount}
                  onChange={(e) => setInstallmentAmount(Math.max(500, Number(e.target.value) || 500))}
                  className="w-full h-9 px-3 font-mono text-sm text-right border border-[#CBD5E1] rounded-r bg-white text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Calculation Model *</label>
              <select
                value={modelType}
                onChange={(e) => setModelType(e.target.value as typeof modelType)}
                className="w-full h-9 px-3 text-sm border border-[#CBD5E1] rounded bg-white text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
              >
                <option value="Auction Committee">Auction Committee (Chit Bid)</option>
                <option value="Fixed Interest ROSCA">Fixed Interest ROSCA</option>
                <option value="Lottery Draw">Lottery / Draw Mode</option>
                <option value="Fixed-Slab">Fixed-Slab Schedule</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Installment Frequency *</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as 'Monthly' | 'Fortnightly')}
                className="w-full h-9 px-3 text-sm border border-[#CBD5E1] rounded bg-white text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
              >
                <option value="Monthly">Monthly (1st of each calendar month)</option>
                <option value="Fortnightly">Fortnightly (1st &amp; 16th cycle)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Base Interest Dividend (% p.a.)</label>
              <input
                type="number"
                step="0.25"
                min={0}
                max={24}
                value={interestRatePa}
                onChange={(e) => setInterestRatePa(Math.max(0, Number(e.target.value) || 0))}
                className="w-full h-9 px-3 font-mono text-sm border border-[#CBD5E1] rounded bg-white text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Advance Bid Surcharge (%)</label>
              <input
                type="number"
                step="0.5"
                min={0}
                max={15}
                value={advanceSurchargePct}
                onChange={(e) => setAdvanceSurchargePct(Math.max(0, Number(e.target.value) || 0))}
                className="w-full h-9 px-3 font-mono text-sm border border-[#CBD5E1] rounded bg-white text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">1st Due Penalty (After 3-Day Grace)</label>
              <div className="flex">
                <span className="inline-flex items-center px-3 h-9 text-xs font-mono bg-[#F8FAFC] border border-r-0 border-[#CBD5E1] rounded-l text-slate-600">
                  ₹
                </span>
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={penaltyFlat}
                  onChange={(e) => setPenaltyFlat(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full h-9 px-3 font-mono text-sm text-right border border-[#CBD5E1] rounded-r bg-white text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Fiduciary Receiver Name *</label>
              <input
                type="text"
                value={receiverName}
                onChange={(e) => setReceiverName(e.target.value)}
                required
                className="w-full h-9 px-3 text-sm border border-[#CBD5E1] rounded bg-white text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Escrow Receiver UPI ID *</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={receiverUpi}
                  onChange={(e) => {
                    setReceiverUpi(e.target.value);
                    setVpaVerified(false);
                  }}
                  required
                  className="w-full h-9 px-3 font-mono text-xs border border-[#CBD5E1] rounded bg-white text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (receiverUpi.includes('@')) {
                      setVpaVerified(true);
                      setFormError(null);
                    } else {
                      setFormError('Enter a valid UPI VPA containing "@".');
                    }
                  }}
                  className="px-3 h-9 text-xs font-medium text-[#1E3E62] border border-[#CBD5E1] hover:bg-slate-50 rounded whitespace-nowrap shrink-0"
                >
                  Check VPA
                </button>
              </div>
              {vpaVerified && (
                <div className="mt-1 text-[11px] text-[#00875A] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Demo VPA Format Verified: {receiverName.toUpperCase()}</span>
                </div>
              )}
            </div>
          </div>

          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded p-4 text-xs text-slate-600 leading-relaxed">
            <span className="font-semibold text-[#0B192C]">Fiduciary Compliance Notice: </span>
            First installment cycle begins 15 days post-joining confirmation. Dual-admin authorization is enabled by default, and early payout draws require 2-of-2 multi-signature ledger validation.
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-[#CBD5E1] hover:bg-slate-50 rounded"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0B192C] bg-white border border-[#CBD5E1] hover:bg-slate-50 rounded"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{draftSavedNotice ? 'Draft Saved' : 'Save Draft'}</span>
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded transition-colors"
              >
                Finalize &amp; Deploy Ledger
              </button>
            </div>
          </div>
        </form>

        {/* Right Column: Registration Card & Live Member Invitation Pass */}
        <div className="xl:col-span-4 space-y-5">
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-sm text-[#0B192C]">Ledger Registration Card</h3>
              <span className="text-[11px] font-semibold text-[#00875A]">Ready to Deploy</span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-[#E2E8F0]">
                <span className="text-slate-500">Unique Group ID</span>
                <button
                  type="button"
                  onClick={() => handleCopy('id', generatedGroupCode)}
                  className="font-mono font-semibold text-[#0B192C] inline-flex items-center gap-1.5 hover:text-[#1E3E62]"
                >
                  <span>{generatedGroupCode}</span>
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                </button>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#E2E8F0]">
                <span className="text-slate-500">Access Invite Code</span>
                <button
                  type="button"
                  onClick={() => handleCopy('invite', generatedInviteCode)}
                  className="font-mono font-semibold text-[#1E3E62] inline-flex items-center gap-1.5 hover:underline"
                >
                  <span>{generatedInviteCode}</span>
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                </button>
              </div>
              {copiedKey && <div className="text-[11px] text-[#00875A]">Copied {copiedKey} to clipboard.</div>}
            </div>

            {/* Escrow Composition Bar */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">Escrow Composition Ratio</span>
                <span className="font-mono text-[11px] text-slate-500">Principal vs. Dividend</span>
              </div>
              <div className="h-2.5 w-full rounded bg-[#F1F5F9] overflow-hidden flex">
                <div className="bg-[#0B192C]" style={{ width: `${principalRatio}%` }} />
                <div className="bg-[#00875A]" style={{ width: `${dividendRatio}%` }} />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-600">
                <span>Principal ({principalRatio.toFixed(1)}%)</span>
                <span>Returns ({dividendRatio.toFixed(1)}%)</span>
              </div>
            </div>
          </div>

          {/* Live Member Invitation Preview */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0B192C]">
                <MessageSquare className="w-4 h-4 text-[#00875A]" />
                <span>Member Invitation Pass</span>
              </div>
              <span className="text-[11px] text-slate-500">Live Preview</span>
            </div>

            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded p-4 text-xs text-slate-700 space-y-2 leading-relaxed">
              <div className="font-semibold text-[#0B192C]">COMMTEE Institutional Invitation</div>
              <p>
                Namaste! You have been nominated to participate in{' '}
                <strong className="text-[#0B192C]">{groupName || 'New Committee'}</strong>.
              </p>
              <div className="font-mono text-[11px] space-y-1 text-slate-600 pt-1">
                <div>· Group ID: {generatedGroupCode}</div>
                <div>· Invite Code: {generatedInviteCode}</div>
                <div>· Installment: {formatCurrency(installmentAmount, notation)} / {frequency}</div>
                <div>· Total Target: {formatCurrency(targetPool, notation)} ({durationMonths} Mo)</div>
                <div>· Escrow UPI: {receiverUpi}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    'WhatsApp message',
                    `COMMTEE Invitation: ${groupName}\nGroup ID: ${generatedGroupCode}\nInvite Code: ${generatedInviteCode}\nInstallment: ${formatCurrency(
                      installmentAmount,
                      notation
                    )} / ${frequency}`
                  )
                }
                className="py-2 px-3 text-xs font-semibold text-white bg-[#00875A] hover:bg-emerald-700 rounded transition-colors"
              >
                Copy WhatsApp Text
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopy('join link', `${window.location.origin}/?join=${generatedInviteCode}`)
                }
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-[#0B192C] border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Copy Join Link</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
