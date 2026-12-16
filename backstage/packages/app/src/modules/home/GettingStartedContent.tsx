import React from 'react';
import { Link } from '@backstage/ui';
import {
    RiArchiveLine,
    RiArrowRightSLine,
    RiCloudLine,
    RiCompass3Line,
    RiCpuLine,
    RiFileListLine,
    RiPlayCircleLine,
    RiBox3Line,
    RemixiconComponentType,
} from '@remixicon/react';
import type { CSSProperties } from 'react';
import styles from './GettingStartedContent.module.css';

type GettingStartedLink = {
    href: string;
    label: string;
    icon: RemixiconComponentType;
    /** Accent color for the icon and its tinted badge. */
    color: string;
};

export const gettingStartedLinks: GettingStartedLink[] = [
    {
        href: '/docs/default/system/idp',
        label: 'Getting started with Backstage',
        icon: RiCompass3Line,
        color: '#3b82f6',
    },
    {
        href: '/docs/default/component/bits-adr',
        label: 'Getting started with Architecture Decision Records (ADRs)',
        icon: RiFileListLine,
        color: '#8b5cf6',
    },
    {
        href: '/docs/default/component/kubernetes-configs',
        label: 'Getting started with Kubernetes',
        icon: RiCloudLine,
        color: '#326ce5',
    },
    {
        href: '/docs/default/component/shared-workflows',
        label: 'Getting started with Broad curated GitHub Actions',
        icon: RiPlayCircleLine,
        color: '#10b981',
    },
    {
        href: '/docs/default/component/bits-packaging-pipeline/spack-quickstart',
        label: 'Getting started with Spack Packages',
        icon: RiBox3Line,
        color: '#f59e0b',
    },
    {
        href: '/docs/default/component/ge-user-docs',
        label: 'Getting started with Grid Engine',
        icon: RiCpuLine,
        color: '#06b6d4',
    },
    {
        href: '/docs/default/component/disco-docs',
        label: 'Getting started with DISCO (Being retired)',
        icon: RiArchiveLine,
        color: '#ef4444',
    },
];

/** Body of the "Getting Started Documentation" home page widget. */
export const Content = () => (
    <nav className={styles.linkList} aria-label="Getting started documentation">
        {gettingStartedLinks.map(({ href, label, icon: Icon, color }) => (
            <Link
                key={href}
                href={href}
                className={styles.linkRow}
                style={{ '--accent': color } as CSSProperties}
            >
                <span className={styles.linkIcon}>
                    <Icon size={18} />
                </span>
                <span className={styles.linkLabel}>{label}</span>
                <RiArrowRightSLine size={16} className={styles.linkChevron} />
            </Link>
        ))}
    </nav>
);
