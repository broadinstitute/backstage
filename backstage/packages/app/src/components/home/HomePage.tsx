import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    identityApiRef,
    useApi,
    useRouteRef,
} from '@backstage/core-plugin-api';
import { SupportButton } from '@backstage/core-components';
import {
    HomePageRecentlyVisited,
    HomePageStarredEntities,
    HomePageTopVisited,
    TemplateBackstageLogo,
} from '@backstage/plugin-home';
import { searchPlugin } from '@backstage/plugin-search';
import {
    Card,
    CardBody,
    CardHeader,
    Container,
    Grid,
    Link,
    SearchField,
    Text,
} from '@backstage/ui';
import {
    RiArrowRightSLine,
    RiBookOpenLine,
} from '@remixicon/react';
import { tools } from './shared';
import styles from './HomePage.module.css';

export default {
    title: 'Backstage Home Page',
};

type ClockConfig = { label: string; timeZone: string };

const clockConfigs: ClockConfig[] = [
    { label: 'NYC', timeZone: 'America/New_York' },
    { label: 'UTC', timeZone: 'UTC' },
    { label: 'STO', timeZone: 'Europe/Stockholm' },
    { label: 'TYO', timeZone: 'Asia/Tokyo' },
];

const gettingStartedLinks = [
    {
        href: '/docs/default/system/idp',
        label: 'Getting started with Backstage',
    },
    {
        href: '/docs/default/component/bits-adr',
        label: 'Getting started with Architecture Decision Records (ADRs)',
    },
    {
        href: '/docs/default/component/kubernetes-configs',
        label: 'Getting started with Kubernetes',
    },
    {
        href: '/docs/default/component/shared-workflows',
        label: 'Getting started with Broad curated GitHub Actions',
    },
    {
        href: '/docs/default/component/bits-packaging-pipeline/spack-quickstart',
        label: 'Getting started with Spack Packages',
    },
    {
        href: '/docs/default/component/ge-user-docs',
        label: 'Getting started with Grid Engine',
    },
    {
        href: '/docs/default/component/disco-docs',
        label: 'Getting started with DISCO (Being retired)',
    },
];

const formatTime = (timeZone: string, now: Date) =>
    new Intl.DateTimeFormat('en-GB', {
        timeZone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).format(now);

/** World clocks, refreshed every second. */
const Clocks = () => {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(id);
    }, []);

    return (
        <div className={styles.clocks}>
            {clockConfigs.map(({ label, timeZone }) => (
                <div key={label} className={styles.clock}>
                    <span className={styles.clockLabel}>{label}</span>
                    <time dateTime={now.toISOString()}>
                        <Text variant="body-medium" weight="bold">
                            {formatTime(timeZone, now)}
                        </Text>
                    </time>
                </div>
            ))}
        </div>
    );
};

const getGreeting = (now: Date) => {
    const hour = now.getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
};

/** "Good morning, Alaric" using the signed-in user's profile. */
const Greeting = () => {
    const identityApi = useApi(identityApiRef);
    const [name, setName] = useState<string>();

    useEffect(() => {
        let cancelled = false;
        identityApi
            .getProfileInfo()
            .then(profile => {
                if (!cancelled) {
                    setName(profile.displayName?.split(' ')[0]);
                }
            })
            .catch(() => {
                // The greeting still renders without a name.
            });
        return () => {
            cancelled = true;
        };
    }, [identityApi]);

    const greeting = getGreeting(new Date());
    return (
        <Text variant="title-large" as="h1">
            {name ? `${greeting}, ${name}` : greeting}
        </Text>
    );
};

export const HomePage = () => {
    const searchRouteRef = useRouteRef(searchPlugin.routes.root);
    const navigate = useNavigate();

    const handleSearchSubmit = (query: string) => {
        navigate(`${searchRouteRef()}?query=${encodeURIComponent(query)}`);
    };

    return (
        <Container className={styles.page}>
            <header className={styles.header}>
                <Greeting />
                <Clocks />
                <SupportButton />
            </header>

            <Grid.Root columns="12" gap="6">
                <Grid.Item colSpan="12">
                    <section className={styles.hero}>
                        <TemplateBackstageLogo
                            classes={{
                                svg: styles.logo,
                                path: styles.logoPath,
                            }}
                        />
                        <form
                            className={styles.searchForm}
                            role="search"
                            onSubmit={e => e.preventDefault()}
                        >
                            <SearchField
                                name="query"
                                aria-label="Search"
                                placeholder="Search"
                                size="medium"
                                onSubmit={query => {
                                    if (query) {
                                        handleSearchSubmit(query);
                                    }
                                }}
                            />
                        </form>
                    </section>
                </Grid.Item>

                <Grid.Item colSpan={{ initial: '12', md: '6' }}>
                    <Card className={styles.fullHeight}>
                        <CardHeader>
                            <Text variant="title-small" as="h2">
                                Getting Started Documentation
                            </Text>
                        </CardHeader>
                        <CardBody>
                            <nav
                                className={styles.linkList}
                                aria-label="Getting started documentation"
                            >
                                {gettingStartedLinks.map(link => (
                                    <Link
                                        key={link.href}
                                        href={link.href}
                                        className={styles.linkRow}
                                    >
                                        <RiBookOpenLine
                                            size={20}
                                            className={styles.linkIcon}
                                        />
                                        <span className={styles.linkLabel}>
                                            {link.label}
                                        </span>
                                        <RiArrowRightSLine
                                            size={16}
                                            className={styles.linkChevron}
                                        />
                                    </Link>
                                ))}
                            </nav>
                        </CardBody>
                    </Card>
                </Grid.Item>

                <Grid.Item colSpan={{ initial: '12', md: '6' }}>
                    <Card className={styles.fullHeight}>
                        <CardHeader>
                            <Text variant="title-small" as="h2">
                                Quick Links
                            </Text>
                        </CardHeader>
                        <CardBody>
                            <nav
                                className={styles.linkList}
                                aria-label="Quick links"
                            >
                                {tools.map(tool => (
                                    <Link
                                        key={tool.url}
                                        href={tool.url}
                                        className={styles.linkRow}
                                    >
                                        <span className={styles.linkIcon}>
                                            {tool.icon}
                                        </span>
                                        <span className={styles.linkLabel}>
                                            {tool.label}
                                        </span>
                                        <RiArrowRightSLine
                                            size={16}
                                            className={styles.linkChevron}
                                        />
                                    </Link>
                                ))}
                            </nav>
                        </CardBody>
                    </Card>
                </Grid.Item>

                {/*
                  The starred, most-visited and recently-visited widgets come
                  from @backstage/plugin-home and are still MUI internally;
                  they sit in BUI grid cells until the plugin ships BUI ones.
                */}
                <Grid.Item colSpan={{ initial: '12', md: '6' }}>
                    <HomePageStarredEntities />
                </Grid.Item>
                <Grid.Item colSpan={{ initial: '12', md: '6' }}>
                    <HomePageTopVisited />
                </Grid.Item>
                <Grid.Item colSpan={{ initial: '12', md: '6' }}>
                    <HomePageRecentlyVisited />
                </Grid.Item>
            </Grid.Root>
        </Container>
    );
};
