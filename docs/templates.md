# Introduction to Software Templates

List of actions https://backstage.broadinstitute.org/create/actions

Interactive Editor for Software Templates **_NOTE_** The interactive editor does
[not currently support placeholders](https://backstage.io/docs/features/software-templates/input-examples#use-placeholders-to-reference-remote-files:~:text=Testing%20of%20this%20functionality%20is%20not%20yet%20supported%20using%20create/edit.%20In%20addition%2C%20this%20functionality%20only%20works%20for%20remote%20files%20and%20not%20local%20files.%20You%20also%20cannot%20nest%20files.),
so you will need to manually replace placeholders with the appropriate values.
in order to use the [interactive editor](/create/edit)

We have created a helper script to help "compile" template yaml files that use
placeholders. This can be run as
`mise expand_template ./scaffolder-templates/example/template.yaml` from the
root of the `software-templates` repo.

## Sharing Software Templates

When publishing a software template, in order to share it outside the group that
owns the template, templates require either the `recommended` or `production`
tag to be added to the template. Otherwise other folks will only see templates
that are owned by them, and templates with the `recommended` or `production`
tags.

### Template groups on the Create page

The Create page groups templates by tag: **Recommended**, **Terraform** and
**Python**. Templates that match none of the groups appear under **Other
Templates**. The groups are configured in `backstage/app-config.yaml` under
`app.extensions`, on the `sub-page:scaffolder/templates` extension. Each group
has a `title` and a `filter` predicate (see
[@backstage/filter-predicates](https://github.com/backstage/backstage/tree/master/packages/filter-predicates)):

```yaml
app:
  extensions:
    - sub-page:scaffolder/templates:
        config:
          groups:
            - title: Terraform
              filter:
                metadata.tags:
                  $contains: terraform
```

### Local Development of Software Templates

Our software templates are stored in a
[separate repository](/catalog/default/component/software-templates). Because we
have split software templates into reusable parts, make sure that you run the
`expand_template` workflow to replace placeholders with actual values during
development and testing.

This link has more information about
[reusable components](https://backstage.io/docs/features/software-templates/input-examples#use-placeholders-to-reference-remote-files),
and how we use the `url` field in the app-config.yaml to reference templates.

This means that when you are developing a new template, you need to push your
changes to a branch in order to test them. You can also create a monolithic
template in order to run local development without neededing to push to a
branch. The config can be made into separate files once you are happy with the
result. If you do this, put your local template in `app-config.local.yaml` using
a `file` type url, and then use the `url` field in `app-config.production.yaml`
to reference the final template.

Example of a local refrence using `file` in `app-config.local.yaml`:

```yaml
- type: file
  target: ../../templates/scaffolder/example/template.yaml
  rules:
    - allow: [Template]
```

Example of a remote reference using `url` in `app-config.production.yaml`:

```yaml
- type: url
  target: https://raw.githubusercontent.com/broadinstitute/backstage-terraform-provider/main/templates/scaffolder/terraform-control-module/template.yaml
  rules:
    - allow: [Template]
```

If you want to reference software templates in your feature branch, so that you
can test templates you'll need to add a `BRANCH_NAME` environment variable. The
`.envrc` file does this for you if you use `direnv`, or you can do so manually
with a command like : `export BRANCH_NAME=$(git rev-parse --abbrev-ref HEAD)`

### Useful resources

[UI Examples](https://backstage.io/docs/features/software-templates/ui-options-examples/)

[Scafolder parameters](https://roadie.io/docs/scaffolder/scaffolder-parameters/)

highlightin this page
https://roadie.io/docs/scaffolder/scaffolder-parameters/#picker-from-external-api-source

[Summary page of usefal actions](https://roadie.io/docs/scaffolder/scaffolder-actions-directory/)

https://backstage.io/docs/features/software-templates/writing-templates/#specsteps---action

[Conditional steps in a software template](https://backstage.io/docs/features/software-templates/input-examples/#use-parameters-as-condition-in-steps)

conditionals use this syntax: `if: ${{ parameters.skipStep }}`

A few examples:

```yaml
- name: Only development environments
  if:
    ${{ parameters.environment === "staging" or parameters.environment ===
    "development" }}
  action: debug:log
  input:
    message: "development step"

- name: Only production environments
  if:
    ${{ parameters.environment === "prod" or parameters.environment ===
    "production" }}
  action: debug:log
  input:
    message: "production step"

- name: Non-production environments
  if:
    ${{ parameters.environment !== "prod" and parameters.environment !==
    "production" }}
  action: debug:log
  input:
    message: "non-production step"
```

Use parameters as conditional for fields:

```yaml
parameters:
  - title: Fill in some steps
    properties:
      includeName:
        title: Include Name?
        type: boolean
        default: true

    dependencies:
      includeName:
        allOf:
          - if:
              properties:
                includeName:
                  const: true
            then:
              properties:
                lastName:
                  title: Last Name
                  type: string
              # You can use additional fields of parameters within conditional parameters such as required.
              required:
                - lastName
```

## Custom Field Extensions

We maintain five custom Scaffolder form fields. They are registered through the
new frontend system (`FormFieldBlueprint` from
`@backstage/plugin-scaffolder-react/alpha`) in one module,
`packages/app/src/modules/scaffolder/index.ts`, and the code for each lives
under `packages/app/src/scaffolder/`. Templates reference them by name with
`ui:field`.

| `ui:field`                | What it does                                                 |
| ------------------------- | ------------------------------------------------------------ |
| `SelectFieldFromApi`      | Dropdown filled from a Backstage backend API (see below)     |
| `GithubTeamPicker`        | Pick one of the signed-in user's catalog groups              |
| `GoogleAccessToken`       | Hidden field that passes the user's Google token as a secret |
| `GcpResourcePicker`       | Pick a GCP project or folder                                 |
| `GcpBillingAccountPicker` | Pick a GCP billing account                                   |

The GCP fields were adapted from the patterns in
[datolabs-io/backstage-plugins](https://github.com/datolabs-io/backstage-plugins).
They rely on the `additionalScopes` already configured for the `google` auth
provider in `app-config.production.yaml`
(`https://www.googleapis.com/auth/cloud-platform`), which is why they only work
for users who sign in with Google.

The pickers are built with Backstage UI (`Combobox` / `Select` from
`@backstage/ui`) and rely on `enableBackstageUi: true` on
`sub-page:scaffolder/templates` in `app-config.yaml`, which renders the whole
template form with the BUI theme. Use BUI components in any new field so it
matches the rest of the form.

To add a field, create the component and a `FormFieldBlueprint.make({...})`
extension (copy `GcpResourcePicker/extensions.ts`), then add it to the
`scaffolderModule` extensions list.

### SelectFieldFromApi

`ui:field: SelectFieldFromApi` renders a dropdown whose options come from a
Backstage backend API (for example the PagerDuty escalation policy picker). It
accepts the same `ui:options` as Roadie's
[picker from API source](https://roadie.io/docs/scaffolder/scaffolder-parameters/#picker-from-external-api-source)
(`path`, `params`, `arraySelector`, `valueSelector`, `labelSelector`,
`labelTemplate`, `successStatusCode`, `title`, `description`, `placeholder`).

This is a local port of the Roadie field, because
`@roadiehq/plugin-scaffolder-frontend-module-http-request-field` does not yet
support the new frontend system. The Roadie `oauth` option is **not** ported. We
plan to switch back to the Roadie package once it does; see
[#440](https://github.com/broadinstitute/backstage/issues/440).

### GithubTeamPicker

`ui:field: GithubTeamPicker` lists the catalog `Group` entities the signed-in
user is a member of and writes the selected group's entity ref (for example
`group:default/my-team`) into the parameter. The label is the group's title, or
its name if it has none.

### GoogleAccessToken

`ui:field: GoogleAccessToken` renders nothing in the form. Instead it silently
fetches the signed-in user's Google OAuth access token and puts it into the
Scaffolder task's secrets under `googleAccessToken` (not into `parameters`, so
it is never persisted to the template's stored values). Later steps can read it
as `${{ secrets.googleAccessToken }}`, which is useful for any backend action
that needs to call GCP as the requesting user rather than as a shared service
account.

Add it as a hidden field so it doesn't show a widget:

```yaml
parameters:
  - title: Authenticate to GCP
    properties:
      googleAccessToken:
        type: string
        ui:field: GoogleAccessToken
        ui:widget: hidden
```

Then use the secret in a later step:

```yaml
steps:
  - id: gcp-action
    name: Do something in GCP
    action: gcp:some-action
    input:
      token: ${{ secrets.googleAccessToken }}
```

By default it requests the `cloud-platform` scope. You can narrow this with
`ui:options.scopes`, as long as the scope is also listed under the `google`
provider's `additionalScopes`:

```yaml
ui:options:
  scopes:
    - https://www.googleapis.com/auth/cloud-platform.read-only
```

### GcpResourcePicker

`ui:field: GcpResourcePicker` renders a search-as-you-type combobox for picking
a GCP project or folder the signed-in user has access to, backed by the Cloud
Resource Manager `:search` API called with the user's own credentials (so
results are naturally scoped to what they can see). Because this field also
ships a schema, it shows up in Backstage's
[Custom Field Explorer](https://backstage.io/docs/features/software-templates/writing-custom-field-extensions/#previewing-custom-field-extensions)
for interactive testing.

```yaml
parameters:
  - title: Choose a GCP project
    properties:
      gcpProject:
        title: GCP Project
        type: string
        ui:field: GcpResourcePicker
        ui:options:
          resourceType: project
          outputFormat: id
```

`ui:options` supported on this field:

- `resourceType`: `project` (default) or `folder`.
- `outputFormat`: `id` (default, e.g. `my-project-123` / `123456789`) or
  `resourceName` (canonical name, e.g. `projects/415104041262` /
  `folders/123456789`).
- `parent`: restrict a folder search to a parent, e.g. `folders/123` or
  `organizations/456` (ignored for project searches).
- `scopes`: override the requested Google OAuth scopes (default is the read-only
  Cloud Platform scope).
- `pageSize`: override how many results are requested per search (default 25).
  If a search matches more than this, the field prompts the user to refine their
  search rather than silently truncating.

Example picking a folder scoped to a specific parent:

```yaml
parameters:
  - title: Choose a GCP folder
    properties:
      gcpFolder:
        title: GCP Folder
        type: string
        ui:field: GcpResourcePicker
        ui:options:
          resourceType: folder
          parent: folders/123456789
          outputFormat: resourceName
```

### GcpBillingAccountPicker

`ui:field: GcpBillingAccountPicker` renders a picker for Google Cloud Billing
accounts the signed-in user has access to — the same accounts they'd see listed
at [console.cloud.google.com/billing](https://console.cloud.google.com/billing)
— authenticated with the user's own Google OAuth credentials against the Cloud
Billing API. Unlike `GcpResourcePicker`, the Cloud Billing API has no free-text
search endpoint, so this field loads the user's list of billing accounts once
(following pagination, up to a **2,000 account cap** — 20 pages of 100) and
filters client-side as they type.

Each option shows the **account name** with the **billing account ID** as its
description (closed accounts are marked "(closed)"), similar to the "Account
name" / "ID" columns in the Cloud Billing console. Typing filters on both.

Since the whole account list has to be fetched before it can be searched, the
field shows a loading state while that initial fetch is in flight.

```yaml
parameters:
  - title: Choose a billing account
    properties:
      billingAccount:
        title: Billing Account
        type: string
        ui:field: GcpBillingAccountPicker
```

`ui:options` supported on this field:

- `outputFormat`: `id` (default, e.g. `013939-8DE5F0-6BF33F`) or `resourceName`
  (canonical name, e.g. `billingAccounts/013939-8DE5F0-6BF33F`). `outputFormat`
  only changes the value written to the template, not what the field displays.
- `openOnly`: when `true`, excludes closed/disabled billing accounts from the
  list. Defaults to `false`.
- `parent`: restrict the list to the sub-accounts of a parent billing account,
  e.g. `billingAccounts/013939-8DE5F0-6BF33F`. Omit to list top-level accounts.
- `scopes`: override the requested Google OAuth scopes (default is the read-only
  Cloud Billing scope).

Because `billingAccounts.list` has no free-text filter, the field fetches every
account up front rather than paging lazily as you search — but only up to
**2,000 accounts** (20 pages of 100). If a user can see more than that, the
field raises an error rather than silently showing a truncated list (and a real
account could look like it's "missing" from the picker). If you hit this, use
`parent` to scope the list to a specific billing account's sub-accounts instead
of listing everything the user can see.

Example restricting to open sub-accounts of a parent, writing the full resource
name:

```yaml
parameters:
  - title: Choose a billing sub-account
    properties:
      billingAccount:
        title: Billing Account
        type: string
        ui:field: GcpBillingAccountPicker
        ui:options:
          parent: billingAccounts/013939-8DE5F0-6BF33F
          openOnly: true
          outputFormat: resourceName
```
