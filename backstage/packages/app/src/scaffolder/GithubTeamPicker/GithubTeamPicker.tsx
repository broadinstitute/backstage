import { Entity } from '@backstage/catalog-model';
import {
    useApi,
    identityApiRef,
    errorApiRef,
} from '@backstage/core-plugin-api';
import {
    catalogApiRef,
    humanizeEntityRef,
} from '@backstage/plugin-catalog-react';
import { Combobox } from '@backstage/ui';
import '../pickerField.css';
import React, { useMemo, useState } from 'react';
import useAsync from 'react-use/lib/useAsync';
import { FieldExtensionComponentProps } from '@backstage/plugin-scaffolder-react';
import {
    FormFieldBlueprint,
    createFormField,
} from '@backstage/plugin-scaffolder-react/alpha';

export interface GithubTeamPickerProps
    extends FieldExtensionComponentProps<
        string,
        { title?: string; description?: string }
    > {}

export const GithubTeamPicker = (props: GithubTeamPickerProps) => {
    const {
        schema: { title, description },
        required,
        rawErrors,
        onChange,
    } = props;

    const identityApi = useApi(identityApiRef);
    const catalogApi = useApi(catalogApiRef);
    const errorApi = useApi(errorApiRef);
    const [teams, setTeams] = useState<
        {
            label: string;
            ref: string;
        }[]
    >([]);
    const [selectedRef, setSelectedRef] = useState<string | null>(null);

    useAsync(async () => {
        const { userEntityRef } = await identityApi.getBackstageIdentity();

        if (!userEntityRef) {
            errorApi.post(new Error('No user entity ref found'));
            return;
        }

        const { items } = await catalogApi.getEntities({
            filter: {
                kind: 'Group',
                ['relations.hasMember']: [userEntityRef],
            },
        });

        const githubTeams = items
            .filter((e): e is Entity => Boolean(e))
            .map(team => ({
                label: team.metadata.title ?? team.metadata.name,
                ref: humanizeEntityRef(team, {
                    defaultKind: 'Group',
                    defaultNamespace: 'default',
                }),
            }));

        setTeams(githubTeams);
    });

    const options = useMemo(
        () => teams.map(team => ({ id: team.ref, label: team.label })),
        [teams],
    );

    const updateChange = (key: React.Key | null) => {
        const ref = key === null ? null : String(key);
        setSelectedRef(ref);
        onChange(ref ?? '');
    };

    return (
        <Combobox
      className="scaffolder-picker"
            options={options}
            selectedKey={selectedRef}
            onSelectionChange={updateChange}
            label={title}
            description={description}
            isRequired={required}
            isInvalid={rawErrors?.length > 0}
        />
    );
};

export const githubTeamPickerFormField = FormFieldBlueprint.make({
    name: 'github-team-picker',
    params: {
        field: async () =>
            createFormField({
                name: 'GithubTeamPicker',
                component: GithubTeamPicker as any,
            }),
    },
});
