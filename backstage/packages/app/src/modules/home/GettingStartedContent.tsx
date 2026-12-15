import React from 'react';
import { Link } from '@backstage/ui';
import { RiArrowRightSLine, RiBookOpenLine } from '@remixicon/react';
import styles from './GettingStartedContent.module.css';

export const gettingStartedLinks = [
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

/** Body of the "Getting Started Documentation" home page widget. */
export const Content = () => (
    <nav className={styles.linkList} aria-label="Getting started documentation">
        {gettingStartedLinks.map(link => (
            <Link key={link.href} href={link.href} className={styles.linkRow}>
                <RiBookOpenLine size={20} className={styles.linkIcon} />
                <span className={styles.linkLabel}>{link.label}</span>
                <RiArrowRightSLine size={16} className={styles.linkChevron} />
            </Link>
        ))}
    </nav>
);
