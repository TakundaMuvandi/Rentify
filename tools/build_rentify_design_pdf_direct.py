"""Build the final Rentify design-plan PDF and its visual preview pages."""

from pathlib import Path
import textwrap

from PIL import Image, ImageDraw, ImageFont
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    PageBreak,
)


ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "docs"
PREVIEW_DIR = OUT_DIR / "rentify_design_pdf_preview"
PDF_PATH = OUT_DIR / "Rentify_Design_Plan_Updated.pdf"

BLUE = colors.HexColor("#2E74B5")
DARK_BLUE = colors.HexColor("#1F4D78")
NAVY = colors.HexColor("#0B2545")
MUTED = colors.HexColor("#59606A")
LIGHT_BLUE = colors.HexColor("#E8EEF5")
LIGHT_GRAY = colors.HexColor("#F2F4F7")
PALE = colors.HexColor("#F7F9FC")
BORDER = colors.HexColor("#C9D3DF")
INK = colors.HexColor("#202428")
PAGE_BREAK_BEFORE = {
    "2. Current Platform Baseline",
    "4. Core User Flows",
    "8. Production Readiness Notes",
}


# Document content is data-driven so layout code can render each block consistently.
CONTENT = [
    ("title", "Rentify Platform Design Plan"),
    ("subtitle", "Professional product and implementation design for completing the Rentify rental management platform."),
    ("kv", "Document Control", [
        ("Project", "Rentify rental property platform"),
        ("Prepared for", "Development and portfolio presentation"),
        ("Current stage", "MVP moving toward production-ready platform"),
        ("Primary stack", "Express, EJS, MongoDB/Mongoose, Passport, Multer"),
        ("Document purpose", "Define the product design, core workflows, data model, and build roadmap."),
    ]),
    ("callout", "Design intent", "Rentify should feel like a practical rental management tool: clear listings, fast search, trustworthy ownership rules, simple dashboards, and direct landlord-tenant actions."),
    ("h1", "1. Product Vision"),
    ("body", "Rentify helps tenants discover available rental properties and helps landlords manage listings, availability, reviews, and tenant interest from one web application."),
    ("matrix", ["Audience", "Primary Goals", "Core Screens", "Success Signal"], [
        ["Tenant", "Search rentals, compare options, save favorites, contact landlords.", "Property index, property detail, tenant dashboard.", "Finds relevant properties quickly and can act without confusion."],
        ["Landlord", "Create listings, manage availability, review inquiries, maintain listing quality.", "New/edit listing, landlord dashboard, profile.", "Can maintain accurate listings with low friction."],
        ["Admin", "Moderate data, support users, correct listing or review issues.", "Admin-enabled property/review controls.", "Can resolve ownership and content issues safely."],
    ]),
    ("h1", "2. Current Platform Baseline"),
    ("matrix", ["Area", "Implemented", "Still Needed", "Priority"], [
        ["Authentication", "Register, login, logout, session user in templates.", "Editable profile details and account settings.", "High"],
        ["Properties", "CRUD, owner relation, protected edit/delete, local image upload.", "Multiple images and Cloudinary storage.", "High"],
        ["Reviews", "Create/delete reviews with author protection.", "Review display refinements and moderation history.", "Medium"],
        ["Search", "Search text, location, price range, type, status filters.", "Sorting and pagination for larger data sets.", "Medium"],
        ["Dashboards", "Profile summary and user listings.", "Dedicated tenant and landlord dashboards.", "High"],
    ]),
    ("h1", "3. Information Architecture"),
    ("kv", "Primary Navigation Model", [
        ("Home", "Featured recent properties and entry point into browsing."),
        ("Properties", "Searchable and filterable rental catalog."),
        ("Property Detail", "Listing summary, image, description, landlord, status, reviews, management actions."),
        ("Create/Edit Property", "Landlord listing forms with image, type, price, status, and description fields."),
        ("Profile", "Signed-in user account summary, listings owned, and activity counts."),
        ("Future Dashboards", "Role-specific tenant and landlord workspaces."),
    ]),
    ("h1", "4. Core User Flows"),
    ("matrix", ["Flow", "Entry", "Steps", "End State"], [
        ["Tenant search", "Properties page", "Search by text or location; filter by price, type, and availability; open details.", "Tenant identifies relevant property."],
        ["Landlord listing", "Add Property", "Login; complete title/location/type/status/price/description/image; submit.", "Listing appears in catalog and profile."],
        ["Property management", "Profile or detail page", "Owner opens listing; edits data or deletes listing when appropriate.", "Catalog stays accurate."],
        ["Review authoring", "Property detail", "Logged-in user writes rating/comment; author is attached automatically.", "Review appears under listing with protected delete."],
        ["Future contact", "Property detail", "Tenant sends inquiry to landlord or reveals landlord contact action.", "Landlord receives tenant interest."],
    ]),
    ("h1", "5. Data Model Design"),
    ("matrix", ["Model", "Important Fields", "Relationships", "Design Notes"], [
        ["User", "username, email, password hash, isAdmin", "Owns properties; authors reviews; future favorites.", "Passport-local-mongoose handles credentials."],
        ["Property", "title, price, location, image, propertyType, status, description", "Belongs to owner; contains review references.", "Status values should drive tenant-facing availability."],
        ["Review", "rating, comment, author", "Belongs to user; referenced by property.", "Delete must require author or admin."],
        ["Future Favorite", "user, property, createdAt", "Many saved properties per tenant.", "Can be embedded on User or stored as separate collection."],
        ["Future Inquiry", "tenant, landlord, property, message, status", "Connects tenant interest to landlord workflow.", "Supports contact and dashboards."],
    ]),
    ("h1", "6. Screen Design Requirements"),
    ("h2", "Property catalog"),
    ("body", "The catalog should prioritize scanning. Each card should expose image, title, price, location, property type, availability status, and a clear detail action."),
    ("h2", "Property detail"),
    ("body", "The detail page should make rent, status, location, landlord, and management permissions immediately visible. Review actions should only appear to users who can perform them."),
    ("h2", "Landlord forms"),
    ("body", "Create and edit forms should remain straightforward: property basics first, image upload near the top, pricing and availability before the description, and clear save/cancel actions."),
    ("h2", "Dashboards"),
    ("body", "Tenant dashboards should focus on saved properties and inquiries. Landlord dashboards should focus on owned listings, statuses, inquiries, and quick listing updates."),
    ("h1", "7. Roadmap and Acceptance Criteria"),
    ("matrix", ["Phase", "Scope", "Acceptance Criteria", "Status"], [
        ["Phase 1", "Auth, CRUD, ownership, reusable middleware, review authors, profile.", "Users can sign in, manage owned listings, and only delete their own reviews unless admin.", "Built"],
        ["Phase 2A", "Search, filters, property type, availability status.", "Catalog supports query text, location, price range, type, and status filters.", "Built"],
        ["Phase 2B", "Multiple images and Cloudinary upload storage.", "Listings support image arrays; uploads are stored remotely with delete metadata.", "Next"],
        ["Phase 3A", "Favorites and landlord contact.", "Tenants can save listings and contact landlords from detail pages.", "Planned"],
        ["Phase 3B", "Tenant and landlord dashboards.", "Each role has a focused dashboard with relevant actions and counts.", "Planned"],
        ["Phase 4", "Security and stability hardening.", "Secrets move to env vars; Helmet, Mongo Sanitize, rate limiting, and abuse prevention are active.", "Planned"],
        ["Phase 5", "Production deployment.", "Application is deployed to a production host with production config and persistent services.", "Planned"],
        ["Phase 6", "Competitive rental-platform features.", "Maps, viewing/booking requests, and an admin control panel are available.", "Planned"],
    ]),
    ("h1", "8. Production Readiness Notes"),
    ("kv", "Launch Checklist", [
        ("Configuration", "Move session secret, database URI, and Cloudinary credentials into environment variables."),
        ("Persistence", "Use a production session store instead of the default memory store."),
        ("Security", "Keep route permissions centralized and validate all form inputs server-side."),
        ("Security middleware", "Add Helmet, Mongo Sanitize, and route-level rate limits before public deployment."),
        ("Images", "Store Cloudinary secure URLs and public IDs; remove replaced images when appropriate."),
        ("Performance", "Add pagination and indexes for search fields once listing volume grows."),
        ("Deployment", "Deploy to a production hosting platform with managed database and environment-specific settings."),
        ("Testing", "Add route tests for auth redirects, ownership checks, review author checks, and filter queries."),
    ]),
    ("h1", "9. Competitive Feature Direction"),
    ("kv", "Future Product Enhancements", [
        ("Interactive maps", "Show property locations on a map view and allow tenants to browse geographically."),
        ("Viewing requests", "Let tenants request property viewings or bookings from the property detail page."),
        ("Request workflow", "Give landlords a way to approve, reject, or follow up on tenant requests."),
        ("Admin panel", "Create a protected admin area for users, listings, reviews, and platform moderation."),
    ]),
    ("callout", "Recommended next build step", "Implement multiple property images with Cloudinary and Multer, then update the property detail page to show an image gallery."),
]


def styles():
    ss = getSampleStyleSheet()
    ss.add(ParagraphStyle("RentifyTitle", fontName="Helvetica-Bold", fontSize=26, leading=30, textColor=NAVY, spaceAfter=8))
    ss.add(ParagraphStyle("RentifySubtitle", fontName="Helvetica", fontSize=12, leading=15, textColor=MUTED, spaceAfter=16))
    ss.add(ParagraphStyle("RentifyH1", fontName="Helvetica-Bold", fontSize=16, leading=18, textColor=BLUE, spaceBefore=18, spaceAfter=10))
    ss.add(ParagraphStyle("RentifyH2", fontName="Helvetica-Bold", fontSize=13, leading=15, textColor=BLUE, spaceBefore=12, spaceAfter=7))
    ss.add(ParagraphStyle("RentifyBody", fontName="Helvetica", fontSize=10.5, leading=14, textColor=INK, spaceAfter=7))
    ss.add(ParagraphStyle("Cell", fontName="Helvetica", fontSize=8.7, leading=11, textColor=INK))
    ss.add(ParagraphStyle("CellBold", fontName="Helvetica-Bold", fontSize=8.7, leading=11, textColor=NAVY))
    ss.add(ParagraphStyle("HeaderCell", fontName="Helvetica-Bold", fontSize=8.8, leading=10.5, textColor=DARK_BLUE, alignment=1))
    ss.add(ParagraphStyle("CalloutTitle", fontName="Helvetica-Bold", fontSize=10.5, leading=13, textColor=DARK_BLUE, spaceAfter=4))
    ss.add(ParagraphStyle("CalloutBody", fontName="Helvetica", fontSize=9.8, leading=13, textColor=INK))
    return ss


def p(text, style):
    return Paragraph(text.replace("&", "&amp;"), style)


def table_style(header_rows=1, label_first=False):
    commands = [
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]
    if header_rows:
        commands.append(("BACKGROUND", (0, 0), (-1, header_rows - 1), LIGHT_BLUE))
    if label_first:
        commands.append(("BACKGROUND", (0, 1), (0, -1), LIGHT_GRAY))
    return TableStyle(commands)


def build_story():
    ss = styles()
    story = []
    for item in CONTENT:
        kind = item[0]
        if kind == "title":
            story.append(Paragraph(item[1], ss["RentifyTitle"]))
        elif kind == "subtitle":
            story.append(Paragraph(item[1], ss["RentifySubtitle"]))
        elif kind == "body":
            story.append(Paragraph(item[1], ss["RentifyBody"]))
        elif kind == "h1":
            if item[1] in PAGE_BREAK_BEFORE:
                story.append(PageBreak())
            story.append(Paragraph(item[1], ss["RentifyH1"]))
        elif kind == "h2":
            story.append(Paragraph(item[1], ss["RentifyH2"]))
        elif kind == "callout":
            data = [[Paragraph(item[1], ss["CalloutTitle"]), Paragraph(item[2], ss["CalloutBody"])]]
            t = Table(data, colWidths=[1.55 * inch, 4.75 * inch], hAlign="LEFT")
            t.setStyle(TableStyle([
                ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#D9E2EC")),
                ("BACKGROUND", (0, 0), (-1, -1), PALE),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 7),
                ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ]))
            story.extend([t, Spacer(1, 9)])
        elif kind == "kv":
            _, header, rows = item
            data = [[Paragraph(header, ss["HeaderCell"]), ""]]
            data[0][0] = Paragraph(header, ss["HeaderCell"])
            for label, value in rows:
                data.append([Paragraph(label, ss["CellBold"]), Paragraph(value, ss["Cell"])])
            t = Table(data, colWidths=[1.5 * inch, 4.8 * inch], hAlign="LEFT", repeatRows=1)
            t.setStyle(table_style(label_first=True))
            t.setStyle(TableStyle([("SPAN", (0, 0), (1, 0))]))
            story.extend([t, Spacer(1, 9)])
        elif kind == "matrix":
            _, headers, rows = item
            data = [[Paragraph(h, ss["HeaderCell"]) for h in headers]]
            for row in rows:
                data.append([Paragraph(str(v), ss["CellBold"] if i == 0 else ss["Cell"]) for i, v in enumerate(row)])
            widths = [6.3 * inch / len(headers)] * len(headers)
            if len(headers) == 4:
                widths = [1.05 * inch, 1.85 * inch, 2.15 * inch, 1.25 * inch]
            t = Table(data, colWidths=widths, hAlign="LEFT", repeatRows=1)
            t.setStyle(table_style())
            story.extend([t, Spacer(1, 9)])
    return story


def footer(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 8.5)
    canvas.setFillColor(MUTED)
    canvas.drawString(inch, 0.55 * inch, "Rentify Design Plan")
    canvas.drawRightString(7.5 * inch, 0.55 * inch, f"Page {doc.page}")
    canvas.restoreState()


def build_pdf():
    OUT_DIR.mkdir(exist_ok=True)
    doc = SimpleDocTemplate(
        str(PDF_PATH),
        pagesize=letter,
        rightMargin=inch,
        leftMargin=inch,
        topMargin=inch,
        bottomMargin=inch,
        title="Rentify Platform Design Plan",
        author="Codex",
    )
    doc.build(build_story(), onFirstPage=footer, onLaterPages=footer)
    print(PDF_PATH)


def wrap(draw, text, font, width):
    words = text.split()
    lines = []
    current = ""
    for word in words:
        candidate = f"{current} {word}".strip()
        if draw.textlength(candidate, font=font) <= width:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def preview_pages():
    PREVIEW_DIR.mkdir(exist_ok=True)
    for old_preview in PREVIEW_DIR.glob("page-*.png"):
        old_preview.unlink()
    width, height = 1275, 1650
    margin = 135
    page = Image.new("RGB", (width, height), "white")
    draw = ImageDraw.Draw(page)
    try:
        title_font = ImageFont.truetype("arialbd.ttf", 34)
        h1_font = ImageFont.truetype("arialbd.ttf", 23)
        h2_font = ImageFont.truetype("arialbd.ttf", 19)
        body_font = ImageFont.truetype("arial.ttf", 15)
        small_font = ImageFont.truetype("arial.ttf", 13)
        bold_font = ImageFont.truetype("arialbd.ttf", 14)
    except OSError:
        title_font = h1_font = h2_font = body_font = small_font = bold_font = ImageFont.load_default()

    page_no = 1
    y = margin

    def save_page():
        nonlocal page, draw, y, page_no
        draw.text((margin, height - 75), "Rentify Design Plan", fill="#59606A", font=small_font)
        draw.text((width - margin - 55, height - 75), f"Page {page_no}", fill="#59606A", font=small_font)
        page.save(PREVIEW_DIR / f"page-{page_no}.png")
        page_no += 1
        page = Image.new("RGB", (width, height), "white")
        draw = ImageDraw.Draw(page)
        y = margin

    def ensure(space):
        if y + space > height - margin:
            save_page()

    for item in CONTENT:
        kind = item[0]
        if kind == "title":
            ensure(60)
            draw.text((margin, y), item[1], fill="#0B2545", font=title_font)
            y += 48
        elif kind == "subtitle":
            for line in wrap(draw, item[1], body_font, width - 2 * margin):
                draw.text((margin, y), line, fill="#59606A", font=body_font)
                y += 24
            y += 14
        elif kind == "h1":
            if item[1] in PAGE_BREAK_BEFORE:
                save_page()
            ensure(55)
            y += 16
            draw.text((margin, y), item[1], fill="#2E74B5", font=h1_font)
            y += 40
        elif kind == "h2":
            ensure(42)
            draw.text((margin, y), item[1], fill="#2E74B5", font=h2_font)
            y += 32
        elif kind == "body":
            lines = wrap(draw, item[1], body_font, width - 2 * margin)
            ensure(24 * len(lines) + 12)
            for line in lines:
                draw.text((margin, y), line, fill="#202428", font=body_font)
                y += 23
            y += 7
        elif kind == "callout":
            lines = wrap(draw, item[2], body_font, width - 2 * margin - 240)
            box_h = max(82, 34 + 23 * len(lines))
            ensure(box_h + 16)
            draw.rounded_rectangle((margin, y, width - margin, y + box_h), radius=8, fill="#F7F9FC", outline="#D9E2EC")
            draw.text((margin + 16, y + 16), item[1], fill="#1F4D78", font=bold_font)
            text_y = y + 16
            for line in lines:
                draw.text((margin + 235, text_y), line, fill="#202428", font=body_font)
                text_y += 22
            y += box_h + 16
        elif kind == "kv":
            _, header, rows = item
            row_h = 58
            box_h = 42 + row_h * len(rows)
            ensure(box_h + 18)
            x0, x1 = margin, width - margin
            draw.rectangle((x0, y, x1, y + 42), fill="#E8EEF5", outline="#C9D3DF")
            draw.text((x0 + 14, y + 12), header, fill="#1F4D78", font=bold_font)
            y += 42
            for label, value in rows:
                draw.rectangle((x0, y, x0 + 250, y + row_h), fill="#F2F4F7", outline="#C9D3DF")
                draw.rectangle((x0 + 250, y, x1, y + row_h), fill="white", outline="#C9D3DF")
                draw.text((x0 + 14, y + 12), label, fill="#0B2545", font=bold_font)
                line_y = y + 10
                for line in wrap(draw, value, small_font, x1 - x0 - 285)[:2]:
                    draw.text((x0 + 268, line_y), line, fill="#202428", font=small_font)
                    line_y += 19
                y += row_h
            y += 18
        elif kind == "matrix":
            _, headers, rows = item
            cols = len(headers)
            col_w = (width - 2 * margin) / cols
            row_h = 82
            box_h = 46 + row_h * len(rows)
            ensure(box_h + 18)
            for i, h in enumerate(headers):
                x = margin + i * col_w
                draw.rectangle((x, y, x + col_w, y + 46), fill="#E8EEF5", outline="#C9D3DF")
                draw.text((x + 9, y + 14), h, fill="#1F4D78", font=bold_font)
            y += 46
            for row in rows:
                for i, value in enumerate(row):
                    x = margin + i * col_w
                    draw.rectangle((x, y, x + col_w, y + row_h), fill="white", outline="#C9D3DF")
                    font = bold_font if i == 0 else small_font
                    line_y = y + 8
                    for line in wrap(draw, value, font, col_w - 18)[:4]:
                        draw.text((x + 9, line_y), line, fill="#202428", font=font)
                        line_y += 17
                y += row_h
            y += 18
    save_page()
    print(PREVIEW_DIR)


if __name__ == "__main__":
    build_pdf()
    preview_pages()
