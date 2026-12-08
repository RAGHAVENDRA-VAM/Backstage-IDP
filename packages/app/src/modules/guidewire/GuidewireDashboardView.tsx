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
import { Link } from 'react-router-dom';
import { useUserRole } from '../RoleContext';

interface PlanetInfo {
  name: string;
  version: string;
  status: string;
  lastDeployed: string;
}

interface StarSystemInfo {
  id: string;
  name: string;
  planets: PlanetInfo[];
}

export const GuidewireDashboardView: React.FC = () => {
  const { role } = useUserRole();
  const [loading, setLoading] = useState(true);
  const [tenantId, setTenantId] = useState('acme-insurance');
  const [demoMode, setDemoMode] = useState(true);
  const [starsystems, setStarsystems] = useState<StarSystemInfo[]>([]);
  const [recentDeploys, setRecentDeploys] = useState<any[]>([]);

  const loadData = () => {
    setLoading(true);
    Promise.all([
      fetch('/api/guidewire/planets').then(r => r.json()).catch(() => null),
      fetch('/api/enterprise-db/deployments').then(r => r.json()).catch(() => null),
    ])
      .then(([gwData, dbData]) => {
        if (gwData) {
          setTenantId(gwData.tenantId || 'acme-insurance');
          setDemoMode(Boolean(gwData.demoMode));
          setStarsystems(Array.isArray(gwData.starsystems) ? gwData.starsystems : []);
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

  if (loading && starsystems.length === 0) {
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
            Guidewire Cloud Platform (GWCP) &amp; Planets
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Tenant: <strong>{tenantId}</strong> · ClaimCenter, PolicyCenter &amp; BillingCenter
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
              Deploy to Planet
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

      <Grid container spacing={2} style={{ marginBottom: 24 }}>
        {starsystems.map(sys => (
          <Grid item xs={12} md={4} key={sys.id}>
            <Card variant="outlined" style={{ height: '100%' }}>
              <CardContent>
                <Typography variant="h6" style={{ fontWeight: 700, marginBottom: 12 }}>
                  {sys.name}
                </Typography>
                <TableContainer component={Paper} variant="outlined">
                  <Table size="small">
                    <TableHead>
                      <TableRow style={{ backgroundColor: '#f8fafc' }}>
                        <TableCell><strong>Planet</strong></TableCell>
                        <TableCell><strong>Version</strong></TableCell>
                        <TableCell><strong>Status</strong></TableCell>
                        <TableCell align="right"><strong>Updated</strong></TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {sys.planets.map(p => (
                        <TableRow key={p.name}>
                          <TableCell style={{ fontWeight: 700, textTransform: 'uppercase' }}>
                            {p.name}
                          </TableCell>
                          <TableCell style={{ fontFamily: 'monospace', fontSize: '0.78rem' }}>
                            {p.version}
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={p.status}
                              style={{
                                backgroundColor: '#dcfce7',
                                color: '#166534',
                                fontWeight: 700,
                                height: 20,
                                fontSize: '0.7rem',
                              }}
                            />
                          </TableCell>
                          <TableCell align="right">{p.lastDeployed}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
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
                    No Guidewire deployments recorded yet. Run &ldquo;Deploy to Guidewire Cloud Platform (GWCP)&rdquo; in /create.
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
