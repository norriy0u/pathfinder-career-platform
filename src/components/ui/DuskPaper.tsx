import { useState, type ReactNode } from 'react';
import { Info, Loader2 } from 'lucide-react';

export function PillButton({
  children,
  variant = 'primary',
  journey = 'advance',
  size = 'md',
  loading = false,
  className = '',
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  journey?: 'discover' | 'advance';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}) {
  const sizeCls =
    size === 'sm' ? 'px-3.5 py-1.5 text-xs' : size === 'lg' ? 'px-6 py-3 text-base' : 'px-4.5 py-2.5 text-sm';

  const primaryBg =
    journey === 'discover'
      ? 'bg-[#D95D39] hover:bg-[#C04A28] text-white shadow-sm'
      : 'bg-[#1D4E68] hover:bg-[#153C50] text-white shadow-sm';

  const variantCls =
    variant === 'primary'
      ? primaryBg
      : variant === 'secondary'
        ? 'bg-white hover:bg-[#F5EFE6] text-[#1A1D2E] border border-[#DDD3C3]'
        : variant === 'danger'
          ? 'bg-[#B91C1C] hover:bg-[#991B1B] text-white'
          : 'bg-transparent hover:bg-[#EFE7DA] text-[#1A1D2E]';

  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-200 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${sizeCls} ${variantCls} ${className}`}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Card({
  children,
  clay = false,
  className = '',
}: {
  children: ReactNode;
  clay?: boolean;
  className?: string;
}) {
  return <div className={`${clay ? 'dp-clay' : 'dp-card'} p-5 sm:p-6 ${className}`}>{children}</div>;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="dp-card p-8 text-center flex flex-col items-center gap-3 max-w-lg mx-auto">
      <div className="w-12 h-12 rounded-2xl bg-[#F2ECE2] flex items-center justify-center text-[#1D4E68]">{icon}</div>
      <h3 className="font-display text-lg font-bold text-[#1A1D2E]">{title}</h3>
      <p className="text-sm text-[#4E546C] leading-relaxed">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  accentWord,
  subtitle,
  journey = 'advance',
  rightSlot,
}: {
  eyebrow?: string;
  title: string;
  accentWord?: string;
  subtitle?: string;
  journey?: 'discover' | 'advance';
  rightSlot?: ReactNode;
}) {
  const accentColor = journey === 'discover' ? 'text-[#D95D39]' : 'text-[#0F766E]';
  const parts = accentWord && title.includes(accentWord) ? title.split(accentWord) : null;

  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div>
        {eyebrow && (
          <p className={`text-xs font-bold uppercase tracking-wider mb-1 ${accentColor}`}>{eyebrow}</p>
        )}
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1A1D2E] tracking-tight">
          {parts ? (
            <>
              {parts[0]}
              <span className={`italic ${accentColor}`}>{accentWord}</span>
              {parts[1]}
            </>
          ) : (
            title
          )}
        </h1>
        {subtitle && <p className="text-sm sm:text-base text-[#4E546C] mt-1.5 max-w-2xl">{subtitle}</p>}
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
}

export function EvidenceCoverageMeter({
  strongCount,
  partialCount,
  totalRequirements,
  verifiedEvidenceCount,
  coverageIndexPercent,
  formulaNote,
}: {
  strongCount: number;
  partialCount: number;
  totalRequirements: number;
  verifiedEvidenceCount: number;
  coverageIndexPercent: number;
  formulaNote: string;
}) {
  const [showMethod, setShowMethod] = useState(false);
  const strongPct = totalRequirements ? Math.round((strongCount / totalRequirements) * 100) : 0;
  const partialPct = totalRequirements ? Math.round((partialCount / totalRequirements) * 100) : 0;

  return (
    <div className="rounded-2xl border border-[#E5DCCD] bg-[#FAF7F2] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div>
          <p className="text-sm font-semibold text-[#1A1D2E]">
            {verifiedEvidenceCount} of {totalRequirements} requirements have verified evidence
          </p>
          <p className="text-xs text-[#4E546C]">
            {strongCount} strong · {partialCount} partial/unverified · {Math.max(0, totalRequirements - strongCount - partialCount)} gap/unassessed
          </p>
        </div>
        <div className="group relative flex items-center gap-1.5">
          <span className="font-mono-code text-sm font-bold text-[#1D4E68] bg-white border border-[#E5DCCD] px-2.5 py-1 rounded-full">
            Coverage Index: {coverageIndexPercent}%
          </span>
          <button
            type="button"
            onClick={() => setShowMethod((v) => !v)}
            title={formulaNote}
            aria-expanded={showMethod}
            aria-label={`Toggle Evidence Coverage Index method: ${formulaNote}`}
            className="text-[#4E546C] hover:text-[#1A1D2E] p-1 rounded-full cursor-pointer"
          >
            <Info className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="h-3 w-full rounded-full bg-[#E6DEC8] overflow-hidden flex" aria-hidden="true">
        <div className="bg-[#0F766E] h-full transition-all duration-300" style={{ width: `${strongPct}%` }} />
        <div className="bg-[#E59838] h-full transition-all duration-300" style={{ width: `${partialPct}%` }} />
      </div>
      <p className="text-[11px] text-[#666D86] mt-2">{formulaNote}</p>
      {showMethod && (
        <div className="mt-2 rounded-xl bg-white border border-[#E5DCCD] p-2.5 text-xs text-[#1A1D2E]">
          <strong>Deterministic Evidence Method:</strong> Strong verified matches (`assessed`, `demonstrated`, `project_supported` at target level) carry `1.0` weight; partial or unverified (`self_reported`, `inferred`, lower-level) carry `0.45` weight; missing/unassessed carry `0`. Not a hiring odds score.
        </div>
      )}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="dp-card p-6 animate-pulse space-y-3" aria-hidden="true">
      <div className="h-4 w-1/3 bg-[#EDE5D7] rounded" />
      <div className="h-6 w-2/3 bg-[#EDE5D7] rounded" />
      <div className="h-16 w-full bg-[#F5EFE6] rounded-xl" />
    </div>
  );
}
