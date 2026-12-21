import type { StepId } from '../types';

interface TopBarProps {
  activeStep: StepId;
  maxUnlockedStep: StepId;
  logCount: number;
  onSelectStep: (step: StepId) => void;
  onJumpToLog: () => void;
  onResetSession: () => void;
}

const STEP_ITEMS: { id: StepId; label: string }[] = [
  { id: 1, label: '01. Nhập tài liệu' },
  { id: 2, label: '02. Kiểm tra' },
  { id: 3, label: '03. Giáo án & Đề' },
];

export function TopBar({
  activeStep,
  maxUnlockedStep,
  logCount,
  onSelectStep,
  onJumpToLog,
  onResetSession,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--color-line)] bg-[var(--color-surface)]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onSelectStep(1)}
          className="text-lg font-bold tracking-tight text-[var(--color-accent)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          EduPlan AI
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label="Quy trình 3 bước" className="hidden md:flex items-center gap-6">
          {STEP_ITEMS.map((item) => {
            const isActive = activeStep === item.id;
            const isUnlocked = item.id <= maxUnlockedStep;
            return (
              <button
                key={item.id}
                type="button"
                disabled={!isUnlocked}
                onClick={() => onSelectStep(item.id)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'text-[var(--color-accent)]'
                    : isUnlocked
                      ? 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer'
                      : 'text-[var(--color-ink-subtle)]/55 cursor-not-allowed'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--color-accent)]"
                  />
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onJumpToLog}
            className="py-2 text-sm font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Nhật ký{logCount > 0 ? ` (${logCount})` : ''}
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onResetSession}
            className="rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Phiên mới
          </button>
        </div>
      </div>
    </header>
  );
}
