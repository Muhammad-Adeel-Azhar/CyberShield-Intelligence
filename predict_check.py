import json
import re

import joblib
import numpy as np
import pandas as pd

NUMERIC = ["cvss_base_score", "desc_words", "desc_chars", "published_year"]
CATEGORICAL = ["attack_vector", "attack_complexity", "privileges_required", "user_interaction",
               "scope", "confidentiality_impact", "integrity_impact", "availability_impact", "cwe_category"]
MODEL_INPUTS = NUMERIC + CATEGORICAL

pre = joblib.load("models/preprocessor.joblib")
knn = joblib.load("models/knn.joblib")
tree = joblib.load("models/decision_tree.joblib")
manifest = json.load(open("models/model_manifest.json", encoding="utf-8"))


def threshold(filename):
    for item in manifest["files"]:
        if item["file"] == filename:
            return float(re.search(r"threshold\s+([0-9]*\.?[0-9]+)", item["how_to_use"]).group(1))
    raise ValueError(filename)


def pos(model, X):
    classes = list(model.classes_)
    return model.predict_proba(X)[:, classes.index(1)]


def normalize_cwe(text):
    value = (text or "").strip()
    if not value:
        return "missing"
    match = re.fullmatch(r"(?:cwe)?[-_ ]?(\d+)", value, flags=re.IGNORECASE)
    if match:
        return f"CWE-{int(match.group(1))}"
    return value


def case(cvss, av, ac, pr, ui, sc, c, i, a, cwe, year, words, chars):
    cwe = normalize_cwe(cwe)
    return dict(cvss_base_score=float(cvss), desc_words=int(words), desc_chars=int(chars),
                published_year=int(year), attack_vector=av, attack_complexity=ac,
                privileges_required=pr, user_interaction=ui, scope=sc,
                confidentiality_impact=c, integrity_impact=i, availability_impact=a, cwe_category=cwe)


cases = {
    "1 defaults":        case(7.5, "NETWORK", "LOW", "NONE", "NONE", "UNCHANGED", "HIGH", "HIGH", "HIGH", "CWE-79", 2024, 50, 350),
    "2 high severity":   case(9.8, "NETWORK", "LOW", "NONE", "NONE", "UNCHANGED", "HIGH", "HIGH", "HIGH", "CWE-787", 2022, 60, 400),
    "3 low severity":    case(3.1, "PHYSICAL", "HIGH", "HIGH", "REQUIRED", "UNCHANGED", "NONE", "NONE", "LOW", "CWE-200", 2022, 40, 250),
    "4 cwe lowercase":   case(7.5, "NETWORK", "LOW", "NONE", "NONE", "UNCHANGED", "HIGH", "HIGH", "HIGH", "cwe-79", 2024, 50, 350),
    "5a cwe 'hello'":    case(7.5, "NETWORK", "LOW", "NONE", "NONE", "UNCHANGED", "HIGH", "HIGH", "HIGH", "hello", 2024, 50, 350),
    "5b cwe empty":      case(7.5, "NETWORK", "LOW", "NONE", "NONE", "UNCHANGED", "HIGH", "HIGH", "HIGH", "", 2024, 50, 350),
}

kt, tt = threshold("knn.joblib"), threshold("decision_tree.joblib")
print("kNN classes:", list(knn.classes_), "| Tree classes:", list(tree.classes_))
print(f"kNN threshold {kt:.5f} | Tree threshold {tt:.5f}")
print("-" * 78)
print(f"{'case':<18}{'kNN score':>11}{'kNN flag':>10}{'Tree score':>13}{'Tree flag':>11}")
for name, values in cases.items():
    try:
        X = pre.transform(pd.DataFrame([values], columns=MODEL_INPUTS))
        k = float(pos(knn, X)[0])
        Xt = X.toarray().astype(np.float32) if hasattr(X, "toarray") else np.asarray(X, dtype=np.float32)
        t = float(pos(tree, Xt)[0])
        print(f"{name:<18}{k:>11.4f}{str(k >= kt):>10}{t:>13.4f}{str(t >= tt):>11}")
    except Exception as exc:
        print(f"{name:<18}ERROR: {type(exc).__name__}: {exc}")
