"""Pure helper functions used by app.py.

This module has no Streamlit dependency, so every function can be unit tested.
"""
import math
import re

import numpy as np
import pandas as pd

NUMERIC = ["cvss_base_score", "desc_words", "desc_chars", "published_year"]
CATEGORICAL = [
    "attack_vector", "attack_complexity", "privileges_required",
    "user_interaction", "scope", "confidentiality_impact",
    "integrity_impact", "availability_impact", "cwe_category",
]
MODEL_INPUTS = NUMERIC + CATEGORICAL


def normalize_cwe(text):
    """Return the CWE identifier in the form used by the dataset (for example CWE-79)."""
    value = (text or "").strip()
    if not value:
        return "missing"
    match = re.fullmatch(r"(?:cwe)?[-_ ]?(\d+)", value, flags=re.IGNORECASE)
    if match:
        return f"CWE-{int(match.group(1))}"
    return value


def manifest_threshold(manifest, filename):
    """Read the validation-tuned decision threshold for a model from model_manifest.json."""
    for item in manifest.get("files", []):
        if item.get("file") == filename:
            match = re.search(r"threshold\s+([0-9]*\.?[0-9]+)", item.get("how_to_use", ""))
            if match:
                return float(match.group(1))
    raise ValueError(f"No decision threshold found in model_manifest.json for {filename}")


def positive_class_scores(model, features):
    """Return P(is_kev = 1), locating the positive class through model.classes_."""
    classes = list(model.classes_)
    if 1 not in classes:
        raise ValueError(f"Model classes {classes} do not include the positive class 1")
    return model.predict_proba(features)[:, classes.index(1)]


def to_dense_float32(matrix):
    """Convert a (possibly sparse) preprocessed matrix to the dense float32 array the tree expects."""
    if hasattr(matrix, "toarray"):
        return matrix.toarray().astype(np.float32)
    return np.asarray(matrix, dtype=np.float32)


def make_input_frame(values):
    """Build a one-row model input frame with columns in the training order."""
    missing = [column for column in MODEL_INPUTS if column not in values]
    if missing:
        raise ValueError("Missing model inputs: " + ", ".join(missing))
    frame = pd.DataFrame([values], columns=MODEL_INPUTS)
    for column in CATEGORICAL:
        frame[column] = frame[column].astype(object).where(frame[column].notna(), np.nan)
    return frame


def validate_inputs(values, year_range=None):
    """Return a list of readable problems with the model inputs (an empty list means valid)."""
    problems = []

    def as_number(name, label):
        try:
            number = float(values.get(name))
        except (TypeError, ValueError):
            problems.append(f"{label} must be a number.")
            return None
        if not math.isfinite(number):
            problems.append(f"{label} must be a finite number.")
            return None
        return number

    cvss = as_number("cvss_base_score", "CVSS base score")
    words = as_number("desc_words", "Description word count")
    chars = as_number("desc_chars", "Description character count")
    year = as_number("published_year", "Publication year")

    if cvss is not None and not 0.0 <= cvss <= 10.0:
        problems.append("CVSS base score must be between 0 and 10.")
    for number, label in ((words, "Description word count"), (chars, "Description character count"),
                          (year, "Publication year")):
        if number is not None and number != int(number):
            problems.append(f"{label} must be a whole number.")
    for number, label in ((words, "Description word count"), (chars, "Description character count")):
        if number is not None and number < 0:
            problems.append(f"{label} cannot be negative.")
    if words is not None and chars is not None and words >= 0 and chars >= 0 and words > chars:
        problems.append("Description word count cannot be larger than the character count.")
    if year is not None and year_range is not None and not year_range[0] <= year <= year_range[1]:
        problems.append(f"Publication year must be between {year_range[0]} and {year_range[1]}.")
    for column in CATEGORICAL:
        value = values.get(column)
        if not isinstance(value, str) or not value.strip():
            problems.append(f"{column.replace('_', ' ').capitalize()} must not be empty.")
    return problems
