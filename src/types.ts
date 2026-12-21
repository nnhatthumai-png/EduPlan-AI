export type StepId = 1 | 2 | 3;

export interface ExtractionScope {
  subjectGrade: string;
  textbookSeries: string;
  pageFrom: string;
  pageTo: string;
  lessonTitle: string;
  extraNotes: string;
}

export interface ExtractedSection {
  heading: string;
  pageRef: string;
  summaryPoints: string[];
  keyTerms: string[];
}

export interface ExtractedExercise {
  label: string;
  pageRef: string;
  prompt: string;
}

export interface ExtractedContent {
  lessonNumber: string;
  lessonName: string;
  topicOrChapter: string;
  bookPages: string;
  pdfPages: string;
  scopeMatchStatus: 'matched' | 'partial' | 'warning';
  scopeMatchNote: string;
  learningObjectivesFromBook: string[];
  sections: ExtractedSection[];
  keyConcepts: string[];
  exercises: ExtractedExercise[];
  rawSourceExcerpt: string;
}

export interface PdfMeta {
  sessionId: string | null;
  fileName: string;
  fileSizeBytes: number;
  totalPages: number | null;
  slicedInfo: string | null;
}

export interface VerificationLogEntry {
  id: string;
  timestamp: string;
  fileName: string;
  subjectGrade: string;
  requestedScope: string;
  attemptNumber: number;
  status: 'rejected' | 'reextracted' | 'confirmed';
  extractedLessonLabel: string;
  extractedPages: string;
  userFeedback: string;
  resolutionNote?: string;
}

export interface LessonPlanActivityStep {
  phaseLabel: string;
  teacherAction: string;
  studentAction: string;
}

export interface LessonPlanActivity {
  phase: string;
  durationMinutes: number;
  objective: string;
  content: string;
  expectedProduct: string;
  executionSteps: LessonPlanActivityStep[];
}

export interface LessonPlan {
  title: string;
  subjectGrade: string;
  topicOrChapter: string;
  durationPeriods: number;
  sourceReference: string;
  objectives: {
    knowledge: string[];
    specificCompetencies: string[];
    generalCompetencies: string[];
    qualities: string[];
  };
  teachingMaterials: {
    teacher: string[];
    students: string[];
  };
  activities: LessonPlanActivity[];
  boardSummary: string[];
  homeworkNotes: string[];
}

export interface MultipleChoiceQuestion {
  number: number;
  level: 'Nhận biết' | 'Thông hiểu' | 'Vận dụng';
  question: string;
  options: {
    key: 'A' | 'B' | 'C' | 'D';
    text: string;
  }[];
  correctKey: 'A' | 'B' | 'C' | 'D';
  explanation: string;
}

export interface ShortEssayQuestion {
  number: number;
  level: 'Nhận biết' | 'Thông hiểu' | 'Vận dụng' | 'Vận dụng cao';
  question: string;
  points: number;
  suggestedAnswer: string;
  gradingRubric: string[];
}

export interface AssessmentQuiz {
  title: string;
  subjectGrade: string;
  lessonReference: string;
  durationMinutes: number;
  totalPoints: number;
  matrixSummary: string;
  multipleChoice: MultipleChoiceQuestion[];
  shortEssays: ShortEssayQuestion[];
}
