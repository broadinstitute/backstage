import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { HomePageWidgetBlueprint } from '@backstage/plugin-home-react/alpha';

/**
 * Home page widget listing the getting started docs. Place it in the grid via
 * `page:home` `defaultConfig` in app-config.yaml using the component name
 * `HomePageGettingStarted`.
 */
const gettingStartedWidget = HomePageWidgetBlueprint.make({
    name: 'getting-started',
    params: {
        name: 'HomePageGettingStarted',
        title: 'Getting Started Documentation',
        description: 'Links to the getting started guides in TechDocs',
        components: () =>
            import('./GettingStartedContent').then(m => ({
                Content: m.Content,
            })),
    },
});

export const homeModule = createFrontendModule({
    pluginId: 'home',
    extensions: [gettingStartedWidget],
});

export { homeIconsModule } from './icons';
