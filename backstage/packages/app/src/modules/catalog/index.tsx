import React from 'react';
import { createFrontendModule } from '@backstage/frontend-plugin-api';
import {
    EntityCardBlueprint,
    EntityContentBlueprint,
} from '@backstage/plugin-catalog-react/alpha';
import { EntityHasApisCard } from '@backstage/plugin-api-docs';
import {
    EntityDependsOnComponentsCard,
    EntityDependsOnResourcesCard,
} from '@backstage/plugin-catalog';
import {
    Direction,
    EntityCatalogGraphCard,
} from '@backstage/plugin-catalog-graph';
import {
    RELATION_API_CONSUMED_BY,
    RELATION_API_PROVIDED_BY,
    RELATION_CONSUMES_API,
    RELATION_DEPENDENCY_OF,
    RELATION_DEPENDS_ON,
    RELATION_HAS_PART,
    RELATION_PART_OF,
    RELATION_PROVIDES_API,
} from '@backstage/catalog-model';
import { Grid } from '@backstage/ui';

const SystemHasApisEntityCard = () => <EntityHasApisCard variant="gridItem" />;

const DependenciesEntityContent = () => (
    <Grid.Root columns="12" gap="6">
        <Grid.Item colSpan={{ initial: '12', md: '6' }}>
            <EntityDependsOnComponentsCard />
        </Grid.Item>
        <Grid.Item colSpan={{ initial: '12', md: '6' }}>
            <EntityDependsOnResourcesCard />
        </Grid.Item>
    </Grid.Root>

);

const SystemDiagramEntityContent = () => (
    <EntityCatalogGraphCard
        direction={Direction.TOP_BOTTOM}
        title="System Diagram"
        height={700}
        relations={[
            RELATION_PART_OF,
            RELATION_HAS_PART,
            RELATION_API_CONSUMED_BY,
            RELATION_API_PROVIDED_BY,
            RELATION_CONSUMES_API,
            RELATION_PROVIDES_API,
            RELATION_DEPENDENCY_OF,
            RELATION_DEPENDS_ON,
        ]}
        unidirectional={false}
    />
);

export const catalogEntityModule = createFrontendModule({
    pluginId: 'catalog',
    extensions: [
        EntityCardBlueprint.make({
            name: 'has-apis-system',
            params: {
                filter: 'kind:system',
                loader: async () => <SystemHasApisEntityCard />,
            },
        }),
        EntityContentBlueprint.make({
            name: 'diagram-system',
            params: {
                path: '/diagram',
                title: 'Diagram',
                filter: 'kind:system',
                loader: async () => <SystemDiagramEntityContent />,
            },
        }),
    ],
});
