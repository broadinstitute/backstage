# Agent Instructions

## Commits and pull requests

- Write commit messages and PR titles using [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`.
- Use the types already in this repo's history (`feat`, `fix`, `chore`, `docs`, ...) and a scope for the area touched (for example `catalog`, `deps`, `build`).
- Keep the summary human readable: lowercase, imperative mood, no trailing period, and say what changed and why rather than just which file changed.
- Add a commit body when the reason is not obvious from the summary. Reference CVE or advisory IDs there.
- Use the same `type(scope): summary` line as the PR title.

## Software templates

- Software templates live in a separate repo, `broadinstitute/software-templates` (usually checked out at `../software-templates`), and are loaded into this Backstage instance via the catalog `repository: 'software-templates'` locations in `app-config.*.yaml`.
- Before changing anything that could affect templates (scaffolder plugin or module upgrades, custom field extensions in `packages/app/src/scaffolder`, the `ScaffolderPage` override in `packages/app/src/App.tsx`, scaffolder actions in the backend, `scaffolder.*` config), check that repo for usages that would break. For example, grep its `ui:field:` values and `action:` ids against what this app registers.
- If a change here requires a matching change there (or vice versa), call it out in the PR description.
