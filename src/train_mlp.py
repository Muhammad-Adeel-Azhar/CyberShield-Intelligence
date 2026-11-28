
from pathlib import Path
import json
from pyexpat import model
import time

import joblib
import matplotlib.pyplot as plt
import pandas as pd
from sklearn.neural_network import MLPClassifier
from sklearn.utils.class_weight import compute_sample_weight

from src.train_knn import load_splits, evaluate


ROOT = Path(__file__).resolve().parents[1]
SEED = 42


def main():
    print("1. Loading training and validation data...")
    splits, _ = load_splits()

    X_train, y_train, _ = splits["train"]
    X_val, y_val, _ = splits["validation"]

    print("Training:", X_train.shape)
    print("Validation:", X_val.shape)
    print("Training KEV:", int(y_train.sum()))
    print("Validation KEV:", int(y_val.sum()))
    print("The 2024 test set is not used.")

    weights = compute_sample_weight("balanced", y_train)

    configurations = [
        {"hidden_layer_sizes": (64,), "alpha": 0.001},
        {"hidden_layer_sizes": (64,), "alpha": 0.01},
        {"hidden_layer_sizes": (64, 32), "alpha": 0.001},
        {"hidden_layer_sizes": (64, 32), "alpha": 0.01},
    ]

    results = []
    best_model = None
    best_ap = -1
    best_config = None

    print("\n2. Training 4 configurations...")

    for i, config in enumerate(configurations, start=1):
        print(f"\nConfiguration {i}/4: {config}")

        model = MLPClassifier(
            hidden_layer_sizes=config["hidden_layer_sizes"],
            activation="relu",
            solver="adam",
            alpha=config["alpha"],
            batch_size=256,
            learning_rate_init=0.001,
            max_iter=40,
            early_stopping=True,
            validation_fraction=0.1,
            n_iter_no_change=5,
            random_state=SEED,
            verbose=False,
        )

        start = time.perf_counter()
        model.fit(X_train, y_train, sample_weight=weights)
        elapsed = time.perf_counter() - start

        train_probs = model.predict_proba(X_train)[:, 1]
        val_probs = model.predict_proba(X_val)[:, 1]

        train_metrics = evaluate(y_train, train_probs)
        val_metrics = evaluate(y_val, val_probs)

        row = {
            **config,
            "train_seconds": round(elapsed, 2),
            "iterations": model.n_iter_,
            "train_avg_precision": train_metrics["avg_precision"],
            **val_metrics,
        }
        results.append(row)

        print(
            f"Validation AP: {val_metrics['avg_precision']:.5f} | "
            f"Training AP: {train_metrics['avg_precision']:.5f} | "
            f"Iterations: {model.n_iter_} | Time: {elapsed:.2f}s"
        )

        if val_metrics["avg_precision"] > best_ap:
            best_ap = val_metrics["avg_precision"]
            best_model = model
            best_config = row.copy()

    print("\n3. Saving validation results...")
    results_df = pd.DataFrame(results).sort_values(
        "avg_precision", ascending=False
    )

    reports = ROOT / "reports"
    models = ROOT / "models"
    metadata = ROOT / "data" / "metadata"
    figures = reports / "figures"

    for folder in [reports, models, metadata, figures]:
        folder.mkdir(parents=True, exist_ok=True)

    results_df.to_csv(reports / "mlp_validation_grid.csv", index=False)
    joblib.dump(best_model, models / "mlp.joblib")

    with open(metadata / "mlp_tuning.json", "w") as f:
        json.dump(best_config, f, indent=4, default=str)

    plt.figure(figsize=(9, 5))
    labels = [
        f"{r['hidden_layer_sizes']}, alpha={r['alpha']}"
        for r in results
    ]
    scores = [r["avg_precision"] for r in results]

    plt.bar(labels, scores)
    plt.ylabel("Validation Average Precision")
    plt.title("MLP Validation Comparison")
    plt.xticks(rotation=20, ha="right")
    plt.tight_layout()
    plt.savefig(figures / "mlp_validation.png", dpi=150)
    plt.close()

    print(results_df.to_string(index=False))
    print("\n4. Best configuration:")
    print(best_config)

    print("\nCompleted successfully.")
    print("Model:", models / "mlp.joblib")
    print("Results:", reports / "mlp_validation_grid.csv")


if __name__ == "__main__":
    main()
