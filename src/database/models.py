"""SQLAlchemy models for the loss reserve database."""

from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, relationship


class Base(DeclarativeBase):
    pass


class Carrier(Base):
    __tablename__ = "carriers"

    id = Column(Integer, primary_key=True)
    grcode = Column(Integer, unique=True, nullable=False, index=True)
    grname = Column(String, nullable=False)

    loss_data = relationship("LossData", back_populates="carrier")


class LineOfBusiness(Base):
    __tablename__ = "lines_of_business"

    id = Column(Integer, primary_key=True)
    name = Column(String, unique=True, nullable=False, index=True)
    label = Column(String, nullable=False)

    loss_data = relationship("LossData", back_populates="lob")


class LossData(Base):
    __tablename__ = "loss_data"

    id = Column(Integer, primary_key=True)
    dataset_id = Column(Integer, ForeignKey("datasets.id"), nullable=False, index=True)
    carrier_id = Column(Integer, ForeignKey("carriers.id"), nullable=False)
    lob_id = Column(Integer, ForeignKey("lines_of_business.id"), nullable=False)
    accident_year = Column(Integer, nullable=False)
    development_year = Column(Integer, nullable=False)
    development_lag = Column(Integer, nullable=False)
    incurred_losses = Column(Float)
    cum_paid_loss = Column(Float)
    bulk_loss = Column(Float)
    earned_prem_dir = Column(Float)
    earned_prem_ceded = Column(Float)
    earned_prem_net = Column(Float)
    single = Column(Integer)
    posted_reserves_2007 = Column(Float)

    carrier = relationship("Carrier", back_populates="loss_data")
    lob = relationship("LineOfBusiness", back_populates="loss_data")
    dataset = relationship("Dataset", back_populates="loss_data")

    __table_args__ = (
        UniqueConstraint(
            "dataset_id", "carrier_id", "lob_id",
            "accident_year", "development_lag",
            name="uq_loss_data_row",
        ),
    )


class Dataset(Base):
    """Tracks each data upload or seed operation."""

    __tablename__ = "datasets"

    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    description = Column(String, default="")
    source = Column(String, nullable=False)  # "seed", "upload"
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    loss_data = relationship("LossData", back_populates="dataset", cascade="all, delete-orphan")
