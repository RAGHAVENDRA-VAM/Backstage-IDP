import { SidebarPage } from '@backstage/core-components';
import {
  coreExtensionData,
  createExtension,
  createExtensionInput,
} from '@backstage/frontend-plugin-api';
import { EnterprisePersonaBar } from '../RoleSwitcher';

// Repair any accidentally unpinned sidebar state caused by the previous inline sidebar switcher
if (typeof window !== 'undefined') {
  try {
    if (window.localStorage.getItem('sidebarPinState') === 'false') {
      window.localStorage.setItem('sidebarPinState', 'true');
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

export const EnterpriseAppLayout = createExtension({
  name: 'layout',
  attachTo: { id: 'app/root', input: 'children' },
  inputs: {
    nav: createExtensionInput([coreExtensionData.reactElement], {
      singleton: true,
    }),
    content: createExtensionInput([coreExtensionData.reactElement], {
      singleton: true,
    }),
  },
  output: [coreExtensionData.reactElement],
  factory: ({ inputs }) => [
    coreExtensionData.reactElement(
      <SidebarPage>
        {inputs.nav.get(coreExtensionData.reactElement)}
        <div style={{ width: '100%', minWidth: 0 }}>
          <EnterprisePersonaBar />
          {inputs.content.get(coreExtensionData.reactElement)}
        </div>
      </SidebarPage>,
    ),
  ],
});
