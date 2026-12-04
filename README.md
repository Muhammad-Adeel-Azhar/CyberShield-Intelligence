# CyberShield Intelligence

## Machine Learning-Based Software Vulnerability Classification and Analysis System

CyberShield Intelligence is an educational data-science and cybersecurity research project that analyzes software vulnerability records and explores whether vulnerability characteristics can help estimate membership in the **CISA Known Exploited Vulnerabilities (KEV) Catalog**.

The project combines data engineering, exploratory data analysis (EDA), supervised machine learning, unsupervised clustering, model evaluation, validation monitoring, and an interactive web application.

**Application architecture:** Next.js frontend + FastAPI backend.

> **Important interpretation:** The classification target represents membership in the dated CISA KEV catalog snapshot used to build the dataset. A CVE not present in that snapshot is not necessarily unexploited. Predictions are research estimates, not security verdicts or real-time exploit detection.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Problem Statement](#problem-statement)
3. [Objectives](#objectives)
4. [Data Sources](#data-sources)
5. [Dataset and Target Definition](#dataset-and-target-definition)
6. [Data Preparation and Feature Engineering](#data-preparation-and-feature-engineering)
7. [Exploratory Data Analysis](#exploratory-data-analysis)
8. [Machine Learning Methodology](#machine-learning-methodology)
9. [Validation Results and Model Benchmarking](#validation-results-and-model-benchmarking)
10. [Historical Test Evaluation](#historical-test-evaluation)
11. [Validation Monitoring](#validation-monitoring)
12. [Clustering](#clustering)
13. [Interactive Application](#interactive-application)
14. [Technology Stack](#technology-stack)
15. [Project Structure](#project-structure)
16. [Installation](#installation)
17. [Running the Application](#running-the-application)
18. [API Reference](#api-reference)
19. [Testing and Build Verification](#testing-and-build-verification)
20. [Limitations](#limitations)
21. [Future Improvements](#future-improvements)
22. [Team Contributions](#team-contributions)
23. [References](#references)

---

## 1. Project Overview

Software vulnerabilities are published continuously, and security teams need ways to organize and prioritize vulnerability information. CyberShield Intelligence uses public vulnerability metadata and the CISA KEV catalog to investigate patterns associated with catalog inclusion.

The project has three principal analytical areas:

### Supervised classification

Six machine-learning classifiers estimate the `is_kev` target from selected vulnerability characteristics:

- k-Nearest Neighbors (kNN)
- Decision Tree
- Random Forest
- Gradient Boosting
- AdaBoost
- Multi-Layer Perceptron (MLP)

### Unsupervised clustering

Two clustering algorithms explore patterns in the transformed vulnerability feature space:

- K-Means
- DBSCAN

The KEV target is excluded from clustering inputs and may be used afterward for cluster profiling and evaluation.

### Interactive intelligence application

The web application brings together vulnerability exploration, statistical insights, model predictions, model comparisons, evaluation, monitoring diagnostics, clustering, and vendor intelligence.

---

## 2. Problem Statement

The National Vulnerability Database (NVD) contains extensive information about published CVEs, while the CISA KEV Catalog identifies vulnerabilities that CISA has confirmed as known to be exploited in the wild.

This project investigates whether selected NVD attributes can help distinguish records included in a particular KEV catalog snapshot. It also explores whether unsupervised methods reveal useful structure in vulnerability metadata.

The project does not attempt to establish that a vulnerability is exploitable or predict exploitation with certainty.

---

## 3. Objectives

- Collect and prepare vulnerability metadata from public sources.
- Associate CVE records with a dated CISA KEV catalog snapshot.
- Clean and validate records before analysis.
- Perform EDA to examine vulnerability characteristics and distributions.
- Engineer numerical and categorical features for machine learning.
- Train and compare six supervised classifiers.
- Select model decision thresholds using validation data.
- Evaluate recorded model performance while accounting for class imbalance.
- Benchmark model prediction latency and resource usage.
- Apply K-Means and DBSCAN for unsupervised analysis.
- Implement validation-only model monitoring diagnostics.
- Develop an interactive Next.js frontend and FastAPI backend.
- Document model performance, data limitations, and reproducibility considerations.

---

## 4. Data Sources

The project uses publicly available vulnerability information:

- **National Vulnerability Database (NVD):** https://nvd.nist.gov/
- **NVD API documentation:** https://nvd.nist.gov/developers/vulnerabilities
- **CISA Known Exploited Vulnerabilities Catalog:** https://www.cisa.gov/known-exploited-vulnerabilities-catalog
- **CISA KEV catalog JSON:** https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json

The recorded dataset metadata identifies the KEV catalog version as **2026.11.17**, released on **2026-11-17**.

The NVD collection metadata records the run identifier:

`20261117T214843Z`

Results are tied to the collected data snapshot and should not be interpreted as continuously refreshed intelligence.

---

## 5. Dataset and Target Definition

### 5.1 Full cleaned dataset

The recorded dataset summary contains:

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

Dataset location:

`data/processed/nvd_kev_dataset.parquet`

**Availability:** This full cleaned dataset is generated locally and excluded from Git by `.gitignore`; it is not included in a fresh clone.

### 5.2 Classification dataset

The model dataset is a selected population of vulnerabilities published from 2016 onward with CVSS 3.x data.

| Measure | Value |
|---|---:|
| Rows | 321,089 |
| KEV records | 1,584 |
| Non-KEV records | 319,505 |
| KEV share | 0.4933% |
| Numeric features | 4 |
| Categorical features | 9 |

Dataset location:

`data/processed/model_dataset.parquet`

### 5.3 Target variable

The binary target is `is_kev`:

- `1`: The CVE appears in the CISA KEV snapshot used for this dataset.
- `0`: The CVE does not appear in that snapshot.

The label is snapshot-dependent. A vulnerability currently labelled `0` may be added to the KEV catalog in a later update.

---

## 6. Data Preparation and Feature Engineering

### 6.1 Numeric features

- `cvss_base_score`
- `published_year`
- `desc_words`
- `desc_chars`

### 6.2 Categorical features

- `attack_vector`
- `attack_complexity`
- `privileges_required`
- `user_interaction`
- `scope`
- `confidentiality_impact`
- `integrity_impact`
- `availability_impact`
- `cwe_category`

The recorded missing-value percentage for `cwe_category` is 1.1%. The other listed model features have 0% missing values in the model dataset summary.

### 6.3 Preprocessing

The fitted preprocessing pipeline is stored at:

`models/preprocessor.joblib`

The model manifest records **162 transformed features**.

The preprocessing workflow handles numerical and categorical inputs and includes unknown-category handling.

### 6.4 Leakage safeguards

The dataset metadata identifies fields that must not be used as model inputs:

- `cve_id`
- `source_file`
- `kev_date_added`
- `nvd_cisa_exploit_add`

It also identifies `vuln_status` as a leakage risk because all KEV CVEs in this dataset have the status `Analyzed`. `last_modified` is marked as a suspect feature.

These fields must not be treated as ordinary predictive inputs.

### 6.5 Temporal data split

The recorded classification split is:

| Dataset partition | Publication years | Records | KEV positives |
|---|---|---:|---:|
| Training | 2016–2022 | 118,220 | 840 |
| Validation | 2023 | 28,815 | 166 |
| Historical test | 2024 | 39,629 | 161 |
| Reserved period | 2025 onward | Reserved | Labels still maturing |

The 2023 validation set is used for model comparison and threshold selection.

The 2024 test set has historical evaluation records. It must not be described as never accessed. The 2025-and-later period is reserved because KEV labels are still maturing.

---

## 7. Exploratory Data Analysis

The repository contains EDA reports and figures covering:

- CVSS score distribution.
- Severity patterns.
- Attack-vector distribution.
- Correlation between numeric variables.
- Vulnerability publication trends.
- Feature relationships and scatter plots.
- Missing-value analysis.
- Vulnerabilities by year and CVSS version.

Selected figures are stored in:

`reports/figures/`

Examples include:

- `day2_01_cvss_distribution.png`
- `day2_02_severity_boxplot.png`
- `day2_03_attack_vector.png`
- `day2_04_correlation_heatmap.png`
- `day2_05_publication_trends.png`

---

## 8. Machine Learning Methodology

### 8.1 Supervised classifiers

Six classifiers are included in the model comparison and prediction workflow.

| Classifier | Saved model |
|---|---|
| kNN | `models/knn.joblib` |
| Decision Tree | `models/decision_tree.joblib` |
| Random Forest | `models/random_forest.joblib` |
| Gradient Boosting | `models/gradient_boosting.joblib` |
| AdaBoost | `models/adaboost.joblib` |
| MLP | `models/mlp.joblib` |

The fitted preprocessing pipeline is shared through:

`models/preprocessor.joblib`

### 8.2 Model selection

Model selection is based on **2023 validation Average Precision (AP)**.

The recorded validation ranking is:

| Rank | Model | Validation AP |
|---:|---|---:|
| 1 | kNN | 0.0336 |
| 2 | Random Forest | 0.0289 |
| 3 | Gradient Boosting | 0.0248 |
| 4 | Decision Tree | 0.0234 |
| 5 | MLP | 0.0218 |
| 6 | AdaBoost | 0.0213 |

Average Precision is particularly relevant because the positive KEV class is rare.

### 8.3 Validation-selected thresholds

Decision thresholds are selected using the best validation F1 criterion.

| Model | Validation threshold |
|---|---:|
| kNN | 0.041100997478 |
| Decision Tree | 0.911673009396 |
| Random Forest | 0.694577932358 |
| Gradient Boosting | 0.750887572765 |
| AdaBoost | 0.568445384502 |
| MLP | 0.909784138203 |

The full-precision thresholds are recorded in:

`reports/validation_monitoring_metadata.json`

Thresholds are model-specific. A probability threshold should not be assumed to have the same meaning or effect across different classifiers.

### 8.4 Random Forest configuration

The recorded selected Random Forest configuration is:

- `max_depth = 12`
- `min_samples_leaf = 10`
- `n_estimators = 100`
- `class_weight = balanced_subsample`

Recorded validation metrics:

| Metric | Value |
|---|---:|
| Average Precision | 0.0289 |
| ROC-AUC | 0.7745 |
| Best validation F1 | 0.0704 |

---

## 9. Validation Results and Model Benchmarking

### 9.1 Evaluation metrics

The project records several metrics because accuracy alone is not adequate for a highly imbalanced classification problem:

- Precision
- Recall
- F1-score
- Average Precision
- ROC-AUC
- Confusion-matrix counts
- Prediction latency
- Model storage size
- Memory usage

### 9.2 Model performance benchmarking

The recorded benchmark used 200 validation records over three runs.

| Model | Latency (ms/record) | Disk size (MB) | RSS increment (MB) |
|---|---:|---:|---:|
| kNN | 3.9614 | 1.903 | 145.45 |
| Decision Tree | 0.0009 | 0.028 | 126.80 |
| Random Forest | 0.0462 | 2.001 | 133.28 |
| Gradient Boosting | 0.0027 | 0.100 | 129.85 |
| AdaBoost | 0.0801 | 0.062 | 129.34 |
| MLP | 0.0025 | 0.295 | 120.39 |

These measurements describe the recorded benchmark environment and should not be treated as universal performance guarantees.

Detailed results:

- `reports/model_benchmark_validation.csv`
- `reports/model_comparison_validation.csv`

---

## 10. Historical Test Evaluation

The project includes a six-model historical evaluation using the 2024 test set. All six classifiers were evaluated using their decision thresholds selected on the 2023 validation set.

**Historical test access is acknowledged:** the 2024 test data has been accessed in these evaluations and must not be described as untouched or never accessed.

### 10.1 Test dataset

| Measure | Value |
|---|---:|
| Publication year | 2024 |
| Total records | 39,629 |
| KEV positives | 161 |
| Non-KEV records | 39,468 |
| Models evaluated | 6 |
| Threshold source | 2023 validation metadata |

### 10.2 Six-model classification results

The following results use the validation-selected decision thresholds.

| Model | Accuracy | Precision | Recall | F1 |
|---|---:|---:|---:|---:|
| kNN | 0.9766 | 0.0271 | 0.1366 | 0.0453 |
| Decision Tree | 0.9942 | 0.0141 | 0.0062 | 0.0086 |
| Random Forest | 0.9835 | 0.0376 | 0.1242 | 0.0577 |
| Gradient Boosting | 0.9835 | 0.0287 | 0.0932 | 0.0439 |
| AdaBoost | 0.9770 | 0.0324 | 0.1615 | 0.0540 |
| MLP | 0.9926 | 0.0476 | 0.0435 | 0.0455 |

### 10.3 Confusion-matrix counts

| Model | TP | FP | FN | TN |
|---|---:|---:|---:|---:|
| kNN | 22 | 789 | 139 | 38,679 |
| Decision Tree | 1 | 70 | 160 | 39,398 |
| Random Forest | 20 | 512 | 141 | 38,956 |
| Gradient Boosting | 15 | 508 | 146 | 38,960 |
| AdaBoost | 26 | 776 | 135 | 38,692 |
| MLP | 7 | 140 | 154 | 39,328 |

### 10.4 Ranking metrics

Average Precision and ROC-AUC are calculated from the model scores rather than the binary threshold decisions.

| Model | Average Precision | ROC-AUC | Validation Threshold |
|---|---:|---:|---:|
| kNN | 0.0252 | 0.7322 | 0.0411 |
| Decision Tree | 0.0133 | 0.6887 | 0.9117 |
| Random Forest | 0.0188 | 0.8093 | 0.6946 |
| Gradient Boosting | 0.0209 | 0.8174 | 0.7509 |
| AdaBoost | 0.0178 | 0.7906 | 0.5684 |
| MLP | 0.0253 | 0.7653 | 0.9098 |

### 10.5 Key observations

- **Best F1:** Random Forest, 0.0577.
- **Best precision:** MLP, 0.0476.
- **Best recall:** AdaBoost, 0.1615.
- **Best Average Precision:** MLP, 0.0253.
- **Best ROC-AUC:** Gradient Boosting, 0.8174.

The results demonstrate that model performance depends on the evaluation metric. No classifier performs strongly across all metrics.

The low precision values also indicate a substantial false-positive burden. High accuracy should not be interpreted as strong KEV identification because the positive class is rare.

### 10.6 Historical evaluation artifacts

The six-model evaluation produces the following files:

- `src/evaluate_six_models.py`
- `reports/test_results_six_models.csv`
- `reports/test_ranking_six_models.csv`
- `reports/classification_reports_six_models.txt`
- `reports/test_evaluation_six_models.json`
- `data/processed/test_scores_six_models.npz`
- `reports/figures/day3_six_model_comparison.png`

The interactive Model Comparison page presents both the 2023 validation comparison and the 2024 historical test evaluation.

### 10.7 Interpretation and scope

The six-model comparison uses thresholds selected from 2023 validation data. The 2024 results are historical evaluation results and do not represent an untouched prospective test.

The 2025-and-later period remains reserved because its KEV labels are still maturing.

These results are intended for academic analysis and should not be interpreted as real-time exploit detection, proof of exploitation, or operational security recommendations.
## 11. Validation Monitoring

CyberShield includes a validation-only monitoring artifact for examining classifier score distributions and decision-threshold behavior.

### 11.1 Artifact files

- `data/processed/validation_scores.npz`
- `reports/validation_monitoring_metadata.json`
- `src/generate_validation_scores.py`

### 11.2 Recorded artifact contents

The validation score artifact contains:

| Field | Description |
|---|---|
| `y_true` | Validation target labels |
| `cve_ids` | Corresponding CVE identifiers |
| `model_names` | Six classifier names |
| `scores` | Classifier scores for validation records |

Recorded dimensions:

- Validation records: 28,815
- Positive labels: 166
- Negative labels: 28,649
- Models: 6
- Score matrix: 28,815 × 6
- Transformed feature count: 162

### 11.3 Monitoring safeguards

The metadata explicitly records:

- Validation year: 2023
- `test_set_used`: false
- `test_year_loaded`: false
- Model selection criterion: Validation Average Precision
- Threshold selection criterion: Best validation F1 threshold

The monitoring page provides validation diagnostics and interactive threshold analysis. It is not a live production monitoring feed and should not be represented as continuous monitoring of deployed models.

The score-generation script also protects existing artifacts against accidental overwriting.

---

## 12. Clustering

Clustering explores structure in the vulnerability feature space without using the KEV target as an input feature. The target may be used afterward to profile cluster composition.

### 12.1 K-Means

Recorded configuration and results:

| Measure | Value |
|---|---:|
| Training sample | 20,000 rows |
| Publication period | 2016–2022 |
| Random seed | 42 |
| Transformed features | 162 |
| Number of clusters | 4 |
| Inertia | 106,423.91067 |
| Silhouette score | 0.1987494 |
| Adjusted Rand Index | -0.001766 |
| Normalized Mutual Information | 0.0031087 |
| PCA 2D explained variance | 0.4471236 |

The saved model is:

`models/kmeans_k4.joblib`

The model can assign transformed rows to the nearest saved centroid.

### 12.2 DBSCAN

Recorded configuration and results:

| Measure | Value |
|---|---:|
| Epsilon | 1.636 |
| Minimum samples | 50 |
| Clusters | 10 |
| Core points | 14,000 |
| Noise points | 3,160 |
| Noise share | 15.8% |
| Adjusted Rand Index | -0.004200 |
| Normalized Mutual Information | 0.002621 |

The saved result is:

`models/dbscan_result.npz`

DBSCAN is implemented as a batch clustering analysis. Its saved output contains cluster labels and core-sample indices; it is not a general-purpose prediction model for assigning arbitrary new records.

### 12.3 Interpretation

The recorded ARI and NMI values are close to zero. The clustering results therefore provide limited evidence that these unsupervised clusters align with the KEV target.

Clusters describe similarity in the selected feature space. They do not establish exploitability or security risk.

### 12.4 Clustering reports and figures

- `reports/kmeans_clusters.csv`
- `reports/kmeans_elbow.csv`
- `reports/dbscan_clusters.csv`
- `reports/dbscan_grid.csv`
- `reports/figures/day3_kmeans_elbow.png`
- `reports/figures/day3_kmeans_pca.png`
- `reports/figures/day3_dbscan_kdistance.png`
- `reports/figures/day3_dbscan_pca.png`

---

## 13. Interactive Application

The primary application uses a **Next.js frontend** and a **FastAPI backend**.

### 13.1 Frontend modules

The frontend contains ten principal pages:

| Page | Purpose |
|---|---|
| Dashboard | Project overview and key indicators |
| Data Insights | Statistical exploration of vulnerability data |
| Intelligence Timeline | Vulnerability and KEV timeline analysis |
| ML Prediction | Interactive classifier-based estimates |
| Model Comparison | Comparison of the six classifiers |
| Model Evaluation | Recorded evaluation results |
| Model Monitoring | Validation score and threshold diagnostics |
| Clustering Lab | K-Means and DBSCAN analysis |
| Vendor Intelligence | Vendor and product intelligence |
| Vulnerability Explorer | Search, filter, and inspect CVE records |

### 13.2 Backend

The FastAPI backend provides dataset access, dashboard statistics, vulnerability queries, vendor intelligence, and model predictions.

The API loads the processed datasets and saved preprocessing and classifier artifacts.

### 13.3 Prediction interpretation

The prediction module accepts selected vulnerability characteristics and applies the saved preprocessing pipeline and selected classifier.

The response includes a probability estimate, the selected model's decision threshold, and the resulting classification.

Predictions are research estimates based on the available dataset and model. They should not be treated as proof that a vulnerability is exploited or safe.

---

## 14. Technology Stack

### Data science and machine learning

- Python
- pandas
- NumPy
- SciPy
- scikit-learn
- Matplotlib
- Seaborn
- PyArrow

### Backend

- FastAPI
- Uvicorn

### Frontend

- Next.js
- React
- TypeScript
- Tailwind CSS
- Recharts
- Framer Motion
- Lucide React
- Three.js
- React Three Fiber
- React Three Drei

### Data and artifacts

- Parquet datasets
- Joblib model artifacts
- NumPy NPZ files
- JSON metadata
- CSV reports

---

## 15. Project Structure

The principal project structure is:

```text
CyberShield-Intelligence/
├── api.py
├── app.py
├── requirements.txt
├── README.md
├── data/
│   ├── raw/
│   ├── interim/
│   ├── processed/
│   │   ├── model_dataset.parquet
│   │   ├── nvd_kev_dataset.parquet
│   │   └── validation_scores.npz
│   └── metadata/
├── models/
│   ├── preprocessor.joblib
│   ├── knn.joblib
│   ├── decision_tree.joblib
│   ├── random_forest.joblib
│   ├── gradient_boosting.joblib
│   ├── adaboost.joblib
│   ├── mlp.joblib
│   ├── kmeans_k4.joblib
│   ├── dbscan_result.npz
│   └── model_manifest.json
├── reports/
│   ├── figures/
│   ├── model_comparison_validation.csv
│   ├── model_benchmark_validation.csv
│   ├── test_results.csv
│   └── validation_monitoring_metadata.json
├── src/
│   ├── compare_validation_models.py
│   └── generate_validation_scores.py
├── notebooks/
├── tests/
├── docs/
└── frontend/
    ├── package.json
    ├── src/
    │   ├── app/
    │   │   ├── api/
    │   │   ├── dashboard/
    │   │   ├── data-insights/
    │   │   ├── intelligence-timeline/
    │   │   ├── ml-prediction/
    │   │   ├── model-comparison/
    │   │   ├── model-evaluation/
    │   │   ├── model-monitoring/
    │   │   ├── clustering-lab/
    │   │   ├── vendor-intelligence/
    │   │   └── vulnerability-explorer/
    │   └── components/
    └── ...
```

Some generated, intermediate, or large data files may be omitted from version control depending on repository configuration. The tree above highlights principal components rather than every repository file.

**Dataset availability:** `model_dataset.parquet` is tracked in Git. `nvd_kev_dataset.parquet` is generated locally and excluded by `.gitignore`. `validation_scores.npz` is tracked in Git and is included as the validation-only monitoring artifact.

---

**Additional six-model historical evaluation files:**
- `src/evaluate_six_models.py` — generates the 2024 historical test evaluation.
- `reports/test_evaluation_six_models.json` — structured evaluation results.
- `reports/test_ranking_six_models.csv` — model ranking.
- `reports/test_results_six_models.csv` — per-model evaluation metrics.

The generated `data/processed/test_scores_six_models.npz` file is kept locally and excluded from Git by `.gitignore`.
## 16. Installation

### 16.1 Clone the repository

```powershell
git clone https://github.com/Muhammad-Adeel-Azhar/CyberShield-Intelligence.git
cd CyberShield-Intelligence
```

### 16.2 Create a Python virtual environment

Windows PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

If PowerShell blocks activation, use the Python executable inside `.venv` directly or follow your institution's approved PowerShell policy.

### 16.3 Install Python dependencies

```powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### 16.4 Install frontend dependencies

```powershell
cd frontend
npm install
```

Return to the repository root when needed:

```powershell
cd ..
```

### 16.5 Environment compatibility

The recorded development environment includes:

| Package | Recorded version |
|---|---:|
| Python | 3.15.2 |
| scikit-learn | 1.9.1 |
| NumPy | 2.5.5 |
| pandas | 3.1.1 |
| SciPy | 1.18.1 |
| FastAPI | 0.165.0 |
| Uvicorn | 0.54.0 |

Serialized scikit-learn models may require compatible package versions. The model manifest should be consulted when reproducing the saved artifacts.

---

## 17. Running the Application

Run the backend and frontend in separate terminal windows.

### 17.1 Start the FastAPI backend

From the project root, with the Python virtual environment activated:

```powershell
uvicorn api:app --reload --host 127.0.0.1 --port 8000
```

The backend is available at:

`http://127.0.0.1:8000`

FastAPI interactive documentation:

`http://127.0.0.1:8000/docs`

### 17.2 Start the Next.js frontend

Open a second terminal:

```powershell
cd frontend
npm run dev
```

The frontend is available at:

`http://localhost:3000`

Keep both services running while using the application.

### 17.3 Production build

From the frontend directory:

```powershell
npm run build
```

To run the built frontend:

```powershell
npm run start
```

The backend must also be running for features that require API access.

---

## 18. API Reference

The FastAPI backend exposes the following principal endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Backend health check |
| GET | `/api/dashboard/overview` | Dashboard statistics and trends |
| GET | `/api/vendors/overview` | Vendor and product intelligence |
| GET | `/api/vulnerabilities` | Search and filter vulnerability records |
| GET | `/api/vulnerabilities/{cve_id}` | Retrieve a CVE record |
| GET | `/api/prediction/options` | Retrieve prediction model options |
| POST | `/api/prediction/predict` | Generate a model-based estimate |

Interactive endpoint documentation is available at:

`http://127.0.0.1:8000/docs`

---

## 19. Testing and Build Verification

The repository includes automated tests in the `tests/` directory.

Run the test suite from the project root:

```powershell
pytest
```

A previously recorded project test run reported:

```text
32 passed
```

The recorded run completed in 13.60 seconds. This is a historical result; run the tests again after modifying code, dependencies, data-loading logic, or model artifacts.

The Next.js production build can be checked from the frontend directory:

```powershell
npm run build
```

A previously recorded build completed compilation, TypeScript checks, and static page generation successfully. Re-run it after frontend changes.

---

## 20. Limitations

- **Snapshot labels:** `is_kev` represents membership in a dated KEV catalog snapshot, not a complete record of every vulnerability ever exploited.
- **Label maturity:** Recent vulnerabilities labelled `0` may be added to KEV in a later catalog update.
- **Class imbalance:** Fewer than 0.5% of records in the model dataset are KEV positives. Accuracy can therefore look high even when a model misses positive records.
- **Low precision:** The recorded tuned-threshold test results produce many false-positive flags relative to true positives.
- **Temporal and metadata effects:** NVD records can be updated after initial publication. Results are based on the collected metadata snapshot and should not be interpreted as a live prospective forecast.
- **Historical test access:** The 2024 test set has been accessed in recorded historical comparisons. Its use must be described accurately.
- **Validation monitoring scope:** The monitoring artifact is based on 2023 validation scores. It is not a live production monitoring feed.
- **Clustering interpretation:** Clusters describe similarity in the selected feature space; they do not establish exploitability or security risk.
- **DBSCAN inference:** The saved DBSCAN output is a batch clustering result and does not provide native prediction for arbitrary new records.
- **Environment compatibility:** Serialized scikit-learn models may require compatible package versions.
- **Research prototype:** The application is intended for academic research and exploration, not operational security decisions.

---

## 21. Future Improvements

- Evaluate additional models using carefully controlled time-aware validation.
- Improve minority-class detection while measuring the false-positive burden.
- Re-evaluate labels after a defined KEV maturity window.
- Introduce periodic evaluation using appropriately matured future snapshots.
- Improve explanations for individual predictions and cluster characteristics.
- Add reproducible environment locking and automated data-refresh checks.
- Expand automated integration and API tests.
- Prepare a deployment guide and final application documentation.

---

## 22. Team Contributions


| Team member | Contribution |
|---|---|
| Member 1 — Muhammad Adeel Azhar | Data collection, dataset integration, cleaning, and validation |
| Member 2 — Mueez ul Hassan Bukhari | EDA, feature engineering, classification models, and evaluation |
| Member 3 — Muhammad Noor Sheriyar | Clustering, dashboard development, integration, and testing |
| All members | Project planning, review, documentation, presentation, and viva preparation |



## 23. References

1. National Vulnerability Database (NVD): https://nvd.nist.gov/
2. NVD API documentation: https://nvd.nist.gov/developers/vulnerabilities
3. CISA Known Exploited Vulnerabilities Catalog: https://www.cisa.gov/known-exploited-vulnerabilities-catalog
4. CISA KEV JSON feed: https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json
5. scikit-learn documentation: https://scikit-learn.org/stable/
6. FastAPI documentation: https://fastapi.tiangolo.com/
7. Next.js documentation: https://nextjs.org/docs
8. React documentation: https://react.dev/
9. Tailwind CSS documentation: https://tailwindcss.com/docs
10. Recharts documentation: https://recharts.org/

---

**CyberShield Intelligence · Academic research prototype · NVD and CISA KEV data**
