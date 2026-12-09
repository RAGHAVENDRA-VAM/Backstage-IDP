import {
  coreServices,
  createBackendPlugin,
} from '@backstage/backend-plugin-api';
import express from 'express';

export const guidewireProxyPlugin = createBackendPlugin({
  pluginId: 'guidewire',
  register(env) {
    env.registerInit({
      deps: {
        httpRouter: coreServices.httpRouter,
      },
      async init({ httpRouter }) {
        const router = express.Router();
        router.use(express.json());

        router.get('/planets', (_req, res) => {
          const liveConfigured = Boolean(
            process.env.GWCP_API_BASE_URL &&
              process.env.GWCP_CLIENT_ID &&
              process.env.GWCP_CLIENT_SECRET,
          );

          res.json({
            configured: liveConfigured,
            demoMode: !liveConfigured,
            tenantId: process.env.GWCP_TENANT_ID || 'valuemom',
            starSystem: 'gwcp',
            latestActivity: {
              activity: 'Selective deployment',
              applications: 'ClaimCenter',
              phase: 'Successful',
              phaseDetails: 'All applications upgraded',
              startDate: 'Nov 30, 2026, 8:53 AM UTC',
              duration: '00:09:25',
              triggeredBy: 'platform-engineering@valuemomentum.com',
            },
            applications: [
              {
                id: 'billingcenter',
                code: 'BC',
                name: 'BillingCenter',
                status: 'Up',
                deploymentStatus: 'Deployed',
                branch: 'refs/heads/develop',
                buildNumber: '20',
                dockerizeNumber: '19',
                availableBuilds: ['20 / 19', '19 / 18', '18 / 17'],
              },
              {
                id: 'claimcenter',
                code: 'CC',
                name: 'ClaimCenter',
                status: 'Up',
                deploymentStatus: 'Deployed',
                branch: 'refs/heads/develop',
                buildNumber: '143',
                dockerizeNumber: '135',
                availableBuilds: ['143 / 135', '142 / 134', '141 / 133'],
              },
              {
                id: 'contactmanager',
                code: 'CM',
                name: 'ContactManager',
                status: 'Up',
                deploymentStatus: 'Deployed',
                branch: 'refs/heads/develop',
                buildNumber: '24',
                dockerizeNumber: '209',
                availableBuilds: ['24 / 209', '23 / 208', '22 / 207'],
              },
              {
                id: 'policycenter',
                code: 'PC',
                name: 'PolicyCenter',
                status: 'Up',
                deploymentStatus: 'Deployed',
                branch: 'refs/heads/develop',
                buildNumber: '165',
                dockerizeNumber: '158',
                availableBuilds: ['165 / 158', '164 / 157', '163 / 156'],
              },
            ],
            starsystems: [
              {
                id: 'claimcenter',
                name: 'ClaimCenter (CC)',
                planets: [
                  { name: 'dev', version: '143 / 135', status: 'Healthy', lastDeployed: '2h ago' },
                  { name: 'qa', version: '142 / 134', status: 'Healthy', lastDeployed: '1d ago' },
                  { name: 'uat', version: '141 / 133', status: 'Healthy', lastDeployed: '3d ago' },
                  { name: 'prod', version: '139 / 130', status: 'Healthy', lastDeployed: '7d ago' },
                ],
              },
              {
                id: 'policycenter',
                name: 'PolicyCenter (PC)',
                planets: [
                  { name: 'dev', version: '165 / 158', status: 'Healthy', lastDeployed: '4h ago' },
                  { name: 'qa', version: '164 / 157', status: 'Healthy', lastDeployed: '2d ago' },
                  { name: 'uat', version: '163 / 156', status: 'Healthy', lastDeployed: '5d ago' },
                  { name: 'prod', version: '160 / 152', status: 'Healthy', lastDeployed: '10d ago' },
                ],
              },
              {
                id: 'billingcenter',
                name: 'BillingCenter (BC)',
                planets: [
                  { name: 'dev', version: '20 / 19', status: 'Healthy', lastDeployed: '6h ago' },
                  { name: 'qa', version: '19 / 18', status: 'Healthy', lastDeployed: '3d ago' },
                  { name: 'uat', version: '18 / 17', status: 'Healthy', lastDeployed: '6d ago' },
                  { name: 'prod', version: '16 / 15', status: 'Healthy', lastDeployed: '14d ago' },
                ],
              },
            ],
          });
        });

        router.get('/branches', (req, res) => {
          const app = String(req.query.app || 'claimcenter').toLowerCase();
          const branchMap: Record<string, string[]> = {
            claimcenter: ['refs/heads/develop', 'refs/heads/release/2026.11', 'refs/heads/main'],
            billingcenter: ['refs/heads/develop', 'refs/heads/release/2026.11', 'refs/heads/main'],
            contactmanager: ['refs/heads/develop', 'refs/heads/release/2026.11', 'refs/heads/main'],
            policycenter: ['refs/heads/develop', 'refs/heads/release/2026.11', 'refs/heads/main'],
          };
          res.json({
            app,
            branches: branchMap[app] || ['refs/heads/develop', 'refs/heads/main'],
          });
        });

        router.get('/builds', (req, res) => {
          const app = String(req.query.app || 'claimcenter').toLowerCase();
          const branch = String(req.query.branch || 'refs/heads/develop');
          const buildsByApp: Record<string, Record<string, string[]>> = {
            billingcenter: {
              'refs/heads/develop': ['20 / 19', '19 / 18', '18 / 17'],
              'refs/heads/release/2026.11': ['17 / 16', '16 / 15'],
              'refs/heads/main': ['15 / 14'],
            },
            claimcenter: {
              'refs/heads/develop': ['143 / 135', '142 / 134', '141 / 133'],
              'refs/heads/release/2026.11': ['140 / 131', '139 / 130'],
              'refs/heads/main': ['138 / 129'],
            },
            contactmanager: {
              'refs/heads/develop': ['24 / 209', '23 / 208', '22 / 207'],
              'refs/heads/release/2026.11': ['21 / 206', '20 / 205'],
              'refs/heads/main': ['19 / 204'],
            },
            policycenter: {
              'refs/heads/develop': ['165 / 158', '164 / 157', '163 / 156'],
              'refs/heads/release/2026.11': ['161 / 153', '160 / 152'],
              'refs/heads/main': ['159 / 151'],
            },
          };
          const appBuilds = buildsByApp[app] || buildsByApp.claimcenter;
          const builds = appBuilds[branch] || appBuilds['refs/heads/develop'] || [];
          res.json({ app, branch, builds });
        });

        httpRouter.use(router);
        httpRouter.addAuthPolicy({ path: '/', allow: 'unauthenticated' });
      },
    });
  },
});
