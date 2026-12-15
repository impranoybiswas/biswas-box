'use client';

import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  GraduationCap,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { useLocalStorageState, useMounted } from '@/hooks/useClientStorage';
import {
  BD_BOARD_5_SCALE_RULES,
  calculateCoursesGpa,
  calculateCumulativeCgpa,
  calculateSchoolBoardGpa,
  calculateTargetCgpaPlan,
  getNuClassDivision,
  GRADING_PRESETS,
  resolveCourseGrade,
  resolveSchoolSubjectGrade,
  SCHOOL_EXAM_PRESETS,
  type CourseItem,
  type CumulativeTermItem,
  type GradeRule,
  type GradingPresetId,
  type SchoolExamPresetId,
  type SchoolSubjectItem,
  type SemesterBlock,
} from '@/utils/cgpaCalculator';

type CalcMode = 'gpa' | 'courses' | 'cumulative' | 'planner';

interface PersistedCgpaState {
  presetId: GradingPresetId;
  customRulesByPreset: Partial<Record<GradingPresetId, GradeRule[]>>;
  semesters: SemesterBlock[];
  cumulativeTerms: CumulativeTermItem[];
  planner: {
    currentCgpa: string;
    completedCredits: string;
    remainingCredits: string;
    targetCgpa: string;
  };
  schoolPresetId: SchoolExamPresetId;
  useOptionalBonus: boolean;
  schoolSubjects: SchoolSubjectItem[];
}

const STORAGE_KEY = 'biswas-box-cgpa-state-v1';
const PRESET_ORDER: GradingPresetId[] = ['nu_ugc', 'nsu', 'bracu', 'uiu', 'aiub'];
const SCHOOL_PRESET_ORDER: SchoolExamPresetId[] = [
  'ssc_science',
  'ssc_commerce',
  'ssc_arts',
  'hsc_science',
  'hsc_commerce',
  'hsc_arts',
];
const CREDIT_QUICK_OPTIONS = [1, 1.5, 2, 3, 4] as const;

function buildSchoolPresetSubjects(presetId: SchoolExamPresetId): SchoolSubjectItem[] {
  const preset = SCHOOL_EXAM_PRESETS[presetId];
  const mainList: SchoolSubjectItem[] = preset.mainSubjects.map((name, idx) => ({
    id: `sch-${presetId}-m-${idx}`,
    name,
    isOptional: false,
    inputType: 'grade',
    letterGrade: 'A+',
    marks: '82',
  }));
  mainList.push({
    id: `sch-${presetId}-opt`,
    name: preset.optionalSubject,
    isOptional: true,
    inputType: 'grade',
    letterGrade: 'A+',
    marks: '85',
  });
  return mainList;
}

function createCourse(index: number, defaultLetter = 'A+'): CourseItem {
  return {
    id: `course-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    credits: 4,
    inputType: 'grade',
    letterGrade: defaultLetter,
    marks: '80',
  };
}

function createSchoolSubject(index: number): SchoolSubjectItem {
  return {
    id: `sub-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    isOptional: false,
    inputType: 'grade',
    letterGrade: 'A+',
    marks: '80',
  };
}

const DEFAULT_NU_4_YEAR_TERMS: CumulativeTermItem[] = [
  { id: 'yr-1', label: '1st Year', credits: '24', gpa: '3.45' },
  { id: 'yr-2', label: '2nd Year', credits: '24', gpa: '3.60' },
  { id: 'yr-3', label: '3rd Year', credits: '32', gpa: '3.70' },
  { id: 'yr-4', label: '4th Year', credits: '40', gpa: '3.80' },
];

const DEFAULT_STATE: PersistedCgpaState = {
  presetId: 'nu_ugc',
  customRulesByPreset: {},
  semesters: [
    {
      id: 'sem-1',
      title: 'Semester 1 / 1st Year',
      courses: [
        { id: 'c-1', name: '', credits: 4, inputType: 'grade', letterGrade: 'A+', marks: '82' },
        { id: 'c-2', name: '', credits: 4, inputType: 'grade', letterGrade: 'A', marks: '76' },
        { id: 'c-3', name: '', credits: 4, inputType: 'grade', letterGrade: 'A-', marks: '72' },
      ],
    },
  ],
  cumulativeTerms: DEFAULT_NU_4_YEAR_TERMS,
  planner: {
    currentCgpa: '3.45',
    completedCredits: '80',
    remainingCredits: '40',
    targetCgpa: '3.60',
  },
  schoolPresetId: 'ssc_science',
  useOptionalBonus: true,
  schoolSubjects: buildSchoolPresetSubjects('ssc_science'),
};

function buildSemesterTermList(
  count: number,
  prefix: string,
  defaultCredits: string
): CumulativeTermItem[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix.toLowerCase().replace(/\s+/g, '-')}-${i + 1}-${Date.now()}`,
    label:
      prefix === 'Year'
        ? `${i + 1}${i === 0 ? 'st' : i === 1 ? 'nd' : i === 2 ? 'rd' : 'th'} Year`
        : `${prefix} ${i + 1}`,
    credits: defaultCredits,
    gpa: '',
  }));
}

export default function CgpaCalculatorPage() {
  const mounted = useMounted();
  const [savedState, setSavedState] = useLocalStorageState<PersistedCgpaState>(
    STORAGE_KEY,
    DEFAULT_STATE
  );

  // Merge safely with defaults for backwards compatibility & hydration safety
  const state: PersistedCgpaState = mounted
    ? {
        ...DEFAULT_STATE,
        ...savedState,
        planner: { ...DEFAULT_STATE.planner, ...(savedState?.planner ?? {}) },
        schoolSubjects: savedState?.schoolSubjects ?? DEFAULT_STATE.schoolSubjects,
        schoolPresetId: savedState?.schoolPresetId ?? DEFAULT_STATE.schoolPresetId,
        useOptionalBonus:
          savedState?.useOptionalBonus ?? DEFAULT_STATE.useOptionalBonus,
      }
    : DEFAULT_STATE;

  const [activeMode, setActiveMode] = useState<CalcMode>('gpa');
  const [showScaleTable, setShowScaleTable] = useState(false);
  const [showBoardTable, setShowBoardTable] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activePreset = GRADING_PRESETS[state.presetId] ?? GRADING_PRESETS.nu_ugc;
  const activeRules = state.customRulesByPreset[state.presetId] ?? activePreset.rules;
  const isCustomScale = Boolean(state.customRulesByPreset[state.presetId]);

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  // University preset handlers
  const handlePresetChange = (nextPresetId: GradingPresetId) => {
    const nextDefaultLetter = GRADING_PRESETS[nextPresetId].rules[0].letter;
    const validLetters = new Set(GRADING_PRESETS[nextPresetId].rules.map((r) => r.letter));
    setSavedState((prev) => ({
      ...DEFAULT_STATE,
      ...prev,
      presetId: nextPresetId,
      semesters: (prev.semesters ?? DEFAULT_STATE.semesters).map((sem) => ({
        ...sem,
        courses: sem.courses.map((c) => ({
          ...c,
          letterGrade: validLetters.has(c.letterGrade) ? c.letterGrade : nextDefaultLetter,
        })),
      })),
    }));
  };

  const handleRulePointChange = (letter: string, rawPoint: string) => {
    const parsed = Number(rawPoint);
    const safePoint = Number.isFinite(parsed) ? Math.max(0, Math.min(4, parsed)) : 0;
    setSavedState((prev) => {
      const baseRules =
        prev.customRulesByPreset?.[prev.presetId] ?? GRADING_PRESETS[prev.presetId].rules;
      const updated = baseRules.map((r) =>
        r.letter === letter ? { ...r, point: safePoint } : r
      );
      return {
        ...DEFAULT_STATE,
        ...prev,
        customRulesByPreset: {
          ...prev.customRulesByPreset,
          [prev.presetId]: updated,
        },
      };
    });
  };

  const resetCustomScale = () => {
    setSavedState((prev) => {
      const nextCustom = { ...prev.customRulesByPreset };
      delete nextCustom[prev.presetId];
      return { ...DEFAULT_STATE, ...prev, customRulesByPreset: nextCustom };
    });
  };

  // School / SSC / HSC handlers
  const handleSchoolPresetChange = (nextId: SchoolExamPresetId) => {
    setSavedState((prev) => ({
      ...DEFAULT_STATE,
      ...prev,
      schoolPresetId: nextId,
      schoolSubjects: buildSchoolPresetSubjects(nextId),
    }));
  };

  const addSchoolSubject = () => {
    setSavedState((prev) => {
      const current = prev.schoolSubjects ?? DEFAULT_STATE.schoolSubjects;
      return {
        ...DEFAULT_STATE,
        ...prev,
        schoolSubjects: [...current, createSchoolSubject(current.length + 1)],
      };
    });
  };

  const updateSchoolSubject = (subjectId: string, patch: Partial<SchoolSubjectItem>) => {
    setSavedState((prev) => {
      const current = prev.schoolSubjects ?? DEFAULT_STATE.schoolSubjects;
      return {
        ...DEFAULT_STATE,
        ...prev,
        schoolSubjects: current.map((s) => (s.id === subjectId ? { ...s, ...patch } : s)),
      };
    });
  };

  const removeSchoolSubject = (subjectId: string) => {
    setSavedState((prev) => {
      const current = prev.schoolSubjects ?? DEFAULT_STATE.schoolSubjects;
      if (current.length <= 1) return prev;
      return {
        ...DEFAULT_STATE,
        ...prev,
        schoolSubjects: current.filter((s) => s.id !== subjectId),
      };
    });
  };

  // Semester / Course actions
  const addSemester = () => {
    setSavedState((prev) => {
      const nextNum = prev.semesters.length + 1;
      const defaultLetter = activeRules[0]?.letter ?? 'A+';
      return {
        ...DEFAULT_STATE,
        ...prev,
        semesters: [
          ...prev.semesters,
          {
            id: `sem-${Date.now()}`,
            title: `Semester ${nextNum}`,
            courses: [
              createCourse(1, defaultLetter),
              createCourse(2, defaultLetter),
              createCourse(3, defaultLetter),
            ],
          },
        ],
      };
    });
  };

  const removeSemester = (semId: string) => {
    setSavedState((prev) => {
      if (prev.semesters.length <= 1) return prev;
      return {
        ...DEFAULT_STATE,
        ...prev,
        semesters: prev.semesters.filter((s) => s.id !== semId),
      };
    });
  };

  const addCoursesToSemester = (semId: string, count: number) => {
    const defaultLetter = activeRules[0]?.letter ?? 'A+';
    setSavedState((prev) => ({
      ...DEFAULT_STATE,
      ...prev,
      semesters: prev.semesters.map((sem) => {
        if (sem.id !== semId) return sem;
        const added = Array.from({ length: count }, (_, idx) =>
          createCourse(sem.courses.length + idx + 1, defaultLetter)
        );
        return { ...sem, courses: [...sem.courses, ...added] };
      }),
    }));
  };

  const updateCourse = (semId: string, courseId: string, patch: Partial<CourseItem>) => {
    setSavedState((prev) => ({
      ...DEFAULT_STATE,
      ...prev,
      semesters: prev.semesters.map((sem) => {
        if (sem.id !== semId) return sem;
        return {
          ...sem,
          courses: sem.courses.map((c) => (c.id === courseId ? { ...c, ...patch } : c)),
        };
      }),
    }));
  };

  const removeCourse = (semId: string, courseId: string) => {
    setSavedState((prev) => ({
      ...DEFAULT_STATE,
      ...prev,
      semesters: prev.semesters.map((sem) => {
        if (sem.id !== semId || sem.courses.length <= 1) return sem;
        return {
          ...sem,
          courses: sem.courses.filter((c) => c.id !== courseId),
        };
      }),
    }));
  };

  // Cumulative actions
  const updateCumulativeTerm = (termId: string, patch: Partial<CumulativeTermItem>) => {
    setSavedState((prev) => ({
      ...DEFAULT_STATE,
      ...prev,
      cumulativeTerms: prev.cumulativeTerms.map((t) =>
        t.id === termId ? { ...t, ...patch } : t
      ),
    }));
  };

  const addCumulativeTerm = () => {
    setSavedState((prev) => {
      if (prev.cumulativeTerms.length >= 12) return prev;
      const idx = prev.cumulativeTerms.length + 1;
      return {
        ...DEFAULT_STATE,
        ...prev,
        cumulativeTerms: [
          ...prev.cumulativeTerms,
          { id: `term-${Date.now()}`, label: `Semester ${idx}`, credits: '20', gpa: '' },
        ],
      };
    });
  };

  const removeCumulativeTerm = (termId: string) => {
    setSavedState((prev) => {
      if (prev.cumulativeTerms.length <= 1) return prev;
      return {
        ...DEFAULT_STATE,
        ...prev,
        cumulativeTerms: prev.cumulativeTerms.filter((t) => t.id !== termId),
      };
    });
  };

  // Computed Summaries
  const schoolSummary = useMemo(
    () => calculateSchoolBoardGpa(state.schoolSubjects, state.useOptionalBonus),
    [state.schoolSubjects, state.useOptionalBonus]
  );

  const allCourses = useMemo(
    () => state.semesters.flatMap((sem) => sem.courses),
    [state.semesters]
  );

  const courseOverallSummary = useMemo(
    () => calculateCoursesGpa(allCourses, activeRules),
    [allCourses, activeRules]
  );

  const cumulativeSummary = useMemo(
    () => calculateCumulativeCgpa(state.cumulativeTerms),
    [state.cumulativeTerms]
  );

  const plannerResult = useMemo(
    () =>
      calculateTargetCgpaPlan(
        Number(state.planner.currentCgpa),
        Number(state.planner.completedCredits),
        Number(state.planner.remainingCredits),
        Number(state.planner.targetCgpa)
      ),
    [state.planner]
  );

  const copySchoolSummary = () => {
    const presetLabel = SCHOOL_EXAM_PRESETS[state.schoolPresetId]?.label ?? 'School / Board';
    const lines = [
      `GPA Summary (${presetLabel} — 5.00 Scale)`,
      `Final GPA: ${schoolSummary.gpaWithOptional.toFixed(2)} (${schoolSummary.overallLetter}${
        schoolSummary.isGoldenAPlus ? ' — Golden A+' : ''
      })`,
      `Without 4th Subject: ${schoolSummary.gpaWithoutOptional.toFixed(2)}`,
      `4th Subject Bonus: +${schoolSummary.optionalBonusPoints.toFixed(2)}`,
      '',
      ...state.schoolSubjects.map((s, idx) => {
        const res = resolveSchoolSubjectGrade(s);
        const tag = s.isOptional && state.useOptionalBonus ? ' [4th Subject]' : '';
        return `• ${s.name.trim() || `Subject ${idx + 1}`}${tag}: ${res.letter} (${res.point.toFixed(2)})`;
      }),
    ];
    handleCopy(lines.join('\n'), 'copy-school-summary');
  };

  const copyCourseSummary = () => {
    const lines: string[] = [
      `CGPA Summary (${activePreset.name})`,
      `Final CGPA: ${courseOverallSummary.gpa.toFixed(2)} (${courseOverallSummary.gpa.toFixed(4)})`,
      `NU Class Equivalent: ${courseOverallSummary.divisionLabel}`,
      `Credits Earned: ${courseOverallSummary.totalCreditsEarned} / ${courseOverallSummary.totalCreditsAttempted}`,
      '',
    ];

    state.semesters.forEach((sem) => {
      const semSummary = calculateCoursesGpa(sem.courses, activeRules);
      lines.push(
        `${sem.title} — GPA: ${semSummary.gpa.toFixed(2)} (${semSummary.totalCreditsAttempted} cr)`
      );
      sem.courses.forEach((c, idx) => {
        const resolved = resolveCourseGrade(c, activeRules);
        const label = c.name.trim() || `Course ${idx + 1}`;
        lines.push(`  • ${label}: ${c.credits} cr | ${resolved.letter} (${resolved.point.toFixed(2)})`);
      });
    });

    handleCopy(lines.join('\n'), 'copy-courses-summary');
  };

  const copyCumulativeSummary = () => {
    const lines = [
      `Cumulative CGPA Summary`,
      `Final CGPA: ${cumulativeSummary.cgpa.toFixed(2)} (${cumulativeSummary.cgpa.toFixed(4)})`,
      `NU Class Equivalent: ${cumulativeSummary.divisionLabel}`,
      `Total Credits: ${cumulativeSummary.totalCredits}`,
      '',
      ...state.cumulativeTerms.map(
        (t) => `• ${t.label}: ${t.credits || 0} credits | GPA ${t.gpa || '0.00'}`
      ),
    ];
    handleCopy(lines.join('\n'), 'copy-cum-summary');
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Page Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <GraduationCap className="h-3 w-3 sm:hidden" />
              SSC / HSC (5.00) &amp; University / NU (4.00)
            </div>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50 sm:text-3xl">
              GPA &amp; CGPA Calculator
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
              Calculate School, SSC &amp; HSC GPA (5.00), University Course SGPA, Honours CGPA, and target GPA plans.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSavedState(DEFAULT_STATE)}
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 shadow-xs transition-all duration-200 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset All
        </button>
      </header>

      {/* CALCULATOR MODE TABS (GPA Calculation placed BEFORE Course GPA / SGPA) */}
      <nav
        aria-label="Calculator Modes"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200/80 bg-white/95 p-1.5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90 lg:grid-cols-4"
      >
        <button
          type="button"
          onClick={() => setActiveMode('gpa')}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all duration-200 cursor-pointer sm:text-sm ${
            activeMode === 'gpa'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100'
          }`}
        >
          <Calculator className="h-4 w-4 shrink-0" />
          <span className="truncate">GPA Calculation</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMode('courses')}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all duration-200 cursor-pointer sm:text-sm ${
            activeMode === 'courses'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100'
          }`}
        >
          <BookOpen className="h-4 w-4 shrink-0" />
          <span className="truncate">Course GPA / SGPA</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMode('cumulative')}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all duration-200 cursor-pointer sm:text-sm ${
            activeMode === 'cumulative'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100'
          }`}
        >
          <Layers className="h-4 w-4 shrink-0" />
          <span className="truncate">Year / Sem CGPA</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMode('planner')}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all duration-200 cursor-pointer sm:text-sm ${
            activeMode === 'planner'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100'
          }`}
        >
          <Target className="h-4 w-4 shrink-0" />
          <span className="truncate">Target CGPA</span>
        </button>
      </nav>

      {/* ===================================================================== */}
      {/* MODE 1: GPA CALCULATION (SCHOOL / SSC / HSC — 5.00 SCALE)             */}
      {/* ===================================================================== */}
      {activeMode === 'gpa' && (
        <div className="space-y-5">
          {/* Board Grading System & Presets Card */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all duration-200 dark:border-zinc-800/80 dark:bg-zinc-900/90">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Bangladesh Education Board Scale
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                    <Check className="h-3.5 w-3.5" />
                    SSC / Dakhil / HSC / Alim (5.00 Scale)
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-zinc-400">
                  Official 5.00 GPA system with optional 4th-subject bonus (points above 2.00 are added to compulsory total).
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowBoardTable((prev) => !prev)}
                className="inline-flex items-center gap-1.5 self-start rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition-all duration-200 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50 cursor-pointer"
              >
                {showBoardTable ? 'Hide 5.00 scale' : 'View 5.00 grading scale'}
                {showBoardTable ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {showBoardTable && (
              <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60 sm:grid-cols-4 lg:grid-cols-7">
                {BD_BOARD_5_SCALE_RULES.map((rule) => (
                  <div
                    key={rule.letter}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900 sm:flex-col sm:items-start"
                  >
                    <div className="flex items-center gap-1.5 sm:w-full sm:justify-between">
                      <span className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                        {rule.letter}
                      </span>
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        {rule.point.toFixed(2)}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                      {rule.rangeLabel}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-col gap-3 border-t border-dashed border-slate-200 pt-4 dark:border-zinc-800 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Quick Subject Presets:
                </p>
                <div className="flex flex-wrap gap-2">
                  {SCHOOL_PRESET_ORDER.map((id) => {
                    const isSelected = state.schoolPresetId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleSchoolPresetChange(id)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/60 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-200'
                        }`}
                      >
                        {SCHOOL_EXAM_PRESETS[id].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="inline-flex shrink-0 items-center gap-2.5 self-start rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-200 cursor-pointer sm:self-end">
                <input
                  type="checkbox"
                  checked={state.useOptionalBonus}
                  onChange={(e) =>
                    setSavedState((prev) => ({
                      ...DEFAULT_STATE,
                      ...prev,
                      useOptionalBonus: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded accent-emerald-600 cursor-pointer"
                />
                <span>4th Subject Bonus Rule</span>
              </label>
            </div>
          </section>

          {/* Subjects Table Card */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 px-5 py-3.5 text-white dark:bg-zinc-950">
              <div className="flex items-center gap-2">
                <span className="text-base font-bold">
                  {SCHOOL_EXAM_PRESETS[state.schoolPresetId]?.label ?? 'Subjects'}
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                  {state.schoolSubjects.length} subjects
                </span>
              </div>
              <span className="text-sm font-medium text-slate-300">
                GPA:{' '}
                <strong
                  className={`text-base font-bold ${
                    schoolSummary.isFailed ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {schoolSummary.gpaWithOptional.toFixed(2)}
                </strong>
              </span>
            </div>

            <div className="p-4 sm:p-5">
              <div className="hidden grid-cols-12 gap-3 pb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 md:grid">
                <div className="col-span-5">Subject Name</div>
                <div className="col-span-2">Category</div>
                <div className="col-span-4">Grade / Marks</div>
                <div className="col-span-1 text-right">Action</div>
              </div>

              <div className="space-y-2.5">
                {state.schoolSubjects.map((subject, idx) => {
                  const resolved = resolveSchoolSubjectGrade(subject);
                  const isMainFail =
                    resolved.point <= 0 && (!subject.isOptional || !state.useOptionalBonus);

                  return (
                    <div
                      key={subject.id}
                      className={`grid grid-cols-1 items-center gap-3 rounded-xl border p-3 transition-all duration-200 md:grid-cols-12 md:px-3 md:py-2.5 ${
                        subject.isOptional && state.useOptionalBonus
                          ? 'border-amber-200/80 bg-amber-50/40 dark:border-amber-900/40 dark:bg-amber-950/15'
                          : isMainFail
                            ? 'border-rose-200/80 bg-rose-50/40 dark:border-rose-900/40 dark:bg-rose-950/15'
                            : 'border-slate-200/70 bg-slate-50/50 dark:border-zinc-800/80 dark:bg-zinc-950/40'
                      }`}
                    >
                      {/* Subject Name */}
                      <div className="md:col-span-5">
                        <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500 md:hidden">
                          Subject {idx + 1}
                        </label>
                        <input
                          type="text"
                          value={subject.name}
                          onChange={(e) =>
                            updateSchoolSubject(subject.id, { name: e.target.value })
                          }
                          placeholder={`Subject ${idx + 1} (e.g. Physics)`}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                        />
                      </div>

                      {/* Main vs 4th Subject */}
                      <div className="md:col-span-2">
                        <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500 md:hidden">
                          Subject Type
                        </label>
                        <button
                          type="button"
                          disabled={!state.useOptionalBonus}
                          onClick={() =>
                            updateSchoolSubject(subject.id, { isOptional: !subject.isOptional })
                          }
                          className={`w-full rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                            subject.isOptional && state.useOptionalBonus
                              ? 'border-amber-300 bg-amber-100/80 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200'
                          }`}
                        >
                          {subject.isOptional && state.useOptionalBonus
                            ? '4th Subject'
                            : 'Compulsory'}
                        </button>
                      </div>

                      {/* Grade OR Marks */}
                      <div className="md:col-span-4">
                        <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500 md:hidden">
                          Grade / Marks
                        </label>
                        <div className="flex items-center gap-2">
                          <div className="inline-flex shrink-0 rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-zinc-700 dark:bg-zinc-800">
                            <button
                              type="button"
                              onClick={() =>
                                updateSchoolSubject(subject.id, { inputType: 'grade' })
                              }
                              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                subject.inputType === 'grade'
                                  ? 'bg-white text-emerald-700 shadow-2xs dark:bg-zinc-950 dark:text-emerald-300'
                                  : 'text-slate-500 dark:text-zinc-400'
                              }`}
                            >
                              Grade
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateSchoolSubject(subject.id, { inputType: 'marks' })
                              }
                              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                subject.inputType === 'marks'
                                  ? 'bg-white text-emerald-700 shadow-2xs dark:bg-zinc-950 dark:text-emerald-300'
                                  : 'text-slate-500 dark:text-zinc-400'
                              }`}
                            >
                              Marks
                            </button>
                          </div>

                          {subject.inputType === 'grade' ? (
                            <select
                              value={subject.letterGrade}
                              onChange={(e) =>
                                updateSchoolSubject(subject.id, {
                                  letterGrade: e.target.value,
                                })
                              }
                              className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm font-medium text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                            >
                              {BD_BOARD_5_SCALE_RULES.map((rule) => (
                                <option key={rule.letter} value={rule.letter}>
                                  {rule.letter} ({rule.point.toFixed(2)}) · {rule.rangeLabel}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <div className="flex w-full items-center gap-2">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="1"
                                value={subject.marks}
                                onChange={(e) =>
                                  updateSchoolSubject(subject.id, { marks: e.target.value })
                                }
                                placeholder="0-100"
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                              />
                              <span className="shrink-0 rounded-lg bg-emerald-50 px-2 py-1.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                {resolved.letter} ({resolved.point.toFixed(2)})
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Remove */}
                      <div className="flex justify-end md:col-span-1">
                        <button
                          type="button"
                          disabled={state.schoolSubjects.length <= 1}
                          onClick={() => removeSchoolSubject(subject.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer disabled:cursor-not-allowed"
                          aria-label="Remove subject"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={addSchoolSubject}
                className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-2.5 text-xs font-semibold text-slate-700 transition-all duration-200 hover:border-emerald-400 hover:bg-emerald-50/50 hover:text-emerald-700 dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-300 dark:hover:border-emerald-700 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add Subject
              </button>
            </div>
          </section>

          {/* School GPA Result Summary */}
          <section className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-xs dark:border-emerald-900/50 dark:bg-zinc-900/90">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-6">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Main Subjects
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-zinc-100">
                    {schoolSummary.mainSubjectCount}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Without 4th Subject
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-zinc-100">
                    {schoolSummary.gpaWithoutOptional.toFixed(2)}
                  </p>
                </div>

                {state.useOptionalBonus && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      4th Subject Bonus
                    </p>
                    <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                      +{schoolSummary.optionalBonusPoints.toFixed(2)}
                    </p>
                  </div>
                )}

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Status
                  </p>
                  <div
                    className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                      schoolSummary.isFailed
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                        : schoolSummary.isGoldenAPlus
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                    }`}
                  >
                    {schoolSummary.isGoldenAPlus ? (
                      <Sparkles className="h-3.5 w-3.5" />
                    ) : (
                      <Award className="h-3.5 w-3.5" />
                    )}
                    {schoolSummary.isFailed
                      ? `Fail (${schoolSummary.failedMainCount} Main Subject F)`
                      : schoolSummary.isGoldenAPlus
                        ? 'Golden A+'
                        : `Grade ${schoolSummary.overallLetter}`}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-4 sm:border-t-0 sm:pt-0 dark:border-zinc-800">
                <div className="sm:text-right">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Final GPA (5.00)
                  </p>
                  <p
                    className={`text-4xl font-extrabold tracking-tight ${
                      schoolSummary.isFailed
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {schoolSummary.gpaWithOptional.toFixed(2)}
                  </p>
                  <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                    Grade: {schoolSummary.overallLetter}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={copySchoolSummary}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 cursor-pointer"
                >
                  {copiedId === 'copy-school-summary' ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copy Summary
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* UNIVERSITY GRADING SYSTEM CARD (For Course, Cumulative & Planner)     */}
      {/* ===================================================================== */}
      {activeMode !== 'gpa' && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all duration-200 dark:border-zinc-800/80 dark:bg-zinc-900/90">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                University Grading System
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                  <Check className="h-3.5 w-3.5" />
                  {activePreset.name}
                  {isCustomScale ? ' (Edited)' : ''}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-zinc-400">
                {activePreset.description}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowScaleTable((prev) => !prev)}
              className="inline-flex items-center gap-1.5 self-start rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition-all duration-200 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50 cursor-pointer"
            >
              {showScaleTable ? 'Hide grading table' : 'View / edit grading scale'}
              {showScaleTable ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <div className="mt-4 border-t border-dashed border-slate-200 pt-4 dark:border-zinc-800">
            <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Select your university&apos;s grading system:
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {PRESET_ORDER.map((id) => {
                const preset = GRADING_PRESETS[id];
                const isSelected = state.presetId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handlePresetChange(id)}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/50 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-200'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {showScaleTable && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                  Reference Grading Table (Adjust Grade Points if needed)
                </p>
                {isCustomScale && (
                  <button
                    type="button"
                    onClick={resetCustomScale}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 shadow-2xs ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Restore Default Scale
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
                {activeRules.map((rule) => (
                  <div
                    key={rule.letter}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                        {rule.letter}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                        {rule.rangeLabel}
                      </p>
                    </div>
                    <input
                      type="number"
                      min="0"
                      max="4"
                      step="0.05"
                      aria-label={`${rule.letter} grade point`}
                      value={rule.point}
                      onChange={(e) => handleRulePointChange(rule.letter, e.target.value)}
                      className="w-16 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-right text-xs font-bold text-emerald-700 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-emerald-300"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* MODE 2: COURSE-BY-COURSE GPA / SGPA (4.00 SCALE)                      */}
      {/* ===================================================================== */}
      {activeMode === 'courses' && (
        <div className="space-y-5">
          {state.semesters.map((semester, semIdx) => {
            const semSummary = calculateCoursesGpa(semester.courses, activeRules);

            return (
              <section
                key={semester.id}
                className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-all duration-200 dark:border-zinc-800/80 dark:bg-zinc-900/90"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 px-5 py-3.5 text-white dark:bg-zinc-950">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={semester.title}
                      aria-label={`Semester ${semIdx + 1} title`}
                      onChange={(e) =>
                        setSavedState((prev) => ({
                          ...DEFAULT_STATE,
                          ...prev,
                          semesters: prev.semesters.map((s) =>
                            s.id === semester.id ? { ...s, title: e.target.value } : s
                          ),
                        }))
                      }
                      className="rounded-lg bg-transparent px-2 py-0.5 text-base font-bold text-white outline-none ring-1 ring-transparent transition focus:bg-white/10 focus:ring-white/30"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-slate-300">
                      Semester GPA:{' '}
                      <strong className="text-base font-bold text-emerald-400">
                        {semSummary.gpa.toFixed(2)}
                      </strong>
                    </span>
                    {state.semesters.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSemester(semester.id)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-rose-600 text-white transition hover:bg-rose-500 cursor-pointer"
                        aria-label={`Remove ${semester.title}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  <div className="hidden grid-cols-12 gap-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 md:grid">
                    <div className="col-span-4">Course Name (Optional)</div>
                    <div className="col-span-3">Credit</div>
                    <div className="col-span-4">Grade / Marks</div>
                    <div className="col-span-1 text-right">Action</div>
                  </div>

                  <div className="space-y-3">
                    {semester.courses.map((course, courseIdx) => {
                      const resolved = resolveCourseGrade(course, activeRules);
                      return (
                        <div
                          key={course.id}
                          className="grid grid-cols-1 items-center gap-3 rounded-xl border border-slate-200/70 bg-slate-50/60 p-3 transition-all duration-200 dark:border-zinc-800 dark:bg-zinc-950/50 md:grid-cols-12 md:border-0 md:bg-transparent md:p-0 dark:md:bg-transparent"
                        >
                          <div className="md:col-span-4">
                            <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500 md:hidden">
                              Course {courseIdx + 1} (Optional)
                            </label>
                            <input
                              type="text"
                              value={course.name}
                              onChange={(e) =>
                                updateCourse(semester.id, course.id, { name: e.target.value })
                              }
                              placeholder="e.g. ENG-101 / CSE101 (Optional)"
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                            />
                          </div>

                          <div className="md:col-span-3">
                            <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500 md:hidden">
                              Credit
                            </label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min="0.5"
                                max="12"
                                step="0.5"
                                value={course.credits}
                                onChange={(e) =>
                                  updateCourse(semester.id, course.id, {
                                    credits: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-16 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                              />
                              <div className="flex flex-wrap gap-1">
                                {CREDIT_QUICK_OPTIONS.map((cr) => (
                                  <button
                                    key={cr}
                                    type="button"
                                    onClick={() =>
                                      updateCourse(semester.id, course.id, { credits: cr })
                                    }
                                    className={`rounded-md px-1.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                      course.credits === cr
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-slate-200/70 text-slate-600 hover:bg-slate-300/70 dark:bg-zinc-800 dark:text-zinc-300'
                                    }`}
                                  >
                                    {cr}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>

                          <div className="md:col-span-4">
                            <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500 md:hidden">
                              Grade / Marks
                            </label>
                            <div className="flex items-center gap-2">
                              <div className="inline-flex shrink-0 rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-zinc-700 dark:bg-zinc-800">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCourse(semester.id, course.id, { inputType: 'grade' })
                                  }
                                  className={`rounded-md px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                    course.inputType === 'grade'
                                      ? 'bg-white text-emerald-700 shadow-2xs dark:bg-zinc-950 dark:text-emerald-300'
                                      : 'text-slate-500 dark:text-zinc-400'
                                  }`}
                                >
                                  Grade
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCourse(semester.id, course.id, { inputType: 'marks' })
                                  }
                                  className={`rounded-md px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                    course.inputType === 'marks'
                                      ? 'bg-white text-emerald-700 shadow-2xs dark:bg-zinc-950 dark:text-emerald-300'
                                      : 'text-slate-500 dark:text-zinc-400'
                                  }`}
                                >
                                  Marks
                                </button>
                              </div>

                              {course.inputType === 'grade' ? (
                                <select
                                  value={course.letterGrade}
                                  onChange={(e) =>
                                    updateCourse(semester.id, course.id, {
                                      letterGrade: e.target.value,
                                    })
                                  }
                                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm font-medium text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                                >
                                  {activeRules.map((rule) => (
                                    <option key={rule.letter} value={rule.letter}>
                                      {rule.letter} ({rule.point.toFixed(2)}) {rule.rangeLabel}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <div className="flex w-full items-center gap-2">
                                  <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="1"
                                    value={course.marks}
                                    onChange={(e) =>
                                      updateCourse(semester.id, course.id, {
                                        marks: e.target.value,
                                      })
                                    }
                                    placeholder="0-100"
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                                  />
                                  <span className="shrink-0 rounded-lg bg-emerald-50 px-2 py-1.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                    {resolved.letter} ({resolved.point.toFixed(2)})
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex justify-end md:col-span-1">
                            <button
                              type="button"
                              disabled={semester.courses.length <= 1}
                              onClick={() => removeCourse(semester.id, course.id)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer disabled:cursor-not-allowed"
                              aria-label="Delete course row"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => addCoursesToSemester(semester.id, 1)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-2.5 text-xs font-semibold text-slate-700 transition-all duration-200 hover:border-emerald-400 hover:bg-emerald-50/50 hover:text-emerald-700 dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-300 dark:hover:border-emerald-700 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      Add Course
                    </button>
                    <button
                      type="button"
                      onClick={() => addCoursesToSemester(semester.id, 5)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-2.5 text-xs font-semibold text-slate-600 transition-all duration-200 hover:border-emerald-400 hover:bg-emerald-50/50 hover:text-emerald-700 dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-300 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      Add 5 Courses
                    </button>
                  </div>
                </div>
              </section>
            );
          })}

          <button
            type="button"
            onClick={addSemester}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-emerald-500 active:scale-[0.99] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Next Semester
          </button>

          <section className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-xs dark:border-emerald-900/50 dark:bg-zinc-900/90">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-6">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Credits Attempted
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-zinc-100">
                    {courseOverallSummary.totalCreditsAttempted.toFixed(1)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Credits Earned
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-zinc-100">
                    {courseOverallSummary.totalCreditsEarned.toFixed(1)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    NU Honours Class
                  </p>
                  <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                    <Award className="h-3.5 w-3.5" />
                    {courseOverallSummary.divisionLabel}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-4 sm:border-t-0 sm:pt-0 dark:border-zinc-800">
                <div className="sm:text-right">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Final CGPA
                  </p>
                  <p className="text-4xl font-extrabold tracking-tight text-emerald-600 dark:text-emerald-400">
                    {courseOverallSummary.gpa.toFixed(2)}
                  </p>
                  <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                    Exact: {courseOverallSummary.gpa.toFixed(4)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={copyCourseSummary}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 cursor-pointer"
                >
                  {copiedId === 'copy-courses-summary' ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copy Summary
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODE 3: YEAR-WISE / SEMESTER-WISE CUMULATIVE CGPA                     */}
      {/* ===================================================================== */}
      {activeMode === 'cumulative' && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                  Year / Semester Cumulative CGPA
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Ideal for National University 4-Year Honours, Masters, or multi-semester CGPA aggregation.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSavedState((prev) => ({
                      ...DEFAULT_STATE,
                      ...prev,
                      cumulativeTerms: buildSemesterTermList(4, 'Year', '30'),
                    }))
                  }
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
                >
                  NU 4-Year Honours
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSavedState((prev) => ({
                      ...DEFAULT_STATE,
                      ...prev,
                      cumulativeTerms: buildSemesterTermList(8, 'Semester', '18'),
                    }))
                  }
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 cursor-pointer"
                >
                  8 Semesters
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSavedState((prev) => ({
                      ...DEFAULT_STATE,
                      ...prev,
                      cumulativeTerms: buildSemesterTermList(12, 'Semester', '12'),
                    }))
                  }
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 cursor-pointer"
                >
                  12 Semesters
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {state.cumulativeTerms.map((term) => (
                <div
                  key={term.id}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60 sm:grid-cols-12 sm:items-center"
                >
                  <div className="sm:col-span-5">
                    <label className="text-[11px] font-semibold uppercase text-slate-500">
                      Year / Semester Label
                    </label>
                    <input
                      type="text"
                      value={term.label}
                      onChange={(e) => updateCumulativeTerm(term.id, { label: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="text-[11px] font-semibold uppercase text-slate-500">
                      Total Credits
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={term.credits}
                      onChange={(e) => updateCumulativeTerm(term.id, { credits: e.target.value })}
                      placeholder="24"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="text-[11px] font-semibold uppercase text-slate-500">
                      Obtained GPA (0–4)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="4"
                      step="0.01"
                      value={term.gpa}
                      onChange={(e) => updateCumulativeTerm(term.id, { gpa: e.target.value })}
                      placeholder="3.65"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="flex justify-end sm:col-span-1 sm:pt-5">
                    <button
                      type="button"
                      disabled={state.cumulativeTerms.length <= 1}
                      onClick={() => removeCumulativeTerm(term.id)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 dark:hover:bg-rose-950/40 cursor-pointer disabled:cursor-not-allowed"
                      aria-label="Remove term"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {state.cumulativeTerms.length < 12 && (
              <button
                type="button"
                onClick={addCumulativeTerm}
                className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50/50 dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-300 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add Year / Semester
              </button>
            )}
          </section>

          <section className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-xs dark:border-emerald-900/50 dark:bg-zinc-900/90">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-6">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Total Credits
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-zinc-100">
                    {cumulativeSummary.totalCredits.toFixed(1)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    NU Honours Class
                  </p>
                  <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                    <Award className="h-3.5 w-3.5" />
                    {cumulativeSummary.divisionLabel}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-4 sm:border-t-0 sm:pt-0 dark:border-zinc-800">
                <div className="sm:text-right">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Cumulative CGPA
                  </p>
                  <p className="text-4xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    {cumulativeSummary.cgpa.toFixed(2)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Exact: {cumulativeSummary.cgpa.toFixed(4)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={copyCumulativeSummary}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 cursor-pointer"
                >
                  {copiedId === 'copy-cum-summary' ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copy Summary
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODE 4: TARGET CGPA PLANNER                                           */}
      {/* ===================================================================== */}
      {activeMode === 'planner' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90 lg:col-span-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
              Your Current Progress &amp; Goal
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Current CGPA (0.00–4.00)
                </label>
                <input
                  type="number"
                  min="0"
                  max="4"
                  step="0.01"
                  value={state.planner.currentCgpa}
                  onChange={(e) =>
                    setSavedState((prev) => ({
                      ...DEFAULT_STATE,
                      ...prev,
                      planner: { ...prev.planner, currentCgpa: e.target.value },
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-base font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Completed Credits
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={state.planner.completedCredits}
                  onChange={(e) =>
                    setSavedState((prev) => ({
                      ...DEFAULT_STATE,
                      ...prev,
                      planner: { ...prev.planner, completedCredits: e.target.value },
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-base font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Remaining Credits
                </label>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={state.planner.remainingCredits}
                  onChange={(e) =>
                    setSavedState((prev) => ({
                      ...DEFAULT_STATE,
                      ...prev,
                      planner: { ...prev.planner, remainingCredits: e.target.value },
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-base font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Desired Target CGPA (0.00–4.00)
                </label>
                <input
                  type="number"
                  min="0"
                  max="4"
                  step="0.01"
                  value={state.planner.targetCgpa}
                  onChange={(e) =>
                    setSavedState((prev) => ({
                      ...DEFAULT_STATE,
                      ...prev,
                      planner: { ...prev.planner, targetCgpa: e.target.value },
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-base font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>
            </div>
          </section>

          <section className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90 lg:col-span-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Required Performance
              </h2>

              {!plannerResult.isValid ? (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                  {plannerResult.error}
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  <div
                    className={`rounded-2xl border p-5 ${
                      plannerResult.achievable
                        ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30'
                        : 'border-rose-200 bg-rose-50/70 dark:border-rose-900/60 dark:bg-rose-950/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-300">
                        Required Average GPA
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                          plannerResult.alreadySecured
                            ? 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                            : plannerResult.achievable
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                        }`}
                      >
                        {plannerResult.alreadySecured
                          ? 'Already Secured'
                          : plannerResult.achievable
                            ? 'Achievable (≤ 4.00)'
                            : 'Exceeds 4.00 Scale'}
                      </span>
                    </div>

                    <p
                      className={`mt-2 text-4xl font-extrabold ${
                        plannerResult.achievable
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {plannerResult.requiredGpa.toFixed(2)}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">
                      {plannerResult.achievable
                        ? `Maintain an average GPA of at least ${plannerResult.requiredGpa.toFixed(2)} across your remaining ${state.planner.remainingCredits} credits.`
                        : `Even scoring 4.00 in all remaining credits yields a maximum CGPA of ${plannerResult.projectedMaxCgpa.toFixed(2)}.`}
                    </p>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                    <span className="font-medium text-slate-600 dark:text-zinc-400">
                      Max Possible Final CGPA (with 4.00 remaining)
                    </span>
                    <span className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                      {plannerResult.projectedMaxCgpa.toFixed(2)} (
                      {getNuClassDivision(plannerResult.projectedMaxCgpa)})
                    </span>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
