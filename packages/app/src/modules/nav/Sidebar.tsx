import {
  Sidebar,
  SidebarDivider,
  SidebarGroup,
  SidebarItem,
  SidebarScrollWrapper,
  SidebarSpace,
} from '@backstage/core-components';
import { NavContentBlueprint } from '@backstage/plugin-app-react';
import { SidebarLogo } from './SidebarLogo';
import MenuIcon from '@material-ui/icons/Menu';
import SearchIcon from '@material-ui/icons/Search';
import HomeIcon from '@material-ui/icons/Home';
import DashboardIcon from '@material-ui/icons/Dashboard';
import BubbleChartIcon from '@material-ui/icons/BubbleChart';
import { SidebarSearchModal } from '@backstage/plugin-search';
import { UserSettingsSignInAvatar } from '@backstage/plugin-user-settings';
import { NotificationsSidebarItem } from '@backstage/plugin-notifications';
import { AcmeAiFloatingWidget as ShieldAiFloatingWidget } from '../ai';
import { useUserRole } from '../RoleContext';
import { RoleSwitcher } from '../RoleSwitcher';

export const SidebarContent = NavContentBlueprint.make({
  params: {
    component: ({ navItems }) => {
      const { role, isAllowed } = useUserRole();
      const nav = navItems.withComponent(item => (
        <SidebarItem icon={() => item.icon} to={item.href} text={item.title} />
      ));

      // Skipped items
      nav.take('page:search'); // Using search modal instead
      nav.take('page:notifications'); // Excluded from sidebar
      nav.take('page:catalog-graph'); // Excluded from sidebar
      nav.take('page:catalog-import'); // Excluded from sidebar ("Register existing component")
      nav.take('page:app-visualizer'); // Excluded from sidebar
      nav.take('page:home'); // Excluded - redundant with Dashboard and Catalog
      nav.take('page:techdocs'); // Excluded - kept lean and focused on core capabilities

      return (
        <>
          <Sidebar>
            <SidebarLogo />
            <SidebarGroup label="Search" icon={<SearchIcon />} to="/search">
              <SidebarSearchModal />
            </SidebarGroup>
            <SidebarDivider />
            <RoleSwitcher />
            <SidebarDivider />
            <SidebarGroup label="Menu" icon={<MenuIcon />}>
              {role !== 'finops' && nav.take('page:catalog')}
              {role !== 'finops' && nav.take('page:scaffolder')}
              {nav.take('page:dashboard')}
              {nav.take('page:shield-ai')}
              <SidebarDivider />
              <SidebarScrollWrapper>
                {nav.rest({ sortBy: 'title' })}
              </SidebarScrollWrapper>
            </SidebarGroup>
            <SidebarSpace />
            <SidebarDivider />
            <SidebarGroup
              label="Settings"
              icon={<UserSettingsSignInAvatar />}
              to="/settings"
            >
              {nav.take('page:user-settings')}
            </SidebarGroup>
          </Sidebar>
          <ShieldAiFloatingWidget />
        </>
      );
    },
  },
});
