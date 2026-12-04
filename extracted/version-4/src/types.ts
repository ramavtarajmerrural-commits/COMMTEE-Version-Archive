import { DualApprovalRecord } from './types/roles';

export type Language = 'en' | 'hi';
export type NotationMode = 'indian' | 'standard';

export type NavView =
  | 'dashboard'
  | 'quick-pay'
  | 'create-group'
  | 'dual-approval'
  | 'passbook'
  | 'calculation-engines'
  | 'member-space'
  | 'master-panel';

export type SignerRole = 'admin1' | 'admin2';

export interface CommitteeGroup {
  id: string;
  code: string;
  inviteCode: string;
  name: string;
  nameHi: string;
  membersCount: number;
  maxMembers: number;
  durationMonths: number;
  currentCycle: number;
  installmentAmount: number;
  grossPoolValue: number;
  frequency: 'Monthly' | 'Fortnightly';
  interestRatePa: number;
  foremanCommissionPct: number;
  advanceSurchargePct: number;
  graceDays: number;
  penaltyFlat: number;
  receiverName: string;
  receiverUpi: string;
  status: 'Active' | 'Auction Live' | 'Closed';
  nextAuctionDate: string;
  collectedThisCycle: number;
  modelType: 'Auction Committee' | 'Fixed Interest ROSCA' | 'Lottery Draw' | 'Fixed-Slab';
}

export interface DueInstallment {
  id: string;
  groupId: string;
  groupName: string;
  slotNumber: string;
  cycleLabel: string;
  baseAmount: number;
  lateFee: number;
  tier2Penalty: number;
  dueDate: string;
  status: 'Overdue' | 'Due Soon' | 'Scheduled' | 'Paid';
  graceRemainingLabel: string;
  paidAt?: string;
  utr?: string;
  paymentMode?: 'UPI' | 'IMPS' | 'Cash';
}

export interface PendingVerification {
  id: string;
  batchId: string;
  memberName: string;
  memberId: string;
  groupId: string;
  groupName: string;
  amount: number;
  mode: 'UPI Transfer' | 'Cash Collection' | 'RTGS / IMPS';
  reference: string;
  submittedAt: string;
  status: 'Pending' | 'Approved' | 'Flagged';
  approvedBy?: string;
  note?: string;
  submittedByUid?: string;
}

export interface WithdrawalRequest {
  id: string;
  ruleCode: string;
  memberName: string;
  memberId: string;
  kycStatus: string;
  groupId: string;
  groupName: string;
  cycleLabel: string;
  claimType: 'Advance Claim' | 'Prized Bid Payout' | 'Early Exit';
  grossContributed: number;
  dividendAccrued: number;
  surchargeDeduction: number;
  foremanFee: number;
  netPayout: number;
  requestedAt: string;
  admin1Signed: boolean;
  admin1SignedAt?: string;
  admin2Signed: boolean;
  admin2SignedAt?: string;
  status: 'Awaiting Dual-Sign' | 'Disbursed' | 'Rejected';
  initiatedByUid?: string;
  dualApprovalRequestId?: string;
  rejectionReason?: string;
}

export interface LedgerEntry {
  id: string;
  date: string;
  txnId: string;
  accountId: string;
  accountName: string;
  groupId: string;
  type:
    | 'Installment Deposit'
    | 'Penalty Assessment'
    | 'Interest Dividend'
    | 'Advance Withdrawal'
    | 'Foreman Commission';
  narration: string;
  subNarration: string;
  debit: number;
  credit: number;
  penalty: number;
  interest: number;
  runningBalance: number;
  mode: 'UPI' | 'IMPS' | 'Cash' | 'System';
  status: 'Verified' | 'Immutable Finalized' | 'Auto-Applied' | 'Dual-Approval Pending';
  approverAudit: string;
}

export interface AuctionRoundRecord {
  id: string;
  groupId: string;
  cycleNumber: number;
  date: string;
  winnerName: string;
  winnerUnit: string;
  discountPct: number;
  discountAmount: number;
  foremanFee: number;
  dividendPool: number;
  perMemberDividend: number;
  netWinnerPayout: number;
  nextCycleDue: number;
}

export interface SigningLogEntry {
  id: string;
  timestamp: string;
  signer: string;
  action: string;
  targetId: string;
  hash: string;
}

export interface PromoBanner {
  id: string;
  sponsor: string;
  placement: string;
  impressions: number;
  monthlyRevenue: number;
  active: boolean;
}

export interface BroadcastMessage {
  id: string;
  title: string;
  audience: string;
  sentAt: string;
  channel: 'In-App & SMS' | 'WhatsApp Official' | 'Admin Console';
}

export interface CommteeState {
  language: Language;
  notation: NotationMode;
  activeGroupId: string;
  activeView: NavView;
  currentSigner: SignerRole;
  maintenanceMode: boolean;
  groups: CommitteeGroup[];
  dueInstallments: DueInstallment[];
  pendingVerifications: PendingVerification[];
  withdrawalRequests: WithdrawalRequest[];
  ledgerEntries: LedgerEntry[];
  auctionHistory: AuctionRoundRecord[];
  signingLogs: SigningLogEntry[];
  banners: PromoBanner[];
  broadcasts: BroadcastMessage[];
  dualApprovalRecords: DualApprovalRecord[];
}
