// Every page in the plan. `source` says where its data will come from.
export type Page = { path: string; label: string; source: string; tabs?: string[] };
export type Section = { title: string; pages: Page[] };

export const STORES = ["Theni", "Sivakasi", "Tirunelveli", "Tenkasi", "Zora"] as const;

export const ALL_STORES_TABS = [
  "Combined", "Sales + RSO", "Sales Items", "Sales Profit", "Sales by Employee",
  "Exchange Details", "Non-Purchase", "Non-Purchase → Buyer", "Sales & Revenue",
  "Customers & Loyalty", "Products & Inventory", "Pricing & Margin", "Marketing & Digital",
  "Operations & Store", "Supply Chain & Purchase", "Finance & Profitability",
  "People & Productivity", "Salespeople",
];

export const SECTIONS: Section[] = [
  {
    title: "Overview",
    pages: [
      { path: "/", label: "All stores", source: "JewelMate uploads", tabs: ALL_STORES_TABS },
      { path: "/insights", label: "Insights", source: "JewelMate uploads" },
      { path: "/correlations", label: "Correlations", source: "JewelMate uploads" },
      { path: "/daily", label: "Daily reports", source: "JewelMate uploads + daily entry" },
      { path: "/incentives", label: "RSO incentives", source: "JewelMate uploads + incentive rules" },
      { path: "/customer-map", label: "Customer map", source: "Customer master" },
    ],
  },
  {
    title: "Stores",
    pages: STORES.map((s) => ({
      path: `/store/${s.toLowerCase()}`, label: s, source: "JewelMate uploads",
      tabs: [...ALL_STORES_TABS, "Store review"],
    })),
  },
  {
    title: "Programs",
    pages: [
      { path: "/seasonal", label: "Seasonal programs", source: "JewelMate uploads" },
      { path: "/packing", label: "Packing materials", source: "Packing sheets" },
      { path: "/audit", label: "Audit analytics", source: "JewelMate uploads + accounts" },
      { path: "/managers", label: "Managers' meeting", source: "All sources" },
    ],
  },
  {
    title: "Team",
    pages: [
      { path: "/team", label: "Headcount & hiring", source: "HR portal", tabs: ["Headcount", "Hiring", "Attendance", "Exits"] },
      { path: "/payroll", label: "People & payroll", source: "Salary sheet + wage register" },
    ],
  },
  {
    title: "Calls",
    pages: [
      { path: "/calls", label: "Calls", source: "Phone tracker", tabs: ["Volume", "Missed & callbacks", "Calls to sales", "Device health"] },
    ],
  },
  {
    title: "Spend & marketing",
    pages: [
      { path: "/spend", label: "Expenses", source: "Budget app" },
      { path: "/marketing", label: "Marketing", source: "Calendar app" },
    ],
  },
  {
    title: "Admin",
    pages: [
      { path: "/uploads", label: "Uploads", source: "You" },
      { path: "/data-health", label: "Data health", source: "Hub" },
      { path: "/people-map", label: "Person mapping", source: "HR + JewelMate + phone tracker" },
    ],
  },
];

export const ALL_PAGES = SECTIONS.flatMap((s) => s.pages);
