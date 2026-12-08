/*
 * Hi!
 *
 * Note that this is an EXAMPLE Backstage backend. Please check the README.
 *
 * Happy hacking!
 */

import * as dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

import { createBackend } from '@backstage/backend-defaults';
import { DatabaseManager } from '@backstage/backend-defaults/database';
import { ConfigReader } from '@backstage/config';
import { createServiceFactory, coreServices } from '@backstage/backend-plugin-api';

// Dynamic Enterprise Database Service Factory:
// Automatically connects to Azure / Cloud PostgreSQL when PGHOST, PGUSER, and PGDATABASE env vars are set;
// safely falls back to in-memory SQLite when PostgreSQL env vars are not yet configured.
const enterpriseDatabaseServiceFactory = createServiceFactory({
  service: coreServices.database,
  deps: {
    config: coreServices.rootConfig,
    lifecycle: coreServices.lifecycle,
    logger: coreServices.logger,
    pluginMetadata: coreServices.pluginMetadata,
    rootLifecycle: coreServices.rootLifecycle,
    rootLogger: coreServices.rootLogger,
  },
  async createRootContext({ config, rootLifecycle, rootLogger }) {
    const pgHost = process.env.PGHOST?.trim();
    const pgUser = process.env.PGUSER?.trim();
    const pgDatabase = process.env.PGDATABASE?.trim();

    if (pgHost && pgUser && pgDatabase) {
      const pgPort = parseInt(process.env.PGPORT || '5432', 10) || 5432;
      const pgSsl = process.env.PGSSL === 'false' ? false : { rejectUnauthorized: false };
      rootLogger.info(`Connecting Backstage IDP to PostgreSQL (${pgHost}:${pgPort}/${pgDatabase})`);
      return DatabaseManager.fromConfig(
        new ConfigReader({
          backend: {
            database: {
              client: 'pg',
              connection: {
                host: pgHost,
                port: pgPort,
                user: pgUser,
                password: process.env.PGPASSWORD || '',
                database: pgDatabase,
                ssl: pgSsl,
              },
            },
          },
        }),
        { rootLifecycle, rootLogger },
      );
    }

    const fallbackConfig = config.getOptional('backend.database')
      ? config
      : new ConfigReader({
          backend: {
            database: { client: 'better-sqlite3', connection: ':memory:' },
          },
        });
    return DatabaseManager.fromConfig(fallbackConfig, { rootLifecycle, rootLogger });
  },
  async factory({ pluginMetadata, lifecycle, logger }, databaseManager) {
    return databaseManager.forPlugin(pluginMetadata.getId(), {
      lifecycle,
      logger,
    });
  },
});

const backend = createBackend();
backend.add(enterpriseDatabaseServiceFactory);

backend.add(import('@backstage/plugin-app-backend'));
backend.add(import('@backstage/plugin-proxy-backend'));

import { createBackendModule, coreServices } from '@backstage/backend-plugin-api';
import { scaffolderActionsExtensionPoint } from '@backstage/plugin-scaffolder-node';
import { createAzureWorkItemAction } from './actions/azureWorkItem';
import { createAzureSecretsAction } from './actions/azureSecrets';
import { createAzureSecretsPushAction } from './actions/azureSecretsPush';
import { createAzureAppDeployAction } from './actions/azureAppDeploy';
import { createAzurePipelineTriggerAction } from './actions/azurePipelineTrigger';
import {
  createGuidewireDeployAction,
  createTeamCityBuildAction,
} from './actions/guidewireDeploy';

const scaffolderModuleCustomActions = createBackendModule({
  pluginId: 'scaffolder',
  moduleId: 'custom-actions',
  register(env) {
    env.registerInit({
      deps: {
        scaffolder: scaffolderActionsExtensionPoint,
        config: coreServices.rootConfig,
      },
      async init({ scaffolder, config }) {
        scaffolder.addActions(createAzureWorkItemAction({ config }));
        scaffolder.addActions(createAzureSecretsAction());
        scaffolder.addActions(createAzureSecretsPushAction());
        scaffolder.addActions(createAzureAppDeployAction({ config }));
        scaffolder.addActions(createAzurePipelineTriggerAction({ config }));
        scaffolder.addActions(createGuidewireDeployAction());
        scaffolder.addActions(createTeamCityBuildAction());
      },
    });
  },
});

// Scaffolder
backend.add(import('@backstage/plugin-scaffolder-backend'));
backend.add(import('@backstage/plugin-scaffolder-backend-module-github'));
backend.add(import('@backstage/plugin-scaffolder-backend-module-notifications'));
backend.add(scaffolderModuleCustomActions);

// TechDocs
backend.add(import('@backstage/plugin-techdocs-backend'));

// GitHub authentication
import {
  authProvidersExtensionPoint,
  createOAuthProviderFactory,
  commonSignInResolvers,
  createSignInResolverFactory,
} from '@backstage/plugin-auth-node';

import {
  githubAuthenticator,
  githubSignInResolvers,
} from '@backstage/plugin-auth-backend-module-github-provider';

const enterpriseCustomResolver = createSignInResolverFactory({
  create() {
    return async (info, ctx) => {
      const username = (info.result as any)?.fullProfile?.username;
      const email = info.profile.email;

      // 1. Try mapping by GitHub username (lowercase, exact, or via annotations)
      if (username) {
        try {
          return await ctx.signInWithCatalogUser({
            filter: {
              'metadata.name': [username.toLowerCase(), username],
            },
          });
        } catch (e: any) {
          if (e.name !== 'NotFoundError') throw e;
        }

        try {
          return await ctx.signInWithCatalogUser({
            filter: {
              'metadata.annotations.github.com/user-login': [
                username.toLowerCase(),
                username,
                username.toUpperCase(),
              ],
            },
          });
        } catch (e: any) {
          if (e.name !== 'NotFoundError') throw e;
        }
      }

      // 2. Try mapping by GitHub email gracefully
      if (email) {
        try {
          return await ctx.signInWithCatalogUser({
            filter: {
              'spec.profile.email': [email.toLowerCase(), email],
            },
          });
        } catch (e: any) {
          if (e.name !== 'NotFoundError') throw e;
        }
      }

      // 3. Fallback: If no catalog profile exists, determine ownership entity ref
      const fallbackId = (username || email?.split('@')[0] || 'guest').toLowerCase();

      // Map known members to their corresponding group entity ref
      const finopsLogins = ['hari-var', 'shaikzaheer', 'hari.ponnamanda@valuemomentum.com', 'shaik.zaheer@valuemomentum.com'];
      const devLeadLogins: string[] = [];
      const devLogins = ['shashanktu', 'mohansai001', 'shashank.tudum@valuemomentum.com', 'mohansai.ande@valuemomentum.com'];

      let groupRef = 'group:default/platform-engineering';
      const normalizedEmail = email?.toLowerCase() || '';
      if (devLeadLogins.includes(fallbackId) || (normalizedEmail && devLeadLogins.includes(normalizedEmail))) {
        groupRef = 'group:default/developer-leads';
      } else if (devLogins.includes(fallbackId) || (normalizedEmail && devLogins.includes(normalizedEmail))) {
        groupRef = 'group:default/developers';
      } else if (finopsLogins.includes(fallbackId) || (normalizedEmail && finopsLogins.includes(normalizedEmail))) {
        groupRef = 'group:default/finops';
      }

      const entRefs = groupRef === 'group:default/developer-leads'
        ? [`user:default/${fallbackId}`, groupRef, 'group:default/developers']
        : [`user:default/${fallbackId}`, groupRef];

      const verifiedRole =
        groupRef === 'group:default/platform-engineering'
          ? 'platform-engineer'
          : groupRef === 'group:default/developer-leads'
          ? 'developer-lead'
          : groupRef === 'group:default/finops'
          ? 'finops'
          : 'developer';

      void recordUserLogin({
        userEntityRef: `user:default/${fallbackId}`,
        githubUsername: username,
        email: info.profile.email,
        displayName: info.profile.displayName,
        verifiedRole,
        ownershipGroups: entRefs,
      });

      return ctx.issueToken({
        claims: {
          sub: `user:default/${fallbackId}`,
          ent: entRefs,
        },
      });
    };
  },
});

const customGithubProvider = createBackendModule({
  pluginId: 'auth',
  moduleId: 'github-provider',

  register(reg) {
    reg.registerInit({
      deps: {
        providers: authProvidersExtensionPoint,
      },

      async init({ providers }) {
        providers.registerProvider({
          providerId: 'github',

          factory: createOAuthProviderFactory({
            authenticator: githubAuthenticator,

            signInResolverFactories: {
              ...githubSignInResolvers,
              ...commonSignInResolvers,
              enterpriseCustomResolver,
            },
          }),
        });
      },
    });
  },
});

// Auth
backend.add(import('@backstage/plugin-auth-backend'));
backend.add(import('@backstage/plugin-auth-backend-module-guest-provider'));
backend.add(customGithubProvider);

// Terraform
backend.add(import('@globallogicuki/backstage-plugin-terraform-backend'));

// Catalog
backend.add(import('@backstage/plugin-catalog-backend'));
backend.add(import('@backstage/plugin-catalog-backend-module-github'));

backend.add(
  import('@backstage/plugin-catalog-backend-module-scaffolder-entity-model'),
);

backend.add(import('@backstage/plugin-catalog-backend-module-logs'));

// Permission
import { enterprisePermissionPolicyModule } from './modules/enterprisePermissionPolicy';

backend.add(import('@backstage/plugin-permission-backend'));
backend.add(enterprisePermissionPolicyModule);

// Search
backend.add(import('@backstage/plugin-search-backend'));

// Search engine
backend.add(import('@backstage/plugin-search-backend-module-pg'));

// Search collators
backend.add(import('@backstage/plugin-search-backend-module-catalog'));
backend.add(import('@backstage/plugin-search-backend-module-techdocs'));

// Kubernetes
backend.add(import('@backstage/plugin-kubernetes-backend'));

// User settings
backend.add(import('@backstage/plugin-user-settings-backend'));

// Notifications and signals
backend.add(import('@backstage/plugin-notifications-backend'));
backend.add(import('@backstage/plugin-signals-backend'));

// MCP Actions
backend.add(import('@backstage/plugin-mcp-actions-backend'));

// Azure DevOps and Cloud proxies
import { enterpriseDatabasePlugin, recordUserLogin } from './modules/enterpriseDatabase';
import { kubernetesProxyPlugin } from './modules/kubernetesProxy';
import { guidewireProxyPlugin } from './modules/guidewireProxy';
import { adoProxyPlugin } from './modules/adoProxy';
import { azureDeployProxyPlugin } from './modules/azureDeployProxy';
import { awsDeployProxyPlugin } from './modules/awsDeployProxy';
import { integrationsProxyPlugin } from './modules/integrationsProxy';
import { aiAssistantProxyPlugin } from './modules/aiAssistantProxy';

backend.add(enterpriseDatabasePlugin);
backend.add(kubernetesProxyPlugin);
backend.add(guidewireProxyPlugin);
backend.add(adoProxyPlugin);
backend.add(azureDeployProxyPlugin);
backend.add(awsDeployProxyPlugin);
backend.add(integrationsProxyPlugin);
backend.add(aiAssistantProxyPlugin);

backend.start();