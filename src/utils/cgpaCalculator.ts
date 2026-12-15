/**
 * University & National University (NU) Bangladesh CGPA / SGPA Calculator Utilities.
 */

export type GradingPresetId = 'nu_ugc' | 'nsu' | 'bracu' | 'uiu' | 'aiub';

export interface GradeRule {
  letter: string;
  point: number;
  minMarks: number;
  maxMarks: number;
  rangeLabel: string;
}

export interface GradingScalePreset {
  id: GradingPresetId;
  name: string;
  shortLabel: string;
  description: string;
  rules: GradeRule[];
}

export interface CourseItem {
  id: string;
  name: string;
  credits: number;
  inputType: 'grade' | 'marks';
  letterGrade: string;
  marks: string;
}

export interface SemesterBlock {
  id: string;
  title: string;
  courses: CourseItem[];
}

export interface CumulativeTermItem {
  id: string;
  label: string;
  credits: string;
  gpa: string;
}

export interface GpaSummary {
  gpa: number;
  totalCreditsAttempted: number;
  totalCreditsEarned: number;
  totalQualityPoints: number;
  failedCoursesCount: number;
  divisionLabel: string;
}

export interface TargetCgpaResult {
  isValid: boolean;
  error?: string;
  requiredGpa: number;
  achievable: boolean;
  alreadySecured: boolean;
  projectedMaxCgpa: number;
}

export const GRADING_PRESETS: Record<GradingPresetId, GradingScalePreset> = {
  nu_ugc: {
    id: 'nu_ugc',
    name: 'NU / UGC Standard 4.00 Scale',
    shortLabel: 'NU / UGC Standard',
    description:
      'Official National University (NU) & UGC uniform 4.00 scale used by public universities in Bangladesh.',
    rules: [
      { letter: 'A+', point: 4.0, minMarks: 80, maxMarks: 100, rangeLabel: '80% – 100%' },
      { letter: 'A', point: 3.75, minMarks: 75, maxMarks: 79, rangeLabel: '75% – 79%' },
      { letter: 'A-', point: 3.5, minMarks: 70, maxMarks: 74, rangeLabel: '70% – 74%' },
      { letter: 'B+', point: 3.25, minMarks: 65, maxMarks: 69, rangeLabel: '65% – 69%' },
      { letter: 'B', point: 3.0, minMarks: 60, maxMarks: 64, rangeLabel: '60% – 64%' },
      { letter: 'B-', point: 2.75, minMarks: 55, maxMarks: 59, rangeLabel: '55% – 59%' },
      { letter: 'C+', point: 2.5, minMarks: 50, maxMarks: 54, rangeLabel: '50% – 54%' },
      { letter: 'C', point: 2.25, minMarks: 45, maxMarks: 49, rangeLabel: '45% – 49%' },
      { letter: 'D', point: 2.0, minMarks: 40, maxMarks: 44, rangeLabel: '40% – 44%' },
      { letter: 'F', point: 0.0, minMarks: 0, maxMarks: 39, rangeLabel: 'Below 40%' },
    ],
  },
  nsu: {
    id: 'nsu',
    name: 'NSU Grading Scale',
    shortLabel: 'NSU',
    description: 'North South University (93%+ = 4.00) 4.00 grading scale.',
    rules: [
      { letter: 'A', point: 4.0, minMarks: 93, maxMarks: 100, rangeLabel: '93% – 100%' },
      { letter: 'A-', point: 3.7, minMarks: 90, maxMarks: 92, rangeLabel: '90% – 92%' },
      { letter: 'B+', point: 3.3, minMarks: 87, maxMarks: 89, rangeLabel: '87% – 89%' },
      { letter: 'B', point: 3.0, minMarks: 83, maxMarks: 86, rangeLabel: '83% – 86%' },
      { letter: 'B-', point: 2.7, minMarks: 80, maxMarks: 82, rangeLabel: '80% – 82%' },
      { letter: 'C+', point: 2.3, minMarks: 77, maxMarks: 79, rangeLabel: '77% – 79%' },
      { letter: 'C', point: 2.0, minMarks: 73, maxMarks: 76, rangeLabel: '73% – 76%' },
      { letter: 'C-', point: 1.7, minMarks: 70, maxMarks: 72, rangeLabel: '70% – 72%' },
      { letter: 'D+', point: 1.3, minMarks: 67, maxMarks: 69, rangeLabel: '67% – 69%' },
      { letter: 'D', point: 1.0, minMarks: 60, maxMarks: 66, rangeLabel: '60% – 66%' },
      { letter: 'F', point: 0.0, minMarks: 0, maxMarks: 59, rangeLabel: 'Below 60%' },
    ],
  },
  bracu: {
    id: 'bracu',
    name: 'BRACU Grading Scale',
    shortLabel: 'BRAC',
    description: 'BRAC University (90%+ = 4.00) 4.00 grading scale.',
    rules: [
      { letter: 'A+', point: 4.0, minMarks: 97, maxMarks: 100, rangeLabel: '97% – 100%' },
      { letter: 'A', point: 4.0, minMarks: 90, maxMarks: 96, rangeLabel: '90% – 96%' },
      { letter: 'A-', point: 3.7, minMarks: 85, maxMarks: 89, rangeLabel: '85% – 89%' },
      { letter: 'B+', point: 3.3, minMarks: 80, maxMarks: 84, rangeLabel: '80% – 84%' },
      { letter: 'B', point: 3.0, minMarks: 75, maxMarks: 79, rangeLabel: '75% – 79%' },
      { letter: 'B-', point: 2.7, minMarks: 70, maxMarks: 74, rangeLabel: '70% – 74%' },
      { letter: 'C+', point: 2.3, minMarks: 65, maxMarks: 69, rangeLabel: '65% – 69%' },
      { letter: 'C', point: 2.0, minMarks: 60, maxMarks: 64, rangeLabel: '60% – 64%' },
      { letter: 'C-', point: 1.7, minMarks: 57, maxMarks: 59, rangeLabel: '57% – 59%' },
      { letter: 'D+', point: 1.3, minMarks: 55, maxMarks: 56, rangeLabel: '55% – 56%' },
      { letter: 'D', point: 1.0, minMarks: 52, maxMarks: 54, rangeLabel: '52% – 54%' },
      { letter: 'D-', point: 0.7, minMarks: 50, maxMarks: 51, rangeLabel: '50% – 51%' },
      { letter: 'F', point: 0.0, minMarks: 0, maxMarks: 49, rangeLabel: 'Below 50%' },
    ],
  },
  uiu: {
    id: 'uiu',
    name: 'UIU Grading Scale',
    shortLabel: 'UIU',
    description: 'United International University (90%+ = 4.00) 4.00 grading scale.',
    rules: [
      { letter: 'A', point: 4.0, minMarks: 90, maxMarks: 100, rangeLabel: '90% – 100%' },
      { letter: 'A-', point: 3.67, minMarks: 86, maxMarks: 89, rangeLabel: '86% – 89%' },
      { letter: 'B+', point: 3.33, minMarks: 82, maxMarks: 85, rangeLabel: '82% – 85%' },
      { letter: 'B', point: 3.0, minMarks: 78, maxMarks: 81, rangeLabel: '78% – 81%' },
      { letter: 'B-', point: 2.67, minMarks: 74, maxMarks: 77, rangeLabel: '74% – 77%' },
      { letter: 'C+', point: 2.33, minMarks: 70, maxMarks: 73, rangeLabel: '70% – 73%' },
      { letter: 'C', point: 2.0, minMarks: 66, maxMarks: 69, rangeLabel: '66% – 69%' },
      { letter: 'C-', point: 1.67, minMarks: 62, maxMarks: 65, rangeLabel: '62% – 65%' },
      { letter: 'D+', point: 1.33, minMarks: 58, maxMarks: 61, rangeLabel: '58% – 61%' },
      { letter: 'D', point: 1.0, minMarks: 55, maxMarks: 57, rangeLabel: '55% – 57%' },
      { letter: 'F', point: 0.0, minMarks: 0, maxMarks: 54, rangeLabel: 'Below 55%' },
    ],
  },
  aiub: {
    id: 'aiub',
    name: 'AIUB Grading Scale',
    shortLabel: 'AIUB',
    description: 'American International University-Bangladesh (90%+ = 4.00) scale.',
    rules: [
      { letter: 'A+', point: 4.0, minMarks: 90, maxMarks: 100, rangeLabel: '90% – 100%' },
      { letter: 'A', point: 3.75, minMarks: 85, maxMarks: 89, rangeLabel: '85% – 89%' },
      { letter: 'B+', point: 3.5, minMarks: 80, maxMarks: 84, rangeLabel: '80% – 84%' },
      { letter: 'B', point: 3.25, minMarks: 75, maxMarks: 79, rangeLabel: '75% – 79%' },
      { letter: 'C+', point: 3.0, minMarks: 70, maxMarks: 74, rangeLabel: '70% – 74%' },
      { letter: 'C', point: 2.75, minMarks: 65, maxMarks: 69, rangeLabel: '65% – 69%' },
      { letter: 'D+', point: 2.5, minMarks: 60, maxMarks: 64, rangeLabel: '60% – 64%' },
      { letter: 'D', point: 2.0, minMarks: 50, maxMarks: 59, rangeLabel: '50% – 59%' },
      { letter: 'F', point: 0.0, minMarks: 0, maxMarks: 49, rangeLabel: 'Below 50%' },
    ],
  },
};

export function getNuClassDivision(cgpa: number): string {
  if (cgpa >= 3.0) return 'First Class';
  if (cgpa >= 2.25) return 'Second Class';
  if (cgpa >= 2.0) return 'Third Class';
  return 'Below Third Class';
}

export function resolveMarksToGrade(marks: number, rules: GradeRule[]): GradeRule {
  const clamped = Math.max(0, Math.min(100, marks));
  const sorted = [...rules].sort((a, b) => b.minMarks - a.minMarks);
  for (const rule of sorted) {
    if (clamped >= rule.minMarks) {
      return rule;
    }
  }
  return sorted[sorted.length - 1];
}

export function resolveCourseGrade(
  course: CourseItem,
  rules: GradeRule[]
): { letter: string; point: number } {
  if (course.inputType === 'marks') {
    const parsedMarks = Number(course.marks);
    if (!course.marks.trim() || !Number.isFinite(parsedMarks)) {
      const fallback = rules[0];
      return { letter: fallback.letter, point: fallback.point };
    }
    const matched = resolveMarksToGrade(parsedMarks, rules);
    return { letter: matched.letter, point: matched.point };
  }

  const matched =
    rules.find((r) => r.letter === course.letterGrade) ?? rules[0];
  return { letter: matched.letter, point: matched.point };
}

export function calculateCoursesGpa(
  courses: CourseItem[],
  rules: GradeRule[]
): GpaSummary {
  let totalCreditsAttempted = 0;
  let totalCreditsEarned = 0;
  let totalQualityPoints = 0;
  let failedCoursesCount = 0;

  for (const course of courses) {
    const credits = Number(course.credits);
    if (!Number.isFinite(credits) || credits <= 0) continue;

    const { point } = resolveCourseGrade(course, rules);
    totalCreditsAttempted += credits;
    totalQualityPoints += credits * point;

    if (point > 0) {
      totalCreditsEarned += credits;
    } else {
      failedCoursesCount += 1;
    }
  }

  const gpa =
    totalCreditsAttempted > 0 ? totalQualityPoints / totalCreditsAttempted : 0;

  return {
    gpa,
    totalCreditsAttempted,
    totalCreditsEarned,
    totalQualityPoints,
    failedCoursesCount,
    divisionLabel: getNuClassDivision(gpa),
  };
}

export function calculateCumulativeCgpa(terms: CumulativeTermItem[]): {
  cgpa: number;
  totalCredits: number;
  totalQualityPoints: number;
  divisionLabel: string;
} {
  let totalCredits = 0;
  let totalQualityPoints = 0;

  for (const term of terms) {
    const cr = Number(term.credits);
    const g = Number(term.gpa);
    if (!Number.isFinite(cr) || cr <= 0 || !Number.isFinite(g) || g < 0) continue;
    const clampedGpa = Math.min(4, g);
    totalCredits += cr;
    totalQualityPoints += cr * clampedGpa;
  }

  const cgpa = totalCredits > 0 ? totalQualityPoints / totalCredits : 0;
  return {
    cgpa,
    totalCredits,
    totalQualityPoints,
    divisionLabel: getNuClassDivision(cgpa),
  };
}

export function calculateTargetCgpaPlan(
  currentCgpa: number,
  completedCredits: number,
  remainingCredits: number,
  targetCgpa: number
): TargetCgpaResult {
  if (
    !Number.isFinite(currentCgpa) ||
    !Number.isFinite(completedCredits) ||
    !Number.isFinite(remainingCredits) ||
    !Number.isFinite(targetCgpa) ||
    completedCredits < 0 ||
    remainingCredits <= 0 ||
    currentCgpa < 0 ||
    currentCgpa > 4 ||
    targetCgpa < 0 ||
    targetCgpa > 4
  ) {
    return {
      isValid: false,
      error: 'Enter valid GPA values (0.00–4.00) and remaining credits (> 0).',
      requiredGpa: 0,
      achievable: false,
      alreadySecured: false,
      projectedMaxCgpa: 0,
    };
  }

  const totalCredits = completedCredits + remainingCredits;
  const requiredPoints = targetCgpa * totalCredits - currentCgpa * completedCredits;
  const requiredGpa = requiredPoints / remainingCredits;
  const projectedMaxCgpa =
    (currentCgpa * completedCredits + 4.0 * remainingCredits) / totalCredits;

  return {
    isValid: true,
    requiredGpa: Math.max(0, requiredGpa),
    achievable: requiredGpa <= 4.0,
    alreadySecured: requiredGpa <= 0,
    projectedMaxCgpa,
  };
}

// ---------------------------------------------------------------------------
// Bangladesh School / SSC / HSC (5.00 Scale) Utilities
// ---------------------------------------------------------------------------

export type SchoolExamPresetId =
  | 'ssc_science'
  | 'ssc_commerce'
  | 'ssc_arts'
  | 'hsc_science'
  | 'hsc_commerce'
  | 'hsc_arts';

export interface SchoolSubjectItem {
  id: string;
  name: string;
  isOptional: boolean;
  inputType: 'grade' | 'marks';
  letterGrade: string;
  marks: string;
}

export interface SchoolGpaSummary {
  gpaWithOptional: number;
  gpaWithoutOptional: number;
  overallLetter: string;
  isFailed: boolean;
  isGoldenAPlus: boolean;
  mainSubjectCount: number;
  failedMainCount: number;
  optionalBonusPoints: number;
  optionalSubjectPoint: number | null;
}

export const BD_BOARD_5_SCALE_RULES: GradeRule[] = [
  { letter: 'A+', point: 5.0, minMarks: 80, maxMarks: 100, rangeLabel: '80% – 100%' },
  { letter: 'A', point: 4.0, minMarks: 70, maxMarks: 79, rangeLabel: '70% – 79%' },
  { letter: 'A-', point: 3.5, minMarks: 60, maxMarks: 69, rangeLabel: '60% – 69%' },
  { letter: 'B', point: 3.0, minMarks: 50, maxMarks: 59, rangeLabel: '50% – 59%' },
  { letter: 'C', point: 2.0, minMarks: 40, maxMarks: 49, rangeLabel: '40% – 49%' },
  { letter: 'D', point: 1.0, minMarks: 33, maxMarks: 39, rangeLabel: '33% – 39%' },
  { letter: 'F', point: 0.0, minMarks: 0, maxMarks: 32, rangeLabel: '0% – 32%' },
];

export const SCHOOL_EXAM_PRESETS: Record<
  SchoolExamPresetId,
  { label: string; mainSubjects: string[]; optionalSubject: string }
> = {
  ssc_science: {
    label: 'SSC Science',
    mainSubjects: [
      'Bangla',
      'English',
      'Mathematics',
      'Bangladesh & Global Studies',
      'Religion & Moral Education',
      'ICT',
      'Physics',
      'Chemistry',
      'Biology',
    ],
    optionalSubject: 'Higher Mathematics',
  },
  ssc_commerce: {
    label: 'SSC Business Studies',
    mainSubjects: [
      'Bangla',
      'English',
      'Mathematics',
      'General Science',
      'Religion & Moral Education',
      'ICT',
      'Accounting',
      'Finance & Banking',
      'Business Entrepreneurship',
    ],
    optionalSubject: 'Agriculture Studies',
  },
  ssc_arts: {
    label: 'SSC Humanities',
    mainSubjects: [
      'Bangla',
      'English',
      'Mathematics',
      'General Science',
      'Religion & Moral Education',
      'ICT',
      'History of Bangladesh',
      'Geography & Environment',
      'Civics & Citizenship',
    ],
    optionalSubject: 'Agriculture Studies',
  },
  hsc_science: {
    label: 'HSC Science',
    mainSubjects: [
      'Bangla',
      'English',
      'ICT',
      'Physics',
      'Chemistry',
      'Biology',
    ],
    optionalSubject: 'Higher Mathematics',
  },
  hsc_commerce: {
    label: 'HSC Business Studies',
    mainSubjects: [
      'Bangla',
      'English',
      'ICT',
      'Accounting',
      'Business Org. & Management',
      'Finance, Banking & Insurance',
    ],
    optionalSubject: 'Statistics / Production Mgmt.',
  },
  hsc_arts: {
    label: 'HSC Humanities',
    mainSubjects: [
      'Bangla',
      'English',
      'ICT',
      'History / Islamic History',
      'Civics & Good Governance',
      'Economics',
    ],
    optionalSubject: 'Logic / Social Work',
  },
};

export function resolveSchoolSubjectGrade(
  subject: SchoolSubjectItem,
  rules: GradeRule[] = BD_BOARD_5_SCALE_RULES
): { letter: string; point: number } {
  if (subject.inputType === 'marks') {
    const parsedMarks = Number(subject.marks);
    if (!subject.marks.trim() || !Number.isFinite(parsedMarks)) {
      const fallback = rules[0];
      return { letter: fallback.letter, point: fallback.point };
    }
    const matched = resolveMarksToGrade(parsedMarks, rules);
    return { letter: matched.letter, point: matched.point };
  }

  const matched =
    rules.find((r) => r.letter === subject.letterGrade) ?? rules[0];
  return { letter: matched.letter, point: matched.point };
}

export function gpaToLetter5Scale(gpa: number): string {
  if (gpa >= 5.0) return 'A+';
  if (gpa >= 4.0) return 'A';
  if (gpa >= 3.5) return 'A-';
  if (gpa >= 3.0) return 'B';
  if (gpa >= 2.0) return 'C';
  if (gpa >= 1.0) return 'D';
  return 'F';
}

export function calculateSchoolBoardGpa(
  subjects: SchoolSubjectItem[],
  useOptionalBonus = true,
  rules: GradeRule[] = BD_BOARD_5_SCALE_RULES
): SchoolGpaSummary {
  const mainSubjects = useOptionalBonus
    ? subjects.filter((s) => !s.isOptional)
    : subjects;
  const optionalSubjects = useOptionalBonus
    ? subjects.filter((s) => s.isOptional)
    : [];

  if (mainSubjects.length === 0) {
    return {
      gpaWithOptional: 0,
      gpaWithoutOptional: 0,
      overallLetter: 'F',
      isFailed: false,
      isGoldenAPlus: false,
      mainSubjectCount: 0,
      failedMainCount: 0,
      optionalBonusPoints: 0,
      optionalSubjectPoint: null,
    };
  }

  let mainPointsSum = 0;
  let failedMainCount = 0;
  let allMainAPlus = true;

  for (const subject of mainSubjects) {
    const { point, letter } = resolveSchoolSubjectGrade(subject, rules);
    mainPointsSum += point;
    if (point <= 0 || letter === 'F') {
      failedMainCount += 1;
    }
    if (point < 5.0) {
      allMainAPlus = false;
    }
  }

  const isFailed = failedMainCount > 0;
  const gpaWithoutOptional = isFailed
    ? 0
    : Math.min(5.0, mainPointsSum / mainSubjects.length);

  let optionalSubjectPoint: number | null = null;
  let optionalBonusPoints = 0;

  if (optionalSubjects.length > 0) {
    // Standard BD Board rule supports 1 optional (4th) subject; if multiple marked, use the sum of excess points above 2.00
    for (const opt of optionalSubjects) {
      const { point } = resolveSchoolSubjectGrade(opt, rules);
      optionalSubjectPoint = optionalSubjectPoint === null ? point : Math.max(optionalSubjectPoint, point);
      optionalBonusPoints += Math.max(0, point - 2.0);
    }
  }

  const gpaWithOptional = isFailed
    ? 0
    : Math.min(5.0, (mainPointsSum + optionalBonusPoints) / mainSubjects.length);

  const overallLetter = isFailed ? 'F' : gpaToLetter5Scale(gpaWithOptional);

  return {
    gpaWithOptional,
    gpaWithoutOptional,
    overallLetter,
    isFailed,
    isGoldenAPlus: !isFailed && allMainAPlus,
    mainSubjectCount: mainSubjects.length,
    failedMainCount,
    optionalBonusPoints,
    optionalSubjectPoint,
  };
}
