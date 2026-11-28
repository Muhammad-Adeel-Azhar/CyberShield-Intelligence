
from pathlib import Path

import numpy as np
import pandas as pd
import plotly.express as px
import streamlit as st
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    precision_recall_curve,
    roc_auc_score,
)


def render_model_monitoring(scores_path, manifest, threshold_reader):
    st.markdown(
        """
        <div class="hero">
            <h1>Model Monitoring</h1>
            <p>Historical monitoring of saved kNN and Decision Tree predictions</p>
        </div>
        """,
        unsafe_allow_html=True,
    )

    st.info(
        "This page analyzes the saved held-out 2024 test predictions. "
        "It is historical monitoring, not a live production feed."
    )

    path = Path(scores_path)

    if not path.exists():
        st.error(f"Monitoring scores not found: {path}")
        return

    try:
        # The CVE ID array is not needed here. Avoid loading its object dtype.
        with np.load(path, allow_pickle=False) as saved:
            y = np.asarray(saved["y_true"], dtype=int)
            knn_scores = np.asarray(saved["p_knn"], dtype=float)
            tree_scores = np.asarray(saved["p_tree"], dtype=float)

        if not (len(y) == len(knn_scores) == len(tree_scores)):
            raise ValueError("The saved score arrays have different lengths.")

        if len(y) == 0 or not set(np.unique(y)).issubset({0, 1}):
            raise ValueError("The saved labels must be non-empty binary values.")

        for name, values in [
            ("kNN scores", knn_scores),
            ("Decision Tree scores", tree_scores),
        ]:
            if not np.isfinite(values).all() or not (
                (values >= 0).all() and (values <= 1).all()
            ):
                raise ValueError(f"{name} must be finite values between 0 and 1.")

    except Exception as exc:
        st.error("Could not read the saved monitoring scores.")
        st.exception(exc)
        return

    total = len(y)
    positive = int(y.sum())
    negative = total - positive
    prevalence = positive / total

    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Test records", f"{total:,}")
    c2.metric("KEV-positive", f"{positive:,}")
    c3.metric("Not KEV-positive", f"{negative:,}")
    c4.metric("Positive-label rate", f"{prevalence:.2%}")

    # Ranking metrics
    st.markdown("### Ranking performance")

    ranking_rows = []
    for name, scores in [
        ("kNN", knn_scores),
        ("Decision Tree", tree_scores),
    ]:
        ranking_rows.append({
            "Model": name,
            "ROC-AUC": roc_auc_score(y, scores),
            "Average Precision": average_precision_score(y, scores),
            "Mean score": float(np.mean(scores)),
            "Median score": float(np.median(scores)),
        })

    st.dataframe(
        pd.DataFrame(ranking_rows),
        width="stretch",
        hide_index=True,
    )

    st.caption(
        "Average Precision is especially useful for this highly imbalanced dataset. "
        f"The positive-label baseline is {prevalence:.3%}."
    )

    # Read validation-tuned thresholds from the existing manifest helper
    threshold_specs = [
        ("kNN", knn_scores, "knn.joblib"),
        ("Decision Tree", tree_scores, "decision_tree.joblib"),
    ]

    st.markdown("### Threshold-based performance")

    metric_rows = []
    thresholds = {}

    for name, scores, filename in threshold_specs:
        try:
            threshold = float(threshold_reader(manifest, filename))
            if not np.isfinite(threshold) or not 0 <= threshold <= 1:
                raise ValueError("Invalid threshold")
            thresholds[name] = threshold
        except (ValueError, TypeError, KeyError, AttributeError):
            st.warning(f"Could not read a valid threshold for {name}.")
            continue

        predictions = (scores >= threshold).astype(int)
        tn, fp, fn, tp = confusion_matrix(
            y, predictions, labels=[0, 1]
        ).ravel()

        precision = tp / (tp + fp) if tp + fp else 0.0
        recall = tp / (tp + fn) if tp + fn else 0.0
        f1 = (
            2 * precision * recall / (precision + recall)
            if precision + recall else 0.0
        )

        metric_rows.append({
            "Model": name,
            "Threshold": threshold,
            "Precision": precision,
            "Recall": recall,
            "F1": f1,
            "TP": int(tp),
            "FP": int(fp),
            "FN": int(fn),
            "TN": int(tn),
            "Flagged": int(tp + fp),
        })

    if metric_rows:
        st.dataframe(
            pd.DataFrame(metric_rows),
            width="stretch",
            hide_index=True,
        )

    st.caption(
        "Thresholds come from the saved model manifest and validation tuning. "
        "They are not selected using the held-out test set."
    )

    # Score distributions
    st.markdown("### Prediction-score distributions")

    left, right = st.columns(2)

    for column, name, scores in [
        (left, "kNN", knn_scores),
        (right, "Decision Tree", tree_scores),
    ]:
        with column:
            chart_data = pd.DataFrame({
                "Score": scores,
                "Actual label": pd.Series(y).map({
                    0: "Not listed in KEV",
                    1: "Listed in KEV",
                }),
            })

            fig = px.histogram(
                chart_data,
                x="Score",
                color="Actual label",
                nbins=35,
                barmode="overlay",
                opacity=0.7,
                title=f"{name} score distribution",
                color_discrete_map={
                    "Not listed in KEV": "#3b9eff",
                    "Listed in KEV": "#ff6b4a",
                },
            )

            if name in thresholds:
                fig.add_vline(
                    x=thresholds[name],
                    line_dash="dash",
                    line_color="#f5c451",
                    annotation_text=f"Threshold: {thresholds[name]:.3f}",
                )

            fig.update_layout(
                template="plotly_dark",
                paper_bgcolor="rgba(0,0,0,0)",
                plot_bgcolor="rgba(0,0,0,0)",
            )
            st.plotly_chart(
                fig, width="stretch",
                config={"displayModeBar": False}
            )

    # Precision-recall curves
    st.markdown("### Precision-recall comparison")

    pr_frames = []
    for name, scores in [
        ("kNN", knn_scores),
        ("Decision Tree", tree_scores),
    ]:
        precision, recall, _ = precision_recall_curve(y, scores)
        pr_frames.append(pd.DataFrame({
            "Recall": recall,
            "Precision": precision,
            "Model": name,
        }))

    pr_data = pd.concat(pr_frames, ignore_index=True)

    fig = px.line(
        pr_data,
        x="Recall",
        y="Precision",
        color="Model",
        title="Precision-recall curves",
    )
    fig.add_hline(
        y=prevalence,
        line_dash="dash",
        annotation_text=f"Positive baseline: {prevalence:.3%}",
    )
    fig.update_layout(
        template="plotly_dark",
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(0,0,0,0)",
        xaxis_range=[0, 1],
        yaxis_range=[0, 1],
    )
    st.plotly_chart(
        fig, width="stretch",
        config={"displayModeBar": False}
    )

    # Scope and limitations
    st.markdown("### Monitoring limitations")

    st.warning(
        "This saved archive does not contain live production traffic, "
        "prediction latency, service errors, or a separate current feature dataset. "
        "Therefore, live monitoring and feature drift cannot be measured here."
    )

    with st.expander("Methodology"):
        st.markdown("""
        - Source: `data/processed/test_scores.npz`.
        - Labels: `y_true`.
        - Scores: `p_knn` and `p_tree`.
        - Ranking metrics: ROC-AUC and Average Precision.
        - Decision thresholds: read from `model_manifest.json`.
        - No model retraining or threshold tuning occurs on this page.
        - KEV membership is a catalog label, not proof of exploitation.
        """)
