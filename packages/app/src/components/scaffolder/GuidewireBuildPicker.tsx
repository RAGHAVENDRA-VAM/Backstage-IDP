import React, { useEffect, useState } from 'react';
import {
  FormControl,
  FormHelperText,
  InputLabel,
  MenuItem,
  Select,
} from '@material-ui/core';
import { createFrontendModule } from '@backstage/frontend-plugin-api';
import {
  createScaffolderFieldExtension,
  FieldExtensionComponentProps,
} from '@backstage/plugin-scaffolder-react';
import { ScaffolderFieldExtensionBlueprint } from '@backstage/plugin-scaffolder-react/alpha';

const GuidewireBranchPickerComponent = (
  props: FieldExtensionComponentProps<string>,
) => {
  const { onChange, formData, formContext, schema, rawErrors } = props;
  const selectedApp = formContext?.formData?.starsystem || 'claimcenter';
  const [branches, setBranches] = useState<string[]>(['refs/heads/develop']);

  useEffect(() => {
    let active = true;
    fetch(`/api/guidewire/branches?app=${encodeURIComponent(selectedApp)}`)
      .then(r => r.json())
      .then(data => {
        if (!active) return;
        const list: string[] = Array.isArray(data?.branches) ? data.branches : ['refs/heads/develop'];
        setBranches(list);
        if (!formData || !list.includes(formData)) {
          onChange(list[0]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedApp]);

  return (
    <FormControl fullWidth error={Boolean(rawErrors?.length)}>
      <InputLabel>{schema.title || 'Source Branch'}</InputLabel>
      <Select
        value={formData || branches[0] || ''}
        onChange={e => onChange(String(e.target.value))}
      >
        {branches.map(b => (
          <MenuItem key={b} value={b}>
            {b}
          </MenuItem>
        ))}
      </Select>
      <FormHelperText>
        Branches for {selectedApp}
      </FormHelperText>
    </FormControl>
  );
};

const GuidewireBuildPickerComponent = (
  props: FieldExtensionComponentProps<string>,
) => {
  const { onChange, formData, formContext, schema, rawErrors } = props;
  const selectedApp = formContext?.formData?.starsystem || 'claimcenter';
  const selectedBranch = formContext?.formData?.branch || 'refs/heads/develop';
  const [builds, setBuilds] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    fetch(
      `/api/guidewire/builds?app=${encodeURIComponent(selectedApp)}&branch=${encodeURIComponent(selectedBranch)}`,
    )
      .then(r => r.json())
      .then(data => {
        if (!active) return;
        const list: string[] = Array.isArray(data?.builds) ? data.builds : [];
        setBuilds(list);
        if (list.length > 0 && (!formData || !list.includes(formData))) {
          onChange(list[0]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedApp, selectedBranch]);

  return (
    <FormControl fullWidth error={Boolean(rawErrors?.length)}>
      <InputLabel>{schema.title || 'Build # / Dockerize #'}</InputLabel>
      <Select
        value={formData || builds[0] || ''}
        onChange={e => onChange(String(e.target.value))}
      >
        {builds.map(b => (
          <MenuItem key={b} value={b}>
            {b}
          </MenuItem>
        ))}
      </Select>
      <FormHelperText>
        Available builds for {selectedApp} ({selectedBranch})
      </FormHelperText>
    </FormControl>
  );
};

export const GuidewireBranchPickerExtension = createScaffolderFieldExtension({
  name: 'GuidewireBranchPicker',
  component: GuidewireBranchPickerComponent,
});

export const GuidewireBuildPickerExtension = createScaffolderFieldExtension({
  name: 'GuidewireBuildPicker',
  component: GuidewireBuildPickerComponent,
});

export const guidewirePickersModule = createFrontendModule({
  pluginId: 'scaffolder',
  extensions: [
    ScaffolderFieldExtensionBlueprint.make({
      name: 'guidewire-branch-picker',
      params: {
        field: GuidewireBranchPickerExtension,
      },
    }),
    ScaffolderFieldExtensionBlueprint.make({
      name: 'guidewire-build-picker',
      params: {
        field: GuidewireBuildPickerExtension,
      },
    }),
  ],
});
