
"""Six-model 2024 historical test comparison.

Thresholds are loaded exclusively from the 2023 validation metadata.
The 2024 test set was accessed in an earlier two-model evaluation.
This is a subsequent historical comparison, not an untouched test.
"""
import json
from pathlib import Path

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.neighbors import NearestNeighbors

from src.load_data import load_splits
from src.train_knn import K_VALUES, vote_probability

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "models"
PROCESSED = ROOT / "data" / "processed"
REPORTS = ROOT / "reports"
FIGURES = REPORTS / "figures"

MODEL_FILES = {
    "Decision Tree": "decision_tree.joblib",
    "Random Forest": "random_forest.joblib",
    "Gradient Boosting": "gradient_boosting.joblib",
    "AdaBoost": "adaboost.joblib",
    "MLP": "mlp.joblib",
}

MODEL_ORDER = [
    "kNN", "Decision Tree", "Random Forest",
    "Gradient Boosting", "AdaBoost", "MLP",
]


def main():
    # Load validation-only thresholds.
    metadata_path = REPORTS / "validation_monitoring_metadata.json"
    metadata = json.loads(metadata_path.read_text(encoding="utf-8"))

    assert metadata["validation_year"] == 2023
    assert metadata["test_set_used"] is False
    assert metadata["test_year_loaded"] is False

    thresholds = metadata["thresholds"]
    assert all(name in thresholds for name in MODEL_ORDER)

    # Load temporal splits.
    splits, _ = load_splits()
    X_train, y_train, _ = splits["train"]
    X_test, y_test, test_ids = splits["test"]

    y_test = np.asarray(y_test).astype(int)
    X_test_dense = X_test.toarray().astype(np.float32)

    print(f"2024 records: {len(y_test):,}")
    print(f"KEV records: {int(y_test.sum()):,}")
    print("Threshold source: 2023 validation metadata")
    print("Historical test access: acknowledged")

    probabilities = {}
    default_predictions = {}

    # kNN: reproduce the original custom distance-weighted method.
    knn_path = MODELS / "knn.joblib"
    knn_model = joblib.load(knn_path)

    X_train_dense = X_train.toarray()
    nn = NearestNeighbors(
        n_neighbors=max(K_VALUES),
        algorithm="brute",
        metric="euclidean",
        n_jobs=-1,
    ).fit(X_train_dense)

    distances, indices = nn.kneighbors(X_test_dense)
    k = 101
    probabilities["kNN"] = vote_probability(
        np.asarray(y_train)[indices],
        distances,
        k,
        "distance",
    )
    default_predictions["kNN"] = probabilities["kNN"] > 0.5

    # Remaining five classifiers use their saved fitted models.
    for name, filename in MODEL_FILES.items():
        model = joblib.load(MODELS / filename)

        if not hasattr(model, "classes_"):
            raise RuntimeError(f"{filename} is not a fitted model.")

        if X_test_dense.shape[1] != model.n_features_in_:
            raise RuntimeError(f"Feature count mismatch: {filename}")

        classes = list(model.classes_)
        positive_index = classes.index(1)

        probabilities[name] = model.predict_proba(
            X_test_dense
        )[:, positive_index]

        default_predictions[name] = model.predict(
            X_test_dense
        ).astype(int)

    # Validate scores and construct comparison results.
    results = []
    reports = []

    for name in MODEL_ORDER:
        scores = np.asarray(probabilities[name], dtype=float)

        if len(scores) != len(y_test) or not np.isfinite(scores).all():
            raise RuntimeError(f"Invalid prediction scores: {name}")

        tuned = scores >= float(thresholds[name])
        default = np.asarray(default_predictions[name]).astype(int)

        for rule, prediction in (
            ("Default prediction", default),
            ("2023 validation-tuned threshold", tuned),
        ):
            results.append({
                "model": name,
                "decision_rule": rule,
                "threshold": (
                    float(thresholds[name])
                    if rule != "Default prediction"
                    else None
                ),
                "accuracy": accuracy_score(y_test, prediction),
                "precision": precision_score(
                    y_test, prediction, zero_division=0
                ),
                "recall": recall_score(
                    y_test, prediction, zero_division=0
                ),
                "f1": f1_score(
                    y_test, prediction, zero_division=0
                ),
                "tp": int(((y_test == 1) & (prediction == 1)).sum()),
                "fp": int(((y_test == 0) & (prediction == 1)).sum()),
                "fn": int(((y_test == 1) & (prediction == 0)).sum()),
                "tn": int(((y_test == 0) & (prediction == 0)).sum()),
                "flagged": int(prediction.sum()),
            })

            reports.append(
                f"=== {name} | {rule} ===\n"
                + classification_report(
                    y_test,
                    prediction,
                    target_names=["not KEV", "KEV"],
                    digits=4,
                    zero_division=0,
                )
            )

    # Threshold-free ranking metrics.
    ranking = []
    for name in MODEL_ORDER:
        ranking.append({
            "model": name,
            "average_precision": average_precision_score(
                y_test, probabilities[name]
            ),
            "roc_auc": roc_auc_score(
                y_test, probabilities[name]
            ),
            "validation_threshold": float(thresholds[name]),
        })

    results_df = pd.DataFrame(results)
    ranking_df = pd.DataFrame(ranking)

    # Save separate six-model outputs; preserve historical two-model files.
    REPORTS.mkdir(exist_ok=True)
    PROCESSED.mkdir(exist_ok=True)
    FIGURES.mkdir(exist_ok=True)

    results_df.to_csv(
        REPORTS / "test_results_six_models.csv", index=False
    )
    ranking_df.to_csv(
        REPORTS / "test_ranking_six_models.csv", index=False
    )
    (REPORTS / "classification_reports_six_models.txt").write_text(
        "\n".join(reports), encoding="utf-8"
    )

    np.savez_compressed(
        PROCESSED / "test_scores_six_models.npz",
        cve_id=np.asarray(test_ids).astype(str),
        y_true=y_test,
        **{
            "p_" + name.lower().replace(" ", "_"): probabilities[name]
            for name in MODEL_ORDER
        },
    )

    # Comparison chart: tuned F1 and average precision.
    fig, axes = plt.subplots(1, 2, figsize=(14, 5))

    tuned_df = results_df[
        results_df["decision_rule"] ==
        "2023 validation-tuned threshold"
    ]

    axes[0].bar(tuned_df["model"], tuned_df["f1"])
    axes[0].set_title("2024 test F1 — validation thresholds")
    axes[0].set_ylabel("F1-score")
    axes[0].tick_params(axis="x", rotation=35)

    axes[1].bar(
        ranking_df["model"],
        ranking_df["average_precision"],
    )
    axes[1].set_title("2024 test average precision")
    axes[1].set_ylabel("Average precision")
    axes[1].tick_params(axis="x", rotation=35)

    fig.tight_layout()
    fig.savefig(
        FIGURES / "day3_six_model_comparison.png",
        dpi=160,
    )
    plt.close(fig)

    # Save evaluation metadata.
    info = {
        "evaluation_type": "subsequent_historical_six_model_comparison",
        "test_year": 2024,
        "test_rows": len(y_test),
        "test_kev": int(y_test.sum()),
        "historical_test_access_acknowledged": True,
        "threshold_source": str(metadata_path.relative_to(ROOT)),
        "threshold_selection_year": 2023,
        "models": MODEL_ORDER,
        "thresholds": {
            name: float(thresholds[name]) for name in MODEL_ORDER
        },
        "ranking": ranking,
    }

    (REPORTS / "test_evaluation_six_models.json").write_text(
        json.dumps(info, indent=2),
        encoding="utf-8",
    )

    print("\n=== SIX-MODEL VALIDATION-THRESHOLD COMPARISON ===")
    print(
        tuned_df[
            ["model", "accuracy", "precision", "recall", "f1",
             "tp", "fp", "fn", "tn"]
        ].to_string(index=False, float_format=lambda x: f"{x:.4f}")
    )

    print("\n=== RANKING METRICS ===")
    print(
        ranking_df.to_string(
            index=False, float_format=lambda x: f"{x:.4f}"
        )
    )

    print("\nSix-model reports and figures saved successfully.")


if __name__ == "__main__":
    main()
