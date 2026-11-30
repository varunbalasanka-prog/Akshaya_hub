"""Make fake JewelMate dumps for testing the upload sorter and checks.

python3 samples/generate.py   -> writes samples/<day>/<store>/*.xlsx

clean/   : one day, all 5 stores, every daily report, no planted mistakes
messy/   : same shape, with planted mistakes listed in messy/PLANTED.md
All names, numbers and phones are made up.
"""
import random, datetime, pathlib
from openpyxl import Workbook

OUT = pathlib.Path(__file__).parent
STORES = ["Theni", "Sivakasi", "Tirunelveli", "Tenkasi", "Zora"]
RSOS = {
    "Theni": ["MANOJ T", "REVATHI K"], "Sivakasi": ["KALAISELVI M", "ARUN KUMAR"],
    "Tirunelveli": ["VIGNESH R"], "Tenkasi": ["DIVYA L"], "Zora": ["PRIYA S", "KAVYA N"],
}
PRODUCTS = [  # category, product, avg price, margin
    ("Bracelet", "Gents Bracelet", 9000, .30), ("Bracelet", "Ladies Bracelet", 8500, .32),
    ("Necklace", "Antique Haram", 14000, .28), ("Necklace", "Oxidised Necklace", 6000, .40),
    ("Toe Ring", "Metti Design", 1800, .38), ("Anklet", "Baby Kolusu", 2500, .35),
    ("Pooja Items", "Kuthuvilakku", 16000, .22), ("Gift Article", "Silver Coin 10g", 1050, .06),
    ("Pooja Items", "Silver Plate", 12000, .24), ("Idol", "Ganesha Idol", 7000, .30),
]
SUPPLIERS = ["Jaipur Artisans", "Rajkot Silver House", "Salem Metal Craft", "Sree Silver Works"]
REASONS = ["Gift", "Festival", "Self Use", "Investment", "Wedding", "Baby Shower"]
SOURCES = ["Walk-in", "WhatsApp Broadcast", "Instagram", "Referral", "Google Search"]
WALKOUT = ["Design Not Available", "Price Too High", "Just Browsing", "Will Come Later", "Size Unavailable"]
CITY = {"Theni": "Theni", "Sivakasi": "Sivakasi", "Tirunelveli": "Tirunelveli", "Tenkasi": "Tenkasi", "Zora": "Sivakasi"}


def phone(r):
    return str(r.choice("6789")) + "".join(str(r.randint(0, 9)) for _ in range(9))


def write(path, title, headers, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    wb = Workbook(); ws = wb.active; ws.title = "Report"
    ws.append([title]); ws.append([]); ws.append(headers)
    for r in rows: ws.append(r)
    wb.save(path)


def make_store(day, store, r, messy):
    d = day.strftime("%d-%m-%Y")
    bills, items, profit, emp, exch, walk = [], [], [], [], [], []
    n_bills = {"Zora": 30, "Tirunelveli": 14}.get(store, 22)
    prefix = store[:3].upper()
    for b in range(1, n_bills + 1):
        inv = f"{prefix}{day:%y%m%d}{b:03d}"
        rso = r.choice(RSOS[store])
        mob = phone(r)
        lines = []
        for _ in range(r.choice([1, 1, 1, 2, 3])):
            cat, prod, price, margin = r.choice(PRODUCTS)
            sale = round(price * r.uniform(.7, 1.3))
            disc_pct = r.choice([0, 0, 2, 4, 6])
            disc = round(sale * disc_pct / 100)
            net = sale - disc
            cost = round(sale * (1 - margin))
            bc = f"{r.choice('ABCDEFGHJK')}{r.choice('ABCDEFGHJKL')}{r.randint(10000, 99999)}"
            lines.append(dict(cat=cat, prod=prod, net=net, sale=sale, cost=cost, disc=disc, disc_pct=disc_pct, bc=bc))
        total = sum(l["net"] for l in lines)
        exch_amt = 0
        if r.random() < .12:
            g = round(r.uniform(20, 300), 1)
            exch_amt = round(g * 54)
            exch.append([f"EX{inv}", d, g, exch_amt, rso, rso, f"Customer {b}"])
        bills.append([inv, d, f"Customer {b}", mob, total, 0, exch_amt, rso, r.choice(["New", "Repeat", "Repeat"]), r.choice(SOURCES), r.choice(REASONS), store])
        for l in lines:
            items.append([inv, d, l["bc"], l["cat"], l["prod"], f"Customer {b}", 1, l["net"], 0, 0, store])
            profit.append([d, "WeightBased" if l["cat"] != "Gift Article" else "PieceRate", l["bc"], l["prod"], l["cost"], l["sale"], l["sale"] - l["cost"], store])
            emp.append([inv, rso, f"U{sum(map(ord, rso)) % 900 + 100}", r.choice(SUPPLIERS), l["prod"], l["bc"], l["sale"], l["disc_pct"], l["disc"], d, store])
    for _ in range(r.randint(3, 8)):
        walk.append([phone(r), d, r.choice(WALKOUT), store, CITY[store]])

    planted = []
    if messy:
        if store == "Theni":
            bills.append(list(bills[3])); planted.append("Theni Sales + RSO: invoice repeated (duplicate row)")
            bills[5][1] = (day - datetime.timedelta(days=1)).strftime("%d-%m-%Y"); planted.append("Theni Sales + RSO: one bill dated the day before")
            bills[7][3] = ""; planted.append("Theni Sales + RSO: blank mobile number")
            bills[8][3] = "12345"; planted.append("Theni Sales + RSO: invalid mobile number")
        if store == "Sivakasi":
            emp[2][7] = 9; emp[2][8] = round(emp[2][6] * .09); planted.append("Sivakasi Sales by Employee: 9% discount (over the 6% cap)")
            profit[4][5] = profit[4][4] - 500; planted.append("Sivakasi Sales Profit: sold below purchase price")
            bills[2][7] = "SURESH P"; planted.append("Sivakasi Sales + RSO: salesperson not in the person mapping")
        if store == "Tirunelveli":
            planted.append("Tirunelveli: Sales by Employee not uploaded (missing report)")
            emp = None
        if store == "Tenkasi":
            inv = items[0][0]
            items = [i for i in items if i[0] != inv]; planted.append(f"Tenkasi: bill {inv} has no item lines")
            bills[1][4] += 750; planted.append("Tenkasi Sales + RSO: bill total doesn't match its item lines")
            bills[3][4] = -bills[3][4]; planted.append("Tenkasi Sales + RSO: negative bill amount")
        if store == "Zora":
            bills = bills[:6]; items = [i for i in items if i[0] in {b[0] for b in bills}]
            planted.append("Zora: only 6 bills (half an export, unusual day total)")
            exch.append(["EXBAD", d, "abc", 1000, "PRIYA S", "PRIYA S", "X"]); planted.append("Zora Exchange Details: weight is text, not a number")
    return dict(bills=bills, items=items, profit=profit, emp=emp, exch=exch, walk=walk), planted


def main():
    day = datetime.date(2026, 11, 29)
    for kind in ["clean", "messy"]:
        r = random.Random(42)
        all_planted = []
        for store in STORES:
            data, planted = make_store(day, store, r, kind == "messy")
            all_planted += planted
            base = OUT / kind / store
            t = f"AKSHAYA VELLI - {store.upper()}"
            write(base / "SalesReport.xlsx", f"{t} | Sales Report {day:%d-%m-%Y}",
                  ["Invoice No", "Bill Date", "Customer", "Mobile No", "Net Amount", "Scheme Net Amount", "Exchange Amount", "RSO", "Customer Type", "Sales Customertype", "PurchaseReason", "Store"], data["bills"])
            write(base / "SalesItems.xlsx", f"{t} | Sales Items",
                  ["Invoice No", "Date", "Barcode", "Category Name", "Product Name", "Customer", "Qty", "Net Amount", "Advance Booking Amount", "Exchange Amount", "Store"], data["items"])
            write(base / "SalesProfit.xlsx", f"{t} | Sales Profit",
                  ["Date", "Type", "Barcode", "Product Name", "Purchase Price", "Sales Price", "Profit", "Store"], data["profit"])
            if data["emp"] is not None:
                write(base / "SalesByEmployee.xlsx", f"{t} | Sales by Employee",
                      ["Invoice No", "Employee Name", "User ID", "Supplier Name", "Product Name", "Barcode", "Total", "Discount Percent", "Discount Amount", "Created Date", "Store"], data["emp"])
            write(base / "ExchangeDetails.xlsx", f"{t} | Exchange Details",
                  ["Bill No", "Date", "Weight (g)", "Amount", "Login User", "RSO", "Customer Name", "Store"], data["exch"])
            write(base / "NonPurchase.xlsx", f"{t} | Non Purchase",
                  ["Mobile No", "Entry Date", "Reason", "Entry Location", "City Name"], data["walk"])
        if all_planted:
            (OUT / kind / "PLANTED.md").write_text("# Planted mistakes\n\n" + "\n".join(f"- {p}" for p in all_planted) + "\n")


if __name__ == "__main__":
    main()
