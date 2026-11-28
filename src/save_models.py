"""Day 3, Part D: save the trained models and check that the saved files reproduce the earlier results."""
import hashlib
import json
import platform
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import scipy
import scipy.sparse as sp
import sklearn
from sklearn.cluster import KMeans
from sklearn.neighbors import KNeighborsClassifier
from sklearn.tree import DecisionTreeClassifier

from src.load_data import load_splits
from src.train_dbscan import run_dbscan
from src.train_kmeans import SEED, load_sample

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "models"
META_DIR = ROOT / "data" / "metadata"
PROCESSED = ROOT / "data" / "processed"
BIG_FILE_MB = 50


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def read_json(name: str) -> dict:
    return json.loads((META_DIR / name).read_text(encoding="utf-8"))


def main() -> None:
    knn_sel = read_json("knn_tuning.json")["selected"]
    tree_sel = read_json("tree_tuning.json")["selected"]
    km_info, db_info, test_info = read_json("kmeans_summary.json"), read_json("dbscan_summary.json"), read_json("test_evaluation.json")
    depth = None if tree_sel["max_depth"] == "None" else int(tree_sel["max_depth"])
    class_weight = None if tree_sel["class_weight"] == "none" else tree_sel["class_weight"]
    leaf, k, weights = int(tree_sel["min_samples_leaf"]), int(knn_sel["k"]), knn_sel["weights"]

    splits, _ = load_splits()
    X_train, y_train, _ = splits["train"]
    X_test, y_test, test_ids = splits["test"]
    X_train, X_test = sp.csr_matrix(X_train), sp.csr_matrix(X_test)
    scores = np.load(PROCESSED / "test_scores.npz", allow_pickle=True)
    assert np.array_equal(scores["cve_id"], test_ids), "test_scores.npz does not match the current test split"
    MODELS.mkdir(exist_ok=True)
    checks, files = [], []

    # 1. Decision Tree ------------------------------------------------------------------------------------------
    tree = DecisionTreeClassifier(max_depth=depth, min_samples_leaf=leaf, class_weight=class_weight, random_state=SEED)
    tree.fit(X_train.toarray().astype(np.float32), y_train)
    path = MODELS / "decision_tree.joblib"
    joblib.dump(tree, path)
    p = joblib.load(path).predict_proba(X_test.toarray().astype(np.float32))[:, 1]
    diff = float(np.abs(p - scores["p_tree"]).max())
    checks.append(("Decision Tree: reloaded model gives the same test scores as the evaluation run",
                   diff == 0.0, f"max difference {diff:.2e}"))
    files.append((path, "Decision Tree (tuned)", "predict_proba(X)[:, 1] on the 162 preprocessed columns as float32; "
                  f"decision threshold {test_info['tree']['threshold']:.5f} (validation-tuned) or predict()"))

    # 2. kNN (brute force: the model is the stored training rows, kept sparse to stay small) -------------------------
    knn = KNeighborsClassifier(n_neighbors=k, weights=weights, algorithm="brute", metric="euclidean", n_jobs=-1)
    knn.fit(X_train, y_train)
    path = MODELS / "knn.joblib"
    joblib.dump(knn, path, compress=3)
    rng = np.random.default_rng(SEED)
    sub = rng.choice(X_test.shape[0], size=min(2000, X_test.shape[0]), replace=False)
    p = joblib.load(path).predict_proba(X_test[sub])[:, 1]
    ref, thr = scores["p_knn"][sub], test_info["knn"]["threshold"]
    diff, share = np.abs(p - ref), float((np.abs(p - ref) > 1e-6).mean())
    agree = float(((p >= thr) == (ref >= thr)).mean())
    checks.append((f"kNN: reloaded model vs evaluation run on {len(sub):,} random test rows",
                   agree >= 0.995, f"(pass = same decision on 99.5%+; tiny differences come from ties between equally distant neighbours) max score difference {diff.max():.2e}, {share * 100:.2f}% of rows differ by more than 1e-6, "
                                   f"same tuned-threshold decision on {agree * 100:.2f}% of rows"))
    files.append((path, "kNN (tuned, stores the training rows)", "predict_proba(X)[:, 1] on the 162 preprocessed columns "
                  f"(sparse is fine); decision threshold {test_info['knn']['threshold']:.5f} (validation-tuned)"))

    # 3. K-Means ------------------------------------------------------------------------------------------------
    Xs, ys, ids = load_sample()
    km = KMeans(n_clusters=int(km_info["k"]), n_init=10, random_state=SEED).fit(Xs)
    rel = abs(km.inertia_ - km_info["inertia"]) / km_info["inertia"]
    path = MODELS / f"kmeans_k{km_info['k']}.joblib"
    joblib.dump(km, path)
    checks.append(("K-Means: refit reproduces the inertia of the clustering run", rel < 1e-6,
                   f"inertia {km.inertia_:,.1f} vs saved {km_info['inertia']:,.1f}"))
    files.append((path, f"K-Means, k={km_info['k']} (fitted on the 20,000-row training sample)",
                  "predict(X) assigns new preprocessed rows to the nearest of the saved centroids"))

    # 4. DBSCAN (it has no predict method, so the result is the labelling of the sample) ------------------------------
    db = run_dbscan(Xs, float(db_info["eps"]), int(db_info["min_samples"]))
    labels = db.labels_
    now = (int(len(set(labels[labels >= 0]))), int((labels == -1).sum()), int(len(db.core_sample_indices_)))
    saved = (db_info["clusters"], db_info["noise_points"], db_info["core_points"])
    path = MODELS / "dbscan_result.npz"
    np.savez_compressed(path, cve_id=ids.astype(str), labels=labels, core_sample_indices=db.core_sample_indices_,
                        eps=db_info["eps"], min_samples=db_info["min_samples"])
    checks.append(("DBSCAN: refit reproduces clusters / noise / core points of the clustering run", now == tuple(saved),
                   f"now {now}, saved {tuple(saved)}"))
    files.append((path, f"DBSCAN result (eps={db_info['eps']}, min_samples={db_info['min_samples']}) on the same sample",
                  "np.load(...): cve_id, labels (-1 = noise), core_sample_indices"))

    # Manifest ---------------------------------------------------------------------------------------------------
    files.append((MODELS / "preprocessor.joblib", "Preprocessing pipeline (Day 2, fitted on 2016-2022)",
                  "transform(df[numeric + categorical columns]) gives the 162 model input columns"))
    entries = [{"file": f.name, "what": what, "how_to_use": how, "size_mb": round(f.stat().st_size / 1e6, 2),
                "sha256": sha256(f)} for f, what, how in files]
    manifest = {
        "built_at_utc": datetime.now(timezone.utc).isoformat(),
        "versions": {"python": platform.python_version(), "scikit_learn": sklearn.__version__,
                     "numpy": np.__version__, "pandas": pd.__version__, "scipy": scipy.__version__},
        "note": "Load with the same scikit-learn version. Inputs are the 162 columns made by preprocessor.joblib.",
        "files": entries,
        "checks": [{"check": c, "passed": bool(ok), "detail": d} for c, ok, d in checks],
    }
    (MODELS / "model_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    print("Saved model files (models/)")
    for e in entries:
        print(f"{e['file']:<28} {e['size_mb']:>8.2f} MB  {e['what']}")
    print("\nVerification (saved files against the earlier results)")
    for c, ok, d in checks:
        print(f"[{'PASS' if ok else 'CHECK'}] {c}\n        {d}")
    big = [e["file"] for e in entries if e["size_mb"] > BIG_FILE_MB]
    if big:
        print(f"\nWARNING: {big} is larger than {BIG_FILE_MB} MB. Do NOT commit it to GitHub; tell me the size.")
    print("\nSaved models/model_manifest.json")


if __name__ == "__main__":
    main()
