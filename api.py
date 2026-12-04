
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware


# ---------------------------------------------------------
# Paths and configuration
# ---------------------------------------------------------

ROOT = Path(__file__).resolve().parent

DATA_PATH = ROOT / "data" / "processed" / "model_dataset.parquet"

TIMELINE_PATH = (
    ROOT / "data" / "processed" / "nvd_kev_dataset.parquet"
)

app = FastAPI(
    title="CyberShield Intelligence API",
    description="Backend API for CyberShield Intelligence dashboard",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------
# Dataset loading
# ---------------------------------------------------------

@lru_cache(maxsize=1)
def load_dataset():
    if not DATA_PATH.exists():
        raise FileNotFoundError(
            f"Modeling dataset not found: {DATA_PATH}"
        )

    df = pd.read_parquet(DATA_PATH)

    required = {
        "cve_id",
        "is_kev",
        "cvss_base_score",
        "published_year",
        "attack_vector",
        "cwe_category",
    }

    missing = required - set(df.columns)

    if missing:
        raise ValueError(
            f"Dataset is missing required columns: {sorted(missing)}"
        )

    df["is_kev"] = (
        pd.to_numeric(df["is_kev"], errors="coerce")
        .fillna(0)
        .astype(int)
    )

    df["published_year"] = pd.to_numeric(
        df["published_year"], errors="coerce"
    )

    df["cvss_base_score"] = pd.to_numeric(
        df["cvss_base_score"], errors="coerce"
    )

    return df


@lru_cache(maxsize=1)
def load_timeline_dataset():
    if not TIMELINE_PATH.exists():
        return None

    df = pd.read_parquet(TIMELINE_PATH)

    required = {
        "cve_id",
        "kev_date_added",
        "is_kev",
    }

    if not required.issubset(df.columns):
        return None

    return df


# ---------------------------------------------------------
# Vendor intelligence
# ---------------------------------------------------------

def split_metadata_entities(value):
    """Parse vendor/product metadata into unique entity names."""
    import ast
    import json
    import re

    if value is None:
        return []

    if isinstance(value, (list, tuple, set, np.ndarray)):
        raw_items = list(value)
    else:
        raw = str(value).strip()

        if not raw or raw.lower() in {"nan", "none", "null", "[]"}:
            return []

        raw_items = None

        if raw.startswith(("[", "(")):
            for parser in (json.loads, ast.literal_eval):
                try:
                    parsed = parser(raw)
                    if isinstance(parsed, (list, tuple, set)):
                        raw_items = list(parsed)
                        break
                except Exception:
                    pass

        if raw_items is None:
            raw_items = re.split(r"[;|\n]+", raw)

    cleaned = []
    seen = set()

    for item in raw_items:
        name = str(item).strip().strip(" \t\r\n'\"{}")

        if not name or name.lower() in {"nan", "none", "null"}:
            continue

        key = name.casefold()

        if key not in seen:
            cleaned.append(name)
            seen.add(key)

    return cleaned


@lru_cache(maxsize=1)
def build_vendor_intelligence():
    source = load_timeline_dataset()

    if source is None:
        raise HTTPException(
            status_code=503,
            detail="Vendor intelligence dataset is unavailable."
        )

    required = {"cve_id", "is_kev", "vendors", "products"}

    missing = required - set(source.columns)

    if missing:
        raise HTTPException(
            status_code=500,
            detail=f"Vendor dataset missing columns: {sorted(missing)}"
        )

    kev = source.loc[
        pd.to_numeric(source["is_kev"], errors="coerce")
        .fillna(0)
        .eq(1)
    ].copy()

    if "cvss_v31_severity" not in kev.columns:
        kev["cvss_v31_severity"] = "Unknown"

    kev["cvss_v31_severity"] = (
        kev["cvss_v31_severity"]
        .fillna("Unknown")
        .astype(str)
        .str.upper()
        .replace({"NAN": "Unknown", "NONE": "Unknown", "": "Unknown"})
    )

    vendor_records = []
    product_records = []

    for row in kev[
        ["cve_id", "vendors", "products", "cvss_v31_severity"]
    ].itertuples(index=False):

        cve_id, vendors_value, products_value, severity = row

        vendors = split_metadata_entities(vendors_value)
        products = split_metadata_entities(products_value)

        for vendor in vendors:
            vendor_records.append((cve_id, vendor, severity))

        for product in products:
            product_records.append((cve_id, product, severity))

    vendor_rows = pd.DataFrame(
        vendor_records,
        columns=["cve_id", "vendor", "severity"]
    )

    product_rows = pd.DataFrame(
        product_records,
        columns=["cve_id", "product", "severity"]
    )

    if not vendor_rows.empty:
        vendor_rows = vendor_rows.drop_duplicates(
            ["cve_id", "vendor"]
        )

    if not product_rows.empty:
        product_rows = product_rows.drop_duplicates(
            ["cve_id", "product"]
        )

    return kev, vendor_rows, product_rows


# ---------------------------------------------------------
# Vendor intelligence API
# ---------------------------------------------------------

@app.get("/api/vendors/overview")
def vendor_overview(
    q: str | None = Query(default=None, max_length=150),
    limit: int = Query(default=50, ge=1, le=200),
):
    try:
        kev, vendor_rows, product_rows = build_vendor_intelligence()

        search = q.strip().casefold() if q and q.strip() else None

        if search:
            matching_vendors = vendor_rows[
                vendor_rows["vendor"].str.casefold().str.contains(
                    search, regex=False
                )
            ].copy()
        else:
            matching_vendors = vendor_rows.copy()

        severity_names = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "UNKNOWN"]

        if matching_vendors.empty:
            vendor_summary = pd.DataFrame(
                columns=["vendor", "cve_count"]
            )
        else:
            vendor_summary = (
                matching_vendors.groupby("vendor")
                .agg(
                    cve_count=("cve_id", "nunique"),
                    critical=("severity", lambda s: int((s == "CRITICAL").sum())),
                    high=("severity", lambda s: int((s == "HIGH").sum())),
                    medium=("severity", lambda s: int((s == "MEDIUM").sum())),
                    low=("severity", lambda s: int((s == "LOW").sum())),
                    unknown=("severity", lambda s: int((s == "UNKNOWN").sum())),
                )
                .reset_index()
                .sort_values("cve_count", ascending=False)
            )

        vendors = vendor_summary.head(limit).to_dict(orient="records")

        if search:
            matching_products = product_rows[
                product_rows["product"].str.casefold().str.contains(
                    search, regex=False
                )
            ].copy()

            # Include products associated with matching vendors too.
            vendor_cves = set(matching_vendors["cve_id"].unique())

            related_products = product_rows[
                product_rows["cve_id"].isin(vendor_cves)
            ]

            matching_products = pd.concat(
                [matching_products, related_products],
                ignore_index=True
            ).drop_duplicates(["cve_id", "product"])
        else:
            matching_products = product_rows.copy()

        product_summary = (
            matching_products.groupby("product")
            .agg(cve_count=("cve_id", "nunique"))
            .reset_index()
            .sort_values("cve_count", ascending=False)
            .head(limit)
        ) if not matching_products.empty else pd.DataFrame(
            columns=["product", "cve_count"]
        )

        recent_records = []

        if search and not matching_vendors.empty:
            matching_cves = set(matching_vendors["cve_id"].unique())

            detail_columns = [
                col for col in [
                    "cve_id",
                    "kev_date_added",
                    "cvss_v31_severity",
                    "cvss_v31_score",
                    "published",
                    "vendors",
                    "products",
                ]
                if col in kev.columns
            ]

            details = kev[
                kev["cve_id"].isin(matching_cves)
            ][detail_columns].drop_duplicates("cve_id")

            for record in details.head(100).to_dict(orient="records"):
                for key, value in record.items():
                    if pd.isna(value):
                        record[key] = None
                    elif isinstance(value, np.generic):
                        record[key] = value.item()

                recent_records.append(record)

        severity_distribution = {
            severity: int(
                (kev["cvss_v31_severity"] == severity).sum()
            )
            for severity in severity_names
        }

        return {
            "summary": {
                "kev_records": int(len(kev)),
                "vendors_with_metadata": int(vendor_rows["vendor"].nunique()),
                "products_with_metadata": int(product_rows["product"].nunique()),
                "vendor_cve_associations": int(len(vendor_rows)),
                "product_cve_associations": int(len(product_rows)),
            },
            "severity_distribution": severity_distribution,
            "vendors": vendors,
            "products": product_summary.to_dict(orient="records"),
            "matching_cves": recent_records,
            "filters": {
                "q": q,
                "limit": limit,
            },
            "data_source": "Local NVD/KEV timeline dataset",
        }

    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Vendor intelligence error: {str(exc)}"
        )

# ---------------------------------------------------------
# Health endpoint
# ---------------------------------------------------------

@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "service": "CyberShield Intelligence API",
        "dataset_available": DATA_PATH.exists(),
        "timeline_dataset_available": TIMELINE_PATH.exists(),
    }


# ---------------------------------------------------------
# Executive Dashboard
# ---------------------------------------------------------

@app.get("/api/dashboard/overview")
def dashboard_overview(
    year_from: int | None = Query(default=None),
    year_to: int | None = Query(default=None),
    attack_vector: str | None = Query(default=None),
):
    try:
        df = load_dataset().copy()

        available_years = df["published_year"].dropna()

        if available_years.empty:
            raise ValueError("No valid publication years found.")

        min_year = int(available_years.min())
        max_year = int(available_years.max())

        start_year = min_year if year_from is None else year_from
        end_year = max_year if year_to is None else year_to

        if start_year > end_year:
            raise HTTPException(
                status_code=400,
                detail="year_from cannot be greater than year_to",
            )

        if start_year < min_year or end_year > max_year:
            raise HTTPException(
                status_code=400,
                detail=f"Year range must be between {min_year} and {max_year}.",
            )

        df = df[
            df["published_year"].between(
                start_year, end_year
            )
        ]

        if attack_vector:
            df = df[
                df["attack_vector"].astype(str).str.casefold()
                == attack_vector.casefold()
            ]

        total_records = len(df)
        kev_df = df[df["is_kev"] == 1]
        non_kev_df = df[df["is_kev"] == 0]

        kev_records = len(kev_df)
        non_kev_records = len(non_kev_df)

        kev_rate = (
            kev_records / total_records * 100
            if total_records else 0
        )

        mean_cvss_kev = kev_df["cvss_base_score"].mean()

        # Severity distribution
        bins = [-0.01, 3.95, 6.95, 8.95, 10.0]
        labels = ["Low", "Medium", "High", "Critical"]

        df["severity_band"] = pd.cut(
            df["cvss_base_score"],
            bins=bins,
            labels=labels,
        )

        severity_mix = {}

        for label, subset in [
            ("non_kev", non_kev_df),
            ("kev", kev_df),
        ]:
            counts = (
                df.loc[subset.index, "severity_band"]
                .value_counts(normalize=True)
                .reindex(labels, fill_value=0)
                * 100
            )

            severity_mix[label] = {
                severity: round(float(value), 2)
                for severity, value in counts.items()
            }

        # Yearly vulnerability trend
        yearly = (
            df.dropna(subset=["published_year"])
            .groupby("published_year")
            .agg(
                vulnerabilities=("cve_id", "count"),
                kev=("is_kev", "sum"),
            )
            .reset_index()
        )

        yearly_trend = [
            {
                "year": int(row.published_year),
                "vulnerabilities": int(row.vulnerabilities),
                "kev": int(row.kev),
            }
            for row in yearly.itertuples(index=False)
        ]

        # Class distribution
        class_distribution = {
            "kev": kev_records,
            "non_kev": non_kev_records,
        }

        # CVSS histogram
        valid_cvss = df["cvss_base_score"].dropna()

        histogram = []

        if not valid_cvss.empty:
            counts, edges = np.histogram(
                valid_cvss,
                bins=20,
                range=(0, 10),
            )

            histogram = [
                {
                    "range_start": round(float(edges[i]), 2),
                    "range_end": round(float(edges[i + 1]), 2),
                    "count": int(counts[i]),
                }
                for i in range(len(counts))
            ]

        # Attack vector statistics
        attack_stats = (
            df.groupby("attack_vector", dropna=False)
            .agg(
                records=("cve_id", "count"),
                kev=("is_kev", "sum"),
            )
            .reset_index()
        )

        attack_stats["kev_rate"] = (
            attack_stats["kev"]
            / attack_stats["records"].replace(0, np.nan)
            * 100
        )

        attack_vector_stats = [
            {
                "attack_vector": (
                    str(row.attack_vector)
                    if pd.notna(row.attack_vector)
                    else "Unknown"
                ),
                "records": int(row.records),
                "kev": int(row.kev),
                "kev_rate": round(
                    float(row.kev_rate)
                    if pd.notna(row.kev_rate) else 0,
                    2,
                ),
            }
            for row in attack_stats.sort_values(
                "kev_rate", ascending=False, na_position="last"
            ).itertuples(index=False)
        ]

        # Top CWE categories among KEV records
        top_cwe_counts = (
            kev_df["cwe_category"]
            .fillna("Unknown")
            .astype(str)
            .value_counts()
            .head(8)
        )

        top_cwe = [
            {
                "cwe_category": str(name),
                "count": int(count),
            }
            for name, count in top_cwe_counts.items()
        ]

        # KEV catalog activity from the full timeline dataset
        timeline = load_timeline_dataset()

        kev_activity = None

        if timeline is not None:
            timeline = timeline[
                pd.to_numeric(
                    timeline["is_kev"], errors="coerce"
                ).eq(1)
            ].copy()

            timeline["added"] = pd.to_datetime(
                timeline["kev_date_added"],
                errors="coerce",
                utc=True,
            )

            timeline = timeline.dropna(subset=["added"])

            if not timeline.empty:
                monthly = (
                    timeline.set_index("added")
                    .resample("MS")
                    .size()
                    .rename("additions")
                    .reset_index()
                    .tail(48)
                )

                monthly_additions = [
                    {
                        "month": row.added.strftime("%Y-%m-%d"),
                        "additions": int(row.additions),
                    }
                    for row in monthly.itertuples(index=False)
                ]

                recent = (
                    timeline.sort_values(
                        "added", ascending=False
                    )
                    .head(8)
                )

                recent_additions = []

                for row in recent.itertuples(index=False):
                    recent_additions.append({
                        "cve_id": str(row.cve_id),
                        "date_added": row.added.strftime("%Y-%m-%d"),
                        "severity": (
                            str(getattr(row, "cvss_v31_severity", "Unknown"))
                            if pd.notna(
                                getattr(row, "cvss_v31_severity", None)
                            )
                            else "Unknown"
                        ),
                        "vendor": (
                            str(getattr(row, "vendors", "Unknown"))
                            if pd.notna(getattr(row, "vendors", None))
                            else "Unknown"
                        ),
                    })

                kev_activity = {
                    "monthly_additions": monthly_additions,
                    "recent_additions": recent_additions,
                }

        return {
            "filters": {
                "year_from": start_year,
                "year_to": end_year,
                "attack_vector": attack_vector,
            },
            "summary": {
                "total_records": total_records,
                "kev_records": kev_records,
                "non_kev_records": non_kev_records,
                "kev_rate": round(kev_rate, 2),
                "mean_cvss_kev": (
                    round(float(mean_cvss_kev), 2)
                    if pd.notna(mean_cvss_kev)
                    else None
                ),
            },
            "year_range": {
                "minimum": min_year,
                "maximum": max_year,
            },
            "class_distribution": class_distribution,
            "severity_mix": severity_mix,
            "yearly_trend": yearly_trend,
            "cvss_distribution": histogram,
            "attack_vector_stats": attack_vector_stats,
            "top_cwe": top_cwe,
            "kev_activity": kev_activity,
            "methodology": (
                "KEV membership represents inclusion in the CISA "
                "Known Exploited Vulnerabilities catalog snapshot. "
                "Not being listed does not prove a vulnerability "
                "has never been exploited."
            ),
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Dashboard calculation failed: {str(exc)}",
        ) from exc

# ---------------------------------------------------------
# Vulnerability Explorer
# ---------------------------------------------------------

@lru_cache(maxsize=1)
def load_vulnerability_records():
    """
    Join the modeling dataset with NVD/KEV metadata.
    The modeling dataset remains the authoritative record set.
    """
    model_df = load_dataset().copy()
    timeline_df = load_timeline_dataset()

    if timeline_df is None:
        raise FileNotFoundError(
            "The NVD/KEV dataset is required for vulnerability details."
        )

    detail_columns = [
        "cve_id",
        "description",
        "vendors",
        "products",
        "vuln_status",
        "last_modified",
        "source_identifier",
        "cvss_v31_score",
        "cvss_v31_severity",
        "cvss_v31_vector",
        "cvss_v30_score",
        "cvss_v30_severity",
        "cvss_v40_score",
        "cvss_v40_severity",
        "cwe_ids",
        "n_cpe_matches",
        "n_references",
        "kev_date_added",
        "nvd_cisa_exploit_add",
    ]

    available_columns = [
        column for column in detail_columns
        if column in timeline_df.columns
    ]

    details = timeline_df[available_columns].copy()

    # Keep one metadata record per CVE.
    details = details.drop_duplicates(
        subset=["cve_id"],
        keep="first",
    )

    records = model_df.merge(
        details,
        on="cve_id",
        how="left",
        validate="one_to_one",
    )

    records["severity"] = pd.cut(
        records["cvss_base_score"],
        bins=[-0.01, 3.95, 6.95, 8.95, 10.0],
        labels=["Low", "Medium", "High", "Critical"],
    ).astype("object")

    records["severity"] = records["severity"].fillna("Unknown")

    return records


def vulnerability_json_value(value):
    """Convert pandas and NumPy values into JSON-safe values."""
    if value is None or pd.isna(value):
        return None

    if isinstance(value, (pd.Timestamp, np.datetime64)):
        return pd.Timestamp(value).isoformat()

    if isinstance(value, (np.integer,)):
        return int(value)

    if isinstance(value, (np.floating,)):
        return float(value)

    if isinstance(value, (np.bool_,)):
        return bool(value)

    return value


def vulnerability_record_to_dict(row):
    """Convert a vulnerability row to a JSON-safe dictionary."""
    return {
        key: vulnerability_json_value(value)
        for key, value in row.items()
    }


@app.get("/api/vulnerabilities")
def get_vulnerabilities(
    q: str | None = Query(default=None, max_length=200),
    kev: str = Query(default="all"),
    year_from: int | None = Query(default=None),
    year_to: int | None = Query(default=None),
    attack_vector: str | None = Query(default=None),
    severity: str | None = Query(default=None),
    vendor: str | None = Query(default=None, max_length=150),
    sort_by: str = Query(default="published"),
    sort_order: str = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
):
    try:
        df = load_vulnerability_records().copy()

        # Validate KEV filter.
        if kev not in {"all", "kev", "non_kev"}:
            raise HTTPException(
                status_code=400,
                detail="kev must be all, kev, or non_kev.",
            )

        if kev == "kev":
            df = df[df["is_kev"] == 1]
        elif kev == "non_kev":
            df = df[df["is_kev"] == 0]

        # Publication year.
        if year_from is not None:
            df = df[df["published_year"] >= year_from]

        if year_to is not None:
            df = df[df["published_year"] <= year_to]

        if (
            year_from is not None
            and year_to is not None
            and year_from > year_to
        ):
            raise HTTPException(
                status_code=400,
                detail="year_from cannot exceed year_to.",
            )

        # Attack vector.
        if attack_vector and attack_vector.lower() != "all":
            df = df[
                df["attack_vector"].astype(str).str.casefold()
                == attack_vector.casefold()
            ]

        # Severity.
        if severity and severity.lower() != "all":
            df = df[
                df["severity"].astype(str).str.casefold()
                == severity.casefold()
            ]

        # Vendor.
        if vendor:
            vendor_mask = (
                df["vendors"]
                .fillna("")
                .astype(str)
                .str.contains(vendor, case=False, regex=False)
            )
            df = df[vendor_mask]

        # Search CVE ID, description, vendor, product, and CWE.
        if q and q.strip():
            term = q.strip()

            searchable_columns = [
                "cve_id",
                "description",
                "vendors",
                "products",
                "cwe_category",
                "cwe_ids",
            ]

            search_mask = pd.Series(
                False,
                index=df.index,
            )

            for column in searchable_columns:
                if column in df.columns:
                    search_mask |= (
                        df[column]
                        .fillna("")
                        .astype(str)
                        .str.contains(
                            term,
                            case=False,
                            regex=False,
                        )
                    )

            df = df[search_mask]

        # Sorting.
        allowed_sort_columns = {
            "published": "published",
            "cvss": "cvss_base_score",
            "cve_id": "cve_id",
            "year": "published_year",
        }

        if sort_by not in allowed_sort_columns:
            raise HTTPException(
                status_code=400,
                detail="Unsupported sort_by value.",
            )

        if sort_order not in {"asc", "desc"}:
            raise HTTPException(
                status_code=400,
                detail="sort_order must be asc or desc.",
            )

        sort_column = allowed_sort_columns[sort_by]

        df = df.sort_values(
            sort_column,
            ascending=(sort_order == "asc"),
            na_position="last",
        )

        total_records = len(df)
        total_pages = (
            (total_records + page_size - 1) // page_size
        )

        start = (page - 1) * page_size
        end = start + page_size

        page_df = df.iloc[start:end]

        records = [
            vulnerability_record_to_dict(row)
            for row in page_df.to_dict(orient="records")
        ]

        return {
            "records": records,
            "pagination": {
                "page": page,
                "page_size": page_size,
                "total_records": total_records,
                "total_pages": total_pages,
                "has_next": page < total_pages,
                "has_previous": page > 1,
            },
            "filters": {
                "q": q,
                "kev": kev,
                "year_from": year_from,
                "year_to": year_to,
                "attack_vector": attack_vector,
                "severity": severity,
                "vendor": vendor,
            },
            "data_source": {
                "modeling_records": len(load_dataset()),
                "metadata_records": len(load_timeline_dataset()),
                "description": (
                    "Modeling dataset joined with NVD/KEV metadata "
                    "using CVE identifiers."
                ),
            },
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Vulnerability search failed: {str(exc)}",
        ) from exc


@app.get("/api/vulnerabilities/{cve_id}")
def get_vulnerability_detail(cve_id: str):
    try:
        df = load_vulnerability_records()

        matched = df[
            df["cve_id"].astype(str).str.upper()
            == cve_id.strip().upper()
        ]

        if matched.empty:
            raise HTTPException(
                status_code=404,
                detail=f"{cve_id} was not found in the modeling dataset.",
            )

        record = matched.iloc[0]

        return {
            "record": vulnerability_record_to_dict(
                record.to_dict()
            ),
            "data_source": "model_dataset.parquet + nvd_kev_dataset.parquet",
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Vulnerability detail lookup failed: {str(exc)}",
        ) from exc

# ---------------------------------------------------------
# Saved-model prediction API
# ---------------------------------------------------------

from pydantic import BaseModel, Field
import joblib


MODEL_DIR = ROOT / "models"

PREDICTION_MODELS = {
    "knn": "knn.joblib",
    "decision_tree": "decision_tree.joblib",
    "random_forest": "random_forest.joblib",
    "gradient_boosting": "gradient_boosting.joblib",
    "adaboost": "adaboost.joblib",
    "mlp": "mlp.joblib",
}

PREDICTION_THRESHOLDS = {
    "knn": 0.04110099747776985,
    "decision_tree": 0.9116730093955994,
    "random_forest": 0.6945779323577881,
    "gradient_boosting": 0.7508875727653503,
    "adaboost": 0.5684453845024109,
    "mlp": 0.9097841382026672,
}


class VulnerabilityPredictionInput(BaseModel):
    model: str = "random_forest"

    cvss_base_score: float = Field(ge=0, le=10)
    desc_words: int = Field(ge=0)
    desc_chars: int = Field(ge=0)
    published_year: int = Field(ge=1980, le=2100)

    attack_vector: str
    attack_complexity: str
    privileges_required: str
    user_interaction: str
    scope: str
    confidentiality_impact: str
    integrity_impact: str
    availability_impact: str
    cwe_category: str


@lru_cache(maxsize=1)
def load_prediction_preprocessor():
    path = MODEL_DIR / "preprocessor.joblib"

    if not path.exists():
        raise FileNotFoundError(f"Preprocessor not found: {path}")

    return joblib.load(path)


@lru_cache(maxsize=6)
def load_prediction_model(model_name: str):
    if model_name not in PREDICTION_MODELS:
        raise ValueError("Unsupported model selection.")

    path = MODEL_DIR / PREDICTION_MODELS[model_name]

    if not path.exists():
        raise FileNotFoundError(f"Saved model not found: {path}")

    return joblib.load(path)


@app.get("/api/prediction/options")
def prediction_options():
    try:
        preprocessor = load_prediction_preprocessor()

        categorical_transformer = next(
            transformer
            for name, transformer, columns
            in preprocessor.transformers_
            if name == "cat"
        )

        encoder = categorical_transformer.named_steps["onehot"]

        categorical_names = [
            "attack_vector",
            "attack_complexity",
            "privileges_required",
            "user_interaction",
            "scope",
            "confidentiality_impact",
            "integrity_impact",
            "availability_impact",
            "cwe_category",
        ]

        categories = {
            name: sorted(str(value) for value in values)
            for name, values in zip(
                categorical_names,
                encoder.categories_,
            )
        }

        return {
            "categorical_options": categories,
            "numeric_features": [
                "cvss_base_score",
                "desc_words",
                "desc_chars",
                "published_year",
            ],
            "transformed_feature_count": len(
                preprocessor.get_feature_names_out()
            ),
            "available_models": list(PREDICTION_MODELS.keys()),
            "thresholds": PREDICTION_THRESHOLDS,
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Could not load prediction options: {str(exc)}",
        )


@app.post("/api/prediction/predict")
def predict_vulnerability(data: VulnerabilityPredictionInput):
    try:
        model_name = data.model.strip().lower()

        if model_name not in PREDICTION_MODELS:
            raise HTTPException(
                status_code=400,
                detail="Select one of the six available classifiers.",
            )

        input_columns = [
            "cvss_base_score",
            "desc_words",
            "desc_chars",
            "published_year",
            "attack_vector",
            "attack_complexity",
            "privileges_required",
            "user_interaction",
            "scope",
            "confidentiality_impact",
            "integrity_impact",
            "availability_impact",
            "cwe_category",
        ]

        input_values = data.model_dump(exclude={"model"})

        input_df = pd.DataFrame(
            [[input_values[column] for column in input_columns]],
            columns=input_columns,
        )

        preprocessor = load_prediction_preprocessor()
        transformed = preprocessor.transform(input_df)

        if transformed.shape[1] != 162:
            raise ValueError(
                "Unexpected transformed feature count: "
                f"{transformed.shape[1]} (expected 162)."
            )

        classifier = load_prediction_model(model_name)

        probability = float(
            classifier.predict_proba(transformed)[0, 1]
        )

        threshold = PREDICTION_THRESHOLDS[model_name]
        prediction = int(probability >= threshold)

        return {
            "model": model_name,
            "probability": probability,
            "threshold": threshold,
            "prediction": prediction,
            "result": (
                "Predicted KEV-label membership"
                if prediction == 1
                else "Not predicted as KEV-label membership"
            ),
            "target": (
                "Membership in the dated CISA KEV snapshot "
                "used for the research labels"
            ),
            "transformed_feature_count": int(transformed.shape[1]),
            "evaluation_context": "Threshold selected using 2023 validation data",
            "warning": (
                "Research estimate only. This result is not proof "
                "that a vulnerability is or is not being exploited."
            ),
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Prediction failed: {str(exc)}",
        ) from exc
