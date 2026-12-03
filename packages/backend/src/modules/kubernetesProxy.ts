import {
  coreServices,
  createBackendPlugin,
} from '@backstage/backend-plugin-api';
import express from 'express';

interface K8sPodSummary {
  name: string;
  namespace: string;
  service: string;
  status: 'Running' | 'CrashLoopBackOff' | 'Pending' | 'Succeeded';
  restarts: number;
  node: string;
  cpuRequestMillicores: number;
  cpuUsageMillicores: number;
  memoryRequestMi: number;
  memoryUsageMi: number;
  age: string;
  reason?: string;
}

function getDemoClusterData() {
  const pods: K8sPodSummary[] = [
    {
      name: 'claims-api-7d9f8c6b5-x9k2m',
      namespace: 'claims-prod',
      service: 'claims-api',
      status: 'Running',
      restarts: 0,
      node: 'aks-nodepool1-1042-vmss000001',
      cpuRequestMillicores: 500,
      cpuUsageMillicores: 310,
      memoryRequestMi: 512,
      memoryUsageMi: 380,
      age: '6d',
    },
    {
      name: 'policy-engine-6c4b9f7d8-m4p1q',
      namespace: 'policy-prod',
      service: 'policy-engine',
      status: 'Running',
      restarts: 1,
      node: 'aks-nodepool1-1042-vmss000002',
      cpuRequestMillicores: 1000,
      cpuUsageMillicores: 420,
      memoryRequestMi: 1024,
      memoryUsageMi: 640,
      age: '4d',
    },
    {
      name: 'billing-worker-5b8d7f6c4-z8n3r',
      namespace: 'billing-dev',
      service: 'billing-worker',
      status: 'CrashLoopBackOff',
      restarts: 7,
      node: 'aks-nodepool1-1042-vmss000003',
      cpuRequestMillicores: 500,
      cpuUsageMillicores: 495,
      memoryRequestMi: 512,
      memoryUsageMi: 510,
      age: '3h',
      reason: 'OOMKilled (Exit Code 137): container exceeded 512Mi memory limit',
    },
    {
      name: 'underwriting-ui-8f5a2c1d9-k2w7v',
      namespace: 'underwriting-stage',
      service: 'underwriting-ui',
      status: 'Running',
      restarts: 0,
      node: 'aks-nodepool1-1042-vmss000001',
      cpuRequestMillicores: 250,
      cpuUsageMillicores: 85,
      memoryRequestMi: 256,
      memoryUsageMi: 140,
      age: '9d',
    },
  ];

  return {
    configured: false,
    demoMode: true,
    cluster: {
      name: process.env.K8S_CLUSTER_NAME || 'aks-acme-enterprise-westus3',
      provider: 'Azure Kubernetes Service (AKS)',
      kubernetesVersion: '1.30.4',
      region: 'westus3',
      nodeCount: 3,
      healthyNodes: 3,
      totalNamespaces: 6,
    },
    pods,
    finops: {
      monthlyClusterCostUsd: 1420,
      estimatedWasteUsd: 385,
      cpuEfficiencyPct: 58,
      memoryEfficiencyPct: 64,
      topOverprovisionedNamespace: 'policy-prod',
    },
  };
}

async function fetchLiveK8sJson(path: string): Promise<any | null> {
  const baseUrl = process.env.K8S_CLUSTER_URL?.replace(/\/+$/, '');
  const token = process.env.K8S_SERVICE_ACCOUNT_TOKEN;
  if (!baseUrl || !token) return null;

  const res = await fetch(`${baseUrl}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`Kubernetes API ${path} returned ${res.status}`);
  }
  return res.json();
}

export const kubernetesProxyPlugin = createBackendPlugin({
  pluginId: 'kubernetes-enterprise',
  register(env) {
    env.registerInit({
      deps: {
        httpRouter: coreServices.httpRouter,
        logger: coreServices.logger,
      },
      async init({ httpRouter, logger }) {
        const router = express.Router();
        router.use(express.json());

        router.get('/overview', async (_req, res) => {
          try {
            const livePodsData = await fetchLiveK8sJson('/api/v1/pods');
            if (!livePodsData) {
              return res.json(getDemoClusterData());
            }

            const liveNodesData = await fetchLiveK8sJson('/api/v1/nodes').catch(() => ({ items: [] }));
            const nodes = Array.isArray(liveNodesData?.items) ? liveNodesData.items : [];
            const rawPods = Array.isArray(livePodsData?.items) ? livePodsData.items : [];

            const pods: K8sPodSummary[] = rawPods.slice(0, 100).map((p: any) => {
              const containerStatuses = p.status?.containerStatuses || [];
              const restarts = containerStatuses.reduce((sum: number, c: any) => sum + (c.restartCount || 0), 0);
              const waitingReason = containerStatuses.find((c: any) => c.state?.waiting?.reason)?.state?.waiting?.reason;
              const status: K8sPodSummary['status'] =
                waitingReason === 'CrashLoopBackOff'
                  ? 'CrashLoopBackOff'
                  : p.status?.phase === 'Pending'
                  ? 'Pending'
                  : p.status?.phase === 'Succeeded'
                  ? 'Succeeded'
                  : 'Running';

              return {
                name: p.metadata?.name || 'unknown',
                namespace: p.metadata?.namespace || 'default',
                service: p.metadata?.labels?.['app.kubernetes.io/name'] || p.metadata?.labels?.app || 'workload',
                status,
                restarts,
                node: p.spec?.nodeName || 'unscheduled',
                cpuRequestMillicores: 250,
                cpuUsageMillicores: 150,
                memoryRequestMi: 256,
                memoryUsageMi: 180,
                age: p.metadata?.creationTimestamp || '',
                reason: waitingReason,
              };
            });

            return res.json({
              configured: true,
              demoMode: false,
              cluster: {
                name: process.env.K8S_CLUSTER_NAME || 'connected-k8s-cluster',
                provider: 'Kubernetes API',
                kubernetesVersion: nodes[0]?.status?.nodeInfo?.kubeletVersion || 'live',
                region: 'cloud',
                nodeCount: nodes.length,
                healthyNodes: nodes.length,
                totalNamespaces: new Set(pods.map(p => p.namespace)).size,
              },
              pods,
              finops: {
                monthlyClusterCostUsd: 0,
                estimatedWasteUsd: 0,
                cpuEfficiencyPct: 0,
                memoryEfficiencyPct: 0,
                topOverprovisionedNamespace: 'N/A',
              },
            });
          } catch (err: any) {
            logger.warn('Kubernetes live query failed, returning fallback', { err: err.message });
            return res.json(getDemoClusterData());
          }
        });

        router.get('/pod-logs', async (req, res) => {
          const namespace = String(req.query.namespace || 'default');
          const pod = String(req.query.pod || '');
          if (!pod) {
            return res.status(400).json({ error: 'pod query parameter is required' });
          }

          try {
            const baseUrl = process.env.K8S_CLUSTER_URL?.replace(/\/+$/, '');
            const token = process.env.K8S_SERVICE_ACCOUNT_TOKEN;
            if (baseUrl && token) {
              const logRes = await fetch(
                `${baseUrl}/api/v1/namespaces/${encodeURIComponent(namespace)}/pods/${encodeURIComponent(pod)}/log?tailLines=100`,
                { headers: { Authorization: `Bearer ${token}` } },
              );
              if (logRes.ok) {
                const logs = await logRes.text();
                return res.json({ pod, namespace, demoMode: false, logs });
              }
            }
          } catch (err: any) {
            logger.warn('Failed to fetch live pod logs', { err: err.message });
          }

          return res.json({
            pod,
            namespace,
            demoMode: true,
            logs: [
              `[INFO] Starting container ${pod} in namespace ${namespace}`,
              `[INFO] Connected to Azure Key Vault & PostgreSQL`,
              pod.includes('billing-worker')
                ? `[ERROR] FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory (OOMKilled)`
                : `[INFO] Health check /healthz returning 200 OK`,
            ].join('\n'),
          });
        });

        httpRouter.use(router);
        httpRouter.addAuthPolicy({ path: '/', allow: 'unauthenticated' });
      },
    });
  },
});
