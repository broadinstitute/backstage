/*
 * --------------------------------------------------------------------------
 * Custom Scaffolder field extension that lets the signed-in user pick a GCP
 * project or folder they have access to, authenticating to the Cloud
 * Resource Manager API with the user's own Google OAuth credentials.
 *
 * The set of projects/folders a single user can see may be very large, so
 * this field does NOT eagerly load everything. Instead it performs a
 * debounced, server-side search against the Resource Manager `:search`
 * endpoints (which only return resources the caller has access to) and caps
 * each request to a single page. When more results exist than were
 * returned, the user is prompted to refine their search.
 *
 * Companion to `GoogleAccessTokenFieldExtension` — that field forwards the
 * user's token to the Scaffolder backend as a task secret; this field uses
 * the same user credentials in the browser to populate a picker.
 *
 * Drop it into your Backstage app (typically
 * `packages/app/src/scaffolder/GcpResourcePicker/`) and register it as shown
 * in `extensions.ts`. Reference it from a template via
 * `ui:field: GcpResourcePicker`.
 * --------------------------------------------------------------------------
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  useApi,
  googleAuthApiRef,
  errorApiRef,
} from '@backstage/core-plugin-api';
import { Combobox } from '@backstage/ui';
import '../pickerField.css';
import useDebounce from 'react-use/lib/useDebounce';
import { GcpResourcePickerProps } from './schema';

/**
 * Default OAuth scopes used to acquire the user's Google access token. The
 * read-only Cloud Platform scope is sufficient to list projects/folders.
 * Whatever scopes are requested here must also be listed under the Google
 * auth provider's `additionalScopes` in app-config so the session covers
 * them.
 */
const DEFAULT_SCOPES = [
  'https://www.googleapis.com/auth/cloud-platform.read-only',
];

/** How many results to request per search. Kept small on purpose. */
const DEFAULT_PAGE_SIZE = 25;

const RESOURCE_MANAGER_BASE = 'https://cloudresourcemanager.googleapis.com/v3';

export type GcpResourceType = 'project' | 'folder';
export type GcpResourceOutputFormat = 'id' | 'resourceName';

type GcpResourceOption = {
  /** Human-readable label shown in the dropdown. */
  label: string;
  /** Secondary text (the id / resource name) shown under the label. */
  secondary: string;
  /** The value written back to the template, per `outputFormat`. */
  value: string;
};

type SearchResult = {
  options: GcpResourceOption[];
  /** True when the API reported more results than we fetched. */
  hasMore: boolean;
};

/**
 * Build the value emitted to the template for a given API resource.
 */
const formatProjectValue = (
  project: { name?: string; projectId?: string },
  outputFormat: GcpResourceOutputFormat,
): string =>
  outputFormat === 'resourceName' ? project.name ?? '' : project.projectId ?? '';

const formatFolderValue = (
  folder: { name?: string },
  outputFormat: GcpResourceOutputFormat,
): string => {
  const name = folder.name ?? '';
  if (outputFormat === 'resourceName') {
    return name;
  }
  // name looks like `folders/123456789`; strip the prefix for the short id.
  return name.replace(/^folders\//, '');
};

const searchProjects = async (
  token: string,
  query: string,
  pageSize: number,
  outputFormat: GcpResourceOutputFormat,
  signal: AbortSignal,
): Promise<SearchResult> => {
  const params = new URLSearchParams({ pageSize: String(pageSize) });
  const term = query.trim();
  if (term) {
    // The search grammar has no bare free-text mode: a raw term (especially
    // one containing a hyphen, which is read as an operator) is rejected with
    // a 400. It also splits a query on unquoted whitespace and ANDs the
    // resulting expressions, with no quoted-phrase prefix mode — so a
    // multi-word term such as a display name ("IT Looker Dashboards") must be
    // broken into one prefix expression per token, or it 400s. Each
    // `displayName:<tok>*` matches that token (as a prefix) within the name.
    const tokens = term.split(/\s+/);
    if (tokens.length === 1) {
      // A single token may be an id or a display name; match either.
      params.set('query', `id:${term}* OR displayName:${term}*`);
    } else {
      // Project ids never contain spaces, so a multi-word term can only be a
      // display name. Require every token to be present (prefix match).
      params.set(
        'query',
        tokens.map(token => `displayName:${token}*`).join(' AND '),
      );
    }
  }
  const res = await fetch(
    `${RESOURCE_MANAGER_BASE}/projects:search?${params.toString()}`,
    { headers: { Authorization: `Bearer ${token}` }, signal },
  );
  if (!res.ok) {
    throw new Error(
      `Cloud Resource Manager projects:search failed (${res.status}): ${await res
        .text()
        .catch(() => '')}`,
    );
  }
  const body = (await res.json()) as {
    projects?: {
      name?: string;
      projectId?: string;
      displayName?: string;
      state?: string;
    }[];
    nextPageToken?: string;
  };
  const options = (body.projects ?? [])
    // projects:search returns projects in every lifecycle state (including
    // DELETE_REQUESTED); only surface live ones.
    .filter(project => (project.state ?? 'ACTIVE') === 'ACTIVE')
    // Defensive guard: only keep genuine project resources.
    .filter(
      project =>
        Boolean(project.projectId) ||
        (project.name ?? '').startsWith('projects/'),
    )
    .map(project => ({
      label: project.displayName ?? project.projectId ?? project.name ?? '',
      secondary: project.projectId ?? project.name ?? '',
      value: formatProjectValue(project, outputFormat),
    }));
  return { options, hasMore: Boolean(body.nextPageToken) };
};

const searchFolders = async (
  token: string,
  query: string,
  parent: string | undefined,
  pageSize: number,
  outputFormat: GcpResourceOutputFormat,
  signal: AbortSignal,
): Promise<SearchResult> => {
  // folders:search query supports `displayName`, `parent` and `state`.
  const terms: string[] = [];
  const term = query.trim();
  if (term) {
    // See searchProjects: the grammar ANDs whitespace-separated expressions
    // and has no quoted-phrase mode, so split a multi-word display name into
    // one prefix expression per token.
    terms.push(...term.split(/\s+/).map(token => `displayName:${token}*`));
  }
  if (parent) {
    terms.push(`parent=${parent}`);
  }
  const params = new URLSearchParams({ pageSize: String(pageSize) });
  if (terms.length > 0) {
    params.set('query', terms.join(' AND '));
  }
  const res = await fetch(
    `${RESOURCE_MANAGER_BASE}/folders:search?${params.toString()}`,
    { headers: { Authorization: `Bearer ${token}` }, signal },
  );
  if (!res.ok) {
    throw new Error(
      `Cloud Resource Manager folders:search failed (${res.status}): ${await res
        .text()
        .catch(() => '')}`,
    );
  }
  const body = (await res.json()) as {
    folders?: { name?: string; displayName?: string; state?: string }[];
    nextPageToken?: string;
  };
  const options = (body.folders ?? [])
    // folders:search returns folders in every lifecycle state; only surface
    // live ones.
    .filter(folder => (folder.state ?? 'ACTIVE') === 'ACTIVE')
    // Defensive guard: only keep genuine folder resources.
    .filter(folder => (folder.name ?? '').startsWith('folders/'))
    .map(folder => ({
      label: folder.displayName ?? folder.name ?? '',
      secondary: folder.name ?? '',
      value: formatFolderValue(folder, outputFormat),
    }));
  return { options, hasMore: Boolean(body.nextPageToken) };
};

/**
 * Field component: a search-as-you-type picker for GCP projects or folders
 * the signed-in user has access to.
 */
export const GcpResourcePicker = (props: GcpResourcePickerProps) => {
  const {
    onChange,
    rawErrors,
    required,
    formData,
    schema: { title, description },
    uiSchema,
  } = props;

  const googleAuth = useApi(googleAuthApiRef);
  const errorApi = useApi(errorApiRef);

  const options = uiSchema?.['ui:options'];
  const resourceType: GcpResourceType = options?.resourceType ?? 'project';
  const outputFormat: GcpResourceOutputFormat = options?.outputFormat ?? 'id';
  const parent = options?.parent;
  const scopes = options?.scopes ?? DEFAULT_SCOPES;
  const pageSize = options?.pageSize ?? DEFAULT_PAGE_SIZE;

  const [inputValue, setInputValue] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<GcpResourceOption | null>(null);
  const [result, setResult] = useState<SearchResult>({
    options: [],
    hasMore: false,
  });
  const [loading, setLoading] = useState(false);

  // Keep the displayed selection in sync with the field's stored value. The
  // form may seed `formData` (a configured default, or a value restored when
  // the user navigates back to this step) before any search has run. Prefer a
  // fully-labelled option from the loaded search results; otherwise fall back
  // to a placeholder built from the raw value so the stored value still shows.
  // An existing placeholder for the same value is reused so we don't downgrade
  // a richer selection on every render.
  useEffect(() => {
    setSelected(prev => {
      if (!formData) {
        return prev ? null : prev;
      }
      const match = result.options.find(option => option.value === formData);
      if (match) {
        return match;
      }
      if (prev?.value === formData) {
        return prev;
      }
      return { label: formData, secondary: formData, value: formData };
    });
  }, [formData, result.options]);

  // With a controlled `inputValue`, Combobox does not write the selected
  // option's label into the input itself (MUI's Autocomplete did), so mirror
  // it here whenever the selection changes. The value is a dependency as well
  // as the label so that picking a different resource with the same display
  // name resets text the user typed in between. When a selection is cleared
  // (e.g. the form is reset) the input is cleared too, but only on that
  // transition: with no selection yet, the input holds the user's search text.
  const selectedLabel = selected?.label;
  const selectedValue = selected?.value;
  const hadSelection = useRef(false);
  useEffect(() => {
    if (selectedLabel !== undefined) {
      hadSelection.current = true;
      setInputValue(selectedLabel);
    } else if (hadSelection.current) {
      hadSelection.current = false;
      setInputValue('');
    }
  }, [selectedLabel, selectedValue]);

  // Debounce the typed input so we don't fire a request per keystroke.
  useDebounce(() => setQuery(inputValue), 300, [inputValue]);

  // Run the search whenever the debounced query (or relevant config) changes.
  // The AbortController is aborted on cleanup, so when the user keeps typing —
  // or any dependency changes — the previous, possibly slower request is
  // cancelled before a new one starts. Without this, an older response could
  // resolve after a newer one and overwrite the UI with stale results.
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    (async () => {
      try {
        const token = await googleAuth.getAccessToken(scopes);
        const next =
          resourceType === 'folder'
            ? await searchFolders(
                token,
                query,
                parent,
                pageSize,
                outputFormat,
                signal,
              )
            : await searchProjects(
                token,
                query,
                pageSize,
                outputFormat,
                signal,
              );
        if (!signal.aborted) {
          setResult(next);
        }
      } catch (e) {
        // A cleanup-triggered abort rejects the fetch; that's expected, so
        // only surface genuine failures from the still-current request.
        if (!signal.aborted) {
          errorApi.post(e as Error);
          setResult({ options: [], hasMore: false });
        }
      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    })();
    return () => controller.abort();
  }, [
    query,
    resourceType,
    parent,
    pageSize,
    outputFormat,
    scopes,
    googleAuth,
    errorApi,
  ]);

  // The selected option must be present in `options` for Combobox to resolve
  // `selectedKey`, even when the current search results no longer include it.
  const comboboxOptions = useMemo(() => {
    const items = result.options.map(option => ({
      id: option.value,
      label: option.label,
      description: option.secondary,
    }));
    if (selected && !items.some(item => item.id === selected.value)) {
      items.unshift({
        id: selected.value,
        label: selected.label,
        description: selected.secondary,
      });
    }
    return items;
  }, [result.options, selected]);

  const updateChange = (key: React.Key | null) => {
    const option =
      key === null
        ? null
        : comboboxOptions.find(item => item.id === String(key)) ?? null;
    setSelected(
      option
        ? {
            label: option.label,
            secondary: option.description ?? '',
            value: option.id,
          }
        : null,
    );
    onChange(option?.id ?? '');
  };

  const noun = resourceType === 'folder' ? 'folder' : 'project';
  const hasMore = result.hasMore;
  const helperText = hasMore
    ? `Showing the first ${pageSize} matches — refine your search to narrow results.`
    : description;

  return (
    <Combobox
      className="scaffolder-picker"
      options={comboboxOptions}
      selectedKey={selected?.value ?? null}
      onSelectionChange={updateChange}
      // Results are already filtered by the Resource Manager search query on
      // the server, so don't filter again client-side.
      search={{
        mode: 'server',
        inputValue,
        onInputChange: setInputValue,
      }}
      loading={{ state: loading ? 'loading' : 'idle' }}
      label={title ?? `GCP ${noun}`}
      description={helperText}
      isRequired={required}
      isInvalid={rawErrors?.length > 0}
      placeholder={`Start typing to search ${noun}s`}
    />
  );
};
