
"""Generate six-model prediction scores using the 2023 validation split only.

The kNN scoring procedure matches the original Day 3 tuning implementation.
This script does not train models or load/evaluate the 2024 test split.
"""

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import precision_recall_curve
from sklearn.neighbors import NearestNeighbors


ROOT = Path(__file__).resolve().parents[1]

DATA_PATH = ROOT / "data" / "processed" / "model_dataset.parquet"
SUMMARY_PATH = ROOT / "data" / "metadata" / "preprocessing_summary.json"
MODEL_DIR = ROOT / "models"

OUTPUT_PATH = ROOT / "data" / "processed" / "validation_scores.npz"
METADATA_PATH = ROOT / "reports" / "validation_monitoring_metadata.json"

MODEL_FILES = {
    "kNN": "knn.joblib",
    "Decision Tree": "decision_tree.joblib",
    "Random Forest": "random_forest.joblib",
    "Gradient Boosting": "gradient_boosting.joblib",
    "AdaBoost": "adaboost.joblib",
    "MLP": "mlp.joblib",
}

KNN_K = 101
KNN_SEARCH_NEIGHBORS = 301


def vote_probability(
    neigh_y: np.ndarray,
    neigh_d: np.ndarray,
    k: int,
    weights: str,
) -> np.ndarray:
    """Original Day 3 kNN distance-weighted voting implementation."""

    y = neigh_y[:, :k]

    if weights == "uniform":
        return y.mean(axis=1)

    if weights != "distance":
        raise ValueError(f"Unsupported kNN weighting: {weights}")

    d = neigh_d[:, :k]
    zero = d == 0
    w = 1.0 / np.where(zero, 1.0, d)

    has_zero = zero.any(axis=1)
    w[has_zero] = zero[has_zero].astype(float)

    return (w * y).sum(axis=1) / w.sum(axis=1)


def calculate_best_f1_threshold(y_true, scores):
    """Calculate the best-F1 threshold using validation scores."""

    precision, recall, threshold_values = precision_recall_curve(
        y_true, scores
    )

    precision = precision[:-1]
    recall = recall[:-1]

    denominator = precision + recall

    f1_scores = np.divide(
        2 * precision * recall,
        denominator,
        out=np.zeros_like(denominator),
        where=denominator > 0,
    )

    best_index = int(np.argmax(f1_scores))

    return (
        float(threshold_values[best_index]),
        float(f1_scores[best_index]),
    )


def main():

    # ---------------------------------------------------------
    # 1. Check required files and protect existing artifacts
    # ---------------------------------------------------------

    required_paths = [
        DATA_PATH,
        SUMMARY_PATH,
        MODEL_DIR / "preprocessor.joblib",
    ]

    for path in required_paths:
        if not path.exists():
            raise FileNotFoundError(f"Required file not found: {path}")

    if OUTPUT_PATH.exists() or METADATA_PATH.exists():
        raise FileExistsError(
            "An output already exists. Refusing to overwrite existing artifacts."
        )

    for filename in MODEL_FILES.values():
        model_path = MODEL_DIR / filename

        if not model_path.exists():
            raise FileNotFoundError(f"Missing model: {model_path}")

    # ---------------------------------------------------------
    # 2. Read preprocessing metadata
    # ---------------------------------------------------------

    info = json.loads(
        SUMMARY_PATH.read_text(encoding="utf-8")
    )

    split_info = info["split"]

    validation_year = int(split_info["validation_year"])

    numeric_features = info["numeric_features"]
    categorical_features = info["categorical_features"]

    feature_columns = numeric_features + categorical_features

    # ---------------------------------------------------------
    # 3. Load validation records only
    # ---------------------------------------------------------

    print(
        f"Loading validation records for year {validation_year} only..."
    )

    df = pd.read_parquet(
        DATA_PATH,
        columns=list(
            dict.fromkeys(
                feature_columns
                + ["published_year", "is_kev", "cve_id"]
            )
        ),
        filters=[
            ("published_year", "==", validation_year)
        ],
    )

    if df.empty:
        raise ValueError("No validation records were loaded.")

    if not (df["published_year"] == validation_year).all():
        raise ValueError(
            "Unexpected year found in validation records."
        )

    for column in categorical_features:
        df[column] = df[column].astype(object).where(
            df[column].notna(),
            np.nan,
        )

    y_true = df["is_kev"].to_numpy(dtype=np.int8)

    cve_ids = df["cve_id"].astype(str).to_numpy()

    if not set(np.unique(y_true)).issubset({0, 1}):
        raise ValueError(
            "Target contains values other than 0 and 1."
        )

    if df["cve_id"].isna().any():
        raise ValueError(
            "CVE identifiers contain missing values."
        )

    if len(np.unique(cve_ids)) != len(cve_ids):
        raise ValueError(
            "Duplicate CVE identifiers found."
        )

    # ---------------------------------------------------------
    # 4. Transform validation data
    # ---------------------------------------------------------

    print("Loading the saved shared preprocessing pipeline...")

    preprocessor = joblib.load(
        MODEL_DIR / "preprocessor.joblib"
    )

    X_validation = preprocessor.transform(
        df[feature_columns]
    )

    expected_features = getattr(
        preprocessor,
        "n_features_in_",
        None,
    )

    if (
        expected_features is not None
        and expected_features != len(feature_columns)
    ):
        raise ValueError(
            "Preprocessor input feature count does not match metadata."
        )

    if X_validation.shape[0] != len(df):
        raise ValueError(
            "Transformed validation row count changed."
        )

    if not np.isfinite(
        X_validation.data
        if hasattr(X_validation, "data") and hasattr(X_validation, "tocsr")
        else np.asarray(X_validation)
    ).all():
        raise ValueError(
            "Validation features contain non-finite values."
        )

    print("Validation rows:", len(df))
    print("Positive labels:", int(y_true.sum()))
    print("Negative labels:", int((y_true == 0).sum()))
    print("Transformed feature count:", X_validation.shape[1])

    # ---------------------------------------------------------
    # 5. Prepare validation score collection
    # ---------------------------------------------------------

    score_columns = []
    score_arrays = []

    # ---------------------------------------------------------
    # 6. Score all six models
    # ---------------------------------------------------------

    for model_name, filename in MODEL_FILES.items():

        model_path = MODEL_DIR / filename

        print(f"Scoring validation records with {model_name}...")

        model = joblib.load(model_path)

        model_features = getattr(
            model,
            "n_features_in_",
            None,
        )

        if (
            model_features is not None
            and model_features != X_validation.shape[1]
        ):
            raise ValueError(
                f"{model_name} expects {model_features} features, "
                f"but validation data has {X_validation.shape[1]}."
            )

        # -----------------------------------------------------
        # kNN: reproduce original Day 3 scoring
        # -----------------------------------------------------

        if model_name == "kNN":

            if (
                model.n_neighbors != KNN_K
                or model.weights != "distance"
                or model.metric != "euclidean"
            ):
                raise ValueError(
                    "Saved kNN configuration does not match "
                    "the approved k=101, distance-weighted, "
                    "Euclidean configuration."
                )

            print(
                "  Using the exact training data stored "
                "in the saved kNN model..."
            )

            # Use the exact fitted training matrix and labels.
            # This avoids differences caused by reconstructing
            # the original training matrix from the Parquet file.

            if not hasattr(model, "_fit_X") or not hasattr(model, "_y"):
                raise ValueError(
                    "Saved kNN model does not contain its fitted "
                    "training features and labels."
                )

            X_train = (
                        model._fit_X.toarray()
                        if hasattr(model._fit_X, "toarray")
                        else np.asarray(model._fit_X)
                        )
            y_train = np.asarray(model._y)

            if X_train.shape[0] != len(y_train):
                raise ValueError(
                    "Saved kNN training features and labels "
                    "have different row counts."
                )

            if X_train.shape[1] != X_validation.shape[1]:
                raise ValueError(
                    "Saved kNN training feature count differs "
                    "from validation."
                )

            if len(y_train) < KNN_SEARCH_NEIGHBORS:
                raise ValueError(
                    "Saved kNN training set has fewer rows "
                    "than the requested neighbour count."
                )

            if not np.isfinite(X_train.data).all():
                raise ValueError(
                    "Saved kNN training features contain "
                    "non-finite values."
                )

            if not np.isfinite(y_train).all():
                raise ValueError(
                    "Saved kNN training labels contain "
                    "non-finite values."
                )
            if not set(np.unique(y_train)).issubset({0, 1}):
                raise ValueError(
                    "Saved kNN training labels contain "
                    "unexpected values."
                )

            print("  Training rows:", len(y_train))
            print("  Training features:", X_train.shape[1])
            print("  Training KEV labels:", int(y_train.sum()))

            X_val_dense = (
                X_validation.toarray()
                if hasattr(X_validation, "toarray")
                else np.asarray(X_validation)
            )

            print(
                f"  Searching {KNN_SEARCH_NEIGHBORS} neighbours "
                "using the original Day 3 procedure..."
            )

            neighbor_search = NearestNeighbors(
                n_neighbors=KNN_SEARCH_NEIGHBORS,
                algorithm="brute",
                metric="euclidean",
                n_jobs=-1,
            ).fit(X_train)

            distances, indices = neighbor_search.kneighbors(
                X_val_dense
            )

            positive_scores = vote_probability(
                y_train[indices],
                distances,
                KNN_K,
                "distance",
            )

            print(
                "  kNN scoring method: original custom "
                "distance-weighted voting"
            )

        # -----------------------------------------------------
        # Other five models: saved predict_proba
        # -----------------------------------------------------

        else:

            if not hasattr(model, "predict_proba"):
                raise TypeError(
                    f"{model_name} does not support predict_proba."
                )

            classes = list(model.classes_)

            if 1 not in classes:
                raise ValueError(
                    f"{model_name} has no positive class (1)."
                )

            positive_index = classes.index(1)

            probabilities = model.predict_proba(
                X_validation
            )

            positive_scores = probabilities[:, positive_index]

        # -----------------------------------------------------
        # 7. Validate prediction scores
        # -----------------------------------------------------

        positive_scores = np.asarray(
            positive_scores,
            dtype=np.float32,
        )

        if len(positive_scores) != len(y_true):
            raise ValueError(
                f"{model_name} returned an unexpected score count."
            )

        if not np.isfinite(positive_scores).all():
            raise ValueError(
                f"{model_name} returned non-finite scores."
            )

        if (
            (positive_scores < 0)
            | (positive_scores > 1)
        ).any():
            raise ValueError(
                f"{model_name} returned scores outside [0, 1]."
            )

        score_columns.append(model_name)
        score_arrays.append(positive_scores)

        print(
            f"  Score range: {positive_scores.min():.6f} "
            f"to {positive_scores.max():.6f}"
        )

    # ---------------------------------------------------------
    # 8. Build final validation score matrix
    # ---------------------------------------------------------

    scores = np.column_stack(score_arrays)

    if scores.shape != (
        len(y_true),
        len(MODEL_FILES),
    ):
        raise ValueError(
            f"Unexpected final score matrix shape: {scores.shape}"
        )

    # ---------------------------------------------------------
    # 9. Calculate best-F1 thresholds on validation only
    # ---------------------------------------------------------

    thresholds = {}
    validation_f1 = {}

    for index, model_name in enumerate(score_columns):

        threshold, best_f1 = calculate_best_f1_threshold(
            y_true,
            scores[:, index],
        )

        thresholds[model_name] = threshold
        validation_f1[model_name] = best_f1

        print(
            f"{model_name}: best F1={best_f1:.6f}, "
            f"threshold={threshold:.12f}"
        )

    # ---------------------------------------------------------
    # 10. Save validation score artifact
    # ---------------------------------------------------------

    OUTPUT_PATH.parent.mkdir(
        parents=True,
        exist_ok=True,
    )

    METADATA_PATH.parent.mkdir(
        parents=True,
        exist_ok=True,
    )

    print("Saving validation score artifact...")

    np.savez_compressed(
        OUTPUT_PATH,
        y_true=y_true.astype(np.int8),
        cve_ids=np.asarray(cve_ids, dtype=str),
        model_names=np.asarray(score_columns, dtype=str),
        scores=scores.astype(np.float32),
    )

    # ---------------------------------------------------------
    # 11. Save metadata
    # ---------------------------------------------------------

    metadata = {
        "artifact_type": "validation_prediction_scores",
        "validation_year": validation_year,
        "rows": int(len(y_true)),
        "positive_labels": int(y_true.sum()),
        "negative_labels": int((y_true == 0).sum()),
        "transformed_feature_count": int(
            X_validation.shape[1]
        ),
        "model_names": score_columns,
        "score_columns": score_columns,
        "thresholds": thresholds,
        "validation_best_f1": validation_f1,
        "threshold_precision": (
            "Full precision from float32 validation scores"
        ),
        "threshold_source": (
            "data/processed/validation_scores.npz"
        ),
        "knn_scoring_method": (
            "Original Day 3 NearestNeighbors search with "
            "301 candidates and custom distance-weighted "
            "voting using k=101; exact fitted training "
            "matrix and labels loaded from saved kNN model"
        ),
        "other_model_scoring_method": (
            "Saved classifier predict_proba"
        ),
        "selection_criterion": (
            "Best validation F1 threshold"
        ),
        "model_selection_criterion": (
            "Validation Average Precision"
        ),
        "test_set_used": False,
        "test_year_loaded": False,
        "preprocessor": "models/preprocessor.joblib",
        "source_data": (
            "data/processed/model_dataset.parquet"
        ),
    }

    METADATA_PATH.write_text(
        json.dumps(metadata, indent=4),
        encoding="utf-8",
    )

    # ---------------------------------------------------------
    # 12. Final confirmation
    # ---------------------------------------------------------

    print("\n===== GENERATION SUCCESS =====")

    print("Score artifact:", OUTPUT_PATH)
    print("Metadata:", METADATA_PATH)
    print("Score matrix shape:", scores.shape)
    print("Models:", ", ".join(score_columns))
    print("2024 test set accessed: NO")


if __name__ == "__main__":
    main()
