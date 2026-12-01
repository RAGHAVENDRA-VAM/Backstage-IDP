import React, { useState } from 'react';
import {
  Box,
  Typography,
  Chip,
  Select,
  MenuItem,
  FormControl,
  makeStyles,
  Tooltip,
} from '@material-ui/core';
import SupervisorAccountIcon from '@material-ui/icons/SupervisorAccount';
import CodeIcon from '@material-ui/icons/Code';
import AttachMoneyIcon from '@material-ui/icons/AttachMoney';
import VerifiedUserIcon from '@material-ui/icons/VerifiedUser';
import CheckIcon from '@material-ui/icons/Check';
import KeyboardArrowDownIcon from '@material-ui/icons/KeyboardArrowDown';
import RotateLeftIcon from '@material-ui/icons/RotateLeft';
import { useUserRole, UserRole, ROLES } from './RoleContext';

const useStyles = makeStyles(theme => ({
  topBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    minHeight: 50,
    padding: '6px 24px',
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e2e8f0',
    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
    boxSizing: 'border-box',
    width: '100%',
    position: 'relative',
    zIndex: 10,
  },
  leftContext: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
    overflow: 'hidden',
  },
  rbacPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '3px 9px',
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
    border: '1px solid #e2e8f0',
    fontSize: '0.7rem',
    fontWeight: 700,
    color: '#334155',
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    flexShrink: 0,
  },
  scopeText: {
    fontSize: '0.78rem',
    color: '#64748b',
    fontWeight: 500,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    [theme.breakpoints.down('xs')]: {
      display: 'none',
    },
  },
  rightControls: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
  },
  personaCaption: {
    fontSize: '0.72rem',
    fontWeight: 700,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    whiteSpace: 'nowrap',
    [theme.breakpoints.down('sm')]: {
      display: 'none',
    },
  },
  selectWrapper: {
    minWidth: 205,
    backgroundColor: '#f8fafc',
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    transition: 'border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease',
    '&:hover': {
      borderColor: '#94a3b8',
      backgroundColor: '#ffffff',
      boxShadow: '0 1px 3px rgba(15, 23, 42, 0.08)',
    },
  },
  selectRoot: {
    color: '#0f172a',
    fontSize: '0.82rem',
    fontWeight: 600,
    '& .MuiSelect-select': {
      padding: '5px 30px 5px 10px',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      '&:focus': {
        backgroundColor: 'transparent',
      },
    },
    '& .MuiSelect-icon': {
      color: '#475569',
      right: 6,
    },
  },
  menuItemRoot: {
    paddingTop: 9,
    paddingBottom: 9,
    paddingLeft: 14,
    paddingRight: 14,
    minWidth: 260,
  },
}));

const PERSONA_OPTIONS: Array<{
  id: UserRole;
  label: string;
  subtitle: string;
  scopeSummary: string;
  color: string;
}> = [
  {
    id: 'platform-engineer',
    label: 'Platform Engineer',
    subtitle: 'Full Admin & Multi-Cloud',
    scopeSummary: 'Full Infrastructure, Cloud, Catalog, Golden Path & AI Admin',
    color: '#10b981',
  },
  {
    id: 'developer-lead',
    label: 'Developer Tech Lead',
    subtitle: 'App + Infra Provisioning',
    scopeSummary: 'Application Delivery + Authorized Infrastructure Provisioning',
    color: '#0ea5e9',
  },
  {
    id: 'developer',
    label: 'Software Developer',
    subtitle: 'App Templates & CI/CD',
    scopeSummary: 'Application Delivery, CI/CD & Self-Service App Templates',
    color: '#3b82f6',
  },
  {
    id: 'finops',
    label: 'FinOps Analyst',
    subtitle: 'Cloud & GenAI Cost Governance',
    scopeSummary: 'Cloud FinOps, Azure OpenAI Runrates & Cost Governance',
    color: '#a855f7',
  },
];

function renderPersonaIcon(roleId: UserRole, color: string, size = 16) {
  switch (roleId) {
    case 'platform-engineer':
      return <SupervisorAccountIcon style={{ fontSize: size, color }} />;
    case 'developer-lead':
    case 'developer':
      return <CodeIcon style={{ fontSize: size, color }} />;
    case 'finops':
      return <AttachMoneyIcon style={{ fontSize: size, color }} />;
  }
}

export const RoleSwitcher: React.FC = () => {
  const classes = useStyles();
  const { role, verifiedRole, setRole, resetToVerifiedRole, roleInfo } = useUserRole();
  const [menuOpen, setMenuOpen] = useState(false);

  const activeOption = PERSONA_OPTIONS.find(o => o.id === role) || PERSONA_OPTIONS[2];

  return (
    <Box className={classes.rightControls}>
      <Typography className={classes.personaCaption}>
        Persona Access
      </Typography>

      <FormControl size="small" className={classes.selectWrapper}>
        <Select
          value={role}
          open={menuOpen}
          onOpen={() => setMenuOpen(true)}
          onClose={() => setMenuOpen(false)}
          onChange={e => {
            setRole(e.target.value as UserRole);
            setMenuOpen(false);
          }}
          IconComponent={KeyboardArrowDownIcon}
          className={classes.selectRoot}
          disableUnderline
          aria-label="Persona Access Mode"
          renderValue={() => (
            <Box display="flex" alignItems="center" style={{ gap: 7, overflow: 'hidden' }}>
              {renderPersonaIcon(activeOption.id, activeOption.color, 17)}
              <Typography
                variant="body2"
                noWrap
                style={{ fontWeight: 600, fontSize: '0.82rem', color: '#0f172a' }}
              >
                {activeOption.label}
              </Typography>
            </Box>
          )}
          MenuProps={{
            style: { zIndex: 100000 },
            PaperProps: {
              style: {
                minWidth: 272,
                borderRadius: 10,
                marginTop: 6,
                boxShadow: '0 16px 40px rgba(15, 23, 42, 0.18)',
                border: '1px solid #e2e8f0',
              },
            },
            anchorOrigin: { vertical: 'bottom', horizontal: 'right' },
            transformOrigin: { vertical: 'top', horizontal: 'right' },
            getContentAnchorEl: null,
          }}
        >
          {PERSONA_OPTIONS.map(opt => (
            <MenuItem
              key={opt.id}
              value={opt.id}
              className={classes.menuItemRoot}
              style={{
                backgroundColor: role === opt.id ? 'rgba(15, 23, 42, 0.04)' : undefined,
              }}
            >
              <Box
                display="flex"
                alignItems="center"
                justifyContent="space-between"
                width="100%"
                style={{ gap: 12 }}
              >
                <Box display="flex" alignItems="center" style={{ gap: 10 }}>
                  {renderPersonaIcon(opt.id, opt.color, 18)}
                  <Box>
                    <Typography
                      variant="body2"
                      style={{ fontWeight: 600, color: '#0f172a', lineHeight: 1.25 }}
                    >
                      {opt.label}
                    </Typography>
                    <Typography variant="caption" color="textSecondary" style={{ fontSize: '0.72rem' }}>
                      {opt.subtitle}
                    </Typography>
                  </Box>
                </Box>
                {role === opt.id && <CheckIcon style={{ fontSize: 16, color: opt.color }} />}
              </Box>
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      <Chip
        label={roleInfo.badge}
        size="small"
        style={{
          height: 24,
          fontSize: '0.7rem',
          backgroundColor: roleInfo.color,
          color: '#ffffff',
          fontWeight: 700,
          letterSpacing: '0.02em',
        }}
      />

      {role !== verifiedRole && (
        <Tooltip title={`Reset to verified GitHub role (${ROLES[verifiedRole].title})`}>
          <Chip
            icon={<RotateLeftIcon style={{ fontSize: 14, color: '#334155' }} />}
            label="Reset"
            size="small"
            onClick={resetToVerifiedRole}
            style={{
              height: 24,
              fontSize: '0.7rem',
              backgroundColor: '#f1f5f9',
              color: '#334155',
              border: '1px solid #cbd5e1',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          />
        </Tooltip>
      )}
    </Box>
  );
};

export const EnterprisePersonaBar: React.FC = () => {
  const classes = useStyles();
  const { role } = useUserRole();
  const activeOption = PERSONA_OPTIONS.find(o => o.id === role) || PERSONA_OPTIONS[2];

  return (
    <Box className={classes.topBar}>
      <Box className={classes.leftContext}>
        <span className={classes.rbacPill}>
          <VerifiedUserIcon style={{ fontSize: 13, color: activeOption.color }} />
          Enterprise RBAC
        </span>
        <Typography className={classes.scopeText}>
          {activeOption.scopeSummary}
        </Typography>
      </Box>

      <RoleSwitcher />
    </Box>
  );
};
