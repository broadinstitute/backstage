# Observability

Backstage runs on GKE Autopilot and is monitored with Google Managed Prometheus
(GMP). The app exports OpenTelemetry metrics on port 9464, and a `PodMonitoring`
resource (`deployment/backstage/monitoring.yaml`) scrapes them every 30 seconds.

## Grafana dashboard: Four Golden Signals

The dashboard covers latency, traffic, errors and saturation, plus two SLOs with
error budgets.

- [Download or copy the dashboard JSON](grafana/backstage-golden-signals.json)
- To import it, go to **Dashboards → New → Import** in Grafana and paste or
  upload the JSON.
- Pick a Prometheus data source that points at the GMP query endpoint for the
  `bits-gke-clusters` project.

### Layout

Only **Overview** and **SLOs** are expanded when the dashboard loads. The
**Latency**, **Traffic**, **Errors** and **Saturation** sections are collapsed
rows, and Grafana does not run their queries until you expand them.

| Section    | What it shows                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Overview   | One tile per signal: p95 latency, req/s, 5xx ratio, availability, CPU and memory, pods, restarts, load balancer edge and tasks |
| SLOs       | 28-day SLI, error budget remaining, and 1h/6h burn rates for each SLO                                                          |
| Latency    | p50/p95/p99, p95 by route, load balancer latency, database latency per plugin                                                  |
| Traffic    | req/s by status class, route and pod, plus load balancer and database rates                                                    |
| Errors     | App vs load balancer 5xx, 4xx/5xx by route, scheduler task failures, slow queries                                              |
| Saturation | CPU, memory, replicas, event loop, V8 heap, GC, catalog and soundcheck queues                                                  |

### Variables

| Variable           | Default                        | Purpose                                                                                   |
| ------------------ | ------------------------------ | ----------------------------------------------------------------------------------------- |
| `datasource`       |                                | Prometheus data source                                                                    |
| `namespace`        | `backstage`                    | `backstage` or `backstage-dev`                                                            |
| `lb_backend`       | `.*-backstage-backstage-80-.*` | Regex for the GKE Gateway backend service. Use `.*-backstage-dev-backstage-80-.*` for dev |
| `slo_availability` | `0.995`                        | Availability SLO target                                                                   |
| `slo_latency`      | `0.95`                         | Latency SLO target                                                                        |

## SLOs

Both SLOs use a rolling 28-day window and ignore the dashboard time picker.

| SLO          | SLI                                                                                                                                                    | Target |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| Availability | Share of requests that are not 5xx, measured at the global load balancer, so failures before a pod answers (rollouts, 502s) count                      | 99.5%  |
| Latency      | Share of `/api/*` requests that complete in under 1 s, measured in the app. Excludes `eventstream`, `techdocs/sync` and `scaffolder/v2/dry-run` routes | 95%    |

The latency SLI leaves out the `/` route (the SPA shell) and static assets,
which are about 85% of requests and always fast. Including them would hide real
API slowness.

At the first measurement (December 2026) availability was 99.94% and latency was
95.9%, which left about 88% and 19% of the error budget. Re-check these before
relying on the targets.

### Burn-rate alerts

The dashboard shows burn rates but does not alert. Alerts are set up as
**Grafana-managed alert rules**, not Managed Prometheus rules, so they live next
to the dashboard and use Grafana contact points. They query the same data as the
dashboard directly, so no recording rules are needed.

Burn rate is the error ratio divided by the error budget (`1 - SLO`): 1 means
the budget would last exactly 28 days. Each alert needs both a long and a short
window above the threshold. The long window shows the problem is real, and the
short window stops the alert staying open after the problem is fixed.

| Alert                  | Long window | Short window | Burn rate above | Budget gone in | Severity |
| ---------------------- | ----------- | ------------ | --------------- | -------------- | -------- |
| Availability fast burn | 1h          | 5m           | 14.4            | about 2 days   | critical |
| Availability slow burn | 6h          | 30m          | 3               | about 9 days   | warning  |
| Latency fast burn      | 1h          | 5m           | 14.4            | about 2 days   | critical |
| Latency slow burn      | 6h          | 30m          | 3               | about 9 days   | warning  |

#### Setting up an alert

1. **Contact point.** In Grafana go to Alerting > Contact points and add where
   critical and warning alerts should go (for example Slack or PagerDuty). Then
   add notification policies that route on the `severity` label (`critical`,
   `warning`). Do this once.
2. **New rule.** Go to Alerting > Alert rules > New alert rule. Name it after
   the table (for example `Backstage availability fast burn`).
3. **Queries.** In "Define query and alert condition", switch to **Advanced
   mode** if there is a Simple/Advanced toggle, because Simple mode hides
   multiple queries and Math expressions. Each rule needs **the same expression
   pasted twice**, once as query A and once as query B, with only the window
   changed. Grafana names them A (the first query) and B (the second). For
   example, for availability fast burn, A is the availability expression with
   `[W]` replaced by `[1h]` and B is the identical expression with `[W]`
   replaced by `[5m]`:
   - **Query A** is the long window. Pick the Google Managed Prometheus data
     source itself (alert rules cannot use the dashboard's `${datasource}`
     variable), switch the editor from **Builder** to **Code**, and paste the
     expression below with `[W]` replaced by the long window in every
     `rate(...)`.
   - **Query B** is the short window. Click **+ Add query**, pick the same data
     source, switch to **Code**, and paste the same expression with `[W]`
     replaced by the short window.
   - **Make both Instant.** Under each query box, open the **Options** row and
     set **Type** to **Instant** (it defaults to Range). Each query has its own
     Options, so set it on both. An instant query returns one number, the value
     now, so no Reduce expression is needed.
   - **Windows.** Use `1h` for A and `5m` for B for fast burn, and `6h` for A
     and `30m` for B for slow burn.
   - **Which expression.** Use the availability expression for availability
     alerts and the latency expression for latency alerts.
   - **Environment.** The expressions are for production. For `backstage-dev`,
     change `namespace="backstage"` to `namespace="backstage-dev"` and the
     backend regex to `.*-backstage-dev-backstage-80-.*`. The hostname filter
     already matches both `backstage.broadinstitute.org` and
     `backstage-dev.broadinstitute.org`, so leave it as it is.
4. **Condition.** Use a Math expression as the alert condition. Grafana
   pre-creates a **Threshold** expression, usually C, and may also create a
   **Reduce** expression. Neither is needed, so delete them:
   - Click **+ Add expression**, choose **Math**, and enter
     `$A > 14.4 && $B > 14.4` (use `3` for slow burn). The expression returns 1
     when both windows are above the threshold and 0 otherwise.
   - On the Math expression, click **Set as alert condition**. The rule fires
     when it returns 1.
   - Delete the pre-created Threshold and Reduce expressions. The Threshold's
     input cannot always be changed to point at the Math expression, and it is
     not needed because the Math expression already produces the 0 or 1.
   - If Grafana named your queries something other than A and B, use those names
     in the Math expression. They are the first and second query.
   - Click **Preview**. A and B should each show a number and the Math
     expression should show 0 (not firing).
5. **Folder and evaluation group.** Every rule belongs to a folder and an
   evaluation group. The evaluation interval is set on the group, not the rule,
   and every rule in the group runs on it.
   - **Folder:** pick or create a folder named `Backstage` that the team can
     edit. The folder also controls who can edit the rules.
   - **Evaluation group:** create one named `backstage-slo-burn-rate` with an
     interval of `1m`, and put all four alerts in it. Name groups after what
     they do and name the service in the folder. Only create a second group if a
     rule needs a different interval. Group names only need to be unique within
     a folder.
6. **Evaluation behaviour.** Set these on the rule:
   - **Pending period:** `2m`, so the condition must hold for two evaluations
     before the alert fires.
   - **Keep firing for:** `0s`. The short window already stops the alert firing
     once the problem is fixed.
   - **Alert state if no data or all values are null:** `Normal`. With no
     traffic the ratio has nothing to divide, so a quiet period does not page
     anyone. The downside is that if the metrics stop arriving altogether, these
     alerts stay silent.
   - **Alert state if execution error or timeout:** `Alerting`, so a broken
     query or a Managed Prometheus problem notifies someone instead of failing
     silently. If this pages for Prometheus problems you do not care about,
     switch it to `Error`, which raises a separate `DatasourceError` alert that
     you can route differently.
   - Some Grafana versions call "Normal" "OK". The labels here are from memory,
     so match them to what the form shows.
7. **Labels and annotations.** Add `severity` (`critical` or `warning`) and
   `slo` (`availability` or `latency`) labels. Add the **Summary** and
   **Description** annotations from [Alert descriptions](#alert-descriptions),
   and set the **Runbook URL** to this page.

Availability burn rate (load balancer, 5xx against all requests, budget
`0.005`):

```promql
(
  (sum(rate(loadbalancing_googleapis_com:https_request_count{backend_target_name=~".*-backstage-backstage-80-.*", response_code_class="500"}[W])) or vector(0))
  /
  sum(rate(loadbalancing_googleapis_com:https_request_count{backend_target_name=~".*-backstage-backstage-80-.*"}[W]))
) / 0.005
```

Latency burn rate (app, `/api/*` requests slower than 1 s, budget `0.05`):

```promql
(
  1 - sum(rate(http_server_duration_bucket{namespace="backstage", job="backstage", net_host_name=~"backstage(-dev)?[.]broadinstitute[.]org", http_route=~"/api/.*", http_route!~".*/eventstream|/api/techdocs/sync/.*|/api/scaffolder/v2/dry-run", le="1000"}[W]))
  /
  sum(rate(http_server_duration_count{namespace="backstage", job="backstage", net_host_name=~"backstage(-dev)?[.]broadinstitute[.]org", http_route=~"/api/.*", http_route!~".*/eventstream|/api/techdocs/sync/.*|/api/scaffolder/v2/dry-run"}[W]))
) / 0.05
```

These are the same expressions as the dashboard's burn-rate panels with the SLO
target filled in. If you change an SLO target, update the budget (`0.005` or
`0.05`) in the alert rules as well, because alert rules cannot read the
dashboard's `slo_*` variables.

#### Alert descriptions

Paste these into the **Summary** and **Description** annotations so whoever
receives the alert can tell what is wrong, who is affected and where to look
without opening the rule. `{{ $values.A.Value }}` and `{{ $values.B.Value }}`
insert the burn rate from queries A and B, so replace them with the real names
if Grafana named your queries differently. If the template fails to render in
the preview, delete the two `{{ ... }}` parts and the rest still reads fine.

A "burn rate" of 10 means errors (or slow requests) are happening ten times
faster than the target allows. At a burn rate of 1 the 28-day error budget lasts
exactly 28 days.

**Availability fast burn** (`severity=critical`, `slo=availability`)

- Summary: `Backstage is returning errors to users (fast burn)`
- Description (paste as one line):

  ```text
  Backstage is failing far more requests than our 99.5% availability target allows. The load balancer is returning server errors (5xx) about {{ $values.A.Value }} times faster than the target allows over the last hour, and {{ $values.B.Value }} times faster over the last 5 minutes, so this is still happening now. At this rate the whole 28-day error budget is gone in about 2 days. Users are probably seeing error pages or failed actions. This counts failures before a pod answers, such as a bad rollout, crashing pods or no healthy pods (502 and 503 errors). Check the Errors row on the dashboard, recent deploys and the state of the pods.
  ```

**Availability slow burn** (`severity=warning`, `slo=availability`)

- Summary: `Backstage has a steady level of errors (slow burn)`
- Description (paste as one line):

  ```text
  Backstage has been failing more requests than our 99.5% availability target allows for several hours. The error rate is about {{ $values.A.Value }} times the allowed rate over the last 6 hours, and still about {{ $values.B.Value }} times over the last 30 minutes. This is not an outage, but at this rate the 28-day error budget runs out in about 9 days. Look for a recurring failure, such as one route or plugin returning errors, a flaky dependency or pods restarting. Check the Errors row on the dashboard during working hours.
  ```

**Latency fast burn** (`severity=critical`, `slo=latency`)

- Summary: `Backstage is responding slowly (fast burn)`
- Description (paste as one line):

  ```text
  Too many Backstage API requests are taking longer than 1 second. Our target is that 95% finish in under 1 second. Requests are slow about {{ $values.A.Value }} times more often than the target allows over the last hour, and {{ $values.B.Value }} times more often over the last 5 minutes, so this is still happening now. At this rate the 28-day error budget is gone in about 2 days. Users will notice pages that load slowly or time out. Common causes are a slow database query, a busy or blocked Node.js process, pods short of CPU or memory, or one slow plugin backend. Check the Latency row (by route and by plugin database) and the Saturation row on the dashboard.
  ```

**Latency slow burn** (`severity=warning`, `slo=latency`)

- Summary: `Backstage is slower than usual (slow burn)`
- Description (paste as one line):

  ```text
  Backstage API requests have been slower than our 1 second target more often than allowed for several hours. Requests are slow about {{ $values.A.Value }} times more often than the target allows over the last 6 hours, and still about {{ $values.B.Value }} times over the last 30 minutes. Users are unlikely to be blocked, but at this rate the 28-day error budget runs out in about 9 days. Look for a route or plugin that has become slow, for example after a recent release, and check the Latency row on the dashboard during working hours.
  ```

#### Things to know

- **Test before relying on it.** Use the rule's preview to confirm both queries
  return a number. Then prove the alert can fire:
  1. Edit the Math expression to be always true, for example
     `$A >= 0 && $B >= 0` in place of `$A > 14.4 && $B > 14.4`. Do not use
     `> 0`, because the burn rate is often exactly 0, and `0 > 0` is false.
  2. Click **Preview**. The Math expression should show 1.
  3. Save the rule. After the pending period the state goes from Pending to
     Firing and a notification is sent. This sends a real notification to the
     rule's contact point, so test with a test contact point or before routing
     the rule to the critical route.
  4. **Put the real expression back** and save again. Confirm the state returns
     to Normal.
- **Low traffic is noisy.** Overnight a handful of slow requests can look like a
  high burn rate. If the latency alert flaps, add a third query for the request
  rate and require it to be above a minimum, such as 0.1 requests per second.
- **Keep the alert and dashboard definitions in step.** The `/api` route filter
  is also in `generate_dashboard.py`. A change to one should be made in both.
- **Alert rules are not in this repository.** They live in Grafana. If you want
  them in version control, Grafana can export them (Alerting > Alert rules >
  Export) as YAML for file provisioning.

## Metric sources

| Signal                       | Source                                                                                                                                                                                                                                       |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App latency, traffic, errors | OpenTelemetry `http_server_duration_*`, which is in **milliseconds**. Filtered to the prod and dev hostnames (`net_host_name=~"backstage(-dev)?[.]broadinstitute[.]org"`) so health checks, metric scrapes and pod-to-pod calls are excluded |
| Edge latency and errors      | `loadbalancing_googleapis_com:https_*` from the global external application load balancer                                                                                                                                                    |
| Saturation                   | GKE system metrics (`kubernetes_io:container_*`) and Node.js runtime metrics (`nodejs_eventloop_*`, `v8js_*`)                                                                                                                                |
| Backstage internals          | `catalog_*`, `soundcheck_*`, `backend_tasks_*` and `db_client_operation_duration_*`                                                                                                                                                          |

## Known limits

- **28-day queries are heavy.** The two "error budget remaining (rolling 28d)"
  charts are pinned to the last 7 days at a 1 hour step. At the default step,
  GMP rejects the query with `429 resource_exhausted` (response over 200 MB).
  Fixing this properly needs recording rules for the SLIs. They were considered
  and skipped: the load balancer metrics have no `namespace` label, so only a
  `GlobalRules` resource could use them, and it is unproven that the managed
  rule evaluator can read Google-managed load balancer metrics.
- **The SLO section is the slowest part of the dashboard** because of those
  28-day windows.
- **Thresholds are starting points.** The colour thresholds on the tiles were
  chosen without SLO history. Adjust them to match your targets.
- **Long-lived requests inflate p99.** WebSocket and streaming routes count in
  the overall latency percentiles. Check the by-route panel before reacting.

## Changing the dashboard

The JSON is generated by [generate_dashboard.py](grafana/generate_dashboard.py).
Edit the script and regenerate rather than editing the JSON by hand:

```shell
python3 -I docs/observability/grafana/generate_dashboard.py
```

Then re-import the JSON into Grafana. The folder is under `docs/` rather than
`deployment/` because `deployment/` is applied with `kubectl apply --recursive`,
which would fail on a JSON file.
