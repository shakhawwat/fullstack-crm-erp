const ALL_PERMISSIONS = [
  'dashboard.view',
  'sales.view','sales.create','sales.edit','sales.delete','sales.print','sales.buy_rate.view',
  'sales_returns.view','sales_returns.create','sales_returns.cancel','sales_returns.print',
  'purchase.view','purchase.create','purchase.edit','purchase.delete','purchase.print',
  'expense.view','expense.create','expense.edit','expense.delete','expense.print',
  'customer.view','customer.create','customer.edit','customer.delete','customer.print',
  'supplier.view','supplier.create','supplier.edit','supplier.delete','supplier.print',
  'mistri.view','mistri.create','mistri.edit','mistri.delete','mistri.print',
  'stock.view','stock.create','stock.edit','stock.delete','stock.adjust','stock.movement.view','stock.print','stock.export','stock.buy_rate.view','stock.category.view','stock.category.create','stock.category.edit','stock.category.delete','stock.size.view','stock.size.create','stock.size.edit','stock.size.delete',
  'payment.view','payment.create','payment.edit','payment.delete','payment.print',
  'bank.view','bank.create','bank.edit','bank.delete','bank.print',
  'mobile_banking.view','mobile_banking.create','mobile_banking.edit','mobile_banking.delete','mobile_banking.print',
  'loans.view','loans.create','loans.edit','loans.payment','loans.cancel','loans.print','reports.loans.view',
  'reward_tokens.view','reward_tokens.create','reward_tokens.edit','reward_tokens.delete','reward_tokens.claim','reward_tokens.redeem','reward_tokens.cancel','reward_tokens.manage_companies','reward_tokens.print',
  'hr.view','hr.create','hr.edit','hr.delete','hr.print',
  'reports.view','reports.sales.view','reports.purchase.view','reports.expense.view','reports.profit_loss.view','reports.customer_due.view','reports.supplier_due.view','reports.stock.view','reports.payment.view','reports.daily_summary.view','reports.print','reports.export',
  'barcode.view','barcode.scan','barcode.open_result','barcode.print',
  'users.view','users.create','users.edit','users.delete',
  'roles.view','roles.create','roles.edit','roles.delete','roles.permission_manage',
  'settings.view','settings.edit'
];

const LEGACY_PERMISSION_MAP = {
  view_expense:'expense.view', add_expense:'expense.create', edit_expense:'expense.edit', delete_expense:'expense.delete', print_expense_report:'expense.print',
  view_reports:'reports.view', print_reports:'reports.print', export_reports:'reports.export', view_profit_loss_report:'reports.profit_loss.view'
};

const ADMIN_ROLE_NAMES = ['admin','main admin','super admin','administrator'];

const PERMISSION_GROUPS = [
  { title:'Dashboard', icon:'bi-speedometer2', permissions:[['dashboard.view','View Dashboard']] },
  { title:'Sales', icon:'bi-receipt-cutoff', permissions:[['sales.view','View'],['sales.create','Add'],['sales.edit','Edit'],['sales.delete','Delete'],['sales.print','Print'],['sales.buy_rate.view','View Buy Rate'],['sales_returns.view','Sales Return View'],['sales_returns.create','Sales Return Create'],['sales_returns.cancel','Sales Return Cancel'],['sales_returns.print','Sales Return Print']] },
  { title:'Purchase', icon:'bi-box-seam', permissions:[['purchase.view','View'],['purchase.create','Add'],['purchase.edit','Edit'],['purchase.delete','Delete'],['purchase.print','Print']] },
  { title:'Expense', icon:'bi-wallet2', permissions:[['expense.view','View'],['expense.create','Add'],['expense.edit','Edit'],['expense.delete','Delete'],['expense.print','Print']] },
  { title:'Customers', icon:'bi-people-fill', permissions:[['customer.view','View'],['customer.create','Add'],['customer.edit','Edit'],['customer.delete','Delete'],['customer.print','Print']] },
  { title:'Suppliers', icon:'bi-truck', permissions:[['supplier.view','View'],['supplier.create','Add'],['supplier.edit','Edit'],['supplier.delete','Delete'],['supplier.print','Print']] },
  { title:'Mistri', icon:'bi-person-gear', permissions:[['mistri.view','View'],['mistri.create','Add'],['mistri.edit','Edit'],['mistri.delete','Delete'],['mistri.print','Print']] },
  { title:'Stock', icon:'bi-boxes', permissions:[['stock.view','View'],['stock.create','Add'],['stock.edit','Edit'],['stock.delete','Delete'],['stock.adjust','Adjust Stock'],['stock.movement.view','Movement History'],['stock.print','Print Barcode'],['stock.export','Export'],['stock.buy_rate.view','View Buy Rate'],['stock.category.view','Category View'],['stock.category.create','Category Add'],['stock.category.edit','Category Edit'],['stock.category.delete','Category Delete'],['stock.size.view','Size View'],['stock.size.create','Size Add'],['stock.size.edit','Size Edit'],['stock.size.delete','Size Delete']] },
  { title:'Payment', icon:'bi-cash-coin', permissions:[['payment.view','View'],['payment.create','Add'],['payment.edit','Edit'],['payment.delete','Delete'],['payment.print','Print']] },
  { title:'Bank Management', icon:'bi-bank', permissions:[['bank.view','View'],['bank.create','Add Account / Transaction'],['bank.edit','Edit'],['bank.delete','Delete'],['bank.print','Print Statement']] },
  { title:'Mobile Banking', icon:'bi-phone', permissions:[['mobile_banking.view','View'],['mobile_banking.create','Add Account / Transaction'],['mobile_banking.edit','Edit'],['mobile_banking.delete','Delete'],['mobile_banking.print','Print Statement']] },
  { title:'Loan', icon:'bi-cash-coin', permissions:[['loans.view','View'],['loans.create','Create'],['loans.edit','Edit'],['loans.payment','Payment'],['loans.cancel','Cancel'],['loans.print','Statement / Print'],['reports.loans.view','Loan Report']] },
  { title:'Reward Tokens', icon:'bi-award', permissions:[['reward_tokens.view','View Tokens'],['reward_tokens.create','Add Token'],['reward_tokens.edit','Edit Token'],['reward_tokens.delete','Delete Token'],['reward_tokens.claim','Claim Token'],['reward_tokens.redeem','Redeem Token'],['reward_tokens.cancel','Cancel Token'],['reward_tokens.manage_companies','Manage Companies'],['reward_tokens.print','Print Statement']] },
  { title:'HR Management', icon:'bi-person-vcard', permissions:[['hr.view','View'],['hr.create','Add Record'],['hr.edit','Edit'],['hr.delete','Delete'],['hr.print','Print']] },
  { title:'Reports', icon:'bi-graph-up-arrow', permissions:[['reports.view','View'],['reports.sales.view','Sales Report'],['reports.purchase.view','Purchase Report'],['reports.expense.view','Expense Report'],['reports.profit_loss.view','Profit/Loss Report'],['reports.customer_due.view','Customer Due Report'],['reports.supplier_due.view','Supplier Due Report'],['reports.stock.view','Stock Report'],['reports.payment.view','Payment Report'],['reports.daily_summary.view','Daily Summary'],['reports.print','Print'],['reports.export','Export']] },
  { title:'Barcode Scanner', icon:'bi-upc-scan', permissions:[['barcode.view','View'],['barcode.scan','Scan'],['barcode.open_result','Open Result'],['barcode.print','Print Barcode']] },
  { title:'Users', icon:'bi-person-plus', permissions:[['users.view','View'],['users.create','Add'],['users.edit','Edit'],['users.delete','Delete']] },
  { title:'Roles', icon:'bi-shield-lock', permissions:[['roles.view','View'],['roles.create','Add'],['roles.edit','Edit'],['roles.delete','Delete'],['roles.permission_manage','Manage Permission']] },
  { title:'Settings', icon:'bi-sliders', permissions:[['settings.view','View'],['settings.edit','Edit']] }
];

function normalizeRoleName(role){ return String(role || '').trim().toLowerCase(); }
function isAdminRole(role){ return ADMIN_ROLE_NAMES.includes(normalizeRoleName(role)); }
function normalizePermissions(permissions){
  const out = [];
  (Array.isArray(permissions) ? permissions : []).forEach(p => {
    if (typeof p !== 'string' || !p.trim()) return;
    const key = p.trim();
    out.push(key);
    if (LEGACY_PERMISSION_MAP[key]) out.push(LEGACY_PERMISSION_MAP[key]);
  });
  return Array.from(new Set(out));
}
function effectivePermissions(user, roleDoc){
  if (isAdminRole(user?.role || roleDoc?.name)) return [...ALL_PERMISSIONS];
  return normalizePermissions(roleDoc?.permissions || user?.permissions || []);
}

module.exports = { ALL_PERMISSIONS, PERMISSION_GROUPS, ADMIN_ROLE_NAMES, LEGACY_PERMISSION_MAP, isAdminRole, normalizePermissions, effectivePermissions };
