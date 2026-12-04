import React, { useState } from 'react';
import { X, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';
import { useCommtee } from '../context/CommteeContext';
import { usePermissions } from '../hooks/usePermissions';

interface JoinByCodeModalProps {
  open: boolean;
  onClose: () => void;
}

export const JoinByCodeModal: React.FC<JoinByCodeModalProps> = ({ open, onClose }) => {
  const { state, joinGroupByCode } = useCommtee();
  const { assignment } = usePermissions();
  const [code, setCode] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    const res = joinGroupByCode(code, assignment);
    setFeedback(res);
    if (res.ok) {
      setTimeout(() => {
        setCode('');
        setFeedback(null);
        onClose();
      }, 1100);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white border border-[#CBD5E1] rounded-lg shadow-lg w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#1E3E62]" />
            <h2 className="font-display font-semibold text-base text-[#0B192C]">Request Committee Joining</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-sm text-slate-600 leading-relaxed">
            Enter the institutional invite code issued by your Committee Admin. Joining requests are routed to the Dual-Approval Desk for Main Admin &amp; Co-Admin authorization (Managers cannot approve joining).
          </p>

          <div>
            <label htmlFor="invite-code-input" className="block text-xs font-medium text-slate-700 mb-1.5">
              Committee Invite Code
            </label>
            <input
              id="invite-code-input"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. GANESH-8924"
              className="w-full h-10 px-3 font-mono text-sm border border-[#CBD5E1] rounded bg-white text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
              autoFocus
            />
          </div>

          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded p-3 text-xs text-slate-600 space-y-1.5">
            <div className="font-medium text-slate-700">Active Committees Available</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px]">
              {state.groups.slice(0, 3).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setCode(g.inviteCode)}
                  className="text-[#1E3E62] hover:underline"
                >
                  {g.inviteCode}
                </button>
              ))}
            </div>
          </div>

          {feedback && (
            <div
              className={`flex items-start gap-2 p-3 rounded text-xs border ${
                feedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {feedback.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#CBD5E1] rounded hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded"
            >
              Submit Joining Request
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

