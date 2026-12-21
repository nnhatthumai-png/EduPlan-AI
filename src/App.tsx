import { useEffect, useState } from 'react';
import { TopBar } from './components/TopBar';
import { Step1Upload } from './components/Step1Upload';
import { Step2Review } from './components/Step2Review';
import { Step3Output } from './components/Step3Output';
import { VerificationLogPanel } from './components/VerificationLogPanel';
import type {
  AssessmentQuiz,
  ExtractedContent,
  ExtractionScope,
  LessonPlan,
  PdfMeta,
  StepId,
  VerificationLogEntry,
} from './types';

const LOG_STORAGE_KEY = 'eduplan_verification_log_v1';

const INITIAL_SCOPE: ExtractionScope = {
  subjectGrade: '',
  textbookSeries: '',
  pageFrom: '',
  pageTo: '',
  lessonTitle: '',
  extraNotes: '',
};

function loadSavedLogs(): VerificationLogEntry[] {
  try {
    const raw = window.localStorage.getItem(LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function describeScope(scope: ExtractionScope): string {
  const parts: string[] = [];
  if (scope.lessonTitle.trim()) parts.push(scope.lessonTitle.trim());
  if (scope.pageFrom.trim() || scope.pageTo.trim()) {
    parts.push(`Trang ${scope.pageFrom.trim() || '?'}–${scope.pageTo.trim() || '?'}`);
  }
  return parts.join(' · ') || 'Không rõ phạm vi';
}

export default function App() {
  const [activeStep, setActiveStep] = useState<StepId>(1);
  const [maxUnlockedStep, setMaxUnlockedStep] = useState<StepId>(1);

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [pdfMeta, setPdfMeta] = useState<PdfMeta | null>(null);

  const [scope, setScope] = useState<ExtractionScope>(INITIAL_SCOPE);
  const [extracted, setExtracted] = useState<ExtractedContent | null>(null);
  const [attemptNumber, setAttemptNumber] = useState(1);
  const [lastResolutionNote, setLastResolutionNote] = useState('');

  const [durationPeriods, setDurationPeriods] = useState(1);
  const [classProfile, setClassProfile] = useState('');
  const [lessonPlan, setLessonPlan] = useState<LessonPlan | null>(null);
  const [quiz, setQuiz] = useState<AssessmentQuiz | null>(null);

  const [isExtracting, setIsExtracting] = useState(false);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [verificationLog, setVerificationLog] = useState<VerificationLogEntry[]>(loadSavedLogs);
  const [isLogOpen, setIsLogOpen] = useState(false);

  // Manage object URL lifecycle for PDF preview
  useEffect(() => {
    if (!pdfFile) {
      setPdfPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(pdfFile);
    setPdfPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [pdfFile]);

  // Persist verification log locally for student thesis reports
  useEffect(() => {
    try {
      window.localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(verificationLog));
    } catch {
      // Ignore storage quota errors
    }
  }, [verificationLog]);

  const appendLog = (entry: Omit<VerificationLogEntry, 'id' | 'timestamp'>) => {
    const newEntry: VerificationLogEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: new Date().toISOString(),
    };
    setVerificationLog((prev) => [newEntry, ...prev]);
  };

  const handleSelectFile = (file: File | null) => {
    setPdfFile(file);
    setPdfMeta(null);
    setErrorMsg(null);
    if (!file) {
      setExtracted(null);
      setLessonPlan(null);
      setQuiz(null);
      setMaxUnlockedStep(1);
      setActiveStep(1);
      setAttemptNumber(1);
      setLastResolutionNote('');
    }
  };

  const callExtractApi = async (options: {
    forceUploadFile: boolean;
    nextAttempt: number;
    feedback?: string;
    previousExtraction?: ExtractedContent | null;
  }) => {
    const formData = new FormData();
    if (options.forceUploadFile && pdfFile) {
      formData.append('pdf', pdfFile);
    } else if (pdfMeta?.sessionId) {
      formData.append('sessionId', pdfMeta.sessionId);
    } else if (pdfFile) {
      formData.append('pdf', pdfFile);
    }

    formData.append('subjectGrade', scope.subjectGrade.trim());
    formData.append('textbookSeries', scope.textbookSeries.trim());
    formData.append('pageFrom', scope.pageFrom.trim());
    formData.append('pageTo', scope.pageTo.trim());
    formData.append('lessonTitle', scope.lessonTitle.trim());
    formData.append('extraNotes', scope.extraNotes.trim());
    formData.append('attemptNumber', String(options.nextAttempt));
    if (options.feedback) {
      formData.append('feedback', options.feedback);
    }
    if (options.previousExtraction) {
      formData.append('previousExtractionJson', JSON.stringify(options.previousExtraction));
    }

    const response = await fetch('/api/extract', {
      method: 'POST',
      body: formData,
    });
    const data = await response.json().catch(() => ({}));
    return { response, data };
  };

  const handleInitialExtract = async () => {
    if (!pdfFile) return;
    setErrorMsg(null);
    setIsExtracting(true);
    try {
      const { response, data } = await callExtractApi({
        forceUploadFile: true,
        nextAttempt: 1,
      });

      if (!response.ok) {
        setErrorMsg(data.error || 'Không thể trích xuất nội dung PDF. Vui lòng thử lại.');
        return;
      }

      setPdfMeta({
        sessionId: data.sessionId || null,
        fileName: data.fileName || pdfFile.name,
        fileSizeBytes: data.fileSizeBytes || pdfFile.size,
        totalPages: data.totalPages ?? null,
        slicedInfo: data.slicedInfo || null,
      });
      setExtracted(data.extracted);
      setAttemptNumber(1);
      setLastResolutionNote('');
      setLessonPlan(null);
      setQuiz(null);
      setMaxUnlockedStep(2);
      setActiveStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setErrorMsg('Lỗi kết nối tới máy chủ. Vui lòng kiểm tra đường truyền và thử lại.');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleReextract = async (feedbackNote: string) => {
    if (!extracted) return;
    setErrorMsg(null);
    setIsExtracting(true);

    const prevAttempt = attemptNumber;
    const prevExtracted = extracted;

    // Immediately record the rejection & feedback note for the thesis error log
    appendLog({
      fileName: pdfMeta?.fileName || pdfFile?.name || 'tai-lieu.pdf',
      subjectGrade: scope.subjectGrade.trim() || 'Chưa rõ',
      requestedScope: describeScope(scope),
      attemptNumber: prevAttempt,
      status: 'rejected',
      extractedLessonLabel: `${prevExtracted.lessonNumber}: ${prevExtracted.lessonName}`,
      extractedPages: `${prevExtracted.bookPages} (${prevExtracted.pdfPages})`,
      userFeedback: feedbackNote,
    });

    try {
      const nextAttempt = prevAttempt + 1;
      let result = await callExtractApi({
        forceUploadFile: false,
        nextAttempt,
        feedback: feedbackNote,
        previousExtraction: prevExtracted,
      });

      // Automatically re-send PDF buffer once if server session cache expired
      if (result.response.status === 409 && result.data?.code === 'SESSION_EXPIRED' && pdfFile) {
        result = await callExtractApi({
          forceUploadFile: true,
          nextAttempt,
          feedback: feedbackNote,
          previousExtraction: prevExtracted,
        });
      }

      if (!result.response.ok) {
        setErrorMsg(result.data.error || 'Không thể trích xuất lại nội dung. Vui lòng thử lại.');
        return;
      }

      const newExtracted: ExtractedContent = result.data.extracted;
      const resolutionNote: string = result.data.resolutionNote || '';

      setPdfMeta({
        sessionId: result.data.sessionId || pdfMeta?.sessionId || null,
        fileName: result.data.fileName || pdfMeta?.fileName || pdfFile?.name || 'tai-lieu.pdf',
        fileSizeBytes: result.data.fileSizeBytes || pdfMeta?.fileSizeBytes || pdfFile?.size || 0,
        totalPages: result.data.totalPages ?? pdfMeta?.totalPages ?? null,
        slicedInfo: result.data.slicedInfo || null,
      });
      setExtracted(newExtracted);
      setAttemptNumber(nextAttempt);
      setLastResolutionNote(resolutionNote);
      setLessonPlan(null);
      setQuiz(null);
      setMaxUnlockedStep(2);

      appendLog({
        fileName: result.data.fileName || pdfMeta?.fileName || pdfFile?.name || 'tai-lieu.pdf',
        subjectGrade: scope.subjectGrade.trim() || 'Chưa rõ',
        requestedScope: describeScope(scope),
        attemptNumber: nextAttempt,
        status: 'reextracted',
        extractedLessonLabel: `${newExtracted.lessonNumber}: ${newExtracted.lessonName}`,
        extractedPages: `${newExtracted.bookPages} (${newExtracted.pdfPages})`,
        userFeedback: '',
        resolutionNote: resolutionNote || 'Đã định vị lại theo ghi chú phản hồi của giáo viên.',
      });

      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setErrorMsg('Lỗi kết nối khi trích xuất lại. Vui lòng thử lại.');
    } finally {
      setIsExtracting(false);
    }
  };

  const generateLessonPlanFromExtracted = async (logConfirmation: boolean) => {
    if (!extracted) return;
    setErrorMsg(null);
    setIsGeneratingPlan(true);

    try {
      const response = await fetch('/api/lesson-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          extracted,
          scope,
          durationPeriods,
          classProfile,
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setErrorMsg(data.error || 'Không thể tạo Kế hoạch dạy học. Vui lòng thử lại.');
        return;
      }

      if (logConfirmation) {
        appendLog({
          fileName: pdfMeta?.fileName || pdfFile?.name || 'tai-lieu.pdf',
          subjectGrade: scope.subjectGrade.trim() || 'Chưa rõ',
          requestedScope: describeScope(scope),
          attemptNumber,
          status: 'confirmed',
          extractedLessonLabel: `${extracted.lessonNumber}: ${extracted.lessonName}`,
          extractedPages: `${extracted.bookPages} (${extracted.pdfPages})`,
          userFeedback: '',
          resolutionNote: 'Giáo viên xác nhận nội dung chính xác và mở khóa tạo Kế hoạch dạy học.',
        });
      }

      setLessonPlan(data.lessonPlan);
      setMaxUnlockedStep(3);
      setActiveStep(3);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setErrorMsg('Lỗi kết nối khi tạo Kế hoạch dạy học. Vui lòng thử lại.');
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  const handleGenerateQuiz = async (params: {
    durationMinutes: number;
    mcCount: number;
    essayCount: number;
  }) => {
    if (!extracted) return;
    setErrorMsg(null);
    setIsGeneratingQuiz(true);
    try {
      const response = await fetch('/api/assessment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          extracted,
          scope,
          ...params,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(data.error || 'Không thể tạo bài kiểm tra đánh giá. Vui lòng thử lại.');
        return;
      }
      setQuiz(data.quiz);
    } catch {
      setErrorMsg('Lỗi kết nối khi tạo bài kiểm tra. Vui lòng thử lại.');
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const handleResetSession = () => {
    setPdfFile(null);
    setPdfMeta(null);
    setScope(INITIAL_SCOPE);
    setExtracted(null);
    setAttemptNumber(1);
    setLastResolutionNote('');
    setLessonPlan(null);
    setQuiz(null);
    setDurationPeriods(1);
    setClassProfile('');
    setErrorMsg(null);
    setMaxUnlockedStep(1);
    setActiveStep(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpToLog = () => {
    setIsLogOpen(true);
    setTimeout(() => {
      document.getElementById('nhat-ky-kiem-tra')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  return (
    <div
      className={`min-h-screen flex flex-col bg-[var(--color-canvas)] text-[var(--color-ink)] ${
        activeStep === 2 ? 'pb-24' : ''
      }`}
    >
      <TopBar
        activeStep={activeStep}
        maxUnlockedStep={maxUnlockedStep}
        logCount={verificationLog.length}
        onSelectStep={(step) => {
          if (step <= maxUnlockedStep) {
            setErrorMsg(null);
            setActiveStep(step);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
        onJumpToLog={handleJumpToLog}
        onResetSession={handleResetSession}
      />

      {/* Mobile Step Indicator */}
      <div className="md:hidden border-b border-[var(--color-line)] bg-[var(--color-surface)] px-4 py-2">
        <div className="flex items-center justify-between gap-2 text-xs font-medium overflow-x-auto">
          {([1, 2, 3] as StepId[]).map((id) => {
            const label =
              id === 1 ? '01. Nhập PDF' : id === 2 ? '02. Kiểm tra' : '03. Giáo án';
            const unlocked = id <= maxUnlockedStep;
            const active = activeStep === id;
            return (
              <button
                key={id}
                type="button"
                disabled={!unlocked}
                onClick={() => unlocked && setActiveStep(id)}
                className={`py-1 px-2 rounded whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-[var(--color-accent)] font-semibold bg-[var(--color-accent-soft)]'
                    : unlocked
                      ? 'text-[var(--color-ink-muted)]'
                      : 'text-[var(--color-ink-subtle)]/50'
                }`}
              >
                {label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleJumpToLog}
            className="py-1 px-2 text-[var(--color-ink-muted)] whitespace-nowrap shrink-0"
          >
            Nhật ký ({verificationLog.length})
          </button>
        </div>
      </div>

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-8 sm:px-8 sm:py-10">
        {activeStep === 1 && (
          <Step1Upload
            pdfFile={pdfFile}
            scope={scope}
            isLoading={isExtracting}
            error={errorMsg}
            onSelectFile={handleSelectFile}
            onChangeScope={setScope}
            onSubmitExtract={handleInitialExtract}
          />
        )}

        {activeStep === 2 && extracted && (
          <Step2Review
            pdfMeta={pdfMeta}
            pdfPreviewUrl={pdfPreviewUrl}
            scope={scope}
            extracted={extracted}
            attemptNumber={attemptNumber}
            lastResolutionNote={lastResolutionNote}
            isReextracting={isExtracting}
            isGeneratingPlan={isGeneratingPlan}
            error={errorMsg}
            onChangeScope={setScope}
            onBackToStep1={() => {
              setErrorMsg(null);
              setActiveStep(1);
            }}
            onReextract={handleReextract}
            onConfirmAndGenerate={() => generateLessonPlanFromExtracted(true)}
          />
        )}

        {activeStep === 3 && lessonPlan && (
          <Step3Output
            lessonPlan={lessonPlan}
            quiz={quiz}
            durationPeriods={durationPeriods}
            classProfile={classProfile}
            isRegeneratingPlan={isGeneratingPlan}
            isGeneratingQuiz={isGeneratingQuiz}
            error={errorMsg}
            onChangeDurationPeriods={setDurationPeriods}
            onChangeClassProfile={setClassProfile}
            onRegeneratePlan={() => generateLessonPlanFromExtracted(false)}
            onGenerateQuiz={handleGenerateQuiz}
            onBackToStep2={() => {
              setErrorMsg(null);
              setActiveStep(2);
            }}
          />
        )}

        <VerificationLogPanel
          entries={verificationLog}
          isOpen={isLogOpen}
          onToggleOpen={() => setIsLogOpen((v) => !v)}
          onClearLog={() => setVerificationLog([])}
        />
      </main>

      <footer className="border-t border-[var(--color-line)] bg-[var(--color-surface)] py-5">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-5 sm:px-8 text-xs text-[var(--color-ink-subtle)]">
          <span>EduPlan AI — Trợ lý tạo Kế hoạch dạy học &amp; Bài kiểm tra</span>
          <span>Mọi nội dung trích xuất đều cần giáo viên kiểm duyệt trước khi sử dụng giảng dạy</span>
        </div>
      </footer>
    </div>
  );
}
