"""Data cleaning and loading utilities."""

import logging
from pathlib import Path

import pandas as pd
import yaml

logger = logging.getLogger(__name__)


def load_from_csvs(config_path="config/config.yaml"):
    """Load all LOBs directly from CSVs and return combined DataFrame."""
    with open(config_path) as f:
        config = yaml.safe_load(f)
    raw_dir = Path(config["data"]["raw_dir"])
    frames = []
    for lob in config["data"]["lines_of_business"]:
        fp = raw_dir / lob["file"]
        if not fp.exists():
            logger.warning(f"File not found: {fp}")
            continue
        d = pd.read_csv(fp)
        d.columns = d.columns.str.strip()
        d["lob_name"] = lob["name"]
        d["lob_label"] = lob["label"]
        frames.append(d)
    if not frames:
        raise FileNotFoundError(f"No CSV files found in {raw_dir}")
    return pd.concat(frames, ignore_index=True)


def load_from_db(db_path="data/loss_reserve.db", dataset_id=None):
    """Load combined dataset from the SQLite database."""
    from sqlalchemy import select

    from src.database.engine import get_engine
    from src.database.models import Carrier, LineOfBusiness, LossData

    engine = get_engine(Path(db_path))
    stmt = (
        select(
            Carrier.grcode.label("GRCODE"),
            Carrier.grname.label("GRNAME"),
            LossData.accident_year.label("AccidentYear"),
            LossData.development_year.label("DevelopmentYear"),
            LossData.development_lag.label("DevelopmentLag"),
            LossData.incurred_losses.label("IncurredLosses"),
            LossData.cum_paid_loss.label("CumPaidLoss"),
            LossData.bulk_loss.label("BulkLoss"),
            LossData.earned_prem_dir.label("EarnedPremDIR"),
            LossData.earned_prem_ceded.label("EarnedPremCeded"),
            LossData.earned_prem_net.label("EarnedPremNet"),
            LossData.single.label("Single"),
            LossData.posted_reserves_2007.label("PostedReserves2007"),
            LineOfBusiness.name.label("lob_name"),
            LineOfBusiness.label.label("lob_label"),
        )
        .join(Carrier, LossData.carrier_id == Carrier.id)
        .join(LineOfBusiness, LossData.lob_id == LineOfBusiness.id)
    )
    if dataset_id is not None:
        stmt = stmt.where(LossData.dataset_id == dataset_id)

    with engine.connect() as conn:
        return pd.read_sql(stmt, conn)


def load_combined(path="data/processed/combined_schedule_p.parquet"):
    """Load combined dataset from DB, Parquet, or CSVs (in that order)."""
    db_path = Path("data/loss_reserve.db")
    if db_path.exists():
        try:
            df = load_from_db(str(db_path))
            if not df.empty:
                return df
        except (ImportError, OSError):
            logger.debug("DB load failed, falling back to file-based loading")

    filepath = Path(path)
    if filepath.exists():
        try:
            return pd.read_parquet(filepath)
        except ImportError:
            pass
    return load_from_csvs()


def list_carriers(df, lob_name=None):
    if lob_name:
        df = df[df["lob_name"] == lob_name]
    return df.groupby(["GRCODE", "GRNAME"]).size().reset_index(name="rows").sort_values("GRCODE")


def list_lobs(df):
    return df.groupby(["lob_name", "lob_label"]).agg(
        carriers=("GRCODE", "nunique"), rows=("GRCODE", "size")
    ).reset_index()


def get_earned_premium(df, grcode, lob_name):
    mask = (df["GRCODE"] == grcode)
    if "lob_name" in df.columns:
        mask = mask & (df["lob_name"] == lob_name)
    return df.loc[mask].groupby("AccidentYear")["EarnedPremNet"].first().sort_index()


def get_posted_reserves(df, grcode, lob_name):
    mask = (df["GRCODE"] == grcode)
    if "lob_name" in df.columns:
        mask = mask & (df["lob_name"] == lob_name)
    return df.loc[mask]["PostedReserves2007"].iloc[0]
