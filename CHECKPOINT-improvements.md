# Backstage improvement checkpoint

Date: 2026-10-30. Based on a read-through of the backend entrypoint, app and production configs, Kubernetes manifests, Dockerfile, CI and Dependabot config. Nothing was run. The frontend was only skimmed.

Status key: [ ] not started, [x] done.

## Security and correctness

- [ ] **1. Fix the custom Google sign-in resolver** (`backstage/packages/backend/src/index.ts`, `customAuth`, around lines 38-85)
  - A `@broadinstitute.org` user not matched by email in the catalog gets a token for `user:default/<email-local-part>`. That ref is not checked against the catalog. If a different catalog User already has that name (for example a GitHub username), the new user inherits that identity's groups and RBAC. `permission.rbac.authorizedUsers` in `app-config.production.yaml` names specific users, so this matters.
  - Fix: only issue the token if no User entity with that name exists, or use a distinct namespace or ref format for non-catalog users.
  - The `catch` swallows every non-`NotFoundError` error and falls through to `signInWithCatalogUser`. Rethrow those.
  - The catalog is queried twice (`findCatalogUser`, then `signInWithCatalogUser`).
  - Add a unit test. This is the most security-sensitive code in the repo and is easy to test.
- [ ] **2. Dependency updates are not automated** (`.github/dependabot.yaml`)
  - There is no `npm` or yarn entry for `/backstage`. Backstage core packages are normally bumped together with `yarn backstage-cli versions:bump`, but third-party plugins (Roadie, PagerDuty, Datolabs) need coverage. A scheduled workflow that opens a bump PR would cover both.
- [ ] **3. Pin the pip installs in `backstage/run.Dockerfile`**
  - `pip install --upgrade mkdocs-techdocs-core ...` is unpinned, so builds of the same commit can differ. Use a pinned requirements file.
- [ ] **4. Smaller security items**
  - `backstageInsights.salt` is committed in plain text in `app-config.production.yaml`.
  - Google OAuth requests the `cloud-platform` scope for every user at sign-in. Consider requesting it only where the GCP scaffolder actions need it.

## Kubernetes (`deployment/backstage/`)

- [ ] **Pin the image.** `deployment.yaml` uses `:latest` with `imagePullPolicy: Always`, so rollbacks are not reproducible. Pin to a digest or commit SHA.
- [ ] **Probes.** No liveness probe. Readiness uses `initialDelaySeconds: 120`; a `startupProbe` adapts to the real start time.
- [ ] **Main container has no `securityContext`.** Add `runAsNonRoot`, `allowPrivilegeEscalation: false`, `capabilities.drop: [ALL]` and a seccomp profile. Try `readOnlyRootFilesystem` with an `emptyDir` for `/tmp`.
- [ ] **Spread replicas.** Spot-node affinity is preferred, but there is no `topologySpreadConstraints` or anti-affinity, so both replicas can land on one node. One preemption could take out both despite the PDB.
- [ ] **`terminationGracePeriodSeconds: 15` is short** for in-flight scaffolder runs and catalog work.
- [ ] **HPA scales on memory** (`hpa.yaml`, 75%). Node rarely releases heap, so this tends to flap. CPU alone is usually steadier.
- [ ] **VPA is in `Off` mode** (`vpa.yaml`). Compare its recommendations with the 250m CPU and 2500Mi memory requests.

## Catalog and performance

- [ ] **Use GitHub webhooks instead of polling.** The `github` provider polls every repo in the org every 30 minutes (`repository: '.*'`). Recent commits dealt with GitHub rate limits. `events-backend` is already installed, so add `@backstage/plugin-events-backend-module-github` and lengthen the polling frequency.
- [ ] **Move TechDocs builds out of the pods.** Production uses `builder: 'local'`, so builds run in the web pods and compete with request traffic. Build in CI and publish to the existing GCS bucket with `builder: 'external'`.
- [ ] Review Soundcheck and Insights schedules for load as the catalog grows.

## Tests and developer experience

- [ ] Test coverage is thin (about 10 test files). `packages/app/src/App.test.tsx` only checks that the app renders.
- [ ] `packages/app/cypress/integration/app.js` is stale. It asserts "My Company Catalog", which does not match the app title.
- [ ] Frontend migration tracking: see issue #428 (https://github.com/broadinstitute/backstage/issues/428).
  - The new frontend system migration is mostly done. `App.tsx` already uses `@backstage/frontend-defaults` and `/alpha` plugin entry points.
  - What remains is removing legacy `core-plugin-api`, `core-components`, `app-defaults` and `core-compat-api` usage, and moving 10 files off `@material-ui/*` to `@backstage/ui`.

## Suggested starting order

1. Sign-in resolver fix plus a test (item 1).
2. Pin the image digest.
3. Dependency update automation (item 2).
