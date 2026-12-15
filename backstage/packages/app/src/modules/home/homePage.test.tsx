import fs from 'fs';
import path from 'path';
import { parse } from 'yaml';
import { renderTestApp } from '@backstage/frontend-test-utils';
import {
    MockStarredEntitiesApi,
    catalogApiRef,
    starredEntitiesApiRef,
} from '@backstage/plugin-catalog-react';
import { catalogApiMock } from '@backstage/plugin-catalog-react/testUtils';
import homePlugin from '@backstage/plugin-home/alpha';
import searchPlugin from '@backstage/plugin-search/alpha';
import { screen } from '@testing-library/react';
import { homeModule } from '.';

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

const renderHome = () =>
    renderTestApp({
        features: [homePlugin, searchPlugin, homeModule],
        config,
        initialRouteEntries: ['/'],
        apis: [
            [starredEntitiesApiRef, new MockStarredEntitiesApi()],
            [catalogApiRef, catalogApiMock({ entities: [] })],
        ],
    });

// The whole app shell plus lazily loaded widgets render in these tests.
jest.setTimeout(30000);

// react-grid-layout renders nothing until it has measured a width, and jsdom
// reports offsetWidth as 0 for every element.
beforeAll(() => {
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
