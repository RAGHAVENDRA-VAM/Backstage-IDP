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
            tenantId: process.env.GWCP_TENANT_ID || 'acme-insurance',
            starsystems: [
              {
                id: 'claimcenter',
                name: 'ClaimCenter (CC)',
                planets: [
                  { name: 'dev', version: '2026.11.4-rc2', status: 'Healthy', lastDeployed: '2h ago' },
                  { name: 'qa', version: '2026.11.3', status: 'Healthy', lastDeployed: '1d ago' },
                  { name: 'uat', version: '2026.11.2', status: 'Healthy', lastDeployed: '3d ago' },
                  { name: 'prod', version: '2026.10.9', status: 'Healthy', lastDeployed: '7d ago' },
                ],
              },
              {
                id: 'policycenter',
                name: 'PolicyCenter (PC)',
                planets: [
                  { name: 'dev', version: '2026.11.5-rc1', status: 'Healthy', lastDeployed: '4h ago' },
                  { name: 'qa', version: '2026.11.2', status: 'Healthy', lastDeployed: '2d ago' },
                  { name: 'uat', version: '2026.11.0', status: 'Healthy', lastDeployed: '5d ago' },
                  { name: 'prod', version: '2026.10.8', status: 'Healthy', lastDeployed: '10d ago' },
                ],
              },
              {
                id: 'billingcenter',
                name: 'BillingCenter (BC)',
                planets: [
                  { name: 'dev', version: '2026.11.1', status: 'Healthy', lastDeployed: '6h ago' },
                  { name: 'qa', version: '2026.11.0', status: 'Healthy', lastDeployed: '3d ago' },
                  { name: 'uat', version: '2026.10.7', status: 'Healthy', lastDeployed: '6d ago' },
                  { name: 'prod', version: '2026.10.5', status: 'Healthy', lastDeployed: '14d ago' },
                ],
              },
            ],
          });
        });

        httpRouter.use(router);
        httpRouter.addAuthPolicy({ path: '/', allow: 'unauthenticated' });
      },
    });
  },
});
