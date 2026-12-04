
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

BENCHMARK_FILE = REPORTS / "model_benchmark_validation.csv"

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


def load_benchmark():
    if not BENCHMARK_FILE.exists():
        raise FileNotFoundError(
            f"Missing benchmark report: {BENCHMARK_FILE}"
        )

    benchmark = pd.read_csv(BENCHMARK_FILE)

    required = {
        "model",
        "benchmark_records",
        "timed_runs",
        "prediction_seconds_median",
        "prediction_ms_per_record",
        "disk_size_mb",
        "memory_increment_mb",
        "memory_measurement",
    }

    missing = required - set(benchmark.columns)

    if missing:
        raise ValueError(
            "Benchmark report is missing columns: "
            + ", ".join(sorted(missing))
        )

    if benchmark["model"].duplicated().any():
        raise ValueError("Duplicate model names in benchmark report.")

    expected = set(FILES)
    actual = set(benchmark["model"])

    if actual != expected:
        raise ValueError(
            f"Benchmark model mismatch. Missing: {sorted(expected - actual)}; "
            f"unexpected: {sorted(actual - expected)}"
        )

    numeric_columns = [
        "benchmark_records",
        "timed_runs",
        "prediction_seconds_median",
        "prediction_ms_per_record",
        "disk_size_mb",
        "memory_increment_mb",
    ]

    for column in numeric_columns:
        benchmark[column] = pd.to_numeric(
            benchmark[column], errors="coerce"
        )

    if benchmark[numeric_columns].isna().any().any():
        raise ValueError(
            "Benchmark report contains missing or invalid numeric values."
        )

    return benchmark


def main():
    print("1. Reading validation reports...")

    selected_rows = []

    for model_name, filename in FILES.items():
        path = REPORTS / filename

        if not path.exists():
            raise FileNotFoundError(f"Missing report: {path}")

        df = pd.read_csv(path)

        required_metrics = {
            "avg_precision",
            "roc_auc",
            "best_f1",
            "best_f1_threshold",
            "best_f1_precision",
            "best_f1_recall",
        }

        missing = required_metrics - set(df.columns)

        if df.empty or missing:
            raise ValueError(
                f"Invalid validation report: {filename}. "
                f"Missing columns: {sorted(missing)}"
            )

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

    # Preserve validation AP as the primary ranking criterion.
    comparison = comparison.sort_values(
        "avg_precision", ascending=False
    ).reset_index(drop=True)

    comparison.insert(
        0, "validation_rank", range(1, len(comparison) + 1)
    )

    print("\n2. Loading measured benchmark results...")
    benchmark = load_benchmark()

    comparison = comparison.merge(
        benchmark,
        on="model",
        how="left",
        validate="one_to_one",
    )

    if comparison["prediction_ms_per_record"].isna().any():
        raise ValueError(
            "At least one model has no matching benchmark measurement."
        )

    print("\n3. Validation and benchmark comparison...")
    print(comparison.to_string(index=False))

    REPORTS.mkdir(exist_ok=True)
    FIGURES.mkdir(parents=True, exist_ok=True)

    output_csv = REPORTS / "model_comparison_validation.csv"
    comparison.to_csv(output_csv, index=False)

    print("\n4. Creating validation AP comparison chart...")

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
    print(
        "\nNote: kNN and Decision Tree training times remain unavailable "
        "in their validation reports and are not estimated."
    )
    print(
        "Benchmark measurements are from the recorded 200-record "
        "validation benchmark."
    )


if __name__ == "__main__":
    main()
