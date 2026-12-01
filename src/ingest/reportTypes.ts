// JewelMate export types, taken from the "Data Sources" sheet of charts.xlsx.
// Column names are matched loosely (case, spaces and punctuation ignored, aliases allowed).
// Tune `required` / `aliases` against real dumps: the sheet lists fields, not exact headers.

export type Column = { name: string; aliases?: string[] };

export type ReportType = {
  id: string;
  label: string;
  grain: string;
  required: Column[]; // must all be present to classify as this type
  optional: Column[];
  dateColumn?: string; // canonical name of the column holding the business date
  key: string[]; // canonical names that identify one row (for duplicate checks)
  amounts?: string[]; // money / weight columns that should not be negative
  mobile?: string;
  person?: string; // salesperson column, checked against the person mapping
  store?: string;
};

const c = (name: string, ...aliases: string[]): Column => ({ name, aliases });

export const REPORT_TYPES: ReportType[] = [
  {
    id: "sales_rso",
    label: "Sales + RSO",
    grain: "One bill",
    required: [c("Invoice No", "Bill No", "Sales No"), c("Net Amount"), c("RSO", "RSO Name", "RSO Emp"), c("Customer Type")],
    optional: [c("Bill Date", "Date", "Sales Date"), c("Mobile No", "Mobile", "Phone"), c("Scheme Net Amount"), c("Exchange Amount"), c("Exchange Weight"), c("Scheme Bonus"), c("Return Amount"), c("Sales Customertype", "Sales Customer Type"), c("PurchaseReason", "Purchase Reason"), c("Customer", "Customer Name"), c("Store", "Branch", "Location")],
    dateColumn: "Bill Date",
    key: ["Invoice No"],
    amounts: ["Net Amount"],
    mobile: "Mobile No",
    person: "RSO",
    store: "Store",
  },
  {
    id: "sales_items",
    label: "Sales Items",
    grain: "One bill line",
    required: [c("Invoice No", "Bill No", "Sales No"), c("Barcode"), c("Category Name", "Category"), c("Product Name", "Product"), c("Net Amount")],
    optional: [c("Date", "Bill Date", "Sales Date"), c("Qty", "Quantity"), c("Customer", "Customer Name"), c("Advance Booking Amount"), c("Exchange Amount"), c("Store", "Branch", "Location")],
    dateColumn: "Date",
    key: ["Invoice No", "Barcode"],
    amounts: ["Net Amount", "Qty"],
    store: "Store",
  },
  {
    id: "sales_profit",
    label: "Sales Profit",
    grain: "One bill line",
    required: [c("Barcode"), c("Purchase Price", "Purchase"), c("Sales Price", "Sales"), c("Profit", "GP")],
    optional: [c("Date", "Sales Date"), c("Type"), c("Product Name", "Product"), c("Store", "Branch", "Location")],
    dateColumn: "Date",
    key: ["Barcode", "Date"],
    amounts: ["Purchase Price", "Sales Price"],
    store: "Store",
  },
  {
    id: "sales_by_employee",
    label: "Sales by Employee",
    grain: "One bill line",
    required: [c("Employee Name", "Employee"), c("User ID", "UserID"), c("Discount Amount"), c("Total")],
    optional: [c("Invoice No", "Bill No"), c("Supplier Name", "Supplier"), c("Product Name", "Product"), c("Discount Percent", "Discount %"), c("Created Date", "Date"), c("Barcode"), c("Store", "Branch", "Location")],
    dateColumn: "Created Date",
    key: ["Invoice No", "Barcode", "Product Name"],
    amounts: ["Total", "Discount Amount"],
    person: "Employee Name",
    store: "Store",
  },
  {
    id: "exchange_details",
    label: "Exchange Details",
    grain: "One exchange bill",
    required: [c("Bill No", "Exchange No", "Sales No"), c("Weight", "Weight (g)", "Weight g", "Exchange Weight"), c("Amount", "Exchange Amount")],
    optional: [c("Date", "Sales Date"), c("Board Rate"), c("Paid Amount"), c("Login User"), c("RSO", "Employee Name"), c("Customer Name", "Customer"), c("Store", "Branch", "Location")],
    dateColumn: "Date",
    key: ["Bill No"],
    amounts: ["Weight", "Amount"],
    person: "RSO",
    store: "Store",
  },
  {
    id: "non_purchase",
    label: "Non-Purchase",
    grain: "One walk-in who didn't buy",
    required: [c("Mobile No", "Mobile"), c("Entry Date"), c("Reason")],
    optional: [c("Entry Location", "Location"), c("City Name", "City")],
    dateColumn: "Entry Date",
    key: ["Mobile No", "Entry Date"],
    mobile: "Mobile No",
  },
  {
    id: "non_purchase_buyer",
    label: "Non-Purchase → Buyer",
    grain: "One walk-in who later bought",
    required: [c("Mobile No", "Mobile"), c("Walk-in Date", "Walkin Date"), c("Purchase Date")],
    optional: [c("Entry Location", "Location"), c("City Name", "City")],
    dateColumn: "Purchase Date",
    key: ["Mobile No", "Purchase Date"],
    mobile: "Mobile No",
  },
  {
    id: "stock_by_barcode",
    label: "Stock by Barcode",
    grain: "One item in stock",
    required: [c("Barcode", "Barcode No"), c("Cost", "Purchase Price"), c("Aging", "Inward Date", "Aging 2"), c("Is Available")],
    optional: [c("Product", "Product Name"), c("Category Name", "Category"), c("Weight"), c("Qty"), c("Sales Type"), c("Entered Type"), c("Supplier", "Supplier Name")],
    // JewelMate's "Location" in this file is where the item was first bought, not where it is now,
    // so the store comes from the file's title rows instead.
    key: ["Barcode"],
    amounts: ["Cost", "Weight"],
  },
  {
    id: "sales_summary_itemwise",
    label: "Sales Summary Itemwise",
    grain: "One bill line",
    required: [c("Sales No"), c("Barcode"), c("Sales Type"), c("Taxable"), c("GST")],
    optional: [c("Sales Date"), c("Customer"), c("RSO", "RSO Emp"), c("Mobile No"), c("Product Type"), c("Product Name"), c("Weight"), c("MC"), c("Discount"), c("Sales Return"), c("Total")],
    dateColumn: "Sales Date",
    key: ["Sales No", "Barcode"],
    amounts: ["Taxable", "Weight"],
    mobile: "Mobile No",
    person: "RSO",
  },
  {
    id: "sales_lines",
    label: "Sales (line detail)",
    grain: "One bill line",
    // The detailed JewelMate sales export used in the company audit
    required: [c("Sales No"), c("Sales Date"), c("Barcode"), c("Product Name"), c("Sales Price"), c("Board Rate")],
    optional: [c("Invoice No"), c("Location", "Store"), c("Employee Name"), c("RSO Emp", "RSO"), c("Customer Name"), c("Mobile No"), c("Product Type"), c("Sales Type"), c("Supplier Name"), c("Purchase Price"), c("Discount Percent"), c("Discount Amount"), c("Net Amount"), c("Total"), c("Sales Return"), c("Scheme No"), c("Aging")],
    dateColumn: "Sales Date",
    key: ["Sales No", "Barcode"],
    amounts: ["Sales Price", "Discount Amount"],
    mobile: "Mobile No",
    person: "Employee Name",
    store: "Location",
  },
  {
    id: "branch_transfer",
    label: "Branch transfer / received",
    grain: "One item moved between stores",
    required: [c("From Location"), c("To Location"), c("Transfer Date", "Received Date")],
    optional: [c("Product Code"), c("Product Name"), c("Category Name"), c("Transfer Weight"), c("Receive Weight"), c("Purchase Price"), c("Sales Price")],
    dateColumn: "Transfer Date",
    key: ["Product Code", "Transfer Date"],
    amounts: ["Transfer Weight", "Receive Weight"],
  },
  {
    id: "scheme_pending",
    label: "Scheme collection pending",
    grain: "One scheme account",
    required: [c("Scheme Name"), c("Balance Due"), c("Paid Amount"), c("End Date")],
    optional: [c("Status Name"), c("Due Monts", "Due Months"), c("Sales No"), c("Mobile No"), c("Location", "Store")],
    key: ["Sales No", "Scheme Name"],
    amounts: ["Balance Due", "Paid Amount"],
    mobile: "Mobile No",
  },
  {
    id: "service_entry",
    label: "Service entry",
    grain: "One repair job",
    required: [c("Service Date"), c("Status Name"), c("Estimate Amount")],
    optional: [c("Service No"), c("Estimated Date"), c("Complaint"), c("Location", "Store")],
    dateColumn: "Service Date",
    key: ["Service No"],
    amounts: ["Estimate Amount"],
  },
];

/** The reports a store is expected to upload every day. */
export const DAILY_REQUIRED = ["sales_rso", "sales_items", "sales_profit", "sales_by_employee"];
