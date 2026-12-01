import {
  coreServices,
  createBackendPlugin,
} from '@backstage/backend-plugin-api';
import express from 'express';
import { Knex } from 'knex';

let sharedKnex: Knex | null = null;
let sharedLogger: { warn: (msg: string, meta?: any) => void } | null = null;

async function ensureEnterpriseTables(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('idp_users_and_logins'))) {
    await knex.schema.createTable('idp_users_and_logins', table => {
      table.increments('id').primary();
      table.string('user_entity_ref', 255).notNullable().unique();
      table.string('github_username', 255).nullable();
      table.string('email', 255).nullable();
      table.string('display_name', 255).nullable();
      table.string('verified_role', 64).notNullable();
      table.text('ownership_groups').notNullable();
      table.integer('login_count').notNullable().defaultTo(1);
      table.timestamp('last_login_at').defaultTo(knex.fn.now());
      table.timestamp('created_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('idp_user_preferences'))) {
    await knex.schema.createTable('idp_user_preferences', table => {
      table.string('user_entity_ref', 255).primary();
      table.string('active_persona', 64).notNullable().defaultTo('developer');
      table.string('default_dashboard_tab', 64).nullable();
      table.string('preferred_cloud', 32).notNullable().defaultTo('azure');
      table.timestamp('updated_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('idp_rbac_audit_logs'))) {
    await knex.schema.createTable('idp_rbac_audit_logs', table => {
      table.increments('id').primary();
      table.string('user_entity_ref', 255).notNullable();
      table.string('email', 255).nullable();
      table.string('verified_role', 64).notNullable();
      table.string('active_persona', 64).notNullable();
      table.string('action_type', 64).notNullable();
      table.string('target_resource', 512).nullable();
      table.string('status', 32).notNullable();
      table.text('metadata').nullable();
      table.timestamp('created_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('idp_ai_conversations'))) {
    await knex.schema.createTable('idp_ai_conversations', table => {
      table.string('session_id', 128).primary();
      table.string('user_entity_ref', 255).notNullable();
      table.string('title', 255).nullable();
      table.string('persona_at_start', 64).notNullable();
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('idp_ai_messages'))) {
    await knex.schema.createTable('idp_ai_messages', table => {
      table.increments('id').primary();
      table.string('session_id', 128).notNullable().index();
      table.string('sender', 32).notNullable();
      table.text('message_text').notNullable();
      table.string('model_used', 128).nullable();
      table.string('tool_called', 128).nullable();
      table.integer('prompt_tokens').nullable();
      table.integer('completion_tokens').nullable();
      table.timestamp('created_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('idp_provisioned_deployments'))) {
    await knex.schema.createTable('idp_provisioned_deployments', table => {
      table.increments('id').primary();
      table.string('deployment_name', 255).notNullable();
      table.string('template_id', 255).notNullable();
      table.string('cloud_provider', 64).notNullable();
      table.string('environment', 64).nullable();
      table.string('resource_url', 1024).nullable();
      table.string('repo_url', 1024).nullable();
      table.string('owner_group', 255).nullable();
      table.string('created_by', 255).notNullable();
      table.string('persona_used', 64).notNullable();
      table.string('status', 64).notNullable();
      table.text('details').nullable();
      table.timestamp('created_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('idp_finops_cost_snapshots'))) {
    await knex.schema.createTable('idp_finops_cost_snapshots', table => {
      table.increments('id').primary();
      table.string('snapshot_date', 32).notNullable();
      table.string('provider', 64).notNullable();
      table.string('scope', 255).notNullable();
      table.decimal('daily_cost_usd', 12, 4).notNullable().defaultTo(0);
      table.decimal('mtd_cost_usd', 12, 4).notNullable().defaultTo(0);
      table.decimal('forecast_usd', 12, 4).nullable();
      table.string('currency', 16).notNullable().defaultTo('USD');
      table.text('raw_breakdown').nullable();
      table.timestamp('created_at').defaultTo(knex.fn.now());
    });
  }
}

export async function recordUserLogin(params: {
  userEntityRef: string;
  githubUsername?: string;
  email?: string;
  displayName?: string;
  verifiedRole: string;
  ownershipGroups: string[];
}): Promise<void> {
  if (!sharedKnex) return;
  try {
    const existing = await sharedKnex('idp_users_and_logins')
      .where({ user_entity_ref: params.userEntityRef })
      .first();

    if (existing) {
      await sharedKnex('idp_users_and_logins')
        .where({ user_entity_ref: params.userEntityRef })
        .update({
          github_username: params.githubUsername || existing.github_username,
          email: params.email || existing.email,
          display_name: params.displayName || existing.display_name,
          verified_role: params.verifiedRole,
          ownership_groups: JSON.stringify(params.ownershipGroups),
          login_count: (existing.login_count || 0) + 1,
          last_login_at: sharedKnex.fn.now(),
        });
    } else {
      await sharedKnex('idp_users_and_logins').insert({
        user_entity_ref: params.userEntityRef,
        github_username: params.githubUsername || null,
        email: params.email || null,
        display_name: params.displayName || null,
        verified_role: params.verifiedRole,
        ownership_groups: JSON.stringify(params.ownershipGroups),
        login_count: 1,
      });
    }

    await recordRbacAudit({
      userEntityRef: params.userEntityRef,
      email: params.email,
      verifiedRole: params.verifiedRole,
      activePersona: params.verifiedRole,
      actionType: 'LOGIN',
      targetResource: 'github-oauth',
      status: 'ALLOWED',
      metadata: { ownershipGroups: params.ownershipGroups },
    });
  } catch (err) {
    sharedLogger?.warn('Failed to record user login in enterprise DB', { err: String(err) });
  }
}

export async function recordRbacAudit(params: {
  userEntityRef: string;
  email?: string;
  verifiedRole: string;
  activePersona: string;
  actionType: string;
  targetResource?: string;
  status: 'ALLOWED' | 'DENIED' | 'SUCCESS' | 'FAILED';
  metadata?: Record<string, any>;
}): Promise<void> {
  if (!sharedKnex) return;
  try {
    await sharedKnex('idp_rbac_audit_logs').insert({
      user_entity_ref: params.userEntityRef,
      email: params.email || null,
      verified_role: params.verifiedRole,
      active_persona: params.activePersona,
      action_type: params.actionType,
      target_resource: params.targetResource || null,
      status: params.status,
      metadata: params.metadata ? JSON.stringify(params.metadata) : null,
    });
  } catch (err) {
    sharedLogger?.warn('Failed to record RBAC audit log', { err: String(err) });
  }
}

export async function recordAiChatExchange(params: {
  sessionId: string;
  userEntityRef: string;
  personaAtStart: string;
  userMessage: string;
  assistantReply: string;
  modelUsed?: string;
  toolCalled?: string;
  promptTokens?: number;
  completionTokens?: number;
}): Promise<void> {
  if (!sharedKnex) return;
  try {
    const existing = await sharedKnex('idp_ai_conversations')
      .where({ session_id: params.sessionId })
      .first();

    if (!existing) {
      await sharedKnex('idp_ai_conversations').insert({
        session_id: params.sessionId,
        user_entity_ref: params.userEntityRef,
        title: params.userMessage.slice(0, 120),
        persona_at_start: params.personaAtStart,
      });
    } else {
      await sharedKnex('idp_ai_conversations')
        .where({ session_id: params.sessionId })
        .update({ updated_at: sharedKnex.fn.now() });
    }

    await sharedKnex('idp_ai_messages').insert([
      {
        session_id: params.sessionId,
        sender: 'user',
        message_text: params.userMessage,
        model_used: params.modelUsed || null,
        tool_called: null,
      },
      {
        session_id: params.sessionId,
        sender: 'assistant',
        message_text: params.assistantReply,
        model_used: params.modelUsed || null,
        tool_called: params.toolCalled || null,
        prompt_tokens: params.promptTokens ?? null,
        completion_tokens: params.completionTokens ?? null,
      },
    ]);
  } catch (err) {
    sharedLogger?.warn('Failed to record AI chat exchange', { err: String(err) });
  }
}

export async function recordProvisionedDeployment(params: {
  deploymentName: string;
  templateId: string;
  cloudProvider: string;
  environment?: string;
  resourceUrl?: string;
  repoUrl?: string;
  ownerGroup?: string;
  createdBy: string;
  personaUsed: string;
  status: string;
  details?: Record<string, any>;
}): Promise<void> {
  if (!sharedKnex) return;
  try {
    await sharedKnex('idp_provisioned_deployments').insert({
      deployment_name: params.deploymentName,
      template_id: params.templateId,
      cloud_provider: params.cloudProvider,
      environment: params.environment || null,
      resource_url: params.resourceUrl || null,
      repo_url: params.repoUrl || null,
      owner_group: params.ownerGroup || null,
      created_by: params.createdBy,
      persona_used: params.personaUsed,
      status: params.status,
      details: params.details ? JSON.stringify(params.details) : null,
    });
  } catch (err) {
    sharedLogger?.warn('Failed to record provisioned deployment', { err: String(err) });
  }
}

export async function recordFinopsCostSnapshot(params: {
  snapshotDate: string;
  provider: string;
  scope: string;
  dailyCostUsd: number;
  mtdCostUsd: number;
  forecastUsd?: number;
  currency?: string;
  rawBreakdown?: Record<string, any>;
}): Promise<void> {
  if (!sharedKnex) return;
  try {
    await sharedKnex('idp_finops_cost_snapshots').insert({
      snapshot_date: params.snapshotDate,
      provider: params.provider,
      scope: params.scope,
      daily_cost_usd: params.dailyCostUsd,
      mtd_cost_usd: params.mtdCostUsd,
      forecast_usd: params.forecastUsd ?? null,
      currency: params.currency || 'USD',
      raw_breakdown: params.rawBreakdown ? JSON.stringify(params.rawBreakdown) : null,
    });
  } catch (err) {
    sharedLogger?.warn('Failed to record FinOps cost snapshot', { err: String(err) });
  }
}

export const enterpriseDatabasePlugin = createBackendPlugin({
  pluginId: 'enterprise-db',
  register(env) {
    env.registerInit({
      deps: {
        database: coreServices.database,
        httpRouter: coreServices.httpRouter,
        logger: coreServices.logger,
      },
      async init({ database, httpRouter, logger }) {
        const knex = await database.getClient();
        sharedKnex = knex;
        sharedLogger = logger;

        await ensureEnterpriseTables(knex);
        logger.info('Enterprise IDP database tables initialized successfully');

        const router = express.Router();
        router.use(express.json());

        router.get('/health', (_req, res) => {
          res.json({
            ok: true,
            client: knex.client?.config?.client || 'unknown',
          });
        });

        router.get('/logins', async (_req, res) => {
          const rows = await knex('idp_users_and_logins')
            .orderBy('last_login_at', 'desc')
            .limit(100);
          res.json({ items: rows });
        });

        router.get('/audit-logs', async (_req, res) => {
          const rows = await knex('idp_rbac_audit_logs')
            .orderBy('created_at', 'desc')
            .limit(100);
          res.json({ items: rows });
        });

        router.get('/ai-history', async (req, res) => {
          const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : undefined;
          if (sessionId) {
            const messages = await knex('idp_ai_messages')
              .where({ session_id: sessionId })
              .orderBy('id', 'asc');
            return res.json({ sessionId, messages });
          }
          const sessions = await knex('idp_ai_conversations')
            .orderBy('updated_at', 'desc')
            .limit(50);
          return res.json({ sessions });
        });

        router.get('/deployments', async (_req, res) => {
          const rows = await knex('idp_provisioned_deployments')
            .orderBy('created_at', 'desc')
            .limit(100);
          res.json({ items: rows });
        });

        router.get('/finops-snapshots', async (_req, res) => {
          const rows = await knex('idp_finops_cost_snapshots')
            .orderBy('created_at', 'desc')
            .limit(100);
          res.json({ items: rows });
        });

        router.get('/preferences', async (req, res) => {
          const userRef = typeof req.query.userEntityRef === 'string' ? req.query.userEntityRef : '';
          if (!userRef) {
            return res.status(400).json({ error: 'userEntityRef is required' });
          }
          const pref = await knex('idp_user_preferences')
            .where({ user_entity_ref: userRef })
            .first();
          return res.json({ preference: pref || null });
        });

        router.post('/preferences', async (req, res) => {
          const { userEntityRef, activePersona, defaultDashboardTab, preferredCloud } = req.body || {};
          if (!userEntityRef) {
            return res.status(400).json({ error: 'userEntityRef is required' });
          }
          const existing = await knex('idp_user_preferences')
            .where({ user_entity_ref: userEntityRef })
            .first();
          if (existing) {
            await knex('idp_user_preferences')
              .where({ user_entity_ref: userEntityRef })
              .update({
                active_persona: activePersona || existing.active_persona,
                default_dashboard_tab: defaultDashboardTab ?? existing.default_dashboard_tab,
                preferred_cloud: preferredCloud || existing.preferred_cloud,
                updated_at: knex.fn.now(),
              });
          } else {
            await knex('idp_user_preferences').insert({
              user_entity_ref: userEntityRef,
              active_persona: activePersona || 'developer',
              default_dashboard_tab: defaultDashboardTab || null,
              preferred_cloud: preferredCloud || 'azure',
            });
          }
          const updated = await knex('idp_user_preferences')
            .where({ user_entity_ref: userEntityRef })
            .first();
          return res.json({ preference: updated });
        });

        httpRouter.use(router);
        httpRouter.addAuthPolicy({ path: '/', allow: 'unauthenticated' });
      },
    });
  },
});
