import { describe, expect, it } from 'vitest';
import {
  ActivityActionType,
  getActivityLabel,
  LeadStatus,
  MessageDirection,
  normalizeActivityType,
  normalizeMessageDirection,
} from '../../core/models/leads.models';
import { avatarColor, buildPipeline, formatRelative, initials } from './dashboard-widgets';

describe('dashboard widgets', () => {
  const now = new Date(2026, 11, 1, 15, 0, 0); // Dec 1 2026, 15:00 local

  it('formats relative times from the real timestamp (no fixed "Yesterday" for older dates)', () => {
    expect(formatRelative(new Date(2026, 11, 1, 14, 59, 30).toISOString(), now)).toBe('just now');
    expect(formatRelative(new Date(2026, 11, 1, 14, 30).toISOString(), now)).toBe('30m ago');
    expect(formatRelative(new Date(2026, 11, 1, 9, 0).toISOString(), now)).toBe('6h ago');
    expect(formatRelative(new Date(2026, 10, 30, 22, 0).toISOString(), now)).toBe('Yesterday');
    const older = formatRelative(new Date(2026, 10, 20, 10, 0).toISOString(), now);
    expect(older).not.toBe('Yesterday');
    expect(older).toContain('20');
    expect(formatRelative(null, now)).toBe('—');
    expect(formatRelative('not-a-date', now)).toBe('—');
  });

  it('builds pipeline percentages from counts and handles an empty tenant', () => {
    const rows = buildPipeline({ [LeadStatus.New]: 3, [LeadStatus.Converted]: 1 });
    expect(rows).toHaveLength(6);
    expect(rows.find((r) => r.status === LeadStatus.New)?.percent).toBe(75);
    expect(rows.find((r) => r.status === LeadStatus.Converted)?.percent).toBe(25);
    expect(buildPipeline({}).every((r) => r.count === 0 && r.percent === 0)).toBe(true);
  });

  it('derives initials and a stable avatar color per name', () => {
    expect(initials('Anil Kumar')).toBe('AK');
    expect(initials('Zoe')).toBe('ZO');
    expect(initials('')).toBe('?');
    expect(avatarColor('Anil Kumar')).toBe(avatarColor('Anil Kumar'));
  });
});

describe('enum normalizers (REST sends names, SignalR sends numbers)', () => {
  it('normalizes activity types from both wire formats', () => {
    expect(normalizeActivityType('LeadCreated')).toBe(ActivityActionType.LeadCreated);
    expect(normalizeActivityType('kanbanmoved')).toBe(ActivityActionType.KanbanMoved);
    expect(normalizeActivityType(7)).toBe(ActivityActionType.KanbanMoved);
    expect(normalizeActivityType('8')).toBe(ActivityActionType.WhatsAppMessageSent);
    expect(normalizeActivityType('Bogus')).toBeNull();
    expect(getActivityLabel('WhatsAppMessageReceived')).toBe('WhatsApp Message Received');
    expect(getActivityLabel(undefined)).toBe('Activity Logged');
  });

  it('normalizes message direction from both wire formats', () => {
    expect(normalizeMessageDirection('Outbound')).toBe(MessageDirection.Outbound);
    expect(normalizeMessageDirection(1)).toBe(MessageDirection.Inbound);
    expect(normalizeMessageDirection('inbound')).toBe(MessageDirection.Inbound);
    expect(normalizeMessageDirection(null)).toBeNull();
  });
});
