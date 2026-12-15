import React from 'react';
import {
    RiAddCircleLine,
    RiBook2Line,
    RiCheckDoubleLine,
    RiGraduationCapLine,
    RiGridLine,
    RiMenuLine,
    RiPuzzleLine,
    RiSearchLine,
    RemixiconComponentType,
} from '@remixicon/react';
import {
    Link,
    Sidebar,
    sidebarConfig,
    SidebarDivider,
    SidebarGroup,
    SidebarItem,
    SidebarScrollWrapper,
    SidebarSpace,
    useSidebarOpenState,
} from '@backstage/core-components';
import {
    Settings as SidebarSettings,
    UserSettingsSignInAvatar,
} from '@backstage/plugin-user-settings';
import { SidebarSearchModal } from '@backstage/plugin-search';
import { NotificationsSidebarItem } from '@backstage/plugin-notifications';
import { NavContentBlueprint } from '@backstage/plugin-app-react';
import LogoFull from '../../components/Root/LogoFull';
import LogoIcon from '../../components/Root/LogoIcon';

// The legacy SidebarItem takes an icon *component*, so wrap each Remix icon
// at module level (stable identities, so items don't remount on render).
const sidebarIcon = (Icon: RemixiconComponentType) => () => <Icon size={20} />;

const ExtensionIcon = sidebarIcon(RiPuzzleLine);
const CategoryIcon = sidebarIcon(RiGridLine);
const LibraryBooks = sidebarIcon(RiBook2Line);
const CreateComponentIcon = sidebarIcon(RiAddCircleLine);
const SchoolIcon = sidebarIcon(RiGraduationCapLine);
const DoneAllIcon = sidebarIcon(RiCheckDoubleLine);

const logoStyles = {
    root: {
        width: sidebarConfig.drawerWidthClosed,
        height: 3 * sidebarConfig.logoHeight,
        display: 'flex',
        flexFlow: 'row nowrap',
        alignItems: 'center',
        marginBottom: -14,
    },
    link: {
        width: sidebarConfig.drawerWidthClosed,
        marginLeft: 24,
    },
} as const;

const SidebarLogo = () => {
    const { isOpen } = useSidebarOpenState();

    return (
        <div style={logoStyles.root}>
            <Link
                to="/"
                underline="none"
                style={logoStyles.link}
                aria-label="Home"
            >
                {isOpen ? <LogoFull /> : <LogoIcon />}
            </Link>
        </div>
    );
};

export const SidebarContent = NavContentBlueprint.make({
    params: {
        component: ({ navItems }) => {
            const nav = navItems.withComponent(item => (
                <SidebarItem
                    icon={item.icon ? () => item.icon : ExtensionIcon}
                    to={item.href}
                    text={item.title}
                />
            ));

            // Search and primary pages are placed in fixed groups below.
            const homeItem = nav.take('page:home');
            // Taken but not rendered via the generic item renderer above —
            // rendered below via <NotificationsSidebarItem /> instead, which
            // adds the unread badge and real-time toast popups.
            nav.take('page:notifications');
            nav.take('page:search');
            nav.take('page:catalog');
            nav.take('page:api-docs');
            nav.take('page:techdocs');
            nav.take('page:scaffolder');
            nav.take('page:tech-radar');
            nav.take('page:skill-exchange');
            nav.take('page:soundcheck');
            // @spotify/backstage-plugin-insights's pluginId is
            // "backstage-insights" (not "insights"), so its real page
            // extension id is `page:backstage-insights`. Captured (like
            // homeItem) and rendered below instead of just taken, so fixing
            // the id doesn't make the item silently vanish from the pool.
            const insightsItem = nav.take('page:backstage-insights');
            nav.take('page:rbac');
            // Taken but not rendered anywhere — intentionally hidden from
            // the nav bar. Without this take(), it would otherwise leak
            // into the nav.rest() catch-all below.
            nav.take('page:pagerduty');
            nav.take('page:user-settings');

            return (
                <Sidebar>
                    <SidebarLogo />
                    <SidebarGroup
                        label="Search"
                        icon={<RiSearchLine size={20} />}
                        to="/search"
                    >
                        <SidebarSearchModal />
                    </SidebarGroup>
                    <SidebarDivider />
                    <SidebarGroup label="Menu" icon={<RiMenuLine size={20} />}>
                        {homeItem}
                        <NotificationsSidebarItem />
                        <SidebarItem
                            icon={CategoryIcon}
                            to="/catalog"
                            text="Catalog"
                        />
                        <SidebarItem
                            icon={ExtensionIcon}
                            to="/api-docs"
                            text="APIs"
                        />
                        <SidebarItem
                            icon={LibraryBooks}
                            to="/docs"
                            text="Docs"
                        />
                        <SidebarItem
                            icon={CreateComponentIcon}
                            to="/create"
                            text="Create..."
                        />
                        <SidebarItem
                            icon={ExtensionIcon}
                            to="/tech-radar"
                            text="Tech Radar"
                        />
                        <SidebarDivider />
                        <SidebarScrollWrapper>
                            <SidebarItem
                                icon={SchoolIcon}
                                to="/skill-exchange"
                                text="Skill Exchange"
                            />
                            <SidebarItem
                                icon={DoneAllIcon}
                                to="/soundcheck"
                                text="Soundcheck"
                            />
                            <SidebarItem
                                icon={ExtensionIcon}
                                to="/rbac"
                                text="RBAC"
                            />
                            {insightsItem}
                            {nav.rest({ sortBy: 'title' })}
                        </SidebarScrollWrapper>
                    </SidebarGroup>
                    <SidebarSpace />
                    <SidebarDivider />
                    <SidebarGroup
                        label="Settings"
                        icon={<UserSettingsSignInAvatar />}
                        to="/settings"
                    >
                        <SidebarSettings />
                    </SidebarGroup>
                </Sidebar>
            );
        },
    },
});
