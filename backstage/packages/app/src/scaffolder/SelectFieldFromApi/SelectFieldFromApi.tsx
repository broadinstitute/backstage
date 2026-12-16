/*
 * Copyright 2022 Larder Software Limited
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/*
 * --------------------------------------------------------------------------
 * Local port of `SelectFieldFromApi` from
 * `@roadiehq/plugin-scaffolder-frontend-module-http-request-field` (v2.3.0,
 * Apache-2.0), which has no new frontend system support yet. Modified from the
 * original: rewritten as TypeScript and registered through the new frontend
 * system, and the `oauth` ui:option is not ported.
 *
 * TODO: replace with the upstream package once it ships a new frontend
 * system version — see https://github.com/RoadieHQ/roadie-backstage-plugins/issues/2386
 * and https://github.com/broadinstitute/backstage/issues/440.
 * --------------------------------------------------------------------------
 */
import React, { useState } from 'react';
import {
  useApi,
  identityApiRef,
  discoveryApiRef,
  fetchApiRef,
} from '@backstage/core-plugin-api';
import { ErrorPanel, Progress } from '@backstage/core-components';
import { Select } from '@backstage/ui';
import '../pickerField.css';
import useAsync from 'react-use/lib/useAsync';
import get from 'lodash/get';
import sortBy from 'lodash/sortBy';
import { renderString } from 'nunjucks';
import {
  SelectFieldFromApiProps,
  selectFieldFromApiUiOptionsSchema,
} from './schema';

type Context = Record<string, unknown>;

/** Recursively renders every string in `input` as a Nunjucks template. */
const renderOption = (input: any, context: Context): any => {
  if (!input) {
    return input;
  }
  if (typeof input === 'string') {
    return renderString(input, context);
  }
  if (Array.isArray(input)) {
    return input.map(item => renderOption(item, context));
  }
  if (typeof input === 'object') {
    return Object.fromEntries(
      Object.keys(input).map(key => [key, renderOption(input[key], context)]),
    );
  }
  return input;
};

type Option = { value: string; label: string };

export const SelectFieldFromApi = (props: SelectFieldFromApiProps) => {
  const discoveryApi = useApi(discoveryApiRef);
  const fetchApi = useApi(fetchApiRef);
  const identityApi = useApi(identityApiRef);
  const [dropDownData, setDropDownData] = useState<Option[]>();

  const { formContext, uiSchema, formData } = props;
  const isArrayField = (props as any)?.schema?.type === 'array';
  const parsed = selectFieldFromApiUiOptionsSchema.safeParse(
    uiSchema?.['ui:options'],
  );

  const { error } = useAsync(async () => {
    if (!parsed.success) {
      throw parsed.error;
    }
    const options = parsed.data;
    const identity = await identityApi.getBackstageIdentity();
    const parameters = formContext?.formData;
    const baseUrl = await discoveryApi.getBaseUrl('');

    let init = renderOption(options.params, { parameters, identity });
    if (Array.isArray(init)) {
      // A list of single-key records becomes repeated query params.
      init = init.map(val =>
        val && typeof val === 'object' ? Object.entries(val).flat() : val,
      );
    }
    const query = new URLSearchParams(init);
    const response = await fetchApi.fetch(
      `${baseUrl}${renderOption(options.path, { parameters })}?${query}`,
    );
    const ok = options.successStatusCode
      ? response.status === options.successStatusCode
      : response.ok;
    if (!ok) {
      throw new Error(
        `Failed to retrieve data from API: ${response.statusText}`,
      );
    }

    const body = await response.json();
    const array: any[] = options.arraySelector
      ? get(body, renderOption(options.arraySelector, { parameters }))
      : body;

    const constructed = array.map((item): Option => {
      if (!options.valueSelector) {
        if (typeof item !== 'string') {
          throw new Error(
            `The item provided for the select drop down "${item}" is not a string`,
          );
        }
        return { value: item, label: item };
      }
      const value = get(
        item,
        renderOption(options.valueSelector, { parameters }),
      );
      if (!value) {
        throw new Error('Failed to populate SelectFieldFromApi dropdown');
      }
      let label: string | undefined;
      if (options.labelTemplate) {
        label = renderString(options.labelTemplate, { item }) || value;
      } else if (options.labelSelector) {
        label = get(
          item,
          renderOption(options.labelSelector, { parameters, item }),
        );
      } else {
        label = value;
      }
      return { value, label: label || value };
    });

    setDropDownData(sortBy(constructed, i => i.label?.toLowerCase() ?? ''));
  });

  const {
    title = 'Select',
    description = '',
    placeholder = 'Select from results',
  } = parsed.success ? parsed.data : {};

  if (error) {
    return <ErrorPanel error={error} />;
  }
  if (!dropDownData) {
    return <Progress />;
  }

  const options = dropDownData.map(item => ({
    id: item.value,
    label: item.label,
  }));
  const common = {
    options,
    placeholder,
    label: title,
    description: description || undefined,
    isRequired: props.required,
    isInvalid: (props.rawErrors?.length || 0) > 0 && !formData,
    className: 'scaffolder-picker',
  };

  if (isArrayField) {
    return (
      <Select
        {...common}
        selectionMode="multiple"
        value={Array.isArray(formData) ? formData : []}
        onChange={keys => props.onChange(keys.map(String))}
      />
    );
  }

  return (
    <Select
      {...common}
      selectedKey={typeof formData === 'string' ? formData : null}
      onSelectionChange={key =>
        props.onChange(key === null ? undefined : String(key))
      }
    />
  );
};
