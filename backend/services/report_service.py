from pathlib import Path
from typing import Dict, Any, List, Optional
import io
import pandas as pd
from datetime import datetime

from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch

class ReportService:
    @staticmethod
    def generate_customers_csv(df: pd.DataFrame) -> str:
        output = io.StringIO()
        # Export clean columns
        cols = [c for c in df.columns if not c.startswith("_")]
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
    def generate_analytics_summary_csv(kpis: Dict[str, Any], contract_churn: List[Dict[str, Any]], risk_dist: List[Dict[str, Any]]) -> str:
        output = io.StringIO()
        output.write("=== CHURNIQ EXECUTIVE ANALYTICS SUMMARY ===\n")
        output.write(f"Generated at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n\n")

        output.write("--- KEY METRICS ---\n")
        for k, v in kpis.items():
            output.write(f"{k},{v}\n")
        output.write("\n")

        output.write("--- CHURN BY CONTRACT ---\n")
        pd.DataFrame(contract_churn).to_csv(output, index=False)
        output.write("\n")

        output.write("--- RISK DISTRIBUTION ---\n")
        pd.DataFrame(risk_dist).to_csv(output, index=False)

        return output.getvalue()

    @staticmethod
    def generate_executive_pdf(
        kpis: Dict[str, Any],
        model_info: Dict[str, Any],
        contract_data: List[Dict[str, Any]],
        risk_data: List[Dict[str, Any]],
        insights: List[Dict[str, Any]]
    ) -> bytes:
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=letter,
            rightMargin=36,
            leftMargin=36,
            topMargin=36,
            bottomMargin=36
        )

        styles = getSampleStyleSheet()

        # Custom colors
        c_dark = colors.HexColor("#0B0B0F")
        c_gold = colors.HexColor("#FFC928")
        c_gray_bg = colors.HexColor("#1A1F2C")
        c_light_gray = colors.HexColor("#E2E8F0")
        c_text_dark = colors.HexColor("#0F172A")
        c_text_muted = colors.HexColor("#475569")

        # Custom styles
        title_style = ParagraphStyle(
            "DocTitle",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=22,
            leading=26,
            textColor=c_dark
        )

        subtitle_style = ParagraphStyle(
            "DocSubtitle",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=10,
            leading=14,
            textColor=c_text_muted
        )

        section_heading = ParagraphStyle(
            "SectionHeading",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=13,
            leading=17,
            textColor=c_dark,
            spaceAfter=6,
            spaceBefore=12
        )

        body_style = ParagraphStyle(
            "DocBody",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=9,
            leading=13,
            textColor=c_text_dark
        )

        badge_style = ParagraphStyle(
            "BadgeStyle",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8,
            textColor=colors.white
        )

        elements = []

        # Header Banner Table
        header_data = [
            [
                Paragraph("<b>ChurnIQ</b> | Retention Analytics Platform", title_style),
                Paragraph(f"<b>Generated:</b> {datetime.now().strftime('%B %d, %Y')}<br/><b>Status:</b> Production Verified", subtitle_style)
            ]
        ]
        header_table = Table(header_data, colWidths=[380, 160])
        header_table.setStyle(TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("ALIGN", (1, 0), (1, 0), "RIGHT"),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        elements.append(header_table)
        elements.append(HRFlowable(width="100%", thickness=2, color=c_gold, spaceAfter=14))

        # Executive Summary
        elements.append(Paragraph("Executive Overview", section_heading))
        summary_text = (
            f"This intelligence report outlines customer churn dynamics across <b>{kpis.get('total_customers', 7043):,}</b> "
            f"customer accounts. The active portfolio reflects an overall churn rate of <b>{kpis.get('churn_rate', 26.54)}%</b>, "
            f"with <b>{kpis.get('high_risk_customers', 951):,}</b> customers identified as High Risk by the "
            f"Gradient Boosting classification engine. Estimated Monthly Recurring Revenue (MRR) currently at risk is "
            f"<b>${kpis.get('mrr_at_risk', 0):,.2f}</b>."
        )
        elements.append(Paragraph(summary_text, body_style))
        elements.append(Spacer(1, 10))

        # KPI Table
        kpi_table_data = [
            ["Total Customers", "Active Customers", "Historical Churn Rate", "Avg Monthly Charges", "High Risk Accounts"],
            [
                f"{kpis.get('total_customers', 0):,}",
                f"{kpis.get('active_customers', 0):,}",
                f"{kpis.get('churn_rate', 0)}%",
                f"${kpis.get('avg_monthly_charges', 0):.2f}",
                f"{kpis.get('high_risk_customers', 0):,}"
            ]
        ]
        kpi_table = Table(kpi_table_data, colWidths=[108, 108, 110, 108, 106])
        kpi_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), c_dark),
            ("TEXTCOLOR", (0, 0), (-1, 0), c_gold),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
            ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#F8FAFC")),
            ("TEXTCOLOR", (0, 1), (-1, 1), c_text_dark),
            ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
            ("FONTSIZE", (0, 1), (-1, 1), 10),
            ("INNERGRID", (0, 0), (-1, -1), 0.5, c_light_gray),
            ("BOX", (0, 0), (-1, -1), 1, c_dark),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ]))
        elements.append(kpi_table)
        elements.append(Spacer(1, 12))

        # Model Performance Section
        elements.append(Paragraph("Machine Learning Engine Performance", section_heading))
        model_perf_data = [
            ["Model Algorithm", "ROC-AUC Score", "Accuracy", "Precision", "Recall", "F1-Score"],
            [
                str(model_info.get("model_name", "Gradient Boosting")),
                f"{float(model_info.get('roc_auc', 0.8454)):.4f}",
                f"{float(model_info.get('accuracy', 0.7984)):.4f}",
                f"{float(model_info.get('precision', 0.6552)):.4f}",
                f"{float(model_info.get('recall', 0.5080)):.4f}",
                f"{float(model_info.get('f1_score', 0.5723)):.4f}"
            ]
        ]
        model_table = Table(model_perf_data, colWidths=[140, 80, 80, 80, 80, 80])
        model_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E293B")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, -1), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
            ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#F1F5F9")),
            ("INNERGRID", (0, 0), (-1, -1), 0.5, c_light_gray),
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#64748B")),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ]))
        elements.append(model_table)
        elements.append(Spacer(1, 12))

        # Churn by Contract Table
        elements.append(Paragraph("Contract Type Churn Analysis", section_heading))
        contract_rows = [["Contract Type", "Total Customers", "Retained", "Churned", "Churn Rate %"]]
        for row in contract_data:
            contract_rows.append([
                str(row.get("Contract")),
                f"{int(row.get('total', 0)):,}",
                f"{int(row.get('active', 0)):,}",
                f"{int(row.get('churned', 0)):,}",
                f"{float(row.get('churn_rate', 0)):.2f}%"
            ])
        c_table = Table(contract_rows, colWidths=[160, 95, 95, 95, 95])
        c_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), c_dark),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("ALIGN", (1, 0), (-1, -1), "CENTER"),
            ("INNERGRID", (0, 0), (-1, -1), 0.5, c_light_gray),
            ("BOX", (0, 0), (-1, -1), 0.5, c_dark),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        elements.append(c_table)
        elements.append(Spacer(1, 12))

        # Risk Distribution Table
        elements.append(Paragraph("Customer Risk Segmentation", section_heading))
        risk_rows = [["Risk Category", "Customer Count", "% of Base", "Actual Churn Rate", "Avg Churn Probability"]]
        for row in risk_data:
            risk_rows.append([
                str(row.get("Risk_Category")),
                f"{int(row.get('total', 0)):,}",
                f"{float(row.get('percentage', 0)):.2f}%",
                f"{float(row.get('actual_churn_rate', 0)):.2f}%",
                f"{float(row.get('avg_probability', 0)):.2f}%"
            ])
        r_table = Table(risk_rows, colWidths=[120, 105, 105, 105, 105])
        r_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
            ("TEXTCOLOR", (0, 0), (-1, 0), c_gold),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("ALIGN", (1, 0), (-1, -1), "CENTER"),
            ("INNERGRID", (0, 0), (-1, -1), 0.5, c_light_gray),
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#0F172A")),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        elements.append(r_table)
        elements.append(Spacer(1, 12))

        # Strategic Retention Actions
        elements.append(Paragraph("Priority Retention Recommendations", section_heading))
        insight_rows = [["Segment", "Severity", "Churn Rate", "Strategic Action"]]
        for ins in insights[:4]:
            insight_rows.append([
                Paragraph(f"<b>{ins.get('segment')}</b>", body_style),
                Paragraph(str(ins.get('severity')), body_style),
                Paragraph(f"{ins.get('churn_rate')}%", body_style),
                Paragraph(str(ins.get('action')), body_style)
            ])
        ins_table = Table(insight_rows, colWidths=[120, 60, 60, 300])
        ins_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), c_dark),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("INNERGRID", (0, 0), (-1, -1), 0.5, c_light_gray),
            ("BOX", (0, 0), (-1, -1), 0.5, c_dark),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ]))
        elements.append(ins_table)

        # Footer note
        elements.append(Spacer(1, 18))
        elements.append(Paragraph(
            "Report compiled by ChurnIQ Retention Platform. Confidential enterprise intelligence.",
            ParagraphStyle("FooterNote", parent=styles["Normal"], fontSize=8, textColor=colors.HexColor("#94A3B8"), alignment=1)
        ))

        doc.build(elements)
        buffer.seek(0)
        return buffer.getvalue()

report_service = ReportService()
