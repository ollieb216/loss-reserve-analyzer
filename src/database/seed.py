"""Seed the database from existing CSV files."""

import logging

import yaml

from src.database.engine import get_session, init_db
from src.database.models import Carrier, Dataset, LineOfBusiness, LossData
from src.transform.clean import load_from_csvs

logger = logging.getLogger(__name__)

CSV_TO_MODEL_COLUMNS = {
    "AccidentYear": "accident_year",
    "DevelopmentYear": "development_year",
    "DevelopmentLag": "development_lag",
    "IncurredLosses": "incurred_losses",
    "CumPaidLoss": "cum_paid_loss",
    "BulkLoss": "bulk_loss",
    "EarnedPremDIR": "earned_prem_dir",
    "EarnedPremCeded": "earned_prem_ceded",
    "EarnedPremNet": "earned_prem_net",
    "Single": "single",
    "PostedReserves2007": "posted_reserves_2007",
}


def seed_from_csvs(config_path="config/config.yaml"):
    """Load all CSV data and insert into the database."""
    engine = init_db()
    session = get_session(engine)

    try:
        df = load_from_csvs(config_path)

        with open(config_path) as f:
            config = yaml.safe_load(f)

        # Upsert carriers
        carrier_map = {}
        for grcode, grname in df[["GRCODE", "GRNAME"]].drop_duplicates().values:
            grcode = int(grcode)
            existing = session.query(Carrier).filter_by(grcode=grcode).first()
            if existing:
                carrier_map[grcode] = existing
            else:
                c = Carrier(grcode=grcode, grname=grname)
                session.add(c)
                carrier_map[grcode] = c

        # Upsert lines of business
        lob_map = {}
        for lob_cfg in config["data"]["lines_of_business"]:
            existing = session.query(LineOfBusiness).filter_by(name=lob_cfg["name"]).first()
            if existing:
                lob_map[lob_cfg["name"]] = existing
            else:
                lob = LineOfBusiness(name=lob_cfg["name"], label=lob_cfg["label"])
                session.add(lob)
                lob_map[lob_cfg["name"]] = lob

        session.flush()

        dataset = Dataset(
            name="NAIC Schedule P (1998-2007)",
            description="Seed from NAIC Schedule P triangle data CSVs",
            source="seed",
        )
        session.add(dataset)
        session.flush()

        rows = []
        for _, row in df.iterrows():
            grcode = int(row["GRCODE"])
            lob_name = row["lob_name"]
            loss_row = LossData(
                dataset_id=dataset.id,
                carrier_id=carrier_map[grcode].id,
                lob_id=lob_map[lob_name].id,
            )
            for csv_col, model_col in CSV_TO_MODEL_COLUMNS.items():
                setattr(loss_row, model_col, row.get(csv_col))
            rows.append(loss_row)

        session.bulk_save_objects(rows)
        session.commit()

        total = session.query(LossData).count()
        carriers = session.query(Carrier).count()
        lobs = session.query(LineOfBusiness).count()
        print("\nSeed complete:")
        print(f"  Carriers:          {carriers}")
        print(f"  Lines of business: {lobs}")
        print(f"  Loss data rows:    {total}")
        print(f"  Dataset:           {dataset.name} (id={dataset.id})")

    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(levelname)s - %(message)s")
    seed_from_csvs()
