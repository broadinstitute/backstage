import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { githubTeamPickerFormField } from '../../scaffolder/GithubTeamPicker/GithubTeamPicker';
import { googleAccessTokenFormField } from '../../scaffolder/GoogleAccessTokenFieldExtension';
import { gcpResourcePickerFormField } from '../../scaffolder/GcpResourcePicker';
import { gcpBillingAccountPickerFormField } from '../../scaffolder/GcpBillingAccountPicker';
import { selectFieldFromApiFormField } from '../../scaffolder/SelectFieldFromApi';

/**
 * Custom scaffolder form fields, registered through the new frontend system.
 * Template grouping is configured in app-config under
 * `app.extensions` -> `sub-page:scaffolder/templates`.
 */
export const scaffolderModule = createFrontendModule({
    pluginId: 'scaffolder',
    extensions: [
        githubTeamPickerFormField,
        googleAccessTokenFormField,
        gcpResourcePickerFormField,
        gcpBillingAccountPickerFormField,
        selectFieldFromApiFormField,
    ],
});
