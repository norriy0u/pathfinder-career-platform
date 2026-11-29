import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  CircleDashed,
  ClipboardCheck,
  Cpu,
  FileText,
  FolderGit2,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { EvidenceStatus, GapMatchStatus, ProvenanceInfo, ProvenanceLabel } from '@shared/types';

const PROVENANCE_STYLES: Record<
  ProvenanceLabel,
  { bg: string; text: string; border: string; Icon: typeof Sparkles }
> = {
  'Verified source': {
    bg: 'bg-[#E6F6F4]',
    text: 'text-[#0F766E]',
    border: 'border-[#A7DFD9]',
    Icon: ShieldCheck,
  },
  'Public job description': {
    bg: 'bg-[#EBF2FE]',
    text: 'text-[#1D4ED8]',
    border: 'border-[#BDD4FC]',
    Icon: FileText,
  },
  'Industry-level expectation': {
    bg: 'bg-[#F2EFFA]',
    text: 'text-[#5B4B8A]',
    border: 'border-[#D8CFF0]',
    Icon: Building2,
  },
  'Curated PATHFINDER data': {
    bg: 'bg-[#EAF5F8]',
    text: 'text-[#155E75]',
    border: 'border-[#BAE0EB]',
    Icon: BookOpenCheck,
  },
  'AI-generated suggestion': {
    bg: 'bg-[#FEF4E2]',
    text: 'text-[#9A4707]',
    border: 'border-[#F8D89E]',
    Icon: Sparkles,
  },
  'Rule-based (no AI)': {
    bg: 'bg-[#F1F5F9]',
    text: 'text-[#334155]',
    border: 'border-[#CBD5E1]',
    Icon: Cpu,
  },
};

export function ProvenanceBadge({
  provenance,
  compact = false,
}: {
  provenance?: ProvenanceInfo;
  compact?: boolean;
}) {
  if (!provenance) return null;
  const cfg = PROVENANCE_STYLES[provenance.label] || PROVENANCE_STYLES['Rule-based (no AI)'];
  const Icon = cfg.Icon;
  const datePart = provenance.retrievedAt ? ` · ${provenance.retrievedAt.slice(0, 10)}` : '';
  const titleText = `${provenance.label} — ${provenance.source}${datePart}${provenance.note ? ` (${provenance.note})` : ''}`;

  return (
    <span
      title={titleText}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.bg} ${cfg.text} ${cfg.border}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{provenance.label}</span>
      {!compact && provenance.source && (
        <span className="hidden sm:inline opacity-80 truncate max-w-[200px]">· {provenance.source}</span>
      )}
    </span>
  );
}

const EVIDENCE_STYLES: Record<
  EvidenceStatus,
  { label: string; bg: string; text: string; border: string; Icon: typeof CheckCircle2 }
> = {
  demonstrated: {
    label: 'Demonstrated',
    bg: 'bg-[#E6F6F4]',
    text: 'text-[#0F766E]',
    border: 'border-[#99DBD4]',
    Icon: Award,
  },
  project_supported: {
    label: 'Project-Supported',
    bg: 'bg-[#E6F6F4]',
    text: 'text-[#0F766E]',
    border: 'border-[#99DBD4]',
    Icon: FolderGit2,
  },
  assessed: {
    label: 'Assessed',
    bg: 'bg-[#EBF2FE]',
    text: 'text-[#1D4ED8]',
    border: 'border-[#BDD4FC]',
    Icon: ClipboardCheck,
  },
  self_reported: {
    label: 'Self-Reported',
    bg: 'bg-[#F2EFFA]',
    text: 'text-[#5B4B8A]',
    border: 'border-[#D8CFF0]',
    Icon: UserCheck,
  },
  inferred: {
    label: 'Inferred (Unverified)',
    bg: 'bg-[#FEF4E2]',
    text: 'text-[#9A4707]',
    border: 'border-[#F7D79A]',
    Icon: Sparkles,
  },
  not_assessed: {
    label: 'Not Assessed',
    bg: 'bg-[#F1F5F9]',
    text: 'text-[#475569]',
    border: 'border-[#CBD5E1]',
    Icon: CircleDashed,
  },
};

export function EvidenceBadge({ status }: { status: EvidenceStatus }) {
  const cfg = EVIDENCE_STYLES[status] || EVIDENCE_STYLES.not_assessed;
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.bg} ${cfg.text} ${cfg.border}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

const GAP_STYLES: Record<
  GapMatchStatus,
  { label: string; bg: string; text: string; border: string; Icon: typeof CheckCircle2 }
> = {
  strong: {
    label: 'Strong Match',
    bg: 'bg-[#E6F6F4]',
    text: 'text-[#0F766E]',
    border: 'border-[#99DBD4]',
    Icon: CheckCircle2,
  },
  partial: {
    label: 'Partial / Unverified',
    bg: 'bg-[#FEF4E2]',
    text: 'text-[#9A4707]',
    border: 'border-[#F7D79A]',
    Icon: AlertTriangle,
  },
  gap: {
    label: 'Skill Gap',
    bg: 'bg-[#FDECEC]',
    text: 'text-[#B91C1C]',
    border: 'border-[#F8BABA]',
    Icon: AlertTriangle,
  },
  unassessed: {
    label: 'Unassessed',
    bg: 'bg-[#F1F5F9]',
    text: 'text-[#334155]',
    border: 'border-[#CBD5E1]',
    Icon: CircleDashed,
  },
};

export function GapStatusBadge({ status }: { status: GapMatchStatus }) {
  const cfg = GAP_STYLES[status];
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.bg} ${cfg.text} ${cfg.border}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
