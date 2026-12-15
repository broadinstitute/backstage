import {
  FormFieldBlueprint,
  createFormField,
} from '@backstage/plugin-scaffolder-react/alpha';
import { GcpBillingAccountPicker } from './GcpBillingAccountPicker';
import { GcpBillingAccountPickerSchema } from './schema';

/**
 * Register the field with the Scaffolder plugin (new frontend system).
 * Referenced from a template via `ui:field: GcpBillingAccountPicker`.
 *
 * Passing `schema` lets the field appear in the Custom Field Explorer and
 * powers validation/preview in the template editor.
 */
export const gcpBillingAccountPickerFormField = FormFieldBlueprint.make({
  name: 'gcp-billing-account-picker',
  params: {
    field: async () =>
      createFormField({
        name: 'GcpBillingAccountPicker',
        component: GcpBillingAccountPicker as any,
        schema: GcpBillingAccountPickerSchema as any,
      }),
  },
});
