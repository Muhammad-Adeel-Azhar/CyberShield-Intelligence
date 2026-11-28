
from pathlib import Path

import pandas as pd
import plotly.express as px
import streamlit as st


def render_model_comparison(validation_path):

    st.title("Model Comparison")
    st.caption(
        "Six-classifier comparison using validation-set results"
    )

    st.info(
        "All six classifiers are compared using the same validation "
        "evaluation framework. These results support model selection; "
        "they are not final test-set results."
    )

    path = Path(validation_path)

    if not path.exists():
        st.error(f"Validation report not found: {path}")
        return

    try:
        df = pd.read_csv(path)

        required_columns = [
            "validation_rank",
            "model",
            "avg_precision",
            "roc_auc",
            "best_f1",
            "best_f1_threshold",
            "best_f1_precision",
            "best_f1_recall",
            "train_seconds",
            "train_avg_precision",
        ]

        missing = [
            column for column in required_columns
            if column not in df.columns
        ]

        if missing:
            raise ValueError(
                f"Missing report columns: {', '.join(missing)}"
            )

        numeric_columns = [
            column for column in required_columns
            if column != "model"
        ]

        for column in numeric_columns:
            df[column] = pd.to_numeric(
                df[column], errors="coerce"
            )

        df = df.dropna(
            subset=[
                "validation_rank",
                "model",
                "avg_precision",
                "roc_auc",
                "best_f1",
            ]
        )

        df = df.sort_values("validation_rank")

        if df.empty:
            raise ValueError(
                "The validation report contains no usable rows."
            )

    except Exception as exc:
        st.error(
            "Unable to load the validation comparison report."
        )
        st.exception(exc)
        return

    # --------------------------------------------------
    # OVERVIEW
    # --------------------------------------------------

    st.markdown("### Validation overview")

    best_ap = df.loc[df["avg_precision"].idxmax()]
    best_roc = df.loc[df["roc_auc"].idxmax()]
    best_f1 = df.loc[df["best_f1"].idxmax()]

    c1, c2, c3, c4 = st.columns(4)

    c1.metric(
        "Classifiers compared",
        len(df)
    )

    c2.metric(
        "Best Average Precision",
        f"{best_ap['avg_precision']:.4f}",
        best_ap["model"]
    )

    c3.metric(
        "Best ROC-AUC",
        f"{best_roc['roc_auc']:.4f}",
        best_roc["model"]
    )

    c4.metric(
        "Best F1-score",
        f"{best_f1['best_f1']:.4f}",
        best_f1["model"]
    )

    # --------------------------------------------------
    # LEADERBOARD
    # --------------------------------------------------

    st.markdown("### Six-model validation leaderboard")

    display_df = df[
        [
            "validation_rank",
            "model",
            "avg_precision",
            "roc_auc",
            "best_f1",
            "best_f1_threshold",
            "best_f1_precision",
            "best_f1_recall",
            "train_seconds",
            "train_avg_precision",
        ]
    ].copy()

    display_df.columns = [
        "Rank",
        "Model",
        "Average Precision",
        "ROC-AUC",
        "Best F1",
        "F1 Threshold",
        "F1 Precision",
        "F1 Recall",
        "Training Time (s)",
        "Training AP",
    ]
    # Normalize missing values, including literal None strings.
    display_df = display_df.replace(
    ["None", "nan", "NaN", ""],
    pd.NA
)
    # Explicitly format missing values as N/A.
    # This avoids displaying None or NaN in Streamlit.

    number_formats = {
        "Average Precision": ".4f",
        "ROC-AUC": ".4f",
        "Best F1": ".4f",
        "F1 Threshold": ".5f",
        "F1 Precision": ".4f",
        "F1 Recall": ".4f",
        "Training Time (s)": ".2f",
        "Training AP": ".5f",
    }

    formatters = {
        column: (
            lambda value, fmt=fmt:
            "N/A" if pd.isna(value) else format(value, fmt)
        )
        for column, fmt in number_formats.items()
    }



# Replace missing values before displaying the table.
    display_df = display_df.astype(object)

    display_df = display_df.where(
    pd.notna(display_df),
    "N/A"
)

# Temporary diagnostic
    st.write(
    "Missing-value check:",
    display_df[
        ["Model", "Training Time (s)", "Training AP"]
    ].to_dict("records")
)

    st.dataframe(
    display_df,
    width="stretch",
    hide_index=True,
)


    st.caption(
        "Models are ranked by validation Average Precision. "
        "Missing training-time or training-score values are displayed as N/A."
    )

    # --------------------------------------------------
    # AVERAGE PRECISION
    # --------------------------------------------------

    st.markdown("### Average Precision comparison")

    ap_fig = px.bar(
        df.sort_values("avg_precision"),
        x="avg_precision",
        y="model",
        orientation="h",
        text="avg_precision",
        title="Validation Average Precision",
        labels={
            "avg_precision": "Average Precision",
            "model": "Classifier",
        },
    )

    ap_fig.update_traces(
        texttemplate="%{text:.4f}",
        textposition="outside",
        cliponaxis=False,
    )

    ap_fig.update_layout(
        template="plotly_dark",
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(0,0,0,0)",
        xaxis_rangemode="tozero",
    )

    st.plotly_chart(ap_fig, width="stretch")

    # --------------------------------------------------
    # ROC-AUC
    # --------------------------------------------------

    st.markdown("### ROC-AUC comparison")

    roc_fig = px.bar(
        df.sort_values("roc_auc"),
        x="roc_auc",
        y="model",
        orientation="h",
        text="roc_auc",
        title="Validation ROC-AUC",
        labels={
            "roc_auc": "ROC-AUC",
            "model": "Classifier",
        },
    )

    roc_fig.update_traces(
        texttemplate="%{text:.4f}",
        textposition="outside",
        cliponaxis=False,
    )

    roc_fig.update_layout(
        template="plotly_dark",
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(0,0,0,0)",
        xaxis_range=[0, 1],
    )

    st.plotly_chart(roc_fig, width="stretch")

    # --------------------------------------------------
    # F1 COMPARISON
    # --------------------------------------------------

    st.markdown("### Best F1-score comparison")

    f1_fig = px.bar(
        df.sort_values("best_f1"),
        x="best_f1",
        y="model",
        orientation="h",
        text="best_f1",
        title="Best validation F1-score",
        labels={
            "best_f1": "F1-score",
            "model": "Classifier",
        },
    )

    f1_fig.update_traces(
        texttemplate="%{text:.4f}",
        textposition="outside",
        cliponaxis=False,
    )

    f1_fig.update_layout(
        template="plotly_dark",
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(0,0,0,0)",
        xaxis_rangemode="tozero",
    )

    st.plotly_chart(f1_fig, width="stretch")

    # --------------------------------------------------
    # TRAINING TIME
    # --------------------------------------------------

    st.markdown("### Training-time comparison")

    time_df = df.dropna(
        subset=["train_seconds"]
    )

    if not time_df.empty:

        time_fig = px.bar(
            time_df.sort_values("train_seconds"),
            x="train_seconds",
            y="model",
            orientation="h",
            text="train_seconds",
            title="Recorded model training time",
            labels={
                "train_seconds": "Training time (seconds)",
                "model": "Classifier",
            },
        )

        time_fig.update_traces(
            texttemplate="%{text:.2f}s",
            textposition="outside",
            cliponaxis=False,
        )

        time_fig.update_layout(
            template="plotly_dark",
            paper_bgcolor="rgba(0,0,0,0)",
            plot_bgcolor="rgba(0,0,0,0)",
        )

        st.plotly_chart(
            time_fig,
            width="stretch"
        )

    else:
        st.warning(
            "Training-time values are unavailable."
        )

    # --------------------------------------------------
    # TRAINING VS VALIDATION AP
    # --------------------------------------------------

    st.markdown(
        "### Training versus validation Average Precision"
    )

    gap_df = df.dropna(
        subset=[
            "train_avg_precision",
            "avg_precision",
        ]
    ).copy()

    if not gap_df.empty:

        gap_df = gap_df.melt(
            id_vars=["model"],
            value_vars=[
                "train_avg_precision",
                "avg_precision",
            ],
            var_name="Dataset",
            value_name="Average Precision",
        )

        gap_df["Dataset"] = gap_df["Dataset"].map({
            "train_avg_precision": "Training",
            "avg_precision": "Validation",
        })

        gap_fig = px.bar(
            gap_df,
            x="model",
            y="Average Precision",
            color="Dataset",
            barmode="group",
            title="Training and validation AP",
            labels={
                "model": "Classifier"
            },
        )

        gap_fig.update_layout(
            template="plotly_dark",
            paper_bgcolor="rgba(0,0,0,0)",
            plot_bgcolor="rgba(0,0,0,0)",
        )

        st.plotly_chart(
            gap_fig,
            width="stretch"
        )

        st.caption(
            "A larger training-validation gap can indicate overfitting, "
            "but it is not proof by itself. kNN training AP is unavailable "
            "in the current report."
        )

    else:
        st.info(
            "Training Average Precision values are unavailable."
        )

    # --------------------------------------------------
    # INTERPRETATION
    # --------------------------------------------------

    st.markdown("### Model comparison interpretation")

    st.write(
        f"**Highest Average Precision:** {best_ap['model']} "
        f"({best_ap['avg_precision']:.4f})."
    )

    st.write(
        f"**Highest ROC-AUC:** {best_roc['model']} "
        f"({best_roc['roc_auc']:.4f})."
    )

    st.write(
        f"**Highest best-F1 score:** {best_f1['model']} "
        f"({best_f1['best_f1']:.4f})."
    )

    st.warning(
        "The dataset is highly imbalanced. Average Precision is used "
        "as the primary ranking metric. ROC-AUC and F1 provide "
        "additional perspectives; accuracy alone is insufficient."
    )

    with st.expander("Methodology and limitations"):

        st.markdown("""
        - Source: `reports/model_comparison_validation.csv`.
        - All six classifiers are compared using validation results.
        - Models are ranked by Average Precision.
        - F1 values and their thresholds come from validation tuning.
        - Threshold values are model-specific and should not be compared
          as if they were equivalent probability scales.
        - Missing values are displayed as N/A.
        - The untouched 2024 test set is not used for model selection.
        - Final generalization performance must be reported separately
          using the frozen test evaluation.
        - KEV membership is a catalog label, not proof that a
          vulnerability has or has not been exploited.
        """)
