# Evaluation notes | V7

## Live observations

Of 2,199 scored host samples, 98 crossed the 0.65 threshold (4.46%). This is a flag rate. There were no independent incident labels, so these records cannot determine production precision, recall or accuracy.

## Paired replay

Run the evaluation command in the README against a local history with at least 1,200 samples to repeat the design. Results change as the history advances. The original database stays private.

The first 600 of the latest 1,200 rows supplied history. Each subsequent observation was scored alongside a modified copy using earlier observations for training. The model refreshes every 30 samples. Original observations served as presumed negatives and altered copies as presumed positives. Each intervention had 150 examples. Transfer spikes added the larger of 512 KiB/s and twice the training maximum for the direction. CPU spikes set utilization to 100%. Combined changes applied all three.

| Threshold | TP | FP | TN | FN | Accuracy | Precision | Recall | F1 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 0.60 |542|8|592|58|94.50%|98.55%|90.33%|94.26%|
| **0.65** |367|2|598|233|80.42%|99.46%|61.17%|75.75%|
| 0.70 |257|0|600|343|71.42%|100%|42.83%|59.98%|

At 0.65 the model caught all download and combined changes, 42 uploads and 25 CPU changes. The balanced synthetic mix exaggerates the prevalence of anomalies. Original samples may include genuine anomalies and high CPU may be routine. Scores measure unusual activity only. Keep 0.65 pending an independently reviewed time window. Compare 0.60 on that new window and track false alerts per day before tuning.

## Response preparation

A frozen local copy contained 2,835 sample rows and 2,000 events. After warm-up, 15 paired iterations measured snapshot construction and JSON encoding with V7 gzip included. Sizes are final response body bytes. HTTP transfer and browser rendering were excluded.

| View and window | V6 median ms | V7 median ms | V6 bytes | V7 bytes |
|---|---:|---:|---:|---:|
| Overview 2 min |21.48|2.04|16,086|3,145|
| Firewall 10 min |25.30|2.12|89,475|4,652|
| Applications 10 min |25.13|1.16|89,475|1,212|
| Analysis 24 h |32.99|8.53|250,901|1,514|

V6 prepared the full dashboard. V7 prepared the requested view. Gains depend on the amount and distribution of retained data and client compression support.
