import React, { useEffect, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  LinearProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  Button,
} from '@material-ui/core';
import CloseIcon from '@material-ui/icons/Close';
import RefreshIcon from '@material-ui/icons/Refresh';
import StorageIcon from '@material-ui/icons/Storage';
import WarningIcon from '@material-ui/icons/Warning';
import CheckCircleIcon from '@material-ui/icons/CheckCircle';
import AttachMoneyIcon from '@material-ui/icons/AttachMoney';
import DescriptionIcon from '@material-ui/icons/Description';
import { useUserRole } from '../RoleContext';

interface K8sPod {
  name: string;
  namespace: string;
  service: string;
  status: string;
  restarts: number;
  node: string;
  cpuRequestMillicores: number;
  cpuUsageMillicores: number;
  memoryRequestMi: number;
  memoryUsageMi: number;
  age: string;
  reason?: string;
}

interface K8sOverview {
  configured: boolean;
  demoMode: boolean;
  cluster: {
    name: string;
    provider: string;
    kubernetesVersion: string;
    region: string;
    nodeCount: number;
    healthyNodes: number;
    totalNamespaces: number;
  };
  pods: K8sPod[];
  finops: {
    monthlyClusterCostUsd: number;
    estimatedWasteUsd: number;
    cpuEfficiencyPct: number;
    memoryEfficiencyPct: number;
    topOverprovisionedNamespace: string;
  };
}

export const KubernetesDashboardView: React.FC = () => {
  const { role } = useUserRole();
  const [data, setData] = useState<K8sOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [logDialog, setLogDialog] = useState<{ open: boolean; pod?: K8sPod; logs?: string }>({
    open: false,
  });

  const loadOverview = () => {
    setLoading(true);
    fetch('/api/kubernetes-enterprise/overview')
      .then(r => r.json())
      .then(d => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const openPodLogs = (pod: K8sPod) => {
    setLogDialog({ open: true, pod, logs: 'Loading container logs...' });
    fetch(
      `/api/kubernetes-enterprise/pod-logs?namespace=${encodeURIComponent(pod.namespace)}&pod=${encodeURIComponent(pod.name)}`,
    )
      .then(r => r.json())
      .then(res => setLogDialog({ open: true, pod, logs: res.logs || 'No logs available.' }))
      .catch(() => setLogDialog({ open: true, pod, logs: 'Failed to load logs.' }));
  };

  if (loading && !data) {
    return (
      <Box p={3}>
        <LinearProgress />
      </Box>
    );
  }

  const pods = data?.pods || [];
  const unhealthyPods = pods.filter(p => p.status !== 'Running' && p.status !== 'Succeeded');

  return (
    <Box>
      <Box display="flex" alignItems="center" justifyContent="space-between" mb={2} flexWrap="wrap" style={{ gap: 12 }}>
        <Box>
          <Typography variant="h5" style={{ fontWeight: 700, color: '#0f172a' }}>
            Kubernetes Runtime &amp; Workload Governance
          </Typography>
          <Typography variant="body2" color="textSecondary">
            {data?.cluster.name} ({data?.cluster.provider} · v{data?.cluster.kubernetesVersion})
          </Typography>
        </Box>
        <Box display="flex" alignItems="center" style={{ gap: 8 }}>
          <Chip
            size="small"
            label={data?.demoMode ? 'Demo Cluster Mode (Set K8S_CLUSTER_URL for Live)' : 'Live Cluster Connected'}
            style={{
              backgroundColor: data?.demoMode ? '#fef3c7' : '#dcfce7',
              color: data?.demoMode ? '#92400e' : '#166534',
              fontWeight: 700,
            }}
          />
          <Button
            size="small"
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={loadOverview}
          >
            Refresh
          </Button>
        </Box>
      </Box>

      <Grid container spacing={2} style={{ marginBottom: 20 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card variant="outlined">
            <CardContent>
              <Box display="flex" alignItems="center" justifyContent="space-between">
                <Typography variant="caption" color="textSecondary">CLUSTER NODES</Typography>
                <StorageIcon color="primary" fontSize="small" />
              </Box>
              <Typography variant="h4" style={{ fontWeight: 700, marginTop: 6 }}>
                {data?.cluster.healthyNodes}/{data?.cluster.nodeCount}
              </Typography>
              <Typography variant="caption" color="textSecondary">
                {data?.cluster.totalNamespaces} Active Namespaces
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card variant="outlined">
            <CardContent>
              <Box display="flex" alignItems="center" justifyContent="space-between">
                <Typography variant="caption" color="textSecondary">HEALTHY PODS</Typography>
                <CheckCircleIcon style={{ color: '#10b981' }} fontSize="small" />
              </Box>
              <Typography variant="h4" style={{ fontWeight: 700, marginTop: 6 }}>
                {pods.length - unhealthyPods.length}/{pods.length}
              </Typography>
              <Typography variant="caption" color="textSecondary">
                Running workloads
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card variant="outlined">
            <CardContent>
              <Box display="flex" alignItems="center" justifyContent="space-between">
                <Typography variant="caption" color="textSecondary">INCIDENT PODS</Typography>
                <WarningIcon style={{ color: unhealthyPods.length > 0 ? '#ef4444' : '#10b981' }} fontSize="small" />
              </Box>
              <Typography variant="h4" style={{ fontWeight: 700, marginTop: 6, color: unhealthyPods.length > 0 ? '#dc2626' : '#0f172a' }}>
                {unhealthyPods.length}
              </Typography>
              <Typography variant="caption" color="textSecondary">
                CrashLoopBackOff / Pending
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card variant="outlined">
            <CardContent>
              <Box display="flex" alignItems="center" justifyContent="space-between">
                <Typography variant="caption" color="textSecondary">
                  {role === 'finops' ? 'EST. K8S WASTE / MO' : 'CPU / MEM EFFICIENCY'}
                </Typography>
                <AttachMoneyIcon style={{ color: '#9333ea' }} fontSize="small" />
              </Box>
              <Typography variant="h4" style={{ fontWeight: 700, marginTop: 6 }}>
                {role === 'finops'
                  ? `$${data?.finops.estimatedWasteUsd ?? 0}`
                  : `${data?.finops.cpuEfficiencyPct ?? 0}%`}
              </Typography>
              <Typography variant="caption" color="textSecondary">
                {role === 'finops'
                  ? `Top waste: ${data?.finops.topOverprovisionedNamespace}`
                  : `Memory efficiency: ${data?.finops.memoryEfficiencyPct ?? 0}%`}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow style={{ backgroundColor: '#f8fafc' }}>
              <TableCell><strong>Pod</strong></TableCell>
              <TableCell><strong>Namespace</strong></TableCell>
              <TableCell><strong>Status</strong></TableCell>
              <TableCell><strong>Restarts</strong></TableCell>
              <TableCell><strong>CPU (Use/Req)</strong></TableCell>
              <TableCell><strong>Memory (Use/Req)</strong></TableCell>
              {role !== 'finops' && <TableCell align="right"><strong>Diagnostics</strong></TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {pods.map(pod => (
              <TableRow key={pod.name} hover>
                <TableCell>
                  <Typography variant="body2" style={{ fontWeight: 600 }}>{pod.name}</Typography>
                  {pod.reason && (
                    <Typography variant="caption" style={{ color: '#dc2626', display: 'block' }}>
                      {pod.reason}
                    </Typography>
                  )}
                </TableCell>
                <TableCell>{pod.namespace}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    label={pod.status}
                    style={{
                      backgroundColor: pod.status === 'Running' ? '#dcfce7' : '#fee2e2',
                      color: pod.status === 'Running' ? '#166534' : '#991b1b',
                      fontWeight: 700,
                      fontSize: '0.7rem',
                    }}
                  />
                </TableCell>
                <TableCell>{pod.restarts}</TableCell>
                <TableCell>{pod.cpuUsageMillicores}m / {pod.cpuRequestMillicores}m</TableCell>
                <TableCell>{pod.memoryUsageMi}Mi / {pod.memoryRequestMi}Mi</TableCell>
                {role !== 'finops' && (
                  <TableCell align="right">
                    <Button
                      size="small"
                      startIcon={<DescriptionIcon />}
                      onClick={() => openPodLogs(pod)}
                    >
                      Logs
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={logDialog.open} onClose={() => setLogDialog({ open: false })} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box display="flex" alignItems="center" justifyContent="space-between">
            <Typography variant="h6">
              Container Logs: {logDialog.pod?.name} ({logDialog.pod?.namespace})
            </Typography>
            <IconButton size="small" onClick={() => setLogDialog({ open: false })}>
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent dividers>
          <pre
            style={{
              backgroundColor: '#0f172a',
              color: '#e2e8f0',
              padding: 16,
              borderRadius: 8,
              overflowX: 'auto',
              fontSize: '0.82rem',
              margin: 0,
            }}
          >
            {logDialog.logs}
          </pre>
        </DialogContent>
      </Dialog>
    </Box>
  );
};
