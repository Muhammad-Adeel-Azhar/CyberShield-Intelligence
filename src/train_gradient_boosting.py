
"""Gradient Boosting validation experiment for CyberShield Intelligence.

Training: 2016-2022
Validation: 2023
The 2024 test set is not used.
"""

import json
import time
from datetime import datetime, timezone
from itertools import product
from pathlib import Path

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import average_precision_score
from sklearn.utils.class_weight import compute_sample_weight

from src.load_data import load_splits
from src.train_knn import evaluate


ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "models"
REPORTS = ROOT / "reports"
FIGURES = REPORTS / "figures"
METADATA = ROOT / "data" / "metadata"

SEED = 42
N_ESTIMATORS = 80
DEPTHS = [2, 3]
LEARNING_RATES = [0.05, 0.1]
MIN_SAMPLES_LEAF = 50


def fit_one(depth, rate, X_train, y_train, X_val, y_val, weights):
    model = GradientBoostingClassifier(
        n_estimators=N_ESTIMATORS,
        learning_rate=rate,
        max_depth=depth,
        min_samples_leaf=MIN_SAMPLES_LEAF,
        max_features="sqrt",
        subsample=0.8,
        random_state=SEED,
    )

    start = time.perf_counter()
    model.fit(X_train, y_train, sample_weight=weights)
    train_seconds = time.perf_counter() - start

    p_val = model.predict_proba(X_val)[:, 1]
    p_train = model.predict_proba(X_train)[:, 1]

    result = {
        "max_depth": depth,
        "learning_rate": rate,
        "n_estimators": N_ESTIMATORS,
        "min_samples_leaf": MIN_SAMPLES_LEAF,
        "class_weighting": "balanced sample weights",
        "train_seconds": round(train_seconds, 2),
        "train_avg_precision": round(
            float(average_precision_score(y_train, p_train)), 5
        ),
        **evaluate(y_val, p_val),
    }

    return result, model


def main():
    for folder in [MODELS, REPORTS, FIGURES, METADATA]:
        folder.mkdir(parents=True, exist_ok=True)

    print("1. Loading training and validation data...")
    splits, _ = load_splits()

    X_train, y_train, _ = splits["train"]
    X_val, y_val, _ = splits["validation"]

    if hasattr(X_train, "tocsr"):
        X_train = X_train.tocsr()
    if hasattr(X_val, "tocsr"):
        X_val = X_val.tocsr()

    y_train = np.asarray(y_train)
    y_val = np.asarray(y_val)

    print(f"Training:   {X_train.shape}")
    print(f"Validation: {X_val.shape}")
    print(f"Training KEV:   {int(y_train.sum()):,}")
    print(f"Validation KEV: {int(y_val.sum()):,}")
    print("The 2024 test set is not used.")

    # Give greater weight to the rare KEV class.
    weights = compute_sample_weight("balanced", y_train)

    configurations = list(product(DEPTHS, LEARNING_RATES))
    results = []
    best_ap = -1.0
    best_model = None
    best_result = None

    print(f"\n2. Training {len(configurations)} configurations...")

    for number, (depth, rate) in enumerate(configurations, start=1):
        print(
            f"\nConfiguration {number}/{len(configurations)}: "
            f"depth={depth}, learning_rate={rate}"
        )

        result, model = fit_one(
            depth, rate, X_train, y_train, X_val, y_val, weights
        )
        results.append(result)

        print(
            f"Validation AP: {result['avg_precision']:.5f} | "
            f"Training AP: {result['train_avg_precision']:.5f} | "
            f"Time: {result['train_seconds']:.2f}s"
        )

        if result["avg_precision"] > best_ap:
            best_ap = result["avg_precision"]
            best_model = model
            best_result = result

    print("\n3. Saving validation results...")
    grid = pd.DataFrame(results).sort_values(
        "avg_precision", ascending=False
    )

    grid.to_csv(
        REPORTS / "gradient_boosting_validation_grid.csv",
        index=False
    )
    print(grid.to_string(index=False))

    print("\n4. Best configuration:")
    print(best_result)

    model_path = MODELS / "gradient_boosting.joblib"
    joblib.dump(best_model, model_path)

    metadata = {
        "built_at_utc": datetime.now(timezone.utc).isoformat(),
        "model": "GradientBoostingClassifier",
        "training_period": "2016-2022",
        "validation_period": "2023",
        "test_period": "2024",
        "test_set_used": False,
        "selection_rule": "highest validation average precision",
        "random_state": SEED,
        "n_estimators": N_ESTIMATORS,
        "class_weighting": "balanced sample weights",
        "grid": {
            "max_depth": DEPTHS,
            "learning_rate": LEARNING_RATES,
            "min_samples_leaf": MIN_SAMPLES_LEAF,
            "max_features": "sqrt",
            "subsample": 0.8,
        },
        "selected": best_result,
        "model_path": "models/gradient_boosting.joblib",
    }

    with open(
        METADATA / "gradient_boosting_tuning.json",
        "w",
        encoding="utf-8"
    ) as file:
        json.dump(metadata, file, indent=4)

    print("\n5. Creating validation plot...")
    fig, ax = plt.subplots(figsize=(8, 5))

    for rate in LEARNING_RATES:
        part = grid[grid["learning_rate"] == rate].sort_values(
            "max_depth"
        )
        ax.plot(
            part["max_depth"],
            part["avg_precision"],
            marker="o",
            label=f"learning_rate={rate}",
        )

    ax.axhline(
        y=float(y_val.mean()),
        color="grey",
        linestyle="--",
        label="No-skill baseline",
    )

    ax.set_title("Gradient Boosting — Validation Average Precision")
    ax.set_xlabel("Maximum tree depth")
    ax.set_ylabel("Average precision")
    ax.legend()
    ax.grid(alpha=0.3)

    fig.tight_layout()
    fig.savefig(
        FIGURES / "gradient_boosting_validation.png",
        dpi=150
    )
    plt.close(fig)

    print("\nCompleted successfully.")
    print(f"Model: {model_path}")
    print(
        f"Results: "
        f"{REPORTS / 'gradient_boosting_validation_grid.csv'}"
    )
    print(
        f"Metadata: "
        f"{METADATA / 'gradient_boosting_tuning.json'}"
    )


if __name__ == "__main__":
    main()
