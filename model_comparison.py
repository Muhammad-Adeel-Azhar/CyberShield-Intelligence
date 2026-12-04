
from pathlib import Path

import pandas as pd
import plotly.express as px
import streamlit as st


def render_model_comparison(validation_path):

    st.title("Model Comparison")
    st.caption(
        "Six-classifier comparison using validation results "
        "and measured model benchmarks"
    )

    st.info(
        "Validation metrics support model selection. Performance "
        "benchmarks measure prediction latency, serialized model size "
        "and approximate memory usage. These are not final test results."
    )

    path = Path(validation_path)

    if not path.exists():
        st.error(f"Validation report not found: {path}")
        return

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
        "benchmark_records",
        "timed_runs",
        "prediction_seconds_median",
        "prediction_ms_per_record",
        "disk_size_mb",
        "memory_increment_mb",
        "memory_measurement",
    ]

    try:
        df = pd.read_csv(path)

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
            if column not in ("model", "memory_measurement")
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
        ).sort_values("validation_rank")

        if df.empty:
            raise ValueError(
                "The validation report contains no usable rows."
            )

        if df["model"].duplicated().any():
            raise ValueError(
                "The comparison report contains duplicate model rows."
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

    c1.metric("Classifiers compared", len(df))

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
    # VALIDATION LEADERBOARD
    # --------------------------------------------------

    st.markdown("### Six-model validation leaderboard")

    leaderboard_columns = [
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

    display_df = df[leaderboard_columns].copy()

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

    display_df = display_df.astype(object).where(
        pd.notna(display_df), "N/A"
    )

    st.dataframe(
        display_df,
        width="stretch",
        hide_index=True,
    )

    st.caption(
        "Models are ranked by validation Average Precision. "
        "kNN and Decision Tree training times are unavailable "
        "in their original tuning reports."
    )

    # --------------------------------------------------
    # REUSABLE CHART STYLE
    # --------------------------------------------------

    def style_chart(fig):
        fig.update_layout(
            template="plotly_dark",
            paper_bgcolor="rgba(0,0,0,0)",
            plot_bgcolor="rgba(0,0,0,0)",
        )
        return fig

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

    ap_fig.update_layout(xaxis_rangemode="tozero")

    st.plotly_chart(
        style_chart(ap_fig),
        width="stretch"
    )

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

    roc_fig.update_layout(xaxis_range=[0, 1])

    st.plotly_chart(
        style_chart(roc_fig),
        width="stretch"
    )

    # --------------------------------------------------
    # F1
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

    f1_fig.update_layout(xaxis_rangemode="tozero")

    st.plotly_chart(
        style_chart(f1_fig),
        width="stretch"
    )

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

        st.plotly_chart(
            style_chart(time_fig),
            width="stretch"
        )

        st.caption(
            "Only recorded training times are displayed. "
            "Missing values are not estimated."
        )

    else:
        st.warning("Training-time values are unavailable.")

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
            labels={"model": "Classifier"},
        )

        st.plotly_chart(
            style_chart(gap_fig),
            width="stretch"
        )

        st.caption(
            "A larger training-validation gap can indicate "
            "overfitting, but is not proof by itself."
        )

    else:
        st.info(
            "Training Average Precision values are unavailable."
        )

    # --------------------------------------------------
    # PREDICTION LATENCY
    # --------------------------------------------------

    st.markdown("### Prediction latency comparison")

    latency_df = df.dropna(
        subset=["prediction_ms_per_record"]
    ).copy()

    if not latency_df.empty:

        latency_fig = px.bar(
            latency_df.sort_values("prediction_ms_per_record"),
            x="prediction_ms_per_record",
            y="model",
            orientation="h",
            text="prediction_ms_per_record",
            title="Median prediction latency per record",
            labels={
                "prediction_ms_per_record": "Milliseconds per record",
                "model": "Classifier",
            },
        )

        latency_fig.update_traces(
            texttemplate="%{text:.4f} ms",
            textposition="outside",
            cliponaxis=False,
        )

        latency_fig.update_layout(
            xaxis_rangemode="tozero"
        )

        st.plotly_chart(
            style_chart(latency_fig),
            width="stretch"
        )

    else:
        st.warning("Prediction latency measurements are unavailable.")

    # --------------------------------------------------
    # SERIALIZED MODEL SIZE
    # --------------------------------------------------

    st.markdown("### Serialized model size comparison")

    size_df = df.dropna(
        subset=["disk_size_mb"]
    ).copy()

    if not size_df.empty:

        size_fig = px.bar(
            size_df.sort_values("disk_size_mb"),
            x="disk_size_mb",
            y="model",
            orientation="h",
            text="disk_size_mb",
            title="Saved model artifact size",
            labels={
                "disk_size_mb": "Serialized size (MB)",
                "model": "Classifier",
            },
        )

        size_fig.update_traces(
            texttemplate="%{text:.3f} MB",
            textposition="outside",
            cliponaxis=False,
        )

        size_fig.update_layout(
            xaxis_rangemode="tozero"
        )

        st.plotly_chart(
            style_chart(size_fig),
            width="stretch"
        )

    else:
        st.warning("Serialized model-size measurements are unavailable.")

    # --------------------------------------------------
    # MEMORY
    # --------------------------------------------------

    st.markdown("### Approximate memory usage comparison")

    memory_df = df.dropna(
        subset=["memory_increment_mb"]
    ).copy()

    if not memory_df.empty:

        memory_fig = px.bar(
            memory_df.sort_values("memory_increment_mb"),
            x="memory_increment_mb",
            y="model",
            orientation="h",
            text="memory_increment_mb",
            title="Process RSS increment after model loading",
            labels={
                "memory_increment_mb": "Approximate memory increment (MB)",
                "model": "Classifier",
            },
        )

        memory_fig.update_traces(
            texttemplate="%{text:.2f} MB",
            textposition="outside",
            cliponaxis=False,
        )

        memory_fig.update_layout(
            xaxis_rangemode="tozero"
        )

        st.plotly_chart(
            style_chart(memory_fig),
            width="stretch"
        )

    else:
        st.warning("Memory measurements are unavailable.")

    # --------------------------------------------------
    # BENCHMARK TABLE
    # --------------------------------------------------

    st.markdown("### Benchmark measurements")

    benchmark_columns = [
        "model",
        "benchmark_records",
        "timed_runs",
        "prediction_seconds_median",
        "prediction_ms_per_record",
        "disk_size_mb",
        "memory_increment_mb",
    ]

    benchmark_display = df[benchmark_columns].copy()

    benchmark_display.columns = [
        "Model",
        "Records",
        "Timed Runs",
        "Median Prediction Time (s)",
        "Latency (ms/record)",
        "Disk Size (MB)",
        "Memory Increment (MB)",
    ]

    benchmark_display = benchmark_display.astype(object).where(
        pd.notna(benchmark_display), "N/A"
    )

    st.dataframe(
        benchmark_display,
        width="stretch",
        hide_index=True,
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
        "The dataset is highly imbalanced. Average Precision is "
        "the primary ranking metric. ROC-AUC and F1 provide "
        "additional perspectives; accuracy alone is insufficient."
    )

    # --------------------------------------------------
    # METHODOLOGY
    # --------------------------------------------------

    with st.expander("Methodology and limitations"):

        st.markdown("""
        **Validation evaluation**

        - Source: `reports/model_comparison_validation.csv`.
        - All six classifiers are compared using validation results.
        - Models are ranked by validation Average Precision.
        - F1 values and thresholds come from validation tuning.
        - Threshold values are model-specific and should not be
          compared as if they were equivalent probability scales.
        - The untouched 2024 test set is not used for model selection.

        **Performance benchmark**

        - Source: `reports/model_benchmark_validation.csv`.
        - Prediction benchmark used 200 records from the 2023
          validation partition.
        - Three timed prediction runs were performed per model.
        - One warm-up run was excluded from timing.
        - Median prediction time and per-record latency are reported.
        - Serialized size is the saved `.joblib` file size.
        - Memory increment is process RSS after loading minus
          baseline process RSS. It is approximate and includes
          Python and library memory allocations.
        - Benchmark values are recorded measurements, not
          guaranteed production performance.

        **Limitations**

        - kNN and Decision Tree training times are unavailable
          in their original tuning reports.
        - Missing training measurements are not estimated.
        - Benchmark timing can vary with hardware and system load.
        - Final generalization performance must be reported separately
          using the frozen test evaluation.
        - KEV membership is a catalog label, not proof that a
          vulnerability has or has not been exploited.
        """)
