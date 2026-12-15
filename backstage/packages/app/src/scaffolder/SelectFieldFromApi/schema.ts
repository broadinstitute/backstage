import { z } from 'zod/v3';
import { makeFieldSchema } from '@backstage/plugin-scaffolder-react';

/**
 * Schema for the SelectFieldFromApi field. Mirrors the `ui:options` accepted
 * by `@roadiehq/plugin-scaffolder-frontend-module-http-request-field` so
 * existing templates keep working unchanged.
 *
 * Not ported: the Roadie `oauth` option (sign in to a third-party provider to
 * obtain a bearer token). No template here uses it.
 */
type ZodImpl = typeof z;

const output = (zImpl: ZodImpl): any =>
  zImpl.union([zImpl.string(), zImpl.array(zImpl.string())]);

const selector = (zImpl: ZodImpl) =>
  zImpl.union([zImpl.string(), zImpl.array(zImpl.string())]);

const uiOptions = (zImpl: ZodImpl): any =>
  zImpl.object({
    path: zImpl
      .string()
      .describe(
        'Path on the Backstage backend (resolved via the discovery API) to fetch the dropdown data from, e.g. "pagerduty/escalation_policies".',
      ),
    params: zImpl
      .union([
        zImpl.record(zImpl.string(), zImpl.string()),
        zImpl.array(zImpl.record(zImpl.string(), zImpl.string())),
      ])
      .optional()
      .describe(
        'Query parameters. Values are Nunjucks templates rendered with `parameters` (current form data) and `identity`.',
      ),
    arraySelector: selector(zImpl)
      .optional()
      .describe(
        'Lodash path to the array in the response body. Defaults to the body itself.',
      ),
    valueSelector: selector(zImpl)
      .optional()
      .describe(
        'Lodash path to the value of each item. If omitted, items must be strings and are used directly.',
      ),
    labelSelector: selector(zImpl)
      .optional()
      .describe('Lodash path to the label of each item.'),
    labelTemplate: zImpl
      .string()
      .optional()
      .describe(
        'Nunjucks template for each label, rendered with `item`. Takes precedence over labelSelector.',
      ),
    successStatusCode: zImpl
      .number()
      .optional()
      .describe('Treat only this status code as success instead of any 2xx.'),
    title: zImpl.string().optional(),
    description: zImpl.string().optional(),
    placeholder: zImpl
      .string()
      .optional()
      .describe('Placeholder text shown in the empty select box.'),
  });

export const SelectFieldFromApiFieldSchema = makeFieldSchema({
  output,
  uiOptions,
});

/** Zod schema used at runtime to validate `ui:options`. */
export const selectFieldFromApiUiOptionsSchema = uiOptions(z);

/** @public */
export type SelectFieldFromApiProps = typeof SelectFieldFromApiFieldSchema.type;

/** @public */
export const SelectFieldFromApiSchema = SelectFieldFromApiFieldSchema.schema;
