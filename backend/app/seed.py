"""
Seed catalogue for the AIRTIGHT x Nike Store.

Each product carries three hex colours that drive the 3D model on the
product page, plus authentic Nike product photography paths (image_url).
"""

from . import db

SIZES = ["6", "7", "8", "9", "10", "11", "12"]

PRODUCTS = [
    {
        "slug": "vertex-03-varsity-purple",
        "name": "AIRTIGHT x Nike Vertex 03",
        "subtitle": "Varsity Purple",
        "category": "men",
        "price_paise": 1_299_900,
        "mrp_paise": 1_549_900,
        "badge": "Just dropped",
        "rating": 4.8,
        "image_url": "/images/air-jordan-1-obsidian.png",
        "upper_color": "#f5f3ef",
        "accent_color": "#1e3a8a",
        "sole_color": "#38bdf8",
        "description": (
            "The Vertex 03 rebuilds our original court silhouette on a sculpted "
            "midsole. Premium Obsidian navy leather with University Blue swoosh "
            "and perforated toe box for all-day breathability and style."
        ),
    },
    {
        "slug": "apex-low-storm-blue",
        "name": "AIRTIGHT x Nike Apex Low",
        "subtitle": "Game Royal Blue",
        "category": "men",
        "price_paise": 1_049_900,
        "mrp_paise": 1_199_900,
        "badge": "Best seller",
        "rating": 4.7,
        "image_url": "/images/air-force-1-game-royal.png",
        "upper_color": "#2563eb",
        "accent_color": "#ffffff",
        "sole_color": "#ffffff",
        "description": (
            "A low-cut everyday trainer with Game Royal blue pebbled leather "
            "across the quarter, stitched Nike swoosh, rubber cupsole, and "
            "custom branded laces that transition effortlessly from court to street."
        ),
    },
    {
        "slug": "meridian-mid-triple-black",
        "name": "AIRTIGHT x Nike Meridian Mid",
        "subtitle": "Triple Black Canvas",
        "category": "unisex",
        "price_paise": 1_449_900,
        "mrp_paise": 1_649_900,
        "badge": "Classic",
        "rating": 4.6,
        "image_url": "/images/converse-all-star-black.png",
        "upper_color": "#1c1c1f",
        "accent_color": "#ffffff",
        "sole_color": "#26262a",
        "description": (
            "Mid-to-high top construction in durable black canvas with ankle star "
            "patch and padded ankle collar for lockdown. Vulcanized rubber sole "
            "delivers reliable grip and vintage flair."
        ),
    },
    {
        "slug": "cascade-runner-solar",
        "name": "AIRTIGHT x Nike Cascade Runner",
        "subtitle": "Shattered Backboard",
        "category": "men",
        "price_paise": 1_549_900,
        "mrp_paise": 1_799_900,
        "badge": "Heritage Drop",
        "rating": 4.9,
        "image_url": "/images/air-jordan-1-shattered-backboard.png",
        "upper_color": "#fff7ed",
        "accent_color": "#ea580c",
        "sole_color": "#18181b",
        "description": (
            "Inspired by the historic exhibition game in Italy where MJ shattered the "
            "glass backboard. Premium Starfish orange tumbled leather with black overlays "
            "and responsive Air-Sole cushioning."
        ),
    },
    {
        "slug": "halo-flyknit-mint",
        "name": "AIRTIGHT x Nike Halo Flyknit",
        "subtitle": "Volt Neon / Black",
        "category": "women",
        "price_paise": 1_249_900,
        "mrp_paise": 1_449_900,
        "badge": "High Energy",
        "rating": 4.7,
        "image_url": "/images/air-max-volt.png",
        "upper_color": "#a3e635",
        "accent_color": "#0f172a",
        "sole_color": "#84cc16",
        "description": (
            "A vibrant engineered mesh upper engineered with lightweight tubular "
            "Air Max cushioning. High-visibility Volt neon colorway turns heads "
            "with ultra-plush shock absorption on every stride."
        ),
    },
    {
        "slug": "orbit-zoom-crimson",
        "name": "AIRTIGHT x Nike Orbit Zoom",
        "subtitle": "Bright Crimson 360",
        "category": "women",
        "price_paise": 1_399_900,
        "mrp_paise": 1_599_900,
        "badge": "360 Air",
        "rating": 4.8,
        "image_url": "/images/air-max-2017-crimson.png",
        "upper_color": "#ef4444",
        "accent_color": "#ffffff",
        "sole_color": "#dc2626",
        "description": (
            "Responsive training shoe with a full-length 360 Max Air unit and bright crimson "
            "mesh cage that delivers smooth transitions and ventilated support during "
            "intense workouts."
        ),
    },
    {
        "slug": "pulse-trainer-slate",
        "name": "AIRTIGHT x Nike Pulse Trainer",
        "subtitle": "Triple White '07",
        "category": "unisex",
        "price_paise": 999_900,
        "mrp_paise": 1_099_900,
        "badge": "All-Time Best",
        "rating": 4.9,
        "image_url": "/images/air-force-1-triple-white.png",
        "upper_color": "#ffffff",
        "accent_color": "#f4f4f5",
        "sole_color": "#ffffff",
        "description": (
            "The timeless icon in crisp all-white leather. Features encapsulated Nike Air "
            "cushioning, non-marking rubber outsole, and pristine double-needle stitching "
            "for effortless everyday wear."
        ),
    },
    {
        "slug": "nimbus-court-kids",
        "name": "AIRTIGHT x Nike Nimbus Court",
        "subtitle": "All Star High Kids",
        "category": "kids",
        "price_paise": 499_900,
        "mrp_paise": 599_900,
        "badge": "Easy on",
        "rating": 4.9,
        "image_url": "/images/converse-all-star-black.png",
        "upper_color": "#18181b",
        "accent_color": "#ffffff",
        "sole_color": "#ffffff",
        "description": (
            "A kids' classic high-top shoe with lightweight canvas upper, durable rubber toe "
            "cap, and medial ventilation eyelets that withstand playground action and wipe clean."
        ),
    },
    {
        "slug": "air-jordan-1-retro-high-bred-toe",
        "name": "Air Jordan 1 Retro High OG",
        "subtitle": "Bred Toe (Gym Red / Black)",
        "category": "men",
        "price_paise": 1_699_900,
        "mrp_paise": 1_899_900,
        "badge": "Iconic Drop",
        "rating": 4.9,
        "image_url": "/images/air-jordan-1-bred-toe.png",
        "upper_color": "#ffffff",
        "accent_color": "#dc2626",
        "sole_color": "#111111",
        "description": (
            "The Air Jordan 1 Retro High OG 'Bred Toe' blends elements of the legendary "
            "'Bred' and 'Black Toe' colorways. Crafted with premium tumbled leather panels in "
            "gym red, summit white and black, finished with an encapsulated Air-Sole unit."
        ),
    },
    {
        "slug": "nike-air-max-tavas-red",
        "name": "Nike Air Max Tavas",
        "subtitle": "University Red / Black",
        "category": "men",
        "price_paise": 899_900,
        "mrp_paise": 1_049_900,
        "badge": "Road Tested",
        "rating": 4.6,
        "image_url": "/images/air-max-tavas-red.png",
        "upper_color": "#dc2626",
        "accent_color": "#18181b",
        "sole_color": "#ffffff",
        "description": (
            "Recalls the retro profile of the iconic running shoe with a visible Max Air heel "
            "unit and Waffle outsole. Seamless overlays over lightweight breathable mesh."
        ),
    },
    {
        "slug": "nike-air-huarache-pure-platinum",
        "name": "Nike Air Huarache",
        "subtitle": "Triple White / Pure Platinum",
        "category": "women",
        "price_paise": 1_149_900,
        "mrp_paise": 1_299_900,
        "badge": "Sock-Like Fit",
        "rating": 4.7,
        "image_url": "/images/air-huarache-white.png",
        "upper_color": "#fafafa",
        "accent_color": "#f4f4f5",
        "sole_color": "#ffffff",
        "description": (
            "Designed to hug your foot with super-breathable neoprene fabric and smooth white "
            "leather overlays. The iconic heel clip and stripped-away branding keep the classic look."
        ),
    },
    {
        "slug": "nike-air-zoom-pegasus-30",
        "name": "Nike Air Zoom Pegasus 30",
        "subtitle": "Gym Red / Midnight Navy",
        "category": "men",
        "price_paise": 949_900,
        "mrp_paise": 1_149_900,
        "badge": "Workhorse Runner",
        "rating": 4.8,
        "image_url": "/images/air-zoom-pegasus-30.png",
        "upper_color": "#e11d48",
        "accent_color": "#1e293b",
        "sole_color": "#f8fafc",
        "description": (
            "The trusted training workhorse with a Zoom Air heel unit for explosive energy "
            "return, engineered mesh for targeted cooling, and classic waffle treads."
        ),
    },
    {
        "slug": "nike-free-run-5-blue-orange",
        "name": "Nike Free Run 5.0",
        "subtitle": "Photo Blue / Total Orange",
        "category": "men",
        "price_paise": 849_900,
        "mrp_paise": 999_900,
        "badge": "Natural Motion",
        "rating": 4.7,
        "image_url": "/images/nike-free-run-blue.png",
        "upper_color": "#0284c7",
        "accent_color": "#ea580c",
        "sole_color": "#ffffff",
        "description": (
            "Lightweight barefoot-feel runner featuring a flexible siped outsole, dynamic Flywire "
            "midfoot cage, and breathable mesh in striking Photo Blue and Total Orange."
        ),
    },
    {
        "slug": "nike-air-max-1-chlorophyll",
        "name": "Nike Air Max 1",
        "subtitle": "Chlorophyll / Neutral Grey",
        "category": "unisex",
        "price_paise": 1_399_900,
        "mrp_paise": 1_599_900,
        "badge": "Tinker Hatfield OG",
        "rating": 4.9,
        "image_url": "/images/editorial-airmax1-green.jpg",
        "upper_color": "#ffffff",
        "accent_color": "#22c55e",
        "sole_color": "#ffffff",
        "description": (
            "The sneaker that started the Air revolution. Premium white mesh base with Chlorophyll "
            "green suede mudguards, neutral grey quarter panels, and visible Max Air cushioning."
        ),
    },
]


def seed(conn, force=False):
    """Insert the catalogue. Idempotent: existing slugs are updated or inserted.

    Pass force=True to overwrite the product rows (useful after editing catalogue).
    """
    inserted = 0
    for item in PRODUCTS:
        existing = conn.execute(
            "SELECT id FROM products WHERE slug = ?", (item["slug"],)
        ).fetchone()
        if existing and not force:
            conn.execute(
                "UPDATE products SET image_url=? WHERE id=?",
                (item.get("image_url", ""), existing["id"])
            )
            continue
        if existing:
            conn.execute(
                """UPDATE products SET name=?, subtitle=?, description=?, category=?,
                       price_paise=?, mrp_paise=?, badge=?, rating=?, image_url=?,
                       upper_color=?, accent_color=?, sole_color=? WHERE id=?""",
                (item["name"], item["subtitle"], item["description"], item["category"],
                 item["price_paise"], item["mrp_paise"], item["badge"], item["rating"],
                 item.get("image_url", ""), item["upper_color"], item["accent_color"],
                 item["sole_color"], existing["id"]),
            )
            product_id = existing["id"]
        else:
            cur = conn.execute(
                """INSERT INTO products (slug, name, subtitle, description, category,
                       price_paise, mrp_paise, badge, rating, image_url, upper_color,
                       accent_color, sole_color)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (item["slug"], item["name"], item["subtitle"], item["description"],
                 item["category"], item["price_paise"], item["mrp_paise"], item["badge"],
                 item["rating"], item.get("image_url", ""), item["upper_color"],
                 item["accent_color"], item["sole_color"]),
            )
            product_id = cur.lastrowid
            inserted += 1
        for index, size in enumerate(SIZES):
            # Deterministic but uneven stock so the UI has sold-out sizes to show.
            stock = 0 if (index == 0 and item["category"] == "men") else 4 + (index * 3) % 11
            conn.execute(
                """INSERT INTO product_variants (product_id, size, stock) VALUES (?,?,?)
                   ON CONFLICT (product_id, size) DO UPDATE SET stock = excluded.stock""",
                (product_id, size, stock),
            )
    return inserted


def main():
    """Allow `python -m app.seed` to build and populate the database."""
    db.init_db()
    with db.connection() as conn:
        count = seed(conn, force=True)
    print(f"Database ready at {db.DB_PATH} ({count} new/updated products, {len(PRODUCTS)} total).")


if __name__ == "__main__":
    main()
