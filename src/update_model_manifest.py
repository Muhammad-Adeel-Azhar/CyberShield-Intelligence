
"""Safely update the saved-model inventory without training or evaluating models.

This script reads existing artifact files and tuning metadata only.
It does not load datasets, test scores, or test-evaluation results.
"""
import hashlib
import json
import platform
from datetime import datetime, timezone
from pathlib import Path

import numpy
import pandas
import scipy
import sklearn


ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "models"
METADATA = ROOT / "data" / "metadata"
MANIFEST = MODELS / "model_manifest.json"
BACKUP = MODELS / "model_manifest_before_inventory_update.json"


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for block in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def read_json(name: str) -> dict:
    return json.loads((METADATA / name).read_text(encoding="utf-8"))


def artifact(filename: str, description: str, usage: str) -> dict:
    path = MODELS / filename
    if not path.is_file():
        raise FileNotFoundError(f"Required artifact is missing: {path}")

    return {
        "file": filename,
        "what": description,
        "how_to_use": usage,
        "size_mb": round(path.stat().st_size / 1_000_000, 4),
        "sha256": sha256(path),
    }


def main() -> None:
    if not BACKUP.is_file():
        raise FileNotFoundError(
            "Backup manifest not found. Refusing to update without a backup."
        )

    old_manifest = json.loads(BACKUP.read_text(encoding="utf-8"))

    # Preserve historical checks exactly. In particular, do not hide the
    # earlier verification that used 2024 test rows.
    historical_checks = old_manifest.get("checks", [])

    rf = read_json("random_forest_tuning.json")["selected"]
    gb = read_json("gradient_boosting_tuning.json")["selected"]
    ada = read_json("adaboost_tuning.json")["selected"]
    mlp = read_json("mlp_tuning.json")

    files = [
        artifact(
            "decision_tree.joblib",
            "Decision Tree (tuned)",
            "predict_proba(X)[:, 1] on the 162 preprocessed columns.",
        ),
        artifact(
            "knn.joblib",
            "kNN (tuned, stores the training rows)",
            "predict_proba(X)[:, 1] on the 162 preprocessed columns.",
        ),
        artifact(
            "random_forest.joblib",
            "Random Forest (tuned; validation AP selected)",
            "predict_proba(X)[:, 1]. Selected configuration: "
            f"{json.dumps(rf, sort_keys=True)}",
        ),
        artifact(
            "gradient_boosting.joblib",
            "Gradient Boosting (tuned; validation AP selected)",
            "predict_proba(X)[:, 1]. Selected configuration: "
            f"{json.dumps(gb, sort_keys=True)}",
        ),
        artifact(
            "adaboost.joblib",
            "AdaBoost (tuned; validation AP selected)",
            "predict_proba(X)[:, 1]. Selected configuration: "
            f"{json.dumps(ada, sort_keys=True)}",
        ),
        artifact(
            "mlp.joblib",
            "MLP classifier (saved model)",
            "predict_proba(X)[:, 1]. Recorded training configuration and "
            f"validation metrics: {json.dumps(mlp, sort_keys=True)}",
        ),
        artifact(
            "kmeans_k4.joblib",
            "K-Means, k=4 (training sample)",
            "predict(X) assigns preprocessed rows to saved centroids.",
        ),
        artifact(
            "dbscan_result.npz",
            "DBSCAN clustering result",
            "Load with numpy.load; contains CVE IDs, labels, and core indices.",
        ),
        artifact(
            "preprocessor.joblib",
            "Preprocessing pipeline (Day 2)",
            "transform the required numeric and categorical input columns.",
        ),
        artifact(
            "feature_names.json",
            "Ordered model feature names",
            "Defines the 162 transformed model input features.",
        ),
    ]

    manifest = {
        "built_at_utc": datetime.now(timezone.utc).isoformat(),
        "purpose": "Inventory and checksum update only; no model training or evaluation.",
        "versions": {
            "python": platform.python_version(),
            "scikit_learn": sklearn.__version__,
            "numpy": numpy.__version__,
            "pandas": pandas.__version__,
            "scipy": scipy.__version__,
        },
        "note": (
            "Load models with compatible library versions. Classifier inputs "
            "are the 162 transformed features produced by preprocessor.joblib. "
            "See the individual tuning metadata files for model-selection details."
        ),
        "data_protocol": {
            "training_period": "2016-2022",
            "validation_period": "2023",
            "test_period": "2024",
            "model_selection_rule": "Validation average precision",
            "threshold_selection_rule": "Best F1 on validation data",
            "2025_onward": "Reserved because KEV labels are still maturing.",
            "current_update_test_data_accessed": False,
            "historical_test_data_access": (
                "The previous manifest records Decision Tree score comparison "
                "and kNN score/decision comparison on 2024 test rows. These "
                "historical checks are retained below. Do not describe the "
                "2024 test set as never accessed."
            ),
        },
        "files": files,
        "historical_checks_preserved": historical_checks,
        "checks_scope_note": (
            "Historical checks are retained as recorded in the previous "
            "manifest. They are not newly performed by this inventory script."
        ),
    }

    temporary = MANIFEST.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    temporary.replace(MANIFEST)

    print("Updated model manifest successfully.")
    print(f"Artifacts inventoried: {len(files)}")
    for item in files:
        print(
            f"{item['file']:<28} "
            f"{item['size_mb']:>9.4f} MB  "
            f"{item['sha256']}"
        )

    print("\nNo datasets or test-score files were loaded.")
    print("No models were trained or evaluated.")
    print(f"Manifest: {MANIFEST}")


if __name__ == "__main__":
    main()
