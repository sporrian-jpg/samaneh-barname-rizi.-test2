import React, { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { Search, RotateCcw, X, Loader2, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { RECRUITMENT_PLANS, RecruitmentPlan, OIL_JOB_FAMILIES, IRAN_PROVINCES, GenderRequirement, DEGREE_LEVELS, ALTERNATIVE_DEGREE_LEVELS, DEGREE_NO_INFO_LABEL, REQUEST_STATUSES, RequestStatus } from '../types';
import { OIL_REGIONS, POPULAR_OIL_REGIONS } from '../data/regionsData';
import { toPersianDigits, extractNumericSearchQuery } from '../utils/formatters';

export const FilterControls: React.FC = () => {
  const {
    searchQuery,
    setSearchQuery,
    filterOccupancy,
    setFilterOccupancy,
    filterRecruitmentPlan,
    setFilterRecruitmentPlan,
    filterDegree,
    setFilterDegree,
    filterAlternativeDegree,
    setFilterAlternativeDegree,
    filterJobFamily,
    setFilterJobFamily,
    filterRotational,
    setFilterRotational,
    filterProvince,
    setFilterProvince,
    filterRegion,
    setFilterRegion,
    filterGender,
    setFilterGender,
    filterGrade,
    setFilterGrade,
    filterBlockedStatus,
    setFilterBlockedStatus,
    filterRequestStatus,
    setFilterRequestStatus,
    resetHierarchyFilters,
    resetJobClassificationFilters,
    visiblePositions,
    facetCounts
  } = useApp();

  const {
    baseDegreeOptions,
    altDegreeOptions,
    rotationalStats,
    provinceOptions,
    unknownProvinceCount,
    hasScopedRows,
    regionOptions,
    unknownRegionCount,
    requestStatusOptions,
    genderOptions,
    jobFamilyOptions,
    recruitmentPlanOptions
  } = useMemo(() => {
    const scopedRowsExist = facetCounts.hasScopedRows;
    const baseOrder = new Map<string, number>(DEGREE_LEVELS.map((d, idx) => [d, idx]));
    const altOrder = new Map<string, number>(
      (ALTERNATIVE_DEGREE_LEVELS as readonly string[])
        .filter(d => d !== DEGREE_NO_INFO_LABEL)
        .map((d, idx) => [d, idx])
    );

    const sortDegreeOptions = (
      counts: Map<string, number>,
      orderMap: Map<string, number>,
      selectedValue: string,
      fallbackList: readonly string[]
    ): Array<{ value: string; count: number }> => {
      if (!scopedRowsExist) {
        return fallbackList.map(val => ({ value: val, count: 0 }));
      }
      const keys = new Set<string>();
      counts.forEach((count, key) => {
        if (count > 0) keys.add(key);
      });
      if (selectedValue !== 'ALL') {
        keys.add(selectedValue);
      }
      return Array.from(keys)
        .sort((a, b) => {
          if (a === DEGREE_NO_INFO_LABEL && b !== DEGREE_NO_INFO_LABEL) return 1;
          if (b === DEGREE_NO_INFO_LABEL && a !== DEGREE_NO_INFO_LABEL) return -1;
          const idxA = orderMap.get(a);
          const idxB = orderMap.get(b);
          if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
          if (idxA !== undefined) return -1;
          if (idxB !== undefined) return 1;
          return a.localeCompare(b, 'fa');
        })
        .map(value => ({ value, count: counts.get(value) || 0 }));
    };

    const otherRotationalTypes = Array.from(facetCounts.rotational.otherTypes.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fa'))
      .map(([value, count]) => ({ value, count }));

    if (filterRotational.startsWith('TYPE:')) {
      const selectedRot = filterRotational.slice(5);
      if (
        selectedRot !== 'اقماری ۱-۱' &&
        selectedRot !== 'اقماری ۱-۲' &&
        !otherRotationalTypes.some(t => t.value === selectedRot)
      ) {
        otherRotationalTypes.push({ value: selectedRot, count: 0 });
      }
    }

    const sortedProvinceOptions = scopedRowsExist
      ? (() => {
          const keys = new Set<string>();
          facetCounts.province.forEach((count, key) => {
            if (count > 0) keys.add(key);
          });
          if (filterProvince !== 'ALL' && filterProvince !== 'UNKNOWN') {
            keys.add(filterProvince);
          }
          return Array.from(keys)
            .sort((a, b) => {
              const diff = (facetCounts.province.get(b) || 0) - (facetCounts.province.get(a) || 0);
              if (diff !== 0) return diff;
              return a.localeCompare(b, 'fa');
            })
            .map(value => ({ value, count: facetCounts.province.get(value) || 0 }));
        })()
      : IRAN_PROVINCES.map(value => ({ value, count: 0 }));

    const sortedRegionOptions = scopedRowsExist
      ? (() => {
          const map = new Map(facetCounts.region);
          if (filterRegion !== 'ALL' && filterRegion !== 'UNKNOWN' && !map.has(filterRegion)) {
            const label = filterRegion.startsWith('NAME:')
              ? filterRegion.slice(5)
              : filterRegion.startsWith('CODE:')
                ? `کد ${toPersianDigits(filterRegion.slice(5))}`
                : filterRegion;
            map.set(filterRegion, { value: filterRegion, label, count: 0 });
          }
          return Array.from(map.values()).sort((a, b) => {
            const diff = b.count - a.count;
            if (diff !== 0) return diff;
            return a.label.localeCompare(b.label, 'fa');
          });
        })()
      : [];

    const reqOptions = REQUEST_STATUSES.map(status => ({
      value: status,
      count: facetCounts.requestStatus.get(status) || 0
    })).filter(opt => !scopedRowsExist || opt.count > 0 || opt.value === filterRequestStatus);

    const gOptions = (['مرد', 'زن', 'زن یا مرد'] as const).map(g => ({
      value: g,
      count: facetCounts.gender.get(g) || 0
    })).filter(opt => !scopedRowsExist || opt.count > 0 || opt.value === filterGender);

    const knownFamilyCodes = new Set(OIL_JOB_FAMILIES.map(f => f.familyCode));
    const extraFamilies: Array<{ code: string; name: string; count: number }> = [];
    facetCounts.jobFamily.forEach((count, code) => {
      if (!knownFamilyCodes.has(code) && (count > 0 || code === filterJobFamily)) {
        extraFamilies.push({
          code,
          name: `خانواده ${toPersianDigits(code)}`,
          count
        });
      }
    });
    extraFamilies.sort((a, b) => a.code.localeCompare(b.code, 'en'));

    const famOptions = [
      ...OIL_JOB_FAMILIES.map(fam => ({
        code: fam.familyCode,
        name: fam.familyName,
        count: facetCounts.jobFamily.get(fam.familyCode) || 0
      })),
      ...extraFamilies
    ].filter(opt => !scopedRowsExist || opt.count > 0 || opt.code === filterJobFamily);

    const planOptions = RECRUITMENT_PLANS.map(plan => ({
      value: plan,
      count: facetCounts.recruitmentPlan.get(plan) || 0
    })).filter(opt => !scopedRowsExist || opt.count > 0 || opt.value === filterRecruitmentPlan);

    return {
      baseDegreeOptions: sortDegreeOptions(
        facetCounts.degree,
        baseOrder,
        filterDegree,
        [...DEGREE_LEVELS, DEGREE_NO_INFO_LABEL]
      ),
      altDegreeOptions: sortDegreeOptions(
        facetCounts.altDegree,
        altOrder,
        filterAlternativeDegree,
        ALTERNATIVE_DEGREE_LEVELS
      ),
      rotationalStats: {
        yesCount: facetCounts.rotational.yesCount,
        rot11Count: facetCounts.rotational.rot11Count,
        rot12Count: facetCounts.rotational.rot12Count,
        otherYesCount: facetCounts.rotational.otherYesCount,
        noCount: facetCounts.rotational.noCount,
        unknownCount: facetCounts.rotational.unknownCount,
        otherTypes: otherRotationalTypes
      },
      provinceOptions: sortedProvinceOptions,
      unknownProvinceCount: facetCounts.provinceUnknown,
      hasScopedRows: scopedRowsExist,
      regionOptions: sortedRegionOptions,
      unknownRegionCount: facetCounts.regionUnknown,
      requestStatusOptions: reqOptions,
      genderOptions: gOptions,
      jobFamilyOptions: famOptions,
      recruitmentPlanOptions: planOptions
    };
  }, [
    facetCounts,
    filterDegree,
    filterAlternativeDegree,
    filterRotational,
    filterProvince,
    filterRegion,
    filterRequestStatus,
    filterGender,
    filterJobFamily,
    filterRecruitmentPlan
  ]);

  const [inputValue, setInputValue] = useState(searchQuery);
  const [isDebouncing, setIsDebouncing] = useState(false);
  const [isPending, startTransition] = useTransition();
  const debounceTimerRef = useRef<number | null>(null);
  const prevSearchQueryRef = useRef(searchQuery);

  // Sync local input only when searchQuery changes externally (e.g., resetAllData)
  useEffect(() => {
    if (prevSearchQueryRef.current !== searchQuery) {
      prevSearchQueryRef.current = searchQuery;
      if (!isDebouncing && debounceTimerRef.current === null) {
        setInputValue(searchQuery);
      }
    }
  }, [searchQuery, isDebouncing]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const commitSearch = (nextVal: string) => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setIsDebouncing(false);
    startTransition(() => {
      setSearchQuery(nextVal);
    });
  };

  const handleSearchChange = (nextVal: string) => {
    setInputValue(nextVal);
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }

    if (nextVal === searchQuery) {
      setIsDebouncing(false);
      return;
    }

    setIsDebouncing(true);
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      setIsDebouncing(false);
      startTransition(() => {
        setSearchQuery(nextVal);
      });
    }, 220);
  };

  const isSearching = isDebouncing || isPending || inputValue !== searchQuery;
  const hasActiveSearchResult =
    !isSearching && inputValue.trim() !== '' && searchQuery.trim() !== '';

  const isFiltered = 
    inputValue.trim() !== '' ||
    searchQuery.trim() !== '' ||
    filterOccupancy !== 'ALL' ||
    filterBlockedStatus !== 'ALL' ||
    filterRequestStatus !== 'ALL' ||
    filterGrade !== 'ALL' ||
    filterRecruitmentPlan !== 'ALL' ||
    filterDegree !== 'ALL' ||
    filterAlternativeDegree !== 'ALL' ||
    filterJobFamily !== 'ALL' ||
    filterRotational !== 'ALL' ||
    filterProvince !== 'ALL' ||
    filterRegion !== 'ALL' ||
    filterGender !== 'ALL';

  const resetFilters = () => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setIsDebouncing(false);
    setInputValue('');
    startTransition(() => {
      setSearchQuery('');
      setFilterOccupancy('ALL');
      setFilterBlockedStatus('ALL');
      setFilterRequestStatus('ALL');
      setFilterGrade('ALL');
      setFilterRecruitmentPlan('ALL');
      setFilterDegree('ALL');
      setFilterAlternativeDegree('ALL');
      setFilterJobFamily('ALL');
      setFilterRotational('ALL');
      setFilterProvince('ALL');
      setFilterRegion('ALL');
      setFilterGender('ALL');
      resetHierarchyFilters();
      resetJobClassificationFilters();
    });
  };

  return (
    <div className="bg-white rounded-xl p-4 border border-slate-200/90 shadow-sm space-y-3">
      {/* Top search & quick counts */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Search Box + Live Status */}
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative w-full sm:w-72 md:w-80">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              dir={extractNumericSearchQuery(inputValue) ? 'ltr' : 'rtl'}
              value={inputValue}
              onChange={(e) => handleSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  commitSearch(inputValue);
                }
              }}
              placeholder="جستجو بر اساس شماره سمت یا عنوان سمت..."
              spellCheck={false}
              className={`w-full pl-12 pr-8 py-1.5 text-xs text-right bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                isSearching
                  ? 'border-sky-400 focus:ring-sky-500/30 focus:border-sky-600'
                  : hasActiveSearchResult
                  ? 'border-emerald-400 focus:ring-emerald-500/30 focus:border-emerald-600'
                  : 'border-slate-200 focus:ring-emerald-500/30 focus:border-emerald-600'
              }`}
            />
            {isSearching && (
              <Loader2
                className="w-3.5 h-3.5 text-sky-600 animate-spin absolute left-7 top-1/2 -translate-y-1/2"
                aria-label="در حال جستجو"
              />
            )}
            {inputValue && (
              <button
                type="button"
                onClick={() => {
                  setInputValue('');
                  commitSearch('');
                }}
                className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                title="پاک کردن عبارت جستجو"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Search Status Indicator */}
          {isSearching && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-sky-50 text-sky-800 border border-sky-200 animate-pulse">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600" />
              <span>در حال جستجو...</span>
            </span>
          )}
          {hasActiveSearchResult && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 font-vazir-fd">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                جستجو تکمیل شد · {toPersianDigits(visiblePositions.length)} نتیجه
              </span>
            </span>
          )}
        </div>

        {/* Action button if filtered */}
        {isFiltered && (
          <div className="flex items-center justify-end gap-2 text-xs text-slate-500">
            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:text-rose-700 bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>پاکسازی فیلترها</span>
            </button>
          </div>
        )}
      </div>

      {/* Dropdown Filters Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-10 gap-2.5 pt-1 border-t border-slate-100">
        
        {/* Request Status (وضعیت درخواست جذب) */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1 whitespace-nowrap">
            وضعیت درخواست
          </label>
          <select
            value={filterRequestStatus}
            onChange={(e) => setFilterRequestStatus(e.target.value as RequestStatus | 'ALL')}
            className={`w-full py-1.5 px-2.5 text-xs border rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium ${
              filterRequestStatus !== 'ALL' ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-bold' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <option value="ALL">همه وضعیت‌ها</option>
            {requestStatusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {hasScopedRows ? `${opt.value} (${toPersianDigits(opt.count)})` : opt.value}
              </option>
            ))}
          </select>
        </div>

        {/* Blocked by Org Structure (بلوکه ساختار سازمانی) */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            بلوکه ساختار سازمانی
          </label>
          <select
            value={filterBlockedStatus}
            onChange={(e) => setFilterBlockedStatus(e.target.value as 'ALL' | 'BLOCKED' | 'UNBLOCKED')}
            className={`w-full py-1.5 px-2.5 text-xs border rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium ${
              filterBlockedStatus !== 'ALL' ? 'bg-rose-50 border-rose-300 text-rose-900 font-bold' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <option value="ALL">همه وضعیت‌ها</option>
            <option value="BLOCKED">
              {hasScopedRows ? `فقط بلوکه ساختار (${toPersianDigits(facetCounts.blocked.blocked)})` : 'فقط بلوکه ساختار'}
            </option>
            <option value="UNBLOCKED">
              {hasScopedRows ? `فقط غیربلوکه (مجاز) (${toPersianDigits(facetCounts.blocked.unblocked)})` : 'فقط غیربلوکه (مجاز)'}
            </option>
          </select>
        </div>

        {/* Gender Requirement (جنسیت مجاز) */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            جنسیت مجاز
          </label>
          <select
            value={filterGender}
            onChange={(e) => setFilterGender(e.target.value as GenderRequirement | 'ALL')}
            className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
          >
            <option value="ALL">همه جنسیت‌ها</option>
            {genderOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {hasScopedRows ? `${opt.value} (${toPersianDigits(opt.count)})` : opt.value}
              </option>
            ))}
          </select>
        </div>

        {/* Job Family */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            خانواده شغلی
          </label>
          <select
            value={filterJobFamily}
            onChange={(e) => setFilterJobFamily(e.target.value)}
            className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
          >
            <option value="ALL">همه خانواده‌ها</option>
            {jobFamilyOptions.map((fam) => (
              <option key={fam.code} value={fam.code}>
                {hasScopedRows
                  ? `کد ${toPersianDigits(fam.code)} - ${fam.name} (${toPersianDigits(fam.count)})`
                  : `کد ${fam.code} - ${fam.name}`}
              </option>
            ))}
          </select>
        </div>

        {/* Recruitment Plan */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            برنامه جذب
          </label>
          <select
            value={filterRecruitmentPlan}
            onChange={(e) => setFilterRecruitmentPlan(e.target.value as RecruitmentPlan | 'ALL')}
            className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500"
          >
            <option value="ALL">همه برنامه‌ها</option>
            {recruitmentPlanOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {hasScopedRows ? `${opt.value} (${toPersianDigits(opt.count)})` : opt.value}
              </option>
            ))}
          </select>
        </div>

        {/* Base Degree Level (مقطع تحصیلی مبنا) */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1 whitespace-nowrap">
            مقطع تحصیلی مبنا
          </label>
          <select
            value={filterDegree}
            onChange={(e) => setFilterDegree(e.target.value)}
            className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
          >
            <option value="ALL">همه مقاطع مبنا</option>
            {baseDegreeOptions.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.count > 0 ? `${opt.value} (${toPersianDigits(opt.count)})` : opt.value}
              </option>
            ))}
          </select>
        </div>

        {/* Alternative Degree Level (مقطع تحصیلی جایگزین) */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1 whitespace-nowrap">
            مقطع تحصیلی جایگزین
          </label>
          <select
            value={filterAlternativeDegree}
            onChange={(e) => setFilterAlternativeDegree(e.target.value)}
            className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
          >
            <option value="ALL">همه مقاطع جایگزین</option>
            {altDegreeOptions.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.count > 0 ? `${opt.value} (${toPersianDigits(opt.count)})` : opt.value}
              </option>
            ))}
          </select>
        </div>

        {/* Rotational (نوع اقماری) */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            نوع اقماری
          </label>
          <select
            value={filterRotational}
            onChange={(e) => setFilterRotational(e.target.value)}
            className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500"
          >
            <option value="ALL">همه شرایط</option>
            <option value="TYPE:اقماری ۱-۱">
              {`اقماری ۱-۱ (${toPersianDigits(rotationalStats.rot11Count)})`}
            </option>
            <option value="TYPE:اقماری ۱-۲">
              {`اقماری ۱-۲ (${toPersianDigits(rotationalStats.rot12Count)})`}
            </option>
            {(rotationalStats.otherYesCount > 0 || filterRotational === 'YES') && (
              <option value="YES">
                {`همه اقماری‌ها (${toPersianDigits(rotationalStats.yesCount)})`}
              </option>
            )}
            {rotationalStats.otherTypes.map(opt => (
              <option key={`rot-${opt.value}`} value={`TYPE:${opt.value}`}>
                {`${opt.value} (${toPersianDigits(opt.count)})`}
              </option>
            ))}
            <option value="NO">
              {`غیر اقماری (${toPersianDigits(rotationalStats.noCount)})`}
            </option>
            {(rotationalStats.unknownCount > 0 || filterRotational === 'UNKNOWN') && (
              <option value="UNKNOWN">
                {`فاقد اطلاعات (${toPersianDigits(rotationalStats.unknownCount)})`}
              </option>
            )}
          </select>
        </div>

        {/* Province (استان) */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            استان خدمت
          </label>
          <select
            value={filterProvince}
            onChange={(e) => setFilterProvince(e.target.value)}
            className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500"
          >
            <option value="ALL">همه استان‌ها</option>
            {provinceOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.count > 0 ? `${opt.value} (${toPersianDigits(opt.count)})` : opt.value}
              </option>
            ))}
            {(unknownProvinceCount > 0 || filterProvince === 'UNKNOWN') && (
              <option value="UNKNOWN">
                {`فاقد اطلاعات (${toPersianDigits(unknownProvinceCount)})`}
              </option>
            )}
          </select>
        </div>

        {/* Region (منطقه از فایل mantagheh.json) */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            منطقه خدمت
          </label>
          <select
            value={filterRegion}
            onChange={(e) => setFilterRegion(e.target.value)}
            className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium truncate"
          >
            <option value="ALL">همه مناطق</option>
            {hasScopedRows ? (
              <>
                {regionOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {`${opt.label} (${toPersianDigits(opt.count)})`}
                  </option>
                ))}
                {(unknownRegionCount > 0 || filterRegion === 'UNKNOWN') && (
                  <option value="UNKNOWN">
                    {`فاقد اطلاعات (${toPersianDigits(unknownRegionCount)})`}
                  </option>
                )}
              </>
            ) : (
              <>
                <optgroup label="مناطق پرکاربرد صنعت نفت">
                  {POPULAR_OIL_REGIONS.map((reg) => (
                    <option key={`pop-${reg.code}-${reg.name}`} value={reg.code}>
                      {reg.name} ({reg.code})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="سایر مناطق بر اساس فایل سامانه">
                  {OIL_REGIONS.filter(r => !POPULAR_OIL_REGIONS.some(p => p.code === r.code && p.name === r.name)).slice(0, 150).map((reg) => (
                    <option key={`oth-${reg.code}-${reg.name}`} value={reg.code}>
                      {reg.name} ({reg.code})
                    </option>
                  ))}
                </optgroup>
              </>
            )}
          </select>
        </div>

      </div>
    </div>
  );
};
