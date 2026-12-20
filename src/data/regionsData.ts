import rawRegions from '../../mantagheh.json';
import { OilRegion } from '../types';
import { normalizeForSearch, normalizeRegionName, toEnglishDigits } from '../utils/formatters';

export interface RawRegionItem {
  'کد منطقه'?: string;
  'منطقه'?: string;
}

// Clean and deduplicate regions list
const cleanedList: OilRegion[] = (rawRegions as RawRegionItem[])
  .map(item => {
    const code = (item['کد منطقه'] || '').trim();
    let name = (item['منطقه'] || '').replace(/€/g, ' - ').replace(/\s+/g, ' ').trim();
    return { code, name };
  })
  .filter(item => item.code && item.name);

// Map of unique key "code - name" and lookup maps
export const OIL_REGIONS: OilRegion[] = cleanedList;

// Quick lookup maps
export const REGION_BY_CODE = new Map<string, OilRegion[]>();
OIL_REGIONS.forEach(r => {
  const existing = REGION_BY_CODE.get(r.code) || [];
  existing.push(r);
  REGION_BY_CODE.set(r.code, existing);
});

const REGION_BY_NORM_NAME = new Map<string, OilRegion>();

// Top / Common Petroleum Hubs in Iran for quick access
export const POPULAR_OIL_REGIONS = [
  { code: '862', name: 'عسلویه' },
  { code: '220', name: 'شهرستان عسلویه' },
  { code: '611', name: 'جزیره خارک' },
  { code: '603', name: 'بندرخارک' },
  { code: '401', name: 'اهواز' },
  { code: '402', name: 'آبادان' },
  { code: '404', name: 'بندرماهشهر' },
  { code: '454', name: 'ماهشهر' },
  { code: '101', name: 'تهران' },
  { code: '601', name: 'بندرعباس' },
  { code: '627', name: 'تازیان پالایشگاه بندرعباس' },
  { code: '251', name: 'گچساران' },
  { code: '413', name: 'آغاجاری' },
  { code: '409', name: 'مسجدسلیمان' },
  { code: '435', name: 'دارخوین' },
  { code: '459', name: 'میدان نفتی آزادگان' },
  { code: '400', name: 'یادآوران' },
  { code: '398', name: 'پالایشگاه خانگیران' },
  { code: '341', name: 'مشهد' },
  { code: '501', name: 'شیراز' },
  { code: '466', name: 'بیدبلند' },
  { code: '234', name: 'شهرستان کنگان' },
  { code: '237', name: 'شهربندرسیراف / تاسیسات بندرسیراف' }
];

// Register popular hubs first so exact name collisions prefer major oil regions
for (const reg of POPULAR_OIL_REGIONS) {
  const key = normalizeForSearch(reg.name, true).replace(/\s+/g, '');
  if (key && !REGION_BY_NORM_NAME.has(key)) {
    REGION_BY_NORM_NAME.set(key, reg);
  }
}
for (const reg of OIL_REGIONS) {
  const key = normalizeForSearch(reg.name, true).replace(/\s+/g, '');
  if (key && !REGION_BY_NORM_NAME.has(key)) {
    REGION_BY_NORM_NAME.set(key, reg);
  }
}

export function resolveRegionFromExcel(
  rawRegion: string,
  rawRegionCode?: string
): { code: string; name: string } {
  const cleanedCodeInput = rawRegionCode
    ? toEnglishDigits(rawRegionCode).replace(/[^\dA-Za-z]/g, '').trim()
    : '';
  const cleanedNameInput = normalizeRegionName(rawRegion);

  if (!cleanedNameInput && !cleanedCodeInput) {
    return { code: '', name: '' };
  }

  let code = cleanedCodeInput;
  let name = cleanedNameInput;

  // Handle combined formats like "862 - عسلویه", "عسلویه (862)", "862 عسلویه"
  if (name && !code) {
    const normalizedDigitsName = toEnglishDigits(name);
    const codePrefixMatch = normalizedDigitsName.match(/^(\d{1,5})\s*[-–—/:|]\s*(.+)$/);
    const codeParenSuffixMatch = normalizedDigitsName.match(/^(.+?)\s*\((\d{1,5})\)\s*$/);
    const codeParenPrefixMatch = normalizedDigitsName.match(/^\((\d{1,5})\)\s*(.+)$/);

    if (codePrefixMatch) {
      code = codePrefixMatch[1];
      name = normalizeRegionName(codePrefixMatch[2]);
    } else if (codeParenSuffixMatch) {
      name = normalizeRegionName(codeParenSuffixMatch[1]);
      code = codeParenSuffixMatch[2];
    } else if (codeParenPrefixMatch) {
      code = codeParenPrefixMatch[1];
      name = normalizeRegionName(codeParenPrefixMatch[2]);
    } else if (/^\d{1,5}$/.test(normalizedDigitsName.trim())) {
      code = normalizedDigitsName.trim();
      name = '';
    }
  }

  // If we have a numeric code, pad to 3 digits when looking up in mantagheh.json
  const lookupCode = code && /^\d+$/.test(code) ? code.padStart(3, '0') : code;
  const codeCandidates = lookupCode ? (REGION_BY_CODE.get(lookupCode) || REGION_BY_CODE.get(code) || []) : [];

  if (name) {
    const nameKey = normalizeForSearch(name, true).replace(/\s+/g, '');
    const withoutPrefix = name.replace(/^منطقه\s+/, '').trim();
    const withoutPrefixKey = normalizeForSearch(withoutPrefix, true).replace(/\s+/g, '');

    if (codeCandidates.length > 0) {
      const exactCandidate = codeCandidates.find(c => {
        const cKey = normalizeForSearch(c.name, true).replace(/\s+/g, '');
        return cKey === nameKey || (withoutPrefixKey && cKey === withoutPrefixKey);
      });
      if (exactCandidate) {
        return { code: exactCandidate.code, name: exactCandidate.name };
      }
      return { code: codeCandidates[0].code, name };
    }

    const exactByName =
      REGION_BY_NORM_NAME.get(nameKey) ||
      (withoutPrefixKey ? REGION_BY_NORM_NAME.get(withoutPrefixKey) : undefined);
    if (exactByName) {
      return { code: code || exactByName.code, name: exactByName.name };
    }

    return { code, name };
  }

  // Code only (no region name in cell)
  if (codeCandidates.length === 1) {
    return { code: codeCandidates[0].code, name: codeCandidates[0].name };
  }
  return { code: lookupCode || code, name: '' };
}

export function findRegion(codeOrName: string): OilRegion | undefined {
  if (!codeOrName) return undefined;
  const q = codeOrName.trim();
  return (
    OIL_REGIONS.find(r => r.code === q) ||
    OIL_REGIONS.find(r => r.name === q) ||
    OIL_REGIONS.find(r => r.name.includes(q))
  );
}

// شهرهای پرکاربرد و قطب‌های اصلی صنعت نفت
export const PRIORITY_SERVICE_CITIES: string[] = [
  'تهران',
  'اهواز',
  'آبادان',
  'ماهشهر',
  'بندرماهشهر',
  'بندر امام خمینی',
  'عسلویه',
  'کنگان',
  'جزیره خارک',
  'بوشهر',
  'بندرعباس',
  'اصفهان',
  'شیراز',
  'تبریز',
  'مشهد',
  'کرمانشاه',
  'اراک',
  'شازند',
  'گچساران',
  'آغاجاری',
  'مسجدسلیمان',
  'امیدیه',
  'بهبهان',
  'خرمشهر',
  'دزفول',
  'ایلام',
  'دهلران',
  'سرخس',
  'جزیره لاوان',
  'جزیره سیری',
  'قشم',
  'کرج',
  'قم',
  'رشت',
  'ساری',
  'کرمان',
  'یزد',
  'همدان',
  'زاهدان',
  'چابهار',
  'اردبیل',
  'قزوین',
  'زنجان',
  'سنندج',
  'خرم‌آباد',
  'یاسوج',
  'شهرکرد',
  'گرگان',
  'سمنان',
  'ارومیه',
  'بجنورد',
  'بیرجند'
];

// فهرست کامل و یکتای شهرها و مناطق محل خدمت برگرفته از سامانه وزارت نفت (mantagheh.json)
export const OIL_SERVICE_CITIES: string[] = (() => {
  const seen = new Set<string>(PRIORITY_SERVICE_CITIES);
  const additional: string[] = [];

  for (const reg of OIL_REGIONS) {
    const cleaned = reg.name
      .replace(/^شهرستان\s+/, '')
      .replace(/\s+مرکزی$/, '')
      .replace(/\s*-\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      additional.push(cleaned);
    }

    if (reg.name && !seen.has(reg.name)) {
      seen.add(reg.name);
      additional.push(reg.name);
    }
  }

  additional.sort((a, b) => a.localeCompare(b, 'fa'));
  return [...PRIORITY_SERVICE_CITIES, ...additional];
})();

