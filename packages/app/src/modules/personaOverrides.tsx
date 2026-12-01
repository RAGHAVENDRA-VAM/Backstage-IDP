import React from 'react';
import {
  ApiBlueprint,
  coreExtensionData,
  OverridableFrontendPlugin,
} from '@backstage/frontend-plugin-api';
import { Box, Chip, Typography } from '@material-ui/core';
import Alert from '@material-ui/lab/Alert';
import LockIcon from '@material-ui/icons/Lock';
import VerifiedUserIcon from '@material-ui/icons/VerifiedUser';
import { useUserRole, UserRole, ROLES } from './RoleContext';

const INFRA_TAGS = ['infra-provisioning', 'terraform'];

function getActiveUiRole(): UserRole {
  try {
    const stored = localStorage.getItem('shield_idp_active_role') as UserRole | null;
    if (stored && stored in ROLES) {
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return 'developer';
}

function isInfraTemplateEntity(entity: any): boolean {
  if (!entity || entity.kind !== 'Template') return false;
  const tags: string[] = Array.isArray(entity.metadata?.tags)
    ? entity.metadata.tags.map((t: any) => String(t).toLowerCase())
    : [];
  const name = String(entity.metadata?.name || '').toLowerCase();
  return (
    tags.some(t => INFRA_TAGS.includes(t)) ||
    name.includes('terraform') ||
    name.includes('infra-provisioning')
  );
}

function filterTemplateEntitiesForPersona<T extends { kind?: string }>(items: T[]): T[] {
  const activeRole = getActiveUiRole();
  if (activeRole === 'platform-engineer' || activeRole === 'developer-lead') {
    return items;
  }
  if (activeRole === 'finops') {
    return items.filter(item => item?.kind !== 'Template');
  }
  // Regular developer: hide infra-provisioning & terraform templates
  return items.filter(item => !isInfraTemplateEntity(item));
}

function wrapCatalogApiWithPersonaFilter(innerApi: any): any {
  return new Proxy(innerApi, {
    get(target, prop, receiver) {
      if (prop === 'getEntities') {
        return async (...args: any[]) => {
          const result = await target.getEntities(...args);
          if (result && Array.isArray(result.items)) {
            return {
              ...result,
              items: filterTemplateEntitiesForPersona(result.items),
            };
          }
          return result;
        };
      }
      if (prop === 'queryEntities') {
        return async (...args: any[]) => {
          const result = await target.queryEntities(...args);
          if (result && Array.isArray(result.items)) {
            return {
              ...result,
              items: filterTemplateEntitiesForPersona(result.items),
            };
          }
          return result;
        };
      }
      if (prop === 'getEntitiesByRefs') {
        return async (...args: any[]) => {
          const result = await target.getEntitiesByRefs(...args);
          if (result && Array.isArray(result.items)) {
            const activeRole = getActiveUiRole();
            return {
              ...result,
              items: result.items.map((item: any) => {
                if (!item) return item;
                if (activeRole === 'finops' && item.kind === 'Template') return undefined;
                if (activeRole === 'developer' && isInfraTemplateEntity(item)) return undefined;
                return item;
              }),
            };
          }
          return result;
        };
      }
      const value = Reflect.get(target, prop, receiver);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

const PersonaTemplatesWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { role, verifiedRole, roleInfo } = useUserRole();

  const canSeeInfra = role === 'platform-engineer' || role === 'developer-lead';
  const isFinOps = role === 'finops';

  return (
    <Box>
      <Box
        mx={3}
        mt={2}
        mb={1}
        p={1.5}
        display="flex"
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        style={{
          gap: 12,
          borderRadius: 8,
          backgroundColor: canSeeInfra ? '#f0fdf4' : isFinOps ? '#fef2f2' : '#eff6ff',
          border: `1px solid ${canSeeInfra ? '#bbf7d0' : isFinOps ? '#fecaca' : '#bfdbfe'}`,
        }}
      >
        <Box display="flex" alignItems="center" style={{ gap: 10 }}>
          {canSeeInfra ? (
            <VerifiedUserIcon style={{ color: '#16a34a', fontSize: 20 }} />
          ) : (
            <LockIcon style={{ color: isFinOps ? '#dc2626' : '#2563eb', fontSize: 20 }} />
          )}
          <Typography variant="body2" style={{ fontWeight: 600, color: '#0f172a' }}>
            {role === 'platform-engineer' &&
              'Platform Engineer Access: All Golden Path, Application & Infrastructure Provisioning (Terraform) templates enabled.'}
            {role === 'developer-lead' &&
              'Developer Tech Lead Access: Application templates plus Infrastructure Provisioning & Terraform templates enabled.'}
            {role === 'developer' &&
              'Software Developer Access: Showing Application, Service & Work Item templates only. Terraform / Infrastructure Provisioning templates are restricted to Tech Leads & Platform Engineers.'}
            {role === 'finops' &&
              'FinOps Persona Active: Self-service Scaffolder template creation is restricted for FinOps users.'}
          </Typography>
        </Box>
        <Chip
          size="small"
          label={
            role !== verifiedRole
              ? `UI Mode: ${roleInfo.title} (GitHub: ${ROLES[verifiedRole].title})`
              : `Active Role: ${roleInfo.title}`
          }
          style={{
            backgroundColor: roleInfo.color,
            color: '#ffffff',
            fontWeight: 700,
          }}
        />
      </Box>

      {isFinOps ? (
        <Box p={3}>
          <Alert severity="warning">
            <strong>Self-Service Templates Restricted:</strong> Switch Persona Access Mode in the left sidebar to{' '}
            <strong>Developer</strong>, <strong>Developer Tech Lead</strong>, or <strong>Platform Engineer</strong> to
            preview or execute Golden Path templates.
          </Alert>
        </Box>
      ) : (
        <Box key={role}>{children}</Box>
      )}
    </Box>
  );
};

export function withPersonaCatalogOverrides<T extends OverridableFrontendPlugin<any, any, any>>(
  plugin: T,
): T {
  return plugin.withOverrides({
    extensions: [
      plugin.getExtension('api:catalog').override({
        factory(originalFactory: any) {
          const original = originalFactory();
          const origFactoryObj = original.get(ApiBlueprint.dataRefs.factory);
          if (!origFactoryObj) {
            return original;
          }
          const wrappedFactory = {
            ...origFactoryObj,
            factory: (deps: any) => {
              const innerApi = origFactoryObj.factory(deps);
              return wrapCatalogApiWithPersonaFilter(innerApi);
            },
          };
          return [
            ...Array.from(original).filter(
              (item: any) => item.id !== ApiBlueprint.dataRefs.factory.id,
            ),
            ApiBlueprint.dataRefs.factory(wrappedFactory),
          ];
        },
      }),
    ],
  }) as T;
}

export function withPersonaScaffolderOverrides<T extends OverridableFrontendPlugin<any, any, any>>(
  plugin: T,
): T {
  return plugin.withOverrides({
    extensions: [
      plugin.getExtension('sub-page:scaffolder/templates').override({
        factory(originalFactory: any) {
          const original = originalFactory();
          const origElement = original.get(coreExtensionData.reactElement);
          if (!origElement) {
            return original;
          }
          return [
            ...Array.from(original).filter(
              (item: any) => item.id !== coreExtensionData.reactElement.id,
            ),
            coreExtensionData.reactElement(
              <PersonaTemplatesWrapper>{origElement}</PersonaTemplatesWrapper>,
            ),
          ];
        },
      }),
    ],
  }) as T;
}
