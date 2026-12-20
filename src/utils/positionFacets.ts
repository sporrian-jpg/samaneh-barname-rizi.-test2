import {
  DEGREE_NO_INFO_LABEL,
  GenderRequirement,
  OccupancyStatus,
  Position,
  RecruitmentPlan,
  RequestStatus
} from '../types';
import {
  extractNumericSearchQuery,
  normalizeDegreeLevelForStats,
  normalizeForSearch,
  normalizeIranProvince,
  normalizePositionGrade,
  normalizePositionNumberDigits,
  normalizeRegionName,
  normalizeRotationalType,
  toPersianDigits
} from './formatters';

export interface ActivePositionFilters {
  scopedCompany?: string;
  selectedCompanyTab: string;
  filterManagement: string;
  filterOrganization: string;
  filterSubOrganization: string;
  filterLayer5: string;
  filterJobFamily: string;
  filterJobSubFamily: string;
  filterJobLevel: string;
  filterOccupancy: OccupancyStatus | 'ALL';
  filterGrade: string;
  filterPostTypes: string[];
  searchQuery: string;
  filterRequestStatus: RequestStatus | 'ALL';
  filterBlockedStatus: 'ALL' | 'BLOCKED' | 'UNBLOCKED';
  filterGender: GenderRequirement | 'ALL';
  filterRecruitmentPlan: RecruitmentPlan | 'ALL';
  filterDegree: string;
  filterAlternativeDegree: string;
  filterRotational: string;
  filterProvince: string;
  filterRegion: string;
}

export interface FacetNamedOption {
  name: string;
  code?: string;
  count: number;
}

export interface FacetRegionOption {
  value: string;
  label: string;
  count: number;
}

export interface RotationalFacetStats {
  yesCount: number;
  rot11Count: number;
  rot12Count: number;
  otherYesCount: number;
  noCount: number;
  unknownCount: number;
  otherTypes: Map<string, number>;
}

export interface PositionFacetCounts {
  hasScopedRows: boolean;
  hasHierarchyFilter: boolean;
  hasNonHierarchyFilter: boolean;
  hasAnyFilterActive: boolean;
  company: Map<string, number>;
  companyTotal: number;
  management: Map<string, FacetNamedOption>;
  managementTotal: number;
  organization: Map<string, FacetNamedOption>;
  organizationTotal: number;
  subOrganization: Map<string, FacetNamedOption>;
  subOrganizationTotal: number;
  layer5: Map<string, number>;
  layer5Total: number;
  jobTotal: number;
  jobFamily: Map<string, number>;
  jobSubFamily: Map<string, number>;
  jobSubFamilyTotal: number;
  jobLevel: Map<string, number>;
  jobLevelTotal: number;
  occupancy: { total: number; vacant: number; occupied: number };
  grade: Map<string, number>;
  gradeTotal: number;
  postType: Map<string, number>;
  requestStatus: Map<string, number>;
  requestStatusTotal: number;
  blocked: { total: number; blocked: number; unblocked: number };
  gender: Map<string, number>;
  genderTotal: number;
  recruitmentPlan: Map<string, number>;
  recruitmentPlanTotal: number;
  degree: Map<string, number>;
  degreeTotal: number;
  altDegree: Map<string, number>;
  altDegreeTotal: number;
  rotational: RotationalFacetStats;
  rotationalTotal: number;
  province: Map<string, number>;
  provinceUnknown: number;
  provinceTotal: number;
  region: Map<string, FacetRegionOption>;
  regionUnknown: number;
  regionTotal: number;
}

export interface CachedPositionTokens {
  digits: string;
  numNormSpace: string;
  numNormCollapsed: string;
  titleNormSpace: string;
  titleNormCollapsed: string;
  gradeNorm: string;
  baseDegree: string;
  altDegree: string;
  rotationalCanonical: 'اقماری ۱-۱' | 'اقماری ۱-۲' | null;
  rotationalScheduleTrimmed: string;
  provinceNorm: string;
  regionNameNorm: string;
  regionCodeTrimmed: string;
  regionKey: string;
  regionLabel: string;
  postTypeTrimmed: string;
  jobFamilyTrimmed: string;
  jobSubFamilyTrimmed: string;
  jobLevelTrimmed: string;
}

const POSITION_TOKEN_CACHE = new WeakMap<Position, CachedPositionTokens>();

export function getCachedPositionTokens(pos: Position): CachedPositionTokens {
  const cached = POSITION_TOKEN_CACHE.get(pos);
  if (cached) return cached;

  const regionNameNorm = pos.regionName ? normalizeRegionName(pos.regionName) : '';
  const regionCodeTrimmed = (pos.regionCode || '').trim();
  const regionKey = regionNameNorm
    ? `NAME:${regionNameNorm}`
    : regionCodeTrimmed
      ? `CODE:${regionCodeTrimmed}`
      : '';
  const regionLabel = regionNameNorm || (regionCodeTrimmed ? `کد ${toPersianDigits(regionCodeTrimmed)}` : '');

  const rotScheduleTrimmed = (pos.rotationalSchedule || '').trim();

  const tokens: CachedPositionTokens = {
    digits: normalizePositionNumberDigits(pos.positionNumber),
    numNormSpace: normalizeForSearch(pos.positionNumber, false),
    numNormCollapsed: normalizeForSearch(pos.positionNumber, true),
    titleNormSpace: normalizeForSearch(pos.title, false),
    titleNormCollapsed: normalizeForSearch(pos.title, true),
    gradeNorm: normalizePositionGrade(pos.grade),
    baseDegree: normalizeDegreeLevelForStats(pos.degreeLevel) || DEGREE_NO_INFO_LABEL,
    altDegree: normalizeDegreeLevelForStats(pos.alternativeDegreeLevel) || DEGREE_NO_INFO_LABEL,
    rotationalCanonical:
      pos.isRotational === true && rotScheduleTrimmed
        ? normalizeRotationalType(rotScheduleTrimmed)
        : null,
    rotationalScheduleTrimmed: rotScheduleTrimmed,
    provinceNorm: pos.province ? normalizeIranProvince(pos.province) : '',
    regionNameNorm,
    regionCodeTrimmed,
    regionKey,
    regionLabel,
    postTypeTrimmed: (pos.postType || '').trim(),
    jobFamilyTrimmed: (pos.jobFamilyCode || '').trim(),
    jobSubFamilyTrimmed: (pos.jobSubFamilyCode || '').trim(),
    jobLevelTrimmed: (pos.jobLevelCode || '').trim()
  };

  POSITION_TOKEN_CACHE.set(pos, tokens);
  return tokens;
}

// Bitmask constants for single-pass leave-one-out faceted filtering
const F_COMPANY = 1 << 0;
const F_MGMT = 1 << 1;
const F_ORG = 1 << 2;
const F_SUB_ORG = 1 << 3;
const F_LAYER5 = 1 << 4;
const F_JOB_FAMILY = 1 << 5;
const F_JOB_SUB = 1 << 6;
const F_JOB_LEVEL = 1 << 7;
const F_OCCUPANCY = 1 << 8;
const F_GRADE = 1 << 9;
const F_POST_TYPE = 1 << 10;
const F_SEARCH = 1 << 11;
const F_REQ_STATUS = 1 << 12;
const F_BLOCKED = 1 << 13;
const F_GENDER = 1 << 14;
const F_REC_PLAN = 1 << 15;
const F_DEGREE = 1 << 16;
const F_ALT_DEGREE = 1 << 17;
const F_ROTATIONAL = 1 << 18;
const F_PROVINCE = 1 << 19;
const F_REGION = 1 << 20;

const EXCLUDE_COMPANY = ~(F_COMPANY | F_MGMT | F_ORG | F_SUB_ORG | F_LAYER5);
const EXCLUDE_MGMT = ~(F_MGMT | F_ORG | F_SUB_ORG | F_LAYER5);
const EXCLUDE_ORG = ~(F_ORG | F_SUB_ORG | F_LAYER5);
const EXCLUDE_SUB_ORG = ~(F_SUB_ORG | F_LAYER5);
const EXCLUDE_LAYER5 = ~F_LAYER5;

const EXCLUDE_JOB_FAMILY = ~(F_JOB_FAMILY | F_JOB_SUB | F_JOB_LEVEL);
const EXCLUDE_JOB_SUB = ~(F_JOB_SUB | F_JOB_LEVEL);
const EXCLUDE_JOB_LEVEL = ~F_JOB_LEVEL;

const EXCLUDE_OCCUPANCY = ~F_OCCUPANCY;
const EXCLUDE_GRADE = ~F_GRADE;
const EXCLUDE_POST_TYPE = ~F_POST_TYPE;
const EXCLUDE_REQ_STATUS = ~F_REQ_STATUS;
const EXCLUDE_BLOCKED = ~F_BLOCKED;
const EXCLUDE_GENDER = ~F_GENDER;
const EXCLUDE_REC_PLAN = ~F_REC_PLAN;
const EXCLUDE_DEGREE = ~F_DEGREE;
const EXCLUDE_ALT_DEGREE = ~F_ALT_DEGREE;
const EXCLUDE_ROTATIONAL = ~F_ROTATIONAL;
const EXCLUDE_PROVINCE = ~F_PROVINCE;
const EXCLUDE_REGION = ~F_REGION;

function incrementNamedOption(
  map: Map<string, FacetNamedOption>,
  nameRaw: string | undefined,
  codeRaw: string | undefined
): void {
  const name = (nameRaw || '').trim();
  if (!name) return;
  const code = (codeRaw || '').trim() || undefined;
  const existing = map.get(name);
  if (existing) {
    existing.count += 1;
    if (!existing.code && code) {
      existing.code = code;
    }
  } else {
    map.set(name, { name, code, count: 1 });
  }
}

export function computeFilteredPositionsAndFacets(
  positions: Position[],
  filters: ActivePositionFilters
): { visiblePositions: Position[]; facetCounts: PositionFacetCounts } {
  const {
    scopedCompany,
    selectedCompanyTab,
    filterManagement,
    filterOrganization,
    filterSubOrganization,
    filterLayer5,
    filterJobFamily,
    filterJobSubFamily,
    filterJobLevel,
    filterOccupancy,
    filterGrade,
    filterPostTypes,
    searchQuery,
    filterRequestStatus,
    filterBlockedStatus,
    filterGender,
    filterRecruitmentPlan,
    filterDegree,
    filterAlternativeDegree,
    filterRotational,
    filterProvince,
    filterRegion
  } = filters;

  const trimmedQuery = searchQuery.trim();
  const numericQuery = extractNumericSearchQuery(searchQuery);
  const queryWithSpace = trimmedQuery && !numericQuery ? normalizeForSearch(trimmedQuery, false) : '';
  const queryCollapsed = trimmedQuery && !numericQuery ? normalizeForSearch(trimmedQuery, true) : '';
  const normalizedFilterGrade = filterGrade !== 'ALL' ? normalizePositionGrade(filterGrade) : '';
  const hasPostTypeFilter = filterPostTypes.length > 0;
  const postTypeSet = hasPostTypeFilter ? new Set(filterPostTypes) : null;
  const filterRotationalIsType = filterRotational.startsWith('TYPE:');
  const filterRotationalTargetType = filterRotationalIsType ? filterRotational.slice(5) : '';
  const filterRegionIsName = filterRegion.startsWith('NAME:');
  const filterRegionIsCode = filterRegion.startsWith('CODE:');
  const filterRegionTarget =
    filterRegionIsName || filterRegionIsCode ? filterRegion.slice(5) : filterRegion;

  const hasCompanyFilter = !scopedCompany && selectedCompanyTab !== 'ALL';
  const hasHierarchyFilter =
    hasCompanyFilter ||
    filterManagement !== 'ALL' ||
    filterOrganization !== 'ALL' ||
    filterSubOrganization !== 'ALL' ||
    filterLayer5 !== 'ALL';

  const hasNonHierarchyFilter =
    filterJobFamily !== 'ALL' ||
    filterJobSubFamily !== 'ALL' ||
    filterJobLevel !== 'ALL' ||
    filterOccupancy !== 'ALL' ||
    filterGrade !== 'ALL' ||
    hasPostTypeFilter ||
    Boolean(trimmedQuery) ||
    filterRequestStatus !== 'ALL' ||
    filterBlockedStatus !== 'ALL' ||
    filterGender !== 'ALL' ||
    filterRecruitmentPlan !== 'ALL' ||
    filterDegree !== 'ALL' ||
    filterAlternativeDegree !== 'ALL' ||
    filterRotational !== 'ALL' ||
    filterProvince !== 'ALL' ||
    filterRegion !== 'ALL';

  const hasAnyFilterActive = hasHierarchyFilter || hasNonHierarchyFilter;

  const visiblePositions: Position[] = [];
  const company = new Map<string, number>();
  let companyTotal = 0;
  const management = new Map<string, FacetNamedOption>();
  let managementTotal = 0;
  const organization = new Map<string, FacetNamedOption>();
  let organizationTotal = 0;
  const subOrganization = new Map<string, FacetNamedOption>();
  let subOrganizationTotal = 0;
  const layer5 = new Map<string, number>();
  let layer5Total = 0;

  let jobTotal = 0;
  const jobFamily = new Map<string, number>();
  const jobSubFamily = new Map<string, number>();
  let jobSubFamilyTotal = 0;
  const jobLevel = new Map<string, number>();
  let jobLevelTotal = 0;

  const occupancy = { total: 0, vacant: 0, occupied: 0 };
  const grade = new Map<string, number>();
  let gradeTotal = 0;
  const postType = new Map<string, number>();
  const requestStatus = new Map<string, number>();
  let requestStatusTotal = 0;
  const blocked = { total: 0, blocked: 0, unblocked: 0 };
  const gender = new Map<string, number>();
  let genderTotal = 0;
  const recruitmentPlan = new Map<string, number>();
  let recruitmentPlanTotal = 0;
  const degree = new Map<string, number>();
  let degreeTotal = 0;
  const altDegree = new Map<string, number>();
  let altDegreeTotal = 0;

  const rotational: RotationalFacetStats = {
    yesCount: 0,
    rot11Count: 0,
    rot12Count: 0,
    otherYesCount: 0,
    noCount: 0,
    unknownCount: 0,
    otherTypes: new Map<string, number>()
  };
  let rotationalTotal = 0;

  const province = new Map<string, number>();
  let provinceUnknown = 0;
  let provinceTotal = 0;

  const region = new Map<string, FacetRegionOption>();
  let regionUnknown = 0;
  let regionTotal = 0;

  let hasScopedRows = false;

  for (let i = 0; i < positions.length; i += 1) {
    const pos = positions[i];

    // Hard role-based isolation for company managers
    if (scopedCompany && pos.company !== scopedCompany) {
      continue;
    }
    hasScopedRows = true;

    const tokens = getCachedPositionTokens(pos);
    let failMask = 0;

    if (hasCompanyFilter && pos.company !== selectedCompanyTab) {
      failMask |= F_COMPANY;
    }
    if (filterManagement !== 'ALL' && pos.management !== filterManagement) {
      failMask |= F_MGMT;
    }
    if (filterOrganization !== 'ALL' && pos.organization !== filterOrganization) {
      failMask |= F_ORG;
    }
    if (filterSubOrganization !== 'ALL' && pos.subOrganization !== filterSubOrganization) {
      failMask |= F_SUB_ORG;
    }
    if (filterLayer5 !== 'ALL' && pos.layer5 !== filterLayer5) {
      failMask |= F_LAYER5;
    }

    if (filterJobFamily !== 'ALL' && pos.jobFamilyCode !== filterJobFamily) {
      failMask |= F_JOB_FAMILY;
    }
    if (filterJobSubFamily !== 'ALL' && pos.jobSubFamilyCode !== filterJobSubFamily) {
      failMask |= F_JOB_SUB;
    }
    if (filterJobLevel !== 'ALL' && pos.jobLevelCode !== filterJobLevel) {
      failMask |= F_JOB_LEVEL;
    }

    if (filterOccupancy !== 'ALL' && pos.occupancyStatus !== filterOccupancy) {
      failMask |= F_OCCUPANCY;
    }
    if (normalizedFilterGrade && tokens.gradeNorm !== normalizedFilterGrade) {
      failMask |= F_GRADE;
    }
    if (postTypeSet) {
      const ptKey = tokens.postTypeTrimmed || 'NONE';
      if (!postTypeSet.has(ptKey)) {
        failMask |= F_POST_TYPE;
      }
    }

    if (trimmedQuery) {
      if (numericQuery) {
        if (!tokens.digits.startsWith(numericQuery)) {
          failMask |= F_SEARCH;
        }
      } else {
        const matchesNumber =
          (queryWithSpace && tokens.numNormSpace.includes(queryWithSpace)) ||
          (queryCollapsed && tokens.numNormCollapsed.includes(queryCollapsed));
        const matchesTitle =
          (queryWithSpace && tokens.titleNormSpace.includes(queryWithSpace)) ||
          (queryCollapsed && tokens.titleNormCollapsed.includes(queryCollapsed));
        if (!matchesNumber && !matchesTitle) {
          failMask |= F_SEARCH;
        }
      }
    }

    if (filterRequestStatus !== 'ALL' && pos.requestStatus !== filterRequestStatus) {
      failMask |= F_REQ_STATUS;
    }
    if (filterBlockedStatus === 'BLOCKED' && !pos.isOrgStructureBlocked) {
      failMask |= F_BLOCKED;
    } else if (filterBlockedStatus === 'UNBLOCKED' && pos.isOrgStructureBlocked) {
      failMask |= F_BLOCKED;
    }
    if (filterGender !== 'ALL' && pos.genderRequirement !== filterGender) {
      failMask |= F_GENDER;
    }
    if (filterRecruitmentPlan !== 'ALL' && pos.recruitmentPlan !== filterRecruitmentPlan) {
      failMask |= F_REC_PLAN;
    }
    if (filterDegree !== 'ALL' && tokens.baseDegree !== filterDegree) {
      failMask |= F_DEGREE;
    }
    if (filterAlternativeDegree !== 'ALL' && tokens.altDegree !== filterAlternativeDegree) {
      failMask |= F_ALT_DEGREE;
    }

    if (filterRotational !== 'ALL') {
      if (filterRotational === 'YES') {
        if (pos.isRotational !== true) failMask |= F_ROTATIONAL;
      } else if (filterRotational === 'NO') {
        if (pos.isRotational !== false) failMask |= F_ROTATIONAL;
      } else if (filterRotational === 'UNKNOWN') {
        if (pos.isRotational !== null) failMask |= F_ROTATIONAL;
      } else if (filterRotationalIsType) {
        const posType = tokens.rotationalCanonical || tokens.rotationalScheduleTrimmed;
        if (pos.isRotational !== true || posType !== filterRotationalTargetType) {
          failMask |= F_ROTATIONAL;
        }
      }
    }

    if (filterProvince !== 'ALL') {
      if (filterProvince === 'UNKNOWN') {
        if (tokens.provinceNorm !== '') failMask |= F_PROVINCE;
      } else if (tokens.provinceNorm !== filterProvince) {
        failMask |= F_PROVINCE;
      }
    }

    if (filterRegion !== 'ALL') {
      if (filterRegion === 'UNKNOWN') {
        if (tokens.regionNameNorm || tokens.regionCodeTrimmed) failMask |= F_REGION;
      } else if (filterRegionIsName) {
        if (tokens.regionNameNorm !== filterRegionTarget) failMask |= F_REGION;
      } else if (filterRegionIsCode) {
        if (tokens.regionCodeTrimmed !== filterRegionTarget || tokens.regionNameNorm !== '') {
          failMask |= F_REGION;
        }
      } else if (
        tokens.regionCodeTrimmed !== filterRegion &&
        tokens.regionNameNorm !== filterRegion
      ) {
        failMask |= F_REGION;
      }
    }

    if (failMask === 0) {
      visiblePositions.push(pos);
    }

    // Hierarchy facets (cascaded top-down + cross-filtered by all non-hierarchy filters)
    if ((failMask & EXCLUDE_COMPANY) === 0) {
      companyTotal += 1;
      company.set(pos.company, (company.get(pos.company) || 0) + 1);
    }
    if ((failMask & EXCLUDE_MGMT) === 0) {
      managementTotal += 1;
      incrementNamedOption(management, pos.management, pos.managementCode);
    }
    if ((failMask & EXCLUDE_ORG) === 0) {
      organizationTotal += 1;
      incrementNamedOption(organization, pos.organization, pos.organizationCode);
    }
    if ((failMask & EXCLUDE_SUB_ORG) === 0) {
      subOrganizationTotal += 1;
      incrementNamedOption(subOrganization, pos.subOrganization, pos.subOrganizationCode);
    }
    if ((failMask & EXCLUDE_LAYER5) === 0) {
      layer5Total += 1;
      const l5 = (pos.layer5 || '').trim();
      if (l5) {
        layer5.set(l5, (layer5.get(l5) || 0) + 1);
      }
    }

    // Job classification facets (cascaded top-down + cross-filtered by everything else)
    if ((failMask & EXCLUDE_JOB_FAMILY) === 0) {
      jobTotal += 1;
      if (tokens.jobFamilyTrimmed) {
        jobFamily.set(tokens.jobFamilyTrimmed, (jobFamily.get(tokens.jobFamilyTrimmed) || 0) + 1);
      }
    }
    if ((failMask & EXCLUDE_JOB_SUB) === 0) {
      jobSubFamilyTotal += 1;
      if (tokens.jobSubFamilyTrimmed) {
        jobSubFamily.set(
          tokens.jobSubFamilyTrimmed,
          (jobSubFamily.get(tokens.jobSubFamilyTrimmed) || 0) + 1
        );
      }
    }
    if ((failMask & EXCLUDE_JOB_LEVEL) === 0) {
      jobLevelTotal += 1;
      if (tokens.jobLevelTrimmed) {
        jobLevel.set(tokens.jobLevelTrimmed, (jobLevel.get(tokens.jobLevelTrimmed) || 0) + 1);
      }
    }

    // Leave-one-out facets for all remaining dimensions
    if ((failMask & EXCLUDE_OCCUPANCY) === 0) {
      occupancy.total += 1;
      if (pos.occupancyStatus === 'بلاتصدی') occupancy.vacant += 1;
      else if (pos.occupancyStatus === 'دارای شاغل') occupancy.occupied += 1;
    }

    if ((failMask & EXCLUDE_GRADE) === 0) {
      if (tokens.gradeNorm) {
        gradeTotal += 1;
        grade.set(tokens.gradeNorm, (grade.get(tokens.gradeNorm) || 0) + 1);
      }
    }

    if ((failMask & EXCLUDE_POST_TYPE) === 0) {
      const ptKey = tokens.postTypeTrimmed || 'NONE';
      postType.set(ptKey, (postType.get(ptKey) || 0) + 1);
    }

    if ((failMask & EXCLUDE_REQ_STATUS) === 0) {
      requestStatusTotal += 1;
      requestStatus.set(pos.requestStatus, (requestStatus.get(pos.requestStatus) || 0) + 1);
    }

    if ((failMask & EXCLUDE_BLOCKED) === 0) {
      blocked.total += 1;
      if (pos.isOrgStructureBlocked) blocked.blocked += 1;
      else blocked.unblocked += 1;
    }

    if ((failMask & EXCLUDE_GENDER) === 0) {
      genderTotal += 1;
      if (pos.genderRequirement) {
        gender.set(pos.genderRequirement, (gender.get(pos.genderRequirement) || 0) + 1);
      }
    }

    if ((failMask & EXCLUDE_REC_PLAN) === 0) {
      recruitmentPlanTotal += 1;
      if (pos.recruitmentPlan) {
        recruitmentPlan.set(
          pos.recruitmentPlan,
          (recruitmentPlan.get(pos.recruitmentPlan) || 0) + 1
        );
      }
    }

    if ((failMask & EXCLUDE_DEGREE) === 0) {
      degreeTotal += 1;
      degree.set(tokens.baseDegree, (degree.get(tokens.baseDegree) || 0) + 1);
    }

    if ((failMask & EXCLUDE_ALT_DEGREE) === 0) {
      altDegreeTotal += 1;
      altDegree.set(tokens.altDegree, (altDegree.get(tokens.altDegree) || 0) + 1);
    }

    if ((failMask & EXCLUDE_ROTATIONAL) === 0) {
      rotationalTotal += 1;
      if (pos.isRotational === true) {
        rotational.yesCount += 1;
        if (tokens.rotationalCanonical === 'اقماری ۱-۱') {
          rotational.rot11Count += 1;
        } else if (tokens.rotationalCanonical === 'اقماری ۱-۲') {
          rotational.rot12Count += 1;
        } else {
          rotational.otherYesCount += 1;
          if (tokens.rotationalScheduleTrimmed) {
            rotational.otherTypes.set(
              tokens.rotationalScheduleTrimmed,
              (rotational.otherTypes.get(tokens.rotationalScheduleTrimmed) || 0) + 1
            );
          }
        }
      } else if (pos.isRotational === false) {
        rotational.noCount += 1;
      } else {
        rotational.unknownCount += 1;
      }
    }

    if ((failMask & EXCLUDE_PROVINCE) === 0) {
      provinceTotal += 1;
      if (tokens.provinceNorm) {
        province.set(tokens.provinceNorm, (province.get(tokens.provinceNorm) || 0) + 1);
      } else {
        provinceUnknown += 1;
      }
    }

    if ((failMask & EXCLUDE_REGION) === 0) {
      regionTotal += 1;
      if (tokens.regionKey) {
        const existing = region.get(tokens.regionKey);
        if (existing) {
          existing.count += 1;
        } else {
          region.set(tokens.regionKey, {
            value: tokens.regionKey,
            label: tokens.regionLabel,
            count: 1
          });
        }
      } else {
        regionUnknown += 1;
      }
    }
  }

  let finalVisible = visiblePositions;
  if (numericQuery) {
    const exactMatches = visiblePositions.filter(
      pos => getCachedPositionTokens(pos).digits === numericQuery
    );
    if (exactMatches.length > 0) {
      finalVisible = exactMatches;
    }
  }

  return {
    visiblePositions: finalVisible,
    facetCounts: {
      hasScopedRows,
      hasHierarchyFilter,
      hasNonHierarchyFilter,
      hasAnyFilterActive,
      company,
      companyTotal,
      management,
      managementTotal,
      organization,
      organizationTotal,
      subOrganization,
      subOrganizationTotal,
      layer5,
      layer5Total,
      jobTotal,
      jobFamily,
      jobSubFamily,
      jobSubFamilyTotal,
      jobLevel,
      jobLevelTotal,
      occupancy,
      grade,
      gradeTotal,
      postType,
      requestStatus,
      requestStatusTotal,
      blocked,
      gender,
      genderTotal,
      recruitmentPlan,
      recruitmentPlanTotal,
      degree,
      degreeTotal,
      altDegree,
      altDegreeTotal,
      rotational,
      rotationalTotal,
      province,
      provinceUnknown,
      provinceTotal,
      region,
      regionUnknown,
      regionTotal
    }
  };
}
