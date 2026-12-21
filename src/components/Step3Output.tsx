import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  ClipboardList,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type { AssessmentQuiz, LessonPlan } from '../types';
import {
  assessmentToText,
  downloadAssessmentDocx,
  downloadLessonPlanDocx,
  lessonPlanToText,
  triggerBlobDownload,
} from '../utils/exporters';

interface Step3OutputProps {
  lessonPlan: LessonPlan;
  quiz: AssessmentQuiz | null;
  durationPeriods: number;
  classProfile: string;
  isRegeneratingPlan: boolean;
  isGeneratingQuiz: boolean;
  error: string | null;
  onChangeDurationPeriods: (val: number) => void;
  onChangeClassProfile: (val: string) => void;
  onRegeneratePlan: () => void;
  onGenerateQuiz: (params: { durationMinutes: number; mcCount: number; essayCount: number }) => void;
  onBackToStep2: () => void;
}

export function Step3Output({
  lessonPlan,
  quiz,
  durationPeriods,
  classProfile,
  isRegeneratingPlan,
  isGeneratingQuiz,
  error,
  onChangeDurationPeriods,
  onChangeClassProfile,
  onRegeneratePlan,
  onGenerateQuiz,
  onBackToStep2,
}: Step3OutputProps) {
  const [activeTab, setActiveTab] = useState<'plan' | 'quiz'>('plan');
  const [showAnswers, setShowAnswers] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showPlanConfig, setShowPlanConfig] = useState(false);

  const [quizDuration, setQuizDuration] = useState(15);
  const [mcCount, setMcCount] = useState(6);
  const [essayCount, setEssayCount] = useState(2);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleDownloadMarkdown = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    triggerBlobDownload(blob, filename);
  };

  const handleCreateQuiz = () => {
    onGenerateQuiz({ durationMinutes: quizDuration, mcCount, essayCount });
    setActiveTab('quiz');
  };

  const totalPlanMinutes = lessonPlan.activities.reduce(
    (sum, act) => sum + (Number(act.durationMinutes) || 0),
    0
  );

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[var(--color-ok)]">
            Bước 3 trên 3 · Nội dung gốc đã được xác nhận
          </p>
          <h1 className="mt-1.5 document-serif text-3xl font-semibold tracking-tight text-[var(--color-ink)] [text-wrap:balance]">
            Kế hoạch dạy học &amp; Bài kiểm tra đánh giá
          </h1>
          <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
            {lessonPlan.sourceReference}
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToStep2}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Xem lại nội dung đã xác nhận
        </button>
      </div>

      {/* Tab Switcher & Primary Actions */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-line)] pb-4">
        <div
          role="tablist"
          aria-label="Chọn tài liệu xem"
          className="inline-flex items-center gap-1 rounded-md bg-[var(--color-surface-alt)] p-1"
        >
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'plan'}
            onClick={() => setActiveTab('plan')}
            className={`inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'plan'
                ? 'bg-[var(--color-surface)] text-[var(--color-accent)] shadow-xs'
                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <FileText className="h-4 w-4" />
            Kế hoạch dạy học
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'quiz'}
            onClick={() => setActiveTab('quiz')}
            className={`inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'quiz'
                ? 'bg-[var(--color-surface)] text-[var(--color-accent)] shadow-xs'
                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            Bài kiểm tra đánh giá{quiz ? ' (Đã tạo)' : ''}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'plan' && (
            <>
              <button
                type="button"
                onClick={() => setShowPlanConfig((v) => !v)}
                className="rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Chỉnh số tiết / Soạn lại
              </button>
              <button
                type="button"
                onClick={() => copyText('plan', lessonPlanToText(lessonPlan))}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === 'plan' ? <Check className="h-3.5 w-3.5 text-[var(--color-ok)]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === 'plan' ? 'Đã sao chép' : 'Sao chép'}
              </button>
              <button
                type="button"
                onClick={() => downloadLessonPlanDocx(lessonPlan)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Tải Word (.docx)
              </button>
              <button
                type="button"
                onClick={() =>
                  handleDownloadMarkdown(lessonPlanToText(lessonPlan), 'ke-hoach-day-hoc.md')
                }
                className="rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Tải .txt / .md
              </button>
              <button
                type="button"
                disabled={isGeneratingQuiz}
                onClick={handleCreateQuiz}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {isGeneratingQuiz ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Đang tạo đề...
                  </>
                ) : quiz ? (
                  'Xem bài kiểm tra'
                ) : (
                  'Tạo bài kiểm tra đánh giá'
                )}
              </button>
            </>
          )}

          {activeTab === 'quiz' && quiz && (
            <>
              <button
                type="button"
                onClick={() => setShowAnswers((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {showAnswers ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showAnswers ? 'Ẩn đáp án' : 'Hiện đáp án'}
              </button>
              <button
                type="button"
                onClick={() => copyText('quiz', assessmentToText(quiz, showAnswers))}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === 'quiz' ? <Check className="h-3.5 w-3.5 text-[var(--color-ok)]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === 'quiz' ? 'Đã sao chép' : showAnswers ? 'Sao chép kèm đáp án' : 'Sao chép đề trống'}
              </button>
              <button
                type="button"
                onClick={() => downloadAssessmentDocx(quiz)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Tải đề &amp; đáp án (.docx)
              </button>
            </>
          )}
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

      {/* Optional Plan Regeneration Bar */}
      {activeTab === 'plan' && showPlanConfig && (
        <div className="mb-6 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-[var(--color-ink)] mb-1.5">
                Thời lượng (số tiết 45 phút)
              </label>
              <select
                value={durationPeriods}
                onChange={(e) => onChangeDurationPeriods(Number(e.target.value))}
                className="w-full rounded-md border border-[var(--color-line-strong)] px-3 py-2 text-sm text-[var(--color-ink)] tabular-nums"
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n} tiết ({n * 45} phút)
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-6">
              <label className="block text-xs font-semibold text-[var(--color-ink)] mb-1.5">
                Đặc điểm lớp học / yêu cầu sư phạm thêm
              </label>
              <input
                type="text"
                value={classProfile}
                onChange={(e) => onChangeClassProfile(e.target.value)}
                placeholder="Ví dụ: Lớp có máy chiếu, ưu tiên hoạt động nhóm đôi, phù hợp học sinh khá..."
                className="w-full rounded-md border border-[var(--color-line-strong)] px-3 py-2 text-sm text-[var(--color-ink)]"
              />
            </div>
            <div className="sm:col-span-3 flex justify-end">
              <button
                type="button"
                disabled={isRegeneratingPlan}
                onClick={onRegeneratePlan}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-md bg-[var(--color-accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--color-accent-hover)] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`h-4 w-4 ${isRegeneratingPlan ? 'animate-spin' : ''}`} />
                {isRegeneratingPlan ? 'Đang soạn lại...' : 'Soạn lại giáo án'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: LESSON PLAN DOCUMENT */}
      {activeTab === 'plan' && (
        <article className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-6 py-8 sm:px-10 sm:py-10 space-y-8">
          <header className="border-b border-[var(--color-line)] pb-6 text-center">
            <p className="text-xs font-semibold tracking-wide text-[var(--color-accent)]">
              Kế hoạch dạy học chuẩn Công văn 5512
            </p>
            <h2 className="mt-2 document-serif text-2xl sm:text-3xl font-semibold text-[var(--color-ink)] [text-wrap:balance]">
              {lessonPlan.title}
            </h2>
            <p className="mt-3 text-sm text-[var(--color-ink-muted)] tabular-nums">
              {lessonPlan.subjectGrade}
              {lessonPlan.topicOrChapter ? ` · ${lessonPlan.topicOrChapter}` : ''}
              {` · Thời lượng: ${lessonPlan.durationPeriods} tiết (${totalPlanMinutes || lessonPlan.durationPeriods * 45} phút)`}
            </p>
          </header>

          {/* I. Mục tiêu */}
          <section className="space-y-4">
            <h3 className="document-serif text-lg font-semibold text-[var(--color-accent)]">
              I. Mục tiêu bài học
            </h3>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <h4 className="text-sm font-semibold text-[var(--color-ink)]">1. Kiến thức</h4>
                <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)] list-disc pl-5">
                  {lessonPlan.objectives.knowledge.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-[var(--color-ink)]">2. Phẩm chất</h4>
                <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)] list-disc pl-5">
                  {lessonPlan.objectives.qualities.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-[var(--color-ink)]">3. Năng lực đặc thù</h4>
                <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)] list-disc pl-5">
                  {lessonPlan.objectives.specificCompetencies.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-[var(--color-ink)]">4. Năng lực chung</h4>
                <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)] list-disc pl-5">
                  {lessonPlan.objectives.generalCompetencies.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          <hr className="border-[var(--color-line)]" />

          {/* II. Thiết bị dạy học & học liệu */}
          <section className="space-y-4">
            <h3 className="document-serif text-lg font-semibold text-[var(--color-accent)]">
              II. Thiết bị dạy học và học liệu
            </h3>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <h4 className="text-sm font-semibold text-[var(--color-ink)]">1. Giáo viên</h4>
                <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)] list-disc pl-5">
                  {lessonPlan.teachingMaterials.teacher.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-[var(--color-ink)]">2. Học sinh</h4>
                <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)] list-disc pl-5">
                  {lessonPlan.teachingMaterials.students.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          <hr className="border-[var(--color-line)]" />

          {/* III. Tiến trình dạy học */}
          <section className="space-y-8">
            <h3 className="document-serif text-lg font-semibold text-[var(--color-accent)]">
              III. Tiến trình dạy học
            </h3>

            {lessonPlan.activities.map((activity, idx) => (
              <div key={idx} className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[var(--color-line)]">
                  <h4 className="text-base font-semibold text-[var(--color-ink)]">
                    {activity.phase}
                  </h4>
                  <span className="text-xs font-mono font-medium text-[var(--color-accent)] tabular-nums">
                    {activity.durationMinutes} phút
                  </span>
                </div>

                <div className="space-y-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                  <p>
                    <strong className="text-[var(--color-ink)]">a) Mục tiêu:</strong>{' '}
                    {activity.objective}
                  </p>
                  <p>
                    <strong className="text-[var(--color-ink)]">b) Nội dung:</strong>{' '}
                    {activity.content}
                  </p>
                  <p>
                    <strong className="text-[var(--color-ink)]">c) Sản phẩm:</strong>{' '}
                    {activity.expectedProduct}
                  </p>
                </div>

                <div className="pt-1">
                  <p className="text-sm font-semibold text-[var(--color-ink)] mb-2">
                    d) Tổ chức thực hiện:
                  </p>
                  <div className="overflow-x-auto rounded-md border border-[var(--color-line)]">
                    <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="bg-[var(--color-accent-soft)] text-xs font-semibold text-[var(--color-accent)] border-b border-[var(--color-line)]">
                          <th className="w-1/2 px-4 py-2.5 border-r border-[var(--color-line)]">
                            Hoạt động của Giáo viên
                          </th>
                          <th className="w-1/2 px-4 py-2.5">
                            Hoạt động của Học sinh
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-line)]">
                        {activity.executionSteps.map((step, sIdx) => (
                          <tr key={sIdx} className="align-top">
                            <td className="px-4 py-3 border-r border-[var(--color-line)] leading-relaxed text-[var(--color-ink)]">
                              <div className="text-xs font-semibold text-[var(--color-accent)] mb-1">
                                {step.phaseLabel}
                              </div>
                              <p className="whitespace-pre-line">{step.teacherAction}</p>
                            </td>
                            <td className="px-4 py-3 leading-relaxed text-[var(--color-ink-muted)]">
                              <p className="whitespace-pre-line">{step.studentAction}</p>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ))}
          </section>

          {/* IV. Ghi bảng & Dặn dò */}
          {(lessonPlan.boardSummary.length > 0 || lessonPlan.homeworkNotes.length > 0) && (
            <>
              <hr className="border-[var(--color-line)]" />
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {lessonPlan.boardSummary.length > 0 && (
                  <section>
                    <h3 className="document-serif text-base font-semibold text-[var(--color-accent)]">
                      IV. Nội dung ghi bảng gợi ý
                    </h3>
                    <ul className="mt-2.5 space-y-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)] list-disc pl-5">
                      {lessonPlan.boardSummary.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </section>
                )}
                {lessonPlan.homeworkNotes.length > 0 && (
                  <section>
                    <h3 className="document-serif text-base font-semibold text-[var(--color-accent)]">
                      V. Hướng dẫn tự học &amp; dặn dò
                    </h3>
                    <ul className="mt-2.5 space-y-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)] list-disc pl-5">
                      {lessonPlan.homeworkNotes.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            </>
          )}
        </article>
      )}

      {/* TAB 2: ASSESSMENT QUIZ */}
      {activeTab === 'quiz' && (
        <div className="space-y-6">
          {/* Quiz Generator Configuration Bar */}
          <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-end">
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-[var(--color-ink)] mb-1.5">
                  Thời gian làm bài
                </label>
                <select
                  value={quizDuration}
                  onChange={(e) => setQuizDuration(Number(e.target.value))}
                  className="w-full rounded-md border border-[var(--color-line-strong)] px-3 py-2 text-sm text-[var(--color-ink)] tabular-nums"
                >
                  {[15, 20, 30, 45].map((min) => (
                    <option key={min} value={min}>
                      {min} phút
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-[var(--color-ink)] mb-1.5">
                  Số câu trắc nghiệm
                </label>
                <select
                  value={mcCount}
                  onChange={(e) => setMcCount(Number(e.target.value))}
                  className="w-full rounded-md border border-[var(--color-line-strong)] px-3 py-2 text-sm text-[var(--color-ink)] tabular-nums"
                >
                  {[4, 6, 8, 10, 12].map((n) => (
                    <option key={n} value={n}>
                      {n} câu
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-[var(--color-ink)] mb-1.5">
                  Số câu tự luận ngắn
                </label>
                <select
                  value={essayCount}
                  onChange={(e) => setEssayCount(Number(e.target.value))}
                  className="w-full rounded-md border border-[var(--color-line-strong)] px-3 py-2 text-sm text-[var(--color-ink)] tabular-nums"
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} câu
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <button
                  type="button"
                  disabled={isGeneratingQuiz}
                  onClick={() =>
                    onGenerateQuiz({ durationMinutes: quizDuration, mcCount, essayCount })
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[var(--color-accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--color-accent-hover)] transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {isGeneratingQuiz ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Đang biên soạn...
                    </>
                  ) : quiz ? (
                    <>
                      <RefreshCw className="h-4 w-4" />
                      Tạo đề khác
                    </>
                  ) : (
                    'Tạo bài kiểm tra đánh giá'
                  )}
                </button>
              </div>
            </div>
          </div>

          {!quiz && !isGeneratingQuiz && (
            <div className="rounded-lg border border-dashed border-[var(--color-line-strong)] bg-[var(--color-surface)] px-6 py-14 text-center">
              <ClipboardList className="mx-auto h-8 w-8 text-[var(--color-ink-subtle)]" />
              <h3 className="mt-3 text-base font-semibold text-[var(--color-ink)]">
                Chưa có bài kiểm tra cho bài học này
              </h3>
              <p className="mt-1 text-sm text-[var(--color-ink-muted)] max-w-md mx-auto">
                Chọn cấu trúc câu hỏi phía trên rồi bấm “Tạo bài kiểm tra đánh giá”. Mọi câu hỏi đều bám sát nội dung bài học bạn đã xác nhận ở Bước 2.
              </p>
            </div>
          )}

          {isGeneratingQuiz && !quiz && (
            <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-6 py-14 text-center">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-[var(--color-accent)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-ink)]">
                Đang biên soạn câu hỏi trắc nghiệm, tự luận và đáp án...
              </p>
            </div>
          )}

          {quiz && (
            <article className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-6 py-8 sm:px-10 sm:py-10 space-y-8">
              <header className="border-b border-[var(--color-line)] pb-6 text-center">
                <p className="text-xs font-semibold tracking-wide text-[var(--color-accent)]">
                  Bài kiểm tra đánh giá kèm đáp án
                </p>
                <h2 className="mt-2 document-serif text-2xl font-semibold text-[var(--color-ink)] [text-wrap:balance]">
                  {quiz.title}
                </h2>
                <p className="mt-2 text-sm text-[var(--color-ink-muted)] tabular-nums">
                  {quiz.subjectGrade} · Thời gian: {quiz.durationMinutes} phút · Thang điểm: {quiz.totalPoints}
                </p>
                <p className="mt-1 text-xs text-[var(--color-ink-subtle)]">
                  Phạm vi: {quiz.lessonReference}
                </p>
              </header>

              {showAnswers && quiz.matrixSummary && (
                <div className="rounded-md bg-[var(--color-canvas)] px-4 py-3 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                  <strong className="text-[var(--color-ink)]">Ma trận nhận thức:</strong>{' '}
                  {quiz.matrixSummary}
                </div>
              )}

              {/* Part I: MC */}
              <section className="space-y-5">
                <h3 className="document-serif text-lg font-semibold text-[var(--color-accent)]">
                  Phần I. Câu hỏi trắc nghiệm ({quiz.multipleChoice.length} câu)
                </h3>
                <div className="divide-y divide-[var(--color-line)]">
                  {quiz.multipleChoice.map((q) => (
                    <div key={q.number} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-sm font-semibold text-[var(--color-ink)] leading-relaxed">
                          Câu {q.number}: {q.question}
                        </p>
                        {showAnswers && (
                          <span className="text-xs text-[var(--color-ink-subtle)] shrink-0">
                            {q.level}
                          </span>
                        )}
                      </div>
                      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 text-sm">
                        {q.options.map((opt) => {
                          const isCorrect = showAnswers && opt.key === q.correctKey;
                          return (
                            <div
                              key={opt.key}
                              className={`rounded-md border px-3 py-2 leading-snug ${
                                isCorrect
                                  ? 'border-[var(--color-ok)]/40 bg-[var(--color-ok-soft)] text-[var(--color-ok)] font-medium'
                                  : 'border-[var(--color-line)] text-[var(--color-ink-muted)]'
                              }`}
                            >
                              <strong className={isCorrect ? 'text-[var(--color-ok)]' : 'text-[var(--color-ink)]'}>
                                {opt.key}.
                              </strong>{' '}
                              {opt.text}
                              {isCorrect && <span className="ml-1.5 text-xs">(Đáp án đúng)</span>}
                            </div>
                          );
                        })}
                      </div>
                      {showAnswers && q.explanation && (
                        <p className="mt-2 text-xs leading-relaxed text-[var(--color-ink-subtle)]">
                          Giải thích: {q.explanation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* Part II: Short Essays */}
              {quiz.shortEssays.length > 0 && (
                <>
                  <hr className="border-[var(--color-line)]" />
                  <section className="space-y-5">
                    <h3 className="document-serif text-lg font-semibold text-[var(--color-accent)]">
                      Phần II. Câu hỏi tự luận ngắn ({quiz.shortEssays.length} câu)
                    </h3>
                    <div className="divide-y divide-[var(--color-line)]">
                      {quiz.shortEssays.map((q) => (
                        <div key={q.number} className="py-4 first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <p className="text-sm font-semibold text-[var(--color-ink)] leading-relaxed">
                              Câu {q.number} ({q.points} điểm): {q.question}
                            </p>
                            {showAnswers && (
                              <span className="text-xs text-[var(--color-ink-subtle)] shrink-0">
                                {q.level}
                              </span>
                            )}
                          </div>
                          {showAnswers && (
                            <div className="mt-3 rounded-md bg-[var(--color-canvas)] px-4 py-3 text-sm space-y-2">
                              <p className="text-[var(--color-ink)] leading-relaxed">
                                <strong className="text-[var(--color-ok)]">Gợi ý đáp án:</strong>{' '}
                                {q.suggestedAnswer}
                              </p>
                              {q.gradingRubric.length > 0 && (
                                <ul className="list-disc pl-5 text-xs text-[var(--color-ink-muted)] space-y-1">
                                  {q.gradingRubric.map((r, rIdx) => (
                                    <li key={rIdx}>{r}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                </>
              )}
            </article>
          )}
        </div>
      )}
    </div>
  );
}
