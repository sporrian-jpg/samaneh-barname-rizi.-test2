import {
  Position,
  RecruitmentPlan,
  OccupancyStatus,
  RequestStatus,
  RequestPriority,
  JobGroupingStatus,
  OIL_POSITION_GRADES,
  ALL_GRADE_ORDER,
  getAllowedPersonalGrades,
  hasPersonalGrade,
  COMPANIES,
  IRAN_PROVINCES,
  MISSING_DATA_LABEL
} from '../types';

export function toPersianDigits(n: number | string | undefined | null): string {
  if (n === undefined || n === null) return '';
  const str = String(n);
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return str.replace(/[0-9]/g, (w) => persianDigits[parseInt(w, 10)]);
}

const GRADE_ORDER_MAP = new Map<string, number>(
  ALL_GRADE_ORDER.map((g, idx) => [g, idx])
);

/**
 * نرمال‌سازی پایه سمت / پایه شخصی بر مبنای پایه‌های رسمی سازمانی صنعت نفت:
 * کارمندی: 02 تا 17، A (21)، B (22)، C (23)، D (24) و OD (99) | کارگری: 01 تا 12
 */
export function normalizePositionGrade(grade?: string | null): string {
  if (!grade) return '';
  let normalized = String(grade)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/پایه/g, '')
    .trim()
    .toUpperCase();

  if (!normalized) return '';

  // نگاشت رسمی پایه‌های عددی به حروفی صنعت نفت
  if (normalized === '21') return 'A';
  if (normalized === '22') return 'B';
  if (normalized === '23') return 'C';
  if (normalized === '24') return 'D';
  if (normalized === '99') return 'OD';
  if (normalized === '0' || normalized === '00') return '02';
  if (normalized === '1' || normalized === '01') return '01';

  if (/^[1-9]$/.test(normalized)) {
    normalized = normalized.padStart(2, '0');
  }

  return normalized;
}

const POSITION_GRADE_EQUIVALENT_CODES: Record<string, string> = {
  A: '21',
  B: '22',
  C: '23',
  D: '24',
  OD: '99'
};

/**
 * نرمال‌سازی پایه شخصی شاغل متناسب با نوع رابطه استخدامی:
 * - رسمی: 02..17، A، B، C، D، OD
 * - کارگر (رسمی): 01..12
 * - پیمانی / قرارداد مدت معین / مدت موقت / پیمانکاری: بدون پایه شخصی ('')
 */
export function normalizePersonalGradeForEmployment(
  grade?: string | null,
  employmentType?: string | null
): string {
  if (!hasPersonalGrade(employmentType)) return '';
  const norm = normalizePositionGrade(grade);
  if (!norm) return '';
  const allowed = getAllowedPersonalGrades(employmentType);
  return allowed.includes(norm) ? norm : '';
}

/**
 * نمایش استاندارد پایه سمت (ارقام با فرمت فارسی و حروف لاتین بزرگ A..D و OD)
 */
export function formatPositionGrade(grade?: string | null): string {
  const normalized = normalizePositionGrade(grade);
  if (!normalized) return MISSING_DATA_LABEL;
  return toPersianDigits(normalized);
}

/**
 * نمایش برچسب پایه سمت در منوها همراه با کد عددی معادل (21→A تا 24→D و 99→OD)
 */
export function formatPositionGradeOptionLabel(grade?: string | null): string {
  const normalized = normalizePositionGrade(grade);
  if (!normalized) return MISSING_DATA_LABEL;
  const equivCode = POSITION_GRADE_EQUIVALENT_CODES[normalized];
  if (equivCode) {
    return `پایه ${normalized} (معادل ${toPersianDigits(equivCode)})`;
  }
  return `پایه ${toPersianDigits(normalized)}`;
}

/**
 * مرتب‌سازی پایه‌های سمت دقیقاً بر اساس ترتیب سازمانی صنعت نفت (01, 02..17, A, B, C, D, OD)
 */
export function comparePositionGrades(a?: string | null, b?: string | null): number {
  if (a === b) return 0;
  if (a === 'نامشخص' || a === MISSING_DATA_LABEL || !a) return 1;
  if (b === 'نامشخص' || b === MISSING_DATA_LABEL || !b) return -1;
  if (a === 'بدون پایه شخصی') return 1;
  if (b === 'بدون پایه شخصی') return -1;
  const normA = normalizePositionGrade(a);
  const normB = normalizePositionGrade(b);
  const idxA = GRADE_ORDER_MAP.get(normA);
  const idxB = GRADE_ORDER_MAP.get(normB);

  if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
  if (idxA !== undefined) return -1;
  if (idxB !== undefined) return 1;
  return normA.localeCompare(normB, 'fa');
}

/**
 * محاسبه کد ۵ رقمی سمت شغلی بر اساس تجمیع خودکار:
 * کد خانواده (۲ رقم) + کد زیرخانواده (۲ رقم) + کد سطح شغلی (۱ رقم)
 * در صورت نبود هر یک از اجزا، رشته خالی برمی‌گرداند تا کد فرضی ساخته نشود.
 */
export function computeJobFullCode(
  jobFamilyCode?: string | number | null,
  jobSubFamilyCode?: string | number | null,
  jobLevelCode?: string | number | null
): string {
  const rawFam = String(jobFamilyCode ?? '').trim();
  const rawSub = String(jobSubFamilyCode ?? '').trim();
  const rawLvl = String(jobLevelCode ?? '').trim();
  if (!rawFam || !rawSub || !rawLvl) return '';
  const fam = rawFam.padStart(2, '0');
  const sub = rawSub.padStart(2, '0');
  return `${fam}${sub}${rawLvl}`;
}

export function getTodayPersianDate(): string {
  // Return current standard Jalali date
  const now = new Date();
  try {
    const formatter = new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    return formatter.format(now);
  } catch {
    return '۱۴۰۳/۰۸/۱۵';
  }
}

export function getOccupancyBadgeClass(status: OccupancyStatus | ''): { bg: string; text: string; border: string; label: string } {
  if (status === 'بلاتصدی') {
    return {
      bg: 'bg-rose-50 text-rose-700 border-rose-200',
      text: 'text-rose-700',
      border: 'border-rose-300',
      label: 'بلاتصدی (نیاز به جذب)'
    };
  }
  if (status === 'دارای شاغل') {
    return {
      bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      text: 'text-emerald-700',
      border: 'border-emerald-300',
      label: 'دارای شاغل'
    };
  }
  return {
    bg: 'bg-slate-100 text-slate-600 border-slate-200',
    text: 'text-slate-600',
    border: 'border-slate-300',
    label: MISSING_DATA_LABEL
  };
}

export function getRecruitmentPlanBadgeClass(plan: RecruitmentPlan | null | undefined): { bg: string; text: string; border: string } {
  switch (plan) {
    case 'فراخوان آزمون استخدامی':
      return { bg: 'bg-blue-50 text-blue-800 border-blue-200', text: 'text-blue-800', border: 'border-blue-300' };
    case 'جذب نخبگان':
      return { bg: 'bg-purple-50 text-purple-800 border-purple-200', text: 'text-purple-800', border: 'border-purple-300' };
    case 'طرح جانشینی':
      return { bg: 'bg-amber-50 text-amber-800 border-amber-200', text: 'text-amber-800', border: 'border-amber-300' };
    case 'جذب مشمولین ایثارگری':
      return { bg: 'bg-teal-50 text-teal-800 border-teal-200', text: 'text-teal-800', border: 'border-teal-300' };
    case 'جذب نیروی قرارداد مدت معین':
      return { bg: 'bg-indigo-50 text-indigo-800 border-indigo-200', text: 'text-indigo-800', border: 'border-indigo-300' };
    case 'انتقال/کاریابی در سطح شرکت':
      return { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', text: 'text-emerald-800', border: 'border-emerald-300' };
    case 'انتقال/کاریابی در سطح صنعت نفت':
      return { bg: 'bg-orange-50 text-orange-800 border-orange-200', text: 'text-orange-800', border: 'border-orange-300' };
    case 'مامور از سایر سازمان های دولتی':
      return { bg: 'bg-cyan-50 text-cyan-800 border-cyan-200', text: 'text-cyan-800', border: 'border-cyan-300' };
    case 'در دست اقدام برنامه ریزی انتصابات':
      return { bg: 'bg-yellow-50 text-yellow-800 border-yellow-200', text: 'text-yellow-800', border: 'border-yellow-300' };
    case 'جذب مشمولین بند (ج) ماده 87 برنامه ششم توسعه کشور-تنفیذ شده در برنامه هفتم پیشرفت کشور':
      return { bg: 'bg-rose-50 text-rose-800 border-rose-200', text: 'text-rose-800', border: 'border-rose-300' };
    default:
      return { bg: 'bg-slate-100 text-slate-600 border-slate-200', text: 'text-slate-600', border: 'border-slate-300' };
  }
}

export function getRequestStatusBadgeClass(status: RequestStatus): { bg: string; text: string; dot: string } {
  switch (status) {
    case 'بدون درخواست':
      return { bg: 'bg-slate-100 text-slate-600', text: 'text-slate-600', dot: 'bg-slate-400' };
    case 'در انتظار تایید رئیس برنامه‌ریزی':
      return { bg: 'bg-amber-100 text-amber-800', text: 'text-amber-800', dot: 'bg-amber-500 animate-pulse' };
    case 'تایید رئیس برنامه‌ریزی':
      return { bg: 'bg-sky-100 text-sky-800', text: 'text-sky-800', dot: 'bg-sky-500' };
    case 'تایید مدیر منابع انسانی':
      return { bg: 'bg-violet-100 text-violet-800', text: 'text-violet-800', dot: 'bg-violet-500' };
    case 'تایید نهایی معاون طرح و برنامه‌ریزی نیروی انسانی':
      return { bg: 'bg-emerald-100 text-emerald-800', text: 'text-emerald-800', dot: 'bg-emerald-500' };
    case 'عدم تائید':
      return { bg: 'bg-rose-100 text-rose-800', text: 'text-rose-800', dot: 'bg-rose-600' };
    case 'درخواست حذف از نیاز جذب':
      return { bg: 'bg-orange-100 text-orange-800', text: 'text-orange-800', dot: 'bg-orange-500' };
    case 'در حال اجرای فرایند جذب':
      return { bg: 'bg-indigo-100 text-indigo-800', text: 'text-indigo-800', dot: 'bg-indigo-500 animate-ping' };
    case 'تکمیل جذب':
      return { bg: 'bg-teal-100 text-teal-800', text: 'text-teal-800', dot: 'bg-teal-600' };
    default:
      return { bg: 'bg-slate-100 text-slate-700', text: 'text-slate-700', dot: 'bg-slate-400' };
  }
}

export function getPriorityBadge(priority?: RequestPriority): { label: string; bg: string; text: string } {
  switch (priority) {
    case 'فوری':
      return { label: 'فوری', bg: 'bg-rose-600 text-white', text: 'text-rose-700' };
    case 'عادی':
    default:
      return { label: 'عادی', bg: 'bg-slate-100 text-slate-700', text: 'text-slate-600' };
  }
}

export function getJobGroupingStatusBadge(status: JobGroupingStatus | ''): { bg: string; text: string } {
  switch (status) {
    case 'تایید شده':
      return { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', text: 'text-emerald-700' };
    case 'در دست بررسی':
      return { bg: 'bg-amber-50 text-amber-700 border-amber-200', text: 'text-amber-700' };
    case 'نیازمند بازنگری ساختار':
      return { bg: 'bg-rose-50 text-rose-700 border-rose-200', text: 'text-rose-700' };
    case 'تایید مشروط کارگروه':
      return { bg: 'bg-blue-50 text-blue-700 border-blue-200', text: 'text-blue-700' };
    default:
      return { bg: 'bg-slate-50 text-slate-600 border-slate-200', text: 'text-slate-600' };
  }
}

export const PERSIAN_MONTHS = [
  { code: '01', name: 'فروردین' },
  { code: '02', name: 'اردیبهشت' },
  { code: '03', name: 'خرداد' },
  { code: '04', name: 'تیر' },
  { code: '05', name: 'مرداد' },
  { code: '06', name: 'شهریور' },
  { code: '07', name: 'مهر' },
  { code: '08', name: 'آبان' },
  { code: '09', name: 'آذر' },
  { code: '10', name: 'دی' },
  { code: '11', name: 'بهمن' },
  { code: '12', name: 'اسفند' }
];

export const PERSIAN_YEARS = ['1400', '1401', '1402', '1403', '1404', '1405', '1406'];

export function toEnglishDigits(str: string | undefined | null): string {
  if (!str) return '';
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  let res = String(str);
  persianDigits.forEach((p, idx) => {
    res = res.replaceAll(p, String(idx));
  });
  return res;
}

export function isValidPositionNumber14(raw?: string | null): boolean {
  const digits = toEnglishDigits(raw || '').replace(/\D/g, '');
  return digits.length === 14;
}

export function formatPositionNumber14(raw?: string | number | null): string {
  const digits = toEnglishDigits(raw !== undefined && raw !== null ? String(raw) : '').replace(/\D/g, '');
  if (!digits) return '01101000000001';
  if (digits.length === 14) return digits;
  if (digits.length > 14) return digits.slice(0, 14);
  return '01101000000000'.slice(0, 14 - digits.length) + digits;
}

export function parsePersianDateParts(dateStr?: string): { year: string; month: string; day: string } {
  if (!dateStr) return { year: '1403', month: '04', day: '15' };
  const eng = toEnglishDigits(dateStr);
  const parts = eng.split('/').map(p => p.trim());
  if (parts.length === 3) {
    const y = parts[0].length === 4 ? parts[0] : `14${parts[0].slice(-2)}`;
    const m = parts[1].padStart(2, '0');
    const d = parts[2].padStart(2, '0');
    return { year: y, month: m, day: d };
  }
  return { year: '1403', month: '04', day: '15' };
}

export function formatCompactJalaliDate(raw?: string | null): string {
  if (!raw) return '';
  const eng = toEnglishDigits(String(raw)).trim();
  const digits = eng.replace(/\D/g, '');
  if (/^\d{8}$/.test(digits) && (digits.startsWith('13') || digits.startsWith('14'))) {
    return `${digits.slice(0, 4)}/${digits.slice(4, 6)}/${digits.slice(6, 8)}`;
  }
  return eng;
}

export function formatPersianDateDetailed(dateStr?: string): string {
  if (!dateStr) return '';
  const { year, month, day } = parsePersianDateParts(dateStr);
  const mObj = PERSIAN_MONTHS.find(m => m.code === month);
  if (mObj) {
    return `${toPersianDigits(parseInt(day, 10))} ${mObj.name} ${toPersianDigits(year)}`;
  }
  return toPersianDigits(dateStr);
}

const JALALI_LEAP_REMAINDERS = new Set([1, 5, 9, 13, 17, 22, 26, 30]);

function isJalaliLeapYear(year: number): boolean {
  return JALALI_LEAP_REMAINDERS.has(((year % 33) + 33) % 33);
}

function gregorianToJalali(gy: number, gm: number, gd: number): { year: number; month: number; day: number } {
  const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) +
    gd +
    gdm[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return { year: jy, month: jm, day: jd };
}

function formatJalaliYMD(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
}

function isValidJalaliYMD(y: number, m: number, d: number): boolean {
  if (y < 1250 || y > 1550 || m < 1 || m > 12 || d < 1) return false;
  const maxDay = m <= 6 ? 31 : m <= 11 ? 30 : isJalaliLeapYear(y) ? 30 : 29;
  return d <= maxDay;
}

export function normalizeExcelJalaliDate(raw?: string | number | null): string {
  if (raw === undefined || raw === null) return '';

  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const intVal = Math.trunc(raw);
    if (intVal >= 13000101 && intVal <= 14991230) {
      return normalizeExcelJalaliDate(String(intVal));
    }
    if (intVal >= 19000101 && intVal <= 20991231) {
      return normalizeExcelJalaliDate(String(intVal));
    }
    if (raw > 1000 && raw < 80000) {
      const ms = Date.UTC(1899, 11, 30) + Math.round(raw) * 86400000;
      const dt = new Date(ms);
      const j = gregorianToJalali(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
      return isValidJalaliYMD(j.year, j.month, j.day) ? formatJalaliYMD(j.year, j.month, j.day) : '';
    }
    return '';
  }

  let str = String(raw)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\u061C\u200B\u200D\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u034F\u180E]/g, '')
    .trim();

  if (!str) return '';
  // Strip optional trailing time portion
  str = str.split(/\s+/)[0].trim();

  if (/^\d{8}$/.test(str)) {
    const y = parseInt(str.slice(0, 4), 10);
    const m = parseInt(str.slice(4, 6), 10);
    const d = parseInt(str.slice(6, 8), 10);
    if (y >= 1250 && y <= 1550 && isValidJalaliYMD(y, m, d)) {
      return formatJalaliYMD(y, m, d);
    }
    if (y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const j = gregorianToJalali(y, m, d);
      return isValidJalaliYMD(j.year, j.month, j.day) ? formatJalaliYMD(j.year, j.month, j.day) : '';
    }
    return '';
  }

  const parts = str.split(/[\/\-\.\u2044\u2215\\]/).map(p => p.trim()).filter(Boolean);
  if (parts.length !== 3 || parts.some(p => !/^\d+$/.test(p))) {
    return '';
  }

  let a = parseInt(parts[0], 10);
  const b = parseInt(parts[1], 10);
  let c = parseInt(parts[2], 10);

  // DD/MM/YYYY format
  if (parts[0].length <= 2 && parts[2].length === 4) {
    const tmp = a;
    a = c;
    c = tmp;
  } else if (parts[0].length === 2 && parts[2].length <= 2) {
    // 2-digit Jalali year YY/MM/DD
    a = a <= 15 ? 1400 + a : 1300 + a;
  }

  if (a >= 1900 && a <= 2100 && b >= 1 && b <= 12 && c >= 1 && c <= 31) {
    const j = gregorianToJalali(a, b, c);
    return isValidJalaliYMD(j.year, j.month, j.day) ? formatJalaliYMD(j.year, j.month, j.day) : '';
  }

  if (isValidJalaliYMD(a, b, c)) {
    return formatJalaliYMD(a, b, c);
  }
  return '';
}

/**
 * محاسبه تاریخ بازنشستگی عادی در صنعت نفت:
 * - خانم‌ها: ۵۵ سال تمام (تاریخ تولد + ۵۵ سال)
 * - آقایان جذب‌شده قبل از مهرماه ۱۳۹۳: ۶۰ سال تمام (تاریخ تولد + ۶۰ سال)
 * - آقایان جذب‌شده از مهرماه ۱۳۹۳ به بعد: ۶۵ سال تمام (تاریخ تولد + ۶۵ سال)
 */
export function calculateNormalRetirementDate(
  birthDate?: string | null,
  hireDate?: string | null,
  gender?: 'مرد' | 'زن' | null
): { retirementDate: string; retirementAge: number | null } {
  if (!gender || !birthDate) {
    return { retirementDate: '', retirementAge: null };
  }
  const normBirth = normalizeExcelJalaliDate(birthDate);
  if (!normBirth) {
    return { retirementDate: '', retirementAge: null };
  }
  const [by, bm, bd] = normBirth.split('/').map(n => parseInt(n, 10));

  let retirementAge: number;
  if (gender === 'زن') {
    retirementAge = 55;
  } else {
    const normHire = normalizeExcelJalaliDate(hireDate);
    if (!normHire) {
      return { retirementDate: '', retirementAge: null };
    }
    const [hy, hm] = normHire.split('/').map(n => parseInt(n, 10));
    const isAfterMehr1393 = hy > 1393 || (hy === 1393 && hm >= 7);
    retirementAge = isAfterMehr1393 ? 65 : 60;
  }

  const retYear = by + retirementAge;
  const retDay = bm === 12 && bd === 30 && !isJalaliLeapYear(retYear) ? 29 : bd;
  return {
    retirementDate: formatJalaliYMD(retYear, bm, retDay),
    retirementAge
  };
}

/**
 * تشخیص سمت‌های دارای ماهیت کلیدی بر اساس صراحت فیلد یا معیارهای جایگاه سازمانی
 * (پایه شغلی بالا، سطح سرپرستی/مدیریتی/ویژه، خانواده شغلی مدیریت، طرح جانشینی/نخبگان یا عناوین راهبردی)
 */
export function isKeyNaturePosition(pos: Position): boolean {
  if (typeof pos.isKeyPosition === 'boolean') {
    return pos.isKeyPosition;
  }

  const normalizedGrade = normalizePositionGrade(pos.grade);
  const isHighGrade =
    normalizedGrade === '17' ||
    normalizedGrade === 'A' ||
    normalizedGrade === 'B' ||
    normalizedGrade === 'C' ||
    normalizedGrade === 'D' ||
    normalizedGrade === 'OD';
  const isKeyLevel =
    pos.jobLevelCode === '4' ||
    pos.jobLevelCode === '5' ||
    pos.jobLevelCode === '8' ||
    pos.jobFamilyCode === '10';
  const isSuccessionOrElite =
    pos.recruitmentPlan === 'طرح جانشینی' ||
    pos.recruitmentPlan === 'جذب نخبگان' ||
    Boolean(pos.recruitmentPlans?.some(p => p === 'طرح جانشینی' || p === 'جذب نخبگان'));
  const hasKeyTitle =
    pos.title.includes('رئیس') ||
    pos.title.includes('مدیر') ||
    pos.title.includes('سرپرست') ||
    pos.title.includes('مشاور');

  return isHighGrade || isKeyLevel || isSuccessionOrElite || hasKeyTitle;
}

/**
 * نرمال‌سازی متن و اعداد برای جستجوی غیرحساس به نوع کاراکتر (اعداد فارسی/عربی/انگلیسی، انواع ی/ک/آ/ه/و، نیم‌فاصله و اعراب)
 */
export function normalizeForSearch(text: string | number | undefined | null, collapseZwnj = false): string {
  if (text === undefined || text === null) return '';
  let str = String(text);

  // تبدیل اعداد فارسی و عربی به انگلیسی
  str = str
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

  // یکسان‌سازی حروف فارسی و عربی
  str = str
    .replace(/[\u064A\u0649\u0626\u06CC\u06CE\u06D0\u06D2\u06D3]/g, 'ی') // انواع ی / ي / ى / ئ
    .replace(/[\u0643\u06AA\u06AB\u06AC\u06AD\u06AE\u06A9]/g, 'ک')       // انواع ک / ك
    .replace(/[\u0622\u0623\u0625\u0671\u0672\u0673\u0675]/g, 'ا')       // انواع الف و آ
    .replace(/[\u0629\u06C0\u06C1\u06C2\u06C3]/g, 'ه')                   // انواع ه / ة / ۀ
    .replace(/[\u0624\u06C4-\u06CB]/g, 'و');                             // انواع و / ؤ

  // حذف اعراب، تنوین و کشیده
  str = str.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');

  // مدیریت نیم‌فاصله و کاراکترهای کنترل جهت
  str = str.replace(/[\u061C\u200B\u200D\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u034F\u180E]/g, '');
  str = collapseZwnj ? str.replace(/\u200C/g, '') : str.replace(/\u200C/g, ' ');

  return str.replace(/\s+/g, ' ').trim().toLowerCase();
}

export function matchesNormalizedSearch(target: string | number | undefined | null, query: string): boolean {
  if (!query.trim()) return true;
  if (target === undefined || target === null) return false;

  const targetWithSpace = normalizeForSearch(target, false);
  const queryWithSpace = normalizeForSearch(query, false);
  if (queryWithSpace && targetWithSpace.includes(queryWithSpace)) {
    return true;
  }

  const targetCollapsed = normalizeForSearch(target, true);
  const queryCollapsed = normalizeForSearch(query, true);
  return Boolean(queryCollapsed && targetCollapsed.includes(queryCollapsed));
}

export function normalizePositionNumberDigits(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/[\u200C\u200D\u200E\u200F\uFEFF\s]/g, '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

/**
 * نرمال‌سازی عنوان مقطع تحصیلی برای آمارگیری و فیلترها؛
 * مقدار «آموزشگاه حرفه ای» (در تمام اشکال نگارشی و با/بدون نیم‌فاصله) جزو مقطع «دیپلم» در نظر گرفته می‌شود.
 */
export function normalizeDegreeLevelForStats(value?: string | null): string {
  if (!value) return '';
  const trimmed = String(value).trim();
  if (!trimmed) return '';
  const compact = normalizeForSearch(trimmed, true).replace(/\s+/g, '');
  if (compact.includes('اموزشگاهحرفهای')) {
    return 'دیپلم';
  }
  return trimmed;
}

/**
 * نرمال‌سازی نوع اقماری به برچسب‌های استاندارد «اقماری ۱-۱» و «اقماری ۱-۲».
 */
export function normalizeRotationalType(value?: string | null): 'اقماری ۱-۱' | 'اقماری ۱-۲' | null {
  if (!value) return null;
  const preCleaned = String(value)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\u061C\u200B\u200D\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u034F\u180E]/g, '')
    .replace(/\u200C/g, ' ')
    .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212\uFE63\uFF0D\u00AD]/g, '-')
    .replace(/(\d)\s*\u0640\s*(\d)/g, '$1-$2')
    .replace(/[\u2044\u2215\\]/g, '/');

  const norm = normalizeForSearch(preCleaned, true);
  if (!norm) return null;
  const compact = norm.replace(/\s+/g, '');

  if (
    compact.includes('غیراقماری') ||
    compact.includes('نااقماری') ||
    compact.includes('بدوناقماری') ||
    compact.includes('فاقداقماری') ||
    compact.includes('اقماریندارد')
  ) {
    return null;
  }

  // Handle Excel auto-date strings when «1-1», «1-2», «2-1» are auto-formatted as dates
  if (/^(?:0?1[\s\-/]jan|jan[\s\-/]0?1)(?:[\s\-/]\d{2,4})?$/i.test(norm)) {
    return 'اقماری ۱-۱';
  }
  if (/^(?:0?2[\s\-/]jan|jan[\s\-/]0?2|0?1[\s\-/]feb|feb[\s\-/]0?1)(?:[\s\-/]\d{2,4})?$/i.test(norm)) {
    return 'اقماری ۱-۲';
  }

  const hasRotKeyword = compact.includes('اقماری') || compact.includes('rotational');

  if (hasRotKeyword) {
    if (
      compact.includes('یکبهیک') ||
      compact.includes('یکیبهیکی') ||
      compact.includes('یکیک')
    ) {
      return 'اقماری ۱-۱';
    }
    if (
      compact.includes('یکبهدو') ||
      compact.includes('دوبهیک') ||
      compact.includes('یکبدو') ||
      compact.includes('دوبیک') ||
      compact.includes('یکدو') ||
      compact.includes('دویک')
    ) {
      return 'اقماری ۱-۲';
    }
  }

  const numScan = preCleaned.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, ' ');
  if (hasRotKeyword) {
    if (
      /(?:^|[^\d])(?:1[\s\-/:._،,]+2|2[\s\-/:._،,]+1|1به2|2به1|12|21)(?:$|[^\d])/.test(numScan.replace(/\s*به\s*/g, 'به'))
    ) {
      return 'اقماری ۱-۲';
    }
    if (
      /(?:^|[^\d])(?:1[\s\-/:._،,]+1|1به1|11)(?:$|[^\d])/.test(numScan.replace(/\s*به\s*/g, 'به'))
    ) {
      return 'اقماری ۱-۱';
    }
    if (
      /(?:^|[^\d])(?:14[\s\-/:._،,]+28|28[\s\-/:._،,]+14|7[\s\-/:._،,]+14|14[\s\-/:._،,]+7)(?:$|[^\d])/.test(numScan)
    ) {
      return 'اقماری ۱-۲';
    }
    if (
      /(?:^|[^\d])(?:14[\s\-/:._،,]+14|7[\s\-/:._،,]+7|21[\s\-/:._،,]+21)(?:$|[^\d])/.test(numScan)
    ) {
      return 'اقماری ۱-۱';
    }
    return null;
  }

  const normalizedStandalone = numScan.replace(/\s*به\s*/g, 'به');
  if (/^\s*[\(\[]?(?:1[\s\-/:._،,]+2|2[\s\-/:._،,]+1|1به2|2به1)[\)\]]?\s*$/.test(normalizedStandalone)) {
    return 'اقماری ۱-۲';
  }
  if (/^\s*[\(\[]?(?:1[\s\-/:._،,]+1|1به1)[\)\]]?\s*$/.test(normalizedStandalone)) {
    return 'اقماری ۱-۱';
  }
  return null;
}

const PROVINCE_LOOKUP = (() => {
  const map = new Map<string, string>();
  const register = (alias: string, canonical: string) => {
    const key = normalizeForSearch(alias, true).replace(/\s+/g, '');
    if (key) map.set(key, canonical);
  };
  for (const prv of IRAN_PROVINCES) {
    register(prv, prv);
  }
  register('چهارمحال و بختیاری', 'چهارمحال بختیاری');
  register('چهار محال و بختیاری', 'چهارمحال بختیاری');
  register('چهار محال بختیاری', 'چهارمحال بختیاری');
  register('کهگیلویه و بویراحمد', 'کهگیلویه بویر احمد');
  register('کهگیلویه و بویر احمد', 'کهگیلویه بویر احمد');
  register('کهگیلویه بویراحمد', 'کهگیلویه بویر احمد');
  register('کهکیلویه و بویراحمد', 'کهگیلویه بویر احمد');
  register('کهکیلویه و بویر احمد', 'کهگیلویه بویر احمد');
  register('کهکیلویه بویراحمد', 'کهگیلویه بویر احمد');
  register('کهکیلویه بویر احمد', 'کهگیلویه بویر احمد');
  register('سیستان بلوچستان', 'سیستان و بلوچستان');
  register('اذربایجان شرقی', 'آذربایجان شرقی');
  register('اذربایجان غربی', 'آذربایجان غربی');
  return map;
})();

/**
 * نرمال‌سازی نام استان بر اساس فهرست رسمی استان‌های کشور؛
 * پیشوند «استان » و تفاوت‌های نگارشی/نیم‌فاصله را یکسان‌سازی می‌کند.
 */
export function normalizeIranProvince(value?: string | null): string {
  if (!value) return '';
  const trimmed = String(value).replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  const norm = normalizeForSearch(trimmed, true);
  if (!norm) return '';
  const compact = norm.replace(/\s+/g, '');
  if (
    compact === '-' ||
    compact === '--' ||
    compact === '—' ||
    compact === '–' ||
    compact === 'null' ||
    compact === 'n/a' ||
    compact === 'none' ||
    compact === 'فاقداطلاعات' ||
    compact === 'فاقداطلاعاتلازم' ||
    compact === 'بدوناطلاعات' ||
    compact === 'اطلاعاتیثبتنشده' ||
    compact === 'ثبتنشده' ||
    compact === 'نامشخص'
  ) {
    return '';
  }

  const directMatch = PROVINCE_LOOKUP.get(compact);
  if (directMatch) return directMatch;

  const withoutPrefix = trimmed.replace(/^استان\s+/i, '').trim();
  const withoutPrefixCompact = normalizeForSearch(withoutPrefix, true).replace(/\s+/g, '');
  const prefixMatch = PROVINCE_LOOKUP.get(withoutPrefixCompact);
  if (prefixMatch) return prefixMatch;

  return withoutPrefix || trimmed;
}

/**
 * پاک‌سازی و نرمال‌سازی مقدار ستون «منطقه»؛
 * مقادیر خالی، خط تیره و عبارات بدون اطلاعات را به رشته خالی تبدیل می‌کند.
 */
export function normalizeRegionName(value?: string | null): string {
  if (!value) return '';
  const cleaned = String(value)
    .replace(/€/g, ' - ')
    .replace(/[\u061C\u200B\u200D\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u034F\u180E]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  const compact = normalizeForSearch(cleaned, true).replace(/\s+/g, '');
  if (
    !compact ||
    compact === '-' ||
    compact === '--' ||
    compact === '—' ||
    compact === '–' ||
    compact === 'null' ||
    compact === 'n/a' ||
    compact === 'none' ||
    compact === 'فاقداطلاعات' ||
    compact === 'فاقداطلاعاتلازم' ||
    compact === 'بدوناطلاعات' ||
    compact === 'اطلاعاتیثبتنشده' ||
    compact === 'ثبتنشده' ||
    compact === 'نامشخص'
  ) {
    return '';
  }
  return cleaned;
}

export function extractNumericSearchQuery(query: string | undefined | null): string | null {
  if (!query) return null;
  const cleaned = normalizePositionNumberDigits(query);
  if (!cleaned || !/^\d+$/.test(cleaned)) return null;
  return cleaned;
}

export function getDecisionAuthority(pos: Position): { authority: string; badgeClass: string } {
  const plans = pos.recruitmentPlans && pos.recruitmentPlans.length > 0 
    ? pos.recruitmentPlans 
    : pos.recruitmentPlan 
    ? [pos.recruitmentPlan] 
    : [];

  const ministryPlans = [
    'فراخوان آزمون استخدامی',
    'جذب نیروی قرارداد مدت معین',
    'جذب بند ج',
    'جذب از طریق بند ج',
    'جذب مشمولین بند (ج) ماده 87 برنامه ششم توسعه کشور-تنفیذ شده در برنامه هفتم پیشرفت کشور',
    'جذب نخبگان',
    'طرح نخبگان'
  ];

  for (const plan of plans) {
    if (ministryPlans.some(mp => plan.includes(mp) || mp.includes(plan))) {
      return { 
        authority: 'وزارت نفت', 
        badgeClass: 'bg-amber-100 text-amber-900 border-amber-300 font-bold' 
      };
    }
  }

  const compName = pos.company === 'HQ' ? 'ستاد وزارت نفت' : (COMPANIES[pos.company]?.shortName || 'شرکت');
  return { 
    authority: compName, 
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200' 
  };
}



