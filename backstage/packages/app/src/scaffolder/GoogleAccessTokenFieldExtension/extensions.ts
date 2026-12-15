import {
    FormFieldBlueprint,
    createFormField,
} from '@backstage/plugin-scaffolder-react/alpha';
import { GoogleAccessTokenField } from './GoogleAccessTokenFieldExtension';

/**
 * Register the field with the Scaffolder plugin (new frontend system).
 * Referenced from a template via `ui:field: GoogleAccessToken`.
 */
export const googleAccessTokenFormField = FormFieldBlueprint.make({
    name: 'google-access-token',
    params: {
        field: async () =>
            createFormField({
                name: 'GoogleAccessToken',
                component: GoogleAccessTokenField as any,
            }),
    },
});
