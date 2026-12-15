import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TestApiProvider, mockApis } from '@backstage/test-utils';
import {
  discoveryApiRef,
  errorApiRef,
  fetchApiRef,
  identityApiRef,
} from '@backstage/core-plugin-api';
import { translationApiRef } from '@backstage/core-plugin-api/alpha';
import { SelectFieldFromApi } from './SelectFieldFromApi';
import { SelectFieldFromApiProps } from './schema';

// jsdom doesn't implement Element.scrollTo, which react-aria calls when it
// scrolls the focused option into view.
beforeAll(() => {
  Element.prototype.scrollTo = jest.fn();
});

describe('<SelectFieldFromApi />', () => {
  const fetchMock = jest.fn();

  const renderField = (uiOptions: Record<string, unknown>, extra = {}) =>
    render(
      <TestApiProvider
        apis={[
          [
            discoveryApiRef,
            { getBaseUrl: async () => 'http://backend/api/' },
          ],
          [fetchApiRef, { fetch: fetchMock }],
          [translationApiRef, mockApis.translation()],
          [errorApiRef, { post: jest.fn(), error$: jest.fn() }],
          [
            identityApiRef,
            {
              getBackstageIdentity: async () => ({
                type: 'user' as const,
                userEntityRef: 'user:default/me',
                ownershipEntityRefs: [],
              }),
            },
          ],
        ]}
      >
        <SelectFieldFromApi
          {...({
            onChange: jest.fn(),
            rawErrors: [],
            schema: { type: 'string' },
            formContext: { formData: { team: 'core' } },
            uiSchema: { 'ui:options': { title: 'Policy', ...uiOptions } },
            ...extra,
          } as unknown as SelectFieldFromApiProps)}
        />
      </TestApiProvider>,
    );

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [
        { label: 'Zeta', value: 'z' },
        { label: 'alpha', value: 'a' },
      ],
    });
  });

  it('fetches from the discovered base url, rendering path and params', async () => {
    renderField({
      path: 'pagerduty/escalation_policies',
      params: { team: '{{ parameters.team }}' },
      labelSelector: 'label',
      valueSelector: 'value',
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://backend/api/pagerduty/escalation_policies?team=core',
    );
    expect(await screen.findByText('Policy')).toBeInTheDocument();
  });

  it('shows an error panel when the request fails', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Boom',
    });
    renderField({ path: 'x', valueSelector: 'value' });

    expect(
      (await screen.findAllByText(/Failed to retrieve data from API: Boom/))
        .length,
    ).toBeGreaterThan(0);
  });

  it('shows an error panel when ui:options are invalid', async () => {
    renderField({ path: undefined });
    expect((await screen.findAllByText(/Required/i)).length).toBeGreaterThan(0);
  });

  const apiOptions = {
    path: 'pagerduty/escalation_policies',
    labelSelector: 'label',
    valueSelector: 'value',
  };

  it('lists options sorted by label and writes the chosen value back', async () => {
    const onChange = jest.fn();
    renderField(apiOptions, { onChange });

    await userEvent.click(await screen.findByRole('button'));
    const options = await screen.findAllByRole('option');
    expect(options.map(o => o.textContent)).toEqual(['alpha', 'Zeta']);

    await userEvent.click(options[1]);
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('z'));
  });

  it('writes an array of values for array fields', async () => {
    const onChange = jest.fn();
    renderField(apiOptions, {
      onChange,
      schema: { type: 'array' },
      formData: [],
    });

    await userEvent.click(await screen.findByRole('button'));
    await userEvent.click(await screen.findByRole('option', { name: 'alpha' }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(['a']));
  });
});
