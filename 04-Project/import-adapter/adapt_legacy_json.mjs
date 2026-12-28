import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '../..');
const ORIG_DIR = resolve(ROOT, '01-Original');
const OUT_DIR = resolve(__dirname, 'out');
const SEED_PATH = resolve(ROOT, '02-Recovered/learning-hub/public/data/seed.json');

mkdirSync(OUT_DIR, { recursive: true });

// Canonical XSTK 11-group mapping (preserves Course > Group > Lessons without converting groups into weeks)
const XSTK_GROUP_DEFS = [
  { id: 'mat-g01', srcIdx: 1, title: 'Nhóm 1 · Thống kê mô tả, dữ liệu & Trọng số', lessonIds: ['mat1052-week-01', 'mat1052-week-02', 'mat1052-week-03'] },
  { id: 'mat-g02', srcIdx: 2, title: 'Nhóm 2 · Tương quan Pearson & Hồi quy tuyến tính', lessonIds: ['mat1052-week-04'] },
  { id: 'mat-g03', srcIdx: 3, title: 'Nhóm 3 · Xác suất cơ bản, Bayes & Quy tắc đếm', lessonIds: ['mat1052-week-05', 'mat1052-week-06'] },
  { id: 'mat-g04a', srcIdx: 4, title: 'Nhóm 4a · Biến ngẫu nhiên & Phân phối rời rạc', lessonIds: ['mat1052-week-06', 'mat1052-week-07'] },
  { id: 'mat-g04b', srcIdx: 5, title: 'Nhóm 4b · Biến ngẫu nhiên & Phân phối liên tục', lessonIds: ['mat1052-week-07'] },
  { id: 'mat-g05', srcIdx: 6, title: 'Nhóm 5 · Kỳ vọng, Phương sai, Quy luật √n & CLT', lessonIds: ['mat1052-week-07'] },
  { id: 'mat-g06', srcIdx: 7, title: 'Nhóm 6 · Phân phối mẫu, Ước lượng & Khoảng tin cậy', lessonIds: ['mat1052-week-09'] },
  { id: 'mat-g07', srcIdx: 8, title: 'Nhóm 7 · Bootstrap & Kiểm định 1–2 mẫu', lessonIds: ['mat1052-week-10', 'mat1052-week-11'] },
  { id: 'mat-g08', srcIdx: 9, title: 'Nhóm 8 · Kiểm định Chi-bình phương & Lực kiểm định', lessonIds: ['mat1052-week-11'] },
  { id: 'mat-g09', srcIdx: 10, title: 'Nhóm 9 · Nhân quả & Thiết kế nghiên cứu', lessonIds: ['mat1052-week-12', 'mat1052-week-13'] },
  { id: 'mat-g10', srcIdx: 11, title: 'Nhóm 10 · Đánh giá hồi quy, VIF & Logistic', lessonIds: ['mat1052-week-14', 'mat1052-week-15'] },
];

const WEEK_TO_PRIMARY_GROUP = {
  'mat1052-week-01': 'mat-g01',
  'mat1052-week-02': 'mat-g01',
  'mat1052-week-03': 'mat-g01',
  'mat1052-week-04': 'mat-g02',
  'mat1052-week-05': 'mat-g03',
  'mat1052-week-06': 'mat-g04a',
  'mat1052-week-07': 'mat-g04b',
  'mat1052-week-09': 'mat-g06',
  'mat1052-week-10': 'mat-g07',
  'mat1052-week-11': 'mat-g08',
  'mat1052-week-12': 'mat-g09',
  'mat1052-week-13': 'mat-g09',
  'mat1052-week-14': 'mat-g10',
  'mat1052-week-15': 'mat-g10',
};

const COURSE_META = {
  probstats: { shortName: 'XSTK', description: 'UET.MAT1052 · Xác suất & Thống kê', accent: '#38bdf8' },
  calc2: { shortName: 'GT2', description: 'UET · Giải tích 2', accent: '#60a5fa' },
  signals: { shortName: 'TH&HT', description: 'FET-UET-VNU · Tín hiệu & Hệ thống', accent: '#22d3ee' },
};

const DETAILS_RE = /<details(?:\s[^>]*)?>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi;

function parseWeekNumber(title, fallback) {
  const m = String(title || '').match(/(?:Tuần|Chương)\s+(\d+)/i);
  return m ? Number(m[1]) : fallback;
}

function cleanTrailingSeparator(text) {
  return text.replace(/(\s*\n\s*---\s*)+$/g, '').trim();
}

function formatExtractedDetails(matches) {
  return matches
    .map(m => {
      const summary = m[1].replace(/<[^>]+>/g, '').trim() || 'Đáp án';
      const body = m[2].trim();
      return `**${summary}**\n\n${body}`;
    })
    .join('\n\n---\n\n');
}

/**
 * Deterministically extracts verbatim <details><summary>...</summary>...</details> answers
 * for each question in a week. Never invents solutions.
 * - Priority 1: If the prompt itself contains <details> blocks, split them cleanly into solution
 *   while preserving any remaining text outside <details> as the prompt.
 * - Priority 2: Otherwise, look strictly between the end of this prompt in rawMarkdown and the
 *   start of the next question prompt (without crossing a major `## ` heading).
 */
function extractXstkAnswers(rawMarkdown, rawQuestions) {
  const md = rawMarkdown || '';
  const positions = [];
  let cursor = 0;

  for (const q of rawQuestions) {
    const text = q.text || '';
    let idx = md.indexOf(text, cursor);
    if (idx === -1) idx = md.indexOf(text);
    if (idx === -1) {
      positions.push(null);
    } else {
      positions.push({ start: idx, end: idx + text.length });
      cursor = idx + text.length;
    }
  }

  let stats = { fromPrompt: 0, fromFollowing: 0, unextracted: 0, existingSol: 0 };

  const items = rawQuestions.map((q, i) => {
    const origText = q.text || '';
    const origSol = (q.solution || '').trim();

    if (origSol) {
      stats.existingSol += 1;
      return { prompt: origText.trim(), solution: origSol, answerSource: 'source-json' };
    }

    // Priority 1: embedded <details> inside prompt
    const embedded = [...origText.matchAll(DETAILS_RE)];
    if (embedded.length > 0) {
      const cleanedPrompt = cleanTrailingSeparator(origText.replace(DETAILS_RE, '').trim());
      const extractedSol = formatExtractedDetails(embedded);
      if (cleanedPrompt && extractedSol) {
        stats.fromPrompt += 1;
        return { prompt: cleanedPrompt, solution: extractedSol, answerSource: 'extracted-from-prompt-details' };
      }
    }

    const pos = positions[i];

    // Priority 1b: truncated/unclosed <details> inside prompt -> expand cleanly to matching </details> in rawMarkdown
    if (/<details/i.test(origText) && pos) {
      const openRel = origText.search(/<details/i);
      const openAbs = pos.start + openRel;
      const closeAbs = md.indexOf('</details>', openAbs);
      if (closeAbs !== -1) {
        const fullDetailsSlice = md.slice(openAbs, closeAbs + '</details>'.length);
        const recovered = [...fullDetailsSlice.matchAll(DETAILS_RE)];
        if (recovered.length > 0) {
          const cleanedPrompt = cleanTrailingSeparator(origText.slice(0, openRel).trim());
          const extractedSol = formatExtractedDetails(recovered);
          if (cleanedPrompt && extractedSol) {
            stats.fromPrompt += 1;
            return { prompt: cleanedPrompt, solution: extractedSol, answerSource: 'extracted-from-truncated-prompt-details' };
          }
        }
      }
    }

    // Priority 2: <details> strictly following prompt before next question & before any `## ` heading
    if (pos) {
      let nextStart = md.length;
      for (let j = i + 1; j < rawQuestions.length; j++) {
        if (positions[j] && positions[j].start >= pos.end) {
          nextStart = positions[j].start;
          break;
        }
      }
      const window = md.slice(pos.end, nextStart);
      const following = [...window.matchAll(DETAILS_RE)];
      if (following.length > 0) {
        const beforeFirst = window.slice(0, following[0].index);
        if (!/^##\s+/m.test(beforeFirst)) {
          stats.fromFollowing += 1;
          return {
            prompt: cleanTrailingSeparator(origText),
            solution: formatExtractedDetails(following),
            answerSource: 'extracted-from-lesson-details',
          };
        }
      }
    }

    stats.unextracted += 1;
    return { prompt: cleanTrailingSeparator(origText), solution: '', answerSource: 'none-in-source' };
  });

  return { items, stats };
}

function adaptXstkFile(raw) {
  const courses = [];
  const groups = [];
  const lessons = [];
  const exerciseSets = [];
  const questions = [];

  for (const subj of raw.subjects) {
    const meta = COURSE_META[subj.id] || { shortName: subj.id.toUpperCase(), description: subj.name };
    const course = {
      id: subj.id,
      name: subj.name,
      shortName: meta.shortName,
      description: meta.description,
      accent: meta.accent,
      groupIds: [],
      overview: '',
    };

    if (subj.id === 'probstats') {
      course.overview = subj.weeks[0]?.summary || '';
      for (const def of XSTK_GROUP_DEFS) {
        const w = subj.weeks[def.srcIdx];
        if (!w) continue;
        course.groupIds.push(def.id);
        groups.push({
          id: def.id,
          courseId: 'probstats',
          title: w.title || def.title,
          lessonIds: [],
          exerciseSetIds: [],
          overviewMarkdown: w.summary || '',
        });
      }
    } else {
      subj.weeks.forEach((w, idx) => {
        const num = String(idx + 1).padStart(2, '0');
        const gid = `${subj.id}-group-${num}`;
        const lid = `${subj.id}-lesson-${num}`;
        course.groupIds.push(gid);

        const qIds = [];
        const qs = Array.isArray(w.questions) ? w.questions : [];
        qs.forEach((q, qi) => {
          const qid = `${subj.id}-q-${num}-${qi + 1}`;
          qIds.push(qid);
          questions.push({
            id: qid,
            prompt: q.text || '',
            solution: q.solution || '',
            type: 'written',
            lessonId: lid,
          });
        });

        const exSetIds = [];
        if (qIds.length > 0) {
          const esid = `${subj.id}-set-${num}`;
          exSetIds.push(esid);
          exerciseSets.push({
            id: esid,
            courseId: subj.id,
            groupId: gid,
            title: `Bài tập ${w.title}`,
            questionIds: qIds,
          });
        }

        groups.push({
          id: gid,
          courseId: subj.id,
          title: w.title,
          lessonIds: [lid],
          exerciseSetIds: exSetIds,
          overviewMarkdown: w.summary || '',
        });

        lessons.push({
          id: lid,
          courseId: subj.id,
          title: w.title,
          weekNumber: parseWeekNumber(w.title, idx + 1),
          fileName: w.fileName || '',
          rawMarkdown: w.rawMarkdown || '',
          summary: w.summary || '',
          noted: Boolean(w.noted),
          source: 'legacy-eos-xstk-json',
        });
      });
    }
    courses.push(course);
  }

  return {
    schemaVersion: 1,
    app: 'learning-hub',
    exportedAt: new Date().toISOString(),
    courses,
    groups,
    lessons,
    exerciseSets,
    questions,
  };
}

function adaptCalc2SignalsFile(raw, xstkFormulaFile = null) {
  const courses = [];
  const groups = [];
  const lessons = [];
  const exerciseSets = [];
  const questions = [];

  const extractionSummary = { fromPrompt: 0, fromFollowing: 0, unextracted: 0, existingSol: 0 };
  const xstkProbstats = xstkFormulaFile?.subjects?.find(s => s.id === 'probstats');

  for (const subj of raw.subjects) {
    const meta = COURSE_META[subj.id] || { shortName: subj.id.toUpperCase(), description: subj.name };
    const course = {
      id: subj.id,
      name: subj.name,
      shortName: meta.shortName,
      description: meta.description,
      accent: meta.accent,
      groupIds: [],
      overview: '',
    };

    if (subj.id === 'probstats') {
      const handbookEntry = subj.weeks.find(w => /Tổng hợp/i.test(w.title));
      course.overview = xstkProbstats?.weeks?.[0]?.summary || handbookEntry?.summary || '';

      const groupById = new Map();
      for (const def of XSTK_GROUP_DEFS) {
        const formulaWeek = xstkProbstats?.weeks?.[def.srcIdx];
        const g = {
          id: def.id,
          courseId: 'probstats',
          title: def.title,
          lessonIds: [...def.lessonIds],
          exerciseSetIds: [],
          overviewMarkdown: formulaWeek?.summary || '',
        };
        groupById.set(def.id, g);
        course.groupIds.push(def.id);
        groups.push(g);
      }

      if (handbookEntry) {
        const hGroup = {
          id: 'mat-handbook',
          courseId: 'probstats',
          title: 'Sổ tay Tổng hợp Công thức & 3 Cây Quyết định (W1–W15)',
          lessonIds: ['mat1052-handbook'],
          exerciseSetIds: [],
          overviewMarkdown: handbookEntry.summary || '',
        };
        course.groupIds.push(hGroup.id);
        groups.push(hGroup);
        lessons.push({
          id: 'mat1052-handbook',
          courseId: 'probstats',
          title: handbookEntry.title,
          fileName: handbookEntry.fileName || '',
          rawMarkdown: handbookEntry.rawMarkdown || '',
          summary: handbookEntry.summary || '',
          noted: Boolean(handbookEntry.noted),
          source: 'legacy-eos-calc2-signals-json',
        });
      }

      for (const w of subj.weeks) {
        if (/Tổng hợp/i.test(w.title)) continue;
        const wkNum = parseWeekNumber(w.title, null);
        if (!wkNum) throw new Error(`Không xác định được số tuần cho: ${w.title}`);
        const lid = `mat1052-week-${String(wkNum).padStart(2, '0')}`;
        lessons.push({
          id: lid,
          courseId: 'probstats',
          title: w.title,
          weekNumber: wkNum,
          fileName: w.fileName || '',
          rawMarkdown: w.rawMarkdown || '',
          summary: w.summary || '',
          noted: Boolean(w.noted),
          source: 'legacy-eos-calc2-signals-json',
        });

        const rawQs = Array.isArray(w.questions) ? w.questions : [];
        if (rawQs.length > 0) {
          const { items, stats } = extractXstkAnswers(w.rawMarkdown, rawQs);
          extractionSummary.fromPrompt += stats.fromPrompt;
          extractionSummary.fromFollowing += stats.fromFollowing;
          extractionSummary.unextracted += stats.unextracted;
          extractionSummary.existingSol += stats.existingSol;

          const primaryGid = WEEK_TO_PRIMARY_GROUP[lid] || 'mat-g01';
          const qIds = [];
          items.forEach((item, qi) => {
            const qid = `eos-xstk-w${String(wkNum).padStart(2, '0')}-q${String(qi + 1).padStart(2, '0')}`;
            qIds.push(qid);
            questions.push({
              id: qid,
              prompt: item.prompt,
              solution: item.solution,
              type: 'written',
              lessonId: lid,
            });
          });
          const esid = `eos-xstk-w${String(wkNum).padStart(2, '0')}-set`;
          exerciseSets.push({
            id: esid,
            courseId: 'probstats',
            groupId: primaryGid,
            title: `Câu hỏi bài giảng · ${w.title}`,
            questionIds: qIds,
          });
          const grp = groupById.get(primaryGid);
          if (grp) grp.exerciseSetIds.push(esid);
        }
      }
    } else {
      subj.weeks.forEach((w, idx) => {
        const num = String(idx + 1).padStart(2, '0');
        const gid = `${subj.id}-group-${num}`;
        const lid = `${subj.id}-lesson-${num}`;
        course.groupIds.push(gid);

        const qIds = [];
        const qs = Array.isArray(w.questions) ? w.questions : [];
        qs.forEach((q, qi) => {
          const qid = `${subj.id}-q-${num}-${qi + 1}`;
          qIds.push(qid);
          questions.push({
            id: qid,
            prompt: q.text || '',
            solution: q.solution || '',
            type: 'written',
            lessonId: lid,
          });
        });

        const exSetIds = [];
        if (qIds.length > 0) {
          const esid = `${subj.id}-set-${num}`;
          exSetIds.push(esid);
          exerciseSets.push({
            id: esid,
            courseId: subj.id,
            groupId: gid,
            title: `Bài tập ${w.title}`,
            questionIds: qIds,
          });
        }

        groups.push({
          id: gid,
          courseId: subj.id,
          title: w.title,
          lessonIds: [lid],
          exerciseSetIds: exSetIds,
          overviewMarkdown: w.summary || '',
        });

        lessons.push({
          id: lid,
          courseId: subj.id,
          title: w.title,
          weekNumber: parseWeekNumber(w.title, idx + 1),
          fileName: w.fileName || '',
          rawMarkdown: w.rawMarkdown || '',
          summary: w.summary || '',
          noted: Boolean(w.noted),
          source: 'legacy-eos-calc2-signals-json',
        });
      });
    }
    courses.push(course);
  }

  return {
    data: {
      schemaVersion: 1,
      app: 'learning-hub',
      exportedAt: new Date().toISOString(),
      courses,
      groups,
      lessons,
      exerciseSets,
      questions,
    },
    extractionSummary,
  };
}

/**
 * Produces a staged production merge candidate:
 * - Starts from existing seed.json so ALL existing IDs (including mat1052-1..11-practice) are preserved.
 * - Upserts clean combined-candidate records.
 * - Merges group.exerciseSetIds cleanly (union preserving order) so existing practice sets remain linked!
 */
function buildStagedProductionMerge(existingSeed, combined) {
  const mergeById = (baseArr, incomingArr) => {
    const map = new Map();
    for (const item of baseArr) map.set(item.id, structuredClone(item));
    for (const item of incomingArr) map.set(item.id, structuredClone(item));
    return [...map.values()];
  };

  const courses = mergeById(existingSeed.courses, combined.courses);
  const lessons = mergeById(existingSeed.lessons, combined.lessons);
  const exerciseSets = mergeById(existingSeed.exerciseSets, combined.exerciseSets);
  const questions = mergeById(existingSeed.questions, combined.questions);

  const groupMap = new Map();
  for (const g of existingSeed.groups) groupMap.set(g.id, structuredClone(g));
  for (const g of combined.groups) {
    const prev = groupMap.get(g.id);
    if (!prev) {
      groupMap.set(g.id, structuredClone(g));
    } else {
      groupMap.set(g.id, {
        ...prev,
        ...g,
        lessonIds: [...new Set([...(g.lessonIds || []), ...(prev.lessonIds || [])])],
        exerciseSetIds: [...new Set([...(prev.exerciseSetIds || []), ...(g.exerciseSetIds || [])])],
      });
    }
  }

  return {
    schemaVersion: 1,
    app: 'learning-hub',
    exportedAt: new Date().toISOString(),
    courses,
    groups: [...groupMap.values()],
    lessons,
    exerciseSets,
    questions,
  };
}

function validate(data, label) {
  const courseIds = new Set(data.courses.map(c => c.id));
  const groupIds = new Set(data.groups.map(g => g.id));
  const lessonIds = new Set(data.lessons.map(l => l.id));
  const questionIds = new Set(data.questions.map(q => q.id));
  const errors = [];

  if (data.schemaVersion !== 1) errors.push('schemaVersion !== 1');
  for (const k of ['courses', 'groups', 'lessons', 'exerciseSets', 'questions']) {
    const seen = new Set();
    for (const item of data[k]) {
      if (!item.id) errors.push(`${k}: missing id`);
      if (seen.has(item.id)) errors.push(`${k}: duplicate id ${item.id}`);
      seen.add(item.id);
    }
  }
  for (const g of data.groups) {
    if (!courseIds.has(g.courseId)) errors.push(`group ${g.id} missing course ${g.courseId}`);
    for (const lid of g.lessonIds || []) {
      if (!lessonIds.has(lid)) errors.push(`group ${g.id} missing lesson ${lid}`);
    }
  }
  for (const l of data.lessons) {
    if (!courseIds.has(l.courseId)) errors.push(`lesson ${l.id} missing course ${l.courseId}`);
  }
  for (const e of data.exerciseSets) {
    if (!courseIds.has(e.courseId)) errors.push(`exerciseSet ${e.id} missing course ${e.courseId}`);
    if (e.groupId && !groupIds.has(e.groupId)) errors.push(`exerciseSet ${e.id} missing group ${e.groupId}`);
    for (const qid of e.questionIds || []) {
      if (!questionIds.has(qid)) errors.push(`exerciseSet ${e.id} missing question ${qid}`);
    }
  }
  for (const q of data.questions) {
    if (q.lessonId && !lessonIds.has(q.lessonId)) errors.push(`question ${q.id} missing lesson ${q.lessonId}`);
  }

  const emptyPrompts = data.questions.filter(q => !q.prompt?.trim()).length;
  const emptySolutions = data.questions.filter(q => !q.solution?.trim()).length;
  const solvedQuestions = data.questions.length - emptySolutions;
  const detailsLeftInPrompt = data.questions.filter(q => /<details/i.test(q.prompt || '')).length;

  console.log(`\n[${label}]`);
  console.log(`  courses=${data.courses.length}, groups=${data.groups.length}, lessons=${data.lessons.length}, exerciseSets=${data.exerciseSets.length}, questions=${data.questions.length}`);
  console.log(`  solved=${solvedQuestions}, emptySolutions=${emptySolutions}, emptyPrompts=${emptyPrompts}, detailsLeftInPrompt=${detailsLeftInPrompt}, referenceErrors=${errors.length}`);
  if (errors.length) console.log('  ERRORS:', errors.slice(0, 10));
  return errors;
}

const rawXstk = JSON.parse(readFileSync(resolve(ORIG_DIR, 'XSTK.json'), 'utf-8'));
const rawCalc2 = JSON.parse(readFileSync(resolve(ORIG_DIR, 'Calculus2_Signals.json'), 'utf-8'));
const currentSeed = JSON.parse(readFileSync(SEED_PATH, 'utf-8'));

const xstkOut = adaptXstkFile(rawXstk);
const { data: calc2Out } = adaptCalc2SignalsFile(rawCalc2);
const { data: combinedOut, extractionSummary } = adaptCalc2SignalsFile(rawCalc2, rawXstk);
const stagedProdOut = buildStagedProductionMerge(currentSeed, combinedOut);

writeFileSync(resolve(OUT_DIR, 'xstk-converted-v1.json'), JSON.stringify(xstkOut, null, 2), 'utf-8');
writeFileSync(resolve(OUT_DIR, 'calc2-signals-converted-v1.json'), JSON.stringify(calc2Out, null, 2), 'utf-8');
writeFileSync(resolve(OUT_DIR, 'combined-candidate-v1.json'), JSON.stringify(combinedOut, null, 2), 'utf-8');
writeFileSync(resolve(OUT_DIR, 'production-seed-staged-v1.json'), JSON.stringify(stagedProdOut, null, 2), 'utf-8');

console.log('XSTK <details> extraction stats:', extractionSummary);

const e1 = validate(xstkOut, 'xstk-converted-v1.json');
const e2 = validate(calc2Out, 'calc2-signals-converted-v1.json');
const e3 = validate(combinedOut, 'combined-candidate-v1.json');
const e4 = validate(stagedProdOut, 'production-seed-staged-v1.json');

if (e1.length || e2.length || e3.length || e4.length) process.exitCode = 1;
