import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import type { ExtractedContent, ExtractionScope, PdfMeta } from '../types';
import { formatBytes } from '../utils/exporters';

interface Step2ReviewProps {
  pdfMeta: PdfMeta | null;
  pdfPreviewUrl: string | null;
  scope: ExtractionScope;
  extracted: ExtractedContent;
  attemptNumber: number;
  lastResolutionNote: string;
  isReextracting: boolean;
  isGeneratingPlan: boolean;
  error: string | null;
  onChangeScope: (next: ExtractionScope) => void;
  onBackToStep1: () => void;
  onReextract: (feedbackNote: string) => void;
  onConfirmAndGenerate: () => void;
}

export function Step2Review({
  pdfMeta,
  pdfPreviewUrl,
  scope,
  extracted,
  attemptNumber,
  lastResolutionNote,
  isReextracting,
  isGeneratingPlan,
  error,
  onChangeScope,
  onBackToStep1,
  onReextract,
  onConfirmAndGenerate,
}: Step2ReviewProps) {
  const [showCorrectionForm, setShowCorrectionForm] = useState(false);
  const [feedbackNote, setFeedbackNote] = useState('');
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [showPdfPreview, setShowPdfPreview] = useState(false);

  const handleSubmitCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackNote.trim()) {
      setFeedbackError('Vui lòng ghi rõ nội dung sai hoặc điều cần AI điều chỉnh (ví dụ: lấy nhầm sang bài 2, chỉ lấy trang 6 đến 10).');
      return;
    }
    setFeedbackError(null);
    onReextract(feedbackNote.trim());
    setFeedbackNote('');
    setShowCorrectionForm(false);
  };

  const matchMeta =
    extracted.scopeMatchStatus === 'matched'
      ? {
          label: 'Khớp phạm vi yêu cầu',
          textClass: 'text-[var(--color-ok)]',
          bgClass: 'bg-[var(--color-ok-soft)] border-[var(--color-ok)]/25',
          Icon: CheckCircle2,
        }
      : extracted.scopeMatchStatus === 'partial'
        ? {
            label: 'Cần lưu ý đối chiếu trang',
            textClass: 'text-[var(--color-warn)]',
            bgClass: 'bg-[var(--color-warn-soft)] border-[var(--color-warn)]/30',
            Icon: AlertTriangle,
          }
        : {
            label: 'Cảnh báo lệch phạm vi',
            textClass: 'text-[var(--color-err)]',
            bgClass: 'bg-[var(--color-err-soft)] border-[var(--color-err)]/30',
            Icon: AlertTriangle,
          };

  const MatchIcon = matchMeta.Icon;

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[var(--color-accent)]">
            Bước 2 trên 3 · Lần trích xuất #{attemptNumber}
          </p>
          <h1 className="mt-1.5 document-serif text-3xl font-semibold tracking-tight text-[var(--color-ink)] [text-wrap:balance]">
            Kiểm tra &amp; xác nhận nội dung vừa trích xuất
          </h1>
          <p className="mt-2 text-[15px] text-[var(--color-ink-muted)] max-w-[68ch]">
            Hệ thống chưa tạo giáo án vội. Vui lòng đối chiếu số bài, số trang và các đề mục dưới đây với sách gốc trước khi cho phép chuyển sang Bước 3.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {pdfPreviewUrl && (
            <button
              type="button"
              onClick={() => setShowPdfPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {showPdfPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showPdfPreview ? 'Ẩn tệp PDF gốc' : 'Xem tệp PDF gốc'}
            </button>
          )}
          <button
            type="button"
            onClick={onBackToStep1}
            disabled={isReextracting || isGeneratingPlan}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Quay lại Bước 1
          </button>
        </div>
      </div>

      {/* Scope Match Summary Strip */}
      <div className={`mb-6 rounded-lg border px-5 py-4 ${matchMeta.bgClass}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className={`inline-flex items-center gap-1.5 text-sm font-semibold ${matchMeta.textClass}`}>
              <MatchIcon className="h-4 w-4 shrink-0" />
              <span>{matchMeta.label}</span>
            </div>
            <p className="text-sm text-[var(--color-ink)] leading-relaxed">
              {extracted.scopeMatchNote}
            </p>
            {lastResolutionNote && (
              <p className="text-xs text-[var(--color-ink-muted)] pt-1">
                Điều chỉnh ở lần trích xuất lại này: <strong className="text-[var(--color-ink)]">{lastResolutionNote}</strong>
              </p>
            )}
          </div>
          {pdfMeta && (
            <div className="text-xs text-[var(--color-ink-muted)] tabular-nums shrink-0 text-left sm:text-right">
              <div className="font-medium text-[var(--color-ink)]">{pdfMeta.fileName}</div>
              <div>
                {formatBytes(pdfMeta.fileSizeBytes)}
                {pdfMeta.totalPages ? ` · ${pdfMeta.totalPages} trang PDF` : ''}
              </div>
              {pdfMeta.slicedInfo && (
                <div className="mt-0.5 text-[var(--color-ink-subtle)]">{pdfMeta.slicedInfo}</div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Location Coordinates Strip */}
      <div className="mb-6 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-[var(--color-line)] bg-[var(--color-line)] sm:grid-cols-3">
        <div className="bg-[var(--color-surface)] px-5 py-4">
          <p className="text-xs text-[var(--color-ink-subtle)]">Bài học / Số bài</p>
          <p className="mt-1 text-base font-semibold text-[var(--color-ink)]">
            {extracted.lessonNumber}: {extracted.lessonName}
          </p>
        </div>
        <div className="bg-[var(--color-surface)] px-5 py-4">
          <p className="text-xs text-[var(--color-ink-subtle)]">Chủ đề / Chương</p>
          <p className="mt-1 text-sm font-medium text-[var(--color-ink)]">
            {extracted.topicOrChapter || 'Chưa ghi rõ chương trong PDF'}
          </p>
        </div>
        <div className="bg-[var(--color-surface)] px-5 py-4">
          <p className="text-xs text-[var(--color-ink-subtle)]">Vị trí trang</p>
          <p className="mt-1 text-sm font-semibold text-[var(--color-accent)] tabular-nums">
            {extracted.bookPages}
          </p>
          <p className="mt-0.5 text-xs text-[var(--color-ink-subtle)] tabular-nums">
            {extracted.pdfPages}
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-md border border-[var(--color-err)]/30 bg-[var(--color-err-soft)] px-4 py-3 text-sm text-[var(--color-err)]"
        >
          {error}
        </div>
      )}

      {/* Content + Optional Side-by-Side PDF */}
      <div className={`grid grid-cols-1 gap-6 ${showPdfPreview && pdfPreviewUrl ? 'xl:grid-cols-12' : ''}`}>
        <div className={showPdfPreview && pdfPreviewUrl ? 'xl:col-span-7' : ''}>
          <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-6 sm:p-8 space-y-7">
            {/* Objectives from textbook */}
            {extracted.learningObjectivesFromBook.length > 0 && (
              <section>
                <h2 className="text-sm font-semibold text-[var(--color-ink)] pb-2 border-b border-[var(--color-line)]">
                  Mục tiêu / Yêu cầu cần đạt ghi trong sách
                </h2>
                <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)] list-disc pl-5">
                  {extracted.learningObjectivesFromBook.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </section>
            )}

            {/* Sections */}
            <section>
              <h2 className="text-sm font-semibold text-[var(--color-ink)] pb-2 border-b border-[var(--color-line)]">
                Các đề mục &amp; nội dung kiến thức đã trích xuất ({extracted.sections.length} mục)
              </h2>
              <div className="mt-4 divide-y divide-[var(--color-line)]">
                {extracted.sections.map((section, idx) => (
                  <div key={idx} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-[15px] font-semibold text-[var(--color-ink)]">
                        {section.heading}
                      </h3>
                      <span className="text-xs font-mono text-[var(--color-ink-subtle)] tabular-nums">
                        {section.pageRef}
                      </span>
                    </div>
                    <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)] list-disc pl-5">
                      {section.summaryPoints.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                    {section.keyTerms.length > 0 && (
                      <p className="mt-2.5 text-xs text-[var(--color-ink-subtle)]">
                        Thuật ngữ cốt lõi: {section.keyTerms.join(' · ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Key Concepts */}
            {extracted.keyConcepts.length > 0 && (
              <section>
                <h2 className="text-sm font-semibold text-[var(--color-ink)] pb-2 border-b border-[var(--color-line)]">
                  Kiến thức trọng tâm / Ghi nhớ
                </h2>
                <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)] list-disc pl-5">
                  {extracted.keyConcepts.map((kc, idx) => (
                    <li key={idx}>{kc}</li>
                  ))}
                </ul>
              </section>
            )}

            {/* Exercises */}
            <section>
              <h2 className="text-sm font-semibold text-[var(--color-ink)] pb-2 border-b border-[var(--color-line)]">
                Hoạt động, câu hỏi &amp; bài tập đã lấy ra ({extracted.exercises.length})
              </h2>
              {extracted.exercises.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--color-ink-subtle)]">
                  Không phát hiện câu hỏi hoặc bài tập riêng biệt trong phạm vi trang này.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[var(--color-line)]">
                  {extracted.exercises.map((ex, idx) => (
                    <div key={idx} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-[var(--color-accent)]">{ex.label}</span>
                        <span className="font-mono text-[var(--color-ink-subtle)] tabular-nums">
                          {ex.pageRef}
                        </span>
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-[var(--color-ink)]">
                        {ex.prompt}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Verbatim source excerpt */}
            {extracted.rawSourceExcerpt && (
              <section className="border-t border-[var(--color-line)] pt-5">
                <h2 className="text-xs font-semibold text-[var(--color-ink-subtle)]">
                  Trích dẫn nguyên văn đầu &amp; cuối để đối chiếu nhanh với sách gốc
                </h2>
                <p className="mt-2 rounded-md bg-[var(--color-canvas)] px-4 py-3 text-sm italic leading-relaxed text-[var(--color-ink-muted)] document-serif">
                  “{extracted.rawSourceExcerpt}”
                </p>
              </section>
            )}
          </div>
        </div>

        {/* Optional Original PDF Viewer */}
        {showPdfPreview && pdfPreviewUrl && (
          <div className="xl:col-span-5">
            <div className="sticky top-20 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--color-line)] px-4 py-2.5 text-xs font-medium text-[var(--color-ink-muted)]">
                <span>Xem đối chiếu tệp PDF gốc</span>
                <a
                  href={pdfPreviewUrl}
                  download={pdfMeta?.fileName || 'sach-giao-khoa.pdf'}
                  className="text-[var(--color-accent)] hover:underline"
                >
                  Tải mở riêng
                </a>
              </div>
              <iframe
                title="Xem trước tệp PDF sách giáo khoa"
                src={pdfPreviewUrl}
                className="h-[640px] w-full bg-[var(--color-canvas)]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Always-Rendered Fixed Bottom Verification Bar for Step 2 */}
      <div
        role="region"
        aria-label="Thanh xác nhận nội dung Bước 2"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-[var(--color-line-strong)] bg-[var(--color-surface)]/95 backdrop-blur-sm shadow-[0_-6px_24px_rgba(20,28,36,0.08)]"
      >
        {/* Collapsible Error Correction Form Drawer */}
        {showCorrectionForm && (
          <div className="border-b border-[var(--color-line)] bg-[var(--color-surface)] max-h-[60vh] overflow-y-auto">
            <form
              onSubmit={handleSubmitCorrection}
              className="mx-auto max-w-[1200px] px-5 py-4 sm:px-8 space-y-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--color-err)]">
                    Ghi chú lỗi trích xuất để AI sửa lại
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                    Ghi chú này sẽ được gửi kèm cho AI để định vị lại và đồng thời được lưu vào Nhật ký kiểm tra cho báo cáo đồ án.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowCorrectionForm(false);
                    setFeedbackError(null);
                  }}
                  aria-label="Đóng form ghi chú lỗi"
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--color-line-strong)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-alt)] hover:text-[var(--color-ink)] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  Đóng
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[var(--color-ink-muted)] mb-1">
                    Tên bài / Chủ đề (có thể sửa nhanh)
                  </label>
                  <input
                    type="text"
                    value={scope.lessonTitle}
                    onChange={(e) => onChangeScope({ ...scope, lessonTitle: e.target.value })}
                    className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--color-ink-muted)] mb-1">
                    Từ trang
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    value={scope.pageFrom}
                    onChange={(e) => onChangeScope({ ...scope, pageFrom: e.target.value })}
                    className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--color-ink-muted)] mb-1">
                    Đến trang
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    value={scope.pageTo}
                    onChange={(e) => onChangeScope({ ...scope, pageTo: e.target.value })}
                    className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="feedback-note"
                  className="block text-xs font-semibold text-[var(--color-ink)] mb-1.5"
                >
                  Mô tả lỗi sai &amp; yêu cầu sửa <span className="text-[var(--color-err)]">*</span>
                </label>
                <textarea
                  id="feedback-note"
                  rows={2}
                  value={feedbackNote}
                  onChange={(e) => setFeedbackNote(e.target.value)}
                  placeholder="Ví dụ: Lấy nhầm sang bài 2 rồi, chỉ lấy đúng trang 6 đến trang 10 (phần Bài 1: Thông tin và xử lý thông tin) và đừng bỏ sót câu hỏi Luyện tập 2."
                  className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)]/75"
                />
                {feedbackError && (
                  <p className="mt-1.5 text-xs text-[var(--color-err)]">{feedbackError}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowCorrectionForm(false);
                    setFeedbackError(null);
                  }}
                  className="rounded-md border border-[var(--color-line-strong)] px-3.5 py-2 text-xs sm:text-sm font-medium text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-alt)] cursor-pointer whitespace-nowrap"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isReextracting}
                  className="inline-flex items-center gap-2 rounded-md bg-[var(--color-err)] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <RefreshCw className={`h-4 w-4 ${isReextracting ? 'animate-spin' : ''}`} />
                  {isReextracting ? 'Đang sửa & trích xuất lại...' : 'Ghi nhận lỗi & Trích xuất lại'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Always-Visible Primary Action Row */}
        <div className="mx-auto max-w-[1200px] px-5 py-3 sm:px-8 sm:py-3.5">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
            <div className="hidden lg:block min-w-0">
              <p className="text-sm font-semibold text-[var(--color-ink)] truncate">
                Xác nhận trước khi tạo Kế hoạch dạy học
              </p>
              <p className="text-xs text-[var(--color-ink-muted)] truncate">
                Chỉ khi bấm xác nhận đúng, hệ thống mới mở Bước 3 để soạn giáo án và bài kiểm tra.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 sm:gap-3 shrink-0">
              <button
                type="button"
                aria-expanded={showCorrectionForm}
                disabled={isReextracting || isGeneratingPlan}
                onClick={() => {
                  setShowCorrectionForm((prev) => !prev);
                  setFeedbackError(null);
                }}
                className={`inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-md border px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                  showCorrectionForm
                    ? 'border-[var(--color-err)] bg-[var(--color-err-soft)] text-[var(--color-err)]'
                    : 'border-[var(--color-err)]/45 bg-[var(--color-surface)] text-[var(--color-err)] hover:bg-[var(--color-err-soft)]'
                }`}
              >
                {showCorrectionForm ? (
                  <ChevronDown className="h-4 w-4 shrink-0" />
                ) : (
                  <RefreshCw className={`h-4 w-4 shrink-0 ${isReextracting ? 'animate-spin' : ''}`} />
                )}
                <span className="truncate">
                  {isReextracting
                    ? 'Đang trích xuất lại...'
                    : showCorrectionForm
                      ? 'Đóng ghi chú lỗi'
                      : 'Chưa đúng — Trích xuất lại'}
                </span>
              </button>
              <button
                type="button"
                disabled={isReextracting || isGeneratingPlan}
                onClick={onConfirmAndGenerate}
                className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-md bg-[var(--color-accent)] px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[var(--color-accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-65"
              >
                {isGeneratingPlan ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    <span className="truncate">Đang tạo giáo án...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span className="hidden md:inline">
                      OK, Nội dung đã đúng — Tiếp tục tạo Kế hoạch dạy học
                    </span>
                    <span className="md:hidden">Nội dung đã đúng</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
