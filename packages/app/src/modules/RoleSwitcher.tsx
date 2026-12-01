import React from 'react';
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
import { useUserRole, UserRole, ROLES } from './RoleContext';

const useStyles = makeStyles(() => ({
  switcherContainer: {
    padding: '10px 12px',
    margin: '8px 12px',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 10,
    border: '1px solid rgba(255, 255, 255, 0.14)',
    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
  },
  roleHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  roleLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    fontSize: '0.68rem',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    color: 'rgba(255, 255, 255, 0.72)',
    fontWeight: 700,
  },
  selectWrapper: {
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    border: '1px solid rgba(255, 255, 255, 0.16)',
    borderRadius: 8,
    transition: 'border-color 0.2s ease, background-color 0.2s ease',
    '&:hover': {
      borderColor: 'rgba(255, 255, 255, 0.35)',
      backgroundColor: 'rgba(15, 23, 42, 0.75)',
    },
  },
  selectRoot: {
    color: '#ffffff',
    fontSize: '0.82rem',
    fontWeight: 600,
    '& .MuiSelect-select': {
      padding: '7px 28px 7px 10px',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      '&:focus': {
        backgroundColor: 'transparent',
      },
    },
    '& .MuiSelect-icon': {
      color: 'rgba(255, 255, 255, 0.78)',
      right: 6,
    },
  },
  badgeRow: {
    marginTop: 8,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  menuItemRoot: {
    paddingTop: 8,
    paddingBottom: 8,
    paddingLeft: 12,
    paddingRight: 12,
    minWidth: 210,
  },
}));

const PERSONA_OPTIONS: Array<{
  id: UserRole;
  label: string;
  subtitle: string;
  color: string;
}> = [
  {
    id: 'platform-engineer',
    label: 'Platform Engineer',
    subtitle: 'Full Admin & Multi-Cloud',
    color: '#10b981',
  },
  {
    id: 'developer-lead',
    label: 'Developer Tech Lead',
    subtitle: 'App + Infra Provisioning',
    color: '#0ea5e9',
  },
  {
    id: 'developer',
    label: 'Software Developer',
    subtitle: 'App Templates & CI/CD',
    color: '#3b82f6',
  },
  {
    id: 'finops',
    label: 'FinOps Analyst',
    subtitle: 'Cloud & GenAI Cost Governance',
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

  const activeOption = PERSONA_OPTIONS.find(o => o.id === role) || PERSONA_OPTIONS[2];

  return (
    <div className={classes.switcherContainer}>
      <div className={classes.roleHeader}>
        <span className={classes.roleLabel}>
          <VerifiedUserIcon style={{ fontSize: 12, color: activeOption.color }} />
          Persona Access
        </span>
      </div>

      <FormControl fullWidth size="small" className={classes.selectWrapper}>
        <Select
          value={role}
          onChange={e => setRole(e.target.value as UserRole)}
          className={classes.selectRoot}
          disableUnderline
          renderValue={() => (
            <Box display="flex" alignItems="center" style={{ gap: 8, overflow: 'hidden' }}>
              {renderPersonaIcon(activeOption.id, activeOption.color, 17)}
              <Typography
                variant="body2"
                noWrap
                style={{ fontWeight: 600, fontSize: '0.82rem', color: '#ffffff' }}
              >
                {activeOption.label}
              </Typography>
            </Box>
          )}
          MenuProps={{
            anchorOrigin: { vertical: 'bottom', horizontal: 'left' },
            transformOrigin: { vertical: 'top', horizontal: 'left' },
            getContentAnchorEl: null,
          }}
        >
          {PERSONA_OPTIONS.map(opt => (
            <MenuItem key={opt.id} value={opt.id} className={classes.menuItemRoot}>
              <Box
                display="flex"
                alignItems="center"
                justifyContent="space-between"
                width="100%"
                style={{ gap: 10 }}
              >
                <Box display="flex" alignItems="center" style={{ gap: 10 }}>
                  {renderPersonaIcon(opt.id, opt.color, 18)}
                  <Box>
                    <Typography variant="body2" style={{ fontWeight: 600, lineHeight: 1.25 }}>
                      {opt.label}
                    </Typography>
                    <Typography variant="caption" color="textSecondary" style={{ fontSize: '0.7rem' }}>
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

      <div className={classes.badgeRow}>
        <Chip
          label={roleInfo.badge}
          size="small"
          style={{
            height: 20,
            fontSize: '0.67rem',
            backgroundColor: roleInfo.color,
            color: '#ffffff',
            fontWeight: 700,
            letterSpacing: '0.02em',
          }}
        />
        {role !== verifiedRole && (
          <Tooltip title={`Reset back to your GitHub login role (${ROLES[verifiedRole].title})`}>
            <Chip
              label="Reset"
              size="small"
              onClick={resetToVerifiedRole}
              style={{
                height: 20,
                fontSize: '0.66rem',
                backgroundColor: 'rgba(255, 255, 255, 0.14)',
                color: '#ffffff',
                border: '1px solid rgba(255, 255, 255, 0.22)',
                cursor: 'pointer',
              }}
            />
          </Tooltip>
        )}
      </div>
    </div>
  );
};
