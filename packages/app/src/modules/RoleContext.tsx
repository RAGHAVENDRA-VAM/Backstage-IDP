import React, { createContext, useContext, useState, useEffect } from 'react';
import { useApi, identityApiRef } from '@backstage/core-plugin-api';

export type UserRole = 'platform-engineer' | 'developer-lead' | 'developer' | 'finops';

export interface RoleInfo {
  id: UserRole;
  title: string;
  badge: string;
  color: string;
  description: string;
  allowedTabs: string[];
}

export const ROLES: Record<UserRole, RoleInfo> = {
  'platform-engineer': {
    id: 'platform-engineer',
    title: 'Platform Engineer (Admin)',
    badge: 'Admin Access',
    color: '#059669',
    description: 'Full enterprise IDP control across all repositories, multi-cloud Azure & AWS infrastructure, FinOps, pipelines, observability, and all golden path templates.',
    allowedTabs: [
      'overview',
      'jira',
      'ado',
      'github',
      'cloud',
      'finops',
      'aws-cloud',
      'aws-finops',
      'datadog',
      'kubernetes',
      'guidewire',
      'scaffolder',
      'catalog',
      'techdocs',
    ],
  },
  'developer-lead': {
    id: 'developer-lead',
    title: 'Developer Tech Lead',
    badge: 'Dev Lead + Infra Access',
    color: '#0284c7',
    description: 'Engineering lead workspace: agile tracking, CI/CD, cloud runtime visibility, plus permission to view and execute Terraform & infrastructure provisioning templates.',
    allowedTabs: [
      'overview',
      'jira',
      'ado',
      'github',
      'cloud',
      'aws-cloud',
      'datadog',
      'kubernetes',
      'guidewire',
      'scaffolder',
      'catalog',
      'techdocs',
    ],
  },
  developer: {
    id: 'developer',
    title: 'Software Developer',
    badge: 'Developer Access',
    color: '#2563eb',
    description: 'Focused developer self-service workspace: active microservices, PR reviews, CI/CD workflow status, issue tracking, and application templates (infra provisioning restricted).',
    allowedTabs: [
      'overview',
      'jira',
      'ado',
      'github',
      'datadog',
      'kubernetes',
      'guidewire',
      'scaffolder',
      'catalog',
      'techdocs',
    ],
  },
  finops: {
    id: 'finops',
    title: 'FinOps & Cost Governance',
    badge: 'FinOps Access',
    color: '#9333ea',
    description: 'Dedicated financial operations hub: Azure AI Foundry & AWS Bedrock GenAI unit economics, cloud cost velocity, and budget governance.',
    allowedTabs: [
      'overview',
      'finops',
      'aws-finops',
      'kubernetes',
    ],
  },
};

// Enterprise Organization Persona Mappings by Email
export const ROLE_EMAIL_MAPPINGS: Record<string, UserRole> = {
  // Platform Engineers (Admin Access)
  'raghavendra.lakkamaraju@valuemomentum.com': 'platform-engineer',
  'vamsi.sapireddy@valuemomentum.com': 'platform-engineer',
  'prayanka.gochipatula@valuemomentum.com': 'platform-engineer',
  'pankajk@valuemomentum.com': 'platform-engineer',

  // Developer Workspace
  'shashank.tudum@valuemomentum.com': 'developer',
  'mohansai.ande@valuemomentum.com': 'developer',

  // FinOps & Cost Governance
  'hari.ponnamanda@valuemomentum.com': 'finops',
  'shaik.zaheer@valuemomentum.com': 'finops',
};

// User-Login Fallback Mappings (GitHub Usernames)
export const ROLE_LOGIN_MAPPINGS: Record<string, UserRole> = {
  'raghavendra-vam': 'platform-engineer',
  'vamsi-sapireddy': 'platform-engineer',
  'prayanka-gochipatula': 'platform-engineer',
  'pankaj-kumar': 'platform-engineer',
  'pankajk': 'platform-engineer',
  'shashanktu': 'developer',
  'mohansai001': 'developer',
  'hari-var': 'finops',
  'shaikzaheer': 'finops',
};

// Group-to-Role Mapping based on Backstage catalog groups (org-data.yaml)
export const ROLE_GROUP_MAPPINGS: Record<string, UserRole> = {
  'group:default/platform-engineering': 'platform-engineer',
  'group:default/developer-leads': 'developer-lead',
  'group:default/developers': 'developer',
  'group:default/finops': 'finops',
};

export const resolveRoleForUser = (
  email?: string,
  userRef?: string,
  ownershipEntityRefs?: string[],
): UserRole => {
  // 1. Direct Backstage Catalog Group Membership Resolution (highest priority)
  // Check higher-privilege groups before general groups (a developer-lead is also in developers)
  if (ownershipEntityRefs && ownershipEntityRefs.length > 0) {
    const normalized = ownershipEntityRefs.map(g => g.toLowerCase());
    if (normalized.some(g => g === 'group:default/platform-engineering' || g.includes('platform'))) {
      return 'platform-engineer';
    }
    if (normalized.some(g => g === 'group:default/developer-leads' || g.includes('developer-lead'))) {
      return 'developer-lead';
    }
    if (normalized.some(g => g === 'group:default/developers' || g.includes('developer'))) {
      return 'developer';
    }
    if (normalized.some(g => g === 'group:default/finops' || g.includes('finops'))) {
      return 'finops';
    }
  }

  // 2. Email Address Resolution
  if (email) {
    const normalizedEmail = email.trim().toLowerCase();
    if (ROLE_EMAIL_MAPPINGS[normalizedEmail]) {
      return ROLE_EMAIL_MAPPINGS[normalizedEmail];
    }
  }

  // 3. GitHub Username / User Entity Ref Resolution
  if (userRef) {
    const username = userRef.split('/').pop()?.toLowerCase() || '';
    if (ROLE_LOGIN_MAPPINGS[username]) {
      return ROLE_LOGIN_MAPPINGS[username];
    }
  }

  // Default to developer if unknown user, keeping admin actions safe
  return 'developer';
};

interface RoleContextType {
  role: UserRole;
  verifiedRole: UserRole;
  setRole: (role: UserRole) => void;
  resetToVerifiedRole: () => void;
  roleInfo: RoleInfo;
  isAllowed: (tabOrFeature: string) => boolean;
  userEmail?: string;
  userName?: string;
}

const RoleContext = createContext<RoleContextType>({
  role: 'developer',
  verifiedRole: 'developer',
  setRole: () => {},
  resetToVerifiedRole: () => {},
  roleInfo: ROLES.developer,
  isAllowed: () => true,
});

export const RoleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const identityApi = useApi(identityApiRef);
  const [userEmail, setUserEmail] = useState<string | undefined>(undefined);
  const [userName, setUserName] = useState<string | undefined>(undefined);
  const [userEntityRef, setUserEntityRef] = useState<string | undefined>(undefined);
  const [verifiedRole, setVerifiedRole] = useState<UserRole>('developer');
  const [role, setRoleState] = useState<UserRole>('developer');

  useEffect(() => {
    let isMounted = true;
    async function detectUserRole() {
      try {
        const [profile, identity] = await Promise.all([
          identityApi.getProfileInfo().catch(() => undefined),
          identityApi.getBackstageIdentity().catch(() => undefined),
        ]);

        const email = profile?.email;
        const displayName = profile?.displayName;
        const userRef = identity?.userEntityRef;
        const ownershipRefs = identity?.ownershipEntityRefs || [];

        if (isMounted) {
          if (email) setUserEmail(email);
          if (userRef) setUserEntityRef(userRef);
          if (displayName || userRef) {
            setUserName(displayName || userRef?.split('/').pop());
          }
        }

        const resolved = resolveRoleForUser(email, userRef, ownershipRefs);
        if (isMounted) {
          setVerifiedRole(resolved);
          setRoleState(resolved);
          try {
            localStorage.setItem('shield_idp_active_role', resolved);
          } catch {
            // ignore
          }
        }
      } catch (err) {
        console.error('Failed to resolve persona from identity:', err);
      }
    }

    detectUserRole();
    return () => {
      isMounted = false;
    };
  }, [identityApi]);

  const setRole = (newRole: UserRole) => {
    try {
      localStorage.setItem('shield_idp_active_role', newRole);
    } catch {
      // ignore
    }
    setRoleState(newRole);
    if (userEntityRef) {
      fetch('/api/enterprise-db/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userEntityRef,
          activePersona: newRole,
        }),
      }).catch(() => {});
    }
  };

  const resetToVerifiedRole = () => {
    setRole(verifiedRole);
  };

  const roleInfo = ROLES[role] || ROLES.developer;

  const isAllowed = (tabOrFeature: string): boolean => {
    return roleInfo.allowedTabs.includes(tabOrFeature);
  };

  return (
    <RoleContext.Provider value={{ role, verifiedRole, setRole, resetToVerifiedRole, roleInfo, isAllowed, userEmail, userName }}>
      {children}
    </RoleContext.Provider>
  );
};

export const useUserRole = () => useContext(RoleContext);
