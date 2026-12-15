/*
 * Copyright 2025 The Backstage Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import React from 'react';
import { TemplateBackstageLogoIcon } from '@backstage/plugin-home';
import {
    RiDashboardLine,
    RiGithubLine,
    RiQuestionLine,
} from '@remixicon/react';

export const tools = [
    {
        url: '#',
        label: 'Backstage',
        icon: <TemplateBackstageLogoIcon />,
    },
    {
        url: 'https://github.com/broadinstitute',
        label: 'Broad Institute',
        icon: <RiGithubLine size={20} />,
    },
    {
        url: 'https://broad.service-now.com/esc?id=ec_pro_dashboard',
        label: 'ServiceNow',
        icon: <RiQuestionLine size={20} />,
    },
    {
        url: 'https://netbox.broadinstitute.org/',
        label: 'Netbox',
        icon: <RiDashboardLine size={20} />,
    },
    {
        url: 'https://ddi.broadinstitute.org/',
        label: 'DNS, DHCP, IPAM (DDI)',
        icon: <RiDashboardLine size={20} />,
    },
    {
        url: 'https://grafana-devnull.broadinstitute.org/',
        label: 'Grafana (DevNull)',
        icon: <RiDashboardLine size={20} />,
    },
    {
        url: 'https://www.cloudskillsboost.google/',
        label: 'No Cost Training (Google)',
        icon: <RiDashboardLine size={20} />,
    },
];
