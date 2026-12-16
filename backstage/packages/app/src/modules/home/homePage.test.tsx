import fs from 'fs';
import path from 'path';
import { parse } from 'yaml';
import { renderTestApp } from '@backstage/frontend-test-utils';
import {
    MockStarredEntitiesApi,
    catalogApiRef,
    entityRouteRef,
    starredEntitiesApiRef,
} from '@backstage/plugin-catalog-react';
import { catalogApiMock } from '@backstage/plugin-catalog-react/testUtils';
import homePlugin from '@backstage/plugin-home/alpha';
import scaffolderPlugin from '@backstage/plugin-scaffolder/alpha';
import searchPlugin from '@backstage/plugin-search/alpha';
import { screen } from '@testing-library/react';
import { iconsApiRef } from '@backstage/frontend-plugin-api';
import { homeIconsModule, homeModule } from '.';
import { toolkitIcons } from './icons';

// Load the real app-config.yaml so this test fails if the home page config
// (extension ids, widget config schema, layout) stops matching the plugins.
const appConfig = parse(
    fs.readFileSync(
        path.resolve(__dirname, '../../../../../app-config.yaml'),
        'utf8',
    ),
);

const isHomeExtension = (entry: unknown) => {
    const id = typeof entry === 'string' ? entry : Object.keys(entry as object)[0];
    return /^(page:home|api:home|app-root-element:home|home-page-widget:)/.test(id);
};

const config = {
    backend: { baseUrl: 'http://localhost:7007' },
    app: {
        baseUrl: 'http://localhost:3000',
        extensions: appConfig.app.extensions.filter(isHomeExtension),
    },
};

const recommendedTemplate = {
    apiVersion: 'scaffolder.backstage.io/v1beta3',
    kind: 'Template',
    metadata: {
        name: 'add-repo',
        title: 'Add a repository',
        description: 'Create a GitHub repository',
        tags: ['recommended'],
    },
    spec: { type: 'service', steps: [], parameters: [] },
};

const renderHome = () =>
    renderTestApp({
        features: [homePlugin, searchPlugin, scaffolderPlugin, homeModule],
        config,
        initialRouteEntries: ['/'],
        mountedRoutes: {
            '/catalog/:namespace/:kind/:name': entityRouteRef,
        },
        apis: [
            [starredEntitiesApiRef, new MockStarredEntitiesApi()],
            [catalogApiRef, catalogApiMock({ entities: [recommendedTemplate] })],
        ],
    });

// The whole app shell plus lazily loaded widgets render in these tests.
jest.setTimeout(30000);

// react-grid-layout renders nothing until it has measured a width, and jsdom
// reports offsetWidth as 0 for every element.
beforeAll(() => {
    // The featured templates widget's scroll controls use IntersectionObserver,
    // which jsdom doesn't implement.
    (window as any).IntersectionObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
        takeRecords() {
            return [];
        }
    };
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
        configurable: true,
        value: 1200,
    });
});

describe('home page (app-config.yaml)', () => {
    it('renders the configured widgets', async () => {
        renderHome();

        for (const title of [
            'Getting Started Documentation',
            'Toolkit',
            'World Clocks',
            'Your Starred Entities',
            'Most Visited',
            'Recently Visited',
            'Recommended Templates',
        ]) {
            expect(
                await screen.findByText(title, {}, { timeout: 10000 }),
            ).toBeInTheDocument();
        }
    });

    it('does not render widgets that are disabled in config', async () => {
        renderHome();

        await screen.findByText('Toolkit', {}, { timeout: 10000 });
        expect(screen.queryByText('Random Joke')).not.toBeInTheDocument();
    });

    it('shows templates tagged with the configured featured tag', async () => {
        renderHome();

        expect(
            await screen.findByText(
                'Add a repository',
                {},
                { timeout: 10000 },
            ),
        ).toBeInTheDocument();
    });

    it('renders the configured toolkit and getting started links', async () => {
        renderHome();

        expect(
            await screen.findByRole(
                'link',
                { name: /^Netbox/ },
                { timeout: 10000 },
            ),
        ).toHaveAttribute('href', 'https://netbox.broadinstitute.org/');
        expect(
            await screen.findByRole('link', {
                name: 'Getting started with Backstage',
            }),
        ).toHaveAttribute('href', '/docs/default/system/idp');
    });
});

describe('toolkit icons (app-config.yaml)', () => {
    it('only references icon names that are registered or built in', () => {
        const toolkit = appConfig.app.extensions.find(
            (entry: unknown) =>
                typeof entry === 'object' &&
                entry !== null &&
                'home-page-widget:home/toolkit' in entry,
        );
        const icons: string[] = toolkit['home-page-widget:home/toolkit'].config.tools.map(
            (tool: { icon?: string }) => tool.icon,
        );

        // An unknown name silently falls back to a generic link icon, so a typo
        // would otherwise go unnoticed.
        for (const icon of icons.filter(name => name?.startsWith('broad:'))) {
            expect(Object.keys(toolkitIcons)).toContain(icon);
        }
        expect(icons.some(name => name?.startsWith('broad:'))).toBe(true);
    });
});

describe('toolkit icon bundle', () => {
    it('is picked up by the app icons API under the names used in config', async () => {
        const { apis } = renderTestApp({
            features: [homeIconsModule],
            config: { app: { baseUrl: 'http://localhost:3000' } },
        });

        const iconsApi = apis.get(iconsApiRef);
        for (const name of Object.keys(toolkitIcons)) {
            expect(iconsApi?.icon(name)).toBeTruthy();
        }
        expect(iconsApi?.icon('broad:does-not-exist')).toBeUndefined();
    });
});
