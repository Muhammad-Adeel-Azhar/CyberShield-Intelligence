# CyberShield Intelligence

**Machine Learning-Based Software Vulnerability Classification and Analysis System**

CyberShield Intelligence is an educational data-science project that analyzes software vulnerability records and explores whether vulnerability characteristics can help estimate membership in the **CISA Known Exploited Vulnerabilities (KEV) Catalog**. It combines data engineering, exploratory data analysis (EDA), supervised classification, unsupervised clustering, and an interactive Streamlit dashboard.

> **Important interpretation:** The classification target is whether a CVE appears in the CISA KEV catalog snapshot used to build this project. A CVE not present in that snapshot is not necessarily unexploited. The system is an analytical aid, not a security verdict or a real-time exploit detector.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Problem Statement](#problem-statement)
- [Objectives](#objectives)
- [Data Sources](#data-sources)
- [Dataset and Target Definition](#dataset-and-target-definition)
- [Data Preparation and Feature Engineering](#data-preparation-and-feature-engineering)
- [Exploratory Data Analysis](#exploratory-data-analysis)
- [Machine Learning Methodology](#machine-learning-methodology)
- [Classification Results](#classification-results)
- [Clustering](#clustering)
- [Interactive Application](#interactive-application)
- [Project Structure](#project-structure)
- [Installation](#installation)
- [Running the Application](#running-the-application)
- [Testing](#testing)
- [Limitations](#limitations)
- [Future Improvements](#future-improvements)
- [Team Contributions](#team-contributions)
- [References](#references)

## Project Overview

Software vulnerabilities are published continuously, and security teams need ways to organize and prioritize vulnerability information. CyberShield Intelligence uses public vulnerability metadata and the CISA KEV catalog to explore patterns associated with catalog inclusion.

The project has two main analytical tracks:

1. **Classification:** k-Nearest Neighbors (kNN) and Decision Tree models estimate the `is_kev` label from selected vulnerability characteristics.
2. **Clustering:** K-Means and DBSCAN explore groups and density patterns in the feature space without using the KEV target as a clustering input.

The project also includes preprocessing artifacts, evaluation reports, visualizations, and a Streamlit application for interactive exploration.

## Problem Statement

The National Vulnerability Database (NVD) contains extensive information about published CVEs, while the CISA KEV Catalog identifies vulnerabilities that CISA has confirmed as known to be exploited in the wild. The project investigates whether selected NVD attributes can help distinguish records included in a particular KEV catalog snapshot and whether unsupervised methods reveal useful structure in vulnerability data.

## Objectives

- Collect and prepare vulnerability metadata from public sources.
- Associate CVE records with a dated CISA KEV catalog snapshot.
- Clean and validate records before analysis.
- Perform EDA to examine vulnerability characteristics and distributions.
- Engineer numerical and categorical features for machine learning.
- Train and evaluate kNN and Decision Tree classifiers.
- Apply K-Means and DBSCAN for unsupervised analysis.
- Present selected findings through an interactive dashboard.
- Document model performance, data limitations, and reproducibility considerations.

## Data Sources

- **National Vulnerability Database (NVD):** https://nvd.nist.gov/
- **NVD API documentation:** https://nvd.nist.gov/developers/vulnerabilities
- **CISA Known Exploited Vulnerabilities (KEV) Catalog:** https://www.cisa.gov/known-exploited-vulnerabilities-catalog
- **CISA KEV catalog JSON:** https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json

The recorded dataset metadata identifies the KEV catalog version as **2026.11.17**, released on **2026-11-17**. The NVD collection metadata records an NVD run identifier of `20261117T214843Z`.

## Dataset and Target Definition

### Full cleaned dataset

The dataset summary records the following:

| Measure | Value |
|---|---:|
| Rows before filtering | 426,816 |
| Rejected records removed | 19,177 |
| Final cleaned rows | 407,639 |
| Columns | 38 |
| KEV records | 1,782 |
| Non-KEV records | 405,857 |
| KEV share | 0.4372% |
| Publication date range | 1988-10-01 to 2026-11-17 |

The full cleaned dataset is stored at `data/processed/nvd_kev_dataset.parquet`.

### Classification dataset

The model dataset is a selected population of vulnerabilities published from **2016 onward** with CVSS 3.x data.

| Measure | Value |
|---|---:|
| Rows | 321,089 |
| KEV records | 1,584 |
| KEV share | 0.4933% |
| Numeric features | 4 |
| Categorical features | 9 |

The classification dataset is stored at `data/processed/model_dataset.parquet`.

### Target variable

`is_kev` is the binary target:

- `1`: the CVE appears in the CISA KEV snapshot used for this dataset.
- `0`: the CVE does not appear in that snapshot.

The label is snapshot-dependent. A vulnerability currently labelled `0` may be added to KEV later.

## Data Preparation and Feature Engineering

The recorded model dataset uses these numeric features:

- `cvss_base_score`
- `published_year`
- `desc_words`
- `desc_chars`

It uses these categorical features:

- `attack_vector`
- `attack_complexity`
- `privileges_required`
- `user_interaction`
- `scope`
- `confidentiality_impact`
- `integrity_impact`
- `availability_impact`
- `cwe_category`

The recorded missing-value percentage for `cwe_category` is 1.1%; the other listed model features have 0% missing values in the model dataset summary.

A fitted preprocessing pipeline is saved as `models/preprocessor.joblib`. The model manifest states that it transforms the selected numeric and categorical inputs into 162 preprocessed columns.

### Leakage safeguards

The dataset metadata explicitly identifies fields that must not be used as model inputs:

- `cve_id`
- `source_file`
- `kev_date_added`
- `nvd_cisa_exploit_add`

It also warns that `vuln_status` leaks the label in this dataset because all KEV CVEs have the status `Analyzed`. `last_modified` is marked as a suspect feature. These fields must not be treated as ordinary predictive inputs.

## Exploratory Data Analysis

The repository contains EDA reports and figures covering topics such as:

- CVSS score distribution.
- Severity patterns.
- Attack-vector distribution.
- Correlation between numeric variables.
- Vulnerability publication trends.
- Feature relationships and scatter plots.
- Missing-value analysis.
- Vulnerabilities by year and CVSS version.

Selected figures are stored in `reports/figures/`.

### Selected EDA figures

![CVSS distribution](reports/figures/day2_01_cvss_distribution.png)

![Severity boxplot](reports/figures/day2_02_severity_boxplot.png)

![Attack vector distribution](reports/figures/day2_03_attack_vector.png)

![Correlation heatmap](reports/figures/day2_04_correlation_heatmap.png)

![Publication trends](reports/figures/day2_05_publication_trends.png)

## Machine Learning Methodology

### Supervised classification

Two classifiers are included:

**k-Nearest Neighbors (kNN)**

- Tuned neighbor count: `k = 101`
- Neighbor weighting: `distance`
- Validation-tuned decision threshold: approximately `0.04110`
- Uses the fitted preprocessing pipeline before prediction.

**Decision Tree**

- Maximum depth: `12`
- Minimum samples per leaf: `50`
- Class weighting: `balanced`
- Validation-tuned decision threshold: approximately `0.91167`

The classification evaluation metadata identifies **2024** as the test year. The test set contains 39,629 rows, including 161 KEV records. The test set is used for final evaluation rather than model fitting.

### Evaluation metrics

Because the positive class is rare, accuracy by itself is not an adequate measure of model usefulness. The project records:

- Precision
- Recall
- F1-score
- Confusion-matrix counts
- Average precision (AP)
- ROC-AUC

## Classification Results

The following values are taken from `data/metadata/test_evaluation.json`. The validation-tuned threshold results are shown separately from the models' default prediction rules.

### Validation-tuned threshold results

| Metric | kNN | Decision Tree |
|---|---:|---:|
| Accuracy | 0.9766 | 0.9930 |
| Precision (KEV) | 0.0283 | 0.0085 |
| Recall (KEV) | 0.1429 | 0.0062 |
| F1-score (KEV) | 0.0472 | 0.0072 |
| ROC-AUC | 0.7357 | 0.6887 |
| Average precision | 0.0256 | 0.0133 |

For kNN, the validation-tuned threshold identifies 23 of the 161 KEV test records, with 791 false positives. For the Decision Tree, the validation-tuned threshold identifies 1 KEV test record, with 116 false positives.

### Default prediction-rule results

| Model | Accuracy | KEV precision | KEV recall | KEV F1 |
|---|---:|---:|---:|---:|
| kNN | 0.9959 | 0.0000 | 0.0000 | 0.0000 |
| Decision Tree | 0.7512 | 0.0107 | 0.6584 | 0.0211 |

The default kNN rule predicts no positive KEV records on this test set. This demonstrates why the high default accuracy must not be interpreted as successful detection of the minority class.

### Interpretation

The validation-tuned kNN model has higher recall, precision, F1, average precision, and ROC-AUC than the tuned-threshold Decision Tree in this evaluation. However, its KEV precision is still low, so many flagged records are not KEV members in the evaluated snapshot. These results indicate limited predictive performance and should not be used as a standalone security decision.

The saved evaluation metadata also reports a 1,000-resample bootstrap interval for the difference in average precision (kNN minus Decision Tree) of approximately **0.0024 to 0.0370**.

Evaluation figures and detailed reports are available in:

- `reports/test_results.csv`
- `reports/classification_reports.txt`
- `reports/figures/day3_confusion_knn.png`
- `reports/figures/day3_confusion_tree.png`
- `reports/figures/day3_model_comparison.png`

## Clustering

Clustering is used to explore structure in the vulnerability feature space. The KEV target is not used as an input feature for clustering; it may be used afterward to describe cluster composition.

### K-Means

- Saved model: `models/kmeans_k4.joblib`
- Number of clusters: `k = 4`
- The model manifest records that it was fitted on a 20,000-row training sample.
- The saved model can assign transformed rows to the nearest saved centroid.

### DBSCAN

- Saved result: `models/dbscan_result.npz`
- Parameters recorded in the model manifest: `eps = 1.636`, `min_samples = 50`
- The saved labels use `-1` for noise points.
- The manifest records that DBSCAN was run on the same sample used for the clustering analysis.

DBSCAN is a batch clustering method in this implementation. The saved result contains cluster labels and core-sample indices; it is not a general-purpose prediction model for assigning arbitrary new records.

Clustering reports and figures include:

- `reports/kmeans_clusters.csv`
- `reports/kmeans_elbow.csv`
- `reports/dbscan_clusters.csv`
- `reports/dbscan_grid.csv`
- `reports/figures/day3_kmeans_elbow.png`
- `reports/figures/day3_kmeans_pca.png`
- `reports/figures/day3_dbscan_kdistance.png`
- `reports/figures/day3_dbscan_pca.png`

## Interactive Application

The Streamlit dashboard is launched from `app.py`. The application imports Streamlit and Plotly and uses the project data, preprocessing pipeline, and saved models.

The dashboard is intended to provide interactive access to project analysis, including vulnerability exploration, data insights, model predictions, clustering analysis, and model evaluation.

## Project Structure

```text
CyberShield-Intelligence/
├── app.py
├── cybershield_core.py
├── requirements.txt
├── pytest.ini
├── README.md
├── model_dataset.parquet
├── preprocessing_summary.json
├── data/
│   ├── raw/
│   ├── interim/
│   ├── processed/
│   └── metadata/
├── models/
│   ├── preprocessor.joblib
│   ├── knn.joblib
│   ├── decision_tree.joblib
│   ├── kmeans_k4.joblib
│   ├── dbscan_result.npz
│   ├── feature_names.json
│   └── model_manifest.json
├── notebooks/
├── reports/
│   ├── figures/
│   ├── test_results.csv
│   ├── classification_reports.txt
│   ├── kmeans_clusters.csv
│   └── dbscan_clusters.csv
├── src/
├── docs/
└── tests/
```

Some generated or intermediate files may be omitted from version control depending on repository configuration.

## Installation

### 1. Clone the repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd CyberShield-Intelligence
```

Replace `<YOUR_GITHUB_REPOSITORY_URL>` with the actual GitHub repository URL.

### 2. Create and activate a virtual environment

**Windows PowerShell**

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

If PowerShell blocks activation, use the Python executable inside `.venv` directly or follow your institution's approved PowerShell policy.

### 3. Install dependencies

```powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
pip install streamlit plotly
```

The final two packages are required by the current `app.py` imports. They should also be added to `requirements.txt` so a fresh installation can be reproduced with one command.

### 4. Check the Python and scikit-learn versions

The saved model manifest records:

- Python: `3.15.2`
- scikit-learn: `1.9.1`
- NumPy: `2.5.5`
- pandas: `3.1.1`
- SciPy: `1.18.1`

The manifest advises loading the saved models with the same scikit-learn version. Reproducing the original environment may require matching the recorded package versions.

## Running the Application

From the project root, with the virtual environment activated:

```powershell
streamlit run app.py
```

Streamlit will display a local address in the terminal and open the dashboard in a browser.

Run the command from the repository root so that relative paths to datasets, reports, and model files resolve correctly.

## Testing

The project includes automated tests in the `tests/` directory.

Run the test suite from the project root:

```powershell
pytest
```

The project test run recorded during final QA:

```text
32 passed
```

The recorded run completed in 13.60 seconds. Re-run the tests after changing code, dependencies, data-loading logic, or model artifacts.

## Limitations

- **Snapshot labels:** `is_kev` represents membership in a dated KEV catalog snapshot, not a complete record of every vulnerability ever exploited.
- **Label maturity:** recent vulnerabilities labelled `0` may be added to KEV in a later catalog update.
- **Class imbalance:** fewer than 0.5% of records in the model dataset are KEV positives. Accuracy can therefore look high even when a model misses all positive records.
- **Low precision:** the evaluated tuned-threshold models produce many false-positive flags relative to true positives.
- **Temporal and metadata effects:** NVD records can be updated after initial publication. Results are based on the collected metadata snapshot and should not be interpreted as a live prospective forecast.
- **Clustering interpretation:** clusters describe similarity in the selected feature space; they do not establish exploitability or security risk by themselves.
- **DBSCAN inference:** the saved DBSCAN output is a batch clustering result and does not provide native prediction for arbitrary new records.
- **Environment compatibility:** serialized scikit-learn models may require compatible package versions.

## Future Improvements

- Evaluate additional models and carefully compare them using time-aware validation.
- Improve minority-class detection while measuring the false-positive burden.
- Re-evaluate labels after a defined KEV maturity window.
- Add model monitoring and periodic evaluation on newer snapshots.
- Improve explanations for individual predictions and cluster characteristics.
- Add reproducible environment locking and automated data-refresh checks.
- Expand documentation with final application screenshots and a deployment guide.

## Team Contributions

Update this section with the actual names and work completed by each team member before submission.

| Team member | Contribution |
|---|---|
| Member 1 — `[Name]` | Data collection, dataset integration, cleaning, and validation |
| Member 2 — `[Name]` | EDA, feature engineering, classification models, and evaluation |
| Member 3 — `[Name]` | Clustering, dashboard development, integration, and testing |
| All members | Project planning, review, documentation, presentation, and viva preparation |

## References

1. National Vulnerability Database (NVD): https://nvd.nist.gov/
2. NVD API documentation: https://nvd.nist.gov/developers/vulnerabilities
3. CISA Known Exploited Vulnerabilities Catalog: https://www.cisa.gov/known-exploited-vulnerabilities-catalog
4. CISA KEV JSON feed: https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json
5. scikit-learn documentation: https://scikit-learn.org/stable/
6. Streamlit documentation: https://docs.streamlit.io/
7. Plotly Python documentation: https://plotly.com/python/

---