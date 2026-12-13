(function () {
  'use strict';

  const STORAGE_KEY = 'mlt_language';
  const DEFAULT_LANGUAGE = 'en';
  const SUPPORTED = new Set(['en', 'bn']);
  const translations = {"0 Rows": "০ সারি", "A/C Holder": "হিসাবধারী", "A/C Holder Name": "হিসাবধারীর নাম", "A/C Number": "হিসাব নম্বর", "AUTHORIZED PERSONNEL ONLY": "শুধু অনুমোদিত ব্যক্তিদের জন্য", "Absent": "অনুপস্থিত", "Absent Days": "অনুপস্থিত দিন", "Account": "হিসাব", "Account Holder": "হিসাবধারী", "Account Information": "হিসাবের তথ্য", "Account Name": "হিসাবের নাম", "Account Name *": "হিসাবের নাম *", "Account Number": "হিসাব নম্বর", "Account Number *": "হিসাব নম্বর *", "Account Profile": "হিসাব প্রোফাইল", "Account Type": "হিসাবের ধরন", "Account statement and balances": "হিসাব বিবরণী ও ব্যালেন্স", "Account:": "হিসাব:", "Across all bank accounts": "সব ব্যাংক হিসাব মিলিয়ে", "Action": "অ্যাকশন", "Actions": "অ্যাকশন", "Active": "সক্রিয়", "Active Accounts": "সক্রিয় হিসাব", "Active Employees": "সক্রিয় কর্মী", "Active Wallets": "সক্রিয় ওয়ালেট", "Add": "যোগ করুন", "Add / Edit Event Members": "ইভেন্ট সদস্য যোগ / সম্পাদনা", "Add Account / Transaction": "হিসাব / লেনদেন যোগ করুন", "Add Attendance": "উপস্থিতি যোগ করুন", "Add Bank Account": "ব্যাংক হিসাব যোগ করুন", "Add Category": "বিভাগ যোগ করুন", "Add Cheque": "চেক যোগ করুন", "Add Credit": "ক্রেডিট যোগ করুন", "Add Customer": "গ্রাহক যোগ করুন", "Add Debit": "ডেবিট যোগ করুন", "Add Employee": "কর্মী যোগ করুন", "Add Event": "ইভেন্ট যোগ করুন", "Add Expense": "খরচ যোগ করুন", "Add Item": "আইটেম যোগ করুন", "Add Leave": "ছুটি যোগ করুন", "Add Leave Request": "ছুটির আবেদন যোগ করুন", "Add Member": "সদস্য যোগ করুন", "Add Mistri": "মিস্ত্রি যোগ করুন", "Add Mobile Banking Account": "মোবাইল ব্যাংকিং হিসাব যোগ করুন", "Add Mobile Banking Transaction": "মোবাইল ব্যাংকিং লেনদেন যোগ করুন", "Add New": "নতুন যোগ করুন", "Add Payment": "পেমেন্ট যোগ করুন", "Add Payroll": "বেতন যোগ করুন", "Add Product": "পণ্য যোগ করুন", "Add Record": "রেকর্ড যোগ করুন", "Add Role": "ভূমিকা যোগ করুন", "Add Size/Litre": "সাইজ/লিটার যোগ করুন", "Add Stock": "স্টক যোগ করুন", "Add Supplier": "সরবরাহকারী যোগ করুন", "Add Transaction": "লেনদেন যোগ করুন", "Add User": "ব্যবহারকারী যোগ করুন", "Add Wallet": "ওয়ালেট যোগ করুন", "Add a wallet account first.": "প্রথমে একটি ওয়ালেট হিসাব যোগ করুন।", "Added successfully": "সফলভাবে যোগ হয়েছে", "Additions": "যোগ", "Address": "ঠিকানা", "Address:": "ঠিকানা:", "Adjust": "সমন্বয় করুন", "Adjust Stock": "স্টক সমন্বয়", "Adjustment": "সমন্বয়", "Adjustment Type": "সমন্বয়ের ধরন", "Admin": "অ্যাডমিন", "Administrator": "প্রশাসক", "Advance": "অগ্রিম", "Advance / Clear": "অগ্রিম / পরিশোধ", "After": "পরে", "Agent": "এজেন্ট", "All": "সব", "All Brands": "সব ব্র্যান্ড", "All Categories": "সব বিভাগ", "All Cheque Status": "সব চেক অবস্থা", "All Customers": "সব গ্রাহক", "All Departments": "সব বিভাগ", "All Methods": "সব পদ্ধতি", "All Modules": "সব মডিউল", "All Providers": "সব সেবাদাতা", "All Reports": "সব রিপোর্ট", "All Status": "সব অবস্থা", "All Suppliers": "সব সরবরাহকারী", "All Types": "সব ধরন", "All bank entries": "সব ব্যাংক এন্ট্রি", "All key dashboard alerts look healthy.": "ড্যাশবোর্ডের সব গুরুত্বপূর্ণ সতর্কতা স্বাভাবিক আছে।", "All loaded": "সব লোড হয়েছে", "All records loaded": "সব রেকর্ড লোড হয়েছে", "Allowances": "ভাতা", "Amount": "পরিমাণ", "Amount *": "পরিমাণ *", "Amount to Pay": "প্রদেয় পরিমাণ", "Amount to Receive": "প্রাপ্য পরিমাণ", "Annual": "বার্ষিক", "Application Language": "অ্যাপ্লিকেশনের ভাষা", "Apply": "প্রয়োগ করুন", "Approved": "অনুমোদিত", "Approved By": "অনুমোদন করেছেন", "Attachment": "সংযুক্তি", "Attendance": "উপস্থিতি", "Attendance Record": "উপস্থিতির রেকর্ড", "Authorized Signature": "অনুমোদিত স্বাক্ষর", "Auto Generate": "স্বয়ংক্রিয়ভাবে তৈরি করুন", "Auto if blank": "ফাঁকা থাকলে স্বয়ংক্রিয়", "Available": "উপলভ্য", "Available Qty": "উপলভ্য পরিমাণ", "Available quantity": "উপলভ্য পরিমাণ", "Back": "ফিরে যান", "Back to Dashboard": "ড্যাশবোর্ডে ফিরুন", "Back to Invoice List": "ইনভয়েস তালিকায় ফিরুন", "Balance": "ব্যালেন্স", "Balance Brought Forward": "পূর্বের ব্যালেন্স", "Bangla": "বাংলা", "Bank": "ব্যাংক", "Bank API endpoint not found": "ব্যাংক এপিআই এন্ডপয়েন্ট পাওয়া যায়নি", "Bank Account": "ব্যাংক হিসাব", "Bank Account Details": "ব্যাংক হিসাবের বিস্তারিত", "Bank Account Statement": "ব্যাংক হিসাব বিবরণী", "Bank Accounts": "ব্যাংক হিসাব", "Bank Balance": "ব্যাংক ব্যালেন্স", "Bank Credit": "ব্যাংক ক্রেডিট", "Bank Debit": "ব্যাংক ডেবিট", "Bank Management": "ব্যাংক ব্যবস্থাপনা", "Bank Name": "ব্যাংকের নাম", "Bank Name *": "ব্যাংকের নাম *", "Bank Statement": "ব্যাংক বিবরণী", "Bank Transfer": "ব্যাংক ট্রান্সফার", "Bank accounts, NPSB transfers, cheques, debit, credit and balance tracking": "ব্যাংক হিসাব, এনপিএসবি স্থানান্তর, চেক, ডেবিট, ক্রেডিট ও ব্যালেন্স ট্র্যাকিং", "Barcode": "বারকোড", "Barcode Scanner": "বারকোড স্ক্যানার", "Basic": "মৌলিক", "Basic Information": "মৌলিক তথ্য", "Basic Salary": "মূল বেতন", "Before": "আগে", "Bill": "বিল", "Bill / Receipt Photo": "বিল / রসিদের ছবি", "Bill / Receipt Photo Upload": "বিল / রসিদের ছবি আপলোড", "Bonus": "বোনাস", "Bounced": "বাউন্স হয়েছে", "Bounced Cheques": "বাউন্স হওয়া চেক", "Bounced cheques": "বাউন্স হওয়া চেক", "Branch": "শাখা", "Branch Name": "শাখার নাম", "Brand": "ব্র্যান্ড", "Business Management Suite": "ব্যবসা ব্যবস্থাপনা স্যুট", "Business is in loss": "ব্যবসায় ক্ষতি হচ্ছে", "Business is profitable": "ব্যবসা লাভজনক", "Business profitability snapshot": "ব্যবসার লাভজনকতার চিত্র", "Buy:": "ক্রয়:", "By": "দ্বারা", "CMS FOR MLT | Login": "এমএলটি সিএমএস | লগইন", "Camera permission was denied. Allow camera access in browser settings and try again.": "ক্যামেরার অনুমতি দেওয়া হয়নি। ব্রাউজার সেটিংসে অনুমতি দিয়ে আবার চেষ্টা করুন।", "Camera scan": "ক্যামেরা স্ক্যান", "Camera started. Hold the QR/barcode steady inside the frame.": "ক্যামেরা চালু হয়েছে। ফ্রেমের ভিতরে কিউআর/বারকোড স্থির রাখুন।", "Cancel": "বাতিল", "Cancel / Back": "বাতিল / ফিরে যান", "Cancelled": "বাতিল", "Cannot connect to the backend server. Check that the Node application is running, the domain/SSL is active, and CORS allows this website.": "ব্যাকএন্ড সার্ভারের সঙ্গে সংযোগ করা যাচ্ছে না। Node অ্যাপ চালু আছে কি না, ডোমেইন/SSL সক্রিয় কি না এবং CORS এই ওয়েবসাইটকে অনুমতি দিচ্ছে কি না পরীক্ষা করুন।", "Cash": "নগদ", "Cash & Bank Overview": "নগদ ও ব্যাংক সারসংক্ষেপ", "Cash Balance": "নগদ ব্যালেন্স", "Cash In": "ক্যাশ ইন", "Cash Out": "ক্যাশ আউট", "Casual": "নৈমিত্তিক", "Categories": "বিভাগ", "Category": "বিভাগ", "Category (e.g. Electrician)": "বিভাগ (যেমন: ইলেকট্রিশিয়ান)", "Category (e.g. Retail, Wholesale)": "বিভাগ (যেমন: খুচরা, পাইকারি)", "Category ID": "বিভাগ আইডি", "Category Management": "বিভাগ ব্যবস্থাপনা", "Category/Method": "বিভাগ/পদ্ধতি", "Charge": "চার্জ", "Check In": "প্রবেশের সময়", "Check In / Out": "প্রবেশ / প্রস্থান", "Check Out": "বের হওয়ার সময়", "Check memo history, points, reward amount and payment history.": "মেমো ইতিহাস, পয়েন্ট, পুরস্কারের পরিমাণ ও পেমেন্ট ইতিহাস দেখুন।", "Cheque": "চেক", "Cheque Bank *": "চেকের ব্যাংক *", "Cheque Date *": "চেকের তারিখ *", "Cheque Information": "চেকের তথ্য", "Cheque Number *": "চেক নম্বর *", "Cheque Status *": "চেকের অবস্থা *", "Cheques": "চেক", "Cheques Due Today": "আজ মেয়াদপূর্তির চেক", "Cheques:": "চেক:", "Choose File": "ফাইল নির্বাচন করুন", "Choose the language used throughout this application.": "এই অ্যাপ্লিকেশনের সর্বত্র ব্যবহৃত ভাষা নির্বাচন করুন।", "Choose where you want to go": "কোথায় যেতে চান নির্বাচন করুন", "Cleared": "পরিশোধ সম্পন্ন", "Cleared / Bounced": "পরিশোধিত / বাউন্স", "Cleared Date": "পরিশোধের তারিখ", "Cleared cheques": "পরিশোধিত চেক", "Cleared money paid": "পরিশোধিত টাকা দেওয়া হয়েছে", "Cleared money received": "পরিশোধিত টাকা পাওয়া গেছে", "Click Start Scan": "স্ক্যান শুরু করুন বাটনে ক্লিক করুন", "Clients": "গ্রাহক", "Close": "বন্ধ করুন", "Closing Balance": "সমাপনী ব্যালেন্স", "Code": "কোড", "Color": "রঙ", "Color / Code": "রঙ / কোড", "Color Code": "রঙের কোড", "Color Name": "রঙের নাম", "Color/Code": "রঙ/কোড", "Combined bank balance": "সমন্বিত ব্যাংক ব্যালেন্স", "Compact business overview": "সংক্ষিপ্ত ব্যবসায়িক সারসংক্ষেপ", "Company": "কোম্পানি", "Company Name": "কোম্পানির নাম", "Complete": "সম্পন্ন করুন", "Completed": "সম্পন্ন", "Confirm": "নিশ্চিত করুন", "Contact & Identity": "যোগাযোগ ও পরিচয়", "Contact Details": "যোগাযোগের বিস্তারিত", "Contact Information": "যোগাযোগের তথ্য", "Contact and Notes": "যোগাযোগ ও নোট", "Continue": "চালিয়ে যান", "Contract": "চুক্তিভিত্তিক", "Copy": "কপি", "Corporate": "কর্পোরেট", "Correction": "সংশোধন", "Counterparty Name": "অপর পক্ষের নাম", "Counterparty Number": "অপর পক্ষের নম্বর", "Create": "তৈরি করুন", "Create and manage business events, reminders and follow-ups": "ব্যবসায়িক ইভেন্ট, স্মারক ও ফলো-আপ তৈরি ও পরিচালনা করুন", "Create, edit and manage mistri list": "মিস্ত্রি তালিকা তৈরি, সম্পাদনা ও পরিচালনা করুন", "Created By": "তৈরি করেছেন", "Created By:": "তৈরি করেছেন:", "Created by": "তৈরি করেছেন", "Credit": "ক্রেডিট", "Current": "চলতি", "Current Balance": "বর্তমান ব্যালেন্স", "Current Balance:": "বর্তমান ব্যালেন্স:", "Current Due": "বর্তমান বকেয়া", "Current Role": "বর্তমান ভূমিকা", "Current Status": "বর্তমান অবস্থা", "Current Stock": "বর্তমান স্টক", "Current Stock Before": "আগের বর্তমান স্টক", "Current User": "বর্তমান ব্যবহারকারী", "Current balance:": "বর্তমান ব্যালেন্স:", "Current language": "বর্তমান ভাষা", "Custom": "কাস্টম", "Customer": "গ্রাহক", "Customer Barcode": "গ্রাহক বারকোড", "Customer Details": "গ্রাহকের বিস্তারিত", "Customer Due Report": "গ্রাহক বকেয়া রিপোর্ট", "Customer Dues": "গ্রাহকের বকেয়া", "Customer Full Name": "গ্রাহকের পূর্ণ নাম", "Customer ID": "গ্রাহক আইডি", "Customer Information": "গ্রাহকের তথ্য", "Customer Name": "গ্রাহকের নাম", "Customer Payment": "গ্রাহক পেমেন্ট", "Customer Search / Select": "গ্রাহক খুঁজুন / নির্বাচন করুন", "Customer Signature": "গ্রাহকের স্বাক্ষর", "Customer Statement": "গ্রাহক বিবরণী", "Customer list, statement, payment and billing": "গ্রাহক তালিকা, বিবরণী, পেমেন্ট ও বিলিং", "Customer not found": "গ্রাহক পাওয়া যায়নি", "Customer:": "গ্রাহক:", "Customers": "গ্রাহক", "Daily Summary": "দৈনিক সারসংক্ষেপ", "Damage": "ক্ষতি", "Damage Stock": "ক্ষতিগ্রস্ত স্টক", "Dashboard": "ড্যাশবোর্ড", "Dashboard data could not load. Please refresh or check backend connection.": "ড্যাশবোর্ডের তথ্য লোড হয়নি। রিফ্রেশ করুন অথবা ব্যাকএন্ড সংযোগ পরীক্ষা করুন।", "Date": "তারিখ", "Date & Time": "তারিখ ও সময়", "Date Range": "তারিখের সীমা", "Date:": "তারিখ:", "Days": "দিন", "Debit": "ডেবিট", "Decision Note": "সিদ্ধান্তের নোট", "Deductions": "কর্তন", "Default User Password": "ডিফল্ট ব্যবহারকারী পাসওয়ার্ড", "Default: 1 point per 1000 memo amount.": "ডিফল্ট: প্রতি ১০০০ টাকা মেমোর জন্য ১ পয়েন্ট।", "Default: 10 taka per point.": "ডিফল্ট: প্রতি পয়েন্টে ১০ টাকা।", "Delete": "মুছুন", "Deleted successfully": "সফলভাবে মুছে ফেলা হয়েছে", "Department": "বিভাগ", "Description": "বিবরণ", "Description *": "বিবরণ *", "Description / Counterparty": "বিবরণ / অপর পক্ষ", "Description / Note": "বিবরণ / নোট", "Designation": "পদবি", "Details": "বিস্তারিত", "Discount": "ছাড়", "Display Language": "প্রদর্শনের ভাষা", "Download": "ডাউনলোড", "Draft": "খসড়া", "Due": "বকেয়া", "Due Only": "শুধু বকেয়া", "Due Reward": "বকেয়া পুরস্কার", "Due Reward:": "বকেয়া পুরস্কার:", "Due/Unpaid": "বকেয়া/অপরিশোধিত", "EMAIL": "ইমেইল", "Edit": "সম্পাদনা", "Edit Customer": "গ্রাহক সম্পাদনা", "Edit Event": "ইভেন্ট সম্পাদনা", "Edit Profile": "প্রোফাইল সম্পাদনা", "Edit Supplier": "সরবরাহকারী সম্পাদনা", "Email": "ইমেইল", "Email Address": "ইমেইল ঠিকানা", "Email Address (Optional)": "ইমেইল ঠিকানা (ঐচ্ছিক)", "Emergency Contact": "জরুরি যোগাযোগ", "Emergency Contact Name": "জরুরি যোগাযোগের নাম", "Emergency Contact Phone": "জরুরি যোগাযোগের ফোন", "Employee": "কর্মী", "Employee Details": "কর্মীর বিস্তারিত", "Employee ID": "কর্মী আইডি", "Employee Information": "কর্মীর তথ্য", "Employee directory and employment status": "কর্মী তালিকা ও চাকরির অবস্থা", "Employees": "কর্মী", "Employees, attendance, leave and payroll records in one secure workspace": "কর্মী, উপস্থিতি, ছুটি ও বেতন রেকর্ড একটি নিরাপদ কর্মক্ষেত্রে পরিচালনা করুন", "Employment Type": "চাকরির ধরন", "End": "শেষ", "End Date": "শেষ তারিখ", "English": "ইংরেজি", "Entries": "এন্ট্রি", "Event": "ইভেন্ট", "Event Details": "ইভেন্টের বিস্তারিত", "Event Information": "ইভেন্টের তথ্য", "Event Members": "ইভেন্ট সদস্য", "Event Photo": "ইভেন্টের ছবি", "Event Title": "ইভেন্টের শিরোনাম", "Events": "ইভেন্ট", "Excel": "এক্সেল", "Expense": "খরচ", "Expense Category": "খরচের বিভাগ", "Expense Date": "খরচের তারিখ", "Expense Details": "খরচের বিস্তারিত", "Expense ID": "খরচ আইডি", "Expense Information": "খরচের তথ্য", "Expense Report": "খরচের রিপোর্ট", "Expense Title / Purpose": "খরচের শিরোনাম / উদ্দেশ্য", "Expenses": "খরচ", "Expired": "মেয়াদোত্তীর্ণ", "Expired Stock": "মেয়াদোত্তীর্ণ স্টক", "Export": "এক্সপোর্ট", "Export Excel": "এক্সেল এক্সপোর্ট", "Failed to fetch": "সার্ভারের সঙ্গে সংযোগ করা যায়নি", "Fast shortcuts": "দ্রুত শর্টকাট", "Finance": "অর্থ বিভাগ", "First": "প্রথম", "Food Token": "খাবারের টোকেন", "Forgot Password?": "পাসওয়ার্ড ভুলে গেছেন?", "From Date": "শুরুর তারিখ", "Full Address": "পূর্ণ ঠিকানা", "Full Address (Optional)": "পূর্ণ ঠিকানা (ঐচ্ছিক)", "Full Name": "পূর্ণ নাম", "Gaibandha Main Branch": "গাইবান্ধা প্রধান শাখা", "Gaibandha Main Branch | Gaibandha, Bangladesh | 01714741749": "গাইবান্ধা প্রধান শাখা | গাইবান্ধা, বাংলাদেশ | 01714741749", "Generate": "তৈরি করুন", "Generate Report": "রিপোর্ট তৈরি করুন", "Generate report to view summary.": "সারসংক্ষেপ দেখতে রিপোর্ট তৈরি করুন।", "Generate sales, purchase, expense, due, stock, payment and daily summary reports": "বিক্রয়, ক্রয়, খরচ, বকেয়া, স্টক, পেমেন্ট ও দৈনিক সারসংক্ষেপ রিপোর্ট তৈরি করুন", "Good Morning, Admin": "শুভ সকাল, অ্যাডমিন", "Grand Total": "সর্বমোট", "Gross Profit": "মোট লাভ", "HR API endpoint not found": "এইচআর এপিআই এন্ডপয়েন্ট পাওয়া যায়নি", "HR Management": "এইচআর ব্যবস্থাপনা", "HR Phone": "এইচআর ফোন", "Half Day": "অর্ধদিবস", "Healthy Operations": "কার্যক্রম স্বাভাবিক", "Here is today’s business overview.": "আজকের ব্যবসার সারসংক্ষেপ এখানে।", "Hold": "স্থগিত", "Home": "হোম", "Human Resource Management": "মানবসম্পদ ব্যবস্থাপনা", "ID": "আইডি", "ITEM NAME": "আইটেমের নাম", "Identity Photos": "পরিচয়পত্রের ছবি", "Inactive": "নিষ্ক্রিয়", "Intern": "ইন্টার্ন", "Invalid email or password": "ইমেইল বা পাসওয়ার্ড সঠিক নয়", "Invitation": "আমন্ত্রণ", "Invitation No": "আমন্ত্রণ নং", "Invitation Note:": "আমন্ত্রণের নোট:", "Invited Member": "আমন্ত্রিত সদস্য", "Invoice": "ইনভয়েস", "Invoice Amount": "ইনভয়েসের পরিমাণ", "Invoice Barcode": "ইনভয়েস বারকোড", "Invoice Date": "ইনভয়েসের তারিখ", "Invoice Details": "ইনভয়েস বিস্তারিত", "Invoice History": "ইনভয়েস ইতিহাস", "Invoice ID": "ইনভয়েস আইডি", "Invoice List": "ইনভয়েস তালিকা", "Invoice No": "ইনভয়েস নং", "Invoice No:": "ইনভয়েস নং:", "Invoice Statement": "ইনভয়েস বিবরণী", "Invoices": "ইনভয়েস", "Item": "আইটেম", "Items": "আইটেম", "Join Date": "যোগদানের তারিখ", "Joining Date": "যোগদানের তারিখ", "Labour": "শ্রম", "Labour Cost": "শ্রম খরচ", "Language & Region": "ভাষা ও অঞ্চল", "Language changed successfully": "ভাষা সফলভাবে পরিবর্তন হয়েছে", "Last": "শেষ", "Last 30 Days": "গত ৩০ দিন", "Last 7 Days": "গত ৭ দিন", "Last Payment Date": "সর্বশেষ পেমেন্টের তারিখ", "Last:": "সর্বশেষ:", "Late": "দেরিতে", "Latest Invoice History": "সর্বশেষ ইনভয়েস ইতিহাস", "Latest Purchase History": "সর্বশেষ ক্রয় ইতিহাস", "Leave": "ছুটি", "Leave Information": "ছুটির তথ্য", "Leave Request": "ছুটির আবেদন", "Leave Type": "ছুটির ধরন", "Litre": "লিটার", "Live Alerts": "লাইভ সতর্কতা", "Load 20 More": "আরও ২০টি লোড করুন", "Load next": "পরবর্তী লোড করুন", "Loaded Total": "মোট লোড হয়েছে", "Loading 20 mistris...": "২০ জন মিস্ত্রি লোড হচ্ছে...", "Loading HR summary...": "এইচআর সারসংক্ষেপ লোড হচ্ছে...", "Loading bank summary...": "ব্যাংক সারসংক্ষেপ লোড হচ্ছে...", "Loading expense summary...": "খরচ সারসংক্ষেপ লোড হচ্ছে...", "Loading expenses...": "খরচ লোড হচ্ছে...", "Loading mobile banking summary...": "মোবাইল ব্যাংকিং সারসংক্ষেপ লোড হচ্ছে...", "Loading products...": "পণ্য লোড হচ্ছে...", "Loading profile...": "প্রোফাইল লোড হচ্ছে...", "Loading records...": "রেকর্ড লোড হচ্ছে...", "Loading stock alerts...": "স্টক সতর্কতা লোড হচ্ছে...", "Loading stock summary...": "স্টক সারসংক্ষেপ লোড হচ্ছে...", "Loading transactions...": "লেনদেন লোড হচ্ছে...", "Loading...": "লোড হচ্ছে...", "Loan": "ঋণ", "Local access list": "স্থানীয় প্রবেশাধিকার তালিকা", "Location": "স্থান", "Login failed": "লগইন ব্যর্থ হয়েছে", "Login password follows admin rule.": "লগইন পাসওয়ার্ড অ্যাডমিন নিয়ম অনুসরণ করে।", "Login user created for": "লগইন ব্যবহারকারী তৈরি হয়েছে:", "Logout": "লগআউট", "Loss": "ক্ষতি", "Low": "কম", "Low Stock": "কম স্টক", "Low Stock Count": "কম স্টকের সংখ্যা", "Low Stock Only": "শুধু কম স্টক", "Low-Stock Alert Table": "কম স্টকের সতর্কতা তালিকা", "MISTRI LOGIN": "মিস্ত্রি লগইন", "MS LITON TRADERS - Stock Report": "MS LITON TRADERS - স্টক রিপোর্ট", "Main Admin": "প্রধান অ্যাডমিন", "Manage system users, roles and permission labels": "সিস্টেম ব্যবহারকারী, ভূমিকা ও অনুমতির লেবেল পরিচালনা করুন", "Management": "ব্যবস্থাপনা", "Management Portal": "ব্যবস্থাপনা পোর্টাল", "Member Type": "সদস্যের ধরন", "Members": "সদস্য", "Members/Sponsors:": "সদস্য/স্পনসর:", "Memo / Invoice Reference": "মেমো / ইনভয়েস রেফারেন্স", "Memo Amount": "মেমোর পরিমাণ", "Memo Date": "মেমোর তারিখ", "Memo History": "মেমো ইতিহাস", "Memo Ref.": "মেমো রেফ.", "Memo Reference": "মেমো রেফারেন্স", "Memo Reference History": "মেমো রেফারেন্স ইতিহাস", "Memo References": "মেমো রেফারেন্স", "Memo Reward": "মেমো পুরস্কার", "Memo Reward History": "মেমো পুরস্কার ইতিহাস", "Memo reference history": "মেমো রেফারেন্স ইতিহাস", "Merchant": "মার্চেন্ট", "Method": "পদ্ধতি", "Method *": "পদ্ধতি *", "Method / Note": "পদ্ধতি / নোট", "Min": "সর্বনিম্ন", "Minimum": "সর্বনিম্ন", "Minimum Alert": "সর্বনিম্ন সতর্কতা", "Minimum Qty": "সর্বনিম্ন পরিমাণ", "Minimum Stock": "সর্বনিম্ন স্টক", "Mistri": "মিস্ত্রি", "Mistri Dashboard": "মিস্ত্রি ড্যাশবোর্ড", "Mistri Directory": "মিস্ত্রি তালিকা", "Mistri Full Name": "মিস্ত্রির পূর্ণ নাম", "Mistri Login User ID": "মিস্ত্রি লগইন ব্যবহারকারী আইডি", "Mistri Name": "মিস্ত্রির নাম", "Mistri Password": "মিস্ত্রির পাসওয়ার্ড", "Mistri Photo": "মিস্ত্রির ছবি", "Mistri Signature": "মিস্ত্রির স্বাক্ষর", "Mistri Statement": "মিস্ত্রি বিবরণী", "Mistri Statement Error": "মিস্ত্রি বিবরণী ত্রুটি", "Mistri Statement could not be printed": "মিস্ত্রি বিবরণী প্রিন্ট করা যায়নি", "Mistri profile not loaded": "মিস্ত্রি প্রোফাইল লোড হয়নি", "Mobile": "মোবাইল", "Mobile Bank": "মোবাইল ব্যাংকিং", "Mobile Banking": "মোবাইল ব্যাংকিং", "Mobile Banking API endpoint not found": "মোবাইল ব্যাংকিং এপিআই এন্ডপয়েন্ট পাওয়া যায়নি", "Mobile Banking Details": "মোবাইল ব্যাংকিং বিস্তারিত", "Mobile Banking Management": "মোবাইল ব্যাংকিং ব্যবস্থাপনা", "Mobile Banking Statement": "মোবাইল ব্যাংকিং বিবরণী", "Mobile Number": "মোবাইল নম্বর", "Mobile Recharge": "মোবাইল রিচার্জ", "Mobile application navigation": "মোবাইল অ্যাপ নেভিগেশন", "Mobile financial service accounts and live balances": "মোবাইল আর্থিক সেবা হিসাব ও লাইভ ব্যালেন্স", "Module Permissions": "মডিউল অনুমতি", "Month": "মাস", "More": "আরও", "Movement History": "চলাচলের ইতিহাস", "Movement ID": "চলাচল আইডি", "My Mistri Profile": "আমার মিস্ত্রি প্রোফাইল", "My Profile": "আমার প্রোফাইল", "NID": "এনআইডি", "NID Back Side Photo": "এনআইডির পেছনের ছবি", "NID Front Side Photo": "এনআইডির সামনের ছবি", "NID Photos": "এনআইডির ছবি", "NPSB": "এনপিএসবি", "NPSB Transfer Information": "এনপিএসবি স্থানান্তরের তথ্য", "Name": "নাম", "Name:": "নাম:", "Net Profit": "নিট লাভ", "Net Salary": "নিট বেতন", "New": "নতুন", "New Bank Transaction": "নতুন ব্যাংক লেনদেন", "New Bill": "নতুন বিল", "New Customer": "নতুন গ্রাহক", "New Expense": "নতুন খরচ", "New Invoice": "নতুন ইনভয়েস", "New Purchase": "নতুন ক্রয়", "New Supplier": "নতুন সরবরাহকারী", "New invoice, customer billing, payment, due and print": "নতুন ইনভয়েস, গ্রাহক বিলিং, পেমেন্ট, বকেয়া ও প্রিন্ট", "New purchase, supplier bill, labour, transport, due and print": "নতুন ক্রয়, সরবরাহকারী বিল, শ্রম, পরিবহন, বকেয়া ও প্রিন্ট", "Next": "পরবর্তী", "No": "না", "No attendance records found.": "উপস্থিতির কোনো রেকর্ড পাওয়া যায়নি।", "No bill/receipt photo": "বিল/রসিদের ছবি নেই", "No chart data available.": "চার্টের তথ্য পাওয়া যায়নি।", "No customers found.": "কোনো গ্রাহক পাওয়া যায়নি।", "No dashboard KPI permission assigned.": "ড্যাশবোর্ড কেপিআই দেখার অনুমতি নেই।", "No data found.": "কোনো তথ্য পাওয়া যায়নি।", "No employees found.": "কোনো কর্মী পাওয়া যায়নি।", "No events found.": "কোনো ইভেন্ট পাওয়া যায়নি।", "No expenses found.": "কোনো খরচ পাওয়া যায়নি।", "No file chosen": "কোনো ফাইল নির্বাচন করা হয়নি", "No invoices found.": "কোনো ইনভয়েস পাওয়া যায়নি।", "No leave records found.": "ছুটির কোনো রেকর্ড পাওয়া যায়নি।", "No low stock alert found.": "কম স্টকের কোনো সতর্কতা পাওয়া যায়নি।", "No matching file found": "মিলযুক্ত ফাইল পাওয়া যায়নি", "No member selected": "কোনো সদস্য নির্বাচন করা হয়নি", "No memo reward reference added yet.": "এখনও কোনো মেমো পুরস্কার রেফারেন্স যোগ করা হয়নি।", "No payroll records found.": "বেতনের কোনো রেকর্ড পাওয়া যায়নি।", "No products found.": "কোনো পণ্য পাওয়া যায়নি।", "No purchases found.": "কোনো ক্রয় পাওয়া যায়নি।", "No records found.": "কোনো রেকর্ড পাওয়া যায়নি।", "No report generated.": "কোনো রিপোর্ট তৈরি করা হয়নি।", "No reward payment added yet.": "এখনও কোনো পুরস্কার পেমেন্ট যোগ করা হয়নি।", "No suppliers found.": "কোনো সরবরাহকারী পাওয়া যায়নি।", "No transactions": "কোনো লেনদেন নেই", "No transactions found.": "কোনো লেনদেন পাওয়া যায়নি।", "No wallet accounts found.": "কোনো ওয়ালেট হিসাব পাওয়া যায়নি।", "None": "কোনোটিই নয়", "Note": "নোট", "Notes": "নোট", "Notifications": "বিজ্ঞপ্তি", "Number": "নম্বর", "OFFICIAL EVENT INVITATION": "আনুষ্ঠানিক ইভেন্ট আমন্ত্রণ", "Off": "বন্ধ", "On": "চালু", "Online": "অনলাইন", "Only checked modules/actions will be visible and usable for this role. Admin always has all permissions.": "শুধু নির্বাচিত মডিউল/অ্যাকশন এই ভূমিকার জন্য দৃশ্যমান ও ব্যবহারযোগ্য হবে। অ্যাডমিনের সবসময় সব অনুমতি থাকবে।", "Open": "খুলুন", "Open Bank": "ব্যাংক খুলুন", "Open Mobile Banking": "মোবাইল ব্যাংকিং খুলুন", "Open Reports": "রিপোর্ট খুলুন", "Open Stock": "স্টক খুলুন", "Opening": "প্রারম্ভিক", "Opening Balance": "প্রারম্ভিক ব্যালেন্স", "Opening Stock": "প্রারম্ভিক স্টক", "Operation completed successfully": "কাজটি সফলভাবে সম্পন্ন হয়েছে", "Operations": "কার্যক্রম", "Other": "অন্যান্য", "Other Bank Name": "অন্য ব্যাংকের নাম", "Other Cost": "অন্যান্য খরচ", "Out": "শেষ", "Out of Stock": "স্টক শেষ", "Out of Stock Count": "স্টক শেষ পণ্যের সংখ্যা", "Out of Stock Only": "শুধু স্টক শেষ", "Overdue Cheques": "সময়সীমা পেরোনো চেক", "Overtime": "অতিরিক্ত সময়", "Overtime Hours": "অতিরিক্ত কর্মঘণ্টা", "Overtime Pay": "অতিরিক্ত সময়ের পারিশ্রমিক", "Overview": "সারসংক্ষেপ", "PASSWORD": "পাসওয়ার্ড", "PDF": "পিডিএফ", "PRICE": "মূল্য", "Page": "পৃষ্ঠা", "Paid": "পরিশোধিত", "Paid Amount": "পরিশোধিত পরিমাণ", "Paid By": "পরিশোধ করেছেন", "Paid Only": "শুধু পরিশোধিত", "Paid Points": "পরিশোধিত পয়েন্ট", "Paid Reward": "পরিশোধিত পুরস্কার", "Paid Reward:": "পরিশোধিত পুরস্কার:", "Part Time": "খণ্ডকালীন", "Partial": "আংশিক", "Partial Due": "আংশিক বকেয়া", "Party / Account Name": "পক্ষ / হিসাবের নাম", "Password": "পাসওয়ার্ড", "Password rule: first 5 digits of phone + first 2 letters of first name.": "পাসওয়ার্ড নিয়ম: ফোন নম্বরের প্রথম ৫ সংখ্যা + নামের প্রথম ২ অক্ষর।", "Paste exact barcode or refresh data, then try again.": "সঠিক বারকোড দিন অথবা তথ্য রিফ্রেশ করে আবার চেষ্টা করুন।", "Pay Reward": "পুরস্কার পরিশোধ", "Payable": "প্রদেয়", "Payment": "পেমেন্ট", "Payment Amount": "পেমেন্টের পরিমাণ", "Payment Date": "পেমেন্টের তারিখ", "Payment Information": "পেমেন্ট তথ্য", "Payment Method": "পেমেন্ট পদ্ধতি", "Payment Method:": "পেমেন্ট পদ্ধতি:", "Payment Status": "পেমেন্ট অবস্থা", "Payment Summary": "পেমেন্ট সারসংক্ষেপ", "Payment will minus from this mistri reward balance and points balance.": "পেমেন্টটি এই মিস্ত্রির পুরস্কার ব্যালেন্স ও পয়েন্ট ব্যালেন্স থেকে বাদ যাবে।", "Payroll": "বেতন ব্যবস্থাপনা", "Payroll Information": "বেতনের তথ্য", "Payroll Month": "বেতনের মাস", "Pending": "অপেক্ষমাণ", "Pending Cheque": "অপেক্ষমাণ চেক", "Pending Cheque Panel": "অপেক্ষমাণ চেক প্যানেল", "Pending Cheques": "অপেক্ষমাণ চেক", "Pending Credit Amount": "অপেক্ষমাণ ক্রেডিটের পরিমাণ", "Pending Debit Amount": "অপেক্ষমাণ ডেবিটের পরিমাণ", "Pending Leave": "অপেক্ষমাণ ছুটি", "Pending list": "অপেক্ষমাণ তালিকা", "Pending, bounced or cancelled cheques are recorded but not included in the bank balance. Only cleared cheques affect credit/debit totals.": "অপেক্ষমাণ, বাউন্স বা বাতিল চেক রেকর্ডে থাকবে, কিন্তু ব্যাংক ব্যালেন্সে যুক্ত হবে না। শুধু পরিশোধিত চেক ক্রেডিট/ডেবিট মোটে প্রভাব ফেলবে।", "Pending:": "অপেক্ষমাণ:", "Performance Analytics": "কার্যসম্পাদন বিশ্লেষণ", "Period": "সময়কাল", "Period:": "সময়কাল:", "Permanent": "স্থায়ী", "Permission": "অনুমতি", "Permission Labels": "অনুমতির লেবেল", "Permission denied": "অনুমতি নেই", "Permissions": "অনুমতি", "Personal": "ব্যক্তিগত", "Phone": "ফোন", "Phone:": "ফোন:", "Photo": "ছবি", "Photo will be compressed before save.": "সংরক্ষণের আগে ছবি সংকুচিত করা হবে।", "Please contact Main Admin to enable this module for your role.": "আপনার ভূমিকার জন্য এই মডিউল চালু করতে প্রধান অ্যাডমিনের সঙ্গে যোগাযোগ করুন।", "Please generate report first.": "প্রথমে রিপোর্ট তৈরি করুন।", "Please wait while the latest mistri profile is loaded.": "সর্বশেষ মিস্ত্রি প্রোফাইল লোড হওয়া পর্যন্ত অপেক্ষা করুন।", "Please wait...": "অনুগ্রহ করে অপেক্ষা করুন...", "Point Balance": "পয়েন্ট ব্যালেন্স", "Point Balance:": "পয়েন্ট ব্যালেন্স:", "Points": "পয়েন্ট", "Points & Rewards from Memo Reference": "মেমো রেফারেন্স থেকে পয়েন্ট ও পুরস্কার", "Points Deducted": "কর্তিত পয়েন্ট", "Prepared By": "প্রস্তুত করেছেন", "Preparing Mistri Statement": "মিস্ত্রি বিবরণী প্রস্তুত হচ্ছে", "Preparing Mistri Statement...": "মিস্ত্রি বিবরণী প্রস্তুত হচ্ছে...", "Present": "উপস্থিত", "Present Days": "উপস্থিত দিন", "Present Today": "আজ উপস্থিত", "Prev Due": "পূর্বের বকেয়া", "Previous": "আগের", "Previous Due": "পূর্বের বকেয়া", "Price": "মূল্য", "Price & Stock": "মূল্য ও স্টক", "Print": "প্রিন্ট", "Print Copy": "কপি প্রিন্ট", "Print Expense Report": "খরচের রিপোর্ট প্রিন্ট", "Print Report": "রিপোর্ট প্রিন্ট", "Print Statement": "বিবরণী প্রিন্ট", "Print Stock Report": "স্টক রিপোর্ট প্রিন্ট", "Printed": "প্রিন্ট হয়েছে", "Printed At": "প্রিন্টের সময়", "Printed Date": "প্রিন্টের তারিখ", "Printed:": "প্রিন্ট হয়েছে:", "Product": "পণ্য", "Product / Invoice / Voucher": "পণ্য / ইনভয়েস / ভাউচার", "Product Barcode": "পণ্যের বারকোড", "Product ID": "পণ্য আইডি", "Product Image": "পণ্যের ছবি", "Product Information": "পণ্যের তথ্য", "Product Items": "পণ্যের আইটেম", "Product Name": "পণ্যের নাম", "Product Search / Select": "পণ্য খুঁজুন / নির্বাচন করুন", "Product not found": "পণ্য পাওয়া যায়নি", "Product stock, barcode, adjustment, movement history and stock report": "পণ্যের স্টক, বারকোড, সমন্বয়, চলাচল ইতিহাস ও স্টক রিপোর্ট", "Profile": "প্রোফাইল", "Profile Details": "প্রোফাইলের বিস্তারিত", "Profile Photo": "প্রোফাইল ছবি", "Profit": "লাভ", "Provider": "সেবাদাতা", "Purchase": "ক্রয়", "Purchase Amount": "ক্রয়ের পরিমাণ", "Purchase Barcode": "ক্রয় বারকোড", "Purchase Date": "ক্রয়ের তারিখ", "Purchase Details": "ক্রয়ের বিস্তারিত", "Purchase History": "ক্রয় ইতিহাস", "Purchase ID": "ক্রয় আইডি", "Purchase Overview": "ক্রয় সারসংক্ষেপ", "Purchase Price": "ক্রয় মূল্য", "Purchase Report": "ক্রয় রিপোর্ট", "Purchase Statement": "ক্রয় বিবরণী", "Purchase Stock": "ক্রয়কৃত স্টক", "Purchase entry": "ক্রয় এন্ট্রি", "Purchases": "ক্রয়", "Purpose": "উদ্দেশ্য", "QR / Barcode Scanner": "কিউআর / বারকোড স্ক্যানার", "QTY": "পরিমাণ", "Qty": "পরিমাণ", "Quantity": "পরিমাণ", "Quick Actions": "দ্রুত কাজ", "Quick Add": "দ্রুত যোগ করুন", "Rate": "দর", "Rating": "রেটিং", "Read Only": "শুধু দেখার জন্য", "Read Only Mistri Portal": "শুধু দেখার মিস্ত্রি পোর্টাল", "Read-only reward profile": "শুধু দেখার জন্য পুরস্কার প্রোফাইল", "Ready to scan.": "স্ক্যানের জন্য প্রস্তুত।", "Reason": "কারণ", "Receive": "গ্রহণ", "Receive Money": "টাকা গ্রহণ", "Received": "প্রাপ্ত", "Receiver / Vendor": "গ্রহীতা / বিক্রেতা", "Receiver / Vendor Name": "গ্রহীতা / বিক্রেতার নাম", "Recent Activity": "সাম্প্রতিক কার্যক্রম", "Record not found": "রেকর্ড পাওয়া যায়নি", "Records": "রেকর্ড", "Reduce Stock": "স্টক কমান", "Reference": "রেফারেন্স", "Reference / Details": "রেফারেন্স / বিস্তারিত", "Reference / Note": "রেফারেন্স / নোট", "Reference / TrxID": "রেফারেন্স / ট্রানজেকশন আইডি", "Reference / Voucher No": "রেফারেন্স / ভাউচার নং", "Reference Mistri Contact": "রেফারেন্স মিস্ত্রির যোগাযোগ", "Reference No.": "রেফারেন্স নং", "Reference details are confidential and shown only in this mistri statement.": "রেফারেন্সের বিস্তারিত গোপনীয় এবং শুধু এই মিস্ত্রি বিবরণীতে দেখানো হয়।", "Refresh": "রিফ্রেশ", "Refund": "রিফান্ড", "Rejected": "প্রত্যাখ্যাত", "Remember me": "আমাকে মনে রাখুন", "Reminder": "স্মারক", "Report": "রিপোর্ট", "Report Barcode": "রিপোর্ট বারকোড", "Report Generate": "রিপোর্ট তৈরি", "Reports": "রিপোর্ট", "Reports Shortcut": "রিপোর্ট শর্টকাট", "Reset": "রিসেট", "Reset Filter": "ফিল্টার রিসেট", "Resigned": "পদত্যাগ করেছেন", "Restock": "পুনরায় স্টক যোগ", "Retry": "আবার চেষ্টা করুন", "Reward": "পুরস্কার", "Reward Amount": "পুরস্কারের পরিমাণ", "Reward Payment": "পুরস্কার পেমেন্ট", "Reward Payment History": "পুরস্কার পেমেন্ট ইতিহাস", "Role": "ভূমিকা", "Role Information": "ভূমিকার তথ্য", "Role Login Email": "ভূমিকার লগইন ইমেইল", "Role Login Phone": "ভূমিকার লগইন ফোন", "Role Name": "ভূমিকার নাম", "Role Summary": "ভূমিকার সারসংক্ষেপ", "Role labels": "ভূমিকার লেবেল", "Roles": "ভূমিকা", "Routing": "রাউটিং", "Routing Number": "রাউটিং নম্বর", "Rows": "সারি", "SIGN IN": "সাইন ইন", "SL": "ক্রমিক", "SWIFT Code": "সুইফট কোড", "Salary": "বেতন", "Sale": "বিক্রয়", "Sale Price": "বিক্রয় মূল্য", "Sale:": "বিক্রয়:", "Sales / Customer Memo": "বিক্রয় / গ্রাহক মেমো", "Sales Invoice": "বিক্রয় ইনভয়েস", "Sales Overview": "বিক্রয় সারসংক্ষেপ", "Sales Report": "বিক্রয় রিপোর্ট", "Sales, Purchases, Expenses & Profit": "বিক্রয়, ক্রয়, খরচ ও লাভ", "Save": "সংরক্ষণ", "Save Account": "হিসাব সংরক্ষণ", "Save Adjustment": "সমন্বয় সংরক্ষণ", "Save Employee": "কর্মী সংরক্ষণ", "Save Members": "সদস্য সংরক্ষণ", "Save Reward Payment": "পুরস্কার পেমেন্ট সংরক্ষণ", "Save Role": "ভূমিকা সংরক্ষণ", "Save Transaction": "লেনদেন সংরক্ষণ", "Save User": "ব্যবহারকারী সংরক্ষণ", "Save Wallet": "ওয়ালেট সংরক্ষণ", "Saved automatically": "স্বয়ংক্রিয়ভাবে সংরক্ষিত", "Saved successfully": "সফলভাবে সংরক্ষণ হয়েছে", "Savings": "সঞ্চয়ী", "Scan from image file": "ছবি থেকে স্ক্যান করুন", "Scanner Camera": "স্ক্যানার ক্যামেরা", "Scroll down to load automatically": "স্বয়ংক্রিয়ভাবে লোড করতে নিচে স্ক্রল করুন", "Scroll down to load next 20.": "পরবর্তী ২০টি লোড করতে নিচে স্ক্রল করুন।", "Search": "খুঁজুন", "Search Account": "হিসাব খুঁজুন", "Search Transaction": "লেনদেন খুঁজুন", "Search Wallet": "ওয়ালেট খুঁজুন", "Search by name or phone": "নাম বা ফোন দিয়ে খুঁজুন", "Search by name, phone or ID": "নাম, ফোন বা আইডি দিয়ে খুঁজুন", "Search employee": "কর্মী খুঁজুন", "Search product": "পণ্য খুঁজুন", "Secure Portal • MS Liton Traders": "নিরাপদ পোর্টাল • এমএস লিটন ট্রেডার্স", "Select": "নির্বাচন করুন", "Select employee": "কর্মী নির্বাচন করুন", "Select filters and generate report.": "ফিল্টার নির্বাচন করে রিপোর্ট তৈরি করুন।", "Select individual Customer, Supplier/Sponsor and Mistri for this event.": "এই ইভেন্টের জন্য পৃথক গ্রাহক, সরবরাহকারী/স্পনসর এবং মিস্ত্রি নির্বাচন করুন।", "Select provider": "সেবাদাতা নির্বাচন করুন", "Select wallet": "ওয়ালেট নির্বাচন করুন", "Selected image could not be opened.": "নির্বাচিত ছবি খোলা যায়নি।", "Selected image has invalid dimensions.": "নির্বাচিত ছবির মাপ সঠিক নয়।", "Send Money": "টাকা পাঠান", "Service Charge": "সেবা চার্জ", "Set password for this role": "এই ভূমিকার পাসওয়ার্ড সেট করুন", "Set user login password": "ব্যবহারকারীর লগইন পাসওয়ার্ড সেট করুন", "Settings": "সেটিংস", "Show User & Password": "ব্যবহারকারী ও পাসওয়ার্ড দেখুন", "Show menu": "মেনু দেখুন", "Sick": "অসুস্থতা", "Signing in...": "সাইন ইন হচ্ছে...", "Size": "সাইজ", "Size / Litre": "সাইজ/লিটার", "Size / Litre Management": "সাইজ / লিটার ব্যবস্থাপনা", "Size ID": "সাইজ আইডি", "Size/Litre": "সাইজ/লিটার", "Sold Stock": "বিক্রিত স্টক", "Something went wrong": "কিছু সমস্যা হয়েছে", "Source/Reason": "উৎস/কারণ", "Sponsor / Member Checklist": "স্পনসর / সদস্য চেকলিস্ট", "Staff": "কর্মী", "Start": "শুরু", "Start Date": "শুরুর তারিখ", "Start Scan": "স্ক্যান শুরু করুন", "Starting...": "শুরু হচ্ছে...", "Statement": "বিবরণী", "Statement Date": "বিবরণীর তারিখ", "Status": "অবস্থা", "Status:": "অবস্থা:", "Stock": "স্টক", "Stock Adjustment": "স্টক সমন্বয়", "Stock Categories": "স্টক বিভাগ", "Stock Management": "স্টক ব্যবস্থাপনা", "Stock Movement History": "স্টক চলাচলের ইতিহাস", "Stock Report": "স্টক রিপোর্ট", "Stock Value": "স্টক মূল্য", "Stop Scan": "স্ক্যান বন্ধ করুন", "Submit": "জমা দিন", "Subtotal": "উপমোট", "Summary": "সারসংক্ষেপ", "Supplier": "সরবরাহকারী", "Supplier / Sponsor": "সরবরাহকারী / স্পনসর", "Supplier Barcode": "সরবরাহকারী বারকোড", "Supplier Details": "সরবরাহকারীর বিস্তারিত", "Supplier Due Report": "সরবরাহকারী বকেয়া রিপোর্ট", "Supplier Dues": "সরবরাহকারীর বকেয়া", "Supplier ID": "সরবরাহকারী আইডি", "Supplier Information": "সরবরাহকারীর তথ্য", "Supplier Name": "সরবরাহকারীর নাম", "Supplier Payment": "সরবরাহকারী পেমেন্ট", "Supplier Signature": "সরবরাহকারীর স্বাক্ষর", "Supplier Statement": "সরবরাহকারী বিবরণী", "Supplier Transport Cost": "সরবরাহকারী পরিবহন খরচ", "Supplier directory, purchase statement and payment": "সরবরাহকারী তালিকা, ক্রয় বিবরণী ও পেমেন্ট", "Supplier not found": "সরবরাহকারী পাওয়া যায়নি", "Supplier:": "সরবরাহকারী:", "Suppliers": "সরবরাহকারী", "Swift": "সুইফট", "Swift Code": "সুইফট কোড", "System": "সিস্টেম", "TOTAL": "মোট", "TRADERS": "ট্রেডার্স", "Terminated": "চাকরিচ্যুত", "Thank you for your business.": "আপনার ব্যবসায়িক সহযোগিতার জন্য ধন্যবাদ।", "The backend server did not respond in time. Restart the Node application and check the database connection.": "ব্যাকএন্ড সার্ভার সময়মতো সাড়া দেয়নি। Node অ্যাপ পুনরায় চালু করুন এবং ডাটাবেস সংযোগ পরীক্ষা করুন।", "This Month": "এই মাস", "This Month Expense": "এই মাসের খরচ", "This Year": "এই বছর", "This action will remove the selected from the database. Please confirm before continuing.": "এই কাজটি নির্বাচিত তথ্য ডাটাবেস থেকে মুছে দেবে। চালিয়ে যাওয়ার আগে নিশ্চিত করুন।", "This browser cannot access the camera. Use Chrome/Edge or scan from an image.": "এই ব্রাউজার ক্যামেরা ব্যবহার করতে পারছে না। Chrome/Edge ব্যবহার করুন অথবা ছবি থেকে স্ক্যান করুন।", "This statement is read-only and generated from mistri memo reference and reward payment records.": "এই বিবরণী শুধু দেখার জন্য এবং মিস্ত্রি মেমো রেফারেন্স ও পুরস্কার পেমেন্ট রেকর্ড থেকে তৈরি।", "This user/password is saved in database and can be used on Mistri Login.": "এই ব্যবহারকারী/পাসওয়ার্ড ডাটাবেসে সংরক্ষিত এবং মিস্ত্রি লগইনে ব্যবহার করা যাবে।", "Tick Customer, Supplier and Mistri members. When you edit this event, saved members will stay checked and editable.": "গ্রাহক, সরবরাহকারী ও মিস্ত্রি সদস্য নির্বাচন করুন। ইভেন্ট সম্পাদনার সময় সংরক্ষিত সদস্যরা নির্বাচিত ও সম্পাদনযোগ্য থাকবে।", "Time": "সময়", "Title": "শিরোনাম", "To Date": "শেষ তারিখ", "Today": "আজ", "Today Collection": "আজকের আদায়", "Today Due Purchase": "আজকের বকেয়া ক্রয়", "Today Due Sales": "আজকের বকেয়া বিক্রয়", "Today Expense": "আজকের খরচ", "Today Net Profit": "আজকের নিট লাভ", "Today Payment": "আজকের পেমেন্ট", "Today Purchase": "আজকের ক্রয়", "Today Sales": "আজকের বিক্রয়", "Toggle sidebar": "সাইডবার খুলুন/বন্ধ করুন", "Total": "মোট", "Total Accounts": "মোট হিসাব", "Total Bank Balance": "মোট ব্যাংক ব্যালেন্স", "Total Bill": "মোট বিল", "Total Charges": "মোট চার্জ", "Total Credit": "মোট ক্রেডিট", "Total Customer Due": "মোট গ্রাহক বকেয়া", "Total Days": "মোট দিন", "Total Debit": "মোট ডেবিট", "Total Debit + Charges": "মোট ডেবিট + চার্জ", "Total Due": "মোট বকেয়া", "Total Events": "মোট ইভেন্ট", "Total Expense": "মোট খরচ", "Total Expense Amount": "মোট খরচের পরিমাণ", "Total Invoice": "মোট ইনভয়েস", "Total Invoice Amount": "মোট ইনভয়েস পরিমাণ", "Total Invoices": "মোট ইনভয়েস", "Total Paid": "মোট পরিশোধিত", "Total Pending Cheques": "মোট অপেক্ষমাণ চেক", "Total Purchase": "মোট ক্রয়", "Total Purchase Amount": "মোট ক্রয় পরিমাণ", "Total Purchases": "মোট ক্রয়", "Total Received": "মোট প্রাপ্ত", "Total Sales": "মোট বিক্রয়", "Total Stock Value": "মোট স্টক মূল্য", "Total Supplier Due": "মোট সরবরাহকারী বকেয়া", "Track shop expenses, vouchers, payment status and reports": "দোকানের খরচ, ভাউচার, পেমেন্ট অবস্থা ও রিপোর্ট ট্র্যাক করুন", "Transaction": "লেনদেন", "Transaction Date *": "লেনদেনের তারিখ *", "Transaction Details": "লেনদেনের বিস্তারিত", "Transaction Information": "লেনদেনের তথ্য", "Transactions": "লেনদেন", "Transactions:": "লেনদেন:", "Transfer through NPSB": "এনপিএসবির মাধ্যমে স্থানান্তর", "Transport": "পরিবহন", "Transport Cost": "পরিবহন খরচ", "Try Again": "আবার চেষ্টা করুন", "Type": "ধরন", "Type *": "ধরন *", "UPDATE PURCHASE": "ক্রয় আপডেট করুন", "Unable to connect to HR API": "এইচআর এপিআই-এর সঙ্গে সংযোগ করা যাচ্ছে না", "Unable to connect to Mobile Banking API": "মোবাইল ব্যাংকিং এপিআই-এর সঙ্গে সংযোগ করা যাচ্ছে না", "Unauthorized": "অননুমোদিত", "Unit": "একক", "Unit Type": "এককের ধরন", "Unknown Employee": "অজানা কর্মী", "Unknown Product": "অজানা পণ্য", "Unnamed Customer": "নামহীন গ্রাহক", "Unnamed Mistri": "নামহীন মিস্ত্রি", "Unnamed Supplier": "নামহীন সরবরাহকারী", "Unnamed User": "নামহীন ব্যবহারকারী", "Unpaid": "অপরিশোধিত", "Unpaid Leave": "বেতনবিহীন ছুটি", "Upcoming": "আসন্ন", "Upcoming event": "আসন্ন ইভেন্ট", "Update": "আপডেট", "Update & Print": "আপডেট ও প্রিন্ট", "Update Account": "হিসাব আপডেট", "Update Attendance": "উপস্থিতি আপডেট করুন", "Update Customer": "গ্রাহক আপডেট করুন", "Update Employee": "কর্মী আপডেট করুন", "Update Event": "ইভেন্ট আপডেট করুন", "Update Expense": "খরচ আপডেট করুন", "Update Invoice": "ইনভয়েস আপডেট", "Update Leave": "ছুটি আপডেট করুন", "Update Payroll": "বেতন আপডেট করুন", "Update Product": "পণ্য আপডেট করুন", "Update Role": "ভূমিকা আপডেট করুন", "Update Supplier": "সরবরাহকারী আপডেট করুন", "Update Transaction": "লেনদেন আপডেট করুন", "Update User": "ব্যবহারকারী আপডেট করুন", "Update Wallet": "ওয়ালেট আপডেট করুন", "Updated just now": "এইমাত্র আপডেট হয়েছে", "Updated successfully": "সফলভাবে আপডেট হয়েছে", "Upload": "আপলোড", "Use browser Save as PDF to export this report.": "রিপোর্ট এক্সপোর্ট করতে ব্রাউজারের Save as PDF ব্যবহার করুন।", "Use phone number as user ID. Password example: 01712ra": "ইউজার আইডি হিসেবে ফোন নম্বর ব্যবহার করুন। পাসওয়ার্ডের উদাহরণ: 01712ra", "User": "ব্যবহারকারী", "User ID": "ব্যবহারকারী আইডি", "User Information": "ব্যবহারকারীর তথ্য", "User Role": "ব্যবহারকারীর ভূমিকা", "Users": "ব্যবহারকারী", "Valid for one person only": "শুধু একজনের জন্য বৈধ", "Value": "মূল্যমান", "View": "দেখুন", "View All": "সব দেখুন", "View Bank Management": "ব্যাংক ব্যবস্থাপনা দেখুন", "View Buy Rate": "ক্রয় দর দেখুন", "View Dashboard": "ড্যাশবোর্ড দেখুন", "View Invoices": "ইনভয়েস দেখুন", "View Only": "শুধু দেখা", "View Purchases": "ক্রয় দেখুন", "View Stock Report": "স্টক রিপোর্ট দেখুন", "Viewer": "দর্শক", "Voucher": "ভাউচার", "Wallet": "ওয়ালেট", "Wallet Account": "ওয়ালেট হিসাব", "Wallet Accounts": "ওয়ালেট হিসাব", "Wallet Statement": "ওয়ালেট বিবরণী", "Wallet account is required": "ওয়ালেট হিসাব আবশ্যক", "Welcome Back!": "আবার স্বাগতম!", "Working Hours": "কর্মঘণ্টা", "Year": "বছর", "Yes": "হ্যাঁ", "You do not have permission to access HR Management.": "এইচআর ব্যবস্থাপনা দেখার অনুমতি আপনার নেই।", "You do not have permission to access Mobile Banking.": "মোবাইল ব্যাংকিং দেখার অনুমতি আপনার নেই।", "You do not have permission to access settings.": "সেটিংস দেখার অনুমতি আপনার নেই।", "You do not have permission to access this page.": "এই পৃষ্ঠা দেখার অনুমতি আপনার নেই।", "You do not have permission to perform this action.": "এই কাজটি করার অনুমতি আপনার নেই।", "Your login session has expired. Please sign in again.": "আপনার লগইন সেশন শেষ হয়েছে। আবার সাইন ইন করুন।", "active accounts": "সক্রিয় হিসাব", "bKash, Nagad, Rocket, Upay and other wallet balances and transactions": "বিকাশ, নগদ, রকেট, উপায় ও অন্যান্য ওয়ালেটের ব্যালেন্স এবং লেনদেন", "cleared cheques": "পরিশোধিত চেক", "found": "পাওয়া গেছে", "hours": "ঘণ্টা", "not added": "যোগ করা হয়নি", "to": "থেকে", "বাংলা": "বাংলা"};
  const textState = new WeakMap();
  const attrState = new WeakMap();
  let currentLanguage = normalizeLanguage(localStorage.getItem(STORAGE_KEY) || DEFAULT_LANGUAGE);
  let applying = false;
  let observer = null;
  let pendingNodes = new Set();
  let scheduled = false;

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA', 'SVG', 'PATH']);
  const TRANSLATABLE_ATTRIBUTES = ['placeholder', 'title', 'aria-label', 'data-bs-original-title'];

  function normalizeLanguage(value) {
    const language = String(value || '').toLowerCase().startsWith('bn') ? 'bn' : 'en';
    return SUPPORTED.has(language) ? language : DEFAULT_LANGUAGE;
  }

  function normalizeText(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  }

  function preserveWhitespace(original, translated) {
    const lead = String(original).match(/^\s*/)?.[0] || '';
    const tail = String(original).match(/\s*$/)?.[0] || '';
    return lead + translated + tail;
  }

  function applyPatterns(text) {
    const patterns = [
      [/^Good Morning,\s*(.+)$/i, (_, name) => `শুভ সকাল, ${name}`],
      [/^Good Afternoon,\s*(.+)$/i, (_, name) => `শুভ অপরাহ্ণ, ${name}`],
      [/^Good Evening,\s*(.+)$/i, (_, name) => `শুভ সন্ধ্যা, ${name}`],
      [/^Welcome back,\s*(.+)\.?$/i, (_, name) => `স্বাগতম, ${name}।`],
      [/^Loading\s+(\d+)\s+records?\.\.\.$/i, (_, count) => `${count}টি রেকর্ড লোড হচ্ছে...`],
      [/^Load next\s+(\d+)$/i, (_, count) => `পরবর্তী ${count}টি লোড করুন`],
      [/^Load\s+(\d+)\s+More$/i, (_, count) => `আরও ${count}টি লোড করুন`],
      [/^(\d+)\s+Transactions?$/i, (_, count) => `${count}টি লেনদেন`],
      [/^(\d+)\s+NPSB\s+·\s+(\d+)\s+cheques?\s+·\s+(\d+)\s+pending$/i, (_, a, b, c) => `${a}টি এনপিএসবি · ${b}টি চেক · ${c}টি অপেক্ষমাণ`],
      [/^(\d+)\s+product\(s\) are low in stock$/i, (_, count) => `${count}টি পণ্যের স্টক কম`],
      [/^(\d+)\s+out of stock$/i, (_, count) => `${count}টি পণ্যের স্টক শেষ`],
      [/^(\d+)\s+cheque\(s\) need attention today\.$/i, (_, count) => `আজ ${count}টি চেক পর্যালোচনা করা প্রয়োজন।`],
      [/^(\d+)\s+pending cheque\(s\) are overdue\.$/i, (_, count) => `${count}টি অপেক্ষমাণ চেকের সময়সীমা পেরিয়েছে।`],
      [/^(\d+)\s+mistri profile\(s\) need photo \/ NID update\.$/i, (_, count) => `${count}টি মিস্ত্রি প্রোফাইলে ছবি / এনআইডি আপডেট প্রয়োজন।`],
      [/^(\d+)\s+minutes? ago$/i, (_, count) => `${count} মিনিট আগে`],
      [/^(\d+)\s+hours? ago$/i, (_, count) => `${count} ঘণ্টা আগে`],
      [/^(\d+)\s+days? ago$/i, (_, count) => `${count} দিন আগে`],
      [/^Page\s+(\d+)\s+of\s+(\d+)$/i, (_, a, b) => `পৃষ্ঠা ${a} / ${b}`],
      [/^Showing\s+(\d+)\s+to\s+(\d+)\s+of\s+(\d+)$/i, (_, a, b, c) => `${c}টির মধ্যে ${a}–${b} দেখানো হচ্ছে`],
      [/^Total\s+(.+)$/i, (_, value) => `মোট ${translateCore(value)}`],
      [/^No\s+(.+)\s+found\.?$/i, (_, value) => `কোনো ${translateCore(value)} পাওয়া যায়নি।`],
      [/^(.+)\s+deleted successfully\.?$/i, (_, value) => `${translateCore(value)} সফলভাবে মুছে ফেলা হয়েছে।`],
      [/^(.+)\s+saved successfully\.?$/i, (_, value) => `${translateCore(value)} সফলভাবে সংরক্ষণ হয়েছে।`],
      [/^(.+)\s+updated successfully\.?$/i, (_, value) => `${translateCore(value)} সফলভাবে আপডেট হয়েছে।`],
      [/^(.+)\s+added successfully\.?$/i, (_, value) => `${translateCore(value)} সফলভাবে যোগ হয়েছে।`],
      [/^Updated\s+(.+)$/i, (_, value) => `আপডেট: ${value}`],
      [/^Phone:\s*(.+)$/i, (_, value) => `ফোন: ${value}`],
      [/^Date:\s*(.+)$/i, (_, value) => `তারিখ: ${value}`],
      [/^Status:\s*(.+)$/i, (_, value) => `অবস্থা: ${translateCore(value)}`],
      [/^Customer:\s*(.+)$/i, (_, value) => `গ্রাহক: ${value}`],
      [/^Supplier:\s*(.+)$/i, (_, value) => `সরবরাহকারী: ${value}`],
      [/^Account:\s*(.+)$/i, (_, value) => `হিসাব: ${value}`],
      [/^(.+)\s+found$/i, (_, value) => `${translateCore(value)} পাওয়া গেছে`],
      [/^Add\s+(.+)$/i, (_, value) => `${translateCore(value)} যোগ করুন`],
      [/^Update\s+(.+)$/i, (_, value) => `${translateCore(value)} আপডেট করুন`],
      [/^View\s+(.+)$/i, (_, value) => `${translateCore(value)} দেখুন`],
      [/^Print\s+(.+)$/i, (_, value) => `${translateCore(value)} প্রিন্ট করুন`],
      [/^Search\s+(.+)$/i, (_, value) => `${translateCore(value)} খুঁজুন`]
    ];
    for (const [pattern, replacer] of patterns) {
      if (pattern.test(text)) return text.replace(pattern, replacer);
    }
    return text;
  }

  function translateCore(value) {
    const clean = normalizeText(value);
    if (!clean) return clean;
    return translations[clean] || clean;
  }

  function translateText(value) {
    if (currentLanguage !== 'bn') return String(value == null ? '' : value);
    const original = String(value == null ? '' : value);
    const clean = normalizeText(original);
    if (!clean) return original;
    const exact = translations[clean];
    const translated = exact || applyPatterns(clean);
    return preserveWhitespace(original, translated);
  }

  function shouldSkip(node) {
    const parent = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    if (!parent) return true;
    if (SKIP_TAGS.has(parent.tagName)) return true;
    if (parent.closest('[data-no-translate], .barcode-svg, .token-number, .scanner-preview canvas, .scanner-preview video')) return true;
    return false;
  }

  function translateTextNode(node) {
    if (!node || node.nodeType !== Node.TEXT_NODE || shouldSkip(node)) return;
    const current = node.nodeValue || '';
    if (!normalizeText(current)) return;
    let state = textState.get(node);
    if (!state) {
      state = { original: current, translated: null };
      textState.set(node, state);
    } else if (current !== state.translated && current !== state.original) {
      state.original = current;
    }
    if (currentLanguage === 'bn') {
      const translated = translateText(state.original);
      state.translated = translated;
      if (current !== translated) node.nodeValue = translated;
    } else {
      state.translated = null;
      if (current !== state.original) node.nodeValue = state.original;
    }
  }

  function getAttrRecord(element) {
    let record = attrState.get(element);
    if (!record) {
      record = {};
      attrState.set(element, record);
    }
    return record;
  }

  function translateAttributes(element) {
    if (!element || element.nodeType !== Node.ELEMENT_NODE || shouldSkip(element)) return;
    const record = getAttrRecord(element);
    for (const attribute of TRANSLATABLE_ATTRIBUTES) {
      if (!element.hasAttribute(attribute)) continue;
      const current = element.getAttribute(attribute) || '';
      if (!normalizeText(current)) continue;
      if (!record[attribute]) record[attribute] = { original: current, translated: null };
      else if (current !== record[attribute].translated && current !== record[attribute].original) record[attribute].original = current;
      if (currentLanguage === 'bn') {
        const translated = translateText(record[attribute].original);
        record[attribute].translated = translated;
        if (current !== translated) element.setAttribute(attribute, translated);
      } else {
        record[attribute].translated = null;
        if (current !== record[attribute].original) element.setAttribute(attribute, record[attribute].original);
      }
    }
    if (element instanceof HTMLInputElement && ['button', 'submit', 'reset'].includes(element.type) && element.value) {
      const attribute = 'value';
      const current = element.value;
      if (!record[attribute]) record[attribute] = { original: current, translated: null };
      else if (current !== record[attribute].translated && current !== record[attribute].original) record[attribute].original = current;
      if (currentLanguage === 'bn') {
        const translated = translateText(record[attribute].original);
        record[attribute].translated = translated;
        if (current !== translated) element.value = translated;
      } else if (current !== record[attribute].original) {
        record[attribute].translated = null;
        element.value = record[attribute].original;
      }
    }
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === Node.TEXT_NODE) {
      translateTextNode(root);
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
    if (root.nodeType === Node.ELEMENT_NODE) translateAttributes(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let current;
    while ((current = walker.nextNode())) {
      if (current.nodeType === Node.TEXT_NODE) translateTextNode(current);
      else translateAttributes(current);
    }
  }

  function translateDocumentTitle() {
    const title = document.querySelector('title');
    if (title) translateTextNode(title.firstChild || title.appendChild(document.createTextNode(document.title)));
  }

  function applyLanguage(root = document.body) {
    if (applying) return;
    applying = true;
    try {
      document.documentElement.lang = currentLanguage === 'bn' ? 'bn-BD' : 'en';
      document.body?.classList.toggle('lang-bn', currentLanguage === 'bn');
      translateDocumentTitle();
      walk(root);
      syncLanguageControls();
    } finally {
      applying = false;
    }
  }

  function scheduleNode(node) {
    if (!node) return;
    pendingNodes.add(node.nodeType === Node.TEXT_NODE ? node.parentNode || node : node);
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      const nodes = Array.from(pendingNodes);
      pendingNodes.clear();
      for (const item of nodes) walk(item);
      syncLanguageControls();
    });
  }

  function observe() {
    if (!document.body || observer) return;
    observer = new MutationObserver((mutations) => {
      if (applying) return;
      for (const mutation of mutations) {
        if (mutation.type === 'characterData') scheduleNode(mutation.target);
        if (mutation.type === 'childList') mutation.addedNodes.forEach(scheduleNode);
        if (mutation.type === 'attributes') scheduleNode(mutation.target);
      }
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...TRANSLATABLE_ATTRIBUTES, 'value']
    });
  }

  function makeLanguageCard() {
    if (document.getElementById('applicationLanguageCard')) return;
    const page = document.body?.dataset?.page;
    if (page !== 'settings') return;
    const target = document.querySelector('.settings-grid') || document.querySelector('.page-content');
    if (!target) return;
    const card = document.createElement('div');
    card.className = 'settings-card language-settings-card';
    card.id = 'applicationLanguageCard';
    card.innerHTML = `
      <div class="settings-card-head"><h3><i class="bi bi-translate"></i> <span>Language & Region</span></h3></div>
      <div class="language-setting-body">
        <label class="form-label" for="applicationLanguageSelect">Display Language</label>
        <select class="form-select" id="applicationLanguageSelect" aria-label="Application Language">
          <option value="en">English</option>
          <option value="bn">বাংলা</option>
        </select>
        <p class="language-setting-help">Choose the language used throughout this application.</p>
        <span class="language-save-state"><i class="bi bi-check2-circle"></i> Saved automatically</span>
      </div>`;
    target.appendChild(card);
    const select = card.querySelector('#applicationLanguageSelect');
    select.value = currentLanguage;
    select.addEventListener('change', () => setLanguage(select.value, true));
  }

  function syncLanguageControls() {
    const select = document.getElementById('applicationLanguageSelect');
    if (select && select.value !== currentLanguage) select.value = currentLanguage;
  }

  function setLanguage(language, announce = false) {
    const next = normalizeLanguage(language);
    if (next === currentLanguage) {
      syncLanguageControls();
      return;
    }
    currentLanguage = next;
    localStorage.setItem(STORAGE_KEY, currentLanguage);
    applyLanguage(document.body);
    document.dispatchEvent(new CustomEvent('mlt:languagechange', { detail: { language: currentLanguage } }));
    if (announce) {
      const message = currentLanguage === 'bn' ? 'ভাষা সফলভাবে বাংলায় পরিবর্তন হয়েছে' : 'Language changed successfully';
      if (typeof window.toast === 'function') window.toast(message, 'success');
    }
  }

  function translateHtmlString(html) {
    if (currentLanguage !== 'bn' || typeof html !== 'string' || !html.includes('<')) return html;
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      const translateDocNode = (node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          if (!SKIP_TAGS.has(node.parentElement?.tagName)) node.nodeValue = translateText(node.nodeValue || '');
          return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (SKIP_TAGS.has(node.tagName)) return;
        for (const attr of TRANSLATABLE_ATTRIBUTES) if (node.hasAttribute(attr)) node.setAttribute(attr, translateText(node.getAttribute(attr) || ''));
        Array.from(node.childNodes).forEach(translateDocNode);
      };
      translateDocNode(doc.documentElement);
      return '<!DOCTYPE html>\n' + doc.documentElement.outerHTML;
    } catch (_) {
      return html;
    }
  }

  function patchDialogs() {
    const nativeAlert = window.alert?.bind(window);
    const nativeConfirm = window.confirm?.bind(window);
    const nativePrompt = window.prompt?.bind(window);
    if (nativeAlert) window.alert = (message) => nativeAlert(currentLanguage === 'bn' ? translateText(message) : message);
    if (nativeConfirm) window.confirm = (message) => nativeConfirm(currentLanguage === 'bn' ? translateText(message) : message);
    if (nativePrompt) window.prompt = (message, value) => nativePrompt(currentLanguage === 'bn' ? translateText(message) : message, value);

    const nativeOpen = window.open?.bind(window);
    if (nativeOpen) {
      window.open = function (...args) {
        const popup = nativeOpen(...args);
        if (!popup || currentLanguage !== 'bn') return popup;
        try {
          const nativeWrite = popup.document.write.bind(popup.document);
          popup.document.write = (...chunks) => nativeWrite(...chunks.map(chunk => typeof chunk === 'string' ? translateHtmlString(chunk) : chunk));
        } catch (_) {}
        return popup;
      };
    }

    const NativeBlob = window.Blob;
    if (typeof NativeBlob === 'function') {
      function LocalizedBlob(parts, options) {
        const type = String(options?.type || '').toLowerCase();
        const shouldLocalize = currentLanguage === 'bn' && (type.includes('application/vnd.ms-excel') || type.includes('text/html'));
        const localizedParts = shouldLocalize && Array.isArray(parts)
          ? parts.map(part => typeof part === 'string' ? translateHtmlString(part) : part)
          : parts;
        return new NativeBlob(localizedParts, options);
      }
      LocalizedBlob.prototype = NativeBlob.prototype;
      try { Object.setPrototypeOf(LocalizedBlob, NativeBlob); } catch (_) {}
      window.Blob = LocalizedBlob;
    }
  }

  function init() {
    makeLanguageCard();
    applyLanguage(document.body);
    observe();
  }

  window.MLTLanguage = Object.freeze({
    getLanguage: () => currentLanguage,
    setLanguage,
    translate: (value) => currentLanguage === 'bn' ? translateText(value) : String(value == null ? '' : value),
    refresh: () => applyLanguage(document.body),
    translations
  });

  patchDialogs();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
