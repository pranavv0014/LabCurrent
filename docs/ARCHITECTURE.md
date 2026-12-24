# Architecture and measurement

```mermaid
flowchart LR
  A[Windows counters and sockets] --> B[Python collector]
  F[Firewall log] --> B
  E[Optional elevated ETW helper] --> B
  B --> C[Isolation Forest and sustained thresholds]
  B --> D[(SQLite)]
  C --> D
  D --> H[Authenticated loopback API]
  H --> I[Browser or WebView2]
  B --> T[Tray heartbeat and review timestamps]
  I --> R[Local reports]
```

## Data boundaries

The collector samples the host about every two seconds. The model begins after 60 baseline samples. Feature comparisons replace one input with its recent median. The retained explanations cover approximately 24 hours. The tray reads timestamps only. It does not store IPs in notifications.

Established TCP sockets produce the host, application and peer graph. Peers are sorted by the mean row of their adjacent applications, then by address. Historical snapshots capture TCP edges. UDP is a separate live binding inventory, including IPv6. A registered port name is only a hint. The firewall filter recognizes TCP, UDP, ICMP, ICMPv6, GRE, ESP, AH and SCTP in supported text or numerical log records. Visibility depends on Windows logging. There is no packet payload inspection or active discovery.

## Evaluation

**Model validation** accepts human labels before revealing the score. Use independent records such as job logs. Keep uncertain observations separate. No independent human labels were available during this release. Production precision and recall remain unknown.

Run `python probe18.py path/to/local.sqlite` against an already warmed-up local collector to alternate three ten-second control windows with three ten-second single-process CPU workloads. This consumes one logical processor during each work period. The schedule supplies workload labels independently of scores. The first two seconds of each period are excluded. A V17 baseline with the same scoring logic flagged 7 of 12 workload samples and 3 of 12 control samples. Background activity is uncontrolled. This small experiment does not identify attacks.

The V18 test browser reported 60.1 animation callbacks per second and a 17 ms 95th-percentile interval over five seconds. The corresponding Python service had 0.32% mean host CPU share across the last three readings and 133.6 MiB latest resident memory. This excludes WebView2 and ETW. Browser callback timing does not measure GPU frame completion. Repeat on the intended machine.
