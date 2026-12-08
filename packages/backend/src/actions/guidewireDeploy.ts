import { createTemplateAction } from '@backstage/plugin-scaffolder-node';
import {
  recordProvisionedDeployment,
  recordRbacAudit,
} from '../modules/enterpriseDatabase';

async function getGwcpAccessToken(): Promise<string | null> {
  const tokenUrl = process.env.GWCP_TOKEN_URL?.trim();
  const clientId = process.env.GWCP_CLIENT_ID?.trim();
  const clientSecret = process.env.GWCP_CLIENT_SECRET?.trim();
  if (!tokenUrl || !clientId || !clientSecret) {
    return null;
  }

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
  });

  const res = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!res.ok) {
    throw new Error(`GWCP OAuth2 token request failed with ${res.status}`);
  }
  const data: any = await res.json();
  return data.access_token || null;
}

export function createGuidewireDeployAction() {
  return createTemplateAction({
    id: 'guidewire:planet:deploy',
    description:
      'Triggers a Guidewire Cloud Platform (GWCP) deployment to a target StarSystem and Planet via GCC Deployment API.',
    schema: {
      input: {
        tenantId: z => z.string().describe('GWCP Tenant ID'),
        starsystem: z =>
          z
            .enum(['claimcenter', 'policycenter', 'billingcenter'])
            .describe('Guidewire StarSystem'),
        planet: z =>
          z.enum(['dev', 'qa', 'uat', 'prod']).describe('Target GWCP Planet'),
        releaseVersion: z => z.string().describe('Release or artifact version'),
      },
      output: {
        deploymentId: z => z.string().describe('Deployment ID'),
        status: z => z.string().describe('Deployment status'),
        mode: z => z.string().describe('live or demo'),
      },
    },
    async handler(ctx) {
      const { tenantId, starsystem, planet, releaseVersion } = ctx.input;
      const baseUrl = process.env.GWCP_API_BASE_URL?.replace(/\/+$/, '');
      const deployPath = `/api/v1/tenants/${encodeURIComponent(tenantId)}/starsystems/${encodeURIComponent(starsystem)}/planets/${encodeURIComponent(planet)}/deploy`;

      let deploymentId = `gwcp-${starsystem}-${planet}-${Date.now()}`;
      let status = 'TRIGGERED';
      let mode = 'demo';

      const token = await getGwcpAccessToken().catch(err => {
        ctx.logger.warn(`GWCP OAuth2 token failed: ${err.message}`);
        return null;
      });

      if (baseUrl && token) {
        ctx.logger.info(`Calling live GWCP Deployment API: POST ${baseUrl}${deployPath}`);
        const res = await fetch(`${baseUrl}${deployPath}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ version: releaseVersion }),
        });
        if (!res.ok) {
          const text = await res.text();
          throw new Error(`GWCP deploy API returned ${res.status}: ${text}`);
        }
        const data: any = await res.json().catch(() => ({}));
        deploymentId = data.deploymentId || data.id || deploymentId;
        status = data.status || 'IN_PROGRESS';
        mode = 'live';
      } else {
        ctx.logger.info(
          `[Demo Mode] Simulated GWCP Deployment API call: POST ${deployPath} with version=${releaseVersion} (set GWCP_API_BASE_URL, GWCP_TOKEN_URL, GWCP_CLIENT_ID, GWCP_CLIENT_SECRET for live execution).`,
        );
      }

      const actor = ctx.user?.entity?.metadata?.name
        ? `user:default/${ctx.user.entity.metadata.name}`
        : 'user:default/platform-engineer';

      await recordProvisionedDeployment({
        deploymentName: `${starsystem}-${planet}`,
        templateId: 'deploy-guidewire-cloud-app',
        cloudProvider: 'guidewire-gwcp',
        environment: planet,
        ownerGroup: 'group:default/platform-engineering',
        createdBy: actor,
        personaUsed: 'platform-engineer',
        status,
        details: { tenantId, starsystem, planet, releaseVersion, deploymentId, mode },
      });

      await recordRbacAudit({
        userEntityRef: actor,
        verifiedRole: 'platform-engineer',
        activePersona: 'platform-engineer',
        actionType: 'GUIDEWIRE_DEPLOY',
        targetResource: `${tenantId}/${starsystem}/${planet}`,
        status: 'SUCCESS',
        metadata: { releaseVersion, deploymentId, mode },
      });

      ctx.output('deploymentId', deploymentId);
      ctx.output('status', status);
      ctx.output('mode', mode);
    },
  });
}

export function createTeamCityBuildAction() {
  return createTemplateAction({
    id: 'teamcity:build:trigger',
    description: 'Triggers a TeamCity build/package job for Guidewire applications.',
    schema: {
      input: {
        buildTypeId: z => z.string().describe('TeamCity Build Configuration ID'),
        branchName: z => z.string().optional().describe('Git branch name'),
      },
      output: {
        buildId: z => z.string().describe('TeamCity Build ID'),
        mode: z => z.string().describe('live or demo'),
      },
    },
    async handler(ctx) {
      const { buildTypeId, branchName } = ctx.input;
      const tcUrl = process.env.TEAMCITY_URL?.replace(/\/+$/, '');
      const tcToken = process.env.TEAMCITY_TOKEN?.trim();

      let buildId = `tc-${Date.now()}`;
      let mode = 'demo';

      if (tcUrl && tcToken) {
        const res = await fetch(`${tcUrl}/app/rest/buildQueue`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${tcToken}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            buildType: { id: buildTypeId },
            ...(branchName ? { branchName } : {}),
          }),
        });
        if (!res.ok) {
          throw new Error(`TeamCity API returned ${res.status}`);
        }
        const data: any = await res.json().catch(() => ({}));
        buildId = String(data.id || buildId);
        mode = 'live';
      } else {
        ctx.logger.info(
          `[Demo Mode] Simulated TeamCity build trigger for buildTypeId=${buildTypeId} (set TEAMCITY_URL and TEAMCITY_TOKEN for live execution).`,
        );
      }

      ctx.output('buildId', buildId);
      ctx.output('mode', mode);
    },
  });
}
