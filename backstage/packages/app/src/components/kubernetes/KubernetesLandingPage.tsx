import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Entity, stringifyEntityRef } from '@backstage/catalog-model';
import {
    CATALOG_FILTER_EXISTS,
    catalogApiRef,
    EntityRefLink,
    useEntityRefLink,
} from '@backstage/plugin-catalog-react';
import { Progress, ResponseErrorPanel, Link } from '@backstage/core-components';
import { useApi } from '@backstage/core-plugin-api';
import {
    KUBERNETES_ANNOTATION,
    KUBERNETES_LABEL_SELECTOR_QUERY_ANNOTATION,
} from '@backstage/plugin-kubernetes-common';
import {
    Text,
    Tag,
    TagGroup,
    Card,
    CardBody,
    Grid,
    SearchField,
} from '@backstage/ui';
import styles from './KubernetesLandingPage.module.css';

type KubernetesEntity = Entity & {
    spec?: {
        owner?: string;
        type?: string;
    };
};

const hasKubernetesConfig = (entity: KubernetesEntity) => {
    const annotations = entity.metadata.annotations ?? {};

    return Boolean(
        annotations[KUBERNETES_ANNOTATION] ||
            annotations[KUBERNETES_LABEL_SELECTOR_QUERY_ANNOTATION],
    );
};

export const KubernetesLandingPage = () => {
    const catalogApi = useApi(catalogApiRef);
    const entityRefLink = useEntityRefLink();
    const [entities, setEntities] = useState<KubernetesEntity[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<Error>();
    const [query, setQuery] = useState('');
    const deferredQuery = useDeferredValue(query);

    useEffect(() => {
        let mounted = true;

        const load = async () => {
            setLoading(true);
            setError(undefined);

            try {
                const response = await catalogApi.getEntities({
                    filter: [
                        {
                            [`metadata.annotations.${KUBERNETES_ANNOTATION}`]:
                                CATALOG_FILTER_EXISTS,
                        },
                        {
                            [`metadata.annotations.${KUBERNETES_LABEL_SELECTOR_QUERY_ANNOTATION}`]:
                                CATALOG_FILTER_EXISTS,
                        },
                    ],
                    fields: [
                        'kind',
                        'metadata.name',
                        'metadata.namespace',
                        'metadata.title',
                        'metadata.annotations',
                        'spec.owner',
                        'spec.type',
                    ],
                    order: {
                        field: 'metadata.name',
                        order: 'asc',
                    },
                });

                if (!mounted) {
                    return;
                }

                setEntities(
                    response.items
                        .filter(hasKubernetesConfig)
                        .sort((left, right) => {
                            const leftName =
                                left.metadata.title ?? left.metadata.name;
                            const rightName =
                                right.metadata.title ?? right.metadata.name;

                            return leftName.localeCompare(rightName);
                        }) as KubernetesEntity[],
                );
            } catch (loadError) {
                if (mounted) {
                    setError(loadError as Error);
                }
            } finally {
                if (mounted) {
                    setLoading(false);
                }
            }
        };

        load();

        return () => {
            mounted = false;
        };
    }, [catalogApi]);

    const normalizedQuery = deferredQuery.trim().toLocaleLowerCase('en-US');
    const filteredEntities = useMemo(
        () =>
            entities.filter(entity => {
                if (!normalizedQuery) {
                    return true;
                }

                const values = [
                    entity.metadata.title,
                    entity.metadata.name,
                    entity.kind,
                    entity.metadata.namespace,
                    entity.spec?.owner,
                    entity.spec?.type,
                    entity.metadata.annotations?.[KUBERNETES_ANNOTATION],
                    entity.metadata.annotations?.[
                        KUBERNETES_LABEL_SELECTOR_QUERY_ANNOTATION
                    ],
                ]
                    .filter(Boolean)
                    .map(value => String(value).toLocaleLowerCase('en-US'));

                return values.some(value => value.includes(normalizedQuery));
            }),
        [entities, normalizedQuery],
    );

    if (loading) {
        return <Progress />;
    }

    if (error) {
        return <ResponseErrorPanel error={error} />;
    }

    return (
        <div className={styles.page}>
            <div className={styles.intro}>
                <Text variant="title-x-small" as="h4">
                    Kubernetes
                </Text>
                <Text variant="body-medium" as="p">
                    Browse catalog entities that expose Kubernetes metadata and
                    jump directly to their Kubernetes tabs.
                </Text>
                <Text variant="body-small" color="secondary" as="p">
                    Found {entities.length} Kubernetes-enabled
                    {entities.length === 1 ? ' entity' : ' entities'}.
                </Text>
            </div>

            <SearchField
                className={styles.search}
                label="Search Kubernetes entities"
                placeholder="Filter by name, owner, kind, namespace, or annotation"
                value={query}
                onChange={setQuery}
            />

            {!filteredEntities.length ? (
                <Card className={styles.emptyState}>
                    <CardBody>
                        <Text variant="title-small" as="h6">
                            No matching entities
                        </Text>
                        <Text variant="body-small" color="secondary" as="p">
                            Adjust the search text or add Kubernetes annotations
                            to catalog entities to surface them here.
                        </Text>
                    </CardBody>
                </Card>
            ) : (
                <Grid.Root columns="12" gap="6">
                    {filteredEntities.map(entity => {
                        const entityRef = stringifyEntityRef(entity);
                        const kubernetesPath = `${entityRefLink(entityRef)}/kubernetes`;
                        const kubernetesId =
                            entity.metadata.annotations?.[
                                KUBERNETES_ANNOTATION
                            ];
                        const labelSelector =
                            entity.metadata.annotations?.[
                                KUBERNETES_LABEL_SELECTOR_QUERY_ANNOTATION
                            ];

                        return (
                            <Grid.Item
                                colSpan={{ initial: '12', md: '6', lg: '4' }}
                                key={entityRef}
                            >
                                <Card>
                                    <CardBody>
                                        <Text variant="title-small" as="h6">
                                            <EntityRefLink
                                                entityRef={entityRef}
                                            />
                                        </Text>
                                        <div className={styles.metaRow}>
                                            <TagGroup aria-label="Entity metadata">
                                                <Tag size="small">
                                                    {entity.kind}
                                                </Tag>
                                                <Tag size="small">
                                                    {entity.metadata
                                                        .namespace ??
                                                        'default'}
                                                </Tag>
                                                {entity.spec?.type ? (
                                                    <Tag size="small">
                                                        {String(
                                                            entity.spec.type,
                                                        )}
                                                    </Tag>
                                                ) : null}
                                                {entity.spec?.owner ? (
                                                    <Tag size="small">
                                                        {`Owner: ${entity.spec.owner}`}
                                                    </Tag>
                                                ) : null}
                                            </TagGroup>
                                        </div>
                                        {kubernetesId ? (
                                            <Text
                                                variant="body-small"
                                                color="secondary"
                                                as="p"
                                            >
                                                Kubernetes ID: {kubernetesId}
                                            </Text>
                                        ) : null}
                                        {labelSelector ? (
                                            <Text
                                                variant="body-small"
                                                color="secondary"
                                                as="p"
                                            >
                                                Label selector: {labelSelector}
                                            </Text>
                                        ) : null}
                                        <div className={styles.linkRow}>
                                            <Link to={kubernetesPath}>
                                                Open Kubernetes tab
                                            </Link>
                                            <Link to={entityRefLink(entityRef)}>
                                                Open entity
                                            </Link>
                                        </div>
                                    </CardBody>
                                </Card>
                            </Grid.Item>
                        );
                    })}
                </Grid.Root>
            )}
        </div>
    );
};
