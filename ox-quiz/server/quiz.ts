import { readFileSync } from 'node:fs';
import { z } from 'zod';
import type { Choice, QuizMeta } from '../shared/protocol.js';

const QuestionSchema = z.object({
  text: z.string().trim().min(1, '문제 글이 비어 있어요').max(140, '문제 글은 140자까지예요'),
  answer: z.enum(['O', 'X'], { message: '정답은 "O" 또는 "X"로 적어 주세요' }),
  explanation: z.string().trim().max(160, '해설은 160자까지예요').default(''),
  timeLimitSec: z.number().int().min(3).max(120).optional(),
});

const QuizSchema = z.object({
  event: z.string().trim().max(40).default('BRIDGE DAY'),
  title: z.string().trim().min(1, '제목이 비어 있어요').max(40),
  subtitle: z.string().trim().max(60).default(''),
  defaultTimeLimitSec: z.number().int().min(3).max(120).default(10),
  allowEarlyQuestions: z.boolean().default(true),
  questions: z.array(QuestionSchema).min(1, '문제가 하나 이상 있어야 해요').max(30, '문제는 30개까지예요'),
});

export interface QuizQuestion {
  text: string;
  answer: Choice;
  explanation: string;
  timeLimitSec: number;
}

export interface Quiz {
  meta: QuizMeta;
  allowEarlyQuestions: boolean;
  questions: QuizQuestion[];
}

export function parseQuiz(raw: unknown): Quiz {
  const result = QuizSchema.safeParse(raw);
  if (!result.success) {
    const lines = result.error.issues.map((issue) => {
      const where = issue.path.length ? issue.path.join('.') : '(전체)';
      return `- ${where}: ${issue.message}`;
    });
    throw new Error(`문제 파일을 읽지 못했어요.\n${lines.join('\n')}`);
  }
  const q = result.data;
  return {
    meta: { event: q.event, title: q.title, subtitle: q.subtitle },
    allowEarlyQuestions: q.allowEarlyQuestions,
    questions: q.questions.map((item) => ({
      text: item.text,
      answer: item.answer,
      explanation: item.explanation,
      timeLimitSec: item.timeLimitSec ?? q.defaultTimeLimitSec,
    })),
  };
}

const BOM = 0xfeff;

export function loadQuiz(file: string): Quiz {
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    throw new Error(`문제 파일이 없어요: ${file}`);
  }
  // 메모장으로 저장하면 맨 앞에 BOM이 붙을 수 있다
  if (text.charCodeAt(0) === BOM) text = text.slice(1);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (err) {
    throw new Error(`문제 파일의 JSON 형식이 깨졌어요 (${(err as Error).message})`);
  }
  return parseQuiz(raw);
}
