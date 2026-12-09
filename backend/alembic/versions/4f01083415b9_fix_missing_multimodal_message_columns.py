
"""Fix missing multimodal message columns."""

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect

revision = "4f01083415b9"
down_revision = "0002_message_multimodal_input"
branch_labels = None
depends_on = None


def upgrade():
    inspector = inspect(op.get_bind())
    existing_columns = {
        column["name"]
        for column in inspector.get_columns("messages")
    }

    with op.batch_alter_table("messages") as batch:
        if "input_type" not in existing_columns:
            batch.add_column(
                sa.Column(
                    "input_type",
                    sa.String(20),
                    nullable=False,
                    server_default="text"
                )
            )

        if "attachments" not in existing_columns:
            batch.add_column(
                sa.Column(
                    "attachments",
                    sa.JSON(),
                    nullable=False,
                    server_default="[]"
                )
            )


def downgrade():
    inspector = inspect(op.get_bind())
    existing_columns = {
        column["name"]
        for column in inspector.get_columns("messages")
    }

    with op.batch_alter_table("messages") as batch:
        if "attachments" in existing_columns:
            batch.drop_column("attachments")

        if "input_type" in existing_columns:
            batch.drop_column("input_type")
