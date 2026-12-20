import * as XLSX from 'xlsx';
import { CompanyCode } from '../types';
import { normalizeForSearch } from './formatters';
import {
  ExcelParseProgress,
  ImportedFacilityStatsMap,
  ParsedExcelImportResult,
  parseExcelBuffer
} from './excelParserCore';
import type { ExcelWorkerResponse } from '../workers/excelImport.worker';

export type {
  ExcelParseProgress,
  ImportedFacilityStatsMap,
  ParsedExcelImportResult
};

export function makeFacilityStatsKey(
  company: CompanyCode,
  provinceOrMapId: string,
  facilityName: string
): string {
  return `${company}::${normalizeForSearch(provinceOrMapId, true)}::${normalizeForSearch(
    facilityName,
    true
  )}`;
}

const POSITION_TEMPLATE_HEADERS = [
  'شماره سمت',
  'عنوان سمت',
  'پایه سمت سازمانی',
  'کد خانواده شغلی',
  'کد زیرخانواده شغلی',
  'کد سطح',
  'کد گروه بندی',
  'نام شرکت',
  'کد مدیریت/شرکت فرعی',
  'مدیریت/شرکت فرعی',
  'کد سازمان',
  'سازمان',
  'کد سازمان فرعی',
  'سازمان فرعی',
  'اداره/ واحد',
  'جنسیت',
  'مقطع تحصیلی مبنا و جایگزین',
  'نوع اقماری',
  'نوع نوبت کاری',
  'استان',
  'کد منطقه',
  'منطقه',
  'نام',
  'نام خانوادگی',
  'شماره پرسنلی',
  'پایه شخصی',
  'نوع استخدام',
  'سطح تحصیلات شاغل',
  'رشته/گرایش شاغل',
  'تاریخ تولد',
  'تاریخ استخدام'
];

export async function parseExcelWorkbook(
  file: File,
  options?: {
    scopedCompany?: CompanyCode;
    onProgress?: (progress: ExcelParseProgress) => void;
  }
): Promise<ParsedExcelImportResult> {
  const buffer = await file.arrayBuffer();

  if (typeof Worker !== 'undefined') {
    return new Promise<ParsedExcelImportResult>((resolve, reject) => {
      let worker: Worker;
      try {
        worker = new Worker(
          new URL('../workers/excelImport.worker.ts', import.meta.url),
          { type: 'module' }
        );
      } catch {
        // Fallback to main thread if worker instantiation fails
        try {
          resolve(
            parseExcelBuffer(buffer, file.name, {
              scopedCompany: options?.scopedCompany,
              onProgress: options?.onProgress
            })
          );
        } catch (err) {
          reject(err);
        }
        return;
      }

      worker.onmessage = (event: MessageEvent<ExcelWorkerResponse>) => {
        const msg = event.data;
        if (msg.type === 'progress') {
          options?.onProgress?.(msg.progress);
        } else if (msg.type === 'done') {
          worker.terminate();
          resolve(msg.result);
        } else if (msg.type === 'error') {
          worker.terminate();
          reject(new Error(msg.message));
        }
      };

      worker.onerror = () => {
        worker.terminate();
        // Fallback if worker fails to load/execute
        try {
          resolve(
            parseExcelBuffer(buffer, file.name, {
              scopedCompany: options?.scopedCompany,
              onProgress: options?.onProgress
            })
          );
        } catch (err) {
          reject(err);
        }
      };

      worker.postMessage(
        {
          buffer,
          fileName: file.name,
          scopedCompany: options?.scopedCompany
        },
        [buffer]
      );
    });
  }

  return parseExcelBuffer(buffer, file.name, {
    scopedCompany: options?.scopedCompany,
    onProgress: options?.onProgress
  });
}

export function downloadExcelTemplate() {
  const wb = XLSX.utils.book_new();

  const positionsSheet = XLSX.utils.aoa_to_sheet([POSITION_TEMPLATE_HEADERS]);
  positionsSheet['!cols'] = POSITION_TEMPLATE_HEADERS.map(() => ({ wch: 28 }));
  XLSX.utils.book_append_sheet(wb, positionsSheet, 'سمت‌ها و شاغلین');

  const guideRows = [
    ['ستون', 'توضیح'],
    ['شماره سمت', 'شماره سمت از این ستون خوانده می‌شود.'],
    ['عنوان سمت', 'عنوان سمت از این ستون خوانده می‌شود.'],
    ['پایه سمت سازمانی', 'پایه سمت سازمانی از این ستون خوانده می‌شود (02 تا 17، A تا D معادل 21 تا 24، و OD معادل 99).'],
    ['کد خانواده شغلی', 'کد دو رقمی خانواده شغلی از این ستون خوانده می‌شود (مانند 10، 18، 22، 38).'],
    ['کد زیرخانواده شغلی', 'کد دو رقمی زیرخانواده شغلی از این ستون خوانده می‌شود (مانند 12، 14، 22).'],
    ['کد سطح', 'سطح شغلی سمت از این ستون (یا ستون «سطح») خوانده می‌شود (مانند 0 تا 5، 8 یا 9).'],
    ['کد گروه بندی', 'کد کامل گروهبندی شغلی سمت دقیقاً از این ستون خوانده می‌شود (در صورت خالی بودن، از ترکیب خانواده/زیرخانواده/سطح محاسبه می‌شود).'],
    ['نام شرکت', 'نام شرکت یا ستاد وزارت نفت (یا کد 0 تا 5) از این ستون خوانده می‌شود.'],
    ['کد مدیریت/شرکت فرعی', 'کد مدیریت/شرکت فرعی (در صورت وجود در فایل) در کنار نام مدیریت/شرکت فرعی نمایش داده می‌شود.'],
    ['مدیریت/شرکت فرعی', 'مدیریت/شرکت فرعی (سطح ۲) برای تمامی شرکت‌ها و ستاد وزارت نفت از این ستون خوانده می‌شود.'],
    ['کد سازمان', 'کد سازمان (در صورت وجود در فایل) در کنار نام سازمان در سطح ۳ نمایش داده می‌شود.'],
    ['سازمان', 'سازمان (سطح ۳) از این ستون خوانده می‌شود.'],
    ['کد سازمان فرعی', 'کد سازمان فرعی (در صورت وجود در فایل) در کنار نام سازمان فرعی در سطح ۴ نمایش داده می‌شود.'],
    ['سازمان فرعی', 'سازمان فرعی (سطح ۴) از این ستون خوانده می‌شود.'],
    ['اداره/ واحد', 'اداره/ واحد (سطح ۵) از این ستون خوانده می‌شود (سرستون‌های معادل مانند «اداره» و «لایه پنجم» نیز پشتیبانی می‌شوند).'],
    ['جنسیت', 'جنسیت شاغل (زن یا مرد). هر ردیف دارای مقدار زن/مرد به‌عنوان «دارای شاغل» و هر ردیف بدون مقدار جنسیت به‌عنوان «بلاتصدی» ثبت می‌شود.'],
    ['مقطع تحصیلی مبنا و جایگزین', 'شرایط تحصیلی احراز سمت دقیقاً مطابق فایل اکسل (شامل «زیر دیپلم» برای ابتدایی/راهنمایی/متوسطه/بیسواد و کمتر از دیپلم، دیپلم، کاردانی، کارشناسی، کارشناسی ارشد، دکتری، «دکترای غیر پزشکی»، «دکترای درمان»، «دکترای تخصصی درمان» و «فاقد اطلاعات»). ستون‌های مجزا نیز پشتیبانی می‌شوند.'],
    ['نوع اقماری', 'شامل «اقماری ۱-۱»، «اقماری ۱-۲» و سایر موارد (از جمله سلول‌های خالی این ستون) تحت عنوان «غیر اقماری» ثبت می‌شوند.'],
    ['نوع نوبت کاری', 'برای سمت‌های دارای شرایط نوبتکاری، نوع/الگوی نوبتکاری از این ستون خوانده می‌شود (سلول‌های خالی یا روزکار به‌عنوان غیرنوبتکار ثبت می‌شوند).'],
    ['استان', 'استان محل خدمت سمت (مانند خوزستان، بوشهر، تهران، فارس و ...). در صورت خالی بودن سلول، «فاقد اطلاعات» ثبت می‌شود.'],
    ['کد منطقه', 'کد منطقه محل خدمت (در صورت وجود در فایل اکسل) در کنار نام منطقه ثبت می‌شود.'],
    ['منطقه', 'نام منطقه محل خدمت سمت (مانند عسلویه، اهواز، تهران، جزیره خارک و ...). در صورت خالی بودن سلول، «فاقد اطلاعات» ثبت می‌شود.'],
    ['نام', 'نام شاغل فعلی سمت (برای سمت‌های دارای شاغل).'],
    ['نام خانوادگی', 'نام خانوادگی شاغل فعلی سمت (برای سمت‌های دارای شاغل).'],
    ['شماره پرسنلی', 'شماره پرسنلی شاغل فعلی سمت (برای سمت‌های دارای شاغل).'],
    ['پایه شخصی', 'پایه شخصی شاغل فعلی سمت (برای سمت‌های دارای شاغل؛ شامل 02 تا 17، A تا D معادل 21 تا 24، و OD معادل 99).'],
    ['نوع استخدام', 'رابطه استخدامی / نوع استخدام شاغل فعلی سمت (برای سمت‌های دارای شاغل؛ مانند رسمی، پیمانی، کارگر (رسمی)، قرارداد مدت موقت، قرارداد مدت معین و پیمانکاری).'],
    ['سطح تحصیلات شاغل', 'سطح / مقطع / آخرین مدرک تحصیلی شاغل فعلی سمت (برای سمت‌های دارای شاغل؛ مستقل از مقطع تحصیلی مبنا و جایگزین سمت).'],
    ['رشته/گرایش شاغل', 'رشته و گرایش تحصیلی شاغل فعلی سمت (برای سمت‌های دارای شاغل). سرستون‌های معادل مانند «رشته و گرایش شاغل» و «رشته»/«گرایش» مجزا نیز پشتیبانی می‌شوند.'],
    ['تاریخ تولد', 'تاریخ تولد شاغل (شمسی یا میلادی). برای محاسبه تاریخ بازنشستگی عادی استفاده می‌شود (بانوان: +۵۵ سال، آقایان: +۶۰ یا +۶۵ سال).'],
    ['تاریخ استخدام', 'تاریخ استخدام شاغل (شمسی یا میلادی). برای آقایان جذب‌شده از مهرماه ۱۳۹۳ به بعد سن بازنشستگی ۶۵ سال و قبل از آن ۶۰ سال محاسبه می‌شود.'],
    ['سایر ستون‌ها', 'سایر ستون‌های موجود در فایل اکسل در زمان بارگذاری نادیده گرفته می‌شوند.']
  ];
  const guideSheet = XLSX.utils.aoa_to_sheet(guideRows);
  guideSheet['!cols'] = [{ wch: 24 }, { wch: 75 }];
  XLSX.utils.book_append_sheet(wb, guideSheet, 'راهنمای تکمیل');

  XLSX.writeFile(wb, 'mop_real_data_template.xlsx');
}
