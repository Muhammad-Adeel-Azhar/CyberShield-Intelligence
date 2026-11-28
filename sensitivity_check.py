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


def profile(cvss, av, ac, pr, ui, sc, c, i, a, cwe, year, words, chars):
    return dict(cvss_base_score=float(cvss), desc_words=int(words), desc_chars=int(chars),
                published_year=int(year), attack_vector=av, attack_complexity=ac,
                privileges_required=pr, user_interaction=ui, scope=sc,
                confidentiality_impact=c, integrity_impact=i, availability_impact=a, cwe_category=cwe)


def scores(rows):
    X = pre.transform(pd.DataFrame(rows, columns=MODEL_INPUTS))
    k = pos(knn, X)
    Xt = X.toarray().astype(np.float32) if hasattr(X, "toarray") else np.asarray(X, dtype=np.float32)
    return k, pos(tree, Xt)


kt, tt = threshold("knn.joblib"), threshold("decision_tree.joblib")
mark = lambda v, th: "*" if v >= th else " "

profile_a = profile(7.5, "NETWORK", "LOW", "NONE", "NONE", "UNCHANGED", "HIGH", "HIGH", "HIGH", "CWE-79", 2022, 50, 350)
profile_b = profile(9.8, "NETWORK", "LOW", "NONE", "NONE", "UNCHANGED", "HIGH", "HIGH", "HIGH", "CWE-787", 2022, 60, 400)

print(f"Thresholds: kNN {kt:.5f} | Tree {tt:.5f}   (* = at or above threshold)")
print()
print("TEST A: change ONLY the publication year (everything else fixed)")
print(f"{'year':<6}{'A kNN':>10}{'A Tree':>10}{'B kNN':>10}{'B Tree':>10}")
years = list(range(2016, 2027))
ka, ta = scores([{**profile_a, "published_year": y} for y in years])
kb, tb = scores([{**profile_b, "published_year": y} for y in years])
for n, y in enumerate(years):
    print(f"{y:<6}{ka[n]:>9.4f}{mark(ka[n], kt)}{ta[n]:>9.4f}{mark(ta[n], tt)}{kb[n]:>9.4f}{mark(kb[n], kt)}{tb[n]:>9.4f}{mark(tb[n], tt)}")
print("A = CVSS 7.5, CWE-79 | B = CVSS 9.8, CWE-787 | both NETWORK/LOW/NONE/NONE/UNCHANGED/HIGH/HIGH/HIGH")

print()
print("TEST B: change ONLY the CVSS score (profile A, year fixed at 2022)")
print(f"{'cvss':<6}{'kNN':>10}{'Tree':>10}")
cvss_values = [0.0, 2.0, 4.0, 5.0, 6.0, 7.0, 7.5, 8.0, 9.0, 9.8, 10.0]
kc, tc = scores([{**profile_a, "cvss_base_score": v} for v in cvss_values])
for n, v in enumerate(cvss_values):
    print(f"{v:<6}{kc[n]:>9.4f}{mark(kc[n], kt)}{tc[n]:>9.4f}{mark(tc[n], tt)}")
