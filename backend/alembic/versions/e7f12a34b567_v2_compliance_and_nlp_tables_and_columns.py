"""v2_compliance_and_nlp_tables_and_columns

Revision ID: e7f12a34b567
Revises: 94aefe6054c1
Create Date: 2026-09-27 21:10:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'e7f12a34b567'
down_revision: str | Sequence[str] | None = '9310a636f14e'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema for V2 Compliance engine output and NLP output."""
    # ExtractedProduct V2 NLP output fields
    op.add_column('extracted_products', sa.Column('product_type', sa.String(), nullable=True))
    op.add_column('extracted_products', sa.Column('raw_ocr_length', sa.Integer(), nullable=True))
    op.add_column('extracted_products', sa.Column('extracted_fields_count', sa.Integer(), nullable=True))
    op.add_column('extracted_products', sa.Column('total_supported_fields', sa.Integer(), nullable=True))
    op.add_column('extracted_products', sa.Column('warnings', postgresql.JSONB(astext_type=sa.Text()), nullable=True))
    op.add_column('extracted_products', sa.Column('metrology', postgresql.JSONB(astext_type=sa.Text()), nullable=True))
    op.add_column('extracted_products', sa.Column('nutrition', postgresql.JSONB(astext_type=sa.Text()), nullable=True))
    op.add_column('extracted_products', sa.Column('packaging', postgresql.JSONB(astext_type=sa.Text()), nullable=True))

    # ComplianceResult V2 Compliance Engine output fields
    op.add_column('compliance_results', sa.Column('violations_json', postgresql.JSONB(astext_type=sa.Text()), nullable=True))
    op.add_column('compliance_results', sa.Column('full_audit_trail', postgresql.JSONB(astext_type=sa.Text()), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('compliance_results', 'full_audit_trail')
    op.drop_column('compliance_results', 'violations_json')

    op.drop_column('extracted_products', 'packaging')
    op.drop_column('extracted_products', 'nutrition')
    op.drop_column('extracted_products', 'metrology')
    op.drop_column('extracted_products', 'warnings')
    op.drop_column('extracted_products', 'total_supported_fields')
    op.drop_column('extracted_products', 'extracted_fields_count')
    op.drop_column('extracted_products', 'raw_ocr_length')
    op.drop_column('extracted_products', 'product_type')
