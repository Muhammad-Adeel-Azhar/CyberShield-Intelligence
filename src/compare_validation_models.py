
from pathlib import Path

import pandas as pd
import matplotlib.pyplot as plt


ROOT = Path(__file__).resolve().parents[1]
REPORTS = ROOT / "reports"
FIGURES = REPORTS / "figures"

FILES = {
    "kNN": "knn_validation_grid.csv",
    "Decision Tree": "tree_validation_grid.csv",
    "Random Forest": "random_forest_validation_grid.csv",
    "Gradient Boosting": "gradient_boosting_validation_grid.csv",
    "AdaBoost": "adaboost_validation_grid.csv",
    "MLP": "mlp_validation_grid.csv",
}

METRICS = {
    "accuracy",
    "precision_at_0.5",
    "recall_at_0.5",
    "f1_at_0.5",
    "avg_precision",
    "roc_auc",
    "best_f1",
    "best_f1_threshold",
    "best_f1_precision",
    "best_f1_recall",
    "train_seconds",
    "train_avg_precision",
    "iterations",
    "depth_reached",
    "leaves",
}

def main():
    print("1. Reading validation reports...")

    selected_rows = []

    for model_name, filename in FILES.items():
        path = REPORTS / filename

        if not path.exists():
            raise FileNotFoundError(f"Missing report: {path}")

        df = pd.read_csv(path)

        if df.empty or "avg_precision" not in df.columns:
            raise ValueError(f"Invalid validation report: {filename}")

        # Select the configuration with the highest validation AP.
        best = df.loc[df["avg_precision"].idxmax()]

        configuration = {
            col: str(best[col])
            for col in df.columns
            if col not in METRICS
        }

        selected_rows.append({
            "model": model_name,
            "avg_precision": best["avg_precision"],
            "roc_auc": best["roc_auc"],
            "best_f1": best["best_f1"],
            "best_f1_threshold": best["best_f1_threshold"],
            "best_f1_precision": best["best_f1_precision"],
            "best_f1_recall": best["best_f1_recall"],
            "train_seconds": best.get("train_seconds", None),
            "train_avg_precision": best.get(
                "train_avg_precision", None
            ),
            "selected_configuration": str(configuration),
        })

    comparison = pd.DataFrame(selected_rows)
    comparison = comparison.sort_values(
        "avg_precision", ascending=False
    ).reset_index(drop=True)

    comparison.insert(
        0, "validation_rank", range(1, len(comparison) + 1)
    )

    print("\n2. Validation model comparison...")
    print(comparison.to_string(index=False))

    REPORTS.mkdir(exist_ok=True)
    FIGURES.mkdir(parents=True, exist_ok=True)

    output_csv = REPORTS / "model_comparison_validation.csv"
    comparison.to_csv(output_csv, index=False)

    print("\n3. Creating comparison chart...")

    plt.figure(figsize=(10, 6))
    plt.bar(
        comparison["model"],
        comparison["avg_precision"]
    )
    plt.ylabel("Validation Average Precision")
    plt.xlabel("Classification Model")
    plt.title("Six-Model Validation Comparison")
    plt.xticks(rotation=20, ha="right")
    plt.tight_layout()

    output_plot = FIGURES / "model_comparison_validation.png"
    plt.savefig(output_plot, dpi=150)
    plt.close()

    print("\nCompleted successfully.")
    print("CSV:", output_csv)
    print("Chart:", output_plot)
    print("\nNote: kNN and Decision Tree training times are unavailable "
          "in their validation reports; they are left blank.")


if __name__ == "__main__":
    main()
