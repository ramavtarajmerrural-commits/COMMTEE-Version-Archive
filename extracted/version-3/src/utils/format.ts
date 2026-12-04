import { Language, NotationMode } from '../types';

export function formatCurrency(
  amount: number,
  notation: NotationMode = 'indian',
  options?: { compact?: boolean; showSign?: boolean; decimals?: number }
): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : options?.showSign && amount > 0 ? '+' : '';
  const decimals = options?.decimals ?? 0;

  if (options?.compact) {
    if (notation === 'indian') {
      if (abs >= 10000000) {
        return `${sign}₹${(abs / 10000000).toFixed(2)} Cr`;
      }
      if (abs >= 100000) {
        return `${sign}₹${(abs / 100000).toFixed(2)} L`;
      }
    } else {
      if (abs >= 1000000) {
        return `${sign}₹${(abs / 1000000).toFixed(2)}M`;
      }
      if (abs >= 1000) {
        return `${sign}₹${(abs / 1000).toFixed(1)}K`;
      }
    }
  }

  const locale = notation === 'indian' ? 'en-IN' : 'en-US';
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);

  return `${sign}₹${formatted}`;
}

export function generateAuditHash(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  return `0x${hex.slice(0, 4)}...${hex.slice(4, 8)}`;
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const dict: Record<string, { en: string; hi: string }> = {
  brandSub: { en: 'Ledger Core', hi: 'लेजर कोर' },
  overview: { en: 'Overview', hi: 'अवलोकन' },
  dashboard: { en: 'Executive Dashboard', hi: 'कार्यकारी डैशबोर्ड' },
  quickPay: { en: 'Quick Pay Installments', hi: 'त्वरित किश्त भुगतान' },
  committeeOps: { en: 'Committee Operations', hi: 'कमेटी संचालन' },
  createGroup: { en: 'Create New Group', hi: 'नया समूह बनाएँ' },
  joinByCode: { en: 'Join by Code', hi: 'कोड से जुड़ें' },
  memberSpace: { en: 'Member Passbook Space', hi: 'सदस्य पासबुक' },
  approvalsSection: { en: 'Approvals & Ledger', hi: 'स्वीकृति एवं बहीखाता' },
  dualApproval: { en: 'Dual-Approval Desk', hi: 'दोहरी स्वीकृति डेस्क' },
  digitalPassbook: { en: 'Digital Passbook & Ledger', hi: 'डिजिटल पासबुक और लेजर' },
  financialEngine: { en: 'Financial Engine', hi: 'वित्तीय गणना इंजन' },
  calcEngines: { en: 'Calculation Engines', hi: 'गणना एवं नीलामी इंजन' },
  governance: { en: 'Platform Governance', hi: 'प्लेटफ़ॉर्म प्रशासन' },
  masterPanel: { en: 'Master Creator Panel', hi: 'मास्टर क्रिएटर पैनल' },
  quickPayBtn: { en: 'Quick Pay', hi: 'त्वरित भुगतान' },
  mainAdmin: { en: 'Main Admin', hi: 'मुख्य व्यवस्थापक' },
  fiduciaryOversight: { en: 'Fiduciary Oversight & Operations', hi: 'न्यासी निगरानी और संचालन' },
  pendingSignOffs: { en: 'Immediate Compliance Sign-offs Required', hi: 'तत्काल अनुपालन स्वीकृति आवश्यक' },
  exportCsv: { en: 'Export CSV', hi: 'CSV निर्यात' },
  disburseBids: { en: 'Disburse Bids', hi: 'बोली वितरण' },
  reconciliationDossier: { en: 'Reconciliation Dossier', hi: 'मिलान विवरण' },
  totalPoolValue: { en: 'Active Escrow Pool', hi: 'सक्रिय एस्क्रो पूल' },
  cycleCollection: { en: 'Cycle Collection Rate', hi: 'चक्र संग्रह दर' },
  pendingApprovals: { en: 'Pending Clearances', hi: 'लंबित स्वीकृतियाँ' },
  accruedDividends: { en: 'Distributable Dividends', hi: 'वितरण योग्य लाभांश' },
};

export function t(key: string, lang: Language): string {
  const entry = dict[key];
  if (!entry) return key;
  return entry[lang] ?? entry.en;
}
