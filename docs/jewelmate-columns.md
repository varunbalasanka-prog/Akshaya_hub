# JewelMate columns seen in the company audit chat (Oct 2026)

Source: the shared audit chat (claude.ai/share/f62a33b1-…). The share hides the attached files themselves, so these are the column names the analysis code used, not the raw data. Read on 1 Dec 2026.

Files attached there (JewelMate export names): SalesProfitwise, StockbyBarcode, SchemeCustomerList, MaturityClose, SchemeMergeDetails, ServiceEntryDetails, ServiceEntrySummary, NonPurchaseCustomers, NonPurchaseToBuyer, AllLocationExchangeDetails, AllLocationSchemeCollectionPending, BranchTransferSummary, BranchReceivedDetails, StockCheckingForAllLocatin, StockReport, Salesbyemployee, salescountbyCustomerbydate, SchemeGiftDetails, ExchangeMappingDetails, AUG 2B (GSTR-2B).

| Report | Columns used |
|---|---|
| Sales (bill lines) | Sales No, Invoice No, Sales Date (dd/mm/yyyy), Location (store), Employee Name, RSO Emp, Customer Name, Mobile No, Barcode, Product Name, Product Type, Sales Type, Supplier Name, Sales Price, Purchase Price, Board Rate, Discount Percent, Discount Amount, Net Amount, Total, Sales Return, Return Amount, Exchange Amount, Exchange Weight, Scheme No, Scheme Name, Scheme Net Amount, Scheme Bonus, Instalment Amount, Sales Customertype, Customer Type, Purchasereason, Aging |
| Stock by barcode | Barcode No, Product Name, Category Name, Sales Type, Weight, Qty, Purchase Price, Is Available, Entered Type, Aging. Note: "Location" is where the item was first bought, not where it is now |
| Exchange | Employee Name, Exchange Weight, Exchange Amount, Board Rate, Paid Amount, End Date |
| Branch transfer / received | From Location, To Location, Transfer Date, Received Date, Transfer Weight, Receive Weight, Product Code, Product Name, Category Name, Purchase Price, Sales Price, Piece Rate, Date of Purchase |
| Scheme collection pending | Status Name, Scheme Name, End Date, Balance Due, Paid Amount, Due Monts, Sales No, Product Name |
| Scheme / maturity close | Scheme No, Collection Date, Close Date, Net Amount, Bonus, Remarks, Location, RSO |
| Service entry | Service Date, Estimate Amount, Estimated Date, Status Name, Complaint |
| NPS sheets | Overall Rating, Phone Number, Comments, Nature of Complaint, Sales Date, Product Name, Sales No, Mobile No, Supplier Name, Employee Name |
| Customer / complaints | Mobile No, Amount, Address 1, Address 2, City, Complaint Status, Corrective Action, Closure Date |

Other facts from that chat: the Brand column marks stock type (balasanka = regular, de26 = expo purchase, dp26 = Diwali purchase). JewelMate's export has no Gift/Own column.
