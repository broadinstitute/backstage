import {
  FormFieldBlueprint,
  createFormField,
} from '@backstage/plugin-scaffolder-react/alpha';
import { GcpResourcePicker } from './GcpResourcePicker';
import { GcpResourcePickerSchema } from './schema';

/**
 * Register the field with the Scaffolder plugin (new frontend system).
 * Referenced from a template via `ui:field: GcpResourcePicker`.
 *
 * Passing `schema` lets the field appear in the Custom Field Explorer and
 * powers validation/preview in the template editor.
 */
export const gcpResourcePickerFormField = FormFieldBlueprint.make({
  name: 'gcp-resource-picker',
  params: {
    field: async () =>
      createFormField({
        name: 'GcpResourcePicker',
        component: GcpResourcePicker as any,
        schema: GcpResourcePickerSchema as any,
      }),
  },
});
