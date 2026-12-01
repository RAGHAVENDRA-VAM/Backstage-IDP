import { useEffect } from 'react';
import {
  Sidebar,
  SidebarDivider,
  SidebarGroup,
  SidebarItem,
  SidebarScrollWrapper,
  SidebarSpace,
  useSidebarPinState,
} from '@backstage/core-components';
import { NavContentBlueprint } from '@backstage/plugin-app-react';
import { SidebarLogo } from './SidebarLogo';
import MenuIcon from '@material-ui/icons/Menu';
import SearchIcon from '@material-ui/icons/Search';
import { SidebarSearchModal } from '@backstage/plugin-search';
import { UserSettingsSignInAvatar } from '@backstage/plugin-user-settings';
import { AcmeAiFloatingWidget as ShieldAiFloatingWidget } from '../ai';
import { useUserRole } from '../RoleContext';

export const SidebarContent = NavContentBlueprint.make({
  params: {
    component: ({ navItems }) => {
      const { role } = useUserRole();
      const { isPinned, isMobile, toggleSidebarPinState } = useSidebarPinState();

      // Keep desktop sidebar anchored open so hovering/moving the cursor never slides nav items sideways
      useEffect(() => {
        if (!isMobile && !isPinned) {
          toggleSidebarPinState();
        }
      }, [isMobile, isPinned, toggleSidebarPinState]);

      const nav = navItems.withComponent(item => (
        <SidebarItem icon={() => item.icon} to={item.href} text={item.title} />
      ));

      // Always take skipped & role-gated items BEFORE nav.rest() so they never leak below the divider
      nav.take('page:search'); // Using search modal instead
      nav.take('page:notifications'); // Excluded from sidebar
      nav.take('page:catalog-graph'); // Excluded from sidebar
      nav.take('page:catalog-import'); // Excluded from sidebar ("Register existing component")
      nav.take('page:app-visualizer'); // Excluded from sidebar
      nav.take('page:home'); // Excluded - redundant with Dashboard and Catalog
      nav.take('page:techdocs'); // Excluded - kept lean and focused on core capabilities

      const catalogItem = nav.take('page:catalog');
      const scaffolderItem = nav.take('page:scaffolder');
      const dashboardItem = nav.take('page:dashboard');
      const aiItem = nav.take('page:shield-ai');
      const settingsItem = nav.take('page:user-settings');

      return (
        <>
          <Sidebar disableExpandOnHover={!isMobile}>
            <SidebarLogo />
            <SidebarGroup label="Search" icon={<SearchIcon />} to="/search">
              <SidebarSearchModal />
            </SidebarGroup>
            <SidebarDivider />
            <SidebarGroup label="Menu" icon={<MenuIcon />}>
              {role !== 'finops' && catalogItem}
              {role !== 'finops' && scaffolderItem}
              {dashboardItem}
              {aiItem}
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
              {settingsItem}
            </SidebarGroup>
          </Sidebar>
          <ShieldAiFloatingWidget />
        </>
      );
    },
  },
});
