
"""Repair missing multimodal message columns.

Revision ID: 4cb6b24b05ae
Revises: 4f01083415b9
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "4cb6b24b05ae"
down_revision: Union[str, None] = "4f01083415b9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    inspector = sa.inspect(op.get_bind())

    existing_columns = {
        column["name"]
        for column in inspector.get_columns("messages")
    }

    missing_input_type = "input_type" not in existing_columns
    missing_attachments = "attachments" not in existing_columns

    if missing_input_type or missing_attachments:
        with op.batch_alter_table("messages") as batch:
            if missing_input_type:
                batch.add_column(
                    sa.Column(
                        "input_type",
                        sa.String(length=20),
                        nullable=False,
                        server_default=sa.text("'text'"),
                    )
                )

            if missing_attachments:
                batch.add_column(
                    sa.Column(
                        "attachments",
                        sa.JSON(),
                        nullable=False,
                        server_default=sa.text("'[]'"),
                    )
                )


def downgrade() -> None:
    # Keep existing message data and columns intact.
    pass
