import { LeadStatus, getLeadStatusLabel, normalizeLeadStatus } from '../../core/models/leads.models';

/**
 * Small pure helpers shared by the three role dashboards.
 * Everything here formats REAL API data; no dashboard may render placeholder people, numbers or dates.
 */

export interface PipelineRow {
  status: LeadStatus;
  label: string;
  count: number;
  percent: number;
  barClass: string;
}

const PIPELINE_BAR: Record<LeadStatus, string> = {
  [LeadStatus.New]: 'bg-sky-500',
  [LeadStatus.Interested]: 'bg-violet-500',
  [LeadStatus.Contacted]: 'bg-amber-500',
  [LeadStatus.FollowUp]: 'bg-orange-500',
  [LeadStatus.Converted]: 'bg-emerald-500',
  [LeadStatus.NotInterested]: 'bg-rose-400',
};

export function buildPipeline(counts: Partial<Record<LeadStatus, number>>): PipelineRow[] {
  const statuses = [
    LeadStatus.New,
    LeadStatus.Interested,
    LeadStatus.Contacted,
    LeadStatus.FollowUp,
    LeadStatus.Converted,
    LeadStatus.NotInterested,
  ];
  const total = statuses.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
  return statuses.map((status) => {
    const count = counts[status] ?? 0;
    return {
      status,
      label: getLeadStatusLabel(status),
      count,
      percent: total > 0 ? Math.round((count / total) * 100) : 0,
      barClass: PIPELINE_BAR[status],
    };
  });
}

/** "just now", "5m ago", "3h ago", "Yesterday", "Nov 28" — computed from the real timestamp. */
export function formatRelative(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (isNaN(date.getTime())) return '—';

  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (date >= startOfToday) return `${Math.floor(seconds / 3600)}h ago`;

  const startOfYesterday = new Date(startOfToday.getTime() - 86_400_000);
  if (date >= startOfYesterday) return 'Yesterday';

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}

export function initials(name: string | null | undefined): string {
  if (!name || !name.trim()) return '?';
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : parts[0].slice(0, 2).toUpperCase();
}

const AVATAR_COLORS = ['bg-purple-600', 'bg-indigo-600', 'bg-amber-600', 'bg-emerald-600', 'bg-sky-600', 'bg-rose-600'];

/** Stable color per person/lead name (not per row index, so a name keeps its color across reloads). */
export function avatarColor(seed: string | null | undefined): string {
  const text = seed ?? '';
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function isStatus(value: unknown, status: LeadStatus): boolean {
  return normalizeLeadStatus(value) === status;
}
