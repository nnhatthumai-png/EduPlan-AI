import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { VerificationLogEntry } from '../types';
import { exportLogToCsv, formatDateTimeVi, logToMarkdown } from '../utils/exporters';

interface VerificationLogPanelProps {
  entries: VerificationLogEntry[];
  isOpen: boolean;
  onToggleOpen: () => void;
  onClearLog: () => void;
}

export function VerificationLogPanel({
  entries,
  isOpen,
  onToggleOpen,
  onClearLog,
}: VerificationLogPanelProps) {
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const rejectedCount = entries.filter((e) => e.status === 'rejected').length;
  const confirmedCount = entries.filter((e) => e.status === 'confirmed').length;

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(logToMarkdown(entries));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      id="nhat-ky-kiem-tra"
      aria-label="Nhật ký kiểm tra và lỗi trích xuất"
      className="mt-10 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)]"
    >
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left hover:bg-[var(--color-surface-alt)]/50 transition-colors cursor-pointer rounded-t-lg"
      >
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-[var(--color-ink)]">
            Nhật ký kiểm tra / Lỗi trích xuất
          </h2>
          <p className="mt-0.5 text-xs text-[var(--color-ink-subtle)] tabular-nums">
            {entries.length === 0
              ? 'Chưa có lượt kiểm tra nào được ghi nhận trong trình duyệt này'
              : `${entries.length} lượt ghi · ${rejectedCount} lần báo lỗi / sửa lại · ${confirmedCount} lần xác nhận đúng`}
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm font-medium text-[var(--color-accent)] shrink-0 whitespace-nowrap">
          <span>{isOpen ? 'Thu gọn' : 'Mở xem'}</span>
          {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </div>
      </button>

      {isOpen && (
        <div className="border-t border-[var(--color-line)] px-6 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--color-line)]">
            <p className="text-sm text-[var(--color-ink-muted)] max-w-2xl">
              Toàn bộ lịch sử AI trích xuất chưa đúng, ghi chú sửa lỗi của giáo viên và các lần xác nhận được lưu tự động để sinh viên sư phạm thuận tiện đưa vào báo cáo đồ án.
            </p>
            {entries.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[var(--color-ok)]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Đã sao chép bảng' : 'Sao chép bảng báo cáo'}
                </button>
                <button
                  type="button"
                  onClick={() => exportLogToCsv(entries)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Tải CSV (Excel)
                </button>
                {!confirmClear ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line)] px-3 py-1.5 text-xs font-medium text-[var(--color-err)] hover:bg-[var(--color-err-soft)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa nhật ký
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onClearLog();
                        setConfirmClear(false);
                      }}
                      className="rounded-md bg-[var(--color-err)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Xác nhận xóa
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="rounded-md border border-[var(--color-line-strong)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-alt)] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Hủy
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {entries.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--color-ink-subtle)]">
              Khi bạn bấm “Chưa đúng — Trích xuất lại” hoặc “OK, Nội dung đã đúng” ở Bước 2, lịch sử sẽ xuất hiện tại đây.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-line)] text-xs font-semibold text-[var(--color-ink-muted)]">
                    <th className="py-2.5 pr-4">Thời gian</th>
                    <th className="py-2.5 pr-4">Tệp &amp; Môn học</th>
                    <th className="py-2.5 pr-4 text-center">Lần</th>
                    <th className="py-2.5 pr-4">Trạng thái</th>
                    <th className="py-2.5 pr-4">Nội dung AI trích xuất</th>
                    <th className="py-2.5">Ghi chú lỗi &amp; cách sửa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-line)]">
                  {entries.map((entry) => (
                    <tr key={entry.id} className="align-top">
                      <td className="py-3 pr-4 text-xs text-[var(--color-ink-subtle)] font-mono tabular-nums whitespace-nowrap">
                        {formatDateTimeVi(entry.timestamp)}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-[var(--color-ink)] break-words max-w-[180px]">
                          {entry.fileName}
                        </div>
                        <div className="text-xs text-[var(--color-ink-subtle)] mt-0.5">
                          {entry.subjectGrade}
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-center font-mono text-xs tabular-nums text-[var(--color-ink-muted)]">
                        #{entry.attemptNumber}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        {entry.status === 'confirmed' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-ok)]">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            Xác nhận đúng
                          </span>
                        )}
                        {entry.status === 'rejected' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-err)]">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            Báo lỗi / Chưa đúng
                          </span>
                        )}
                        {entry.status === 'reextracted' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-warn)]">
                            <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                            Đã trích xuất lại
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4 max-w-[220px]">
                        <div className="text-sm text-[var(--color-ink)]">
                          {entry.extractedLessonLabel}
                        </div>
                        <div className="text-xs text-[var(--color-ink-subtle)] mt-0.5">
                          {entry.extractedPages}
                        </div>
                      </td>
                      <td className="py-3 max-w-[260px] text-sm text-[var(--color-ink-muted)]">
                        {entry.userFeedback && (
                          <p className="text-[var(--color-ink)]">{entry.userFeedback}</p>
                        )}
                        {entry.resolutionNote && (
                          <p className="mt-1 text-xs text-[var(--color-ink-subtle)]">
                            Điều chỉnh: {entry.resolutionNote}
                          </p>
                        )}
                        {!entry.userFeedback && !entry.resolutionNote && (
                          <span className="text-xs text-[var(--color-ink-subtle)]">
                            Nội dung khớp yêu cầu ban đầu
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
