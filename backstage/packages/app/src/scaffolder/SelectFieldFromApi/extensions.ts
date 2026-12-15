import {
  FormFieldBlueprint,
  createFormField,
} from '@backstage/plugin-scaffolder-react/alpha';
import { SelectFieldFromApi } from './SelectFieldFromApi';
import { SelectFieldFromApiSchema } from './schema';

/**
 * New frontend system registration for the `SelectFieldFromApi` field.
 * Referenced from a template via `ui:field: SelectFieldFromApi`; the name
 * matches the Roadie field so templates don't change.
 */
export const selectFieldFromApiFormField = FormFieldBlueprint.make({
  name: 'select-field-from-api',
  params: {
    field: async () =>
      createFormField({
        name: 'SelectFieldFromApi',
        component: SelectFieldFromApi as any,
        schema: SelectFieldFromApiSchema as any,
      }),
  },
});
