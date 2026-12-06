"""add delete to audit actions

Revision ID: c7a91d2e4f10
Revises: 5d7eba1efaac
Create Date: 2026-12-06 16:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'c7a91d2e4f10'
down_revision: Union[str, Sequence[str], None] = '5d7eba1efaac'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _action(*values: str) -> sa.Enum:
    return sa.Enum(*values, name='audit_action', native_enum=False, create_constraint=True)


def upgrade() -> None:
    """Allow 'delete' entries, written when an admin removes an upload."""
    with op.batch_alter_table('audit_log', schema=None) as batch_op:
        batch_op.alter_column(
            'action',
            existing_type=_action('upload', 'replace'),
            type_=_action('upload', 'replace', 'delete'),
            existing_nullable=False,
        )


def downgrade() -> None:
    """Delete entries cannot be stored under the old rule, so they are removed first."""
    op.execute("DELETE FROM audit_log WHERE action = 'delete'")
    with op.batch_alter_table('audit_log', schema=None) as batch_op:
        batch_op.alter_column(
            'action',
            existing_type=_action('upload', 'replace', 'delete'),
            type_=_action('upload', 'replace'),
            existing_nullable=False,
        )
