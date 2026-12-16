import { renderTestApp } from '@backstage/frontend-test-utils';
import {
    MockStarredEntitiesApi,
    catalogApiRef,
    entityRouteRef,
    starredEntitiesApiRef,
} from '@backstage/plugin-catalog-react';
import { catalogApiMock } from '@backstage/plugin-catalog-react/testUtils';
import { formFieldsApiRef } from '@backstage/plugin-scaffolder-react/alpha';
import scaffolderPlugin from '@backstage/plugin-scaffolder/alpha';
import { screen } from '@testing-library/react';
import { scaffolderModule } from '.';

const template = (name: string, tags: string[]) => ({
    apiVersion: 'scaffolder.backstage.io/v1beta3',
    kind: 'Template',
    metadata: { name, title: name, description: `${name} template`, tags },
    spec: { type: 'service', steps: [], parameters: [] },
});

const groupsConfig = {
    backend: { baseUrl: 'http://localhost:7007' },
    app: {
        baseUrl: 'http://localhost:3000',
        extensions: [
            {
                'sub-page:scaffolder/templates': {
                    config: {
                        enableBackstageUi: true,
                        groups: [
                            {
                                title: 'Terraform',
                                filter: { 'metadata.tags': { $contains: 'terraform' } },
                            },
                            {
                                title: 'Python',
                                filter: { 'metadata.tags': { $contains: 'python' } },
                            },
                        ],
                    },
                },
            },
        ],
    },
};

const renderCreatePage = () =>
    renderTestApp({
        features: [scaffolderPlugin, scaffolderModule],
        config: groupsConfig,
        initialRouteEntries: ['/create'],
        mountedRoutes: {
            '/catalog/:namespace/:kind/:name': entityRouteRef,
        },
        apis: [
            [starredEntitiesApiRef, new MockStarredEntitiesApi()],
            [
                catalogApiRef,
                catalogApiMock({
                    entities: [
                        template('tf-template', ['terraform']),
                        template('py-template', ['python']),
                        template('misc-template', ['misc']),
                    ],
                }),
            ],
        ],
    });

describe('scaffolderModule', () => {
    it('registers every custom form field with the native scaffolder', async () => {
        const { apis } = renderCreatePage();

        const fields = await apis.get(formFieldsApiRef)!.loadFormFields();
        const names = fields.map(f => (f as any).name ?? (f as any).$$type);

        expect(names).toEqual(
            expect.arrayContaining([
                'GithubTeamPicker',
                'GoogleAccessToken',
                'GcpResourcePicker',
                'GcpBillingAccountPicker',
                'SelectFieldFromApi',
            ]),
        );
    });

    it('renders the configured template groups on the Create page', async () => {
        renderCreatePage();

        // The first assertion waits for the whole Create page to render, which can
        // exceed the default 1s under parallel test load.
        expect(
            await screen.findByText('Terraform', {}, { timeout: 10000 }),
        ).toBeInTheDocument();
        expect(await screen.findByText('Python')).toBeInTheDocument();
        expect(await screen.findByText('Other Templates')).toBeInTheDocument();
        expect(await screen.findByText('tf-template')).toBeInTheDocument();
        expect(await screen.findByText('misc-template')).toBeInTheDocument();
    });
});
