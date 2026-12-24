# LabCurrent · Version history

## V21.1 release verification

- Sort firewall records by event time with a stable same-second ID tie break. Recover from event ID resets and skip zero-size canvases.
- Keep paused firewall scenes intact across tab visibility changes. Resume when leaving the firewall view.
- Added a reproducible evaluation on three additional CPU traces in [model validation](docs/VALIDATION20.md).

## V21.1 · Review priority and background resource use

- Highlight stronger repeated scores while preserving existing review events. On the previously examined CPU benchmark split, priority alone flagged 280 true positives and 359 false positives, missing 871 labelled readings. Precision reached 43.82% and recall fell to 24.33%. This exploratory comparison used the same data for multiple choices. Independent Windows network labels are still needed.
- Ask WebView2 to reduce memory when minimized. Limit each SQLite connection to a 768 KiB suggested page cache and 16 cached statements. Skip background dashboard payloads.
- Retry temporary desktop service errors and leave permanent client errors for manual review.
- Read accessible rotated logs in bounded batches, advancing the cursor only after database success. Windows-protected replacements still require manual repair.

## V21.0 · Rotation, browser recovery and validation

- Recover up to 250 complete unread lines from a matching accessible archive. Show a manual repair action for protected logs.
- Limit browser recovery loops, reject stale navigation retries and deny web permission requests.
- Reject ambiguous Host, Origin, cookie and request framing headers. Prevent framing of error pages.
- Replayed the eight labelled NAB CPU traces. On 15,888 held-out readings the repeated signal had 329 true positives, 649 false positives, 822 misses and 14,088 true negatives. The single-score threshold of 0.65 outperformed the 0.50 candidate on F1. Retained 0.65.

## V20.7 · Live traffic and dashboard recovery

- Direction markers follow the actual firewall curve. Denied packets stop at the gate. Busy scenes and battery mode limit extra drawing.
- Stagger new peer pulses and time the endpoint highlight to arrival. Application throughput controls the host link only.
- Offer a WebView rebuild if dashboard startup stalls. Keep the current profile and local login.

## V20.6 · Recovery after standby

After standby, LabCurrent resets rate baselines and warms up anomaly scoring again. Check Resources for recovery details. Windows may reset permissions on a replacement firewall log. Use Repair firewall access in the desktop menu and approve the Windows prompt to grant your account read access to that file. Events already removed by Windows cannot be reconstructed.

The reader checks for truncation and replacement, preserves local event times during catch-up and retries access. The desktop rebuilds its view after a browser process exit.


## V20.5 · Desktop and playback

- Added WebView2 navigation retry, renderer recovery and a system browser shortcut.
- Added per-port decision totals and blocked shares. Animated new links and smoothed rate changes.
- Added investigation sample playback, event alignment and playback speed controls.
- Updated installer version detection and replacement of old desktop and Start Menu links.

## V20.4 · Interactive investigation

- Move topology nodes with a pointer or keyboard while retaining real links. Reset placements per session.
- Trace an individual firewall decision with an isolated route, phase label and replay progress.
- Review nearby AI scores and compare saved model inputs within the investigation workspace.
- Keep preferences in memory when browser storage is blocked. Sign in without reloading and explain cookie failures.

## V20.3.2 · Dashboard recovery and diagnostics

- Added a startup status, retry action and automatic reconnect with bounded delays.
- Isolated notification failures from connection state. Superseded requests now cancel on navigation.
- Added browser latency, reconnect and motion diagnostics to Resources.
- Fixed stuck firewall replay controls when reducing motion. Stopped background topology playback.

## V20.3.1 · Investigation and flow

- Kept workspace navigation and Close visible while reading evidence. Added minute filters, grouped duplicate endpoints and separated review controls.
- Added ring, mesh, star and tree layouts, with placement tests covering up to 100 peers.
- Corrected stale firewall route drawings and widget reordering. Added exact port matching, arrival pulses and HTTP status families.

## V20.3 · Investigation workspace

- Added movable dashboard widgets, pinned AI score comparison and automatic battery rendering limits.
- Added mirrored and split peer layouts, source ports and numeric IP protocol labels.
- Added distinct UDP and ICMP motion and a local W3C method and status summary.

## V20.2 · Visual investigation

Added compact navigation, TCP/UDP throughput indicators, protocol filters and replay for saved scores.

## V20.1 · Recovery

Added log rotation handling, user-initiated Windows log permission repair and the repeated-score indicator.


LabCurrent helps a Windows user answer three questions. What changed on this computer? Which applications or peers were visible then? What evidence supports closing a review or opening an incident?

## How the project developed

| Release | Change | What the user gained |
|---|---|---|
| V1 | Local traffic and resource samples, SQLite and anomaly scoring | Observe one computer over time |
| V2 | Windows firewall log, optional structured inputs and notifications | Relate traffic to host events |
| V3 | Local viewer and operator roles, model review and incident records | Separate observation from edits |
| V4 | Login styling and firewall motion refinements | Follow allowed and blocked events by protocol |
| V5 | Full-screen firewall, address details and application topology | Connect a peer to an observed application |
| V6 | Per-application bandwidth, local address context, frame history and reports | Replay connections near an event |
| V7 | Batched storage, targeted queries, security checks and evaluation notes | Reduce unnecessary dashboard work |
| V8 | Investigation timeline, resource charts and model analysis | See nearby evidence and collector load |
| V9 | Analyst labels, investigation workspace and health checks | Record observations and diagnose missing inputs |
| V10 | Evaluation dashboard, investigation graph and notification center | Separate sample crossings from reviewed alerts |
| V11 | Fictional demo, persistent notices and profiling | Present the workflow without exposing the host |
| V12 | Windows shell, sidebar, analytics, database tools and validation | Operate the application from a desktop window |
| V13 | Installer, report exports and route animation | Distribute and summarize a local installation |
| V14 | Full-screen trace, upgrade and uninstall, sensitivity checks | Inspect a filtered sample and maintain the installation |
| V15 | Pinned reference comparisons, sustained activity thresholds and narrated tour | Compare new and missing connections |
| V16 | Model and threshold breakdown, tray heartbeat, background throttling | Understand a score and notice stalled sampling |
| V17 | Historical explanations, animated node changes and sign-in option | Review original inputs after live scores move on |
| V18 | Layout preferences, peak timeline, UDP inventory, protocol filters, route ordering, correlation, tray preferences and benchmarks | Move from a peak to evidence while monitoring overhead |

The table summarizes milestones from retained project snapshots. Older score records can exist without stored feature explanations.

## V18 walkthrough

1. Choose **Customize** to select widgets or stack the charts. Preferences belong to this browser profile.
2. Choose an orange bar in **Score timeline**. Each bar opens the highest scored sample in its time interval. The chart uses the dashboard time range.
3. Compare the raw score, final score and one-at-a-time median substitutions. A model score is an anomaly indicator, not a probability of compromise.
4. Open **Topology**. Expand local UDP bindings to see IPv4 and IPv6 counts. In full-screen trace use Ctrl and the wheel to zoom near the pointer, drag empty space to pan, and pin a reference. Moving dots represent links. Their speed does not encode bandwidth.
5. In **Incidents**, inspect groups of alerts with the same largest positive score reduction and gaps of at most five minutes. Check independent evidence before opening a case.
6. In **Resources**, run the five-second measurement in a visible window. For desktop preferences, right-click the tray icon. New model notifications start disabled. Sampling health warnings start enabled.

## V19

Added a bounded Windows stability study, battery and service statistics, milestone reports and a stability dashboard. The score timeline reuses existing bars to preserve keyboard focus and animates new readings from their baseline.## V19 maintenance

The observer waits three seconds for the collector to commit before closing each 30-second interval. It reconciles legacy readings from retained samples and keeps the original health observations. The Stability view distinguishes missing observer checks from gaps longer than five seconds between collector samples. A completed wall-clock window can have incomplete coverage. After a resume, the first CPU measurement is omitted until there is a valid interval.
Recovery update. The observer preserves a damaged log before repairing partial writes. Checkpoint reports distinguish actual observer coverage from database scores recovered through a milestone. The dashboard updates expected checks when the observer is late.
## V20 preview

Added the three-slash wordmark, motion preferences, three themes, measured application traffic, layout options, per-app history, timeline navigation, related evidence and an independent CPU benchmark. The preview runs separately from the V19 study.
