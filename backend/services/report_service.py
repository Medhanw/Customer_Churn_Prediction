import io
import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional

import pandas as pd
from fastapi import HTTPException
from reportlab.graphics.charts.barcharts import VerticalBarChart
from reportlab.graphics.shapes import Drawing
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from sqlalchemy.orm import Session

from backend.config import REPORTS_DIR
from backend.models.db_models import ReportRecord
from backend.utils.security import resolve_user_storage_path

class ReportService:
    @staticmethod
    def generate_customers_csv(df: pd.DataFrame) -> str:
        output = io.StringIO()
        cols = [c for c in df.columns if not str(c).startswith("_")]
        df[cols].to_csv(output, index=False)
        return output.getvalue()

    @staticmethod
    def generate_predictions_csv(predictions: List[Dict[str, Any]]) -> str:
        output = io.StringIO()
        df = pd.DataFrame(predictions)
        if "retention_recommendations" in df.columns:
            df["retention_recommendations"] = df["retention_recommendations"].apply(
                lambda x: "; ".join(x) if isinstance(x, list) else str(x)
            )
        df.to_csv(output, index=False)
        return output.getvalue()

    @staticmethod
    def generate_analytics_summary_csv(
        dataset_name: str,
        kpis: Dict[str, Any],
        categorical_sections: List[Dict[str, Any]],
        insights: List[Dict[str, Any]],
    ) -> str:
        output = io.StringIO()
        output.write(f"=== RETAINLY ANALYTICS REPORT: {dataset_name} ===\n")
        output.write(f"Generated at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n\n")

        output.write("--- KEY METRICS ---\n")
        for k, v in kpis.items():
            output.write(f"{k},{v}\n")
        output.write("\n")

        for sec in categorical_sections[:5]:
            output.write(f"--- SEGMENTATION: {sec.get('column')} ---\n")
            pd.DataFrame(sec.get("categories", [])).to_csv(output, index=False)
            output.write("\n")

        if insights:
            output.write("--- EMPIRICAL INSIGHTS ---\n")
            ins_rows = [
                {
                    "title": i.get("title"),
                    "severity": i.get("severity"),
                    "segment": i.get("segment"),
                    "churn_rate": i.get("churn_rate"),
                    "affected_customers": i.get("affected_customers"),
                    "finding": i.get("finding"),
                    "action": i.get("action"),
                }
                for i in insights
            ]
            pd.DataFrame(ins_rows).to_csv(output, index=False)

        return output.getvalue()

    @staticmethod
    def generate_segment_csv(categorical_sections: List[Dict[str, Any]]) -> str:
        output = io.StringIO()
        rows = []
        for sec in categorical_sections:
            col = sec.get("column")
            for item in sec.get("categories", []):
                rows.append({"dimension": col, **item})
        if rows:
            pd.DataFrame(rows).to_csv(output, index=False)
        else:
            output.write("dimension,category,total,share_pct\n")
        return output.getvalue()

    @staticmethod
    def _build_segment_chart_drawing(
        categorical_sections: List[Dict[str, Any]],
        has_target: bool,
    ) -> Optional[Drawing]:
        if not categorical_sections:
            return None
        sec = categorical_sections[0]
        cats = sec.get("categories", [])[:6]
        if not cats:
            return None

        drawing = Drawing(500, 175)
        chart = VerticalBarChart()
        chart.x = 45
        chart.y = 35
        chart.height = 115
        chart.width = 430

        if has_target:
            chart.data = [
                [int(c.get("retained", 0)) for c in cats],
                [int(c.get("churned", 0)) for c in cats],
            ]
            chart.bars[0].fillColor = colors.HexColor("#3478F6")
            chart.bars[1].fillColor = colors.HexColor("#FFC928")
        else:
            chart.data = [[int(c.get("total", 0)) for c in cats]]
            chart.bars[0].fillColor = colors.HexColor("#123B68")

        chart.categoryAxis.categoryNames = [str(c.get("category", ""))[:14] for c in cats]
        chart.categoryAxis.labels.fontSize = 7.5
        chart.valueAxis.valueMin = 0
        chart.valueAxis.labels.fontSize = 7.5
        chart.groupSpacing = 12
        chart.barSpacing = 2
        drawing.add(chart)
        return drawing

    @classmethod
    def generate_dynamic_pdf(
        cls,
        dataset_name: str,
        kpis: Dict[str, Any],
        categorical_sections: List[Dict[str, Any]],
        insights: List[Dict[str, Any]],
        quality_warnings: Optional[List[Dict[str, Any]]] = None,
        model_evaluation: Optional[Dict[str, Any]] = None,
    ) -> bytes:
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=letter,
            rightMargin=36,
            leftMargin=36,
            topMargin=36,
            bottomMargin=36,
        )

        styles = getSampleStyleSheet()
        c_navy = colors.HexColor("#123B68")
        c_royal = colors.HexColor("#3478F6")
        c_gold = colors.HexColor("#FFC928")
        c_soft_blue = colors.HexColor("#EAF3FF")
        c_light_gray = colors.HexColor("#E2E8F0")
        c_text_dark = colors.HexColor("#202938")
        c_text_muted = colors.HexColor("#475569")

        title_style = ParagraphStyle(
            "DocTitle",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=19,
            leading=23,
            textColor=c_navy,
        )
        subtitle_style = ParagraphStyle(
            "DocSubtitle",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=12,
            textColor=c_text_muted,
        )
        section_heading = ParagraphStyle(
            "SectionHeading",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=12,
            leading=16,
            textColor=c_navy,
            spaceAfter=6,
            spaceBefore=12,
        )
        body_style = ParagraphStyle(
            "DocBody",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=9,
            leading=13,
            textColor=c_text_dark,
        )

        elements = []

        header_data = [
            [
                Paragraph("<b>Retainly</b> | Customer Data Intelligence Report", title_style),
                Paragraph(
                    f"<b>Dataset:</b> {dataset_name}<br/>"
                    f"<b>Generated:</b> {datetime.now().strftime('%B %d, %Y %H:%M')}",
                    subtitle_style,
                ),
            ]
        ]
        header_table = Table(header_data, colWidths=[350, 190])
        header_table.setStyle(
            TableStyle(
                [
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("ALIGN", (1, 0), (1, 0), "RIGHT"),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        elements.append(header_table)
        elements.append(HRFlowable(width="100%", thickness=2.5, color=c_royal, spaceAfter=3))
        elements.append(HRFlowable(width="100%", thickness=1, color=c_gold, spaceAfter=14))

        # 1. Dataset Overview & Data Quality Summary
        elements.append(Paragraph("Dataset Overview & Data Quality Summary", section_heading))
        total_customers = kpis.get("total_customers", 0)
        has_target = kpis.get("has_churn_target", False)

        if has_target:
            summary_text = (
                f"Analysis of <b>{dataset_name}</b> covering <b>{total_customers:,}</b> customer records. "
                f"Observed historical attrition stands at <b>{kpis.get('churn_rate', 0)}%</b> "
                f"(<b>{kpis.get('churned_customers', 0):,}</b> churned vs <b>{kpis.get('active_customers', 0):,}</b> retained). "
                f"Dataset missing value rate is <b>{kpis.get('missing_percentage', 0.0)}%</b> with "
                f"<b>{kpis.get('duplicate_count', 0)}</b> duplicate rows."
            )
        else:
            summary_text = (
                f"Exploratory profile of <b>{dataset_name}</b> covering <b>{total_customers:,}</b> records. "
                f"No verified binary churn target column is mapped, so KPI tables summarize record volume and data quality: "
                f"<b>{kpis.get('missing_percentage', 0.0)}%</b> missing values and "
                f"<b>{kpis.get('duplicate_count', 0)}</b> duplicate rows."
            )
        elements.append(Paragraph(summary_text, body_style))
        elements.append(Spacer(1, 10))

        # KPI Table
        if has_target:
            kpi_data = [
                ["Total Records", "Retained", "Churned", "Churn Rate", "Missing %", "Duplicates"],
                [
                    f"{total_customers:,}",
                    f"{kpis.get('active_customers', 0):,}",
                    f"{kpis.get('churned_customers', 0):,}",
                    f"{kpis.get('churn_rate', 0)}%",
                    f"{kpis.get('missing_percentage', 0.0)}%",
                    f"{kpis.get('duplicate_count', 0)}",
                ],
            ]
            col_widths = [90, 90, 90, 90, 90, 90]
        else:
            kpi_data = [
                ["Total Records", "Churn Target", "Missing %", "Duplicate Rows"],
                [
                    f"{total_customers:,}",
                    "Not Mapped",
                    f"{kpis.get('missing_percentage', 0.0)}%",
                    f"{kpis.get('duplicate_count', 0)}",
                ],
            ]
            col_widths = [135, 135, 135, 135]

        kpi_table = Table(kpi_data, colWidths=col_widths)
        kpi_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), c_navy),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, -1), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                    ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                    ("BACKGROUND", (0, 1), (-1, 1), c_soft_blue),
                    ("TEXTCOLOR", (0, 1), (-1, 1), c_text_dark),
                    ("INNERGRID", (0, 0), (-1, -1), 0.5, c_light_gray),
                    ("BOX", (0, 0), (-1, -1), 1, c_navy),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        elements.append(kpi_table)
        elements.append(Spacer(1, 10))

        if quality_warnings:
            elements.append(Paragraph("Data Quality Diagnostics", section_heading))
            for w in quality_warnings[:5]:
                elements.append(Paragraph(f"&bull; {w.get('message', '')}", body_style))
            elements.append(Spacer(1, 8))

        # Model Evaluation Section ONLY when valid & available for THIS dataset
        if model_evaluation and model_evaluation.get("available"):
            metrics = model_evaluation.get("metrics", {})
            cm = model_evaluation.get("confusion_matrix", {})
            elements.append(Paragraph(f"Model Evaluation Metrics ({model_evaluation.get('evaluation_sample_count', 0):,} Evaluated Samples)", section_heading))
            roc_display = f"{float(metrics['roc_auc']):.4f}" if metrics.get("roc_auc") is not None else "N/A"
            model_rows = [
                ["Model", "Accuracy", "Precision", "Recall", "F1-Score", "ROC-AUC"],
                [
                    str(model_evaluation.get("model_name", "Gradient Boosting")),
                    f"{float(metrics.get('accuracy', 0)):.4f}",
                    f"{float(metrics.get('precision', 0)):.4f}",
                    f"{float(metrics.get('recall', 0)):.4f}",
                    f"{float(metrics.get('f1_score', 0)):.4f}",
                    roc_display,
                ],
            ]
            m_table = Table(model_rows, colWidths=[140, 80, 80, 80, 80, 80])
            m_table.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), c_navy),
                        ("TEXTCOLOR", (0, 0), (-1, 0), c_gold),
                        ("FONTNAME", (0, 0), (-1, -1), "Helvetica-Bold"),
                        ("FONTSIZE", (0, 0), (-1, -1), 8),
                        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                        ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#F8FAFC")),
                        ("INNERGRID", (0, 0), (-1, -1), 0.5, c_light_gray),
                        ("BOX", (0, 0), (-1, -1), 0.5, c_navy),
                        ("TOPPADDING", (0, 0), (-1, -1), 5),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                    ]
                )
            )
            elements.append(m_table)
            elements.append(Spacer(1, 6))
            elements.append(
                Paragraph(
                    f"<b>Confusion Matrix:</b> True Negatives={cm.get('tn', 0):,}, False Positives={cm.get('fp', 0):,}, "
                    f"False Negatives={cm.get('fn', 0):,}, True Positives={cm.get('tp', 0):,}.",
                    body_style,
                )
            )
            elements.append(Spacer(1, 10))

        # Vector Chart Visualization
        chart_drawing = cls._build_segment_chart_drawing(categorical_sections, has_target)
        if chart_drawing and categorical_sections:
            elements.append(Paragraph(f"Visual Distribution: {categorical_sections[0].get('column')}", section_heading))
            elements.append(chart_drawing)
            elements.append(Spacer(1, 8))

        # Segment Tables (top 2 categorical breakdowns)
        for sec in categorical_sections[:2]:
            col_name = sec.get("column", "Segment")
            elements.append(Paragraph(f"Customer Segmentation: {col_name}", section_heading))
            if has_target:
                seg_rows = [["Category", "Total", "Share %", "Retained", "Churned", "Churn Rate %"]]
                for item in sec.get("categories", [])[:8]:
                    seg_rows.append([
                        str(item.get("category", ""))[:28],
                        f"{int(item.get('total', 0)):,}",
                        f"{item.get('share_pct', 0)}%",
                        f"{int(item.get('retained', 0)):,}",
                        f"{int(item.get('churned', 0)):,}",
                        f"{item.get('churn_rate', 0)}%",
                    ])
                s_widths = [150, 75, 75, 80, 80, 80]
            else:
                seg_rows = [["Category", "Count", "Share %"]]
                for item in sec.get("categories", [])[:8]:
                    seg_rows.append([
                        str(item.get("category", ""))[:40],
                        f"{int(item.get('total', 0)):,}",
                        f"{item.get('share_pct', 0)}%",
                    ])
                s_widths = [260, 140, 140]

            s_table = Table(seg_rows, colWidths=s_widths)
            s_table.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), c_royal),
                        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                        ("FONTSIZE", (0, 0), (-1, -1), 8),
                        ("ALIGN", (1, 0), (-1, -1), "CENTER"),
                        ("INNERGRID", (0, 0), (-1, -1), 0.5, c_light_gray),
                        ("BOX", (0, 0), (-1, -1), 0.5, c_navy),
                        ("TOPPADDING", (0, 0), (-1, -1), 4),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                    ]
                )
            )
            elements.append(s_table)
            elements.append(Spacer(1, 8))

        if insights:
            elements.append(Paragraph("Business Insights & Retention Recommendations", section_heading))
            ins_rows = [["Segment / Driver", "Finding", "Suggested Action"]]
            for ins in insights[:5]:
                ins_rows.append([
                    Paragraph(f"<b>{ins.get('segment', '')}</b>", body_style),
                    Paragraph(str(ins.get("finding", "")), body_style),
                    Paragraph(str(ins.get("action", "")), body_style),
                ])
            i_table = Table(ins_rows, colWidths=[120, 210, 210])
            i_table.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), c_navy),
                        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                        ("FONTSIZE", (0, 0), (-1, -1), 8),
                        ("VALIGN", (0, 0), (-1, -1), "TOP"),
                        ("INNERGRID", (0, 0), (-1, -1), 0.5, c_light_gray),
                        ("BOX", (0, 0), (-1, -1), 0.5, c_navy),
                        ("TOPPADDING", (0, 0), (-1, -1), 5),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                    ]
                )
            )
            elements.append(i_table)

        elements.append(Spacer(1, 16))
        elements.append(
            Paragraph(
                "Retainly — Customer Data Intelligence Platform | Turn Customer Data Into Intelligence. "
                "Observed associations reflect historical dataset statistics and do not guarantee causal outcomes.",
                ParagraphStyle(
                    "FooterNote",
                    parent=styles["Normal"],
                    fontSize=7.5,
                    textColor=c_text_muted,
                    alignment=1,
                ),
            )
        )

        doc.build(elements)
        buffer.seek(0)
        return buffer.getvalue()

    @staticmethod
    def save_report_record(
        db: Session,
        owner_id: int,
        dataset_id: Optional[int],
        dataset_name: str,
        report_type: str,
        title: str,
        content_bytes: bytes,
        ext: str,
    ) -> ReportRecord:
        stored_filename = f"{uuid.uuid4().hex}_{report_type}.{ext}"
        dest = resolve_user_storage_path(REPORTS_DIR, owner_id, stored_filename)
        dest.write_bytes(content_bytes)

        record = ReportRecord(
            owner_id=owner_id,
            dataset_id=dataset_id,
            dataset_name=dataset_name,
            report_type=report_type,
            title=title,
            stored_filename=stored_filename,
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        return record

    @staticmethod
    def get_user_report_file(db: Session, report_id: int, owner_id: int) -> tuple[ReportRecord, bytes]:
        record = db.query(ReportRecord).filter(ReportRecord.id == report_id).first()
        if not record:
            raise HTTPException(status_code=404, detail="Report not found.")
        if record.owner_id != owner_id:
            raise HTTPException(status_code=403, detail="Access denied: you do not own this report.")
        path = resolve_user_storage_path(REPORTS_DIR, owner_id, record.stored_filename)
        if not path.exists():
            raise HTTPException(status_code=404, detail="Report file missing from storage.")
        return record, path.read_bytes()

report_service = ReportService()
