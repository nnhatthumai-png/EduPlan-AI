import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { AssessmentQuiz, LessonPlan, VerificationLogEntry } from '../types';

function slugifyFileName(value: string, fallback: string): string {
  const cleaned = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 60);
  return cleaned || fallback;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
}

export function formatDateTimeVi(isoString: string): string {
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  } catch {
    return isoString;
  }
}

export function lessonPlanToText(plan: LessonPlan): string {
  const lines: string[] = [];
  lines.push(plan.title.toUpperCase());
  lines.push(`Môn học / Cấp lớp: ${plan.subjectGrade}`);
  if (plan.topicOrChapter) lines.push(`Chủ đề / Chương: ${plan.topicOrChapter}`);
  lines.push(`Thời lượng: ${plan.durationPeriods} tiết (${plan.durationPeriods * 45} phút)`);
  lines.push(`Nguồn học liệu đã kiểm duyệt: ${plan.sourceReference}`);
  lines.push('');

  lines.push('I. MỤC TIÊU BÀI HỌC');
  lines.push('1. Kiến thức:');
  plan.objectives.knowledge.forEach((item) => lines.push(`- ${item}`));
  lines.push('2. Năng lực:');
  lines.push('  a) Năng lực đặc thù:');
  plan.objectives.specificCompetencies.forEach((item) => lines.push(`  - ${item}`));
  lines.push('  b) Năng lực chung:');
  plan.objectives.generalCompetencies.forEach((item) => lines.push(`  - ${item}`));
  lines.push('3. Phẩm chất:');
  plan.objectives.qualities.forEach((item) => lines.push(`- ${item}`));
  lines.push('');

  lines.push('II. THIẾT BỊ DẠY HỌC VÀ HỌC LIỆU');
  lines.push('1. Giáo viên:');
  plan.teachingMaterials.teacher.forEach((item) => lines.push(`- ${item}`));
  lines.push('2. Học sinh:');
  plan.teachingMaterials.students.forEach((item) => lines.push(`- ${item}`));
  lines.push('');

  lines.push('III. TIẾN TRÌNH DẠY HỌC');
  plan.activities.forEach((act) => {
    lines.push('');
    lines.push(`${act.phase} (${act.durationMinutes} phút)`);
    lines.push(`- Mục tiêu: ${act.objective}`);
    lines.push(`- Nội dung: ${act.content}`);
    lines.push(`- Sản phẩm dự kiến: ${act.expectedProduct}`);
    lines.push('- Tổ chức thực hiện:');
    act.executionSteps.forEach((step) => {
      lines.push(`  * ${step.phaseLabel}`);
      lines.push(`    + Hoạt động của GV: ${step.teacherAction}`);
      lines.push(`    + Hoạt động của HS: ${step.studentAction}`);
    });
  });

  if (plan.boardSummary.length > 0) {
    lines.push('');
    lines.push('IV. NỘI DUNG GHI BẢNG GỢI Ý');
    plan.boardSummary.forEach((item) => lines.push(`- ${item}`));
  }

  if (plan.homeworkNotes.length > 0) {
    lines.push('');
    lines.push('V. HƯỚNG DẪN TỰ HỌC & DẶN DÒ');
    plan.homeworkNotes.forEach((item) => lines.push(`- ${item}`));
  }

  return lines.join('\n');
}

export function assessmentToText(quiz: AssessmentQuiz, includeAnswers: boolean): string {
  const lines: string[] = [];
  lines.push(quiz.title.toUpperCase());
  lines.push(`Môn học / Cấp lớp: ${quiz.subjectGrade}`);
  lines.push(`Phạm vi bài học: ${quiz.lessonReference}`);
  lines.push(`Thời gian làm bài: ${quiz.durationMinutes} phút · Thang điểm: ${quiz.totalPoints}`);
  if (includeAnswers && quiz.matrixSummary) {
    lines.push(`Ma trận nhận thức: ${quiz.matrixSummary}`);
  }
  lines.push('');

  lines.push('PHẦN I. CÂU HỎI TRẮC NGHIỆM');
  quiz.multipleChoice.forEach((q) => {
    lines.push(`Câu ${q.number}${includeAnswers ? ` [${q.level}]` : ''}: ${q.question}`);
    q.options.forEach((opt) => lines.push(`  ${opt.key}. ${opt.text}`));
    lines.push('');
  });

  if (quiz.shortEssays.length > 0) {
    lines.push('PHẦN II. CÂU HỎI TỰ LUẬN NGẮN');
    quiz.shortEssays.forEach((q) => {
      lines.push(`Câu ${q.number} (${q.points} điểm)${includeAnswers ? ` [${q.level}]` : ''}: ${q.question}`);
      lines.push('');
    });
  }

  if (includeAnswers) {
    lines.push('----------------------------------------');
    lines.push('ĐÁP ÁN & HƯỚNG DẪN CHẤM');
    lines.push('');
    lines.push('1. Đáp án trắc nghiệm:');
    quiz.multipleChoice.forEach((q) => {
      lines.push(`- Câu ${q.number}: ${q.correctKey} (${q.explanation})`);
    });
    if (quiz.shortEssays.length > 0) {
      lines.push('');
      lines.push('2. Gợi ý đáp án & biểu điểm tự luận:');
      quiz.shortEssays.forEach((q) => {
        lines.push(`- Câu ${q.number} (${q.points} điểm): ${q.suggestedAnswer}`);
        q.gradingRubric.forEach((r) => lines.push(`    + ${r}`));
      });
    }
  }

  return lines.join('\n');
}

function makeBorder() {
  return {
    top: { style: BorderStyle.SINGLE, size: 4, color: 'C5CFD9' },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: 'C5CFD9' },
    left: { style: BorderStyle.SINGLE, size: 4, color: 'C5CFD9' },
    right: { style: BorderStyle.SINGLE, size: 4, color: 'C5CFD9' },
  };
}

function makeBulletParagraph(text: string): Paragraph {
  return new Paragraph({
    text,
    bullet: { level: 0 },
    spacing: { after: 60 },
  });
}

export async function downloadLessonPlanDocx(plan: LessonPlan): Promise<void> {
  const children: (Paragraph | Table)[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: 'KẾ HOẠCH DẠY HỌC',
          bold: true,
          size: 28,
          color: '0F4C5C',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: plan.title,
          bold: true,
          size: 24,
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({ text: 'Môn học / Cấp lớp: ', bold: true }),
        new TextRun({ text: plan.subjectGrade }),
      ],
    }),
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({ text: 'Chủ đề / Chương: ', bold: true }),
        new TextRun({ text: plan.topicOrChapter || 'Theo sách giáo khoa' }),
      ],
    }),
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({ text: 'Thời lượng: ', bold: true }),
        new TextRun({ text: `${plan.durationPeriods} tiết (${plan.durationPeriods * 45} phút)` }),
      ],
    }),
    new Paragraph({
      spacing: { after: 200 },
      children: [
        new TextRun({ text: 'Nguồn học liệu đã kiểm duyệt: ', bold: true }),
        new TextRun({ text: plan.sourceReference, italics: true }),
      ],
    }),
    new Paragraph({
      text: 'I. MỤC TIÊU BÀI HỌC',
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 120, after: 100 },
    }),
    new Paragraph({
      spacing: { after: 60 },
      children: [new TextRun({ text: '1. Kiến thức', bold: true })],
    }),
    ...plan.objectives.knowledge.map(makeBulletParagraph),
    new Paragraph({
      spacing: { before: 80, after: 60 },
      children: [new TextRun({ text: '2. Năng lực đặc thù', bold: true })],
    }),
    ...plan.objectives.specificCompetencies.map(makeBulletParagraph),
    new Paragraph({
      spacing: { before: 80, after: 60 },
      children: [new TextRun({ text: '3. Năng lực chung', bold: true })],
    }),
    ...plan.objectives.generalCompetencies.map(makeBulletParagraph),
    new Paragraph({
      spacing: { before: 80, after: 60 },
      children: [new TextRun({ text: '4. Phẩm chất', bold: true })],
    }),
    ...plan.objectives.qualities.map(makeBulletParagraph),
    new Paragraph({
      text: 'II. THIẾT BỊ DẠY HỌC VÀ HỌC LIỆU',
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 180, after: 100 },
    }),
    new Paragraph({
      spacing: { after: 60 },
      children: [new TextRun({ text: '1. Giáo viên', bold: true })],
    }),
    ...plan.teachingMaterials.teacher.map(makeBulletParagraph),
    new Paragraph({
      spacing: { before: 80, after: 60 },
      children: [new TextRun({ text: '2. Học sinh', bold: true })],
    }),
    ...plan.teachingMaterials.students.map(makeBulletParagraph),
    new Paragraph({
      text: 'III. TIẾN TRÌNH DẠY HỌC',
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 180, after: 100 },
    }),
  ];

  for (const act of plan.activities) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 160, after: 80 },
        children: [
          new TextRun({
            text: `${act.phase} (${act.durationMinutes} phút)`,
            bold: true,
            color: '0F4C5C',
          }),
        ],
      }),
      new Paragraph({
        spacing: { after: 50 },
        children: [
          new TextRun({ text: 'Mục tiêu: ', bold: true }),
          new TextRun({ text: act.objective }),
        ],
      }),
      new Paragraph({
        spacing: { after: 50 },
        children: [
          new TextRun({ text: 'Nội dung: ', bold: true }),
          new TextRun({ text: act.content }),
        ],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: 'Sản phẩm dự kiến: ', bold: true }),
          new TextRun({ text: act.expectedProduct }),
        ],
      })
    );

    const headerRow = new TableRow({
      tableHeader: true,
      children: [
        new TableCell({
          width: { size: 50, type: WidthType.PERCENTAGE },
          shading: { type: ShadingType.CLEAR, fill: 'EAF3F5' },
          borders: makeBorder(),
          children: [
            new Paragraph({
              children: [new TextRun({ text: 'HOẠT ĐỘNG CỦA GIÁO VIÊN', bold: true, size: 20 })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 50, type: WidthType.PERCENTAGE },
          shading: { type: ShadingType.CLEAR, fill: 'EAF3F5' },
          borders: makeBorder(),
          children: [
            new Paragraph({
              children: [new TextRun({ text: 'HOẠT ĐỘNG CỦA HỌC SINH', bold: true, size: 20 })],
            }),
          ],
        }),
      ],
    });

    const dataRows = act.executionSteps.map(
      (step) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: makeBorder(),
              children: [
                new Paragraph({
                  spacing: { after: 40 },
                  children: [new TextRun({ text: step.phaseLabel, bold: true, size: 20 })],
                }),
                new Paragraph({
                  children: [new TextRun({ text: step.teacherAction, size: 20 })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: makeBorder(),
              children: [
                new Paragraph({
                  children: [new TextRun({ text: step.studentAction, size: 20 })],
                }),
              ],
            }),
          ],
        })
    );

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [headerRow, ...dataRows],
      }),
      new Paragraph({ text: '', spacing: { after: 80 } })
    );
  }

  if (plan.boardSummary.length > 0) {
    children.push(
      new Paragraph({
        text: 'IV. NỘI DUNG GHI BẢNG GỢI Ý',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 160, after: 80 },
      }),
      ...plan.boardSummary.map(makeBulletParagraph)
    );
  }

  if (plan.homeworkNotes.length > 0) {
    children.push(
      new Paragraph({
        text: 'V. HƯỚNG DẪN TỰ HỌC & DẶN DÒ',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 160, after: 80 },
      }),
      ...plan.homeworkNotes.map(makeBulletParagraph)
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `ke-hoach-day-hoc-${slugifyFileName(plan.title, 'eduplan')}.docx`);
}

export async function downloadAssessmentDocx(quiz: AssessmentQuiz): Promise<void> {
  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({ text: quiz.title.toUpperCase(), bold: true, size: 26, color: '0F4C5C' }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 140 },
      children: [
        new TextRun({
          text: `Môn: ${quiz.subjectGrade} · Thời gian: ${quiz.durationMinutes} phút · Thang điểm: ${quiz.totalPoints}`,
          italics: true,
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 160 },
      children: [new TextRun({ text: `Phạm vi kiến thức: ${quiz.lessonReference}` })],
    }),
    new Paragraph({
      text: 'PHẦN I. TRẮC NGHIỆM',
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 100 },
    }),
  ];

  quiz.multipleChoice.forEach((q) => {
    children.push(
      new Paragraph({
        spacing: { before: 80, after: 40 },
        children: [
          new TextRun({ text: `Câu ${q.number}: `, bold: true }),
          new TextRun({ text: q.question }),
        ],
      })
    );
    q.options.forEach((opt) => {
      children.push(
        new Paragraph({
          indent: { left: 360 },
          spacing: { after: 30 },
          children: [
            new TextRun({ text: `${opt.key}. `, bold: true }),
            new TextRun({ text: opt.text }),
          ],
        })
      );
    });
  });

  if (quiz.shortEssays.length > 0) {
    children.push(
      new Paragraph({
        text: 'PHẦN II. TỰ LUẬN NGẮN',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 180, after: 100 },
      })
    );
    quiz.shortEssays.forEach((q) => {
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 100 },
          children: [
            new TextRun({ text: `Câu ${q.number} (${q.points} điểm): `, bold: true }),
            new TextRun({ text: q.question }),
          ],
        })
      );
    });
  }

  // Answer key on new page
  children.push(
    new Paragraph({ children: [new PageBreak()] }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: 'ĐÁP ÁN & HƯỚNG DẪN CHẤM',
          bold: true,
          size: 26,
          color: '0F4C5C',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 120 },
      children: [
        new TextRun({ text: 'Ma trận nhận thức: ', bold: true }),
        new TextRun({ text: quiz.matrixSummary }),
      ],
    }),
    new Paragraph({
      text: '1. Đáp án phần Trắc nghiệm',
      heading: HeadingLevel.HEADING_2,
      spacing: { after: 80 },
    }),
    ...quiz.multipleChoice.map(
      (q) =>
        new Paragraph({
          spacing: { after: 50 },
          children: [
            new TextRun({ text: `Câu ${q.number} (${q.level}): ${q.correctKey} — `, bold: true }),
            new TextRun({ text: q.explanation }),
          ],
        })
    )
  );

  if (quiz.shortEssays.length > 0) {
    children.push(
      new Paragraph({
        text: '2. Gợi ý đáp án & biểu điểm Tự luận',
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 160, after: 80 },
      })
    );
    quiz.shortEssays.forEach((q) => {
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 40 },
          children: [
            new TextRun({ text: `Câu ${q.number} (${q.points} điểm · ${q.level}): `, bold: true }),
            new TextRun({ text: q.suggestedAnswer }),
          ],
        }),
        ...q.gradingRubric.map(makeBulletParagraph)
      );
    });
  }

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `bai-kiem-tra-${slugifyFileName(quiz.title, 'eduplan')}.docx`);
}

function escapeCsvCell(value: string): string {
  const safe = (value || '').replace(/"/g, '""');
  return `"${safe}"`;
}

export function exportLogToCsv(entries: VerificationLogEntry[]): void {
  const headers = [
    'Thời gian',
    'Tên tệp PDF',
    'Môn học / Cấp lớp',
    'Phạm vi yêu cầu',
    'Lần thứ',
    'Trạng thái',
    'Kết quả AI trích xuất',
    'Trang phát hiện',
    'Ghi chú lỗi / Phản hồi giáo viên',
    'Ghi chú điều chỉnh của AI',
  ];

  const statusLabel = (s: VerificationLogEntry['status']) => {
    if (s === 'confirmed') return 'Đã xác nhận đúng';
    if (s === 'reextracted') return 'Đã trích xuất lại';
    return 'Báo lỗi / Chưa đúng';
  };

  const rows = entries.map((e) =>
    [
      formatDateTimeVi(e.timestamp),
      e.fileName,
      e.subjectGrade,
      e.requestedScope,
      String(e.attemptNumber),
      statusLabel(e.status),
      e.extractedLessonLabel,
      e.extractedPages,
      e.userFeedback,
      e.resolutionNote || '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  // Prefix UTF-8 BOM for proper Vietnamese rendering in Microsoft Excel
  const csv = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  triggerBlobDownload(blob, 'nhat-ky-kiem-tra-trich-xuat-eduplan.csv');
}

export function logToMarkdown(entries: VerificationLogEntry[]): string {
  const lines = [
    '# Nhật ký kiểm tra & Lỗi trích xuất AI (EduPlan AI)',
    '',
    '| Thời gian | Tệp PDF | Môn/Lớp | Lần | Trạng thái | Kết quả trích xuất | Ghi chú lỗi / Cách sửa |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  ];

  const statusMap: Record<VerificationLogEntry['status'], string> = {
    confirmed: 'Đã xác nhận đúng',
    rejected: 'Báo lỗi / Chưa đúng',
    reextracted: 'Đã trích xuất lại',
  };

  for (const e of entries) {
    const clean = (s: string) => (s || '—').replace(/\|/g, '/').replace(/\n+/g, ' ');
    lines.push(
      `| ${clean(formatDateTimeVi(e.timestamp))} | ${clean(e.fileName)} | ${clean(e.subjectGrade)} | ${e.attemptNumber} | ${statusMap[e.status]} | ${clean(`${e.extractedLessonLabel} (${e.extractedPages})`)} | ${clean(e.userFeedback || e.resolutionNote || '—')} |`
    );
  }
  return lines.join('\n');
}
