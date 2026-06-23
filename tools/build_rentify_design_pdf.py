"""Build the editable Rentify design plan as a styled Word document."""

from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_ALIGN_VERTICAL
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "docs"
DOCX_PATH = OUT_DIR / "Rentify_Design_Plan.docx"

BLUE = RGBColor(46, 116, 181)
DARK_BLUE = RGBColor(31, 77, 120)
NAVY = RGBColor(11, 37, 69)
MUTED = RGBColor(89, 96, 106)
LIGHT_BLUE = "E8EEF5"
LIGHT_GRAY = "F2F4F7"
PALE = "F7F9FC"
WHITE = "FFFFFF"
BORDER = "C9D3DF"


# The helpers below edit WordprocessingML properties not exposed by python-docx.
def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=80, start=120, bottom=80, end=120):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for m, v in {"top": top, "start": start, "bottom": bottom, "end": end}.items():
        node = tc_mar.find(qn(f"w:{m}"))
        if node is None:
            node = OxmlElement(f"w:{m}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(v))
        node.set(qn("w:type"), "dxa")


def set_table_borders(table, color=BORDER, size="6"):
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.first_child_found_in("w:tblBorders")
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ["top", "left", "bottom", "right", "insideH", "insideV"]:
        tag = f"w:{edge}"
        element = borders.find(qn(tag))
        if element is None:
            element = OxmlElement(tag)
            borders.append(element)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), size)
        element.set(qn("w:space"), "0")
        element.set(qn("w:color"), color)


def set_table_width(table, widths):
    table.autofit = False
    total = sum(widths)
    tbl_pr = table._tbl.tblPr
    tbl_w = tbl_pr.first_child_found_in("w:tblW")
    if tbl_w is None:
        tbl_w = OxmlElement("w:tblW")
        tbl_pr.append(tbl_w)
    tbl_w.set(qn("w:w"), str(total))
    tbl_w.set(qn("w:type"), "dxa")

    tbl_ind = tbl_pr.first_child_found_in("w:tblInd")
    if tbl_ind is None:
        tbl_ind = OxmlElement("w:tblInd")
        tbl_pr.append(tbl_ind)
    tbl_ind.set(qn("w:w"), "120")
    tbl_ind.set(qn("w:type"), "dxa")

    grid = table._tbl.tblGrid
    if grid is None:
        grid = OxmlElement("w:tblGrid")
        table._tbl.insert(0, grid)
    for child in list(grid):
        grid.remove(child)
    for width in widths:
        col = OxmlElement("w:gridCol")
        col.set(qn("w:w"), str(width))
        grid.append(col)

    for row in table.rows:
        for idx, width in enumerate(widths):
            cell = row.cells[idx]
            cell.width = width
            tc_pr = cell._tc.get_or_add_tcPr()
            tc_w = tc_pr.first_child_found_in("w:tcW")
            if tc_w is None:
                tc_w = OxmlElement("w:tcW")
                tc_pr.append(tc_w)
            tc_w.set(qn("w:w"), str(width))
            tc_w.set(qn("w:type"), "dxa")
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            set_cell_margins(cell)


def set_font(run, size=11, color=None, bold=None, italic=None):
    run.font.name = "Calibri"
    run._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
    run._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
    run.font.size = Pt(size)
    if color:
        run.font.color.rgb = color
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic


def style_para(paragraph, before=0, after=6, line=1.25, align=None):
    fmt = paragraph.paragraph_format
    fmt.space_before = Pt(before)
    fmt.space_after = Pt(after)
    fmt.line_spacing = line
    if align is not None:
        paragraph.alignment = align


def add_title(doc, text):
    p = doc.add_paragraph()
    style_para(p, before=0, after=8, line=1.0)
    r = p.add_run(text)
    set_font(r, size=26, color=NAVY, bold=True)
    return p


def add_subtitle(doc, text):
    p = doc.add_paragraph()
    style_para(p, after=16, line=1.2)
    r = p.add_run(text)
    set_font(r, size=12, color=MUTED)
    return p


def add_h1(doc, text):
    p = doc.add_paragraph()
    style_para(p, before=18, after=10, line=1.0)
    r = p.add_run(text)
    set_font(r, size=16, color=BLUE, bold=True)
    return p


def add_h2(doc, text):
    p = doc.add_paragraph()
    style_para(p, before=14, after=7, line=1.05)
    r = p.add_run(text)
    set_font(r, size=13, color=BLUE, bold=True)
    return p


def add_body(doc, text, after=6):
    p = doc.add_paragraph()
    style_para(p, after=after, line=1.25)
    r = p.add_run(text)
    set_font(r, size=11, color=RGBColor(32, 36, 40))
    return p


def add_callout(doc, title, text):
    table = doc.add_table(rows=1, cols=1)
    set_table_width(table, [9360])
    set_table_borders(table, color="D9E2EC", size="4")
    cell = table.cell(0, 0)
    set_cell_shading(cell, PALE)
    p = cell.paragraphs[0]
    style_para(p, after=3, line=1.2)
    r = p.add_run(title)
    set_font(r, size=11, color=DARK_BLUE, bold=True)
    p2 = cell.add_paragraph()
    style_para(p2, after=0, line=1.25)
    r2 = p2.add_run(text)
    set_font(r2, size=10.5, color=RGBColor(45, 50, 56))
    doc.add_paragraph()


def add_kv_table(doc, rows, widths=(2160, 7200), header=None):
    table = doc.add_table(rows=0, cols=2)
    set_table_borders(table)
    if header:
        row = table.add_row()
        row.cells[0].merge(row.cells[1])
        set_cell_shading(row.cells[0], LIGHT_BLUE)
        p = row.cells[0].paragraphs[0]
        style_para(p, after=0, line=1.15)
        r = p.add_run(header)
        set_font(r, size=10.5, color=DARK_BLUE, bold=True)
    for label, value in rows:
        row = table.add_row()
        set_cell_shading(row.cells[0], LIGHT_GRAY)
        for cell in row.cells:
            set_cell_margins(cell)
        lp = row.cells[0].paragraphs[0]
        style_para(lp, after=0, line=1.15)
        lr = lp.add_run(label)
        set_font(lr, size=10.5, color=NAVY, bold=True)
        vp = row.cells[1].paragraphs[0]
        style_para(vp, after=0, line=1.15)
        vr = vp.add_run(value)
        set_font(vr, size=10.5, color=RGBColor(38, 43, 49))
    set_table_width(table, list(widths))
    doc.add_paragraph()
    return table


def add_matrix(doc, headers, rows, widths, header_fill=LIGHT_BLUE):
    table = doc.add_table(rows=1, cols=len(headers))
    set_table_borders(table)
    for idx, header in enumerate(headers):
        cell = table.rows[0].cells[idx]
        set_cell_shading(cell, header_fill)
        p = cell.paragraphs[0]
        style_para(p, after=0, line=1.1, align=WD_ALIGN_PARAGRAPH.CENTER)
        r = p.add_run(header)
        set_font(r, size=10, color=DARK_BLUE, bold=True)
    for row_data in rows:
        row = table.add_row()
        for idx, value in enumerate(row_data):
            cell = row.cells[idx]
            set_cell_shading(cell, WHITE)
            p = cell.paragraphs[0]
            style_para(p, after=0, line=1.15)
            if idx in (0, len(row_data) - 1):
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r = p.add_run(value)
            set_font(r, size=9.7, color=RGBColor(36, 41, 46), bold=(idx == 0))
    set_table_width(table, widths)
    doc.add_paragraph()
    return table


def add_footer(section):
    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    style_para(footer, after=0, line=1.0)
    run = footer.add_run("Rentify Design Plan")
    set_font(run, size=9, color=MUTED)


def configure_doc(doc):
    section = doc.sections[0]
    section.top_margin = Inches(1)
    section.right_margin = Inches(1)
    section.bottom_margin = Inches(1)
    section.left_margin = Inches(1)
    section.header_distance = Inches(0.492)
    section.footer_distance = Inches(0.492)
    add_footer(section)

    styles = doc.styles
    normal = styles["Normal"]
    normal.font.name = "Calibri"
    normal._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
    normal._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
    normal.font.size = Pt(11)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.25


def build():
    OUT_DIR.mkdir(exist_ok=True)
    doc = Document()
    configure_doc(doc)

    add_title(doc, "Rentify Platform Design Plan")
    add_subtitle(
        doc,
        "Professional product and implementation design for completing the Rentify rental management platform.",
    )
    add_kv_table(
        doc,
        [
            ("Project", "Rentify rental property platform"),
            ("Prepared for", "Development and portfolio presentation"),
            ("Current stage", "MVP moving toward production-ready platform"),
            ("Primary stack", "Express, EJS, MongoDB/Mongoose, Passport, Multer"),
            ("Document purpose", "Define the product design, core workflows, data model, and build roadmap."),
        ],
        header="Document Control",
    )
    add_callout(
        doc,
        "Design intent",
        "Rentify should feel like a practical rental management tool: clear listings, fast search, trustworthy ownership rules, simple dashboards, and direct landlord-tenant actions.",
    )

    add_h1(doc, "1. Product Vision")
    add_body(
        doc,
        "Rentify helps tenants discover available rental properties and helps landlords manage listings, availability, reviews, and tenant interest from one web application.",
    )
    add_matrix(
        doc,
        ["Audience", "Primary Goals", "Core Screens", "Success Signal"],
        [
            ("Tenant", "Search rentals, compare options, save favorites, contact landlords.", "Property index, property detail, tenant dashboard.", "Finds relevant properties quickly and can act without confusion."),
            ("Landlord", "Create listings, manage availability, review inquiries, maintain listing quality.", "New/edit listing, landlord dashboard, profile.", "Can maintain accurate listings with low friction."),
            ("Admin", "Moderate data, support users, correct listing or review issues.", "Admin-enabled property/review controls.", "Can resolve ownership and content issues safely."),
        ],
        [1320, 3240, 2520, 2280],
    )

    add_h1(doc, "2. Current Platform Baseline")
    add_matrix(
        doc,
        ["Area", "Implemented", "Still Needed", "Priority"],
        [
            ("Authentication", "Register, login, logout, session user in templates.", "Editable profile details and account settings.", "High"),
            ("Properties", "CRUD, owner relation, protected edit/delete, local image upload.", "Multiple images and Cloudinary storage.", "High"),
            ("Reviews", "Create/delete reviews with author protection.", "Review display refinements and moderation history.", "Medium"),
            ("Search", "Search text, location, price range, type, status filters.", "Sorting and pagination for larger data sets.", "Medium"),
            ("Dashboards", "Profile summary and user listings.", "Dedicated tenant and landlord dashboards.", "High"),
        ],
        [1500, 3000, 3300, 1560],
    )

    add_h1(doc, "3. Information Architecture")
    add_kv_table(
        doc,
        [
            ("Home", "Featured recent properties and entry point into browsing."),
            ("Properties", "Searchable and filterable rental catalog."),
            ("Property Detail", "Listing summary, image, description, landlord, status, reviews, management actions."),
            ("Create/Edit Property", "Landlord listing forms with image, type, price, status, and description fields."),
            ("Profile", "Signed-in user account summary, listings owned, and activity counts."),
            ("Future Dashboards", "Role-specific tenant and landlord workspaces."),
        ],
        header="Primary Navigation Model",
    )

    add_h1(doc, "4. Core User Flows")
    add_matrix(
        doc,
        ["Flow", "Entry", "Steps", "End State"],
        [
            ("Tenant search", "Properties page", "Search by text or location; filter by price, type, and availability; open details.", "Tenant identifies relevant property."),
            ("Landlord listing", "Add Property", "Login; complete title/location/type/status/price/description/image; submit.", "Listing appears in catalog and profile."),
            ("Property management", "Profile or detail page", "Owner opens listing; edits data or deletes listing when appropriate.", "Catalog stays accurate."),
            ("Review authoring", "Property detail", "Logged-in user writes rating/comment; author is attached automatically.", "Review appears under listing with protected delete."),
            ("Future contact", "Property detail", "Tenant sends inquiry to landlord or reveals landlord contact action.", "Landlord receives tenant interest."),
        ],
        [1620, 1800, 4140, 1800],
    )

    add_h1(doc, "5. Data Model Design")
    add_matrix(
        doc,
        ["Model", "Important Fields", "Relationships", "Design Notes"],
        [
            ("User", "username, email, password hash, isAdmin", "Owns properties; authors reviews; future favorites.", "Passport-local-mongoose handles credentials."),
            ("Property", "title, price, location, image, propertyType, status, description", "Belongs to owner; contains review references.", "Status values should drive tenant-facing availability."),
            ("Review", "rating, comment, author", "Belongs to user; referenced by property.", "Delete must require author or admin."),
            ("Future Favorite", "user, property, createdAt", "Many saved properties per tenant.", "Can be embedded on User or stored as separate collection."),
            ("Future Inquiry", "tenant, landlord, property, message, status", "Connects tenant interest to landlord workflow.", "Supports contact and dashboards."),
        ],
        [1320, 2880, 2280, 2880],
    )

    add_h1(doc, "6. Screen Design Requirements")
    add_h2(doc, "Property catalog")
    add_body(
        doc,
        "The catalog should prioritize scanning. Each card should expose image, title, price, location, property type, availability status, and a clear detail action.",
    )
    add_h2(doc, "Property detail")
    add_body(
        doc,
        "The detail page should make rent, status, location, landlord, and management permissions immediately visible. Review actions should only appear to users who can perform them.",
    )
    add_h2(doc, "Landlord forms")
    add_body(
        doc,
        "Create and edit forms should remain straightforward: property basics first, image upload near the top, pricing and availability before the description, and clear save/cancel actions.",
    )
    add_h2(doc, "Dashboards")
    add_body(
        doc,
        "Tenant dashboards should focus on saved properties and inquiries. Landlord dashboards should focus on owned listings, statuses, inquiries, and quick listing updates.",
    )

    add_h1(doc, "7. Roadmap and Acceptance Criteria")
    add_matrix(
        doc,
        ["Phase", "Scope", "Acceptance Criteria", "Status"],
        [
            ("Phase 1", "Auth, CRUD, ownership, reusable middleware, review authors, profile.", "Users can sign in, manage owned listings, and only delete their own reviews unless admin.", "Built"),
            ("Phase 2A", "Search, filters, property type, availability status.", "Catalog supports query text, location, price range, type, and status filters.", "Built"),
            ("Phase 2B", "Multiple images and Cloudinary upload storage.", "Listings support image arrays; uploads are stored remotely with delete metadata.", "Next"),
            ("Phase 3A", "Favorites and landlord contact.", "Tenants can save listings and contact landlords from detail pages.", "Planned"),
            ("Phase 3B", "Tenant and landlord dashboards.", "Each role has a focused dashboard with relevant actions and counts.", "Planned"),
        ],
        [1320, 2880, 3300, 1860],
    )

    add_h1(doc, "8. Production Readiness Notes")
    add_kv_table(
        doc,
        [
            ("Configuration", "Move session secret, database URI, and Cloudinary credentials into environment variables."),
            ("Persistence", "Use a production session store instead of the default memory store."),
            ("Security", "Keep route permissions centralized and validate all form inputs server-side."),
            ("Images", "Store Cloudinary secure URLs and public IDs; remove replaced images when appropriate."),
            ("Performance", "Add pagination and indexes for search fields once listing volume grows."),
            ("Testing", "Add route tests for auth redirects, ownership checks, review author checks, and filter queries."),
        ],
        header="Launch Checklist",
    )

    add_callout(
        doc,
        "Recommended next build step",
        "Implement multiple property images with Cloudinary and Multer, then update the property detail page to show an image gallery.",
    )

    doc.save(DOCX_PATH)
    print(DOCX_PATH)


if __name__ == "__main__":
    build()
