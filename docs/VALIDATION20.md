# CPU-only validation · V20

Data came from the eight ec2_cpu_utilization CSV files in realAWSCloudwatch and labels/combined_windows.json from [Numenta NAB](https://github.com/numenta/NAB/tree/ea702d75cc2258d9d7dd35ca8e5e2539d71f3140). Source files remain outside the package. Put the eight CSVs and combined_windows.json renamed windows.json in one local folder and run python validate20.py followed by the folder path.

CPU is the only varying input. The other three features are fixed. After 60 observations the detector uses the prior 600 observations at most and refits every 30 readings. The first four alphabetically sorted traces selected the highest pointwise F1 over thresholds 0.50 to 0.80 by 0.01. The remaining four traces tested that candidate against 0.65. This uses membership in the labelled time windows, not NAB's event scoring metric.

| Held-out threshold | TP | FP | FN | TN | Precision | Recall | F1 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 0.65 | 300 | 671 | 851 | 14,066 | 30.9% | 26.1% | 0.283 |
| 0.50 | 562 | 3,346 | 589 | 11,391 | 14.4% | 48.8% | 0.222 |

Keep 0.65 for now. Both results show poor CPU-only discrimination. Five-minute cloud CPU records differ from two-second Windows host samples. These scores cannot measure laptop attack detection, traffic accuracy or the probability that an alert is malicious. Review independently labelled local incidents before tuning production.

## Repeated anomaly indicator

An exploratory comparison on the same four previously evaluated NAB CPU traces gave 329 true positives, 649 false positives, 822 missed points and 14,088 true negatives using two crossings in five samples. Precision was 33.6%, recall 28.6%, F1 0.309. The raw threshold yielded 30.9%, 26.1% and 0.283. Multiple rules were compared on these traces. Validate again on fresh data before changing alerts. Five-minute CPU samples and two-second desktop measurements cover different time spans. No attack accuracy is implied.
