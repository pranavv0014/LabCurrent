# LabCurrent V14 | Detector validation

The detector combines an Isolation Forest with adaptive host-specific thresholds. No model parameters or production labels were changed for this release.

## Chronological replay

At the first read, 291 of 5,625 scored observations crossed 0.65 (5.17%). This describes flag frequency only.

Of the most recent 1,200 readings, 600 supplied initial history. Each of the following 600 was paired with an altered observation. Training used preceding real observations and refitted every 30 samples. The four extreme scenarios each had 150 examples. All 600 altered samples crossed the threshold. Of their originals, 40 crossed it. The V7 forest alone flagged 417 altered and 30 original samples.

If unchanged samples are provisionally treated as negative and altered samples as positive, the hybrid scored 96.67% accuracy, 93.75% precision, 100% recall and 96.77% F1. These proxy metrics depend on known extreme interventions and unverified negative labels.

## Sensitivity test

A second, later 1,200-row window yielded 569 originally below-threshold observations out of 600. Each was tested independently with the following changes. CPU was capped at 100%. Counts below are additional flags out of 569.

| Perturbation | New flags |
|---|---:|
| Download +32 KiB/s |12|
| Download +128 KiB/s |401|
| Download +512 KiB/s |569|
| Upload +32 KiB/s |7|
| Upload +128 KiB/s |92|
| Upload +512 KiB/s |569|
| CPU +10 percentage points |9|
| CPU +30 percentage points |35|

The detector reacted more often to medium download changes than to equal upload changes in this window. Small shifts often went unflagged. These are response measurements on one machine, not incident labels. Independently review normal and unusual observations across several workloads before changing thresholds.

## Repeat locally

Run these commands in the source folder with the local environment ready. Samples change as the rolling database advances.

    .venv\Scripts\python.exe evaluate.py --db local.sqlite
    .venv\Scripts\python.exe sensitivity.py local.sqlite
