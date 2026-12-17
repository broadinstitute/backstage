#!/usr/bin/env python3
"""Generate backstage-golden-signals.json (the Grafana dashboard).

Usage:  python3 -I generate_dashboard.py [output.json]
        (default output: backstage-golden-signals.json next to this script)

Edit this file, regenerate, then re-import the JSON into Grafana. See
docs/observability/index.md and the "Observability" section of AGENTS.md.
"""
import json, os, sys


DS = {"type": "prometheus", "uid": "${datasource}"}
# Scrape labels added by GMP PodMonitoring: namespace, pod, job, cluster, location, project_id
SEL = 'namespace="$namespace", job="backstage"'
USER = f'{SEL}, net_host_name=~"backstage(-dev)?[.]broadinstitute[.]org"'   # real user traffic, prod and dev hostnames (excludes health checks, scrapes, pod-to-pod)
SYS = 'namespace_name="$namespace", container_name="backstage"'  # GKE system metrics (kubernetes_io:*)
LB = 'backend_target_name=~"$lb_backend"'

_id = 0
def nid():
    global _id; _id += 1; return _id

def tgt(expr, legend="", instant=False, ref="A"):
    t = {"datasource": DS, "expr": expr, "legendFormat": legend, "refId": ref}
    if instant: t.update({"instant": True, "range": False})
    return t

def row(title, y):
    return {"type": "row", "title": title, "collapsed": False, "id": nid(), "gridPos": {"h": 1, "w": 24, "x": 0, "y": y}, "panels": []}

def stat(title, expr, x, y, w=4, unit="short", desc="", steps=None, decimals=None, mappings=None):
    steps = steps or [{"color": "green", "value": None}]
    d = {"unit": unit, "thresholds": {"mode": "absolute", "steps": steps}, "color": {"mode": "thresholds"}}
    if decimals is not None: d["decimals"] = decimals
    if mappings: d["mappings"] = mappings
    return {"type": "stat", "title": title, "description": desc, "id": nid(), "datasource": DS,
            "gridPos": {"h": 4, "w": w, "x": x, "y": y},
            "targets": [tgt(expr, instant=True)],
            "fieldConfig": {"defaults": d, "overrides": []},
            "options": {"reduceOptions": {"calcs": ["lastNotNull"], "fields": "", "values": False},
                        "colorMode": "background", "graphMode": "area", "textMode": "auto"}}

def ts(title, targets, x, y, w=12, h=8, unit="short", desc="", stack=False, minv=None, maxv=None, thresholds=None, legend_calcs=None, overrides=None):
    d = {"unit": unit, "custom": {"lineWidth": 1, "fillOpacity": 25 if stack else 8, "showPoints": "never",
                                  "stacking": {"mode": "normal" if stack else "none"}, "spanNulls": False}}
    if minv is not None: d["min"] = minv
    if maxv is not None: d["max"] = maxv
    if thresholds:
        d["thresholds"] = {"mode": "absolute", "steps": thresholds}
        d["custom"]["thresholdsStyle"] = {"mode": "line"}
    ts_ = []
    for i, t in enumerate(targets):
        e, l = t[0], t[1]
        ts_.append(tgt(e, l, ref=chr(65 + i)))
    return {"type": "timeseries", "title": title, "description": desc, "id": nid(), "datasource": DS,
            "gridPos": {"h": h, "w": w, "x": x, "y": y}, "targets": ts_,
            "fieldConfig": {"defaults": d, "overrides": overrides or []},
            "options": {"legend": {"displayMode": "table" if legend_calcs else "list", "placement": "bottom", "calcs": legend_calcs or []},
                        "tooltip": {"mode": "multi", "sort": "desc"}}}

RANGE = "$__rate_interval"
def hq(q, extra=""):   # histogram_quantile over http_server_duration (ms)
    return f'histogram_quantile({q}, sum by (le{extra}) (rate(http_server_duration_bucket{{{USER}}}[{RANGE}])))'

OK_STEPS = lambda warn, crit, inv=False: (
    [{"color": "red", "value": None}, {"color": "orange", "value": crit}, {"color": "green", "value": warn}] if inv else
    [{"color": "green", "value": None}, {"color": "orange", "value": warn}, {"color": "red", "value": crit}])

P = []
y = 0
# ---------------------------------------------------------------- Overview
P.append(row("Overview — the four golden signals at a glance", y)); y += 1
req = f'sum(rate(http_server_duration_count{{{USER}}}[$__range]))'
err = f'(sum(rate(http_server_duration_count{{{USER}, http_status_code=~"5.."}}[$__range])) or vector(0))'
P.append(stat("Latency p95 (user requests)", f'histogram_quantile(0.95, sum by (le) (rate(http_server_duration_bucket{{{USER}}}[$__range])))', 0, y, 4, "ms",
              "LATENCY. Server-side p95 over the selected time range for requests that came through the public hostname.",
              OK_STEPS(1000, 3000)))
P.append(stat("Traffic (req/s)", req, 4, y, 4, "reqps", "TRAFFIC. User requests per second averaged over the selected range.", decimals=2))
P.append(stat("Error ratio (5xx)", f'{err} / {req}', 8, y, 4, "percentunit",
              "ERRORS. Share of user requests answered with HTTP 5xx over the selected range. Note 4xx are client errors and are excluded.",
              OK_STEPS(0.01, 0.05), decimals=2))
P.append(stat("Availability", f'1 - ({err} / {req})', 12, y, 4, "percentunit", "1 − error ratio. 99.9% is a sensible SLO starting point.",
              OK_STEPS(0.999, 0.99, inv=True), decimals=3))
P.append(stat("CPU saturation", f'sum(rate(kubernetes_io:container_cpu_core_usage_time{{{SYS}}}[$__rate_interval])) / sum(kubernetes_io:container_cpu_limit_cores{{{SYS}}})', 16, y, 4, "percentunit",
              "SATURATION. Fleet CPU use ÷ fleet CPU limit (1 core per pod).", OK_STEPS(0.6, 0.85), decimals=0))
P.append(stat("Memory saturation", f'sum(kubernetes_io:container_memory_used_bytes{{{SYS}, memory_type="non-evictable"}}) / sum(kubernetes_io:container_memory_limit_bytes{{{SYS}}})', 20, y, 4, "percentunit",
              "SATURATION. Fleet working-set memory ÷ memory limit (3G per pod). Pods are OOM-killed at 100%.", OK_STEPS(0.75, 0.9), decimals=0))
y += 4

P.append(stat("Pods up", f'sum(up{{{SEL}}})', 0, y, 4, "short", "Pods currently being scraped successfully.",
              [{"color": "red", "value": None}, {"color": "orange", "value": 1}, {"color": "green", "value": 2}], decimals=0))
P.append(stat("Pod restarts (range)", f'sum(increase(kubernetes_io:container_restart_count{{{SYS}}}[$__range]))', 4, y, 4, "short",
              "Container restarts over the selected range (OOM kills, crashes).", [{"color": "green", "value": None}, {"color": "red", "value": 1}], decimals=0))
P.append(stat("Event loop utilisation (max pod)", f'max(avg_over_time(nodejs_eventloop_utilization{{{SEL}}}[$__range]))', 8, y, 4, "percentunit",
              "SATURATION. Node.js is single-threaded: sustained ELU near 100% means the process can't take more work even with idle CPU.",
              OK_STEPS(0.7, 0.9), decimals=0))
P.append(stat("LB 5xx ratio (edge)", f'(sum(rate(loadbalancing_googleapis_com:https_request_count{{{LB}, response_code_class="500"}}[$__range])) or vector(0)) / sum(rate(loadbalancing_googleapis_com:https_request_count{{{LB}}}[$__range]))',
              12, y, 4, "percentunit", "ERRORS at the load balancer — catches 502/503 when no pod answered, which the app can't see.", OK_STEPS(0.01, 0.05), decimals=2))
P.append(stat("LB latency p95 (edge)", f'histogram_quantile(0.95, sum by (le) (rate(loadbalancing_googleapis_com:https_total_latencies_bucket{{{LB}}}[$__range])))',
              16, y, 4, "ms", "LATENCY as the user experiences it (client → LB → pod → LB).", OK_STEPS(1500, 4000)))
P.append(stat("Failing scheduler tasks", f'count(sum by (taskId) (increase(backend_tasks_task_runs_count_total{{{SEL}, result="failed"}}[$__range])) > 0) or vector(0)',
              20, y, 4, "short", "Distinct Backstage scheduler tasks that failed at least once in the range.",
              [{"color": "green", "value": None}, {"color": "orange", "value": 1}, {"color": "red", "value": 3}], decimals=0))
y += 4


# ---------------------------------------------------------------- SLOs
API = (f'{USER}, http_route=~"/api/.*", http_route!~".*/eventstream|/api/techdocs/sync/.*|/api/scaffolder/v2/dry-run"')
def av_err(w):
    return (f'(sum(rate(loadbalancing_googleapis_com:https_request_count{{{LB}, response_code_class="500"}}[{w}])) or vector(0))'
            f' / sum(rate(loadbalancing_googleapis_com:https_request_count{{{LB}}}[{w}]))')
def lat_bad(w):
    return (f'1 - sum(rate(http_server_duration_bucket{{{API}, le="1000"}}[{w}]))'
            f' / sum(rate(http_server_duration_count{{{API}}}[{w}]))')
BUDGET_STEPS = [{"color": "red", "value": None}, {"color": "orange", "value": 0.25}, {"color": "green", "value": 0.5}]
BURN_STEPS = [{"color": "green", "value": None}, {"color": "orange", "value": 3}, {"color": "red", "value": 14.4}]
def blue(panel):
    panel["fieldConfig"]["defaults"]["color"] = {"mode": "fixed", "fixedColor": "blue"}
    return panel

P.append(row("SLOs — 28-day error budget (independent of the time picker)", y)); y += 1

def slo_block(name, target_var, err_fn, sli_desc, y):
    out = []
    budget = f'1 - ({err_fn("28d")}) / (1 - ${target_var})'
    out.append(blue(stat(f"{name} SLI (28d)", f'1 - ({err_fn("28d")})', 0, y, 6, "percentunit", sli_desc, decimals=3)))
    out.append(stat(f"{name} error budget remaining", budget, 6, y, 6, "percentunit",
                    "Share of the 28-day error budget left. 100% = no bad events; 0% = SLO exactly met; negative = SLO breached.",
                    BUDGET_STEPS, decimals=1))
    out.append(stat(f"{name} burn rate (1h)", f'({err_fn("1h")}) / (1 - ${target_var})', 12, y, 6, "none",
                    "How many times faster than 'sustainable' the budget is being spent. 1 = budget lasts exactly 28d. Page at 14.4 (budget gone in ~2 days).",
                    BURN_STEPS, decimals=2))
    out.append(stat(f"{name} burn rate (6h)", f'({err_fn("6h")}) / (1 - ${target_var})', 18, y, 6, "none",
                    "Slow burn. Open a ticket at 3 (budget gone in ~9 days).", BURN_STEPS, decimals=2))
    y += 4
    bp = ts(f"{name} — error budget remaining (rolling 28d, last 7d)", [(budget, "budget remaining")], 0, y, 12, 7, "percentunit",
            "Each point is the budget remaining over the 28 days ending at that time. Pinned to the last 7 days at a 1h step: evaluating a 28d window at the default step "
            "reads too much data from Managed Prometheus (429 resource_exhausted).",
            thresholds=[{"color": "red", "value": None}, {"color": "transparent", "value": 0}])
    bp["timeFrom"] = "7d"          # ignore the dashboard time picker for this panel
    bp["targets"][0]["interval"] = "1h"   # minimum step
    out.append(bp)
    out.append(ts(f"{name} — burn rate", [(f'({err_fn("1h")}) / (1 - ${target_var})', "1h"), (f'({err_fn("6h")}) / (1 - ${target_var})', "6h")], 12, y, 12, 7, "none",
                  "Alert thresholds: 14.4 on the 1h window (page), 3 on the 6h window (ticket).", minv=0,
                  thresholds=[{"color": "transparent", "value": None}, {"color": "orange", "value": 3}, {"color": "red", "value": 14.4}]))
    return out, y + 7

o, y = slo_block("Availability", "slo_availability", av_err,
                 "SLO 1: share of requests NOT answered 5xx, measured at the global load balancer (so it includes failures before a pod answers).", y)
P += o
o, y = slo_block("Latency", "slo_latency", lat_bad,
                 "SLO 2: share of /api/* requests completing in under 1 s (app-side). Excludes the SPA shell and static assets, and long-lived routes: eventstream, techdocs sync, scaffolder dry-run.", y)
P += o

# ---------------------------------------------------------------- Latency
P.append(row("1 · Latency", y)); y += 1
P.append(ts("Request latency percentiles", [(hq(0.50), "p50"), (hq(0.95), "p95"), (hq(0.99), "p99")], 0, y, 12, 8, "ms",
            "Server-side latency of user requests (http_server_duration, ms). Includes long-lived requests such as WebSocket upgrades and SSE — see the by-route panel before reacting to p99."))
P.append(ts("p95 latency by route (top 10 slowest)", [(f'topk(10, histogram_quantile(0.95, sum by (le, http_route) (rate(http_server_duration_bucket{{{USER}, http_route!=""}}[{RANGE}]))))', "{{http_route}}")], 12, y, 12, 8, "ms"))
y += 8
P.append(ts("Edge latency (load balancer, p50/p95/p99)", [
    (f'histogram_quantile({q}, sum by (le) (rate(loadbalancing_googleapis_com:https_total_latencies_bucket{{{LB}}}[{RANGE}])))', f"p{int(q*100)}") for q in (0.5, 0.95, 0.99)],
    0, y, 12, 8, "ms", "What users actually see. A gap versus the app-side panel points at the LB, network or client."))
P.append(ts("Database query latency p95 by plugin DB", [(f'histogram_quantile(0.95, sum by (le, db_namespace) (rate(db_client_operation_duration_bucket{{{SEL}}}[{RANGE}])))', "{{db_namespace}}")],
            12, y, 12, 8, "s", "Backstage uses one Postgres database per plugin; db_namespace tells you which plugin is slow."))
y += 8

# ---------------------------------------------------------------- Traffic
P.append(row("2 · Traffic", y)); y += 1
P.append(ts("Requests per second by status class", [(f'sum by (class) (label_replace(rate(http_server_duration_count{{{USER}}}[{RANGE}]), "class", "${{1}}xx", "http_status_code", "(.).."))', "{{class}}")],
            0, y, 12, 8, "reqps", stack=True,
            overrides=[{"matcher": {"id": "byName", "options": n}, "properties": [{"id": "color", "value": {"mode": "fixed", "fixedColor": c}}]}
                       for n, c in (("2xx", "green"), ("3xx", "blue"), ("4xx", "orange"), ("5xx", "red"))]))
P.append(ts("Requests per second by route (top 10)", [(f'topk(10, sum by (http_route) (rate(http_server_duration_count{{{USER}, http_route!=""}}[{RANGE}])))', "{{http_route}}")], 12, y, 12, 8, "reqps"))
y += 8
P.append(ts("Requests per second per pod", [(f'sum by (pod) (rate(http_server_duration_count{{{USER}}}[{RANGE}]))', "{{pod}}")], 0, y, 8, 7, "reqps", "Look for imbalance across pods."))
P.append(ts("Edge requests per second by response class (LB)", [(f'sum by (response_code_class) (rate(loadbalancing_googleapis_com:https_request_count{{{LB}}}[{RANGE}]))', "{{response_code_class}}")], 8, y, 8, 7, "reqps"))
P.append(ts("Database queries per second by plugin DB", [(f'sum by (db_namespace) (rate(db_client_operation_duration_count{{{SEL}}}[{RANGE}]))', "{{db_namespace}}")], 16, y, 8, 7, "ops"))
y += 7

# ---------------------------------------------------------------- Errors
P.append(row("3 · Errors", y)); y += 1
P.append(ts("5xx ratio (app) vs edge 5xx ratio (LB)", [
    (f'(sum(rate(http_server_duration_count{{{USER}, http_status_code=~"5.."}}[{RANGE}])) or vector(0)) / sum(rate(http_server_duration_count{{{USER}}}[{RANGE}]))', "app 5xx"),
    (f'(sum(rate(loadbalancing_googleapis_com:https_request_count{{{LB}, response_code_class="500"}}[{RANGE}])) or vector(0)) / sum(rate(loadbalancing_googleapis_com:https_request_count{{{LB}}}[{RANGE}]))', "edge 5xx")],
    0, y, 12, 8, "percentunit", "Edge > app means requests are failing before they reach a healthy pod (rollouts, readiness, 502s).", minv=0,
    thresholds=[{"color": "transparent", "value": None}, {"color": "red", "value": 0.05}]))
P.append(ts("5xx and 4xx per second by route", [
    (f'sum by (http_route) (rate(http_server_duration_count{{{USER}, http_status_code=~"5..", http_route!=""}}[{RANGE}]))', "5xx {{http_route}}"),
    (f'sum by (http_route) (rate(http_server_duration_count{{{USER}, http_status_code=~"4..", http_status_code!~"401|404", http_route!=""}}[{RANGE}]))', "4xx {{http_route}}")],
    12, y, 12, 8, "reqps", "4xx excludes 401/404, which are usually noise (auth refresh, probing)."))
y += 8
P.append(ts("Scheduler task failures (per 5m)", [(f'sum by (taskId) (increase(backend_tasks_task_runs_count_total{{{SEL}, result="failed"}}[5m]))', "{{taskId}}")], 0, y, 12, 8, "short",
            "Backstage background tasks (catalog refresh, search indexing, soundcheck, …). Counters are per pod so this sums across the fleet."))
P.append(ts("Slow database queries (share over 1s) by plugin DB", [(
    f'1 - (sum by (db_namespace) (rate(db_client_operation_duration_bucket{{{SEL}, le="1"}}[{RANGE}])) / sum by (db_namespace) (rate(db_client_operation_duration_count{{{SEL}}}[{RANGE}])))', "{{db_namespace}}")],
    12, y, 12, 8, "percentunit", "Fraction of queries slower than 1s, per plugin database.", minv=0))
y += 8

# ---------------------------------------------------------------- Saturation
P.append(row("4 · Saturation", y)); y += 1
P.append(ts("CPU usage vs limit per pod", [
    (f'sum by (pod_name) (rate(kubernetes_io:container_cpu_core_usage_time{{{SYS}}}[{RANGE}]))', "{{pod_name}}"),
    (f'max(kubernetes_io:container_cpu_limit_cores{{{SYS}}})', "limit")], 0, y, 8, 8, "cores", "GKE system metric. The HPA scales at 60% of *request* (250m), so expect scale-out well before the 1-core limit.",
    overrides=[{"matcher": {"id": "byName", "options": "limit"}, "properties": [{"id": "custom.lineStyle", "value": {"fill": "dash", "dash": [10, 10]}}, {"id": "color", "value": {"mode": "fixed", "fixedColor": "red"}}]}]))
P.append(ts("Memory working set vs limit per pod", [
    (f'sum by (pod_name) (kubernetes_io:container_memory_used_bytes{{{SYS}, memory_type="non-evictable"}})', "{{pod_name}}"),
    (f'max(kubernetes_io:container_memory_limit_bytes{{{SYS}}})', "limit")], 8, y, 8, 8, "bytes", "Working set (non-evictable) is what the OOM killer looks at.",
    overrides=[{"matcher": {"id": "byName", "options": "limit"}, "properties": [{"id": "custom.lineStyle", "value": {"fill": "dash", "dash": [10, 10]}}, {"id": "color", "value": {"mode": "fixed", "fixedColor": "red"}}]}]))
P.append(ts("Replicas (pods up)", [(f'sum(up{{{SEL}}})', "scraped pods")], 16, y, 8, 8, "short", "HPA range is 2–5 replicas.", minv=0))
y += 8
P.append(ts("Event loop utilisation per pod", [(f'nodejs_eventloop_utilization{{{SEL}}}', "{{pod}}")], 0, y, 8, 8, "percentunit", "Node.js saturation; the most direct signal that a pod is the bottleneck.", minv=0, maxv=1,
            thresholds=[{"color": "transparent", "value": None}, {"color": "orange", "value": 0.7}, {"color": "red", "value": 0.9}]))
P.append(ts("Event loop delay (p50 / p99 / max)", [
    (f'max(nodejs_eventloop_delay_p50{{{SEL}}})', "p50"), (f'max(nodejs_eventloop_delay_p99{{{SEL}}})', "p99"), (f'max(nodejs_eventloop_delay_max{{{SEL}}})', "max")], 8, y, 8, 8, "s",
    "Worst pod. Spikes mean synchronous work is blocking request handling."))
P.append(ts("V8 heap used per pod", [(f'sum by (pod) (v8js_memory_heap_used{{{SEL}}})', "{{pod}}")], 16, y, 8, 8, "bytes", "A steady upward sawtooth that never returns to baseline suggests a leak."))
y += 8
P.append(ts("GC time per second by type", [(f'sum by (v8js_gc_type) (rate(v8js_gc_duration_sum{{{SEL}}}[{RANGE}]))', "{{v8js_gc_type}}")], 0, y, 8, 7, "s", "Seconds spent in GC per second across the fleet. Sustained major GC = memory pressure."))
P.append(ts("Catalog stitching queue", [(f'sum(catalog_stitching_queue_length{{{SEL}}})', "stitching queue"), (f'sum(soundcheck_queue_jobs_queued_gauge{{{SEL}}})', "soundcheck queue")], 8, y, 8, 7, "short", "Internal work queues; persistent growth means processing can't keep up."))
P.append(ts("Catalog processing p95 / stitching p95", [
    (f'histogram_quantile(0.95, sum by (le) (rate(catalog_processing_duration_bucket{{{SEL}}}[{RANGE}])))', "processing p95"),
    (f'histogram_quantile(0.95, sum by (le) (rate(catalog_stitching_duration_bucket{{{SEL}}}[{RANGE}])))', "stitching p95")], 16, y, 8, 7, "s"))
y += 7

# Collapse the detail sections: Grafana only queries panels of a collapsed row once it is expanded.
EXPANDED = ("Overview", "SLOs")
def collapse_rows(panels):
    out, cur = [], None
    for pn in panels:
        if pn["type"] == "row":
            cur = pn if not pn["title"].startswith(EXPANDED) else None
            if cur is not None:
                cur["collapsed"] = True
                cur["panels"] = []
            out.append(pn)
        elif cur is not None:
            cur["panels"].append(pn)
        else:
            out.append(pn)
    # rows now stack one grid unit apart; rebase each row's children to start just below it
    y_next = None
    for pn in out:
        if pn["type"] != "row":
            continue
        if pn["collapsed"]:
            if y_next is None:
                y_next = pn["gridPos"]["y"]
            pn["gridPos"]["y"] = y_next
            y_next += 1
            if pn["panels"]:
                base = min(c["gridPos"]["y"] for c in pn["panels"])
                for c in pn["panels"]:
                    c["gridPos"]["y"] += pn["gridPos"]["y"] + 1 - base
    return out
P = collapse_rows(P)

dash = {
    "uid": "backstage-golden-signals", "title": "Backstage — Four Golden Signals",
    "description": "Latency, traffic, errors and saturation for the Backstage deployment on GKE, using Google Managed Prometheus (OpenTelemetry app metrics, GKE system metrics, and global external ALB metrics).",
    "tags": ["backstage", "golden-signals", "gke", "gmp"], "schemaVersion": 39, "version": 1, "editable": True,
    "graphTooltip": 1, "refresh": "1m", "time": {"from": "now-6h", "to": "now"}, "timezone": "browser",
    "templating": {"list": [
        {"name": "datasource", "label": "Data source", "type": "datasource", "query": "prometheus", "current": {}, "hide": 0},
        {"name": "namespace", "label": "Namespace", "type": "custom", "query": "backstage,backstage-dev", "current": {"text": "backstage", "value": "backstage"},
         "options": [{"text": "backstage", "value": "backstage", "selected": True}, {"text": "backstage-dev", "value": "backstage-dev", "selected": False}]},
        {"name": "slo_availability", "label": "Availability SLO", "type": "textbox", "query": "0.995",
         "current": {"text": "0.995", "value": "0.995"}, "description": "Target fraction of non-5xx requests over 28 days."},
        {"name": "slo_latency", "label": "Latency SLO", "type": "textbox", "query": "0.95",
         "current": {"text": "0.95", "value": "0.95"}, "description": "Target fraction of /api requests faster than 1s over 28 days."},
        {"name": "lb_backend", "label": "LB backend regex", "type": "textbox", "query": ".*-backstage-backstage-80-.*",
         "current": {"text": ".*-backstage-backstage-80-.*", "value": ".*-backstage-backstage-80-.*"},
         "description": "Matches the GKE Gateway backend service. Use .*-backstage-dev-backstage-80-.* for dev."},
    ]},
    "annotations": {"list": []},
    "panels": P,
}
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "backstage-golden-signals.json")
with open(out, "w", encoding="utf-8") as f:
    json.dump(dash, f, indent=2, ensure_ascii=False)
    f.write("\n")
print("panels:", sum(1 for p in P if p["type"] != "row"))
