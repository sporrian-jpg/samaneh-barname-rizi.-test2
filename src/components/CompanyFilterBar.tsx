import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Network, RotateCcw, Building2, Briefcase, Tag, ChevronDown, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CompanyCode, COMPANIES, OIL_JOB_FAMILIES, OIL_POSITION_GRADES, getLevelLabel, JOB_LEVELS, POST_TYPES, OccupancyStatus } from '../types';
import { toPersianDigits, normalizePositionGrade, formatPositionGradeOptionLabel, comparePositionGrades } from '../utils/formatters';
import { 
  getManagementOptionsForCompany,
  getOrganizationOptionsForManagement, 
  getSubOrganizationOptionsForOrg, 
  getLayer5ForSubOrg 
} from '../data/organizationHierarchy';

export const CompanyFilterBar: React.FC = () => {
  const {
    currentUser,
    facetCounts,
    organizationHierarchy,
    selectedCompanyTab,
    setSelectedCompanyTab,
    filterManagement,
    setFilterManagement,
    filterOrganization,
    setFilterOrganization,
    filterSubOrganization,
    setFilterSubOrganization,
    filterLayer5,
    setFilterLayer5,
    resetHierarchyFilters,
    filterJobFamily,
    setFilterJobFamily,
    filterJobSubFamily,
    setFilterJobSubFamily,
    filterJobLevel,
    setFilterJobLevel,
    resetJobClassificationFilters,
    filterOccupancy,
    setFilterOccupancy,
    filterGrade,
    setFilterGrade,
    filterPostTypes,
    setFilterPostTypes,
    togglePostTypeFilter,
    resetPostTypeFilters
  } = useApp();

  const isManager = currentUser.role === 'manager' && !!currentUser.company;
  const effectiveCompany: CompanyCode | 'ALL' = isManager ? currentUser.company! : selectedCompanyTab;

  const companiesList: { code: CompanyCode; orgCode: string; name: string }[] = [
    { code: 'HQ', orgCode: '0', name: 'ستاد وزارت نفت' },
    { code: 'NIOC', orgCode: '1', name: 'شرکت ملی نفت ایران' },
    { code: 'NIORDC', orgCode: '2', name: 'شرکت ملی پالایش و پخش فرآورده‌های نفتی ایران' },
    { code: 'NIGC', orgCode: '3', name: 'شرکت ملی گاز ایران' },
    { code: 'NPC', orgCode: '4', name: 'شرکت ملی صنایع پتروشیمی' },
    { code: 'INDEP', orgCode: '5', name: 'واحدهای مستقل وابسته به وزارت نفت' },
  ];

  // ================= 1. Company Hierarchy (5 levels) =================
  // Cross-filtered with all non-hierarchy filters via facetCounts;
  // when no non-hierarchy filter is active, includes full organizationHierarchy with live counts.
  const sortNamedOptions = (items: { name: string; code?: string; count: number }[]) =>
    items.sort((a, b) => {
      if (a.code && b.code) {
        const numA = Number(a.code);
        const numB = Number(b.code);
        if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
          return numA - numB;
        }
        const cmp = a.code.localeCompare(b.code, 'en', { numeric: true });
        if (cmp !== 0) return cmp;
      } else if (a.code && !b.code) {
        return -1;
      } else if (!a.code && b.code) {
        return 1;
      }
      return a.name.localeCompare(b.name, 'fa');
    });

  const visibleCompanies = useMemo(() => {
    if (!facetCounts.hasNonHierarchyFilter) {
      return companiesList.map(comp => ({
        ...comp,
        count: facetCounts.company.get(comp.code) || 0
      }));
    }
    return companiesList
      .map(comp => ({
        ...comp,
        count: facetCounts.company.get(comp.code) || 0
      }))
      .filter(comp => comp.count > 0 || comp.code === selectedCompanyTab);
  }, [facetCounts.hasNonHierarchyFilter, facetCounts.company, selectedCompanyTab]);

  const managements = useMemo(() => {
    const byName = new Map<string, { name: string; code?: string; count: number }>();

    if (!facetCounts.hasNonHierarchyFilter) {
      const targetCompanies: CompanyCode[] = effectiveCompany !== 'ALL'
        ? [effectiveCompany]
        : (Object.keys(organizationHierarchy) as CompanyCode[]);

      for (const code of targetCompanies) {
        const options = getManagementOptionsForCompany(code, organizationHierarchy);
        for (const opt of options) {
          const name = (opt.name || '').trim();
          if (!name) continue;
          const mgtCode = (opt.code || '').trim() || undefined;
          const existing = byName.get(name);
          if (!existing) {
            byName.set(name, { name, code: mgtCode, count: facetCounts.management.get(name)?.count || 0 });
          } else if (!existing.code && mgtCode) {
            existing.code = mgtCode;
          }
        }
      }
    }

    facetCounts.management.forEach((opt, name) => {
      const existing = byName.get(name);
      if (!existing) {
        byName.set(name, { name, code: opt.code, count: opt.count });
      } else {
        existing.count = opt.count;
        if (!existing.code && opt.code) existing.code = opt.code;
      }
    });

    if (filterManagement !== 'ALL' && !byName.has(filterManagement)) {
      byName.set(filterManagement, { name: filterManagement, count: 0 });
    }

    return sortNamedOptions(Array.from(byName.values()));
  }, [effectiveCompany, organizationHierarchy, facetCounts.hasNonHierarchyFilter, facetCounts.management, filterManagement]);

  // Organizations list (Level 3)
  const organizations = useMemo(() => {
    if (filterManagement === 'ALL') return [];

    const byName = new Map<string, { name: string; code?: string; count: number }>();

    if (!facetCounts.hasNonHierarchyFilter) {
      const targetCompanies: CompanyCode[] = effectiveCompany !== 'ALL'
        ? [effectiveCompany]
        : (Object.keys(organizationHierarchy) as CompanyCode[]);

      for (const comp of targetCompanies) {
        const options = getOrganizationOptionsForManagement(comp, filterManagement, organizationHierarchy);
        for (const opt of options) {
          const name = (opt.name || '').trim();
          if (!name) continue;
          const orgCode = (opt.code || '').trim() || undefined;
          const existing = byName.get(name);
          if (!existing) {
            byName.set(name, { name, code: orgCode, count: facetCounts.organization.get(name)?.count || 0 });
          } else if (!existing.code && orgCode) {
            existing.code = orgCode;
          }
        }
      }
    }

    facetCounts.organization.forEach((opt, name) => {
      const existing = byName.get(name);
      if (!existing) {
        byName.set(name, { name, code: opt.code, count: opt.count });
      } else {
        existing.count = opt.count;
        if (!existing.code && opt.code) existing.code = opt.code;
      }
    });

    if (filterOrganization !== 'ALL' && !byName.has(filterOrganization)) {
      byName.set(filterOrganization, { name: filterOrganization, count: 0 });
    }

    return sortNamedOptions(Array.from(byName.values()));
  }, [effectiveCompany, filterManagement, organizationHierarchy, facetCounts.hasNonHierarchyFilter, facetCounts.organization, filterOrganization]);

  // Sub-Organizations list (Level 4)
  const subOrganizations = useMemo(() => {
    if (filterOrganization === 'ALL') return [];

    const byName = new Map<string, { name: string; code?: string; count: number }>();

    if (!facetCounts.hasNonHierarchyFilter) {
      const targetCompanies: CompanyCode[] = effectiveCompany !== 'ALL'
        ? [effectiveCompany]
        : (Object.keys(organizationHierarchy) as CompanyCode[]);

      for (const comp of targetCompanies) {
        const options = getSubOrganizationOptionsForOrg(comp, filterManagement, filterOrganization, organizationHierarchy);
        for (const opt of options) {
          const name = (opt.name || '').trim();
          if (!name) continue;
          const subCode = (opt.code || '').trim() || undefined;
          const existing = byName.get(name);
          if (!existing) {
            byName.set(name, { name, code: subCode, count: facetCounts.subOrganization.get(name)?.count || 0 });
          } else if (!existing.code && subCode) {
            existing.code = subCode;
          }
        }
      }
    }

    facetCounts.subOrganization.forEach((opt, name) => {
      const existing = byName.get(name);
      if (!existing) {
        byName.set(name, { name, code: opt.code, count: opt.count });
      } else {
        existing.count = opt.count;
        if (!existing.code && opt.code) existing.code = opt.code;
      }
    });

    if (filterSubOrganization !== 'ALL' && !byName.has(filterSubOrganization)) {
      byName.set(filterSubOrganization, { name: filterSubOrganization, count: 0 });
    }

    return sortNamedOptions(Array.from(byName.values()));
  }, [effectiveCompany, filterManagement, filterOrganization, organizationHierarchy, facetCounts.hasNonHierarchyFilter, facetCounts.subOrganization, filterSubOrganization]);

  // Layer 5 items (Level 5)
  const layer5Items = useMemo(() => {
    if (filterSubOrganization === 'ALL') return [];

    const byName = new Map<string, number>();

    if (!facetCounts.hasNonHierarchyFilter) {
      const targetCompanies: CompanyCode[] = effectiveCompany !== 'ALL'
        ? [effectiveCompany]
        : (Object.keys(organizationHierarchy) as CompanyCode[]);

      for (const comp of targetCompanies) {
        for (const raw of getLayer5ForSubOrg(comp, filterManagement, filterOrganization, filterSubOrganization, organizationHierarchy)) {
          const name = (raw || '').trim();
          if (!name) continue;
          if (!byName.has(name)) {
            byName.set(name, facetCounts.layer5.get(name) || 0);
          }
        }
      }
    }

    facetCounts.layer5.forEach((count, name) => {
      byName.set(name, count);
    });

    if (filterLayer5 !== 'ALL' && !byName.has(filterLayer5)) {
      byName.set(filterLayer5, 0);
    }

    return Array.from(byName.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'fa'));
  }, [effectiveCompany, filterManagement, filterOrganization, filterSubOrganization, organizationHierarchy, facetCounts.hasNonHierarchyFilter, facetCounts.layer5, filterLayer5]);

  const isHierarchyFiltered = facetCounts.hasHierarchyFilter;
  const occupancyCounts = facetCounts.occupancy;
  const isAnyScopeFilterActive = facetCounts.hasAnyFilterActive;

  // Grades list (پایه‌های سمت سازمانی صنعت نفت) - cross-filtered with ALL other active filters
  const { availableGrades, totalGradesCount } = useMemo(() => {
    const map = new Map<string, number>();
    if (!facetCounts.hasScopedRows && !isAnyScopeFilterActive) {
      OIL_POSITION_GRADES.forEach(g => map.set(g, 0));
    }
    facetCounts.grade.forEach((count, norm) => {
      map.set(norm, count);
    });

    const selectedNorm = filterGrade !== 'ALL' ? normalizePositionGrade(filterGrade) : null;
    if (selectedNorm && !map.has(selectedNorm)) {
      map.set(selectedNorm, 0);
    }

    const list = Array.from(map.entries())
      .filter(([code, count]) => (!facetCounts.hasScopedRows && !isAnyScopeFilterActive) || count > 0 || code === selectedNorm)
      .sort((a, b) => comparePositionGrades(a[0], b[0]))
      .map(([code, count]) => ({
        code,
        label: formatPositionGradeOptionLabel(code),
        count
      }));

    return { availableGrades: list, totalGradesCount: facetCounts.gradeTotal };
  }, [
    facetCounts.hasScopedRows,
    facetCounts.grade,
    facetCounts.gradeTotal,
    filterGrade,
    isAnyScopeFilterActive
  ]);

  // ================= 2. Job Classification (Family, Sub-Family, Level) =================
  const availableJobFamilies = useMemo(() => {
    const knownCodes = new Set(OIL_JOB_FAMILIES.map(f => f.familyCode));
    const extras: { familyCode: string; familyName: string; count: number }[] = [];
    facetCounts.jobFamily.forEach((count, code) => {
      if (!knownCodes.has(code) && (count > 0 || code === filterJobFamily)) {
        extras.push({
          familyCode: code,
          familyName: `کد خانواده ${toPersianDigits(code)}`,
          count
        });
      }
    });
    extras.sort((a, b) => a.familyCode.localeCompare(b.familyCode, 'en'));

    const knownList = OIL_JOB_FAMILIES.map(f => ({
      familyCode: f.familyCode,
      familyName: f.familyName,
      count: facetCounts.jobFamily.get(f.familyCode) || 0
    }));

    const combined = [...knownList, ...extras];
    if (!facetCounts.hasScopedRows) return combined;
    return combined.filter(f => f.count > 0 || f.familyCode === filterJobFamily);
  }, [facetCounts.hasScopedRows, facetCounts.jobFamily, filterJobFamily]);

  const selectedFamilyDef = useMemo(() => {
    if (filterJobFamily === 'ALL') return null;
    return OIL_JOB_FAMILIES.find(f => f.familyCode === filterJobFamily) || null;
  }, [filterJobFamily]);

  const availableSubFamilies = useMemo(() => {
    if (filterJobFamily === 'ALL') return [];
    const subCounts = facetCounts.jobSubFamily;
    const baseSubs = selectedFamilyDef ? selectedFamilyDef.subFamilies : [];
    const knownCodes = new Set(baseSubs.map(sf => sf.subFamilyCode));
    const extras: { subFamilyCode: string; subFamilyName: string; levels: number[]; count: number }[] = [];

    subCounts.forEach((count, code) => {
      if (!knownCodes.has(code) && (count > 0 || code === filterJobSubFamily)) {
        extras.push({
          subFamilyCode: code,
          subFamilyName: `کد زیرخانواده ${toPersianDigits(code)}`,
          levels: [],
          count
        });
      }
    });
    extras.sort((a, b) => a.subFamilyCode.localeCompare(b.subFamilyCode, 'en'));

    const combined = [
      ...baseSubs.map(sf => ({
        subFamilyCode: sf.subFamilyCode,
        subFamilyName: sf.subFamilyName,
        levels: sf.levels,
        count: subCounts.get(sf.subFamilyCode) || 0
      })),
      ...extras
    ];
    if (!facetCounts.hasScopedRows) return combined;
    return combined.filter(sf => sf.count > 0 || sf.subFamilyCode === filterJobSubFamily);
  }, [facetCounts.hasScopedRows, facetCounts.jobSubFamily, filterJobFamily, filterJobSubFamily, selectedFamilyDef]);

  const selectedSubFamilyDef = useMemo(() => {
    if (!selectedFamilyDef || filterJobSubFamily === 'ALL') return null;
    return selectedFamilyDef.subFamilies.find(sf => sf.subFamilyCode === filterJobSubFamily) || null;
  }, [selectedFamilyDef, filterJobSubFamily]);

  const availableJobLevels = useMemo(() => {
    const levelCounts = facetCounts.jobLevel;
    const codeSet = new Set<string>();

    if (!facetCounts.hasScopedRows) {
      if (selectedSubFamilyDef) {
        selectedSubFamilyDef.levels.forEach(l => codeSet.add(l.toString()));
      } else if (selectedFamilyDef) {
        selectedFamilyDef.subFamilies.forEach(sf => {
          sf.levels.forEach(lvl => codeSet.add(lvl.toString()));
        });
      } else {
        JOB_LEVELS.forEach(jl => codeSet.add(jl.code));
      }
    } else {
      levelCounts.forEach((count, code) => {
        if (count > 0) codeSet.add(code);
      });
      if (filterJobLevel !== 'ALL') {
        codeSet.add(filterJobLevel);
      }
    }

    return Array.from(codeSet)
      .sort((a, b) => {
        const na = Number(a);
        const nb = Number(b);
        if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
        return a.localeCompare(b, 'en');
      })
      .map(code => ({
        code,
        count: levelCounts.get(code) || 0
      }));
  }, [facetCounts.hasScopedRows, facetCounts.jobLevel, filterJobLevel, selectedFamilyDef, selectedSubFamilyDef]);

  const isJobFiltered = 
    filterJobFamily !== 'ALL' || 
    filterJobSubFamily !== 'ALL' || 
    filterJobLevel !== 'ALL';

  const postTypeCounts = useMemo(() => {
    const counts: Record<string, number> = { NONE: facetCounts.postType.get('NONE') || 0 };
    POST_TYPES.forEach(pt => { counts[pt.code] = facetCounts.postType.get(pt.code) || 0; });
    return counts;
  }, [facetCounts.postType]);

  // Dropdown state for Post Type multi-select combo
  const [isPostTypeOpen, setIsPostTypeOpen] = useState(false);
  const postTypeDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (postTypeDropdownRef.current && !postTypeDropdownRef.current.contains(event.target as Node)) {
        setIsPostTypeOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsPostTypeOpen(false);
      }
    };
    if (isPostTypeOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isPostTypeOpen]);

  const allPostTypeOptions = useMemo(() => {
    const baseOptions = [
      {
        code: 'NONE',
        name: 'فاقد کد سمت (سمت‌های عادی سازمانی)',
        shortName: 'فاقد کد',
        count: postTypeCounts.NONE || 0,
        isNone: true
      },
      ...POST_TYPES.map(pt => ({
        code: pt.code,
        name: pt.name ? pt.name : `کد اختصاصی ${toPersianDigits(pt.code)}`,
        shortName: pt.name ? `کد ${toPersianDigits(pt.code)}: ${pt.name}` : `کد ${toPersianDigits(pt.code)}`,
        count: postTypeCounts[pt.code] || 0,
        isNone: false
      }))
    ];
    if (!isAnyScopeFilterActive) return baseOptions;
    return baseOptions.filter(opt => opt.count > 0 || filterPostTypes.includes(opt.code));
  }, [postTypeCounts, isAnyScopeFilterActive, filterPostTypes]);

  const selectedPostTypesSummary = useMemo(() => {
    if (filterPostTypes.length === 0) {
      return 'همه انواع سمت‌ها (بدون فیلتر)';
    }
    if (filterPostTypes.length === allPostTypeOptions.length) {
      return 'همه انواع سمت‌ها انتخاب شده‌اند';
    }
    const labels = filterPostTypes.map(c => {
      if (c === 'NONE') return 'فاقد کد';
      const match = POST_TYPES.find(p => p.code === c);
      return match?.name ? `کد ${toPersianDigits(c)}` : `کد ${toPersianDigits(c)}`;
    });
    return labels.join('، ');
  }, [filterPostTypes, allPostTypeOptions.length]);

  return (
    <div className="space-y-3">
      {/* Box 1: 5-Level Company Hierarchy */}
      <div className="bg-white rounded-xl p-3 border border-slate-200/90 shadow-sm space-y-2.5">
        {/* Concise header bar */}
        <div className="flex items-center justify-between text-xs text-slate-600 px-0.5">
          <div className="flex items-center gap-2">
            <Network className="w-4 h-4 text-emerald-600" />
            <span className="font-semibold text-slate-800">
              سطوح سازمانی:
            </span>
          </div>

          <div className="flex items-center gap-3">
            {isHierarchyFiltered && (
              <button
                onClick={resetHierarchyFilters}
                className="inline-flex items-center gap-1 text-[11px] text-rose-600 hover:text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>پاکسازی سطوح</span>
              </button>
            )}
          </div>
        </div>

        {/* 5 Dropdowns Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
          {/* سطح ۱: شرکت */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              سطح ۱: شرکت / ستاد
            </label>
            {isManager ? (
              <div className="w-full py-1.5 px-2.5 text-xs bg-slate-100 border border-slate-200 rounded-lg text-slate-700 font-medium truncate flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="truncate">{COMPANIES[currentUser.company!].name}</span>
              </div>
            ) : (
              <select
                value={selectedCompanyTab}
                onChange={(e) => setSelectedCompanyTab(e.target.value as CompanyCode | 'ALL')}
                className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium truncate text-slate-800"
              >
                <option value="ALL">همه شرکت‌ها، ستاد و واحدهای مستقل{facetCounts.hasScopedRows ? ` (${toPersianDigits(facetCounts.companyTotal)})` : ''}</option>
                {visibleCompanies.map(comp => (
                  <option key={comp.code} value={comp.code}>
                    کد {toPersianDigits(comp.orgCode)} — {comp.name}{facetCounts.hasScopedRows ? ` (${toPersianDigits(comp.count)})` : ''}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* سطح ۲: مدیریت / شرکت فرعی */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              سطح ۲: مدیریت / شرکت فرعی
            </label>
            <select
              value={filterManagement}
              onChange={(e) => setFilterManagement(e.target.value)}
              disabled={managements.length === 0}
              className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium truncate text-slate-800 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="ALL">
                {managements.length === 0 ? 'مدیریت/شرکت فرعی ثبت نشده' : 'همه مدیریت‌ها'}
              </option>
              {managements.map(m => (
                <option key={m.name} value={m.name}>
                  {m.code ? `کد ${toPersianDigits(m.code)} — ${m.name}` : m.name}{facetCounts.hasScopedRows ? ` (${toPersianDigits(m.count)})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* سطح ۳: سازمان */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              سطح ۳: سازمان
            </label>
            <select
              value={filterOrganization}
              onChange={(e) => setFilterOrganization(e.target.value)}
              disabled={filterManagement === 'ALL' || organizations.length === 0}
              className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium truncate text-slate-800 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="ALL">
                {filterManagement === 'ALL' 
                  ? 'ابتدا مدیریت را انتخاب کنید' 
                  : organizations.length === 0 
                  ? 'سازمانی ثبت نشده' 
                  : 'همه سازمان‌ها'}
              </option>
              {organizations.map(org => (
                <option key={org.name} value={org.name}>
                  {org.code ? `کد ${toPersianDigits(org.code)} — ${org.name}` : org.name}{facetCounts.hasScopedRows ? ` (${toPersianDigits(org.count)})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* سطح ۴: سازمان فرعی */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              سطح ۴: سازمان فرعی
            </label>
            <select
              value={filterSubOrganization}
              onChange={(e) => setFilterSubOrganization(e.target.value)}
              disabled={filterOrganization === 'ALL' || subOrganizations.length === 0}
              className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium truncate text-slate-800 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="ALL">
                {filterOrganization === 'ALL' 
                  ? 'ابتدا سازمان را انتخاب کنید' 
                  : subOrganizations.length === 0 
                  ? 'سازمان فرعی ثبت نشده' 
                  : 'همه سازمان‌های فرعی'}
              </option>
              {subOrganizations.map(sub => (
                <option key={sub.name} value={sub.name}>
                  {sub.code ? `کد ${toPersianDigits(sub.code)} — ${sub.name}` : sub.name}{facetCounts.hasScopedRows ? ` (${toPersianDigits(sub.count)})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* سطح ۵: لایه پنجم (اداره / واحد) */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              سطح ۵: (اداره / واحد)
            </label>
            <select
              value={filterLayer5}
              onChange={(e) => setFilterLayer5(e.target.value)}
              disabled={filterSubOrganization === 'ALL' || layer5Items.length === 0}
              className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium truncate text-slate-800 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="ALL">
                {filterSubOrganization === 'ALL' 
                  ? 'ابتدا سازمان فرعی را انتخاب کنید' 
                  : layer5Items.length === 0 
                  ? 'اداره/ واحدی ثبت نشده' 
                  : 'همه ادارات / واحدها'}
              </option>
              {layer5Items.map(item => (
                <option key={item.name} value={item.name}>
                  {item.name}{facetCounts.hasScopedRows ? ` (${toPersianDigits(item.count)})` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Box 2: Job Classification (Family, Sub-Family, Level) */}
      <div className="bg-white rounded-xl p-3 border border-slate-200/90 shadow-sm space-y-2.5">
        {/* Concise header bar */}
        <div className="flex items-center justify-between text-xs text-slate-600 px-0.5">
          <div className="flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-amber-600" />
            <span className="font-semibold text-slate-800">
              گروه‌بندی مشاغل (خانواده، زیرخانواده و سطح شغل):
            </span>
            {filterJobFamily !== 'ALL' && (
              <span className="text-[11px] px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-mono font-medium inline-flex items-center">
                (
                <strong dir="ltr" className="tracking-widest inline-block" style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>
                  {toPersianDigits(filterJobFamily)}
                  {toPersianDigits(filterJobSubFamily !== 'ALL' ? filterJobSubFamily : '**')}
                  {toPersianDigits(filterJobLevel !== 'ALL' ? filterJobLevel : '*')}
                </strong>
                )
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {isJobFiltered && (
              <button
                onClick={resetJobClassificationFilters}
                className="inline-flex items-center gap-1 text-[11px] text-rose-600 hover:text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>پاکسازی مشاغل</span>
              </button>
            )}
          </div>
        </div>

        {/* 3 Dropdowns Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {/* خانواده شغلی */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              خانواده شغلی
            </label>
            <select
              value={filterJobFamily}
              onChange={(e) => setFilterJobFamily(e.target.value)}
              className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 font-medium truncate text-slate-800"
            >
              <option value="ALL">
                همه خانواده‌های شغلی ({toPersianDigits(facetCounts.jobTotal)} سمت)
              </option>
              {availableJobFamilies.map(fam => (
                <option key={fam.familyCode} value={fam.familyCode}>
                  کد {toPersianDigits(fam.familyCode)} — {fam.familyName} ({toPersianDigits(fam.count)} سمت)
                </option>
              ))}
            </select>
          </div>

          {/* زیرخانواده شغلی */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              زیرخانواده شغلی
            </label>
            <select
              value={filterJobSubFamily}
              onChange={(e) => setFilterJobSubFamily(e.target.value)}
              disabled={filterJobFamily === 'ALL' || availableSubFamilies.length === 0}
              className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 font-medium truncate text-slate-800 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="ALL">
                {filterJobFamily === 'ALL' 
                  ? 'ابتدا خانواده شغلی را انتخاب کنید' 
                  : availableSubFamilies.length === 0 
                  ? 'زیرخانواده‌ای ثبت نشده' 
                  : `همه زیرخانواده‌ها (${toPersianDigits(facetCounts.jobSubFamilyTotal)} سمت)`}
              </option>
              {availableSubFamilies.map(sub => (
                <option key={sub.subFamilyCode} value={sub.subFamilyCode}>
                  کد {toPersianDigits(sub.subFamilyCode)} — {sub.subFamilyName} ({toPersianDigits(sub.count)} سمت)
                </option>
              ))}
            </select>
          </div>

          {/* سطح شغل */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              سطح شغل
            </label>
            <select
              value={filterJobLevel}
              onChange={(e) => setFilterJobLevel(e.target.value)}
              className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 font-medium truncate text-slate-800"
            >
              <option value="ALL">
                همه سطوح شغل ({toPersianDigits(facetCounts.jobLevelTotal)} سمت)
              </option>
              {availableJobLevels.map(lvl => (
                <option key={lvl.code} value={lvl.code}>
                  {toPersianDigits(getLevelLabel(lvl.code))} ({toPersianDigits(lvl.count)} سمت)
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Box 3: Occupancy Status, Grade & Post Type Filter (وضعیت تصدی، پایه سمت و کد سمت) */}
      <div className="bg-white rounded-xl p-3 border border-slate-200/90 shadow-sm space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 px-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Tag className="w-4 h-4 text-purple-600" />
            <span className="font-semibold text-slate-800">
              وضعیت تصدی، پایه و نوع سمت:
            </span>
            {facetCounts.hasAnyFilterActive && (
              <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-vazir-fd font-medium flex flex-wrap items-center gap-1.5">
                <span>کل: {toPersianDigits(occupancyCounts.total)}</span>
                <span className="text-slate-300">|</span>
                <span className="text-emerald-700 font-semibold">بلاتصدی: {toPersianDigits(occupancyCounts.vacant)}</span>
                <span className="text-slate-300">|</span>
                <span className="text-rose-700 font-semibold">دارای شاغل: {toPersianDigits(occupancyCounts.occupied)}</span>
              </span>
            )}
            {(filterOccupancy !== 'ALL' || filterGrade !== 'ALL' || filterPostTypes.length > 0) && (
              <span className="text-[11px] px-2 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200 font-medium flex items-center gap-1.5">
                {filterOccupancy !== 'ALL' && <span>تصدی: {filterOccupancy}</span>}
                {filterOccupancy !== 'ALL' && (filterGrade !== 'ALL' || filterPostTypes.length > 0) && <span>•</span>}
                {filterGrade !== 'ALL' && <span>{formatPositionGradeOptionLabel(filterGrade)}</span>}
                {filterGrade !== 'ALL' && filterPostTypes.length > 0 && <span>•</span>}
                {filterPostTypes.length > 0 && <span>{toPersianDigits(filterPostTypes.length)} نوع سمت</span>}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {(filterOccupancy !== 'ALL' || filterGrade !== 'ALL' || filterPostTypes.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  setFilterOccupancy('ALL');
                  setFilterGrade('ALL');
                  resetPostTypeFilters();
                }}
                className="inline-flex items-center gap-1 text-[11px] text-rose-600 hover:text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>پاکسازی</span>
              </button>
            )}
          </div>
        </div>

        {/* 3-Column Grid: Occupancy Status, Grade and Post Type Filter */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-start">
          {/* ستون ۱: وضعیت تصدی سمت */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              وضعیت تصدی سمت
            </label>
            <select
              value={filterOccupancy}
              onChange={(e) => setFilterOccupancy(e.target.value as OccupancyStatus | 'ALL')}
              className="w-full py-2 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 font-medium text-slate-800 transition-colors"
            >
              <option value="ALL">همه وضعیت‌ها ({toPersianDigits(occupancyCounts.total)} سمت)</option>
              <option value="بلاتصدی">بلاتصدی ({toPersianDigits(occupancyCounts.vacant)} سمت)</option>
              <option value="دارای شاغل">دارای شاغل ({toPersianDigits(occupancyCounts.occupied)} سمت)</option>
            </select>
          </div>

          {/* ستون ۲: پایه سمت */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              پایه سمت
            </label>
            <select
              value={filterGrade}
              onChange={(e) => setFilterGrade(e.target.value)}
              className="w-full py-2 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 font-medium text-slate-800 transition-colors"
            >
              <option value="ALL">همه پایه‌ها ({toPersianDigits(totalGradesCount)} سمت)</option>
              {availableGrades.map((g) => (
                <option key={g.code} value={g.code}>
                  {g.label} ({toPersianDigits(g.count)} سمت)
                </option>
              ))}
            </select>
          </div>

          {/* ستون ۳: فیلتر نوع سمت (کد سمت) */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              نوع سمت (کد سمت)
            </label>
            {/* Dropdown Combo for Multi-Select */}
            <div className="relative" ref={postTypeDropdownRef}>
              <button
                type="button"
                onClick={() => setIsPostTypeOpen(prev => !prev)}
                className={`w-full py-2 px-3 text-xs bg-slate-50 border rounded-lg font-medium transition-all flex items-center justify-between text-right cursor-pointer ${
                  isPostTypeOpen 
                    ? 'border-purple-500 ring-2 ring-purple-500/20 bg-white shadow-xs' 
                    : filterPostTypes.length > 0
                    ? 'border-purple-300 bg-purple-50/30 text-purple-900'
                    : 'border-slate-200 hover:bg-slate-100/70 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className={`w-5 h-5 rounded flex items-center justify-center shrink-0 text-xs ${
                    filterPostTypes.length > 0 ? 'bg-purple-600 text-white' : 'bg-slate-200 text-slate-600'
                  }`}>
                    <Tag className="w-3 h-3" />
                  </span>
                  <div className="min-w-0 flex-1 truncate">
                    {filterPostTypes.length > 0 ? (
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="font-bold text-purple-700 text-xs shrink-0">
                          {toPersianDigits(filterPostTypes.length)} نوع سمت:
                        </span>
                        <span className="text-slate-700 truncate text-xs font-normal">
                          {selectedPostTypesSummary}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-500 text-xs">
                        همه انواع سمت‌ها
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 mr-2">
                  {filterPostTypes.length > 0 && (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        resetPostTypeFilters();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.stopPropagation();
                          resetPostTypeFilters();
                        }
                      }}
                      className="text-slate-400 hover:text-rose-600 p-0.5 rounded hover:bg-rose-50 transition-colors"
                      title="پاکسازی فیلتر نوع سمت"
                    >
                      <X className="w-3.5 h-3.5" />
                    </span>
                  )}
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${isPostTypeOpen ? 'rotate-180 text-purple-600' : ''}`} />
                </div>
              </button>

              {/* Dropdown Popover */}
              {isPostTypeOpen && (
                <div className="absolute top-full right-0 left-0 mt-1.5 bg-white rounded-xl shadow-2xl border border-slate-200 z-50 overflow-hidden animate-in fade-in duration-150">
                  {/* Fast Action Buttons */}
                  <div className="flex items-center justify-between px-3 py-1.5 bg-slate-100/80 border-b border-slate-200/80 text-[11px] text-slate-600">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setFilterPostTypes(allPostTypeOptions.map(o => o.code))}
                        className="text-purple-700 hover:text-purple-900 font-semibold hover:underline cursor-pointer"
                      >
                        انتخاب همه ({toPersianDigits(allPostTypeOptions.length)})
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={resetPostTypeFilters}
                        className="text-rose-600 hover:text-rose-800 font-medium hover:underline cursor-pointer"
                      >
                        لغو همه
                      </button>
                    </div>
                    <span className="text-slate-500 font-mono text-[10px]">
                      {toPersianDigits(filterPostTypes.length)} از {toPersianDigits(allPostTypeOptions.length)} انتخاب شده
                    </span>
                  </div>

                  {/* Items List with Checkboxes */}
                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                    {allPostTypeOptions.map(opt => {
                      const isSelected = filterPostTypes.includes(opt.code);
                        return (
                          <div
                            key={opt.code}
                            onClick={() => togglePostTypeFilter(opt.code)}
                            className={`flex items-center justify-between px-3 py-2 text-xs cursor-pointer transition-colors hover:bg-purple-50/50 ${
                              isSelected ? 'bg-purple-50/40 font-medium' : ''
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => {}} // handled by parent div onClick
                                className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500 border-slate-300 cursor-pointer pointer-events-none"
                              />
                              <span
                                dir="ltr"
                                className={`font-mono text-[11px] px-1.5 py-0.5 rounded font-bold shrink-0 ${
                                  opt.isNone
                                    ? 'bg-slate-200 text-slate-700'
                                    : isSelected
                                    ? 'bg-purple-600 text-white'
                                    : 'bg-purple-100 text-purple-800'
                                }`}
                              >
                                {opt.isNone ? 'فاقد کد' : toPersianDigits(opt.code)}
                              </span>
                              <span className={`truncate text-right ${isSelected ? 'text-purple-950 font-bold' : 'text-slate-700'}`}>
                                {opt.name}
                              </span>
                            </div>

                            <span className={`text-[10px] font-vazir-fd px-2 py-0.5 rounded-full shrink-0 mr-2 ${
                              isSelected ? 'bg-purple-200 text-purple-800 font-bold' : 'bg-slate-100 text-slate-500'
                            }`}>
                              {toPersianDigits(opt.count)} سمت
                            </span>
                          </div>
                        );
                      })}
                  </div>

                  {/* Popover Footer */}
                  <div className="p-2 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500">
                      امکان انتخاب همزمان چند گزینه
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsPostTypeOpen(false)}
                      className="px-3 py-1 bg-purple-600 text-white rounded-lg text-xs font-semibold hover:bg-purple-700 transition-colors shadow-xs cursor-pointer"
                    >
                      تایید و بستن
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
