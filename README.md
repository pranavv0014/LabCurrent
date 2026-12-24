![LabCurrent wordmark](docs/wordmark.svg)

# LabCurrent

**A local Windows network monitor for investigating unexpected traffic.**

V21.1 · desktop update · Windows x64 · [MIT license](LICENSE)

Start with a traffic spike, find which applications and peers were connected around that time, then compare the anomaly score with an earlier reading. LabCurrent combines a Python collector, local Isolation Forest model, SQLite and a browser or WebView2 dashboard. No hosted AI service or cloud account is required.

![Illustrative dashboard](docs/preview.svg)

[Quick start](#quick-start) · [Architecture](docs/ARCHITECTURE.md) · [Release history](CHANGELOG.md) · [Security](SECURITY.md) · [Model validation](docs/VALIDATION20.md)

## Try an investigation

1. Open **Overview → Customize** to reorder widgets, hide unused charts or choose a rendering budget. Automatic mode slows display updates on battery while sampling continues.
2. In **Firewall**, select a protocol and compare source and destination ports. Blocked events stop at the decision gate. Open the local IIS viewer for methods and HTTP response codes from a separate W3C log.
3. Open **Topology** to follow application-to-peer links, compare past snapshots or try the mirrored and two-column layouts. The graph represents observed TCP sockets. UDP bindings do not identify remote peers.
4. Choose **Replay scores**, pause on a peak and **Pin baseline**. Select a second reading to compare scores and inspect which input most affected the model. Capture your conclusion in **Incidents**.

## V21.1 on Windows

**Priority review** highlights two scores of 0.70 or higher in the last five consecutive readings. The 0.65 review threshold still records individual spikes. This secondary indicator helps order investigations. It does not classify an attack.

With dashboard notifications off, a hidden signed-in tab pauses data requests until it returns. With notifications on, the tab requests the latest review timestamp every five seconds. The collector continues sampling independently.

When Windows replaces the firewall log, LabCurrent checks the identity and last consumed bytes of the previous file before reading leftover lines in batches of 250. A protected log may ignore inherited permissions. If the desktop shows **Firewall paused**, select **Repair access** and approve the Windows prompt. Only the current file receives read access. No elevated process stays running for permission repair.

On four held-out CPU traces, the repeated signal reached 33.64% precision and 28.58% recall. Treat it as a prompt to investigate. These traces cannot establish attack detection accuracy. See [validation methodology](docs/VALIDATION20.md).

After standby, LabCurrent resets rate baselines and warms up anomaly scoring again. Check Resources for recovery details. Windows may reset permissions on a replacement firewall log. Use Repair firewall access in the desktop menu and approve the Windows prompt to grant your account read access to that file. Events already removed by Windows cannot be reconstructed.

The desktop shell uses WebView2 and the local service on port 8765. Open in browser launches the same dashboard in the system browser. Navigation failures retry up to three times. A renderer exit triggers a reload. The local display.touch file records only a UTC timestamp and the last ready screen.

**Upgrading** an installed copy preserves its viewer and operator keys, SQLite database and study files. Close the desktop and stop the collector before running the installer in upgrade mode. A restart interrupts sampling briefly. Record the version boundary when interpreting long studies. Use the installed viewer key for the desktop. The separate port 8770 preview uses different keys.

**Traffic by destination port** ranks the top eight ports in retained firewall decisions over five minutes. Click a row to filter. The red share counts blocked records. The chart measures decisions, not bandwidth.

**Investigation playback** advances through available scores at a fixed viewing cadence. Use Event time to return to the nearest recorded score. The offset shows the difference from the selected event. Changing panels or hiding the dashboard pauses playback.

## Follow one connection

- **Firewall → Trace** replays one retained decision. The path stops at the gate for a block. Allowed records continue toward the destination. The animation illustrates a log entry, not measured packet travel time. With reduced motion, **Inspect** opens the evidence instead.
- **Topology → Arrange nodes** lets you drag applications and peers or use arrow keys. Positions apply to the selected layout in this tab. Select **Finish arranging** to restore ordinary inspection or **Reset positions** to clear custom placements.
- **Timeline → select an event → AI** shows saved scores within 30 seconds of the event. Select a bar to compare the four recorded inputs against their recent medians. The time offset distinguishes adjacent observations from exact matches.

## Check the dashboard connection

Open **Resources → Browser diagnostics** for the 95th percentile of local API and JavaScript UI update times over the latest 60 visible refreshes in this tab. The reconnect counter records successful recovery after failed requests. Use the five-second rendering check to measure frame callbacks separately.

If the service stops, the dashboard labels retained readings and retries automatically. Choose **Retry now** to reconnect sooner. If the preview has exited after inactivity, start it again before reloading. Keep viewer and operator keys out of public issues and screenshots.

## Investigate without losing your place

On **Timeline**, choose a minute to narrow the evidence list. Select an event to open its workspace. The close button and panel controls stay in view. Press Escape to return.

| Panel | Evidence |
| --- | --- |
| Graph | Application connections grouped by destination address and TCP port. Select a branch for process IDs and source ports. |
| Events | Retained events within 30 seconds on either side of the selected reading. |
| Sockets | The nearest available socket snapshot, with local and remote ports. |
| AI | Nearby scores, timing offsets and saved feature comparisons. |
| Review | Saved verdicts and available operator actions. |

Topology offers ring, star, mesh and tree arrangements in addition to grouped, mirrored and split views. Each layout uses the same observed edges. These views cannot establish physical cabling, switch configuration or connectivity between remote peers.

**Firewall** supports exact source or destination port matching. Allowed and blocked are firewall decisions. HTTP methods and response codes come from a separately selected IIS log.

## What the readings mean

| Measurement | Source | Limits |
| --- | --- | --- |
| Host activity | psutil counters | Includes other software on the machine |
| Process throughput | Optional Windows ETW helper | Application totals, no per-peer attribution |
| Firewall decisions | Windows Firewall text log | Only logged connections, no decrypted HTTP content |
| HTTP summaries | User-selected IIS W3C file | Local sample of up to 1 MiB plus header |
| Anomalies | Local Isolation Forest and activity rules | A review signal, never a verdict on malicious activity |

The detector needs 60 initial samples. See the [CPU benchmark](docs/VALIDATION20.md) before interpreting its results. Security incident accuracy has not been established. This is a monitoring tool and does not block traffic.

## Quick start

1. Extract the source to a private, writable directory. Install 64-bit Python 3.14 with the python command on PATH.
2. Run **start.cmd** as a standard user. The launcher creates a virtual environment and installs missing dependencies from requirements.txt. First setup may require internet access.
3. Open [the local dashboard](http://127.0.0.1:8765/). Read viewer.key in the project folder for observation or operator.key for incident changes. Keep both files private.
4. Open Sources to check collection. Windows Firewall events require logging on the active profile and read access to its log. An empty feed alone cannot establish that traffic was absent.
5. Use **stop.cmd** before changing modes. For per-process rates, install Visual Studio C++ x64 build tools with the Windows SDK and run **start-bandwidth.cmd**. Review the native helper before approving its Windows elevation prompt. Only the helper needs elevation.

## Stability study

Choose Stability on the overview to inspect a 72-hour run. Start a new study once from the installation folder with `.venv\Scripts\python.exe stability19.py .`. The observer records a checkpoint every 30 seconds. An existing unfinished run resumes when the Windows service starts. Local reports in study19 cover hours 24, 48 and 72. The window uses wall time, including sleep. Compare checks against expected checks before drawing conclusions. Missing readings do not count as healthy. CPU is a share of host capacity and RAM is Python collector RSS. Browser and elevated helper costs are separate. Battery levels cover the entire device.

## How data moves

```mermaid
flowchart LR
  A[Host counters] --> B[Python sampler]
  B --> C[Isolation Forest]
  C --> D[(Local SQLite)]
  E[Firewall log] --> D
  F[Socket snapshots] --> D
  D --> G[Authenticated API]
  H[ETW helper] --> I[In-memory app rates]
  I --> G
  G --> J[Browser on loopback]
  J --> K[Incident report]
  style D fill:#193a36,color:#aff4d5
  style G fill:#47321b,color:#ffd591
```

## Investigation workflow

| View | Question to answer |
| --- | --- |
| Overview and Events | When did host activity depart from its recent baseline? |
| Sources | Which collectors have current data? |
| Firewall | Which logged decisions occurred in the last minute? Inspect individual IPs for context. |
| Applications | Which processes currently have sockets or measured transfer rates? |
| Topology | Which peers appeared in earlier snapshots? Short connections can fall between samples. |
| Analysis | Which endpoints and ports dominate the selected window? |
| Incidents | What evidence supports the finding and what was the outcome? |

Firewall records represent logged decisions. Socket snapshots describe connections. ETW measures activity by process. These sources have different timing and coverage. Correlate them before attributing a spike to an application.

## V9 analyst workspace

See the [operator guide](docs/V9.md) for verdict storage, investigation context and system health checks.

## V8 investigation and diagnostics

Open Timeline to filter correlated evidence and Resources to inspect service overhead. See [V8 validation and limits](docs/V8.md).

## Historical V7 engineering results

On a local database copy, median preparation time for a ten-minute firewall response fell from **25.30 ms to 2.12 ms**. The V7 model detected **367 of 600** injected changes in a paired experiment. Real incident accuracy remains unknown. See [methods and limitations](docs/EVALUATION.md).

V7 batches event writes, indexes common queries and limits responses to the active view. The dashboard reduces background polling when alerts are disabled. The firewall activity strip follows recorded decisions and supports reduced motion.

## Development

Run these checks from the project directory after setup.

```powershell
.venv\Scripts\python.exe -m unittest -v
node --check ui.js
node --check flow.js
node --check demo.js
.venv\Scripts\python.exe evaluate.py --db local.sqlite
```

The Python tests use isolated fixtures. Node is only needed for UI logic and syntax tests. For a live smoke test, watch two sampling cycles, compare source timestamps, inspect a peer, play an older topology frame and return to live mode. Test incident creation only in a disposable copy.

- **app.py** handles collection, scoring, storage and HTTP requests.
- **rates.cpp** contains the optional Windows collector.
- **index.html, style.css, ui.js and flow.js** implement the dashboard and animation.
- **test_app.py and evaluate.py** cover regression checks and model evaluation.

Read [security and publication guidance](SECURITY.md) before sharing. Bundled libraries retain their [third-party notices](THIRD-PARTY.txt). Original code is available under the [MIT License](LICENSE).



The Windows test workflow is provided as an inactive example in docs/windows-tests.yml.example. Run **python -m unittest** in the activated environment and **node test-ui.cjs** with Node.js.
