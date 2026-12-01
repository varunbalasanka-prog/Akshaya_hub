"""Make 90 days of fake sales for the dashboard demo (public/demo/sales.json).

All names, phones and amounts are made up. Shape follows the JewelMate Sales + Sales Items reports.
Compact format: dictionaries for repeated strings, one array per bill line.
"""
import json, random, datetime, pathlib

R = random.Random(7)
OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "demo" / "sales.json"
STORES = {"Theni": 1.0, "Sivakasi": 1.25, "Tirunelveli": 0.6, "Tenkasi": 0.8, "Zora": 1.4}
RSOS = {
    "Theni": ["MANOJ T", "REVATHI K", "SELVI P"], "Sivakasi": ["KALAISELVI M", "ARUN KUMAR", "MURUGAN S"],
    "Tirunelveli": ["VIGNESH R", "LAKSHMI D"], "Tenkasi": ["DIVYA L", "RAJA K"], "Zora": ["PRIYA S", "KAVYA N", "SANJAY M"],
}
RSO_SKILL = {n: R.uniform(.8, 1.25) for v in RSOS.values() for n in v}
PRODUCTS = [  # category, product, avg price, margin, weight
    ("Bracelet", "Gents Bracelet", 9000, .30, 6), ("Bracelet", "Ladies Bracelet", 8500, .32, 6),
    ("Necklace", "Antique Haram", 14000, .28, 3), ("Necklace", "Oxidised Necklace", 6000, .40, 5),
    ("Toe Ring", "Metti Design", 1800, .38, 10), ("Toe Ring", "Metti Plain", 1200, .30, 8),
    ("Anklet", "Baby Kolusu", 2500, .35, 9), ("Anklet", "Ladies Kolusu", 7500, .33, 7),
    ("Pooja Items", "Kuthuvilakku", 16000, .22, 3), ("Pooja Items", "Silver Plate", 12000, .24, 3),
    ("Gift Article", "Silver Coin 10g", 1050, .06, 12), ("Gift Article", "Photo Frame", 4500, .45, 4),
    ("Idol", "Ganesha Idol", 7000, .30, 3), ("Ring", "Gents Ring", 2200, .36, 6),
    ("Chain", "Rope Chain", 5500, .26, 5), ("Bangle", "Kids Bangle", 3200, .34, 5),
]
WEIGHTS = [p[4] for p in PRODUCTS]
SOURCES = ["Walk-in", "WhatsApp Broadcast", "Instagram", "Referral", "Google Search", "Hoarding"]
SRC_W = [40, 18, 14, 14, 8, 6]
REASONS = ["Gift", "Festival", "Self Use", "Investment", "Wedding", "Baby Shower", "Temple Offering"]
REASON_W = [30, 22, 20, 8, 10, 6, 4]
DOW = [0.85, 0.75, 0.8, 0.85, 0.95, 1.15, 1.6]  # Mon..Sun
FESTIVALS = {datetime.date(2026, 11, 8): 3.2, datetime.date(2026, 11, 7): 2.2, datetime.date(2026, 11, 6): 1.6,
             datetime.date(2026, 10, 20): 1.8, datetime.date(2026, 10, 19): 1.4, datetime.date(2026, 9, 14): 1.3}

end = datetime.date(2026, 11, 29)
days = [end - datetime.timedelta(days=i) for i in range(89, -1, -1)]
dicts = {k: [] for k in ["store", "rso", "cat", "prod", "src", "reason"]}
def idx(kind, v):
    d = dicts[kind]
    if v not in d: d.append(v)
    return d.index(v)

customers = {s: [] for s in STORES}
bills, lines, exch = [], [], []
for day in days:
    for store, size in STORES.items():
        n = max(1, int(R.gauss(20 * size * DOW[day.weekday()] * FESTIVALS.get(day, 1), 3)))
        for b in range(n):
            inv = f"{store[:3].upper()}{day:%y%m%d}{b:03d}"
            rso = R.choices(RSOS[store], [RSO_SKILL[x] for x in RSOS[store]])[0]
            repeat = bool(customers[store]) and R.random() < .55
            cust = R.choice(customers[store]) if repeat else f"9{R.randint(100000000, 999999999)}"
            if not repeat: customers[store].append(cust)
            reason = R.choices(REASONS, REASON_W)[0]
            nlines = R.choices([1, 2, 3, 4], [60, 25, 10, 5])[0]
            total = 0
            for _ in range(nlines):
                cat, prod, price, margin, _w = R.choices(PRODUCTS, WEIGHTS)[0]
                sale = round(price * R.uniform(.6, 1.5) * RSO_SKILL[rso] ** .3)
                disc_pct = R.choices([0, 1, 2, 3, 4, 5, 6], [30, 5, 15, 10, 10, 10, 20])[0]
                disc = round(sale * disc_pct / 100)
                cost = round(sale * (1 - margin * R.uniform(.8, 1.2)))
                net = sale - disc
                total += net
                lines.append([len(bills), idx("cat", cat), idx("prod", prod), net, cost, disc])
            if R.random() < .04:
                g = round(R.uniform(20, 400), 1)
                exch.append([len(bills), g, round(g * R.uniform(48, 60))])
            bills.append([inv, day.isoformat(), idx("store", store), idx("rso", rso), cust, 0 if repeat else 1,
                          idx("src", R.choices(SOURCES, SRC_W)[0]), idx("reason", reason), total])

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps({
    "note": "Made-up demo data. Not real Akshaya Velli sales.",
    "dicts": dicts,
    "bills": {"cols": ["invoice", "date", "store", "rso", "mobile", "isNew", "source", "reason", "net"], "rows": bills},
    "lines": {"cols": ["bill", "cat", "prod", "net", "cost", "discount"], "rows": lines},
    "exchange": {"cols": ["bill", "grams", "amount"], "rows": exch},
}, separators=(",", ":")))
print(len(bills), "bills", len(lines), "lines", OUT.stat().st_size // 1024, "KB")
