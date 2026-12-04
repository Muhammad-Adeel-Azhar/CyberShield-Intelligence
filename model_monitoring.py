"""Validation-set monitoring dashboard for all six CyberShield classifiers."""

import json
from pathlib import Path

import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    precision_recall_curve,
    roc_auc_score,
)


EXPECTED_MODELS = [
    "kNN",
    "Decision Tree",
    "Random Forest",
    "Gradient Boosting",
    "AdaBoost",
    "MLP",
]


def _safe_load(scores_path, metadata_path):
    """Load and validate the saved validation-only monitoring artifacts."""
    scores_path = Path(scores_path)
    metadata_path = Path(metadata_path)

    if not scores_path.exists():
        raise FileNotFoundError(f"Validation scores not found: {scores_path}")

    if not metadata_path.exists():
        raise FileNotFoundError(f"Monitoring metadata not found: {metadata_path}")

    metadata = json.loads(metadata_path.read_text(encoding="utf-8"))

    if metadata.get("test_set_used") is not False:
        raise ValueError("Metadata does not confirm validation-only generation.")

    if metadata.get("test_year_loaded") is not False:
        raise ValueError("Metadata indicates the test year may have been loaded.")

    with np.load(scores_path, allow_pickle=False) as saved:
        y = np.asarray(saved["y_true"], dtype=np.int8)
        cve_ids = np.asarray(saved["cve_ids"]).astype(str)
        model_names = np.asarray(saved["model_names"]).astype(str).tolist()
        scores = np.asarray(saved["scores"], dtype=np.float64)

    if model_names != EXPECTED_MODELS:
        raise ValueError(f"Unexpected model order: {model_names}")

    if y.ndim != 1 or scores.shape != (len(y), len(model_names)):
        raise ValueError("Labels and score matrix dimensions do not match.")

    if len(cve_ids) != len(y) or len(np.unique(cve_ids)) != len(cve_ids):
        raise ValueError("CVE identifiers are missing or duplicated.")

    if len(y) == 0 or not set(np.unique(y)).issubset({0, 1}):
        raise ValueError("Labels must be non-empty binary values.")

    if not np.isfinite(scores).all() or (scores < 0).any() or (scores > 1).any():
        raise ValueError("Prediction scores must be finite values in [0, 1].")

    if metadata.get("model_names") != model_names:
        raise ValueError("Metadata model names do not match the score artifact.")

    thresholds = metadata.get("thresholds", {})
    if set(thresholds) != set(model_names):
        raise ValueError("Threshold metadata does not cover all six models.")

    thresholds = {name: float(thresholds[name]) for name in model_names}
    if not all(np.isfinite(v) and 0 <= v <= 1 for v in thresholds.values()):
        raise ValueError("One or more saved thresholds are invalid.")

    return y, cve_ids, model_names, scores, thresholds, metadata


def _metrics(y, scores, threshold):
    predictions = (scores >= threshold).astype(np.int8)
    tn, fp, fn, tp = confusion_matrix(
        y, predictions, labels=[0, 1]
    ).ravel()

    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = (
        2 * precision * recall / (precision + recall)
        if precision + recall else 0.0
    )

    return {
        "Precision": precision,
        "Recall": recall,
        "F1": f1,
        "TP": int(tp),
        "FP": int(fp),
        "FN": int(fn),
        "TN": int(tn),
        "Flagged": int(tp + fp),
        "Predictions": predictions,
    }


def render_model_monitoring(scores_path, metadata_path):
    """Render validation-only monitoring for six saved classifiers."""

    st.markdown(
        """
        <div class="hero">
            <h1>Model Monitoring</h1>
            <p>Six-classifier validation diagnostics and threshold analysis</p>
        </div>
        """,
        unsafe_allow_html=True,
    )

    st.info(
        "This dashboard uses the 2023 validation split. "
        "It presents retrospective validation diagnostics, not final "
        "2024 test results or a live production monitoring feed."
    )

    try:
        y, cve_ids, model_names, score_matrix, saved_thresholds, metadata = (
            _safe_load(scores_path, metadata_path)
        )
    except Exception as exc:
        st.error("Could not load or validate the monitoring artifacts.")
        st.exception(exc)
        return

    total = len(y)
    positive = int(y.sum())
    negative = total - positive
    prevalence = positive / total

    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Validation records", f"{total:,}")
    c2.metric("KEV-positive", f"{positive:,}")
    c3.metric("Not KEV-positive", f"{negative:,}")
    c4.metric("Positive-label rate", f"{prevalence:.3%}")

    st.caption(
        f"Validation year: {metadata.get('validation_year', 'Unknown')} | "
        f"Unique CVE identifiers: {len(cve_ids):,} | "
        f"Transformed features: {metadata.get('transformed_feature_count', 'Unknown')}"
    )

    score_by_model = {
        name: score_matrix[:, index]
        for index, name in enumerate(model_names)
    }

    # Ranking metrics
    st.markdown("### Ranking performance")

    ranking_rows = []
    for name in model_names:
        values = score_by_model[name]
        ranking_rows.append({
            "Model": name,
            "ROC-AUC": roc_auc_score(y, values),
            "Average Precision": average_precision_score(y, values),
            "Mean score": float(np.mean(values)),
            "Median score": float(np.median(values)),
        })

    ranking_df = pd.DataFrame(ranking_rows).sort_values(
        "Average Precision", ascending=False
    )

    st.dataframe(
        ranking_df,
        width="stretch",
        hide_index=True,
        column_config={
            "ROC-AUC": st.column_config.NumberColumn(format="%.4f"),
            "Average Precision": st.column_config.NumberColumn(format="%.4f"),
            "Mean score": st.column_config.NumberColumn(format="%.4f"),
            "Median score": st.column_config.NumberColumn(format="%.4f"),
        },
    )

    st.caption(
        "Average Precision is useful for this highly imbalanced dataset. "
        f"The positive-label baseline is {prevalence:.3%}."
    )

    # Interactive threshold analysis
    st.markdown("### Interactive threshold analysis")

    selected_model = st.selectbox(
        "Select classifier",
        model_names,
        index=0,
        key="monitoring_selected_model",
    )

    default_threshold = saved_thresholds[selected_model]

    threshold = st.slider(
        "Decision threshold",
        min_value=0.0,
        max_value=1.0,
        value=float(default_threshold),
        step=0.000001,
        format="%.6f",
        key=f"monitoring_threshold_{selected_model}",
        help="Adjust the cutoff used to convert scores into binary predictions.",
    )

    selected_scores = score_by_model[selected_model]
    result = _metrics(y, selected_scores, threshold)

    m1, m2, m3, m4 = st.columns(4)
    m1.metric("Precision", f"{result['Precision']:.4f}")
    m2.metric("Recall", f"{result['Recall']:.4f}")
    m3.metric("F1-score", f"{result['F1']:.4f}")
    m4.metric("Flagged records", f"{result['Flagged']:,}")

    st.caption(
        f"Saved validation-tuned threshold: {default_threshold:.12f} | "
        f"Current interactive threshold: {threshold:.6f}"
    )
    st.markdown("#### Confusion matrix")

    cm = np.array([
        [result["TN"], result["FP"]],
        [result["FN"], result["TP"]],
    ])

    cm_fig = px.imshow(
        cm,
        x=["Predicted negative", "Predicted positive"],
        y=["Actual negative", "Actual positive"],
        text_auto=True,
        aspect="auto",
        color_continuous_scale="Blues",
        title=f"{selected_model} confusion matrix",
    )
    cm_fig.update_layout(
        template="plotly_dark",
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(0,0,0,0)",
    )
    st.plotly_chart(
        cm_fig, width="stretch",
        config={"displayModeBar": False},
    )

    # Threshold comparison using saved thresholds
    st.markdown("### All-model threshold comparison")

    threshold_rows = []
    for name in model_names:
        values = _metrics(
            y, score_by_model[name], saved_thresholds[name]
        )
        threshold_rows.append({
            "Model": name,
            "Threshold": saved_thresholds[name],
            "Precision": values["Precision"],
            "Recall": values["Recall"],
            "F1": values["F1"],
            "TP": values["TP"],
            "FP": values["FP"],
            "FN": values["FN"],
            "TN": values["TN"],
            "Flagged": values["Flagged"],
        })

    threshold_df = pd.DataFrame(threshold_rows)
    st.dataframe(
        threshold_df,
        width="stretch",
        hide_index=True,
        column_config={
            "Threshold": st.column_config.NumberColumn(format="%.12f"),
            "Precision": st.column_config.NumberColumn(format="%.4f"),
            "Recall": st.column_config.NumberColumn(format="%.4f"),
            "F1": st.column_config.NumberColumn(format="%.4f"),
        },
    )

    st.download_button(
        "Download threshold comparison CSV",
        data=threshold_df.to_csv(index=False).encode("utf-8"),
        file_name="validation_threshold_comparison.csv",
        mime="text/csv",
    )

    # Score distributions
    st.markdown("### Prediction-score distributions")

    distribution_data = pd.DataFrame({
        "Score": score_matrix.T.ravel(),
        "Model": np.repeat(model_names, total),
        "Actual label": np.tile(
            np.where(y == 1, "Listed in KEV", "Not listed in KEV"),
            len(model_names),
        ),
    })

    distribution_fig = px.histogram(
        distribution_data,
        x="Score",
        color="Actual label",
        facet_col="Model",
        facet_col_wrap=2,
        nbins=35,
        barmode="overlay",
        opacity=0.65,
        category_orders={"Model": model_names},
        color_discrete_map={
            "Not listed in KEV": "#3b9eff",
            "Listed in KEV": "#ff6b4a",
        },
        title="Validation score distributions by classifier",
    )
    distribution_fig.update_layout(
        template="plotly_dark",
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(0,0,0,0)",
        height=950,
    )
    st.plotly_chart(
        distribution_fig, width="stretch",
        config={"displayModeBar": False},
    )

    # Precision-recall curves
    st.markdown("### Precision-recall comparison")

    pr_fig = go.Figure()
    for name in model_names:
        precision_values, recall_values, _ = precision_recall_curve(
            y, score_by_model[name]
        )
        pr_fig.add_trace(go.Scatter(
            x=recall_values,
            y=precision_values,
            mode="lines",
            name=name,
        ))

    pr_fig.add_hline(
        y=prevalence,
        line_dash="dash",
        annotation_text=f"Positive baseline: {prevalence:.3%}",
    )
    pr_fig.update_layout(
        title="Precision-recall curves across six classifiers",
        xaxis_title="Recall",
        yaxis_title="Precision",
        xaxis_range=[0, 1],
        yaxis_range=[0, 1],
        template="plotly_dark",
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(0,0,0,0)",
    )
    st.plotly_chart(
        pr_fig, width="stretch",
        config={"displayModeBar": False},
    )

    # Limitations and methodology
    st.markdown("### Monitoring limitations")

    st.warning(
        "These are retrospective validation diagnostics. They do not measure "
        "live traffic, production latency, service errors, or feature drift. "
        "The saved thresholds were selected using this validation split, so "
        "threshold-based metrics here are diagnostic rather than an unbiased "
        "estimate of final generalization performance."
    )

    with st.expander("Methodology and artifact details"):
        st.markdown(f"""
        - Source: `data/processed/validation_scores.npz`
        - Metadata: `reports/validation_monitoring_metadata.json`
        - Validation year: {metadata.get('validation_year')}
        - Labels: `y_true`
        - Scores: one positive-class probability column per classifier
        - Thresholds: selected using validation F1
        - Model selection criterion: {metadata.get('model_selection_criterion')}
        - No model retraining occurs on this page.
        - The 2024 held-out test set is not loaded by this dashboard.
        - KEV membership is a catalog label, not proof of exploitation.
        """)
