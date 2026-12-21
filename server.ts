import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { PDFDocument } from 'pdf-lib';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB upload cap
const INLINE_SLICE_THRESHOLD_BYTES = 14 * 1024 * 1024; // Slice oversized PDFs to keep Gemini responsive
const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_CACHED_SESSIONS = 8;

interface CachedPdf {
  buffer: Buffer;
  fileName: string;
  fileSizeBytes: number;
  totalPages: number | null;
  lastAccessAt: number;
}

const pdfCache = new Map<string, CachedPdf>();

function cleanupPdfCache() {
  const now = Date.now();
  for (const [id, entry] of pdfCache.entries()) {
    if (now - entry.lastAccessAt > SESSION_TTL_MS) {
      pdfCache.delete(id);
    }
  }
  while (pdfCache.size > MAX_CACHED_SESSIONS) {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;
    for (const [id, entry] of pdfCache.entries()) {
      if (entry.lastAccessAt < oldestTime) {
        oldestTime = entry.lastAccessAt;
        oldestKey = id;
      }
    }
    if (oldestKey) {
      pdfCache.delete(oldestKey);
    } else {
      break;
    }
  }
}

setInterval(cleanupPdfCache, 15 * 60 * 1000).unref();

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'Chưa tìm thấy khóa kết nối AI trên máy chủ. Vui lòng kiểm tra cấu hình GEMINI_API_KEY trong bảng Settings > Secrets.'
    ) as Error & { statusCode?: number };
    err.statusCode = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function sanitizeText(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLen);
}

function parseOptionalPage(value: unknown): number | null {
  const raw = sanitizeText(value, 16);
  if (!raw) return null;
  const num = Number.parseInt(raw, 10);
  if (!Number.isFinite(num) || num < 1 || num > 2000) return null;
  return num;
}

function isPdfBuffer(buffer: Buffer): boolean {
  if (buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

function safeJsonParse<T>(rawText: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const msg = error instanceof Error ? error.message : String(error);
  const statusMatch = msg.match(/\b(400|401|403|404|413|429|500|503)\b/);
  const explicitStatus = (error as { statusCode?: number; status?: number } | null)?.statusCode
    ?? (error as { status?: number } | null)?.status;
  const code = explicitStatus || (statusMatch ? Number(statusMatch[1]) : 500);

  if (msg.includes('GEMINI_API_KEY') || msg.includes('API_KEY_INVALID') || code === 401) {
    return {
      status: 500,
      message:
        'Khóa API Gemini chưa hợp lệ hoặc chưa được cấu hình. Vui lòng kiểm tra trong mục Settings > Secrets.',
    };
  }
  if (msg.includes('PERMISSION_DENIED') || code === 403) {
    return {
      status: 403,
      message:
        'Không có quyền truy cập dịch vụ AI với khóa hiện tại. Vui lòng kiểm tra lại cấu hình trong Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || code === 429) {
    return {
      status: 429,
      message:
        'Hệ thống AI đang tạm thời quá tải hoặc vượt hạn mức. Vui lòng chờ vài giây rồi thử lại.',
    };
  }
  if (code === 413 || msg.toLowerCase().includes('payload') || msg.toLowerCase().includes('too large')) {
    return {
      status: 413,
      message:
        'Tệp PDF vượt quá dung lượng xử lý trực tiếp. Vui lòng nhập khoảng trang cụ thể nhỏ hơn hoặc cắt bớt số trang PDF.',
    };
  }
  if (msg.includes('Chưa tìm thấy khóa')) {
    return { status: 500, message: msg };
  }
  return {
    status: code >= 400 && code < 600 ? code : 502,
    message: 'Không thể xử lý yêu cầu với AI lúc này. Vui lòng kiểm tra kết nối và thử lại.',
  };
}

async function runWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('DEADLINE_EXCEEDED');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 700 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (file.mimetype !== 'application/pdf' && ext !== '.pdf') {
      cb(new Error('INVALID_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

const EXTRACT_SCHEMA = {
  type: 'object',
  properties: {
    lessonNumber: { type: 'string', description: 'Ví dụ: Bài 1, Bài 3, hoặc Chủ đề 2.' },
    lessonName: { type: 'string', description: 'Tên chính xác của bài học in trong sách giáo khoa.' },
    topicOrChapter: { type: 'string', description: 'Tên chủ đề hoặc chương chứa bài học này.' },
    bookPages: {
      type: 'string',
      description: 'Khoảng số trang in trên giấy sách giáo khoa (ví dụ: Trang 6 – 10).',
    },
    pdfPages: {
      type: 'string',
      description: 'Khoảng số trang thực tế trong tệp PDF (ví dụ: Trang 8 – 12 trong PDF).',
    },
    scopeMatchStatus: {
      type: 'string',
      enum: ['matched', 'partial', 'warning'],
      description:
        'matched nếu trích xuất đúng hoàn toàn phạm vi yêu cầu; partial nếu thiếu/dư một phần nhỏ hoặc số trang in lệch với trang PDF; warning nếu không tìm thấy chính xác bài học yêu cầu.',
    },
    scopeMatchNote: {
      type: 'string',
      description:
        'Ghi chú ngắn gọn bằng tiếng Việt giải thích đối chiếu giữa phạm vi người dùng yêu cầu và vị trí thực tế tìm thấy trong PDF.',
    },
    learningObjectivesFromBook: {
      type: 'array',
      items: { type: 'string' },
      description: 'Các mục tiêu/yêu cầu cần đạt in ngay đầu bài học trong sách giáo khoa.',
    },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          heading: { type: 'string', description: 'Tên mục con trong bài học (ví dụ: 1. Thông tin và dữ liệu).' },
          pageRef: { type: 'string', description: 'Trang chứa mục này.' },
          summaryPoints: {
            type: 'array',
            items: { type: 'string' },
            description: 'Các ý kiến thức chính được trích xuất chính xác từ mục này.',
          },
          keyTerms: {
            type: 'array',
            items: { type: 'string' },
            description: 'Các khái niệm/thuật ngữ cốt lõi xuất hiện trong mục.',
          },
        },
        required: ['heading', 'pageRef', 'summaryPoints', 'keyTerms'],
      },
    },
    keyConcepts: {
      type: 'array',
      items: { type: 'string' },
      description: 'Tổng hợp các kiến thức trọng tâm, ghi nhớ cuối bài/mục.',
    },
    exercises: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string', description: 'Nhãn hoạt động hoặc câu hỏi (VD: Hoạt động 1, Luyện tập 2, Vận dụng).' },
          pageRef: { type: 'string', description: 'Trang xuất hiện câu hỏi/bài tập.' },
          prompt: { type: 'string', description: 'Nội dung câu hỏi hoặc yêu cầu bài tập.' },
        },
        required: ['label', 'pageRef', 'prompt'],
      },
    },
    rawSourceExcerpt: {
      type: 'string',
      description:
        'Trích dẫn nguyên văn 1–2 câu mở đầu và 1–2 câu kết thúc của phạm vi đã trích xuất để giáo viên đối chiếu nhanh với sách gốc.',
    },
    resolutionNote: {
      type: 'string',
      description:
        'Chỉ điền nếu đây là lần trích xuất lại: mô tả ngắn gọn đã điều chỉnh gì theo phản hồi của giáo viên. Nếu là lần đầu thì để chuỗi rỗng.',
    },
  },
  required: [
    'lessonNumber',
    'lessonName',
    'topicOrChapter',
    'bookPages',
    'pdfPages',
    'scopeMatchStatus',
    'scopeMatchNote',
    'learningObjectivesFromBook',
    'sections',
    'keyConcepts',
    'exercises',
    'rawSourceExcerpt',
    'resolutionNote',
  ],
};

const LESSON_PLAN_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Tên Kế hoạch dạy học đầy đủ.' },
    subjectGrade: { type: 'string' },
    topicOrChapter: { type: 'string' },
    durationPeriods: { type: 'integer' },
    sourceReference: { type: 'string', description: 'Ghi rõ nguồn sách, bài số, số trang đã xác nhận.' },
    objectives: {
      type: 'object',
      properties: {
        knowledge: { type: 'array', items: { type: 'string' } },
        specificCompetencies: { type: 'array', items: { type: 'string' } },
        generalCompetencies: { type: 'array', items: { type: 'string' } },
        qualities: { type: 'array', items: { type: 'string' } },
      },
      required: ['knowledge', 'specificCompetencies', 'generalCompetencies', 'qualities'],
    },
    teachingMaterials: {
      type: 'object',
      properties: {
        teacher: { type: 'array', items: { type: 'string' } },
        students: { type: 'array', items: { type: 'string' } },
      },
      required: ['teacher', 'students'],
    },
    activities: {
      type: 'array',
      description:
        'Đúng 4 hoạt động chuẩn Công văn 5512: Khởi động (Mở đầu), Hình thành kiến thức mới, Luyện tập, Vận dụng.',
      items: {
        type: 'object',
        properties: {
          phase: { type: 'string' },
          durationMinutes: { type: 'integer' },
          objective: { type: 'string' },
          content: { type: 'string' },
          expectedProduct: { type: 'string' },
          executionSteps: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                phaseLabel: {
                  type: 'string',
                  description:
                    'Bước 1: Chuyển giao nhiệm vụ / Bước 2: Thực hiện nhiệm vụ / Bước 3: Báo cáo, thảo luận / Bước 4: Kết luận, nhận định.',
                },
                teacherAction: { type: 'string' },
                studentAction: { type: 'string' },
              },
              required: ['phaseLabel', 'teacherAction', 'studentAction'],
            },
          },
        },
        required: ['phase', 'durationMinutes', 'objective', 'content', 'expectedProduct', 'executionSteps'],
      },
    },
    boardSummary: {
      type: 'array',
      items: { type: 'string' },
      description: 'Đề mục và nội dung ngắn gọn học sinh ghi vở / trình bày trên bảng.',
    },
    homeworkNotes: {
      type: 'array',
      items: { type: 'string' },
      description: 'Hướng dẫn học sinh tự học, chuẩn bị bài tiếp theo.',
    },
  },
  required: [
    'title',
    'subjectGrade',
    'topicOrChapter',
    'durationPeriods',
    'sourceReference',
    'objectives',
    'teachingMaterials',
    'activities',
    'boardSummary',
    'homeworkNotes',
  ],
};

const ASSESSMENT_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    subjectGrade: { type: 'string' },
    lessonReference: { type: 'string' },
    durationMinutes: { type: 'integer' },
    totalPoints: { type: 'integer' },
    matrixSummary: {
      type: 'string',
      description: 'Tóm tắt ngắn gọn ma trận nhận thức (Nhận biết / Thông hiểu / Vận dụng).',
    },
    multipleChoice: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          number: { type: 'integer' },
          level: { type: 'string', enum: ['Nhận biết', 'Thông hiểu', 'Vận dụng'] },
          question: { type: 'string' },
          options: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                key: { type: 'string', enum: ['A', 'B', 'C', 'D'] },
                text: { type: 'string' },
              },
              required: ['key', 'text'],
            },
          },
          correctKey: { type: 'string', enum: ['A', 'B', 'C', 'D'] },
          explanation: { type: 'string' },
        },
        required: ['number', 'level', 'question', 'options', 'correctKey', 'explanation'],
      },
    },
    shortEssays: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          number: { type: 'integer' },
          level: { type: 'string', enum: ['Nhận biết', 'Thông hiểu', 'Vận dụng', 'Vận dụng cao'] },
          question: { type: 'string' },
          points: { type: 'number' },
          suggestedAnswer: { type: 'string' },
          gradingRubric: { type: 'array', items: { type: 'string' } },
        },
        required: ['number', 'level', 'question', 'points', 'suggestedAnswer', 'gradingRubric'],
      },
    },
  },
  required: [
    'title',
    'subjectGrade',
    'lessonReference',
    'durationMinutes',
    'totalPoints',
    'matrixSummary',
    'multipleChoice',
    'shortEssays',
  ],
};

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post(
    '/api/extract',
    (req: Request, res: Response, next: NextFunction) => {
      upload.single('pdf')(req, res, (err: unknown) => {
        if (!err) return next();
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            error: 'Tệp PDF vượt quá giới hạn 25 MB. Vui lòng tách riêng các trang chứa bài học rồi tải lên lại.',
          });
          return;
        }
        if (err instanceof Error && err.message === 'INVALID_FILE_TYPE') {
          res.status(400).json({ error: 'Chỉ chấp nhận tệp định dạng PDF (.pdf).' });
          return;
        }
        res.status(400).json({ error: 'Không thể đọc tệp tải lên. Vui lòng thử lại.' });
      });
    },
    async (req: Request, res: Response) => {
      try {
        cleanupPdfCache();

        const subjectGrade = sanitizeText(req.body?.subjectGrade, 120);
        const textbookSeries = sanitizeText(req.body?.textbookSeries, 120);
        const lessonTitle = sanitizeText(req.body?.lessonTitle, 240);
        const extraNotes = sanitizeText(req.body?.extraNotes, 600);
        const pageFrom = parseOptionalPage(req.body?.pageFrom);
        const pageTo = parseOptionalPage(req.body?.pageTo);
        const attemptNumber = Math.max(1, Math.min(20, Number.parseInt(String(req.body?.attemptNumber || '1'), 10) || 1));
        const feedback = sanitizeText(req.body?.feedback, 1000);
        const previousExtractionJson = sanitizeText(req.body?.previousExtractionJson, 8000);
        const existingSessionId = sanitizeText(req.body?.sessionId, 80);

        if (!subjectGrade) {
          res.status(400).json({ error: 'Vui lòng nhập Môn học / Cấp lớp.' });
          return;
        }
        if (!lessonTitle && (pageFrom === null || pageTo === null)) {
          res.status(400).json({
            error: 'Vui lòng nhập tên bài/chủ đề cụ thể hoặc khoảng trang cần trích xuất.',
          });
          return;
        }
        if (pageFrom !== null && pageTo !== null && pageFrom > pageTo) {
          res.status(400).json({
            error: 'Số trang bắt đầu không thể lớn hơn số trang kết thúc.',
          });
          return;
        }

        let pdfEntry: CachedPdf | undefined;
        let sessionId = existingSessionId;

        if (req.file) {
          if (!isPdfBuffer(req.file.buffer)) {
            res.status(400).json({
              error: 'Tệp tải lên không phải là file PDF hợp lệ. Vui lòng kiểm tra lại.',
            });
            return;
          }

          let totalPages: number | null = null;
          try {
            const doc = await PDFDocument.load(req.file.buffer, { ignoreEncryption: true });
            totalPages = doc.getPageCount();
          } catch {
            totalPages = null;
          }

          sessionId = crypto.randomUUID();
          // Normalize filename for display (strip path segments)
          const safeFileName = path.basename(req.file.originalname || 'tai-lieu.pdf').slice(0, 180);
          pdfEntry = {
            buffer: req.file.buffer,
            fileName: safeFileName,
            fileSizeBytes: req.file.size,
            totalPages,
            lastAccessAt: Date.now(),
          };
          pdfCache.set(sessionId, pdfEntry);
        } else if (existingSessionId && pdfCache.has(existingSessionId)) {
          pdfEntry = pdfCache.get(existingSessionId)!;
          pdfEntry.lastAccessAt = Date.now();
        } else {
          res.status(409).json({
            code: 'SESSION_EXPIRED',
            error: 'Phiên lưu tệp PDF đã hết hạn trên máy chủ. Vui lòng gửi lại tệp PDF để trích xuất.',
          });
          return;
        }

        let bufferToSend = pdfEntry.buffer;
        let slicedInfo: string | null = null;

        if (
          pdfEntry.buffer.length > INLINE_SLICE_THRESHOLD_BYTES &&
          pageFrom !== null &&
          pageTo !== null &&
          pdfEntry.totalPages !== null &&
          pdfEntry.totalPages > 0
        ) {
          try {
            const srcDoc = await PDFDocument.load(pdfEntry.buffer, { ignoreEncryption: true });
            const startIdx = Math.max(0, pageFrom - 4);
            const endIdx = Math.min(srcDoc.getPageCount() - 1, pageTo + 10);
            const indices: number[] = [];
            for (let i = startIdx; i <= endIdx; i++) {
              indices.push(i);
            }
            if (indices.length > 0 && indices.length < srcDoc.getPageCount()) {
              const sliced = await PDFDocument.create();
              const copied = await sliced.copyPages(srcDoc, indices);
              copied.forEach((p) => sliced.addPage(p));
              const slicedBytes = await sliced.save();
              bufferToSend = Buffer.from(slicedBytes);
              slicedInfo = `Đã tự động tách vùng đệm trang PDF ${startIdx + 1}–${endIdx + 1} / ${pdfEntry.totalPages} trang để tăng độ chính xác.`;
            }
          } catch {
            // Fall back to full buffer if slicing fails
          }
        }

        const pageRangeLabel =
          pageFrom !== null && pageTo !== null
            ? `Từ trang ${pageFrom} đến trang ${pageTo}`
            : pageFrom !== null
              ? `Từ trang ${pageFrom}`
              : pageTo !== null
                ? `Đến trang ${pageTo}`
                : 'Không giới hạn số trang cụ thể (ưu tiên theo tên bài/chủ đề)';

        const feedbackBlock = feedback
          ? `\n\n### PHẢN HỒI SỬA LỖI TỪ GIÁO VIÊN (LẦN TRÍCH XUẤT THỨ ${attemptNumber}):\nGiáo viên báo kết quả trích xuất trước CHƯA ĐÚNG và ghi chú:\n"${feedback}"\n\nKết quả trước đó bị sai cần khắc phục:\n${previousExtractionJson}\n\nYÊU CẦU BẮT BUỘC: Đọc lại tệp PDF gốc thật kỹ, tuân thủ tuyệt đối ghi chú sửa lỗi trên, KHÔNG lặp lại lỗi cũ, và giải thích rõ đã điều chỉnh những gì trong trường resolutionNote.`
          : '';

        const userPrompt = `Hãy đọc tệp PDF sách giáo khoa đính kèm và trích xuất ĐÚNG phạm vi bài học theo yêu cầu sau:
- Môn học / Cấp lớp: ${subjectGrade}
- Bộ sách: ${textbookSeries || 'Không chỉ định (nhận diện trực tiếp từ PDF)'}
- Khoảng trang yêu cầu: ${pageRangeLabel}
- Tên bài / Chủ đề cụ thể: ${lessonTitle || 'Không chỉ định (lấy bài học nằm trong khoảng trang trên)'}
- Ghi chú thêm của giáo viên: ${extraNotes || 'Không có'}${slicedInfo ? `\n- Lưu ý kỹ thuật: ${slicedInfo} (số trang PDF gốc bắt đầu có thể lệch so với bản cắt, hãy đối chiếu theo số trang IN TRÊN TRANG SÁCH).` : ''}${feedbackBlock}

Quy tắc chống nhầm lẫn & chống bịa đặt:
1. Chỉ trích xuất đúng nội dung CÓ THỰC trong bài học/khoảng trang được yêu cầu. Tuyệt đối KHÔNG lấy lấn sang bài trước hoặc bài sau.
2. Ghi rõ cả số trang IN trên sách giáo khoa (bookPages) và số trang thứ tự trong PDF (pdfPages) nếu xác định được.
3. Giữ nguyên thuật ngữ, đề mục, câu hỏi, hoạt động luyện tập/vận dụng trong sách giáo khoa.
4. Nếu phạm vi trang yêu cầu bị lệch so với số trang PDF hoặc bài học kéo dài qua trang khác, đặt scopeMatchStatus là "partial" hoặc "warning" và nêu rõ trong scopeMatchNote để giáo viên kiểm tra.
5. rawSourceExcerpt phải trích nguyên văn ngắn gọn đoạn đầu và đoạn cuối của phần nội dung vừa lấy.
6. Toàn bộ nội dung phản hồi bằng tiếng Việt chuẩn mực sư phạm.`;

        const ai = getGeminiClient();
        const interaction = await runWithRetry(() =>
          ai.interactions.create({
            model: MODEL_NAME,
            system_instruction:
              'Bạn là chuyên gia sư phạm và biên tập viên học liệu Việt Nam. Nhiệm vụ của bạn là đọc chính xác sách giáo khoa PDF theo đúng phạm vi được giao, tuyệt đối không suy diễn hoặc bịa thêm kiến thức ngoài tài liệu gốc, luôn báo cáo minh bạch số bài, tên bài, số trang in và số trang PDF để giáo viên kiểm chứng.',
            input: [
              {
                type: 'document',
                mime_type: 'application/pdf',
                data: bufferToSend.toString('base64'),
              },
              {
                type: 'text',
                text: userPrompt,
              },
            ],
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: EXTRACT_SCHEMA,
            },
            store: false,
          })
        );

        const rawOutput = interaction.output_text;
        if (!rawOutput) {
          res.status(502).json({
            error: 'AI không trả về dữ liệu trích xuất. Vui lòng thử lại hoặc kiểm tra tệp PDF.',
          });
          return;
        }

        const parsed = safeJsonParse<Record<string, unknown>>(rawOutput);
        const resolutionNote = typeof parsed.resolutionNote === 'string' ? parsed.resolutionNote : '';
        delete parsed.resolutionNote;

        res.json({
          sessionId,
          fileName: pdfEntry.fileName,
          fileSizeBytes: pdfEntry.fileSizeBytes,
          totalPages: pdfEntry.totalPages,
          slicedInfo,
          extracted: parsed,
          resolutionNote,
        });
      } catch (error) {
        const mapped = mapGeminiError(error);
        res.status(mapped.status).json({ error: mapped.message });
      }
    }
  );

  app.post('/api/lesson-plan', async (req: Request, res: Response) => {
    try {
      const extracted = req.body?.extracted;
      const scope = req.body?.scope;
      const durationPeriods = Math.max(1, Math.min(10, Number(req.body?.durationPeriods) || 1));
      const classProfile = sanitizeText(req.body?.classProfile, 400);

      if (!extracted || typeof extracted !== 'object' || !extracted.lessonName) {
        res.status(400).json({
          error: 'Chưa có nội dung trích xuất đã xác nhận. Vui lòng hoàn thành Bước 2 trước.',
        });
        return;
      }

      const subjectGrade = sanitizeText(scope?.subjectGrade, 120) || 'Chưa rõ';
      const textbookSeries = sanitizeText(scope?.textbookSeries, 120);

      const prompt = `Dựa TUYỆT ĐỐI vào nội dung sách giáo khoa ĐÃ ĐƯỢC GIÁO VIÊN KIỂM TRA VÀ XÁC NHẬN dưới đây, hãy thiết kế một **Kế hoạch dạy học (Giáo án)** chuẩn sư phạm Việt Nam (cấu trúc theo Công văn 5512/BGDĐT-GDTrH).

Thông tin bài học đã xác nhận:
- Môn học / Cấp lớp: ${subjectGrade}${textbookSeries ? ` (${textbookSeries})` : ''}
- Thời lượng dự kiến: ${durationPeriods} tiết (${durationPeriods * 45} phút)
- Đặc điểm lớp học / yêu cầu thêm: ${classProfile || 'Học sinh phổ thông, trình độ trung bình – khá'}

Nội dung trích xuất đã xác nhận (JSON):
${JSON.stringify(extracted, null, 2)}

Yêu cầu chất lượng sư phạm:
1. Phần **Mục tiêu bài học** chia rõ: Kiến thức, Năng lực đặc thù, Năng lực chung, Phẩm chất — bám sát yêu cầu cần đạt của bài học.
2. Phần **Thiết bị dạy học & học liệu** tách rõ chuẩn bị của Giáo viên và Học sinh.
3. Phần **Tiến trình dạy học** gồm ĐÚNG 4 hoạt động chuẩn:
   - Hoạt động 1: Khởi động (Mở đầu)
   - Hoạt động 2: Hình thành kiến thức mới (bao phủ toàn bộ các đề mục đã xác nhận trong bài)
   - Hoạt động 3: Luyện tập (tận dụng các câu hỏi/bài tập đã trích xuất từ SGK nếu có)
   - Hoạt động 4: Vận dụng
   Mỗi hoạt động ghi rõ thời lượng (tổng số phút của 4 hoạt động BẰNG ${durationPeriods * 45} phút), Mục tiêu, Nội dung, Sản phẩm dự kiến, và **4 bước tổ chức thực hiện** (Bước 1: Chuyển giao nhiệm vụ, Bước 2: Thực hiện nhiệm vụ, Bước 3: Báo cáo, thảo luận, Bước 4: Kết luận, nhận định) với cặp hành động song song Hoạt động của GV – Hoạt động của HS cụ thể, sinh động, dùng ngay được trên lớp khi đi thực tập/dạy học.
4. Bổ sung **boardSummary** (nội dung cốt lõi ghi bảng/ghi vở) và **homeworkNotes** (dặn dò tự học).
5. TUYỆT ĐỐI không tự ý chèn kiến thức của bài học khác ngoài nội dung đã xác nhận.
6. Ngôn ngữ tiếng Việt chuẩn mực, hành văn sư phạm rõ ràng.`;

      const ai = getGeminiClient();
      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: MODEL_NAME,
          system_instruction:
            'Bạn là giảng viên phương pháp giảng dạy và chuyên gia sư phạm Việt Nam, am hiểu sâu Chương trình GDPT 2018 và cấu trúc Kế hoạch bài dạy theo Công văn 5512. Luôn soạn giáo án rõ ràng, thực tiễn, đúng trọng tâm nội dung giáo viên đã kiểm duyệt.',
          input: prompt,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: LESSON_PLAN_SCHEMA,
          },
          store: false,
        })
      );

      const rawOutput = interaction.output_text;
      if (!rawOutput) {
        res.status(502).json({ error: 'AI không trả về Kế hoạch dạy học. Vui lòng thử lại.' });
        return;
      }

      const lessonPlan = safeJsonParse<Record<string, unknown>>(rawOutput);
      res.json({ lessonPlan });
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/assessment', async (req: Request, res: Response) => {
    try {
      const extracted = req.body?.extracted;
      const scope = req.body?.scope;
      const durationMinutes = Math.max(10, Math.min(90, Number(req.body?.durationMinutes) || 15));
      const mcCount = Math.max(3, Math.min(15, Number(req.body?.mcCount) || 6));
      const essayCount = Math.max(1, Math.min(5, Number(req.body?.essayCount) || 2));

      if (!extracted || typeof extracted !== 'object' || !extracted.lessonName) {
        res.status(400).json({
          error: 'Chưa có nội dung bài học đã xác nhận để tạo bài kiểm tra.',
        });
        return;
      }

      const subjectGrade = sanitizeText(scope?.subjectGrade, 120) || 'Chưa rõ';

      const prompt = `Dựa TUYỆT ĐỐI vào nội dung bài học sách giáo khoa ĐÃ ĐƯỢC GIÁO VIÊN XÁC NHẬN dưới đây, hãy biên soạn một **Bài kiểm tra đánh giá** thang điểm 10 kèm đáp án và hướng dẫn chấm chi tiết.

Thông tin bài kiểm tra:
- Môn học / Cấp lớp: ${subjectGrade}
- Thời gian làm bài: ${durationMinutes} phút
- Số câu trắc nghiệm 4 lựa chọn (A, B, C, D): ${mcCount} câu (phân bổ hợp lý Nhận biết, Thông hiểu, Vận dụng)
- Số câu tự luận ngắn: ${essayCount} câu (gồm gợi ý đáp án và thang điểm từng ý để tổng toàn bài ĐÚNG 10 điểm)

Nội dung trích xuất đã xác nhận (JSON):
${JSON.stringify(extracted, null, 2)}

Yêu cầu nghiêm ngặt:
1. Mọi câu hỏi PHẢI kiểm tra đúng kiến thức/thuật ngữ/tình huống nằm trong bài học đã xác nhận, không hỏi vượt chương trình hoặc kiến thức của bài khác.
2. Các phương án nhiễu (distractors) ở câu trắc nghiệm phải hợp lý, rõ ràng, không mơ hồ, duy nhất 1 đáp án đúng, có giải thích ngắn gọn lý do đúng.
3. Tổng điểm phần trắc nghiệm + phần tự luận phải bằng ĐÚNG 10 điểm. Ghi rõ điểm từng câu tự luận trong trường points và nêu cách tính điểm trong matrixSummary.
4. Ngôn ngữ tiếng Việt chuẩn mực, trong sáng.`;

      const ai = getGeminiClient();
      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: MODEL_NAME,
          system_instruction:
            'Bạn là chuyên gia kiểm tra đánh giá giáo dục phổ thông Việt Nam. Bạn biên soạn câu hỏi trắc nghiệm và tự luận bám sát yêu cầu cần đạt, chính xác về khoa học, rõ ràng về đáp án và tiêu chí chấm điểm.',
          input: prompt,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: ASSESSMENT_SCHEMA,
          },
          store: false,
        })
      );

      const rawOutput = interaction.output_text;
      if (!rawOutput) {
        res.status(502).json({ error: 'AI không trả về bài kiểm tra. Vui lòng thử lại.' });
        return;
      }

      const quiz = safeJsonParse<Record<string, unknown>>(rawOutput);
      res.json({ quiz });
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EduPlan AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EduPlan AI server:', err);
  process.exit(1);
});
