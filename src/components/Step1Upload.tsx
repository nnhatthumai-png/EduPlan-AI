import { useRef, useState, type DragEvent } from 'react';
import { FileText, Loader2, Upload, X } from 'lucide-react';
import type { ExtractionScope } from '../types';
import { formatBytes } from '../utils/exporters';

interface Step1UploadProps {
  pdfFile: File | null;
  scope: ExtractionScope;
  isLoading: boolean;
  error: string | null;
  onSelectFile: (file: File | null) => void;
  onChangeScope: (next: ExtractionScope) => void;
  onSubmitExtract: () => void;
}

const TEXTBOOK_SERIES = [
  'Kết nối tri thức với cuộc sống',
  'Chân trời sáng tạo',
  'Cánh diều',
  'Chương trình khác / Tài liệu riêng',
];

export function Step1Upload({
  pdfFile,
  scope,
  isLoading,
  error,
  onSelectFile,
  onChangeScope,
  onSubmitExtract,
}: Step1UploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const validateAndAccept = (file: File | undefined | null) => {
    setLocalError(null);
    if (!file) return;
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setLocalError('Vui lòng chọn tệp có định dạng PDF (.pdf).');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setLocalError('Tệp vượt quá 25 MB. Vui lòng tách riêng các trang chứa bài học trước khi tải lên.');
      return;
    }
    onSelectFile(file);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const dropped = event.dataTransfer.files?.[0];
    validateAndAccept(dropped);
  };

  const handleFormSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    if (!pdfFile) {
      setLocalError('Vui lòng tải lên tệp PDF sách giáo khoa trước khi trích xuất.');
      return;
    }
    if (!scope.subjectGrade.trim()) {
      setLocalError('Vui lòng nhập Môn học / Cấp lớp (ví dụ: Tin học 10).');
      return;
    }
    const hasLesson = scope.lessonTitle.trim().length > 0;
    const hasPages = scope.pageFrom.trim().length > 0 && scope.pageTo.trim().length > 0;
    if (!hasLesson && !hasPages) {
      setLocalError('Vui lòng nhập tên bài/chủ đề cụ thể hoặc khoảng trang từ ... đến ...');
      return;
    }
    if (hasPages) {
      const from = Number.parseInt(scope.pageFrom, 10);
      const to = Number.parseInt(scope.pageTo, 10);
      if (!Number.isFinite(from) || !Number.isFinite(to) || from < 1 || to < from) {
        setLocalError('Khoảng trang không hợp lệ. Vui lòng kiểm tra lại số trang bắt đầu và kết thúc.');
        return;
      }
    }
    onSubmitExtract();
  };

  const displayError = localError || error;

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
      {/* Main Form Column */}
      <div className="lg:col-span-8">
        <div className="mb-6">
          <p className="text-xs font-semibold tracking-wide text-[var(--color-accent)]">
            Bước 1 trên 3
          </p>
          <h1 className="mt-1.5 document-serif text-3xl font-semibold tracking-tight text-[var(--color-ink)] [text-wrap:balance]">
            Nhập tài liệu sách giáo khoa &amp; xác định phạm vi
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-[var(--color-ink-muted)] max-w-[65ch]">
            Tải lên tệp PDF bất kỳ môn học nào và chỉ rõ bài hoặc khoảng trang cần lấy. Hệ thống sẽ chỉ trích xuất để bạn kiểm duyệt trước khi lập kế hoạch dạy học.
          </p>
        </div>

        <form
          onSubmit={handleFormSubmit}
          className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-6 sm:p-8"
        >
          {/* Dropzone */}
          <div>
            <label className="block text-sm font-semibold text-[var(--color-ink)] mb-2">
              Tệp PDF sách giáo khoa
            </label>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                validateAndAccept(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            {!pdfFile ? (
              <div
                role="button"
                tabIndex={0}
                onClick={() => inputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    inputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center rounded-md border border-dashed px-6 py-10 text-center transition-colors cursor-pointer ${
                  isDragging
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
                    : 'border-[var(--color-line-strong)] bg-[var(--color-canvas)]/70 hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]/50'
                }`}
              >
                <Upload className="h-7 w-7 text-[var(--color-accent)] mb-3" />
                <p className="text-sm font-semibold text-[var(--color-ink)]">
                  Kéo thả file PDF vào đây hoặc bấm để chọn từ máy
                </p>
                <p className="mt-1 text-xs text-[var(--color-ink-subtle)]">
                  Hỗ trợ định dạng .pdf · Tối đa 25 MB
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-4 rounded-md border border-[var(--color-line)] bg-[var(--color-accent-soft)]/55 px-4 py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="h-5 w-5 text-[var(--color-accent)] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--color-ink)] truncate">
                      {pdfFile.name}
                    </p>
                    <p className="text-xs text-[var(--color-ink-subtle)] tabular-nums">
                      Tệp PDF · {formatBytes(pdfFile.size)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    disabled={isLoading}
                    className="text-xs font-medium text-[var(--color-accent)] hover:underline whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    Đổi tệp
                  </button>
                  <button
                    type="button"
                    aria-label="Xóa tệp đã chọn"
                    disabled={isLoading}
                    onClick={() => onSelectFile(null)}
                    className="rounded p-1 text-[var(--color-ink-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-err)] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <hr className="my-6 border-[var(--color-line)]" />

          {/* Scope inputs */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="subject-grade"
                className="block text-sm font-semibold text-[var(--color-ink)] mb-1.5"
              >
                Môn học / Cấp lớp <span className="text-[var(--color-err)]">*</span>
              </label>
              <input
                id="subject-grade"
                type="text"
                value={scope.subjectGrade}
                onChange={(e) => onChangeScope({ ...scope, subjectGrade: e.target.value })}
                placeholder="Ví dụ: Tin học 10"
                className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2.5 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)]/70"
              />
            </div>

            <div>
              <label
                htmlFor="textbook-series"
                className="block text-sm font-semibold text-[var(--color-ink)] mb-1.5"
              >
                Bộ sách (tùy chọn)
              </label>
              <select
                id="textbook-series"
                value={scope.textbookSeries}
                onChange={(e) => onChangeScope({ ...scope, textbookSeries: e.target.value })}
                className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2.5 text-sm text-[var(--color-ink)]"
              >
                <option value="">Tự nhận diện từ PDF</option>
                {TEXTBOOK_SERIES.map((series) => (
                  <option key={series} value={series}>
                    {series}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="lesson-title"
                className="block text-sm font-semibold text-[var(--color-ink)] mb-1.5"
              >
                Tên bài / Chủ đề cụ thể
              </label>
              <input
                id="lesson-title"
                type="text"
                value={scope.lessonTitle}
                onChange={(e) => onChangeScope({ ...scope, lessonTitle: e.target.value })}
                placeholder="Ví dụ: Bài 1: Thông tin và xử lý thông tin"
                className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2.5 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)]/70"
              />
            </div>

            <div>
              <label
                htmlFor="page-from"
                className="block text-sm font-semibold text-[var(--color-ink)] mb-1.5"
              >
                Từ trang
              </label>
              <input
                id="page-from"
                type="number"
                min={1}
                max={2000}
                inputMode="numeric"
                value={scope.pageFrom}
                onChange={(e) => onChangeScope({ ...scope, pageFrom: e.target.value })}
                placeholder="Ví dụ: 6"
                className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2.5 text-sm text-[var(--color-ink)] tabular-nums placeholder:text-[var(--color-ink-subtle)]/70"
              />
            </div>

            <div>
              <label
                htmlFor="page-to"
                className="block text-sm font-semibold text-[var(--color-ink)] mb-1.5"
              >
                Đến trang
              </label>
              <input
                id="page-to"
                type="number"
                min={1}
                max={2000}
                inputMode="numeric"
                value={scope.pageTo}
                onChange={(e) => onChangeScope({ ...scope, pageTo: e.target.value })}
                placeholder="Ví dụ: 10"
                className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2.5 text-sm text-[var(--color-ink)] tabular-nums placeholder:text-[var(--color-ink-subtle)]/70"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="extra-notes"
                className="block text-sm font-semibold text-[var(--color-ink)] mb-1.5"
              >
                Ghi chú phạm vi bổ sung (tùy chọn)
              </label>
              <textarea
                id="extra-notes"
                rows={2}
                value={scope.extraNotes}
                onChange={(e) => onChangeScope({ ...scope, extraNotes: e.target.value })}
                placeholder="Ví dụ: Bỏ qua mục em có biết cuối bài; ưu tiên lấy đầy đủ các câu hỏi Luyện tập và Vận dụng."
                className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2.5 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)]/70 resize-y"
              />
            </div>
          </div>

          {displayError && (
            <div
              role="alert"
              className="mt-5 rounded-md border border-[var(--color-err)]/30 bg-[var(--color-err-soft)] px-4 py-3 text-sm text-[var(--color-err)]"
            >
              {displayError}
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-[var(--color-ink-subtle)]">
              Cần nhập ít nhất tên bài hoặc khoảng trang để chống trích xuất tràn.
            </p>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[var(--color-accent)] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-accent-hover)] transition-colors disabled:opacity-65 cursor-pointer whitespace-nowrap shrink-0"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang đọc &amp; phân tích PDF...
                </>
              ) : (
                'Trích xuất & Phân tích nội dung'
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Right Context Column: Quiet Pedagogical Workflow Guide */}
      <aside className="lg:col-span-4 lg:pt-[84px]">
        <div className="border-t border-[var(--color-line)] pt-5">
          <h2 className="text-sm font-semibold text-[var(--color-ink)]">
            Cơ chế kiểm soát chống sai lệch
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Khác với công cụ sinh giáo án một lần, EduPlan AI bắt buộc đi qua khâu đối chiếu của giáo viên trước khi soạn bài.
          </p>

          <ol className="mt-5 divide-y divide-[var(--color-line)] text-sm">
            <li className="py-3.5">
              <p className="font-semibold text-[var(--color-ink)]">01. Khoanh vùng tài liệu</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                Chỉ định môn học, tên bài và/hoặc khoảng trang. Tệp PDF lớn sẽ tự động được tách vùng đệm để giữ đúng ranh giới.
              </p>
            </li>
            <li className="py-3.5">
              <p className="font-semibold text-[var(--color-ink)]">02. Kiểm duyệt trước khi soạn</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                Đối chiếu số bài, số trang in so với số trang PDF, trích dẫn nguyên văn đầu/cuối và gửi ghi chú sửa nếu AI lấy nhầm.
              </p>
            </li>
            <li className="py-3.5">
              <p className="font-semibold text-[var(--color-ink)]">03. Xuất giáo án &amp; đề kiểm tra</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                Giáo án theo cấu trúc 4 hoạt động (Công văn 5512) và đề kiểm tra có đáp án, tải thẳng về định dạng Word (.docx).
              </p>
            </li>
          </ol>

          <div className="mt-5 border-t border-[var(--color-line)] pt-4">
            <p className="text-xs font-semibold text-[var(--color-ink)]">Mẹo nhập phạm vi</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
              Số trang in trên giấy sách giáo khoa thường lệch 2–6 trang so với thứ tự trang trong file PDF do bìa và mục lục. Điền kèm tên bài học sẽ giúp AI định vị chuẩn xác hơn.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}
