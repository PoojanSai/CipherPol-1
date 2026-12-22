import { SEED_REPORTS } from '../data/samples';
import type { VerificationReport } from '../types/verification';

const REPORTS_KEY = 'cipherpol_reports_v1';

export function loadReports(): VerificationReport[] {
  try {
    const raw = window.localStorage.getItem(REPORTS_KEY);
    if (!raw) return SEED_REPORTS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return SEED_REPORTS;
    return parsed as VerificationReport[];
  } catch {
    return SEED_REPORTS;
  }
}

export function saveReports(reports: VerificationReport[]): void {
  try {
    window.localStorage.setItem(REPORTS_KEY, JSON.stringify(reports));
  } catch {
    try {
      const trimmed = reports.map((r, idx) =>
        idx > 2 && r.mediaUrl?.startsWith('data:') ? { ...r, mediaUrl: undefined } : r
      );
      window.localStorage.setItem(REPORTS_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }
}
