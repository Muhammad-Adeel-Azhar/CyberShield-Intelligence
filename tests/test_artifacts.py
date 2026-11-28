"""Integration tests against the real project files (dataset, saved models and reports).

Expected values are read from preprocessing_summary.json and the saved reports, not typed in here.
"""
import json
import re
from functools import lru_cache
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from cybershield_core import (
    CATEGORICAL,
    MODEL_INPUTS,
    make_input_frame,
    manifest_threshold,
    normalize_cwe,
    positive_class_scores,
    to_dense_float32,
)

ROOT = Path(__file__).resolve().parents[1]
REQUIRED_FILES = [
    "model_dataset.parquet", "preprocessing_summary.json",
    "models/preprocessor.joblib", "models/knn.joblib", "models/decision_tree.joblib",
    "models/kmeans_k4.joblib", "models/dbscan_result.npz", "models/model_manifest.json",
    "reports/test_results.csv", "reports/kmeans_clusters.csv",
    "reports/dbscan_clusters.csv", "reports/kmeans_elbow.csv",
] + [f"reports/figures/{name}.png" for name in [
    "day2_01_cvss_distribution", "day2_02_severity_boxplot", "day2_03_attack_vector",
    "day2_04_correlation_heatmap", "day2_05_publication_trends", "day2_06_feature_scatter",
    "day3_kmeans_pca", "day3_dbscan_pca", "day3_dbscan_kdistance",
    "day3_confusion_knn", "day3_confusion_tree", "day3_tree_feature_importance",
]]


@lru_cache(maxsize=None)
def dataset():
    return pd.read_parquet(ROOT / "model_dataset.parquet")


@lru_cache(maxsize=None)
def artifacts():
    return {
        "preprocessor": joblib.load(ROOT / "models" / "preprocessor.joblib"),
        "knn": joblib.load(ROOT / "models" / "knn.joblib"),
        "tree": joblib.load(ROOT / "models" / "decision_tree.joblib"),
        "kmeans": joblib.load(ROOT / "models" / "kmeans_k4.joblib"),
        "manifest": json.loads((ROOT / "models" / "model_manifest.json").read_text(encoding="utf-8")),
        "summary": json.loads((ROOT / "preprocessing_summary.json").read_text(encoding="utf-8")),
    }


def valid_values(**changes):
    values = {
        "cvss_base_score": 7.5, "desc_words": 50, "desc_chars": 350, "published_year": 2024,
        "attack_vector": "NETWORK", "attack_complexity": "LOW", "privileges_required": "NONE",
        "user_interaction": "NONE", "scope": "UNCHANGED", "confidentiality_impact": "HIGH",
        "integrity_impact": "HIGH", "availability_impact": "HIGH", "cwe_category": "CWE-79",
    }
    values.update(changes)
    return values


def scores_for(values):
    """Run one input through the saved preprocessor and both models, exactly as the app does."""
    a = artifacts()
    transformed = a["preprocessor"].transform(make_input_frame(values)[MODEL_INPUTS])
    knn_score = float(positive_class_scores(a["knn"], transformed)[0])
    tree_score = float(positive_class_scores(a["tree"], to_dense_float32(transformed))[0])
    return knn_score, tree_score


def summary_set(prefix):
    for item in artifacts()["summary"]["set_sizes"]:
        if item["set"].startswith(prefix):
            return item
    raise AssertionError(f"No set starting with {prefix!r} in preprocessing_summary.json")


# ---------- files ----------
def test_all_required_files_exist():
    missing = [name for name in REQUIRED_FILES if not (ROOT / name).exists()]
    assert not missing, "Missing files: " + ", ".join(missing)


# ---------- dataset ----------
def test_dataset_has_required_columns_and_valid_values():
    df = dataset()
    assert set(["cve_id", "is_kev"] + MODEL_INPUTS) <= set(df.columns)
    assert set(pd.to_numeric(df["is_kev"]).unique()) <= {0, 1}
    assert df["cve_id"].is_unique
    assert df["cve_id"].astype(str).str.fullmatch(r"CVE-\d{4}-\d{4,}").all()
    assert df["published_year"].notna().all()


def test_dataset_matches_preprocessing_summary():
    df = dataset()
    summary = artifacts()["summary"]
    kev = pd.to_numeric(df["is_kev"])
    assert len(df) == sum(item["rows"] for item in summary["set_sizes"])
    assert int(kev.sum()) == sum(item["kev"] for item in summary["set_sizes"])

    split = summary["split"]
    train = df["published_year"].between(split["train_years"][0], split["train_years"][1])
    validation = df["published_year"] == split["validation_year"]
    test = df["published_year"] == split["test_year"]
    held_out = df["published_year"] > split["test_year"]
    for mask, prefix in [(train, "train"), (validation, "validation"), (test, "test"), (held_out, "held out")]:
        expected = summary_set(prefix)
        assert int(mask.sum()) == expected["rows"], prefix
        assert int(kev[mask].sum()) == expected["kev"], prefix


# ---------- models ----------
def test_manifest_thresholds_are_valid_probabilities():
    manifest = artifacts()["manifest"]
    for filename in ["knn.joblib", "decision_tree.joblib"]:
        threshold = manifest_threshold(manifest, filename)
        assert 0.0 < threshold < 1.0, filename


def test_both_classifiers_have_expected_class_order():
    a = artifacts()
    assert list(a["knn"].classes_) == [0, 1]
    assert list(a["tree"].classes_) == [0, 1]


def test_preprocessor_output_width_matches_summary():
    transformed = artifacts()["preprocessor"].transform(make_input_frame(valid_values())[MODEL_INPUTS])
    assert transformed.shape == (1, artifacts()["summary"]["output_columns"])


def test_scores_on_real_records_are_valid_probabilities():
    a = artifacts()
    sample = dataset().sample(200, random_state=0)
    transformed = a["preprocessor"].transform(sample[MODEL_INPUTS])
    knn_scores = positive_class_scores(a["knn"], transformed)
    tree_scores = positive_class_scores(a["tree"], to_dense_float32(transformed))
    for scores in (knn_scores, tree_scores):
        assert scores.shape == (200,)
        assert np.isfinite(scores).all()
        assert ((scores >= 0) & (scores <= 1)).all()


def test_unseen_categorical_values_do_not_crash():
    values = valid_values(cwe_category="CWE-99999999", attack_vector="UNSEEN_VALUE", scope="UNSEEN_VALUE")
    knn_score, tree_score = scores_for(values)
    assert np.isfinite([knn_score, tree_score]).all()


def test_empty_cwe_is_handled_as_missing_category():
    knn_score, tree_score = scores_for(valid_values(cwe_category=normalize_cwe("")))
    assert np.isfinite([knn_score, tree_score]).all()


def test_cwe_spelling_does_not_change_scores():
    reference = scores_for(valid_values(cwe_category="CWE-79"))
    for text in ["cwe-79", " CWE 79 ", "79", "CWE-079"]:
        assert scores_for(valid_values(cwe_category=normalize_cwe(text))) == reference, text


def test_predictions_are_deterministic():
    assert scores_for(valid_values()) == scores_for(valid_values())


def test_extreme_but_valid_inputs_give_finite_scores():
    for changes in [{"cvss_base_score": 0.0}, {"cvss_base_score": 10.0},
                    {"desc_words": 0, "desc_chars": 0}, {"desc_words": 10000, "desc_chars": 100000}]:
        assert np.isfinite(scores_for(valid_values(**changes))).all(), changes


def test_kmeans_assigns_valid_clusters():
    a = artifacts()
    sample = dataset().sample(100, random_state=1)
    labels = a["kmeans"].predict(a["preprocessor"].transform(sample[MODEL_INPUTS]))
    assert set(labels) <= set(range(a["kmeans"].n_clusters))


# ---------- saved reports are internally consistent (no invented results) ----------
def test_classification_report_matches_test_set_and_recomputes():
    results = pd.read_csv(ROOT / "reports" / "test_results.csv")
    test_set = summary_set("test")
    for row in results.itertuples():
        assert row.tp + row.fn == test_set["kev"], row
        assert row.tp + row.fp + row.fn + row.tn == test_set["rows"], row
        assert row.flagged == row.tp + row.fp, row
        precision = row.tp / (row.tp + row.fp) if (row.tp + row.fp) else 0.0
        recall = row.tp / (row.tp + row.fn)
        f1 = 2 * precision * recall / (precision + recall) if (precision + recall) else 0.0
        accuracy = (row.tp + row.tn) / test_set["rows"]
        for reported, recomputed in [(row.precision, precision), (row.recall, recall),
                                     (row.f1, f1), (row.accuracy, accuracy)]:
            assert abs(reported - recomputed) < 1e-6, (row.model, reported, recomputed)


def test_cluster_reports_are_consistent():
    kmeans_report = pd.read_csv(ROOT / "reports" / "kmeans_clusters.csv")
    dbscan_report = pd.read_csv(ROOT / "reports" / "dbscan_clusters.csv")
    assert len(kmeans_report) == artifacts()["kmeans"].n_clusters
    assert kmeans_report["rows"].sum() == dbscan_report["rows"].sum()
    assert kmeans_report["kev"].sum() == dbscan_report["kev"].sum()
    for report in (kmeans_report, dbscan_report):
        recomputed = report["kev"] / report["rows"] * 100
        assert (recomputed - report["kev_rate_pct"]).abs().max() < 0.001
