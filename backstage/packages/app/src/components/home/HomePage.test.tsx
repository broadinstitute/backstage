import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderInTestApp, TestApiProvider } from '@backstage/test-utils';
import { useLocation } from 'react-router-dom';
import { identityApiRef } from '@backstage/core-plugin-api';
import { searchPlugin } from '@backstage/plugin-search';
import { HomePage } from './HomePage';

// The starred/visited widgets need the catalog and visits APIs and are not
// what is under test here.
jest.mock('@backstage/plugin-home', () => ({
    HomePageStarredEntities: () => <div>starred-widget</div>,
    HomePageTopVisited: () => <div>top-visited-widget</div>,
    HomePageRecentlyVisited: () => <div>recently-visited-widget</div>,
    TemplateBackstageLogo: () => <svg data-testid="logo" />,
    TemplateBackstageLogoIcon: () => <svg />,
}));

const identityApi = {
    getProfileInfo: async () => ({ displayName: 'Alaric Hartmann' }),
};

const LocationProbe = () => {
    const { pathname, search } = useLocation();
    return <div data-testid="location">{`${pathname}${search}`}</div>;
};

const renderPage = () =>
    renderInTestApp(
        <TestApiProvider apis={[[identityApiRef, identityApi]]}>
            <HomePage />
            <LocationProbe />
        </TestApiProvider>,
        { mountedRoutes: { '/search': searchPlugin.routes.root } },
    );

describe('<HomePage />', () => {
    it('greets the signed-in user by first name', async () => {
        await renderPage();

        expect(
            await screen.findByRole('heading', { name: /, Alaric$/ }),
        ).toBeInTheDocument();
    });

    it('lists the getting started and quick links', async () => {
        await renderPage();

        expect(
            screen.getByRole('link', {
                name: 'Getting started with Backstage',
            }),
        ).toHaveAttribute('href', '/docs/default/system/idp');
        expect(
            screen.getByRole('link', { name: 'Netbox' }),
        ).toHaveAttribute('href', 'https://netbox.broadinstitute.org/');
    });

    it('renders the world clocks', async () => {
        await renderPage();

        for (const label of ['NYC', 'UTC', 'STO', 'TYO']) {
            expect(screen.getByText(label)).toBeInTheDocument();
        }
    });

    it('renders the plugin-home widgets', async () => {
        await renderPage();

        expect(screen.getByText('starred-widget')).toBeInTheDocument();
        expect(screen.getByText('top-visited-widget')).toBeInTheDocument();
        expect(screen.getByText('recently-visited-widget')).toBeInTheDocument();
    });

    it('searches when the search field is submitted', async () => {
        await renderPage();

        const input = screen.getByRole('searchbox');
        await userEvent.type(input, 'looker{enter}');

        await waitFor(() =>
            expect(screen.getByTestId('location')).toHaveTextContent(
                '/search?query=looker',
            ),
        );
    });
});
