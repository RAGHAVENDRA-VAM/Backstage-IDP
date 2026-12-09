import { createBackendModule } from '@backstage/backend-plugin-api';
import {
  AuthorizeResult,
  PolicyDecision,
  isPermission,
} from '@backstage/plugin-permission-common';
import {
  PermissionPolicy,
  PolicyQuery,
  PolicyQueryUser,
} from '@backstage/plugin-permission-node';
import { policyExtensionPoint } from '@backstage/plugin-permission-node/alpha';
import { catalogEntityReadPermission } from '@backstage/plugin-catalog-common/alpha';
import {
  catalogConditions,
  createCatalogConditionalDecision,
} from '@backstage/plugin-catalog-backend/alpha';
import { taskCreatePermission } from '@backstage/plugin-scaffolder-common/alpha';

/**
 * Enterprise RBAC Permission Policy:
 * - Platform Engineers (`group:default/platform-engineering`): full access to all templates and actions.
 * - Developer Tech Leads (`group:default/developer-leads`): access to all app + infra-provisioning/terraform templates.
 * - Regular Developers (`group:default/developers` / guest / unauthenticated): blocked from seeing or running
 *   infrastructure provisioning & Terraform templates in `/create` and catalog APIs.
 * - FinOps (`group:default/finops`): hidden templates and blocked scaffolder task creation.
 */
class EnterprisePermissionPolicy implements PermissionPolicy {
  async handle(
    request: PolicyQuery,
    user?: PolicyQueryUser,
  ): Promise<PolicyDecision> {
    const ownershipRefs = (user?.info?.ownershipEntityRefs || []).map(r =>
      r.toLowerCase(),
    );

    const isPlatformEngineer = ownershipRefs.includes(
      'group:default/platform-engineering',
    );
    const isDeveloperLead = ownershipRefs.includes(
      'group:default/developer-leads',
    );
    const isGuest =
      !user ||
      user.info?.userEntityRef?.toLowerCase() === 'user:default/guest' ||
      (ownershipRefs.length === 1 && ownershipRefs[0] === 'user:default/guest');

    if (isGuest) {
      if (isPermission(request.permission, taskCreatePermission)) {
        return { result: AuthorizeResult.DENY };
      }
      if (isPermission(request.permission, catalogEntityReadPermission)) {
        return createCatalogConditionalDecision(request.permission, {
          not: catalogConditions.isEntityKind({ kinds: ['Template'] }),
        });
      }
      return { result: AuthorizeResult.ALLOW };
    }

    const isFinOpsOnly =
      ownershipRefs.includes('group:default/finops') &&
      !isPlatformEngineer &&
      !isDeveloperLead;

    if (isPlatformEngineer || isDeveloperLead) {
      return { result: AuthorizeResult.ALLOW };
    }

    if (isFinOpsOnly) {
      if (isPermission(request.permission, taskCreatePermission)) {
        return { result: AuthorizeResult.DENY };
      }
      if (isPermission(request.permission, catalogEntityReadPermission)) {
        return createCatalogConditionalDecision(request.permission, {
          not: catalogConditions.isEntityKind({ kinds: ['Template'] }),
        });
      }
      return { result: AuthorizeResult.ALLOW };
    }

    // Regular developers & guests: hide infra-provisioning & terraform templates
    if (isPermission(request.permission, catalogEntityReadPermission)) {
      return createCatalogConditionalDecision(request.permission, {
        not: {
          allOf: [
            catalogConditions.isEntityKind({ kinds: ['Template'] }),
            {
              anyOf: [
                catalogConditions.hasMetadata({
                  key: 'tags',
                  value: 'infra-provisioning',
                }),
                catalogConditions.hasMetadata({
                  key: 'tags',
                  value: 'terraform',
                }),
              ],
            },
          ],
        },
      });
    }

    return { result: AuthorizeResult.ALLOW };
  }
}

export const enterprisePermissionPolicyModule = createBackendModule({
  pluginId: 'permission',
  moduleId: 'enterprise-policy',
  register(reg) {
    reg.registerInit({
      deps: { policy: policyExtensionPoint },
      async init({ policy }) {
        policy.setPolicy(new EnterprisePermissionPolicy());
      },
    });
  },
});
