import React, { Fragment, useMemo } from 'react';
import { Content } from '@backstage/core-components';
import { CustomHomepageGrid } from '@backstage/plugin-home';
import type { HomePageLayoutProps } from '@backstage/plugin-home-react/alpha';

// The stock grid drops to 10 columns below the `lg` breakpoint and 6 below
// `md`. The layout in app-config.yaml is written for 12 columns, so at those
// widths widgets wrap onto other rows. Keep 12 columns at every breakpoint.
const COLS = { xl: 12, lg: 12, md: 12, sm: 12, xs: 12, xxs: 12 };

/**
 * Same as the plugin's default home page layout, but with a fixed 12 column
 * grid.
 */
export function HomePageLayout({ widgets, defaultConfig }: HomePageLayoutProps) {
    const config = useMemo(
        () =>
            defaultConfig?.map(item => ({
                component: item.component,
                x: item.column,
                y: item.row,
                width: item.width,
                height: item.height,
                movable: item.movable,
                deletable: item.deletable,
                resizable: item.resizable,
            })),
        [defaultConfig],
    );

    return (
        <Content>
            <CustomHomepageGrid config={config} cols={COLS}>
                {widgets.map((widget, index) => (
                    <Fragment key={widget.name ?? index}>
                        {widget.component}
                    </Fragment>
                ))}
            </CustomHomepageGrid>
        </Content>
    );
}
