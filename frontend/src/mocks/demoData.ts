import {
  EvidenceItem,
  Incident,
  ReportRecord,
  TimelineEvent,
  UserProfile,
} from '../types';

export const DEMO_USER: UserProfile = {
  id: 'demo-user-001',
  name: 'Asha Verma (Demo Preview)',
  email: 'asha.demo@example.org',
  email_verified: true,
  external_ai_consent: false,
  created_at: '2026-12-01T09:00:00Z',
  updated_at: '2026-12-01T09:00:00Z',
};

export const DEMO_INCIDENTS: Incident[] = [
  {
    id: 'inc-001',
    case_code: 'JR-20260014',
    title: 'Repeated threatening messages on Instagram',
    description:
      'Received multiple direct messages from an unknown account containing threats and personal details.',
    platform: 'Instagram',
    incident_date: '2026-12-03',
    status: 'active',
    updated_at: '2026-12-10T14:20:00Z',
    created_at: '2026-12-04T09:15:00Z',
  },
];

export const DEMO_EVIDENCE: EvidenceItem[] = [];
export const DEMO_TIMELINE: TimelineEvent[] = [];
export const DEMO_REPORTS: ReportRecord[] = [];
