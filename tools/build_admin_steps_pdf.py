from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)


ROOT = Path(__file__).resolve().parents[1]
OUTPUT_DIR = ROOT / "output" / "pdf"
PDF_PATH = OUTPUT_DIR / "make-user-admin-steps.pdf"


def code(text: str) -> str:
    return f"<font name='Courier'>{text}</font>"


def build_pdf() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    styles = getSampleStyleSheet()
    styles.add(
        ParagraphStyle(
            name="TitleCustom",
            parent=styles["Title"],
            fontName="Helvetica-Bold",
            fontSize=22,
            leading=27,
            textColor=colors.HexColor("#1f2937"),
            spaceAfter=10,
        )
    )
    styles.add(
        ParagraphStyle(
            name="Subtitle",
            parent=styles["BodyText"],
            fontSize=11,
            leading=14,
            textColor=colors.HexColor("#4b5563"),
            spaceAfter=12,
        )
    )
    styles.add(
        ParagraphStyle(
            name="Section",
            parent=styles["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=14,
            leading=16,
            textColor=colors.HexColor("#111827"),
            spaceBefore=8,
            spaceAfter=5,
        )
    )
    styles.add(
        ParagraphStyle(
            name="Step",
            parent=styles["BodyText"],
            fontSize=9.6,
            leading=13,
            textColor=colors.HexColor("#111827"),
            leftIndent=14,
            firstLineIndent=-14,
            spaceAfter=5,
        )
    )
    styles.add(
        ParagraphStyle(
            name="BodyCustom",
            parent=styles["BodyText"],
            fontSize=9.7,
            leading=13,
            textColor=colors.HexColor("#111827"),
            spaceAfter=5,
        )
    )
    styles.add(
        ParagraphStyle(
            name="CodeBlock",
            parent=styles["BodyText"],
            fontName="Courier",
            fontSize=8.5,
            leading=11,
            textColor=colors.HexColor("#111827"),
            backColor=colors.HexColor("#f3f4f6"),
            borderPadding=8,
            leftIndent=0,
            rightIndent=0,
            spaceBefore=4,
            spaceAfter=7,
        )
    )

    story = [
        Paragraph("Making a Rentify User an Admin", styles["TitleCustom"]),
        Paragraph(
            "Step-by-step record of how the account takundamuvandi7@gmail.com was promoted to admin in the Rentify database.",
            styles["Subtitle"],
        ),
        Paragraph("Summary", styles["Section"]),
        Paragraph(
            "The Rentify app stores admin access on the user record using the Boolean field "
            f"{code('isAdmin')}. I connected to the same MongoDB Atlas database configured in the app, updated the matching user record, verified the result, and removed the temporary helper script.",
            styles["BodyCustom"],
        ),
        Paragraph("Steps Performed", styles["Section"]),
        Paragraph(
            f"1. Checked the user model at {code('models/user.js')} to confirm the admin field is named {code('isAdmin')} and defaults to {code('false')}.",
            styles["Step"],
        ),
        Paragraph(
            f"2. Checked the app configuration to confirm the database connection comes from {code('MONGODB_URI')} in the environment file.",
            styles["Step"],
        ),
        Paragraph(
            "3. Requested temporary network access because the database is hosted on MongoDB Atlas, not on the local machine.",
            styles["Step"],
        ),
        Paragraph(
            "4. Created a short one-time helper script inside the project to avoid shell quoting problems with MongoDB's update syntax.",
            styles["Step"],
        ),
        Paragraph(
            "5. Ran the helper with the bundled Node.js runtime so the app's existing Mongoose model and environment configuration were used.",
            styles["Step"],
        ),
        Paragraph(
            f"6. Updated the user with email {code('takundamuvandi7@gmail.com')} by setting {code('isAdmin')} to {code('true')}.",
            styles["Step"],
        ),
        Paragraph(
            "7. Verified the database returned the updated user record with admin access enabled.",
            styles["Step"],
        ),
        Paragraph(
            "8. Deleted the temporary helper script so no one-off admin tool remained in the codebase.",
            styles["Step"],
        ),
        Paragraph("Database Update Used", styles["Section"]),
        Paragraph(
            "User.findOneAndUpdate({ email: 'takundamuvandi7@gmail.com' }, { $set: { isAdmin: true } }, { new: true })",
            styles["CodeBlock"],
        ),
        Paragraph("Verification Result", styles["Section"]),
    ]

    result_table = Table(
        [
            ["Field", "Value"],
            ["email", "takundamuvandi7@gmail.com"],
            ["username", "takundamuvandi7@gmail.com"],
            ["isAdmin", "true"],
        ],
        colWidths=[1.4 * inch, 4.7 * inch],
    )
    result_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#111827")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTNAME", (0, 1), (0, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9.2),
                ("LEADING", (0, 0), (-1, -1), 12),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#d1d5db")),
                ("BACKGROUND", (0, 1), (-1, -1), colors.HexColor("#f9fafb")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.extend(
        [
            result_table,
            Spacer(1, 8),
            Paragraph("Aftercare", styles["Section"]),
            Paragraph(
                "If the Admin link does not appear immediately on the live site, the user should log out and sign back in so the session reloads the updated account data.",
                styles["BodyCustom"],
            ),
        ]
    )

    doc = SimpleDocTemplate(
        str(PDF_PATH),
        pagesize=LETTER,
        rightMargin=0.65 * inch,
        leftMargin=0.65 * inch,
        topMargin=0.55 * inch,
        bottomMargin=0.55 * inch,
        title="Making a Rentify User an Admin",
    )
    doc.build(story)


if __name__ == "__main__":
    build_pdf()
    print(PDF_PATH)
