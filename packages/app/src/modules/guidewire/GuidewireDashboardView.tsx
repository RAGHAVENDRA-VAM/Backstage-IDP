import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  LinearProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@material-ui/core';
import RefreshIcon from '@material-ui/icons/Refresh';
import CloudDoneIcon from '@material-ui/icons/CloudDone';
import RocketLaunchIcon from '@material-ui/icons/PlayCircleOutline';
import CheckCircleIcon from '@material-ui/icons/CheckCircle';
import { Link } from 'react-router-dom';
import { useUserRole } from '../RoleContext';

interface GwApplication {
  id: string;
  code: string;
  name: string;
  status: string;
  deploymentStatus: string;
  branch: string;
  buildNumber: string;
  dockerizeNumber: string;
  availableBuilds: string[];
}

interface LatestActivity {
  activity: string;
  applications: string;
  phase: string;
  phaseDetails: string;
  startDate: string;
  duration: string;
  triggeredBy: string;
}

export const GuidewireDashboardView: React.FC = () => {
  const { role } = useUserRole();
  const [loading, setLoading] = useState(true);
  const [tenantId, setTenantId] = useState('valuemom');
  const [starSystem, setStarSystem] = useState('gwcp');
  const [demoMode, setDemoMode] = useState(true);
  const [applications, setApplications] = useState<GwApplication[]>([]);
  const [latestActivity, setLatestActivity] = useState<LatestActivity | null>(null);
  const [recentDeploys, setRecentDeploys] = useState<any[]>([]);

  const loadData = () => {
    setLoading(true);
    Promise.all([
      fetch('/api/guidewire/planets').then(r => r.json()).catch(() => null),
      fetch('/api/enterprise-db/deployments').then(r => r.json()).catch(() => null),
    ])
      .then(([gwData, dbData]) => {
        if (gwData) {
          setTenantId(gwData.tenantId || 'valuemom');
          setStarSystem(gwData.starSystem || 'gwcp');
          setDemoMode(Boolean(gwData.demoMode));
          setApplications(Array.isArray(gwData.applications) ? gwData.applications : []);
          setLatestActivity(gwData.latestActivity || null);
        }
        if (dbData && Array.isArray(dbData.items)) {
          setRecentDeploys(
            dbData.items.filter((d: any) => d.cloud_provider === 'guidewire-gwcp'),
          );
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading && applications.length === 0) {
    return (
      <Box p={3}>
        <LinearProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box
        display="flex"
        alignItems="center"
        justifyContent="space-between"
        mb={2}
        flexWrap="wrap"
        style={{ gap: 12 }}
      >
        <Box>
          <Typography variant="h5" style={{ fontWeight: 700, color: '#0f172a' }}>
            Guidewire Cloud Platform — InsuranceSuite (dev)
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Tenant: <strong>{tenantId}</strong> · StarSystem: <strong>{starSystem}</strong> · BillingCenter, ClaimCenter, ContactManager &amp; PolicyCenter
          </Typography>
        </Box>
        <Box display="flex" alignItems="center" style={{ gap: 8 }}>
          <Chip
            size="small"
            icon={<CloudDoneIcon style={{ color: demoMode ? '#92400e' : '#166534' }} />}
            label={demoMode ? 'Demo Mode (Set GWCP_* env vars for Live)' : 'Live GWCP Connected'}
            style={{
              backgroundColor: demoMode ? '#fef3c7' : '#dcfce7',
              color: demoMode ? '#92400e' : '#166534',
              fontWeight: 700,
            }}
          />
          {(role === 'platform-engineer' || role === 'developer-lead') && (
            <Button
              component={Link}
              to="/create/templates/default/deploy-guidewire-cloud-app"
              variant="contained"
              color="primary"
              size="small"
              startIcon={<RocketLaunchIcon />}
              style={{ textTransform: 'none', fontWeight: 700 }}
            >
              Selective Deploy
            </Button>
          )}
          <Button
            size="small"
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={loadData}
          >
            Refresh
          </Button>
        </Box>
      </Box>

      {latestActivity && (
        <Card variant="outlined" style={{ marginBottom: 20, backgroundColor: '#f8fafc' }}>
          <CardContent style={{ paddingBottom: 16 }}>
            <Box display="flex" alignItems="center" justifyContent="space-between" flexWrap="wrap" style={{ gap: 12 }}>
              <Box display="flex" alignItems="center" style={{ gap: 10 }}>
                <CheckCircleIcon style={{ color: '#10b981' }} />
                <Box>
                  <Typography variant="subtitle2" style={{ fontWeight: 700 }}>
                    Latest Activity: {latestActivity.activity} ({latestActivity.applications})
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {latestActivity.phase}: {latestActivity.phaseDetails} · {latestActivity.startDate} · Duration: {latestActivity.duration} · Triggered by {latestActivity.triggeredBy}
                  </Typography>
                </Box>
              </Box>
              <Chip
                size="small"
                label={latestActivity.phase}
                style={{ backgroundColor: '#dcfce7', color: '#166534', fontWeight: 700 }}
              />
            </Box>
          </CardContent>
        </Card>
      )}

      <Grid container spacing={2} style={{ marginBottom: 24 }}>
        {applications.map(app => (
          <Grid item xs={12} sm={6} md={3} key={app.id}>
            <Card variant="outlined" style={{ height: '100%' }}>
              <CardContent>
                <Box display="flex" alignItems="center" justifyContent="space-between" mb={1}>
                  <Typography variant="h6" style={{ fontWeight: 700 }}>
                    {app.name}
                  </Typography>
                  <Chip
                    size="small"
                    label={app.status}
                    style={{
                      backgroundColor: '#dcfce7',
                      color: '#166534',
                      fontWeight: 700,
                      height: 20,
                      fontSize: '0.7rem',
                    }}
                  />
                </Box>
                <Typography variant="caption" color="textSecondary" display="block">
                  Branch: <code>{app.branch}</code>
                </Typography>
                <Typography variant="body2" style={{ fontWeight: 700, marginTop: 6 }}>
                  Build # / Dockerize #: {app.buildNumber} / {app.dockerizeNumber}
                </Typography>
                <Typography variant="caption" color="textSecondary" display="block" style={{ marginTop: 4 }}>
                  Latest Available Builds: {app.availableBuilds.join(', ')}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Typography variant="h6" style={{ fontWeight: 700, marginBottom: 10 }}>
        Recent Guidewire Deployments (PostgreSQL Audit)
      </Typography>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow style={{ backgroundColor: '#f8fafc' }}>
              <TableCell><strong>Deployment</strong></TableCell>
              <TableCell><strong>Planet</strong></TableCell>
              <TableCell><strong>Triggered By</strong></TableCell>
              <TableCell><strong>Status</strong></TableCell>
              <TableCell align="right"><strong>Timestamp</strong></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {recentDeploys.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center">
                  <Typography variant="body2" color="textSecondary">
                    No Guidewire deployments recorded yet. Click &ldquo;Selective Deploy&rdquo; to trigger a planet deployment.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              recentDeploys.map(d => (
                <TableRow key={d.id}>
                  <TableCell style={{ fontWeight: 600 }}>{d.deployment_name}</TableCell>
                  <TableCell style={{ textTransform: 'uppercase' }}>{d.environment || '-'}</TableCell>
                  <TableCell>{d.created_by}</TableCell>
                  <TableCell>
                    <Chip size="small" label={d.status} style={{ fontWeight: 700 }} />
                  </TableCell>
                  <TableCell align="right">{d.created_at}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};
