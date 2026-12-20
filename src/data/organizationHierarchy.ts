import hierarchyDataRaw from './organizationHierarchy.json';
import { CompanyCode, COMPANIES } from '../types';

export interface SubOrganizationNode {
  name: string;
  code?: string;
  layer5: string[];
}

export interface OrganizationNode {
  name: string;
  code?: string;
  subOrganizations: SubOrganizationNode[];
}

export interface ManagementNode {
  name: string;
  code?: string;
  organizations: OrganizationNode[];
}

export type OrganizationHierarchyTree = Record<CompanyCode, ManagementNode[]>;

export const ORGANIZATION_HIERARCHY: OrganizationHierarchyTree = hierarchyDataRaw as unknown as OrganizationHierarchyTree;

/**
 * Builds a deduplicated, Persian-sorted 5-level hierarchy tree directly from loaded positions.
 */
export function buildHierarchyTreeFromPositions(
  positions: Array<{
    company: CompanyCode;
    managementCode?: string;
    management?: string;
    organizationCode?: string;
    organization?: string;
    subOrganizationCode?: string;
    subOrganization?: string;
    layer5?: string;
  }>
): OrganizationHierarchyTree {
  const companyMap = new Map<
    CompanyCode,
    Map<string, Map<string, Map<string, Set<string>>>>
  >();
  const managementCodeMap = new Map<CompanyCode, Map<string, string>>();
  const organizationCodeMap = new Map<CompanyCode, Map<string, Map<string, string>>>();
  const subOrganizationCodeMap = new Map<CompanyCode, Map<string, Map<string, Map<string, string>>>>();

  const companyCodes: CompanyCode[] = ['HQ', 'NIOC', 'NIORDC', 'NIGC', 'NPC', 'INDEP'];
  for (const code of companyCodes) {
    companyMap.set(code, new Map());
    managementCodeMap.set(code, new Map());
    organizationCodeMap.set(code, new Map());
    subOrganizationCodeMap.set(code, new Map());
  }

  for (let i = 0; i < positions.length; i += 1) {
    const p = positions[i];
    let mgtMap = companyMap.get(p.company);
    if (!mgtMap) {
      mgtMap = new Map();
      companyMap.set(p.company, mgtMap);
    }
    let codeByName = managementCodeMap.get(p.company);
    if (!codeByName) {
      codeByName = new Map();
      managementCodeMap.set(p.company, codeByName);
    }
    let orgCodeByMgt = organizationCodeMap.get(p.company);
    if (!orgCodeByMgt) {
      orgCodeByMgt = new Map();
      organizationCodeMap.set(p.company, orgCodeByMgt);
    }
    let subCodeByMgt = subOrganizationCodeMap.get(p.company);
    if (!subCodeByMgt) {
      subCodeByMgt = new Map();
      subOrganizationCodeMap.set(p.company, subCodeByMgt);
    }

    const mgt = (p.management || '').trim();
    if (!mgt) continue;

    const mgtCode = (p.managementCode || '').trim();
    if (mgtCode && !codeByName.has(mgt)) {
      codeByName.set(mgt, mgtCode);
    }

    let orgMap = mgtMap.get(mgt);
    if (!orgMap) {
      orgMap = new Map();
      mgtMap.set(mgt, orgMap);
    }

    const org = (p.organization || '').trim();
    if (!org) continue;

    const orgCode = (p.organizationCode || '').trim();
    if (orgCode) {
      let orgCodes = orgCodeByMgt.get(mgt);
      if (!orgCodes) {
        orgCodes = new Map();
        orgCodeByMgt.set(mgt, orgCodes);
      }
      if (!orgCodes.has(org)) {
        orgCodes.set(org, orgCode);
      }
    }

    let subMap = orgMap.get(org);
    if (!subMap) {
      subMap = new Map();
      orgMap.set(org, subMap);
    }

    const subOrg = (p.subOrganization || '').trim();
    if (!subOrg) continue;

    const subOrgCode = (p.subOrganizationCode || '').trim();
    if (subOrgCode) {
      let subCodesByOrg = subCodeByMgt.get(mgt);
      if (!subCodesByOrg) {
        subCodesByOrg = new Map();
        subCodeByMgt.set(mgt, subCodesByOrg);
      }
      let subCodes = subCodesByOrg.get(org);
      if (!subCodes) {
        subCodes = new Map();
        subCodesByOrg.set(org, subCodes);
      }
      if (!subCodes.has(subOrg)) {
        subCodes.set(subOrg, subOrgCode);
      }
    }

    let l5Set = subMap.get(subOrg);
    if (!l5Set) {
      l5Set = new Set();
      subMap.set(subOrg, l5Set);
    }

    const l5 = (p.layer5 || '').trim();
    if (l5) {
      l5Set.add(l5);
    }
  }

  const sortFa = (a: string, b: string) => a.localeCompare(b, 'fa');
  const sortWithOptionalCode = (a: [string, string | undefined], b: [string, string | undefined]) => {
    const [nameA, codeA] = a;
    const [nameB, codeB] = b;
    if (codeA && codeB) {
      const numA = Number(codeA);
      const numB = Number(codeB);
      if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
        return numA - numB;
      }
      const codeCmp = codeA.localeCompare(codeB, 'en', { numeric: true });
      if (codeCmp !== 0) return codeCmp;
    } else if (codeA && !codeB) {
      return -1;
    } else if (!codeA && codeB) {
      return 1;
    }
    return sortFa(nameA, nameB);
  };

  const result = {} as OrganizationHierarchyTree;
  for (const code of companyCodes) {
    const mgtMap = companyMap.get(code)!;
    const codeByName = managementCodeMap.get(code)!;
    const orgCodeByMgt = organizationCodeMap.get(code)!;
    const subCodeByMgt = subOrganizationCodeMap.get(code)!;
    result[code] = Array.from(mgtMap.entries())
      .sort(([nameA], [nameB]) => sortWithOptionalCode([nameA, codeByName.get(nameA)], [nameB, codeByName.get(nameB)]))
      .map(([mgtName, orgMap]) => {
        const orgCodes = orgCodeByMgt.get(mgtName);
        const subCodesByOrg = subCodeByMgt.get(mgtName);
        return {
          name: mgtName,
          ...(codeByName.get(mgtName) ? { code: codeByName.get(mgtName) } : {}),
          organizations: Array.from(orgMap.entries())
            .sort(([orgA], [orgB]) => sortWithOptionalCode([orgA, orgCodes?.get(orgA)], [orgB, orgCodes?.get(orgB)]))
            .map(([orgName, subMap]) => {
              const subCodes = subCodesByOrg?.get(orgName);
              return {
                name: orgName,
                ...(orgCodes?.get(orgName) ? { code: orgCodes.get(orgName) } : {}),
                subOrganizations: Array.from(subMap.entries())
                  .sort(([subA], [subB]) => sortWithOptionalCode([subA, subCodes?.get(subA)], [subB, subCodes?.get(subB)]))
                  .map(([subName, l5Set]) => ({
                    name: subName,
                    ...(subCodes?.get(subName) ? { code: subCodes.get(subName) } : {}),
                    layer5: Array.from(l5Set).sort(sortFa)
                  }))
              };
            })
        };
      });
  }

  return result;
}

export interface ManagementOption {
  name: string;
  code?: string;
}

/**
 * Returns list of management / subsidiary options (with optional code) for a given company code
 */
export function getManagementOptionsForCompany(
  companyCode: CompanyCode,
  tree: OrganizationHierarchyTree = ORGANIZATION_HIERARCHY
): ManagementOption[] {
  const list = tree[companyCode] || [];
  return list.map(m => ({
    name: m.name,
    ...(m.code ? { code: m.code } : {})
  }));
}

/**
 * Returns list of management / subsidiary names for a given company code
 */
export function getManagementsForCompany(
  companyCode: CompanyCode,
  tree: OrganizationHierarchyTree = ORGANIZATION_HIERARCHY
): string[] {
  const list = tree[companyCode] || [];
  return list.map(m => m.name);
}

export interface OrganizationOption {
  name: string;
  code?: string;
}

/**
 * Returns list of organizations (with optional code) for a given company and management
 */
export function getOrganizationOptionsForManagement(
  companyCode: CompanyCode,
  managementName: string,
  tree: OrganizationHierarchyTree = ORGANIZATION_HIERARCHY
): OrganizationOption[] {
  const companyManagements = tree[companyCode] || [];
  const foundMgt = companyManagements.find(m => m.name === managementName);
  if (!foundMgt) return [];
  return foundMgt.organizations.map(o => ({
    name: o.name,
    ...(o.code ? { code: o.code } : {})
  }));
}

/**
 * Returns list of organizations for a given company and management
 */
export function getOrganizationsForManagement(
  companyCode: CompanyCode,
  managementName: string,
  tree: OrganizationHierarchyTree = ORGANIZATION_HIERARCHY
): string[] {
  const companyManagements = tree[companyCode] || [];
  const foundMgt = companyManagements.find(m => m.name === managementName);
  if (!foundMgt) return [];
  return foundMgt.organizations.map(o => o.name);
}

export interface SubOrganizationOption {
  name: string;
  code?: string;
}

/**
 * Returns list of sub-organizations (with optional code) for a given company, management and organization
 */
export function getSubOrganizationOptionsForOrg(
  companyCode: CompanyCode,
  managementName: string,
  orgName: string,
  tree: OrganizationHierarchyTree = ORGANIZATION_HIERARCHY
): SubOrganizationOption[] {
  const companyManagements = tree[companyCode] || [];
  const foundMgt = companyManagements.find(m => m.name === managementName);
  if (!foundMgt) return [];
  const foundOrg = foundMgt.organizations.find(o => o.name === orgName);
  if (!foundOrg) return [];
  return foundOrg.subOrganizations.map(so => ({
    name: so.name,
    ...(so.code ? { code: so.code } : {})
  }));
}

/**
 * Returns list of sub-organizations for a given company, management and organization
 */
export function getSubOrganizationsForOrg(
  companyCode: CompanyCode,
  managementName: string,
  orgName: string,
  tree: OrganizationHierarchyTree = ORGANIZATION_HIERARCHY
): string[] {
  const companyManagements = tree[companyCode] || [];
  const foundMgt = companyManagements.find(m => m.name === managementName);
  if (!foundMgt) return [];
  const foundOrg = foundMgt.organizations.find(o => o.name === orgName);
  if (!foundOrg) return [];
  return foundOrg.subOrganizations.map(so => so.name);
}

/**
 * Returns list of 5th layer items for a given sub-organization
 */
export function getLayer5ForSubOrg(
  companyCode: CompanyCode,
  managementName: string,
  orgName: string,
  subOrgName: string,
  tree: OrganizationHierarchyTree = ORGANIZATION_HIERARCHY
): string[] {
  const companyManagements = tree[companyCode] || [];
  const foundMgt = companyManagements.find(m => m.name === managementName);
  if (!foundMgt) return [];
  const foundOrg = foundMgt.organizations.find(o => o.name === orgName);
  if (!foundOrg) return [];
  const foundSubOrg = foundOrg.subOrganizations.find(so => so.name === subOrgName);
  if (!foundSubOrg) return [];
  return foundSubOrg.layer5 || [];
}

/**
 * Checks whether a position's 5-level organizational hierarchy exists in organizationHierarchy.json
 */
export function isPositionInHierarchy(p: {
  company: CompanyCode;
  management?: string;
  organization?: string;
  subOrganization?: string;
  layer5?: string;
}): boolean {
  const companyManagements = ORGANIZATION_HIERARCHY[p.company] || [];
  if (!p.management) return false;
  const foundMgt = companyManagements.find(m => m.name === p.management);
  if (!foundMgt) return false;

  if (!p.organization) return true;
  const foundOrg = foundMgt.organizations.find(o => o.name === p.organization);
  if (!foundOrg) return false;

  if (!p.subOrganization) return true;
  const foundSubOrg = foundOrg.subOrganizations.find(so => so.name === p.subOrganization);
  if (!foundSubOrg) return false;

  if (!p.layer5) return true;
  return (foundSubOrg.layer5 || []).includes(p.layer5);
}

/**
 * Build standard hierarchical breadcrumb string
 */
export function buildHierarchyBreadcrumb(parts: {
  management?: string;
  organization?: string;
  subOrganization?: string;
  layer5?: string;
}): string {
  const list = [parts.management, parts.organization, parts.subOrganization, parts.layer5].filter(Boolean);
  return list.join(' › ');
}
