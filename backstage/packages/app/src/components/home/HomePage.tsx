import {
    HomePageCompanyLogo,
    TemplateBackstageLogo,
    HomePageStarredEntities,
    HomePageToolkit,
    HomePageTopVisited,
    HomePageRecentlyVisited,
    WelcomeTitle,
    HeaderWorldClock,
    ClockConfig,
} from '@backstage/plugin-home';
import {
    Content,
    Page,
    InfoCard,
    Header,
    Link,
} from '@backstage/core-components';
import {
    Box,
    Divider,
    Paper,
    makeStyles,
} from '@material-ui/core';

import { searchPlugin } from '@backstage/plugin-search';
import { SearchContextProvider } from '@backstage/plugin-search-react';
import { useRouteRef } from '@backstage/core-plugin-api';
import React from 'react';
import { SupportButton } from '@backstage/core-components';
import { useNavigate } from 'react-router-dom';
import { tools, useLogoStyles } from './shared';
import {
    RiArrowRightSLine as ChevronRightIcon,
    RiBookOpenLine as MenuBookIcon,
} from '@remixicon/react';
import { Text, Grid, SearchField } from '@backstage/ui';

export default {
    title: 'Backstage Home Page',
};

// Retained as MUI makeStyles: relies on theme.palette/shadows/shape tokens.
const useStyles = makeStyles(theme => ({
    hero: {
        borderRadius: theme.shape.borderRadius * 2,
        background: `linear-gradient(135deg, ${theme.palette.background.paper} 0%, ${theme.palette.background.default} 100%)`,
        padding: theme.spacing(5, 3),
        marginBottom: theme.spacing(4),
        textAlign: 'center',
    },
    searchForm: {
        maxWidth: '60vw',
        width: '100%',
        margin: '0 auto',
    },
    supportButton: {
        '& button': {
            color: theme.palette.common.white,
            backgroundColor: theme.palette.primary.main,
            '&:hover': {
                backgroundColor: theme.palette.primary.dark,
            },
        },
    },
    sectionTitle: {
        fontWeight: 600,
        marginBottom: theme.spacing(2),
        marginTop: theme.spacing(1),
    },
    panel: {
        height: '100%',
    },
    docsList: {
        padding: 0,
    },
    docsListItem: {
        display: 'flex',
        alignItems: 'center',
        gap: theme.spacing(1.5),
        padding: theme.spacing(1, 1.5),
        color: 'inherit',
        textDecoration: 'none',
        borderRadius: theme.shape.borderRadius,
        transition: 'background-color 0.15s ease-in-out',
        '&:hover': {
            backgroundColor: theme.palette.action.hover,
            textDecoration: 'none',
        },
    },
    docsIcon: {
        flexShrink: 0,
        color: theme.palette.primary.main,
    },
    docsLabel: {
        flex: 1,
    },
    docsChevron: {
        flexShrink: 0,
        color: theme.palette.action.disabled,
    },
}));

const clockConfigs: ClockConfig[] = [
    {
        label: 'NYC',
        timeZone: 'America/New_York',
    },
    {
        label: 'UTC',
        timeZone: 'UTC',
    },
    {
        label: 'STO',
        timeZone: 'Europe/Stockholm',
    },
    {
        label: 'TYO',
        timeZone: 'Asia/Tokyo',
    },
];

const timeFormat: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
};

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

export const HomePage = () => {
    const classes = useStyles();
    const { svg, path, container } = useLogoStyles();
    const searchRouteRef = useRouteRef(searchPlugin.routes.root);
    const navigate = useNavigate();

    const handleSearchSubmit = (query: string) => {
        const searchUrl = `${searchRouteRef()}?query=${encodeURIComponent(query)}`;
        navigate(searchUrl);
    };

    return (
        <SearchContextProvider>
            <Page themeId="home">
                <Header title={<WelcomeTitle />} pageTitleOverride="Home">
                    <HeaderWorldClock
                        clockConfigs={clockConfigs}
                        customTimeFormat={timeFormat}
                    />
                    <Box className={classes.supportButton}>
                        <SupportButton />
                    </Box>
                </Header>
                <Content>
                    <Grid.Root columns="12" gap="6">
                        <Grid.Item colSpan="12">
                            <Box className={classes.hero}>
                                <HomePageCompanyLogo
                                    className={container}
                                    logo={
                                        <TemplateBackstageLogo
                                            classes={{ svg, path }}
                                        />
                                    }
                                />
                                <form
                                    onSubmit={e => e.preventDefault()}
                                    className={classes.searchForm}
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
                            </Box>
                        </Grid.Item>

                        <Grid.Item colSpan={{ initial: '12', md: '6' }}>
                            <InfoCard
                                title="Getting Started Documentation"
                                className={classes.panel}
                            >
                                <div className={classes.docsList}>
                                    {gettingStartedLinks.map(link => (
                                        <Link
                                            key={link.href}
                                            to={link.href}
                                            className={classes.docsListItem}
                                        >
                                            <MenuBookIcon
                                                size={20}
                                                className={classes.docsIcon}
                                            />
                                            <span className={classes.docsLabel}>
                                                {link.label}
                                            </span>
                                            <ChevronRightIcon
                                                size={16}
                                                className={classes.docsChevron}
                                            />
                                        </Link>
                                    ))}
                                </div>
                            </InfoCard>
                        </Grid.Item>

                        <Grid.Item colSpan={{ initial: '12', md: '6' }}>
                            <Paper variant="outlined" className={classes.panel}>
                                <Box p={2}>
                                    <Text variant="title-small" as="h6" className={classes.sectionTitle}>
                                        Quick Links
                                    </Text>
                                    <HomePageToolkit tools={tools} />
                                </Box>
                            </Paper>
                        </Grid.Item>

                        <Grid.Item colSpan="12">
                            <Divider />
                        </Grid.Item>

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

                </Content>
            </Page>
        </SearchContextProvider>
    );
};
