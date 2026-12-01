import { describe, expect, it } from "vitest";
import { classify, toRecords } from "./classify";
import { checkFile, missingReports, parseDate, tieOutSalesVsItems } from "./checks";

const salesRso = [
  ["AKSHAYA VELLI - THENI"],
  ["Sales Report 13-05-2025"],
  ["Invoice No", "Bill Date", "Customer", "Mobile No", "Net Amount", "RSO", "Customer Type", "PurchaseReason"],
  ["INV1", "13-05-2025", "Ravi", "9876543210", 12000, "MANOJ T", "New", "Gift"],
  ["INV2", "13-05-2025", "Mala", "", 8000, "REVATHI K", "Repeat", "Festival"],
  ["INV2", "13-05-2025", "Mala", "", 8000, "REVATHI K", "Repeat", "Festival"],
  ["INV3", "12-05-2025", "Anu", "12345", -500, "NEW PERSON", "Repeat", "Self Use"],
];

const salesItems = [
  ["Invoice No", "Date", "Barcode", "Category Name", "Product Name", "Qty", "Net Amount"],
  ["INV1", "13/05/2025", "B1", "Bracelet", "Gents Bracelet", 1, 7000],
  ["INV1", "13/05/2025", "B2", "Ring", "Ring", 1, 5000],
  ["INV2", "13/05/2025", "B3", "Anklet", "Baby Kolusu", 1, 7500],
  ["INV9", "13/05/2025", "B4", "Chain", "Chain", 1, 900],
];

describe("classify", () => {
  it("finds the header under title rows and picks Sales + RSO", () => {
    const c = classify(salesRso);
    expect(c.type?.id).toBe("sales_rso");
    expect(c.headerRow).toBe(2);
  });
  it("tells Sales Items apart from Sales + RSO", () => {
    expect(classify(salesItems).type?.id).toBe("sales_items");
  });
  it("recognises the real JewelMate sales and stock exports (headers from the audit)", () => {
    const sales = [["Sales No", "Invoice No", "Sales Date", "Location", "Employee Name", "RSO Emp", "Customer Name", "Mobile No", "Barcode", "Product Name", "Product Type", "Sales Type", "Sales Price", "Purchase Price", "Board Rate", "Discount Percent", "Discount Amount", "Net Amount", "Aging"],
      ["S1", "INV1", "13/05/2025", "THENI", "MANOJ T", "MANOJ T", "Ravi", "9876543210", "AB12345", "Gents Bracelet", "Silver", "Weight", 9000, 6300, 95, 2, 180, 8820, 140]];
    expect(classify(sales).type?.id).toBe("sales_lines");
    const stock = [["Barcode No", "Product Name", "Category Name", "Sales Type", "Weight", "Qty", "Purchase Price", "Is Available", "Entered Type", "Aging"]];
    expect(classify(stock).type?.id).toBe("stock_by_barcode");
  });
  it("returns null for an unknown file", () => {
    expect(classify([["Foo", "Bar", "Baz"], [1, 2, 3]]).type).toBeNull();
  });
});

describe("parseDate", () => {
  it("reads Indian, ISO, Excel serial and Date values", () => {
    expect(parseDate("13-05-2025")).toBe("2025-05-13");
    expect(parseDate("13/05/2025 10:22")).toBe("2025-05-13");
    expect(parseDate("2025-05-13")).toBe("2025-05-13");
    expect(parseDate(45790)).toBe("2025-05-13");
    expect(parseDate("31-02-2025")).toBeNull();
  });
});

describe("checkFile", () => {
  it("flags duplicates, wrong dates, negatives, bad mobiles and unknown people", () => {
    const c = classify(salesRso);
    const recs = toRecords(salesRso, c);
    const res = checkFile(c.type!, c.headers, c.columns, recs, {
      expectedDate: "2025-05-13",
      knownPeople: new Set(["manoj t", "revathi k"]),
    });
    const codes = res.issues.map((i) => i.code);
    expect(res.status).toBe("fail");
    expect(codes).toEqual(expect.arrayContaining(["duplicate_rows", "wrong_date", "negative_amount", "mobile_missing", "mobile_invalid", "unknown_person"]));
    expect(res.dateFrom).toBe("2025-05-12");
  });
  it("fails an empty file", () => {
    const c = classify(salesItems.slice(0, 1));
    expect(checkFile(c.type!, c.headers, c.columns, []).status).toBe("fail");
  });
});

describe("cross-file checks", () => {
  it("lists missing daily reports", () => {
    expect(missingReports(["sales_rso", "sales_items"]).map((i) => i.message)).toEqual(["Sales Profit not uploaded", "Sales by Employee not uploaded"]);
  });
  it("ties bill totals to item lines", () => {
    const s = toRecords(salesRso, classify(salesRso));
    const it_ = toRecords(salesItems, classify(salesItems));
    const codes = tieOutSalesVsItems(s, it_).map((i) => i.code);
    expect(codes).toEqual(["bill_total_mismatch", "bill_without_items", "items_without_bill"]);
  });
});
