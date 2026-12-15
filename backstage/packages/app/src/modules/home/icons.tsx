import React from 'react';
import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { IconBundleBlueprint } from '@backstage/plugin-app-react';
import {
    RiCustomerService2Fill,
    RiGithubFill,
    RiGlobalFill,
    RiGraduationCapFill,
    RiLineChartFill,
    RiServerFill,
    RemixiconComponentType,
} from '@remixicon/react';

/**
 * Pre-colored icons for the home page Toolkit widget. The widget resolves each
 * tool's `icon` through the app icon registry, so these are referenced by name
 * from `home-page-widget:home/toolkit` in app-config.yaml (for example
 * `icon: broad:github`). Colors are mid-tone so they read on light and dark.
 */
const colored = (Icon: RemixiconComponentType, color: string) => (
    <Icon style={{ color }} />
);

export const toolkitIcons = {
    'broad:github': colored(RiGithubFill, '#8250df'),
    'broad:servicenow': colored(RiCustomerService2Fill, '#2fb344'),
    'broad:netbox': colored(RiServerFill, '#0ea5e9'),
    'broad:ddi': colored(RiGlobalFill, '#a855f7'),
    'broad:grafana': colored(RiLineChartFill, '#f97316'),
    'broad:training': colored(RiGraduationCapFill, '#4285f4'),
};

// IconBundleBlueprint is limited to the app plugin.
export const homeIconsModule = createFrontendModule({
    pluginId: 'app',
    extensions: [
        IconBundleBlueprint.make({
            name: 'home-toolkit',
            params: { icons: toolkitIcons },
        }),
    ],
});
