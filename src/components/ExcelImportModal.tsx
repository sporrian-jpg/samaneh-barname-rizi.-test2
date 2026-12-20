import React, { useRef, useState } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertTriangle,
  Database,
  Trash2,
  RotateCcw,
  Info
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { COMPANIES, CompanyCode, MISSING_DATA_LABEL } from '../types';
import { formatPositionGrade, normalizeRotationalType, toPersianDigits } from '../utils/formatters';
import {
  downloadExcelTemplate,
  ExcelParseProgress,
  parseExcelWorkbook,
  ParsedExcelImportResult
} from '../utils/excelData';

export const ExcelImportModal: React.FC = () => {
  const {
    isImportModalOpen,
    setIsImportModalOpen,
    isUsingRealData,
    positions,
    currentUser,
    importRealData,
    clearToEmptyRealMode,
    resetAllData
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [parsedResult, setParsedResult] = useState<ParsedExcelImportResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [parseProgress, setParseProgress] = useState<ExcelParseProgress | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [confirmClearEmpty, setConfirmClearEmpty] = useState(false);
  const [confirmResetSample, setConfirmResetSample] = useState(false);

  if (!isImportModalOpen) return null;

  const isCompanyScoped = currentUser.role === 'manager' && Boolean(currentUser.company);
  const scopedCompany = isCompanyScoped ? currentUser.company : undefined;

  const handleClose = () => {
    setIsImportModalOpen(false);
    setConfirmClearEmpty(false);
    setConfirmResetSample(false);
  };

  const processFile = async (file: File) => {
    setIsParsing(true);
    setParseProgress({ phase: 'reading', percent: 5 });
    setParseError(null);
    setParsedResult(null);
    setSelectedFileName(file.name);
    setConfirmClearEmpty(false);
    setConfirmResetSample(false);

    try {
      const result = await parseExcelWorkbook(file, {
        scopedCompany,
        onProgress: (progress) => setParseProgress(progress)
      });
      if (result.positions.length === 0 && result.pastRetirements.length === 0 && result.facilityStatsCount === 0) {
        setParseError('هیچ ردیف معتبری در فایل اکسل یافت نشد. لطفاً ساختار ستون‌ها را مطابق فایل الگوی استاندارد بررسی کنید.');
      } else {
        setParsedResult(result);
      }
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'خطا در خواندن فایل اکسل. لطفاً فرمت فایل را بررسی کنید.'
      );
    } finally {
      setIsParsing(false);
      setParseProgress(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleConfirmImport = () => {
    if (!parsedResult) return;
    importRealData({
      positions: parsedResult.positions,
      pastRetirements: parsedResult.pastRetirements,
      facilityStats: parsedResult.facilityStats,
      mode: importMode,
      scopedCompany
    });
    setParsedResult(null);
    setSelectedFileName('');
    handleClose();
  };

  const companyBreakdown = parsedResult
    ? (['HQ', 'NIOC', 'NIORDC', 'NIGC', 'NPC', 'INDEP'] as CompanyCode[])
        .map(code => ({
          code,
          name: COMPANIES[code].shortName,
          count: parsedResult.positions.filter(p => p.company === code).length
        }))
        .filter(item => item.count > 0)
    : [];

  const rotationalBreakdown = parsedResult
    ? parsedResult.positions.reduce(
        (acc, p) => {
          if (p.isRotational === true) {
            const canonical = normalizeRotationalType(p.rotationalSchedule);
            if (canonical === 'اقماری ۱-۱') acc.rot11 += 1;
            else if (canonical === 'اقماری ۱-۲') acc.rot12 += 1;
            else {
              const rawLabel = (p.rotationalSchedule || 'اقماری').trim();
              acc.other.set(rawLabel, (acc.other.get(rawLabel) || 0) + 1);
            }
          } else if (p.isRotational === false) {
            acc.nonRot += 1;
          } else {
            acc.unknown += 1;
          }
          return acc;
        },
        { rot11: 0, rot12: 0, nonRot: 0, unknown: 0, other: new Map<string, number>() }
      )
    : null;

  const provinceBreakdown = parsedResult
    ? (() => {
        const counts = new Map<string, number>();
        let missing = 0;
        for (const p of parsedResult.positions) {
          if (p.province) {
            counts.set(p.province, (counts.get(p.province) || 0) + 1);
          } else {
            missing += 1;
          }
        }
        return {
          items: Array.from(counts.entries()).sort(
            (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fa')
          ),
          missing
        };
      })()
    : null;

  const regionBreakdown = parsedResult
    ? (() => {
        const counts = new Map<string, number>();
        let missing = 0;
        for (const p of parsedResult.positions) {
          const label = p.regionName || (p.regionCode ? `کد ${toPersianDigits(p.regionCode)}` : '');
          if (label) {
            counts.set(label, (counts.get(label) || 0) + 1);
          } else {
            missing += 1;
          }
        }
        return {
          items: Array.from(counts.entries()).sort(
            (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fa')
          ),
          missing
        };
      })()
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full text-right overflow-hidden my-6">
        {/* Header */}
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-sm">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs text-emerald-400 font-semibold">
                ورود داده‌های واقعی سازمان و نیروی انسانی
              </span>
              <h3 className="text-base sm:text-lg font-bold text-white">
                بارگذاری اطلاعات از طریق فایل اکسل
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
          {/* Status & Zero-Assumption Notice */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 flex items-start gap-3">
            <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div className="space-y-1 text-slate-700 leading-relaxed">
              <div className="font-bold text-emerald-950 flex items-center gap-2 flex-wrap">
                <span>اصل عدم ساخت داده فرضی در داده‌های واقعی</span>
                <span className={`text-[10px] px-2 py-0.5 rounded border font-semibold ${
                  isUsingRealData
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-amber-100 text-amber-900 border-amber-300'
                }`}>
                  {isUsingRealData
                    ? `حالت فعلی: داده‌های واقعی (${toPersianDigits(positions.length)} سمت)`
                    : `حالت فعلی: داده‌های نمونه آزمایشی (${toPersianDigits(positions.length)} سمت)`}
                </span>
              </div>
              <p className="text-[11px]">
                هر ستون یا کاربرگی که در فایل اکسل خالی باشد، بدون تولید اطلاعات فرضی در کل سامانه با عبارت{' '}
                <strong className="text-rose-700">«{MISSING_DATA_LABEL}»</strong> نمایش داده می‌شود.
                {isCompanyScoped && scopedCompany && (
                  <span className="block mt-1 font-semibold text-sky-900">
                    دسترسی شما محدود به {COMPANIES[scopedCompany].name} است؛ تنها ردیف‌های مرتبط با این شرکت بارگذاری می‌شوند.
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Step 1: Download Template */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="font-bold text-slate-900 text-xs">
                ۱. دریافت فایل الگوی استاندارد اکسل
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                شامل ستون‌های «شماره سمت»، «عنوان سمت»، «پایه سمت سازمانی»، «کد خانواده شغلی»، «کد زیرخانواده شغلی»، «سطح» (یا «کد سطح»)، «کد گروه بندی»، «جنسیت»، «نام»، «نام خانوادگی»، «شماره پرسنلی»، «پایه شخصی»، «نوع استخدام»، «سطح تحصیلات شاغل»، «رشته/گرایش شاغل»، «تاریخ تولد»، «تاریخ استخدام»، «مقطع تحصیلی مبنا و جایگزین»، «نوع اقماری»، «نوع نوبت کاری»، «استان»، «منطقه» و ۵ سطح سازمانی («نام شرکت»، «کد مدیریت/شرکت فرعی»، «مدیریت/شرکت فرعی»، «کد سازمان»، «سازمان»، «کد سازمان فرعی»، «سازمان فرعی» و «اداره/ واحد») به همراه راهنمای تکمیل.
              </p>
            </div>
            <button
              type="button"
              onClick={downloadExcelTemplate}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors shrink-0 cursor-pointer shadow-xs"
            >
              <Download className="w-4 h-4 text-amber-400" />
              <span>دانلود قالب استاندارد اکسل</span>
            </button>
          </div>

          {/* Step 2: Upload Dropzone */}
          <div className="space-y-2">
            <div className="font-bold text-slate-900 text-xs">
              ۲. انتخاب یا رها کردن فایل اکسل تکمیل‌شده (.xlsx / .xls / .csv / .tsv)
            </div>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer ${
                isDragging
                  ? 'border-emerald-500 bg-emerald-50/70'
                  : 'border-slate-300 bg-slate-50/50 hover:border-emerald-400 hover:bg-emerald-50/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.tsv"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center mb-2.5">
                <Upload className="w-6 h-6" />
              </div>
              <div className="font-bold text-slate-800 text-xs">
                {isParsing
                  ? parseProgress?.phase === 'extracting' && parseProgress.totalRows
                    ? `در حال استخراج سمت‌ها (${toPersianDigits(parseProgress.processedRows || 0)} از ${toPersianDigits(parseProgress.totalRows)})...`
                    : parseProgress?.phase === 'scanning'
                    ? 'در حال شناسایی ستون‌های سمت و ۵ سطح سازمانی (شرکت، مدیریت/شرکت فرعی، سازمان، سازمان فرعی و اداره)...'
                    : 'در حال خواندن فایل در پس‌زمینه...'
                  : selectedFileName
                  ? `فایل انتخاب‌شده: ${selectedFileName}`
                  : 'برای انتخاب فایل اکسل کلیک کنید یا فایل را اینجا رها کنید'}
              </div>
              {isParsing && parseProgress ? (
                <div className="mt-2.5 max-w-xs mx-auto space-y-1">
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 transition-all duration-150"
                      style={{ width: `${parseProgress.percent}%` }}
                    />
                  </div>
                  <div className="text-[10px] text-emerald-700 font-bold font-vazir-fd">
                    {toPersianDigits(parseProgress.percent)}٪
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  ستون‌های «شماره سمت»، «عنوان سمت»، «پایه سمت سازمانی»، «کد خانواده شغلی»، «کد زیرخانواده شغلی»، «کد سطح»، «جنسیت» (برای تشخیص وضعیت تصدی)، «مقطع تحصیلی مبنا و جایگزین» و ۵ سطح سازمانی در پس‌زمینه خوانده می‌شوند و سایر ستون‌های فایل نادیده گرفته می‌شوند.
                </p>
              )}
            </div>
          </div>

          {/* Parse Error */}
          {parseError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-rose-800 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs font-medium leading-relaxed">{parseError}</div>
            </div>
          )}

          {/* Step 3: Parsed Preview */}
          {parsedResult && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 shadow-xs">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 flex-wrap">
                <div className="flex items-center gap-2 font-bold text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>پیش‌نمایش اطلاعات استخراج‌شده از فایل</span>
                </div>
                <span className="text-[11px] text-slate-500 font-vazir-fd">
                  کاربرگ‌های شناسایی‌شده: {parsedResult.detectedSheets.join('، ')}
                </span>
              </div>

              {/* Metrics Summary */}
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] text-emerald-800 font-semibold">سمت‌های خوانده‌شده از فایل اکسل</div>
                  <div className="text-base font-vazir-fd font-bold text-emerald-950 mt-0.5">
                    {toPersianDigits(parsedResult.positions.length)} سمت
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-vazir-fd">
                  <span className="px-2 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 font-bold">
                    بلاتصدی: {toPersianDigits(parsedResult.positions.filter(p => p.occupancyStatus === 'بلاتصدی').length)}
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-white border border-rose-200 text-rose-800 font-bold">
                    دارای شاغل: {toPersianDigits(parsedResult.positions.filter(p => p.occupancyStatus === 'دارای شاغل').length)}
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-800 font-bold">
                    دارای مقطع مبنا: {toPersianDigits(parsedResult.positions.filter(p => Boolean(p.degreeLevel && p.degreeLevel !== 'فاقد اطلاعات')).length)}
                  </span>
                </div>
              </div>

              {/* Sample Preview Table */}
              {parsedResult.positions.length > 0 && (
                <div className="rounded-xl border border-slate-200 overflow-x-auto">
                  <table className="w-full text-right text-[11px] border-collapse">
                    <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-2.5 font-bold w-10 text-center">ردیف</th>
                        <th className="py-2 px-2.5 font-bold w-32">شماره سمت</th>
                        <th className="py-2 px-2.5 font-bold">عنوان سمت</th>
                        <th className="py-2 px-2.5 font-bold w-20 text-center">پایه سمت</th>
                        <th className="py-2 px-2.5 font-bold w-24 text-center">کد خانواده</th>
                        <th className="py-2 px-2.5 font-bold w-28 text-center">کد زیرخانواده</th>
                        <th className="py-2 px-2.5 font-bold w-16 text-center">سطح</th>
                        <th className="py-2 px-2.5 font-bold w-24 text-center">کد گروه بندی</th>
                        <th className="py-2 px-2.5 font-bold min-w-[120px]">شرکت / ستاد</th>
                        <th className="py-2 px-2.5 font-bold min-w-[140px]">مدیریت/شرکت فرعی</th>
                        <th className="py-2 px-2.5 font-bold min-w-[120px]">سازمان</th>
                        <th className="py-2 px-2.5 font-bold min-w-[120px]">سازمان فرعی</th>
                        <th className="py-2 px-2.5 font-bold min-w-[120px]">اداره/ واحد</th>
                        <th className="py-2 px-2.5 font-bold w-20 text-center">جنسیت</th>
                        <th className="py-2 px-2.5 font-bold w-24 text-center">وضعیت تصدی</th>
                        <th className="py-2 px-2.5 font-bold min-w-[96px] text-center">مقطع مبنا</th>
                        <th className="py-2 px-2.5 font-bold min-w-[104px] text-center">مقطع جایگزین</th>
                        <th className="py-2 px-2.5 font-bold min-w-[110px] text-center">نوع اقماری</th>
                        <th className="py-2 px-2.5 font-bold min-w-[115px] text-center">نوع نوبت کاری</th>
                        <th className="py-2 px-2.5 font-bold min-w-[100px] text-center">استان</th>
                        <th className="py-2 px-2.5 font-bold min-w-[110px] text-center">منطقه</th>
                        <th className="py-2 px-2.5 font-bold min-w-[90px] text-center">نام</th>
                        <th className="py-2 px-2.5 font-bold min-w-[110px] text-center">نام خانوادگی</th>
                        <th className="py-2 px-2.5 font-bold min-w-[100px] text-center">شماره پرسنلی</th>
                        <th className="py-2 px-2.5 font-bold min-w-[85px] text-center">پایه شخصی</th>
                        <th className="py-2 px-2.5 font-bold min-w-[110px] text-center">نوع استخدام</th>
                        <th className="py-2 px-2.5 font-bold min-w-[110px] text-center">سطح تحصیلات شاغل</th>
                        <th className="py-2 px-2.5 font-bold min-w-[130px] text-center">رشته/گرایش شاغل</th>
                        <th className="py-2 px-2.5 font-bold min-w-[95px] text-center">تاریخ تولد</th>
                        <th className="py-2 px-2.5 font-bold min-w-[95px] text-center">تاریخ استخدام</th>
                        <th className="py-2 px-2.5 font-bold min-w-[100px] text-center">تاریخ بازنشستگی</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedResult.positions.slice(0, 5).map((pos, i) => (
                        <tr key={pos.id} className="bg-white">
                          <td className="py-1.5 px-2.5 text-center text-slate-500 font-vazir-fd">
                            {toPersianDigits(i + 1)}
                          </td>
                          <td className="py-1.5 px-2.5 font-vazir-fd font-semibold text-slate-800 whitespace-nowrap">
                            {pos.positionNumber ? toPersianDigits(pos.positionNumber) : MISSING_DATA_LABEL}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-800 font-medium">
                            {pos.title || MISSING_DATA_LABEL}
                          </td>
                          <td className="py-1.5 px-2.5 text-center font-vazir-fd font-semibold text-slate-700 whitespace-nowrap">
                            {formatPositionGrade(pos.grade)}
                          </td>
                          <td className="py-1.5 px-2.5 text-center font-vazir-fd font-semibold text-slate-700 whitespace-nowrap" title={pos.jobFamilyName || undefined}>
                            {pos.jobFamilyCode ? toPersianDigits(pos.jobFamilyCode) : MISSING_DATA_LABEL}
                          </td>
                          <td className="py-1.5 px-2.5 text-center font-vazir-fd font-semibold text-slate-700 whitespace-nowrap" title={pos.jobSubFamilyName || undefined}>
                            {pos.jobSubFamilyCode ? toPersianDigits(pos.jobSubFamilyCode) : MISSING_DATA_LABEL}
                          </td>
                          <td className="py-1.5 px-2.5 text-center font-vazir-fd font-semibold text-slate-700 whitespace-nowrap">
                            {pos.jobLevelCode ? toPersianDigits(pos.jobLevelCode) : MISSING_DATA_LABEL}
                          </td>
                          <td className="py-1.5 px-2.5 text-center font-vazir-fd font-semibold text-amber-800 whitespace-nowrap">
                            {pos.jobFullCode ? toPersianDigits(pos.jobFullCode) : MISSING_DATA_LABEL}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-700 font-medium whitespace-nowrap">
                            {pos.companyName || MISSING_DATA_LABEL}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-700 font-medium">
                            {pos.management
                              ? `${pos.managementCode ? `کد ${toPersianDigits(pos.managementCode)} — ` : ''}${pos.management}`
                              : pos.managementCode
                              ? `کد ${toPersianDigits(pos.managementCode)}`
                              : MISSING_DATA_LABEL}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-700 font-medium">
                            {pos.organization
                              ? `${pos.organizationCode ? `کد ${toPersianDigits(pos.organizationCode)} — ` : ''}${pos.organization}`
                              : pos.organizationCode
                              ? `کد ${toPersianDigits(pos.organizationCode)}`
                              : MISSING_DATA_LABEL}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-700 font-medium">
                            {pos.subOrganization
                              ? `${pos.subOrganizationCode ? `کد ${toPersianDigits(pos.subOrganizationCode)} — ` : ''}${pos.subOrganization}`
                              : pos.subOrganizationCode
                              ? `کد ${toPersianDigits(pos.subOrganizationCode)}`
                              : MISSING_DATA_LABEL}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-700 font-medium">
                            {pos.layer5 || MISSING_DATA_LABEL}
                          </td>
                          <td className="py-1.5 px-2.5 text-center text-slate-700 font-medium whitespace-nowrap">
                            {pos.occupantGender || MISSING_DATA_LABEL}
                          </td>
                          <td className="py-1.5 px-2.5 text-center font-bold whitespace-nowrap">
                            {pos.occupancyStatus === 'دارای شاغل' ? (
                              <span className="text-rose-700">دارای شاغل</span>
                            ) : pos.occupancyStatus === 'بلاتصدی' ? (
                              <span className="text-emerald-700">بلاتصدی</span>
                            ) : (
                              <span className="text-slate-400 font-medium">{MISSING_DATA_LABEL}</span>
                            )}
                          </td>
                          <td className="py-1.5 px-2.5 text-center text-slate-700 font-medium whitespace-nowrap">
                            {pos.degreeLevel || <span className="text-slate-400">{MISSING_DATA_LABEL}</span>}
                          </td>
                          <td className="py-1.5 px-2.5 text-center text-slate-700 font-medium whitespace-nowrap">
                            {pos.alternativeDegreeLevel || <span className="text-slate-400">{MISSING_DATA_LABEL}</span>}
                          </td>
                          <td className="py-1.5 px-2.5 text-center text-slate-700 font-medium whitespace-nowrap">
                            {pos.isRotational === true ? (
                              <span className="text-blue-800 font-semibold">
                                {pos.rotationalSchedule || 'اقماری'}
                              </span>
                            ) : pos.isRotational === false ? (
                              <span className="text-slate-600">غیر اقماری</span>
                            ) : (
                              <span className="text-slate-400">{MISSING_DATA_LABEL}</span>
                            )}
                          </td>
                          <td className="py-1.5 px-2.5 text-center text-slate-700 font-medium whitespace-nowrap font-vazir-fd">
                            {pos.isShiftWork === true ? (
                              <span className="text-amber-800 font-semibold">
                                {pos.shiftPattern ? toPersianDigits(pos.shiftPattern) : 'نوبتکار'}
                              </span>
                            ) : pos.isShiftWork === false ? (
                              <span className="text-slate-600">روزکار اداری</span>
                            ) : (
                              <span className="text-slate-400">{MISSING_DATA_LABEL}</span>
                            )}
                          </td>
                          <td className="py-1.5 px-2.5 text-center text-slate-700 font-medium whitespace-nowrap">
                            {pos.province || <span className="text-slate-400">{MISSING_DATA_LABEL}</span>}
                          </td>
                          <td className="py-1.5 px-2.5 text-center text-slate-700 font-medium whitespace-nowrap">
                            {pos.regionName
                              ? `${pos.regionName}${pos.regionCode ? ` (${toPersianDigits(pos.regionCode)})` : ''}`
                              : pos.regionCode
                                ? `کد ${toPersianDigits(pos.regionCode)}`
                                : <span className="text-slate-400">{MISSING_DATA_LABEL}</span>}
                          </td>
                          <td className="py-1.5 px-2.5 text-center text-slate-700 font-medium whitespace-nowrap">
                            {pos.occupancyStatus === 'دارای شاغل'
                              ? (pos.occupantFirstName || <span className="text-slate-400">{MISSING_DATA_LABEL}</span>)
                              : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="py-1.5 px-2.5 text-center text-slate-700 font-medium whitespace-nowrap">
                            {pos.occupancyStatus === 'دارای شاغل'
                              ? (pos.occupantLastName || <span className="text-slate-400">{MISSING_DATA_LABEL}</span>)
                              : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="py-1.5 px-2.5 text-center font-vazir-fd text-slate-700 font-medium whitespace-nowrap">
                            {pos.occupancyStatus === 'دارای شاغل'
                              ? (pos.occupantPersonnelCode ? toPersianDigits(pos.occupantPersonnelCode) : <span className="text-slate-400">{MISSING_DATA_LABEL}</span>)
                              : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="py-1.5 px-2.5 text-center font-vazir-fd text-slate-700 font-medium whitespace-nowrap">
                            {pos.occupancyStatus === 'دارای شاغل'
                              ? (pos.occupantPersonalGrade ? formatPositionGrade(pos.occupantPersonalGrade) : <span className="text-slate-400">{MISSING_DATA_LABEL}</span>)
                              : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="py-1.5 px-2.5 text-center text-slate-700 font-medium whitespace-nowrap">
                            {pos.occupancyStatus === 'دارای شاغل'
                              ? (pos.employmentType || <span className="text-slate-400">{MISSING_DATA_LABEL}</span>)
                              : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="py-1.5 px-2.5 text-center text-slate-700 font-medium whitespace-nowrap">
                            {pos.occupancyStatus === 'دارای شاغل'
                              ? (pos.occupantDegreeLevel || <span className="text-slate-400">{MISSING_DATA_LABEL}</span>)
                              : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="py-1.5 px-2.5 text-center text-slate-700 font-medium whitespace-nowrap">
                            {pos.occupancyStatus === 'دارای شاغل'
                              ? (pos.occupantFieldOfStudy || <span className="text-slate-400">{MISSING_DATA_LABEL}</span>)
                              : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="py-1.5 px-2.5 text-center font-vazir-fd text-slate-700 font-medium whitespace-nowrap">
                            {pos.occupancyStatus === 'دارای شاغل'
                              ? (pos.occupantBirthDate ? toPersianDigits(pos.occupantBirthDate) : <span className="text-slate-400">{MISSING_DATA_LABEL}</span>)
                              : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="py-1.5 px-2.5 text-center font-vazir-fd text-slate-700 font-medium whitespace-nowrap">
                            {pos.occupancyStatus === 'دارای شاغل'
                              ? (pos.occupantHireDate ? toPersianDigits(pos.occupantHireDate) : <span className="text-slate-400">{MISSING_DATA_LABEL}</span>)
                              : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="py-1.5 px-2.5 text-center font-vazir-fd text-amber-800 font-semibold whitespace-nowrap">
                            {pos.occupancyStatus === 'دارای شاغل'
                              ? (pos.occupantRetirementDate ? toPersianDigits(pos.occupantRetirementDate) : <span className="text-slate-400 font-normal">{MISSING_DATA_LABEL}</span>)
                              : <span className="text-slate-300">—</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {parsedResult.positions.length > 5 && (
                    <div className="bg-slate-50 px-3 py-1.5 text-[10px] text-slate-500 border-t border-slate-100 font-vazir-fd">
                      ... و {toPersianDigits(parsedResult.positions.length - 5)} سمت دیگر
                    </div>
                  )}
                </div>
              )}

              {/* Company Breakdown */}
              {companyBreakdown.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-slate-600 ml-1">تفکیک شرکت:</span>
                  {companyBreakdown.map(c => (
                    <span
                      key={c.code}
                      className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-800 font-vazir-fd font-medium"
                    >
                      {c.name}: {toPersianDigits(c.count)}
                    </span>
                  ))}
                </div>
              )}

              {/* Rotational Breakdown */}
              {rotationalBreakdown && parsedResult.positions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-slate-600 ml-1">تفکیک نوع اقماری:</span>
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-900 font-vazir-fd font-medium">
                    اقماری ۱-۱: {toPersianDigits(rotationalBreakdown.rot11)}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-900 font-vazir-fd font-medium">
                    اقماری ۱-۲: {toPersianDigits(rotationalBreakdown.rot12)}
                  </span>
                  {Array.from(rotationalBreakdown.other.entries()).map(([label, cnt]) => (
                    <span
                      key={`rot-prev-${label}`}
                      className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 font-vazir-fd font-medium"
                    >
                      {label}: {toPersianDigits(cnt)}
                    </span>
                  ))}
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-800 font-vazir-fd font-medium">
                    غیر اقماری: {toPersianDigits(rotationalBreakdown.nonRot)}
                  </span>
                  {rotationalBreakdown.unknown > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-slate-500 font-vazir-fd font-medium">
                      {MISSING_DATA_LABEL}: {toPersianDigits(rotationalBreakdown.unknown)}
                    </span>
                  )}
                </div>
              )}

              {/* Province Breakdown */}
              {provinceBreakdown && (provinceBreakdown.items.length > 0 || provinceBreakdown.missing > 0) && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-slate-600 ml-1">تفکیک استان:</span>
                  {provinceBreakdown.items.slice(0, 12).map(([prv, cnt]) => (
                    <span
                      key={`prv-prev-${prv}`}
                      className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-900 font-vazir-fd font-medium"
                    >
                      {prv}: {toPersianDigits(cnt)}
                    </span>
                  ))}
                  {provinceBreakdown.items.length > 12 && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-600 font-vazir-fd">
                      و {toPersianDigits(provinceBreakdown.items.length - 12)} استان دیگر
                    </span>
                  )}
                  {provinceBreakdown.missing > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-slate-500 font-vazir-fd font-medium">
                      {MISSING_DATA_LABEL}: {toPersianDigits(provinceBreakdown.missing)}
                    </span>
                  )}
                </div>
              )}

              {/* Region Breakdown */}
              {regionBreakdown && (regionBreakdown.items.length > 0 || regionBreakdown.missing > 0) && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-slate-600 ml-1">تفکیک منطقه:</span>
                  {regionBreakdown.items.slice(0, 12).map(([reg, cnt]) => (
                    <span
                      key={`reg-prev-${reg}`}
                      className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-900 font-vazir-fd font-medium"
                    >
                      {reg}: {toPersianDigits(cnt)}
                    </span>
                  ))}
                  {regionBreakdown.items.length > 12 && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-600 font-vazir-fd">
                      و {toPersianDigits(regionBreakdown.items.length - 12)} منطقه دیگر
                    </span>
                  )}
                  {regionBreakdown.missing > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-slate-500 font-vazir-fd font-medium">
                      {MISSING_DATA_LABEL}: {toPersianDigits(regionBreakdown.missing)}
                    </span>
                  )}
                </div>
              )}

              {/* Missing fields summary */}
              {parsedResult.missingFieldsSummary.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-1.5">
                  <div className="font-bold text-amber-950 text-[11px]">
                    فیلدهای بدون مقدار در فایل بارگذاری‌شده (نمایش با عبارت «{MISSING_DATA_LABEL}»):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {parsedResult.missingFieldsSummary.map(item => (
                      <span
                        key={item.fieldLabel}
                        className="text-[10px] px-2 py-0.5 rounded bg-white border border-amber-200 text-amber-900 font-vazir-fd"
                      >
                        {item.fieldLabel}: {toPersianDigits(item.missingCount)} ردیف خالی
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Warnings */}
              {parsedResult.warnings.length > 0 && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 space-y-1 max-h-28 overflow-y-auto">
                  <div className="font-bold text-rose-900 text-[11px]">
                    هشدارهای خواندن ردیف‌ها ({toPersianDigits(parsedResult.warnings.length)} مورد):
                  </div>
                  {parsedResult.warnings.slice(0, 10).map((w, i) => (
                    <div key={i} className="text-[10px] text-rose-700 font-vazir-fd">
                      • {w}
                    </div>
                  ))}
                  {parsedResult.warnings.length > 10 && (
                    <div className="text-[10px] text-rose-600 font-vazir-fd">
                      ... و {toPersianDigits(parsedResult.warnings.length - 10)} هشدار دیگر
                    </div>
                  )}
                </div>
              )}

              {/* Import Mode */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="font-bold text-slate-800 text-[11px]">نحوه اعمال اطلاعات در سامانه:</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label
                    className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2.5 ${
                      importMode === 'replace'
                        ? 'border-emerald-500 bg-emerald-50/70'
                        : 'border-slate-200 bg-slate-50 hover:bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                      className="mt-0.5 text-emerald-600"
                    />
                    <div>
                      <div className="font-bold text-slate-900 text-xs">جایگزینی کامل با داده‌های واقعی</div>
                      <div className="text-[10px] text-slate-600 mt-0.5">
                        {isCompanyScoped
                          ? 'داده‌های شرکت شما با محتوای فایل اکسل جایگزین می‌شود.'
                          : 'کل داده‌های نمونه قبلی پاک شده و فقط داده‌های فایل اکسل فعال می‌شود.'}
                      </div>
                    </div>
                  </label>

                  <label
                    className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2.5 ${
                      importMode === 'merge'
                        ? 'border-emerald-500 bg-emerald-50/70'
                        : 'border-slate-200 bg-slate-50 hover:bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'merge'}
                      onChange={() => setImportMode('merge')}
                      className="mt-0.5 text-emerald-600"
                    />
                    <div>
                      <div className="font-bold text-slate-900 text-xs">افزودن و به‌روزرسانی بر اساس شماره سمت</div>
                      <div className="text-[10px] text-slate-600 mt-0.5">
                        ردیف‌های جدید اضافه و سمت‌های هم‌شماره به‌روزرسانی می‌شوند.
                      </div>
                    </div>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Quick Dataset Reset / Empty Mode Utilities */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-[11px] text-slate-600">
              <Database className="w-4 h-4 text-slate-500 shrink-0" />
              <span>مدیریت وضعیت پایگاه داده فعلی سامانه:</span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {!confirmClearEmpty ? (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmClearEmpty(true);
                    setConfirmResetSample(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>پاکسازی داده‌های فرضی (شروع خالی)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    clearToEmptyRealMode();
                    handleClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-rose-600 text-white hover:bg-rose-700 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>تایید پاکسازی کامل و شروع خالی</span>
                </button>
              )}

              {isUsingRealData && (
                !confirmResetSample ? (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmResetSample(true);
                      setConfirmClearEmpty(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>بازگشت به داده‌های نمونه اولیه</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      resetAllData();
                      handleClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-amber-600 text-white hover:bg-amber-700 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>تایید بازگشت به داده‌های نمونه</span>
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-xl transition-colors cursor-pointer"
          >
            انصراف و بستن
          </button>

          <button
            type="button"
            disabled={!parsedResult || isParsing}
            onClick={handleConfirmImport}
            className="inline-flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold transition-colors shadow-sm cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>ثبت و بارگذاری در سامانه</span>
          </button>
        </div>
      </div>
    </div>
  );
};
