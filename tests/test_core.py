"""Unit tests for the pure helper functions (no project files needed)."""
import numpy as np

from cybershield_core import (
    CATEGORICAL,
    MODEL_INPUTS,
    make_input_frame,
    manifest_threshold,
    normalize_cwe,
    positive_class_scores,
    to_dense_float32,
    validate_inputs,
)


def raises(exception_type, function, *args, **kwargs):
    """Return True if function(*args, **kwargs) raises exception_type."""
    try:
        function(*args, **kwargs)
    except exception_type:
        return True
    return False


def valid_values():
    return {
        "cvss_base_score": 7.5, "desc_words": 50, "desc_chars": 350, "published_year": 2024,
        "attack_vector": "NETWORK", "attack_complexity": "LOW", "privileges_required": "NONE",
        "user_interaction": "NONE", "scope": "UNCHANGED", "confidentiality_impact": "HIGH",
        "integrity_impact": "HIGH", "availability_impact": "HIGH", "cwe_category": "CWE-79",
    }


class FakeModel:
    def __init__(self, classes, probabilities):
        self.classes_ = np.array(classes)
        self._probabilities = np.array(probabilities)

    def predict_proba(self, features):
        return self._probabilities


# ---------- normalize_cwe ----------
def test_normalize_cwe_accepts_common_spellings():
    for text in ["CWE-79", "cwe-79", " CWE-79 ", "CWE 79", "cwe_79", "79", "CWE-079"]:
        assert normalize_cwe(text) == "CWE-79", text


def test_normalize_cwe_keeps_nvd_special_values_unchanged():
    assert normalize_cwe("NVD-CWE-noinfo") == "NVD-CWE-noinfo"
    assert normalize_cwe("NVD-CWE-Other") == "NVD-CWE-Other"


def test_normalize_cwe_empty_becomes_missing():
    for text in ["", "   ", None]:
        assert normalize_cwe(text) == "missing"


def test_normalize_cwe_leaves_unknown_text_as_typed():
    assert normalize_cwe("hello") == "hello"


# ---------- manifest_threshold ----------
def manifest():
    return {"files": [
        {"file": "knn.joblib", "how_to_use": "predict_proba(X)[:, 1]; decision threshold 0.04110 (validation-tuned)"},
        {"file": "decision_tree.joblib", "how_to_use": "decision threshold 0.91167 (validation-tuned) or predict()"},
        {"file": "kmeans_k4.joblib", "how_to_use": "predict(X) assigns rows to the nearest centroid"},
    ]}


def test_manifest_threshold_reads_both_models():
    assert manifest_threshold(manifest(), "knn.joblib") == 0.04110
    assert manifest_threshold(manifest(), "decision_tree.joblib") == 0.91167


def test_manifest_threshold_errors_when_missing():
    assert raises(ValueError, manifest_threshold, manifest(), "kmeans_k4.joblib")
    assert raises(ValueError, manifest_threshold, manifest(), "unknown.joblib")
    assert raises(ValueError, manifest_threshold, {}, "knn.joblib")


# ---------- positive_class_scores ----------
def test_positive_class_is_found_through_classes_order():
    reversed_model = FakeModel([1, 0], [[0.9, 0.1], [0.2, 0.8]])
    assert list(positive_class_scores(reversed_model, None)) == [0.9, 0.2]
    normal_model = FakeModel([0, 1], [[0.9, 0.1], [0.2, 0.8]])
    assert list(positive_class_scores(normal_model, None)) == [0.1, 0.8]


def test_positive_class_missing_raises():
    assert raises(ValueError, positive_class_scores, FakeModel([0, 2], [[0.5, 0.5]]), None)


# ---------- make_input_frame / to_dense_float32 ----------
def test_make_input_frame_uses_training_column_order():
    values = valid_values()
    reordered = {key: values[key] for key in reversed(list(values))}
    frame = make_input_frame(reordered)
    assert list(frame.columns) == MODEL_INPUTS
    assert len(frame) == 1


def test_make_input_frame_rejects_missing_inputs():
    values = valid_values()
    del values["scope"]
    assert raises(ValueError, make_input_frame, values)


def test_make_input_frame_keeps_missing_categories_as_nan():
    values = valid_values()
    values["scope"] = None
    frame = make_input_frame(values)
    assert frame["scope"].isna().all()


def test_to_dense_float32_handles_dense_arrays():
    result = to_dense_float32(np.array([[1, 2], [3, 4]]))
    assert result.dtype == np.float32 and result.shape == (2, 2)


# ---------- validate_inputs ----------
def test_valid_inputs_have_no_problems():
    assert validate_inputs(valid_values(), year_range=(2016, 2026)) == []


def test_cvss_must_be_between_0_and_10():
    for bad in [-0.1, 10.5, float("nan"), float("inf"), "abc", None]:
        values = valid_values()
        values["cvss_base_score"] = bad
        assert validate_inputs(values), bad
    for good in [0, 0.0, 10, 10.0]:
        values = valid_values()
        values["cvss_base_score"] = good
        assert validate_inputs(values) == [], good


def test_description_lengths_must_be_consistent():
    values = valid_values()
    values["desc_words"], values["desc_chars"] = 500, 100
    assert any("larger than the character count" in p for p in validate_inputs(values))
    values["desc_words"], values["desc_chars"] = -1, 100
    assert any("cannot be negative" in p for p in validate_inputs(values))
    values["desc_words"], values["desc_chars"] = 2.5, 100
    assert any("whole number" in p for p in validate_inputs(values))
    values["desc_words"], values["desc_chars"] = 0, 0
    assert validate_inputs(values) == []


def test_year_must_be_inside_the_given_range():
    values = valid_values()
    values["published_year"] = 2010
    assert validate_inputs(values, year_range=(2016, 2026))
    assert validate_inputs(values) == []
    values["published_year"] = 2016.5
    assert validate_inputs(values)


def test_empty_categorical_values_are_rejected():
    for column in CATEGORICAL:
        for bad in ["", "   ", None]:
            values = valid_values()
            values[column] = bad
            assert validate_inputs(values), (column, bad)
