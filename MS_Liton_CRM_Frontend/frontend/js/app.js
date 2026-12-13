
const API_BASE = String(window.MLT_API_BASE || "/api").replace(/\/+$/, "");
const state = { customers: [], invoices: [], salesReturns: [], salesReturnSummary: null, suppliers: [], purchases: [], expenses: [], products: [], events: [], settingUsers: [], roles: [], bankAccounts: [], bankSummary: null, stockSummary: null, stockMeta: null, mistris: [], mistriSummary: null, customerSummary: null, supplierSummary: null, purchaseSummary: null, expenseSummary: null, eventSummary: null, editing: null };
const LIST_PAGE_SIZE = 20;
const MISTRI_PAGE_SIZE = 20;
const mistriPager = { page: 0, limit: MISTRI_PAGE_SIZE, hasMore: true, loading: false, search: '', total: 0, scrollBound: false, searchTimer: null };
const page = document.body.dataset.page;
const fullDataLoaded = Object.create(null);
const fullDataCache = Object.create(null);
const pagedListState = Object.create(null);
let pagedInfiniteScrollBound = false;

const qs = (s, r=document) => r.querySelector(s);
const qsa = (s, r=document) => Array.from(r.querySelectorAll(s));
const idOf = obj => obj?._id || obj?.id || '';
const money = v => `৳ ${Number(v || 0).toFixed(2)}`;
const n = v => Number(v || 0) || 0;
const lower = v => String(v || '').toLowerCase().trim();
const sameName = (a,b) => lower(a) === lower(b);
function parseQty(qty){
  if (typeof qty === 'number') return qty;
  if (typeof qty === 'string') {
    const match = qty.match(/[\d.]+/);
    if (match) return parseFloat(match[0]) || 0.0;
  }
  return 0.0;
}
function clamp0(v){ return Math.max(0, Number(v || 0)); }
function formatDate(value){
  if(!value) return '';
  const d = new Date(value);
  if(Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', {day:'2-digit', month:'short', year:'numeric'});
}
function toast(message, type='success'){
  const wrap = qs('#toastContainer'); if(!wrap){ alert(message); return; }
  const el = document.createElement('div');
  el.className = `toast align-items-center text-bg-${type === 'error' ? 'danger' : 'success'} border-0 show`;
  el.role = 'alert';
  el.innerHTML = `<div class="d-flex"><div class="toast-body">${escapeHtml(message)}</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>`;
  wrap.appendChild(el); setTimeout(()=>el.remove(), 3800);
}
function escapeHtml(v){ return String(v ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }


const CODE128_PATTERNS = [
  '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
  '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
  '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
  '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
  '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
  '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
  '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
  '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
  '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
  '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
  '114131','311141','411131','211412','211214','211232','2331112'
];
function code128Svg(value, opts={}){
  let text = String(value || 'N/A').replace(/[^\x20-\x7E]/g, '?').slice(0, 80);
  if(!text) text = 'N/A';
  const codes = [104];
  for(const ch of text) codes.push(ch.charCodeAt(0) - 32);
  let check = 104;
  for(let i=1; i<codes.length; i++) check += codes[i] * i;
  codes.push(check % 103, 106);
  const unit = opts.unit || 2;
  const height = opts.height || 58;
  const quiet = opts.quiet || 10;
  const textHeight = opts.textHeight || 18;
  const totalUnits = codes.reduce((sum, code) => sum + CODE128_PATTERNS[code].split('').reduce((a,b)=>a+Number(b),0), 0);
  const width = totalUnits * unit + quiet * 2;
  let x = quiet;
  let bars = '';
  codes.forEach(code => {
    const pattern = CODE128_PATTERNS[code];
    for(let i=0; i<pattern.length; i++){
      const w = Number(pattern[i]) * unit;
      if(i % 2 === 0) bars += `<rect x="${x}" y="0" width="${w}" height="${height}" fill="#111827"/>`;
      x += w;
    }
  });
  return `<svg class="barcode-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height + textHeight}" role="img" aria-label="Barcode ${escapeHtml(text)}"><rect x="0" y="0" width="${width}" height="${height + textHeight}" fill="#ffffff"/>${bars}<text x="${width/2}" y="${height + 14}" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" fill="#111827">${escapeHtml(text)}</text></svg>`;
}
function barcodeBlock(value, label='Barcode', cls=''){
  const safeLabel = escapeHtml(label);
  return `<div class="barcode-block ${cls}"><span>${safeLabel}</span>${code128Svg(value)}</div>`;
}
function recordBarcode(prefix, record){
  const raw = idOf(record) || record?.phone || record?.email || record?.name || Date.now();
  return `${prefix}-${String(raw).slice(-14).toUpperCase()}`;
}

const SHOP_INFO = {
  name: 'MS LITON TRADERS',
  branch: 'Gaibandha Main Branch',
  address: 'Gaibandha, Bangladesh',
  phone: '01714741749',
  logo: 'assets/images/logo.jpg'
};
function assetUrl(path){
  try{ return new URL(path, window.location.href).href; }catch(e){ return path; }
}
function shopLogoImg(cls='print-shop-logo'){
  return `<img class="${escapeHtml(cls)}" src="${escapeHtml(assetUrl(SHOP_INFO.logo))}" alt="${escapeHtml(SHOP_INFO.name)} Logo">`;
}
function printCopyHeader(title, barcodeValue='', barcodeLabel='Barcode'){
  return `<div class="print-copy-header"><div class="print-shop-left">${shopLogoImg()}<div><h1>${escapeHtml(SHOP_INFO.name)}</h1><h2>${escapeHtml(title)}</h2><p>${escapeHtml(SHOP_INFO.branch)}<br>${escapeHtml(SHOP_INFO.address)}<br>Phone: ${escapeHtml(SHOP_INFO.phone)}</p></div></div>${barcodeValue ? `<div class="print-shop-barcode">${barcodeBlock(barcodeValue, barcodeLabel)}</div>` : ''}</div>`;
}
function standardPrintStyle(){
  return `<style>
    *{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;padding:32px;color:#111827;background:#f8fafc}.print-page{max-width:920px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:18px;padding:24px;box-shadow:0 18px 45px rgba(15,23,42,.10)}.print-copy-header{display:flex;justify-content:space-between;gap:18px;align-items:flex-start;border-bottom:3px solid #0f172a;padding-bottom:16px;margin-bottom:18px}.print-shop-left{display:flex;gap:14px;align-items:flex-start}.print-shop-logo{width:74px;height:74px;border-radius:16px;object-fit:cover;border:2px solid #e5e7eb}.print-copy-header h1{margin:0;font-size:28px;font-weight:900;color:#0f172a;letter-spacing:.04em}.print-copy-header h2{margin:2px 0 6px;font-size:20px;font-weight:900;color:#2563eb;text-transform:uppercase}.print-copy-header p{margin:0;color:#475569;font-weight:700;line-height:1.45}.print-shop-barcode{text-align:right}.doc-info{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:16px 0}.doc-info div{border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;padding:10px}.doc-info span{display:block;font-size:10px;font-weight:900;color:#64748b;text-transform:uppercase;letter-spacing:.08em}.doc-info strong{font-size:15px;color:#0f172a}.table{width:100%;border-collapse:collapse;margin-top:18px}.table th{background:#0f172a;color:#fff}.table th,.table td{border:1px solid #dbeafe;padding:9px;text-align:left}.sum{margin-top:18px;margin-left:auto;max-width:360px;text-align:right;line-height:1.9;border:1px solid #e2e8f0;border-radius:14px;padding:14px;background:#f8fafc}.sum strong{display:block;font-size:18px;color:#0f172a}.sum h3{margin:8px 0 0;font-size:20px;color:#1d4ed8}.barcode-block{display:inline-block;background:#fff;border:1px solid #cbd5e1;border-radius:12px;padding:8px 10px;text-align:center;min-width:260px}.barcode-block span{display:block;font-size:10px;text-transform:uppercase;font-weight:900;color:#334155;margin-bottom:4px;letter-spacing:.08em}.barcode-svg{width:260px;max-width:100%;height:auto}@media print{body{padding:0;background:#fff}.print-page{box-shadow:none;border:0;border-radius:0}.print-copy-header{break-inside:avoid}.barcode-block{break-inside:avoid}}
  </style>`;
}


function unwrapResponse(data){
  if(Array.isArray(data)) return data;
  if(Array.isArray(data?.data)) return data.data;
  if(Array.isArray(data?.results)) return data.results;
  return data;
}
function apiBaseCandidates(){
  const base = String(API_BASE || '').replace(/\/+$/, '');
  const list = [base];
  if(base.endsWith('/api')) list.push(base.slice(0, -4));
  else list.push(`${base}/api`);
  return Array.from(new Set(list.filter(Boolean)));
}
async function api(path, opts={}){
  const method = (opts.method || 'GET').toUpperCase();
  const token = localStorage.getItem('cms_token');
  let lastError = null;

  for(const base of apiBaseCandidates()){
    const headers = {'Content-Type':'application/json'};
    if(token) headers.Authorization = `Bearer ${token}`;
    let url = `${base}${path}`;
    if(method === 'GET'){
      const sep = url.includes('?') ? '&' : '?';
      url += `${sep}_ts=${Date.now()}`;
      headers['Cache-Control'] = 'no-cache';
      headers.Pragma = 'no-cache';
    }
    try{
      const res = await fetch(url, {
        ...opts,
        cache: 'no-store',
        headers:{...headers, ...(opts.headers || {})}
      });
      let data = null;
      try{ data = await res.json(); }catch(e){ data = {}; }
      if(res.ok) return data;
      const message = data?.error || data?.message || `Request failed (${res.status})`;
      if(res.status === 401 && !String(path || '').startsWith('/auth/')){
        localStorage.removeItem('cms_user');
        localStorage.removeItem('cms_token');
        if(page !== 'login') window.location.replace('index.html');
      }
      lastError = new Error(message);
      lastError.status = res.status;
      if(!(res.status === 404 && /endpoint not found|not found/i.test(message))) throw lastError;
    }catch(err){
      lastError = err;
      if(!/endpoint not found|not found|failed to fetch/i.test(String(err.message || ''))) throw err;
    }
  }
  throw lastError || new Error('Request failed');
}
// Bank API path compatibility. Only the Bank module uses these extra base/path fallbacks.
// Other API modules keep their existing request behavior unchanged.
const BANK_API_ALIASES = ['/banks', '/stock/banks', '/bank', '/bank-management'];
function bankApiBaseCandidates(){
  const configured = String(window.MLT_API_BASE || '').trim().replace(/\/+$/, '');
  const sameOrigin = /^https?:$/i.test(window.location.protocol) ? `${window.location.origin}/api` : '';
  const bases = [sameOrigin, configured, ...apiBaseCandidates()].filter(Boolean);
  return Array.from(new Set(bases.flatMap(base => base.endsWith('/api') ? [base, base.slice(0, -4)] : [base, `${base}/api`])));
}
async function bankRequest(path, opts={}){
  const method = (opts.method || 'GET').toUpperCase();
  const token = localStorage.getItem('cms_token');
  let lastError = null;
  for(const base of bankApiBaseCandidates()){
    const headers = {'Content-Type':'application/json'};
    if(token) headers.Authorization = `Bearer ${token}`;
    let url = `${base}${path}`;
    if(method === 'GET'){
      url += `${url.includes('?') ? '&' : '?'}_ts=${Date.now()}`;
      headers['Cache-Control'] = 'no-cache';
      headers.Pragma = 'no-cache';
    }
    try{
      const res = await fetch(url, {...opts, cache:'no-store', headers:{...headers, ...(opts.headers || {})}});
      let data = null;
      try{ data = await res.json(); }catch(_){ data = null; }
      if(res.ok && data && typeof data === 'object') return data;
      const error = new Error(data?.error || data?.message || `Request failed (${res.status})`);
      error.status = res.status;
      if(res.status === 401){
        localStorage.removeItem('cms_user');
        localStorage.removeItem('cms_token');
        if(page !== 'login') window.location.replace('index.html');
        throw error;
      }
      lastError = error;
      if(res.status !== 404 && res.ok) error.status = 404;
      if(Number(error.status) !== 404) throw error;
    }catch(err){
      lastError = err;
      if(Number(err?.status) === 404) continue;
      if(Number(err?.status)) throw err;
      if(!/failed to fetch|networkerror|load failed|network request failed/i.test(String(err?.message || ''))) throw err;
    }
  }
  throw lastError || new Error('Bank API endpoint not found');
}
async function bankApi(suffix='', opts={}){
  const rawSuffix = String(suffix || '');
  const cleanSuffix = rawSuffix.startsWith('?') ? rawSuffix : (rawSuffix ? `/${rawSuffix.replace(/^\/+/, '')}` : '');
  let lastError = null;
  for(const basePath of BANK_API_ALIASES){
    try{ return await bankRequest(`${basePath}${cleanSuffix}`, opts); }
    catch(err){
      lastError = err;
      if(Number(err?.status) !== 404 && !/endpoint not found|not found|cannot (get|post|put|delete)/i.test(String(err?.message || ''))) throw err;
    }
  }
  throw lastError || new Error('Bank API endpoint not found');
}

async function loadAll(){
  try{
    const [customers, invoices, suppliers, purchases, expenses, products, stockMeta, mistris] = await Promise.allSettled([
      api('/customers'), api('/invoices'), api('/suppliers'), api('/purchases'), api('/expenses'), api('/stock/products'), api('/stock/meta'), api('/mistris?all=1')
    ]);
    if(customers.status==='fulfilled'){ state.customers = unwrapResponse(customers.value) || []; fullDataCache.customers=state.customers; fullDataLoaded.customers = true; }
    if(invoices.status==='fulfilled'){ state.invoices = unwrapResponse(invoices.value) || []; fullDataCache.invoices=state.invoices; fullDataLoaded.invoices = true; }
    if(suppliers.status==='fulfilled'){ state.suppliers = unwrapResponse(suppliers.value) || []; fullDataCache.suppliers=state.suppliers; fullDataLoaded.suppliers = true; }
    if(purchases.status==='fulfilled'){ state.purchases = unwrapResponse(purchases.value) || []; fullDataCache.purchases=state.purchases; fullDataLoaded.purchases = true; }
    if(expenses.status==='fulfilled'){ state.expenses = unwrapResponse(expenses.value) || []; fullDataCache.expenses=state.expenses; fullDataLoaded.expenses = true; }
    if(products.status==='fulfilled'){ state.products = unwrapResponse(products.value) || []; fullDataCache.products=state.products; state.stockSummary = products.value?.summary || products.value?.data?.summary || state.stockSummary; fullDataLoaded.products = true; }
    if(stockMeta.status==='fulfilled') state.stockMeta = stockMeta.value?.data || stockMeta.value || state.stockMeta;
    if(mistris.status==='fulfilled'){ state.mistris = unwrapResponse(mistris.value) || []; fullDataCache.mistris=state.mistris; fullDataLoaded.mistris = true; }
  }catch(e){ toast(e.message, 'error'); }
}


const PAGED_LIST_CONFIG = {
  customers: { key:'customers', path:'/customers', anchor:'#customersList' },
  invoices: { key:'invoices', path:'/invoices', anchor:'#invoiceTableBody' },
  suppliers: { key:'suppliers', path:'/suppliers', anchor:'#suppliersList' },
  purchases: { key:'purchases', path:'/purchases', anchor:'#purchaseTableBody' },
  expenses: { key:'expenses', path:'/expenses', anchor:'#expenseTableBody' },
  banks: { key:'bankAccounts', path:'/banks', anchor:'#bankAccountsList' },
  stock: { key:'products', path:'/stock/products', anchor:'#stockTableBody' },
  events: { key:'events', path:'/events', anchor:'#eventsList' },
  users: { key:'settingUsers', path:'/users', anchor:'#settingsUsersList' },
  roles: { key:'roles', path:'/roles', anchor:'#settingsRolesList' }
};
function getPagedState(name){
  if(!pagedListState[name]) pagedListState[name] = {page:0, limit:LIST_PAGE_SIZE, hasMore:true, loading:false, timer:null, queryKey:''};
  return pagedListState[name];
}
function parsePagedResponse(response){
  const data = unwrapResponse(response) || [];
  return { data:Array.isArray(data)?data:[], hasMore:Boolean(response?.hasMore ?? response?.pagination?.hasMore), page:n(response?.page || response?.pagination?.page), summary:response?.summary || response?.data?.summary || null };
}
function pagedStatusContainer(name){
  const cfg=PAGED_LIST_CONFIG[name]; if(!cfg) return null;
  const anchor=qs(cfg.anchor); if(!anchor) return null;
  const host = anchor.tagName === 'TBODY' ? (anchor.closest('.table-card') || anchor.closest('.table-responsive') || anchor.parentElement) : anchor;
  let box=qs(`#${name}InfiniteLoadState`);
  if(!box){
    box=document.createElement('div'); box.id=`${name}InfiniteLoadState`; box.className='infinite-load-state';
    host.insertAdjacentElement('afterend', box);
  }
  return box;
}
function renderPagedLoadState(name){
  const box=pagedStatusContainer(name); if(!box) return;
  const pg=getPagedState(name); const loaded=(state[PAGED_LIST_CONFIG[name]?.key]||[]).length;
  if(pg.loading) box.innerHTML=`<span class="spinner-border spinner-border-sm me-2"></span>Loading ${LIST_PAGE_SIZE} records...`;
  else if(pg.hasMore) box.innerHTML=`<button type="button" class="btn btn-sm btn-outline-primary" onclick="loadNextPagedList('${escapeHtml(name)}')"><i class="bi bi-arrow-down-circle"></i> Load next ${LIST_PAGE_SIZE}</button><small>Scroll down to load automatically</small>`;
  else box.innerHTML=loaded?'<span><i class="bi bi-check2-circle"></i> All records loaded</span>':'';
}
function renderPagedList(name){
  if(name==='customers') renderCustomers();
  else if(name==='invoices') renderInvoices();
  else if(name==='suppliers') renderSuppliers();
  else if(name==='purchases') renderPurchases();
  else if(name==='expenses') renderExpenses();
  else if(name==='banks') renderBankManagement();
  else if(name==='stock') renderStock();
  else if(name==='events') renderEvents();
  else if(name==='users' || name==='roles') renderSettings();
}
function currentPagedParams(name){
  if(name==='customers') return {search:qs('#customerSearch')?.value?.trim()||''};
  if(name==='invoices') return {search:qs('#invoiceSearch')?.value?.trim()||''};
  if(name==='suppliers') return {search:qs('#supplierSearch')?.value?.trim()||''};
  if(name==='purchases') return {search:qs('#purchaseSearch')?.value?.trim()||''};
  if(name==='events') return {search:qs('#eventSearch')?.value?.trim()||''};
  if(name==='expenses') return {
    search:qs('#expenseSearch')?.value?.trim()||'', date_from:qs('#expenseDateFrom')?.value||'', date_to:qs('#expenseDateTo')?.value||'',
    category:qs('#expenseCategoryFilter')?.value||'', payment_method:qs('#expensePaymentFilter')?.value||'', status:qs('#expenseStatusFilter')?.value||''
  };
  if(name==='banks') return {search:qs('#bankSearch')?.value?.trim()||'', status:qs('#bankStatusFilter')?.value||''};
  if(name==='stock') {
    const status=qs('#stockStatusFilter')?.value||'';
    return { search:qs('#stockSearch')?.value?.trim()||'', category:qs('#stockCategoryFilter')?.value||'', brand:qs('#stockBrandFilter')?.value||'',
      status:(status==='Low Stock'||status==='Out of Stock')?'':status, low_stock_only:status==='Low Stock'?'true':'', out_of_stock_only:status==='Out of Stock'?'true':'' };
  }
  return {};
}
function appendUniqueRecords(current, incoming){
  const ids=new Set((current||[]).map(idOf).filter(Boolean));
  return [...(current||[]), ...(incoming||[]).filter(row=>{ const id=idOf(row); if(!id) return true; if(ids.has(id)) return false; ids.add(id); return true; })];
}
async function loadNextPagedList(name, reset=false){
  const cfg=PAGED_LIST_CONFIG[name]; if(!cfg) return;
  const pg=getPagedState(name); if(pg.loading || (!reset && !pg.hasMore)) return;
  const params=currentPagedParams(name); const queryKey=JSON.stringify(params);
  if(reset || pg.queryKey!==queryKey){
    pg.page=0; pg.hasMore=true; pg.queryKey=queryKey; state[cfg.key]=[]; fullDataLoaded[cfg.key]=false; renderPagedList(name);
  }
  pg.loading=true; renderPagedLoadState(name);
  try{
    const nextPage=pg.page+1;
    const query=new URLSearchParams({page:String(nextPage),limit:String(pg.limit)});
    if(name==='stock' && nextPage===1) query.set('includeSummary','1');
    Object.entries(params).forEach(([key,value])=>{ if(value!=='' && value!==null && value!==undefined) query.set(key,String(value)); });
    const response=name==='banks' ? await bankApi(`?${query.toString()}`) : await api(`${cfg.path}?${query.toString()}`);
    const parsed=parsePagedResponse(response);
    state[cfg.key]=pg.page===0 ? parsed.data : appendUniqueRecords(state[cfg.key],parsed.data);
    pg.page=nextPage;
    pg.hasMore=response?.hasMore !== undefined ? Boolean(response.hasMore) : parsed.data.length===pg.limit;
    if(name==='stock' && parsed.summary) state.stockSummary=parsed.summary;
    if(name==='events') writeLocalList(EVENTS_KEY,state.events);
    if(name==='users') writeLocalList(SETTINGS_USERS_KEY,state.settingUsers);
    if(name==='roles') writeLocalList(SETTINGS_ROLES_KEY,state.roles);
    renderPagedList(name);
  }catch(err){
    if(pg.page===0 && name==='events'){ state.events=readLocalList(EVENTS_KEY,[]).slice(0,LIST_PAGE_SIZE); pg.hasMore=false; renderEvents(); }
    else if(pg.page===0 && name==='users'){ state.settingUsers=readLocalList(SETTINGS_USERS_KEY,[]).slice(0,LIST_PAGE_SIZE); pg.hasMore=false; renderSettings(); }
    else if(pg.page===0 && name==='roles'){ state.roles=readLocalList(SETTINGS_ROLES_KEY,defaultRoles()).slice(0,LIST_PAGE_SIZE); pg.hasMore=false; renderSettings(); }
    else toast(err.message || 'List load failed','error');
  }finally{ pg.loading=false; renderPagedLoadState(name); }
}
function debouncePagedReload(name, delay=320){
  const pg=getPagedState(name); clearTimeout(pg.timer); pg.timer=setTimeout(()=>{ if(name==='expenses'){ state.expenseSummary=null; Promise.all([loadNextPagedList(name,true),loadExpenseSummary()]); } else loadNextPagedList(name,true); },delay);
}
function activePagedLists(){
  if(page==='customers') return ['customers']; if(page==='invoices') return ['invoices']; if(page==='suppliers') return ['suppliers'];
  if(page==='purchases') return ['purchases']; if(page==='expenses') return ['expenses']; if(page==='bank-management') return ['banks']; if(page==='stock') return ['stock'];
  if(page==='events') return ['events']; if(page==='settings') return ['users','roles']; return [];
}
function bindPagedInfiniteScroll(){
  if(pagedInfiniteScrollBound) return; pagedInfiniteScrollBound=true;
  window.addEventListener('scroll',()=>{
    if(window.innerHeight+window.scrollY < document.body.offsetHeight-420) return;
    activePagedLists().forEach(name=>{ const pg=getPagedState(name); if(!pg.loading&&pg.hasMore) loadNextPagedList(name); });
    if(page==='reports' && !reportPager.loading && reportPager.hasMore) loadNextReportPage();
  },{passive:true});
}
async function ensureFullList(key,path){
  if(fullDataLoaded[key] && Array.isArray(fullDataCache[key])) return fullDataCache[key];
  const response=await api(path); fullDataCache[key]=unwrapResponse(response)||[]; fullDataLoaded[key]=true; return fullDataCache[key];
}
async function ensureCustomersLoaded(){ return ensureFullList('customers','/customers'); }
async function ensureSuppliersLoaded(){ return ensureFullList('suppliers','/suppliers'); }
async function ensurePurchasesLoaded(){ return ensureFullList('purchases','/purchases'); }
async function ensureMistrisLoaded(){ return ensureFullList('mistris','/mistris?all=1'); }
async function loadCustomerSummary(){ try{ state.customerSummary=(await api('/customers/summary'))?.data||null; }catch(e){ state.customerSummary=null; } renderCustomerPageTotals(); }
async function loadSupplierSummary(){ try{ state.supplierSummary=(await api('/suppliers/summary'))?.data||null; }catch(e){ state.supplierSummary=null; } renderSuppliers(); }
async function loadPurchaseSummary(){ try{ state.purchaseSummary=(await api('/purchases/summary'))?.data||null; }catch(e){ state.purchaseSummary=null; } renderPurchasePageTotals(); }
async function loadExpenseSummary(){
  try{ const q=new URLSearchParams(); Object.entries(currentPagedParams('expenses')).forEach(([k,v])=>{if(v)q.set(k,v)}); state.expenseSummary=(await api(`/expenses/summary?${q.toString()}`))?.data||null; }
  catch(e){ state.expenseSummary=null; }
  renderExpenseSummaryCards();
}
async function loadEventSummary(){ try{ state.eventSummary=(await api('/events/summary'))?.data||null; }catch(e){ state.eventSummary=null; } renderEvents(); }

async function loadMistriSupportData(){
  // Keep Mistri page fast. Heavy customer/invoice/supplier/purchase data is loaded lazily only when needed.
  return true;
}
async function ensureInvoicesLoaded(){
  try{ return await ensureFullList('invoices','/invoices'); }
  catch(e){ console.warn('Invoice memo list lazy load skipped:',e.message); return fullDataCache.invoices||state.invoices||[]; }
}

function pagedMistriListFromResponse(response){
  const list = Array.isArray(response) ? response : (response?.data || response?.mistris || response?.results || []);
  const pagination = response?.pagination || response?.meta || {};
  return {
    list: Array.isArray(list) ? list : [],
    total: n(response?.total ?? pagination.total),
    hasMore: Boolean(response?.hasMore ?? pagination.hasMore ?? false)
  };
}
async function loadMistriPage({reset=false}={}){
  if(mistriPager.loading) return;
  if(!reset && !mistriPager.hasMore) return;
  const searchInput = qs('#mistriSearch');
  const search = (searchInput ? searchInput.value : mistriPager.search || '').trim();
  if(reset){
    mistriPager.page = 0;
    mistriPager.hasMore = true;
    mistriPager.search = search;
    mistriPager.total = 0;
    state.mistris = [];
    renderMistris();
  }
  mistriPager.loading = true;
  renderMistriLoadState();
  try{
    const nextPage = mistriPager.page + 1;
    const params = new URLSearchParams({page:String(nextPage), limit:String(mistriPager.limit)});
    if(search) params.set('search', search);
    const response = await api(`/mistris?${params.toString()}`);
    const parsed = pagedMistriListFromResponse(response);
    const incoming = parsed.list;
    const oldIds = new Set(state.mistris.map(idOf));
    state.mistris = reset ? incoming : [...state.mistris, ...incoming.filter(m => !oldIds.has(idOf(m)))];
    mistriPager.page = nextPage;
    mistriPager.total = parsed.total || state.mistris.length;
    mistriPager.hasMore = parsed.hasMore !== undefined ? Boolean(parsed.hasMore) : incoming.length === mistriPager.limit;
    syncMistriImageCacheFromServer();
    renderMistris();
  }catch(err){
    toast(err.message || 'Mistri list load failed', 'error');
  }finally{
    mistriPager.loading = false;
    renderMistriLoadState();
  }
}
function renderMistriLoadState(){
  const el = qs('#mistriLoadMoreBox');
  if(!el) return;
  if(mistriPager.loading){
    el.innerHTML = '<div class="text-center py-3 text-muted fw-bold"><span class="spinner-border spinner-border-sm me-2"></span>Loading 20 mistris...</div>';
  }else if(mistriPager.hasMore){
    el.innerHTML = '<div class="text-center py-3"><button type="button" class="btn btn-outline-primary" onclick="loadMoreMistris()"><i class="bi bi-arrow-down-circle"></i> Load 20 More</button><div class="small text-muted mt-2">Scroll down to load next 20.</div></div>';
  }else{
    el.innerHTML = state.mistris.length ? '<div class="text-center py-3 text-muted fw-bold">All loaded</div>' : '';
  }
}
function bindMistriInfiniteScroll(){
  if(mistriPager.scrollBound) return;
  mistriPager.scrollBound = true;
  window.addEventListener('scroll', () => {
    if(page !== 'mistris') return;
    if(mistriPager.loading || !mistriPager.hasMore) return;
    const nearBottom = window.innerHeight + window.scrollY >= document.body.offsetHeight - 420;
    if(nearBottom) loadMistriPage();
  }, {passive:true});
}
function loadMoreMistris(){
  return loadMistriPage();
}
async function refreshCurrentBusinessPage(){
  const keyByPage={customers:'customers',invoices:'invoices',suppliers:'suppliers',purchases:'purchases',expenses:'expenses',stock:'products'};
  const cacheKey=keyByPage[page]; if(cacheKey){ delete fullDataCache[cacheKey]; fullDataLoaded[cacheKey]=false; }
  if(page==='customers'){ await Promise.all([loadNextPagedList('customers',true),loadCustomerSummary()]); return; }
  if(page==='invoices'){ await loadNextPagedList('invoices',true); return; }
  if(page==='suppliers'){ await Promise.all([loadNextPagedList('suppliers',true),loadSupplierSummary()]); return; }
  if(page==='purchases'){ await Promise.all([loadNextPagedList('purchases',true),loadPurchaseSummary()]); return; }
  if(page==='expenses'){ await Promise.all([loadNextPagedList('expenses',true),loadExpenseSummary()]); return; }
  if(page==='stock'){ await loadNextPagedList('stock',true); return; }
  await loadAll();
}
async function safeAfterBusinessSave(printFn){
  try{
    await refreshCurrentBusinessPage();
  }catch(err){
    console.warn('Business page refresh skipped:', err);
  }
  if(typeof printFn === 'function'){
    setTimeout(()=>{
      try{ printFn(); }catch(err){ console.warn('Print skipped:', err); }
    }, 150);
  }
}
function currentCmsUser(){
  try{ return JSON.parse(localStorage.getItem('cms_user') || '{}'); }catch(e){ return {}; }
}

const ALL_PERMISSION_KEYS = [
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
const PERMISSION_GROUPS = [
  {title:'Dashboard', icon:'bi-speedometer2', permissions:[['dashboard.view','View Dashboard']]},
  {title:'Sales', icon:'bi-receipt-cutoff', permissions:[['sales.view','View'],['sales.create','Add'],['sales.edit','Edit'],['sales.delete','Delete'],['sales.print','Print'],['sales.buy_rate.view','View Buy Rate'],['sales_returns.view','Sales Return View'],['sales_returns.create','Sales Return Create'],['sales_returns.cancel','Sales Return Cancel'],['sales_returns.print','Sales Return Print']]},
  {title:'Purchase', icon:'bi-box-seam', permissions:[['purchase.view','View'],['purchase.create','Add'],['purchase.edit','Edit'],['purchase.delete','Delete'],['purchase.print','Print']]},
  {title:'Expense', icon:'bi-wallet2', permissions:[['expense.view','View'],['expense.create','Add'],['expense.edit','Edit'],['expense.delete','Delete'],['expense.print','Print']]},
  {title:'Customers', icon:'bi-people-fill', permissions:[['customer.view','View'],['customer.create','Add'],['customer.edit','Edit'],['customer.delete','Delete'],['customer.print','Print']]},
  {title:'Suppliers', icon:'bi-truck', permissions:[['supplier.view','View'],['supplier.create','Add'],['supplier.edit','Edit'],['supplier.delete','Delete'],['supplier.print','Print']]},
  {title:'Mistri', icon:'bi-person-gear', permissions:[['mistri.view','View'],['mistri.create','Add'],['mistri.edit','Edit'],['mistri.delete','Delete'],['mistri.print','Print']]},
  {title:'Stock', icon:'bi-boxes', permissions:[['stock.view','View'],['stock.create','Add'],['stock.edit','Edit'],['stock.delete','Delete'],['stock.adjust','Adjust Stock'],['stock.movement.view','Movement History'],['stock.print','Print Barcode'],['stock.export','Export'],['stock.buy_rate.view','View Buy Rate'],['stock.category.view','Category View'],['stock.category.create','Category Add'],['stock.category.edit','Category Edit'],['stock.category.delete','Category Delete'],['stock.size.view','Size View'],['stock.size.create','Size Add'],['stock.size.edit','Size Edit'],['stock.size.delete','Size Delete']]},
  {title:'Payment', icon:'bi-cash-coin', permissions:[['payment.view','View'],['payment.create','Add'],['payment.edit','Edit'],['payment.delete','Delete'],['payment.print','Print']]},
  {title:'Bank Management', icon:'bi-bank', permissions:[['bank.view','View'],['bank.create','Add Account / Transaction'],['bank.edit','Edit'],['bank.delete','Delete'],['bank.print','Print Statement']]},
  {title:'Mobile Banking', icon:'bi-phone', permissions:[['mobile_banking.view','View'],['mobile_banking.create','Add Account / Transaction'],['mobile_banking.edit','Edit'],['mobile_banking.delete','Delete'],['mobile_banking.print','Print Statement']]},
  { title:'Loan', icon:'bi-cash-coin', permissions:[['loans.view','View'],['loans.create','Create'],['loans.edit','Edit'],['loans.payment','Payment'],['loans.cancel','Cancel'],['loans.print','Statement / Print'],['reports.loans.view','Loan Report']] },
  {title:'Reward Tokens', icon:'bi-award', permissions:[['reward_tokens.view','View Tokens'],['reward_tokens.create','Add Token'],['reward_tokens.edit','Edit Token'],['reward_tokens.delete','Delete Token'],['reward_tokens.claim','Claim Token'],['reward_tokens.redeem','Redeem Token'],['reward_tokens.cancel','Cancel Token'],['reward_tokens.manage_companies','Manage Companies'],['reward_tokens.print','Print Statement']]},
  {title:'HR Management', icon:'bi-person-vcard', permissions:[['hr.view','View'],['hr.create','Add Employee / HR Record'],['hr.edit','Edit'],['hr.delete','Delete'],['hr.print','Print']]},
  {title:'Reports', icon:'bi-graph-up-arrow', permissions:[['reports.view','View'],['reports.sales.view','Sales Report'],['reports.purchase.view','Purchase Report'],['reports.expense.view','Expense Report'],['reports.profit_loss.view','Profit/Loss Report'],['reports.customer_due.view','Customer Due Report'],['reports.supplier_due.view','Supplier Due Report'],['reports.stock.view','Stock Report'],['reports.payment.view','Payment Report'],['reports.daily_summary.view','Daily Summary'],['reports.print','Print'],['reports.export','Export']]},
  {title:'Barcode Scanner', icon:'bi-upc-scan', permissions:[['barcode.view','View'],['barcode.scan','Scan'],['barcode.open_result','Open Result'],['barcode.print','Print Barcode']]},
  {title:'Users', icon:'bi-person-plus', permissions:[['users.view','View'],['users.create','Add'],['users.edit','Edit'],['users.delete','Delete']]},
  {title:'Roles', icon:'bi-shield-lock', permissions:[['roles.view','View'],['roles.create','Add'],['roles.edit','Edit'],['roles.delete','Delete'],['roles.permission_manage','Manage Permission']]},
  {title:'Settings', icon:'bi-sliders', permissions:[['settings.view','View'],['settings.edit','Edit']]}
];
const LEGACY_PERMISSION_MAP = {view_expense:'expense.view', add_expense:'expense.create', edit_expense:'expense.edit', delete_expense:'expense.delete', print_expense_report:'expense.print', view_reports:'reports.view', print_reports:'reports.print', export_reports:'reports.export', view_profit_loss_report:'reports.profit_loss.view'};
const NAV_PERMISSION_MAP = {dashboard:'dashboard.view', customers:'customer.view', invoices:'sales.view', suppliers:'supplier.view', purchases:'purchase.view', stock:'stock.view', expenses:'expense.view', 'bank-management':'bank.view', 'mobile-banking':'mobile_banking.view', loans:'loans.view', 'reward-tokens':'reward_tokens.view', 'hr-management':'hr.view', reports:'reports.view', events:'settings.view', mistris:'mistri.view', settings:'settings.view'};
const PAGE_PERMISSION_MAP = {...NAV_PERMISSION_MAP, 'mistri-dashboard':'mistri.view'};
function isAdminUser(user=currentCmsUser()){
  return !!user.isAdmin || ['admin','main admin','super admin','administrator'].includes(lower(user.role));
}
function userPermissions(user=currentCmsUser()){ if(isAdminUser(user)) return ALL_PERMISSION_KEYS; const raw = Array.isArray(user.permissions) ? user.permissions : []; const out=[]; raw.forEach(p=>{ if(!p) return; out.push(p); if(LEGACY_PERMISSION_MAP[p]) out.push(LEGACY_PERMISSION_MAP[p]); }); return Array.from(new Set(out)); }
function hasPerm(permission, user=currentCmsUser()){ if(!permission) return true; if(isAdminUser(user)) return true; return userPermissions(user).includes(permission); }
function hasAnyPerm(perms, user=currentCmsUser()){ return (perms || []).some(p => hasPerm(p, user)); }
function canViewBuyRate(user=currentCmsUser()){ return isAdminUser(user) || hasPerm('sales.buy_rate.view', user) || hasPerm('stock.buy_rate.view', user); }
function noPermissionHtml(){ return `<section class="page-content"><div class="no-permission-card"><i class="bi bi-shield-lock"></i><h2>You do not have permission to access this page.</h2><p>Please contact Main Admin to enable this module for your role.</p><a class="btn btn-primary" href="dashboard.html">Back to Dashboard</a></div></section>`; }
function blockUnauthorizedPage(){ const need = PAGE_PERMISSION_MAP[page]; if(page && page !== 'login' && !isMistriCmsUser() && need && !hasPerm(need)){ const main = qs('.content-area'); if(main) main.innerHTML = noPermissionHtml(); window.__permissionBlocked = true; return true; } window.__permissionBlocked = false; return false; }
function permissionForHref(href=''){
  const clean = String(href || '').split('?')[0];
  if(clean.endsWith('dashboard.html')) return 'dashboard.view';
  if(clean.endsWith('customers.html')) return 'customer.view';
  if(clean.endsWith('invoices.html')) return 'sales.view';
  if(clean.endsWith('suppliers.html')) return 'supplier.view';
  if(clean.endsWith('purchases.html')) return 'purchase.view';
  if(clean.endsWith('expenses.html')) return 'expense.view';
  if(clean.endsWith('bank-management.html')) return 'bank.view';
  if(clean.endsWith('mobile-banking.html')) return 'mobile_banking.view';
  if(clean.endsWith('loans.html')) return 'loans.view';
  if(clean.endsWith('reward-tokens.html')) return 'reward_tokens.view';
  if(clean.endsWith('hr-management.html')) return 'hr.view';
  if(clean.endsWith('reports.html')) return 'reports.view';
  if(clean.endsWith('mistris.html')) return 'mistri.view';
  if(clean.endsWith('settings.html')) return 'settings.view';
  return '';
}
function protectAction(permission, fn){ return function(...args){ if(!hasPerm(permission)){ toast('You do not have permission to perform this action.', 'error'); return; } return fn.apply(this,args); }; }
function isMistriCmsUser(user=currentCmsUser()){
  return lower(user.role) === 'mistri' || lower(user.userType) === 'mistri' || !!user.mistriId;
}
function authGuard(){
  const user = currentCmsUser();
  const hasSession = !!localStorage.getItem('cms_user') && !!localStorage.getItem('cms_token');
  if(page !== 'login' && !hasSession){ window.location.replace('index.html'); return false; }
  if(page !== 'login' && isMistriCmsUser(user) && page !== 'mistri-dashboard'){
    window.location.replace('mistri-dashboard.html');
    return false;
  }
  if(page !== 'login' && !isMistriCmsUser(user) && page === 'mistri-dashboard'){
    window.location.replace('dashboard.html');
    return false;
  }
  return true;
}
function initLayout(){
  const active = qs(`[data-nav="${page}"]`); if(active) active.classList.add('active');
  const user = currentCmsUser();
  if(qs('#currentUserName')) qs('#currentUserName').textContent = user.name || 'User';
  const titleMap = {dashboard:'Management Portal', customers:'Clients', invoices:'Invoice History', suppliers:'Suppliers', purchases:'Purchase History', expenses:'Expense', 'bank-management':'Bank Management', 'mobile-banking':'Mobile Banking', loans:'Loan Management', 'reward-tokens':'Reward Tokens', 'hr-management':'HR Management', events:'Event', stock:'Stock Management', mistris:'Mistri Directory', 'mistri-dashboard':'Mistri Dashboard', reports:'Reports', settings:'Settings'};
  if(qs('#topbarTitle')) qs('#topbarTitle').textContent = titleMap[page] || 'Management Portal';
  setupSidebarControls();
  applyPermissionVisibility();
  if(blockUnauthorizedPage()) return;
  qsa('#logoutBtn, #userChip').forEach(btn => btn.addEventListener('click', () => {
    if(confirm('Confirm session termination?')){ localStorage.removeItem('cms_user'); localStorage.removeItem('cms_token'); window.location.href='index.html'; }
  }));
  qsa('.settings-top-btn').forEach(btn => btn.addEventListener('click', () => { if(hasPerm('settings.view')) window.location.href = 'settings.html'; else toast('You do not have permission to access settings.', 'error'); }));
}

function setupSidebarControls(){
  const shell = qs('.app-shell');
  const sidebar = qs('.sidebar');
  const topbar = qs('.topbar');
  if(!shell || !sidebar) return;
  let mode = localStorage.getItem('sidebarMode') || (window.innerWidth < 768 ? 'hidden' : 'full');
  if(!['full','mini','hidden'].includes(mode)) mode = 'full';
  const overlay = document.createElement('div');
  overlay.className = 'sidebar-mobile-overlay';
  overlay.addEventListener('click', () => setSidebarMode('hidden'));
  document.body.appendChild(overlay);
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.id = 'sidebarModeToggle';
  toggle.className = 'sidebar-toggle-btn';
  toggle.innerHTML = '<i class="bi bi-layout-sidebar-inset"></i>';
  toggle.title = 'Toggle sidebar';
  const restore = document.createElement('button');
  restore.type = 'button';
  restore.id = 'sidebarRestoreBtn';
  restore.className = 'sidebar-restore-btn';
  restore.innerHTML = '<i class="bi bi-list"></i>';
  restore.title = 'Show menu';
  sidebar.prepend(toggle);
  document.body.appendChild(restore);
  if(topbar){
    const mobileBtn = document.createElement('button');
    mobileBtn.type = 'button';
    mobileBtn.className = 'circle-icon mobile-sidebar-open';
    mobileBtn.innerHTML = '<i class="bi bi-list"></i>';
    mobileBtn.addEventListener('click', () => setSidebarMode('full'));
    topbar.prepend(mobileBtn);
  }
  function setSidebarMode(next){
    mode = next;
    localStorage.setItem('sidebarMode', mode);
    shell.classList.toggle('sidebar-mini', mode === 'mini');
    shell.classList.toggle('sidebar-hidden', mode === 'hidden');
    document.body.classList.toggle('sidebar-drawer-open', window.innerWidth < 768 && mode !== 'hidden');
    restore.style.display = mode === 'hidden' ? 'inline-flex' : 'none';
    toggle.innerHTML = mode === 'full' ? '<i class="bi bi-chevron-left"></i>' : (mode === 'mini' ? '<i class="bi bi-x-lg"></i>' : '<i class="bi bi-list"></i>');
  }
  toggle.addEventListener('click', () => setSidebarMode(mode === 'full' ? 'mini' : (mode === 'mini' ? 'hidden' : 'full')));
  restore.addEventListener('click', () => setSidebarMode('full'));
  qsa('.sidebar-nav a').forEach(a => { const label = a.querySelector('span')?.textContent || a.textContent.trim(); a.setAttribute('title', label); });
  setSidebarMode(mode);
}

function applyPermissionVisibility(){
  if(isMistriCmsUser()) return;
  qsa('.sidebar-nav a').forEach(a => {
    const nav = a.dataset.nav;
    const perm = NAV_PERMISSION_MAP[nav] || permissionForHref(a.getAttribute('href'));
    if(perm && !hasPerm(perm)) a.remove();
  });
  qsa('a[href]').forEach(a => {
    const perm = permissionForHref(a.getAttribute('href'));
    if(perm && !hasPerm(perm) && !a.closest('.sidebar-nav')) a.style.display = 'none';
  });
  const selectorMap = [
    ['#newInvoiceBtn, [data-open-invoice="true"]','sales.create'],
    ['#newPurchaseBtn, [data-open-purchase="true"]','purchase.create'],
    ['#newExpenseBtn','expense.create'],
    ['#newBankAccountBtn','bank.create'],
    ['#newMobileBankAccountBtn,#newMobileBankTransactionBtn','mobile_banking.create'],
    ['#newEmployeeBtn,#newHrRecordBtn','hr.create'],
    ['#newProductBtn','stock.create'],
    ['#printStockReportBtn','stock.print'],
    ['#exportStockExcelBtn','stock.export'],
    ['#printExpenseReportBtn','expense.print'],
    ['#newCustomerBtn','customer.create'],
    ['#customerStatementBtn','customer.print'],
    ['#newSupplierBtn','supplier.create'],
    ['#supplierStatementBtn','supplier.print'],
    ['#newMistriBtn','mistri.create'],
    ['#printReportBtn','reports.print'],
    ['#exportPdfBtn,#exportExcelBtn','reports.export'],
    ['#newSettingUserBtn','users.create'],
    ['#newRoleBtn','roles.create']
  ];
  selectorMap.forEach(([sel,perm]) => qsa(sel).forEach(el => { if(!hasPerm(perm)) el.style.display = 'none'; }));
  qsa('[data-permission]').forEach(el => { if(!hasPerm(el.dataset.permission)) el.style.display = 'none'; });
  qsa('#dashboardScannerTopCard, .scanner-dashboard-card').forEach(el => { if(!hasPerm('barcode.view')) el.style.display = 'none'; });
}

function openModal(title, html, opts={}){
  const content = qs('#mainModalContent');
  content.innerHTML = `<div class="modal-header"><h5 class="modal-title">${title}</h5><button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button></div><div class="modal-body">${html}</div>`;
  const modal = bootstrap.Modal.getOrCreateInstance(qs('#mainModal'));
  modal.show();
  if(opts.onShow) opts.onShow(content, modal);
}
function closeModal(){ const m = bootstrap.Modal.getInstance(qs('#mainModal')); if(m) m.hide(); }

function invoiceTotals(items, discount, paid, previousDue){
  const subtotal = items.reduce((sum, item) => sum + (parseQty(item.qty) * n(item.price)), 0.0);
  const total = clamp0(subtotal - n(discount));
  const totalPayable = total + n(previousDue);
  const remainingDue = totalPayable - n(paid);
  return {subtotal, total, totalPayable, remainingDue};
}
function purchaseTotals(items, discount, paid, previousDue, labourCost, transportCost){
  const subtotal = items.reduce((sum, item) => sum + (parseQty(item.qty) * n(item.price)), 0.0);
  const total = clamp0(subtotal - n(discount) + n(labourCost) + n(transportCost));
  const totalPayable = total + n(previousDue);
  const remainingDue = totalPayable - n(paid);
  return {subtotal, total, totalPayable, remainingDue};
}
function customerCurrentDue(customer){
  if(customer && customer.balance !== undefined && customer.balance !== null) return n(customer.balance);
  const invs = (fullDataCache.invoices||state.invoices||[]).filter(inv => sameName(inv.customer, customer.name));
  const totalInvoiceAmount = invs.reduce((s, inv) => s + n(inv.amount), 0.0);
  const totalPaidOnInvoices = invs.reduce((s, inv) => s + n(inv.paid), 0.0);
  return (totalInvoiceAmount + n(customer.openingBalance)) - totalPaidOnInvoices;
}
function supplierCurrentDue(supplier){
  if(supplier && supplier.balance !== undefined && supplier.balance !== null) return n(supplier.balance);
  const purs = (fullDataCache.purchases||state.purchases||[]).filter(pur => sameName(pur.supplier, supplier.name));
  const purchaseBill = purs.reduce((s, pur) => s + n(pur.amount), 0.0);
  const paid = purs.reduce((s, pur) => s + n(pur.paid), 0.0);
  return (purchaseBill + n(supplier.openingBalance)) - paid;
}
function calcPreviousDueForCustomer(customerName, editingId=''){
  if(!customerName) return 0.0;
  const customer = state.customers.find(c => sameName(c.name, customerName)) || {openingBalance:0};
  let totalBill = 0.0, totalPaid = 0.0;
  state.invoices.forEach(inv => {
    if(editingId && idOf(inv) === editingId) return;
    if(sameName(inv.customer, customerName)){ totalBill += n(inv.amount); totalPaid += n(inv.paid); }
  });
  return (totalBill + n(customer.openingBalance)) - totalPaid;
}
function calcPreviousDueForSupplier(supplierName, editingId=''){
  if(!supplierName) return 0.0;
  const supplier = state.suppliers.find(s => sameName(s.name, supplierName)) || {openingBalance:0};
  let totalBill = 0.0, totalPaid = 0.0;
  state.purchases.forEach(pur => {
    if(editingId && idOf(pur) === editingId) return;
    if(sameName(pur.supplier, supplierName)){ totalBill += n(pur.amount); totalPaid += n(pur.paid); }
  });
  return (totalBill + n(supplier.openingBalance)) - totalPaid;
}

function initLogin(){
  const form = qs('#loginForm');
  const toggle = qs('#togglePassword');
  if(toggle) toggle.onclick = () => { const input = qs('#loginPassword'); input.type = input.type === 'password' ? 'text' : 'password'; toggle.innerHTML = input.type === 'password' ? '<i class="bi bi-eye-slash"></i>' : '<i class="bi bi-eye"></i>'; };
  const mistriModeBtn = qs('#mistriLoginModeBtn');
  const loginInput = qs('#loginEmail');
  const passInput = qs('#loginPassword');
  const firstLabel = qs('.field-label', form);
  if(mistriModeBtn && loginInput){
    mistriModeBtn.onclick = () => {
      form.dataset.loginMode = 'mistri';
      loginInput.type = 'text';
      loginInput.placeholder = 'Mistri phone number / user ID';
      loginInput.setAttribute('autocomplete', 'username');
      if(firstLabel) firstLabel.textContent = 'MISTRI USER ID / PHONE';
      if(passInput) passInput.placeholder = 'First 5 phone digits + first 2 name letters';
      mistriModeBtn.classList.add('active');
      const msg = qs('#loginMessage');
      if(msg) msg.innerHTML = '<span class="mistri-login-hint">Use phone number as user ID. Password example: 01712ra</span>';
      loginInput.focus();
    };
  }
  form?.addEventListener('submit', async e => {
    e.preventDefault();
    const email = qs('#loginEmail').value.trim();
    const password = qs('#loginPassword').value.trim();
    const msg = qs('#loginMessage');
    if(!email || !password){ msg.textContent = 'Please enter your credentials'; return; }
    const btn = form.querySelector('.btn-login'); btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';

    try{
      const isMistriMode = form.dataset.loginMode === 'mistri';
      const loginPayload = isMistriMode ? {phone: email, username: email, email, password} : {email, password};
      let response;
      try{
        response = await api(isMistriMode ? '/auth/mistri-login' : '/auth/login', {method:'POST', body: JSON.stringify(loginPayload)});
      }catch(primaryLoginErr){
        if(!isMistriMode) throw primaryLoginErr;
        response = await api('/auth/login', {method:'POST', body: JSON.stringify(loginPayload)});
      }
      const data = response.data || response;
      const user = data.user;
      const token = data.token || '';
      if(!user) throw new Error('Invalid response format from server');
      const loginUser = {name:user.name || 'User', email:user.email || email, phone:user.phone || '', role:user.role || 'User', userType:user.userType || 'staff', mistriId:user.mistriId || '', permissions:Array.isArray(user.permissions)?user.permissions:[], isAdmin:!!user.isAdmin};
      localStorage.setItem('cms_user', JSON.stringify(loginUser));
      localStorage.setItem('cms_token', token);
      if((lower(user.role) === 'mistri' || lower(user.userType) === 'mistri' || !!user.mistriId) && data.profile){
        try{ localStorage.setItem('cms_mistri_profile_cache', JSON.stringify(data.profile)); }catch(e){}
      }
      msg.textContent = 'Login Successful';
      const mistriLogin = lower(user.role) === 'mistri' || lower(user.userType) === 'mistri' || !!user.mistriId;
      window.location.href = mistriLogin ? 'mistri-dashboard.html' : 'dashboard.html';
      return;
    }catch(serverErr){
      msg.textContent = String(serverErr.message || 'Login failed').replace('Exception: ', '');
    }
    finally{ btn.disabled=false; btn.innerHTML='<span>SIGN IN</span>'; }
  });
}


// Retained date helper: also used by the frozen Bank transaction form.
function dashboardDateKey(value){
  const d = value ? new Date(value) : new Date();
  if(Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
let dashboardScannerDataPromise = null;
const dashboardScannerLoadedKeys = new Set();
async function ensureDashboardScannerData(force=false){
  const permittedKeys = [
    ['customers','customer.view'],['invoices','sales.view'],['suppliers','supplier.view'],['purchases','purchase.view'],
    ['expenses','expense.view'],['products','stock.view'],['mistris','mistri.view'],['events','settings.view']
  ].filter(([,permission])=>hasPerm(permission)).map(([key])=>key);
  if(!force && permittedKeys.length && permittedKeys.every(key=>dashboardScannerLoadedKeys.has(key))) return true;
  if(dashboardScannerDataPromise && !force) return dashboardScannerDataPromise;
  dashboardScannerDataPromise = (async()=>{
    const requests = [
      ['customers','/customers','customer.view'],
      ['invoices','/invoices','sales.view'],
      ['suppliers','/suppliers','supplier.view'],
      ['purchases','/purchases','purchase.view'],
      ['expenses','/expenses','expense.view'],
      ['products','/stock/products','stock.view'],
      ['mistris','/mistris','mistri.view'],
      ['events','/events','settings.view']
    ].filter(([, , permission])=>hasPerm(permission));
    const settled = await Promise.allSettled(requests.map(([,path])=>api(path)));
    let successCount = 0;
    settled.forEach((result,index)=>{
      if(result.status !== 'fulfilled') return;
      const key = requests[index][0];
      const rows = unwrapResponse(result.value);
      if(Array.isArray(rows)){
        state[key] = rows;
        fullDataCache[key] = rows;
        successCount += 1;
        dashboardScannerLoadedKeys.add(key);
      }
    });
    return successCount > 0 || permittedKeys.every(key=>dashboardScannerLoadedKeys.has(key));
  })().catch(err=>{
    console.warn('Scanner data lazy load skipped:', err.message);
    return false;
  }).finally(()=>{ dashboardScannerDataPromise = null; });
  return dashboardScannerDataPromise;
}


let dashboardScannerStream = null;
let dashboardScannerTimer = null;
let dashboardBarcodeDetector = null;
let dashboardScannerCanvas = null;
let dashboardScannerBusy = false;
let dashboardScannerLastValue = '';
let dashboardScannerLastTime = 0;
let dashboardJsQrPromise = null;
let scannerAudioCtx = null;
function unlockScannerBeep(){
  try{
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if(!AudioCtx) return;
    scannerAudioCtx = scannerAudioCtx || new AudioCtx();
    if(scannerAudioCtx.state === 'suspended') scannerAudioCtx.resume().catch(()=>{});
  }catch(e){}
}
function playScannerConfirmBeep(){
  try{
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if(!AudioCtx) return;
    scannerAudioCtx = scannerAudioCtx || new AudioCtx();
    const ctx = scannerAudioCtx;
    if(ctx.state === 'suspended') ctx.resume().catch(()=>{});
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.18);
    if(navigator.vibrate) navigator.vibrate(80);
  }catch(e){}
}

const SCAN_FORMATS = ['qr_code','code_128','code_39','code_93','ean_13','ean_8','upc_a','upc_e','itf','codabar','data_matrix'];

function dashboardScanStatus(message, type='info'){
  const el = qs('#scannerStatus');
  if(el){ el.className = `scanner-status mt-3 ${type}`; el.textContent = message; }
}
function cleanScanValue(v){
  try{ return decodeURIComponent(String(v || '').trim()); }catch(e){ return String(v || '').trim(); }
}
function normalizeScanCode(v){
  return lower(cleanScanValue(v).replace(/\s+/g,'').replace(/[^a-zA-Z0-9_-]/g,''));
}
function scanTokens(v){
  const raw = cleanScanValue(v);
  const parts = new Set([raw]);
  raw.split(/[\s|,;]+/).forEach(x=>x && parts.add(x));
  raw.split(/[/?#&=]+/).forEach(x=>x && parts.add(x));
  const lastSlash = raw.split('/').filter(Boolean).pop();
  if(lastSlash) parts.add(lastSlash);
  try{
    const url = new URL(raw, window.location.origin);
    url.searchParams.forEach(val => { if(val) parts.add(val); });
  }catch(e){}
  return Array.from(parts).map(normalizeScanCode).filter(Boolean);
}
function recordScanCodes(prefix, record={}){
  const id = String(idOf(record) || '');
  const values = [
    recordBarcode(prefix, record),
    id,
    id ? `${prefix}-${id.slice(-14).toUpperCase()}` : '',
    id ? `${prefix}-${id.slice(-8).toUpperCase()}` : '',
    record.invoice_id, record.invoiceId, record.invoice_no, record.invoiceNo,
    record.purchase_id, record.purchaseId, record.purchase_no, record.purchaseNo,
    record.customer_id, record.customerId, record.supplier_id, record.supplierId,
    record.mistri_id, record.mistriId, record.event_id, record.eventId,
    record.expense_id, record.expenseId, record.payment_id, record.paymentId,
    record.product_id, record.productId, record.barcode, record.qr_code, record.code,
    record.phone
  ].filter(Boolean);
  if(prefix === 'INV' && typeof invoiceDisplayId === 'function') values.push(invoiceDisplayId(record));
  if(prefix === 'PRD' && typeof productBarcode === 'function') values.push(productBarcode(record), productCode(record));
  return [...new Set(values.map(normalizeScanCode).filter(Boolean))];
}
function scanMatchesRecord(code, prefix, record){
  const tokens = scanTokens(code);
  const possible = recordScanCodes(prefix, record);
  return tokens.some(t => possible.some(p => {
    if(!t || !p) return false;
    if(t === p) return true;
    if(p.length >= 8 && t.endsWith(p)) return true;
    if(t.length >= 8 && p.endsWith(t)) return true;
    return false;
  }));
}
function initBarcodeDetector(){
  if(!('BarcodeDetector' in window)) return null;
  try{ return new BarcodeDetector({formats:SCAN_FORMATS}); }catch(e){ try{return new BarcodeDetector();}catch(err){return null;} }
}
function loadJsQrFallback(){
  if(window.jsQR) return Promise.resolve(window.jsQR);
  if(dashboardJsQrPromise) return dashboardJsQrPromise;
  const sources = [
    'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js',
    'https://unpkg.com/jsqr@1.4.0/dist/jsQR.js'
  ];
  dashboardJsQrPromise = new Promise((resolve,reject)=>{
    let index = 0;
    let finished = false;
    const finishError = (message)=>{
      if(finished) return;
      finished = true;
      dashboardJsQrPromise = null;
      reject(new Error(message || 'QR fallback library could not load.'));
    };
    const tryNext = ()=>{
      if(window.jsQR){ finished=true; return resolve(window.jsQR); }
      if(index >= sources.length) return finishError('QR decoder could not load from available sources.');
      const old = document.getElementById('jsqrScannerFallbackScript');
      if(old) old.remove();
      const script = document.createElement('script');
      script.id = 'jsqrScannerFallbackScript';
      script.src = sources[index++];
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.onload = ()=> window.jsQR ? (finished=true,resolve(window.jsQR)) : tryNext();
      script.onerror = tryNext;
      document.head.appendChild(script);
    };
    tryNext();
    setTimeout(()=>{ if(!window.jsQR) finishError('QR decoder loading timed out.'); },15000);
  });
  return dashboardJsQrPromise;
}

function scannerCanvas(){
  if(!dashboardScannerCanvas){
    dashboardScannerCanvas = document.createElement('canvas');
    dashboardScannerCanvas.width = 640;
    dashboardScannerCanvas.height = 480;
  }
  return dashboardScannerCanvas;
}
async function detectFromCanvas(canvas){
  if(dashboardBarcodeDetector){
    try{
      const codes = await dashboardBarcodeDetector.detect(canvas);
      if(codes && codes.length) return codes[0].rawValue || codes[0].displayValue || '';
    }catch(e){}
  }
  if(window.jsQR){
    try{
      const ctx = canvas.getContext('2d', {willReadFrequently:true});
      const imageData = ctx.getImageData(0,0,canvas.width,canvas.height);
      const qr = window.jsQR(imageData.data, canvas.width, canvas.height, {inversionAttempts:'attemptBoth'});
      if(qr && qr.data) return qr.data;
    }catch(e){}
  }
  return '';
}
async function detectDashboardVideo(video){
  if(!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return '';
  if(dashboardBarcodeDetector){
    try{
      const codes = await dashboardBarcodeDetector.detect(video);
      if(codes && codes.length) return codes[0].rawValue || codes[0].displayValue || '';
    }catch(e){}
  }
  const canvas = scannerCanvas();
  const maxW = 720;
  const ratio = Math.min(1, maxW / video.videoWidth);
  canvas.width = Math.max(320, Math.floor(video.videoWidth * ratio));
  canvas.height = Math.max(240, Math.floor(video.videoHeight * ratio));
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  return detectFromCanvas(canvas);
}
async function setDashboardScanResult(code, source='Scan'){
  const value = cleanScanValue(code);
  if(!value) return;
  const normalized = normalizeScanCode(value);
  const now = Date.now();
  if(normalized && normalized === dashboardScannerLastValue && now - dashboardScannerLastTime < 2200) return;
  dashboardScannerLastValue = normalized;
  dashboardScannerLastTime = now;
  const input = qs('#scannerResultInput');
  if(input) input.value = value;
  dashboardScanStatus(`${source}: ${value}`, 'success');
  playScannerConfirmBeep();
  stopDashboardScanner(false);
  await ensureDashboardScannerData();
  showScannerMatch(value);
  dashboardScanStatus(`Scan complete: ${value}. Click View to open.`, 'success');
}
async function startDashboardScanner(){
  unlockScannerBeep();
  if(!hasPerm('barcode.scan')){ dashboardScanStatus('You do not have permission to scan.', 'error'); return; }
  const video = qs('#scannerVideo');
  const placeholder = qs('#scannerPlaceholder');
  const startBtn = qs('#startScannerBtn');
  if(!video){ dashboardScanStatus('Scanner video area is missing. Refresh the dashboard.', 'error'); return; }
  if(!window.isSecureContext){
    dashboardScanStatus('Camera requires HTTPS. Open the website using https:// and try again.', 'error');
    return;
  }
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
    dashboardScanStatus('This browser cannot access the camera. Use Chrome/Edge or scan from an image.', 'error');
    return;
  }
  if(startBtn){ startBtn.disabled=true; startBtn.innerHTML='<span class="spinner-border spinner-border-sm me-2"></span>Starting...'; }
  try{
    stopDashboardScanner(false);
    dashboardScanStatus('Requesting camera permission...', 'info');
    dashboardBarcodeDetector = dashboardBarcodeDetector || initBarcodeDetector();
    // Scanner record data loads in the background so it never delays opening the camera.
    ensureDashboardScannerData().catch(()=>{});
    // Local/native BarcodeDetector is preferred. jsQR is loaded as a QR fallback.
    const fallbackPromise = dashboardBarcodeDetector ? loadJsQrFallback().catch(()=>null) : loadJsQrFallback().catch(()=>null);
    let stream = null;
    try{
      stream = await navigator.mediaDevices.getUserMedia({
        video:{facingMode:{ideal:'environment'}, width:{ideal:1280}, height:{ideal:720}},
        audio:false
      });
    }catch(primaryError){
      // Desktop webcams and older phones can reject the environment constraint.
      stream = await navigator.mediaDevices.getUserMedia({video:true,audio:false});
    }
    dashboardScannerStream = stream;
    video.setAttribute('playsinline','true');
    video.setAttribute('muted','true');
    video.muted = true;
    video.autoplay = true;
    video.srcObject = stream;
    video.style.display = 'block';
    if(placeholder) placeholder.style.display = 'none';
    await new Promise(resolve=>{
      if(video.readyState >= 2) return resolve();
      const done=()=>resolve();
      video.addEventListener('loadedmetadata',done,{once:true});
      setTimeout(done,1800);
    });
    await video.play();
    await Promise.race([fallbackPromise, new Promise(resolve=>setTimeout(resolve,1200))]);
    if(!dashboardBarcodeDetector && !window.jsQR){
      dashboardScanStatus('Camera is open, but this browser has no QR decoder. Use Chrome/Edge or select a QR image.', 'error');
    }else{
      dashboardScanStatus('Camera started. Hold the QR/barcode steady inside the frame.', 'info');
    }
    dashboardScannerTimer = setInterval(async ()=>{
      if(dashboardScannerBusy || !dashboardScannerStream) return;
      dashboardScannerBusy = true;
      try{
        const code = await detectDashboardVideo(video);
        if(code) await setDashboardScanResult(code, 'Camera scan');
      }catch(e){
        console.warn('Scanner frame skipped:', e.message);
      }finally{
        dashboardScannerBusy = false;
      }
    }, 300);
  }catch(err){
    stopDashboardScanner(false);
    let msg = `Camera error: ${err?.message || err}`;
    if(err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') msg = 'Camera permission was denied. Allow camera access in browser settings and try again.';
    else if(err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') msg = 'No camera was found on this device.';
    else if(err?.name === 'NotReadableError' || err?.name === 'TrackStartError') msg = 'Camera is being used by another application. Close it and try again.';
    dashboardScanStatus(msg, 'error');
  }finally{
    if(startBtn){ startBtn.disabled=false; startBtn.innerHTML='<i class="bi bi-camera-video-fill"></i> Start Scan'; }
  }
}
function stopDashboardScanner(showMessage=true){
  if(dashboardScannerTimer){ clearInterval(dashboardScannerTimer); dashboardScannerTimer = null; }
  dashboardScannerBusy = false;
  if(dashboardScannerStream){ dashboardScannerStream.getTracks().forEach(t => t.stop()); dashboardScannerStream = null; }
  const video = qs('#scannerVideo');
  const placeholder = qs('#scannerPlaceholder');
  if(video){ try{video.pause();}catch(e){} video.srcObject = null; video.style.display = 'none'; }
  if(placeholder) placeholder.style.display = 'flex';
  if(showMessage) dashboardScanStatus('Scanner stopped.', 'info');
}
function imageElementFromFile(file){
  return new Promise((resolve, reject)=>{
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => resolve({image, cleanup:()=>URL.revokeObjectURL(objectUrl)});
    image.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('Selected image could not be opened.')); };
    image.src = objectUrl;
  });
}
async function scanDashboardImageFile(file){
  if(!file) return;
  let cleanup = ()=>{};
  try{
    dashboardScanStatus('Reading QR/barcode image...', 'info');
    await ensureDashboardScannerData();
    dashboardBarcodeDetector = dashboardBarcodeDetector || initBarcodeDetector();
    if(!dashboardBarcodeDetector && !window.jsQR) await loadJsQrFallback();
    let source = null;
    let width = 0;
    let height = 0;
    if(typeof createImageBitmap === 'function'){
      try{
        source = await createImageBitmap(file);
        width = source.width;
        height = source.height;
        cleanup = ()=>{ if(source?.close) source.close(); };
      }catch(e){}
    }
    if(!source){
      const loaded = await imageElementFromFile(file);
      source = loaded.image;
      width = source.naturalWidth || source.width;
      height = source.naturalHeight || source.height;
      cleanup = loaded.cleanup;
    }
    if(!width || !height) throw new Error('Selected image has invalid dimensions.');
    const maxDimension = 2048;
    const ratio = Math.min(1, maxDimension / Math.max(width, height));
    const canvas = scannerCanvas();
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    canvas.getContext('2d', {willReadFrequently:true}).drawImage(source, 0, 0, canvas.width, canvas.height);
    const code = await detectFromCanvas(canvas);
    if(code) await setDashboardScanResult(code, 'Image scan');
    else dashboardScanStatus('No barcode/QR found in selected image. Try a clearer image.', 'error');
  }catch(err){
    dashboardScanStatus(`Image scan failed: ${err.message}`, 'error');
  }finally{
    try{ cleanup(); }catch(e){}
  }
}
function findScannedRecord(code){
  const prd = (state.products || []).find(x => scanMatchesRecord(code, 'PRD', x)); if(prd) return {type:'Product', record:prd, action:()=>showProductView(idOf(prd))};
  const inv = state.invoices.find(x => scanMatchesRecord(code, 'INV', x)); if(inv) return {type:'Invoice', record:inv, action:()=>showScannedInvoice(inv)};
  const pur = state.purchases.find(x => scanMatchesRecord(code, 'PUR', x)); if(pur) return {type:'Purchase', record:pur, action:()=>showScannedPurchase(pur)};
  const exp = (state.expenses || []).find(x => scanMatchesRecord(code, 'EXP', x)); if(exp && typeof showExpenseView === 'function') return {type:'Expense', record:exp, action:()=>showExpenseView(idOf(exp))};
  const sup = state.suppliers.find(x => scanMatchesRecord(code, 'SUP', x)); if(sup) return {type:'Supplier', record:sup, action:()=>showSupplierProfile(idOf(sup))};
  const cus = state.customers.find(x => scanMatchesRecord(code, 'CUS', x)); if(cus) return {type:'Customer', record:cus, action:()=>showCustomerProfile(idOf(cus))};
  const mis = state.mistris.find(x => scanMatchesRecord(code, 'MISTRI', x) || scanMatchesRecord(code, 'MIS', x)); if(mis) return {type:'Mistri', record:mis, action:()=>showMistriProfile(idOf(mis))};
  const ev = (state.events || []).find(x => scanMatchesRecord(code, 'EVENT', x) || getEventSponsors(x).some((sp,i)=> normalizeScanCode(sponsorTokenNo(x,sp,i)) === normalizeScanCode(code))); if(ev) return {type:'Event', record:ev, action:()=>showEventView(idOf(ev))};
  return null;
}
function showScannerMatch(code){
  const box = qs('#scannerMatchBox'); if(!box) return;
  const match = findScannedRecord(code);
  if(match){
    box.innerHTML = `<div class="scanner-match success"><i class="bi bi-check-circle-fill"></i><div><strong>${escapeHtml(match.type)} found</strong><span>${escapeHtml(match.record.name || match.record.customer || match.record.supplier || match.record.title || match.record.product_name || idOf(match.record))}</span></div></div>`;
  }else{
    box.innerHTML = `<div class="scanner-match warning"><i class="bi bi-exclamation-triangle-fill"></i><div><strong>No matching file found</strong><span>Paste exact barcode or refresh data, then try again.</span></div></div>`;
  }
}
async function viewScannedFile(){
  if(!hasPerm('barcode.open_result')){ dashboardScanStatus('You do not have permission to open scanned result.', 'error'); return; }
  const code = qs('#scannerResultInput')?.value || '';
  if(!code.trim()){ dashboardScanStatus('Please scan or paste a code first.', 'error'); return; }
  await ensureDashboardScannerData();
  const match = findScannedRecord(code);
  if(!match){ showScannerMatch(code); dashboardScanStatus('No matching file found for this code.', 'error'); return; }
  const typePerm = {Invoice:'sales.view', Purchase:'purchase.view', Supplier:'supplier.view', Customer:'customer.view', Mistri:'mistri.view', Event:'settings.view', Expense:'expense.view', Product:'stock.view'}[match.type] || '';
  if(typePerm && !hasPerm(typePerm)){ dashboardScanStatus('You do not have permission to open this scanned file.', 'error'); return; }
  dashboardScanStatus(`${match.type} file opened.`, 'success');
  match.action();
}

function showScannedInvoice(inv){
  const items = inv.items || [];
  const rows = items.length ? items.map((it,i)=>`<tr><td>${i+1}</td><td>${escapeHtml(it.name||'')}</td><td>${escapeHtml(it.qty||'')}</td><td>${money(it.price)}</td><td>${money(parseQty(it.qty)*n(it.price))}</td></tr>`).join('') : '<tr><td colspan="5" class="text-center text-muted">No items found.</td></tr>';
  openModal('Scanned Invoice File', `<div class="professional-form"><div class="form-section"><div class="d-flex justify-content-between align-items-start flex-wrap gap-3"><div><h4><i class="bi bi-receipt"></i> Invoice Details</h4><p class="text-muted fw-bold mb-0">${escapeHtml(inv.customer || 'Customer')}</p></div>${barcodeBlock(recordBarcode('INV', inv), 'Invoice Barcode')}</div><div class="row g-3 mt-2"><div class="col-md-4"><label class="form-label">Date</label><div class="form-control bg-light">${escapeHtml(formatDate(inv.date))}</div></div><div class="col-md-4"><label class="form-label">Phone</label><div class="form-control bg-light">${escapeHtml(inv.phone || '-')}</div></div><div class="col-md-4"><label class="form-label">Due</label><div class="form-control bg-light">${money(inv.due)}</div></div></div><div class="table-responsive mt-3"><table class="table table-bordered"><thead><tr><th>SL</th><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table></div></div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Close</button><button class="btn btn-dark" onclick="printInvoice('${escapeHtml(idOf(inv))}')"><i class="bi bi-printer"></i> Print Copy</button></div></div>`);
}
function showScannedPurchase(pur){
  const items = pur.items || [];
  const rows = items.length ? items.map((it,i)=>`<tr><td>${i+1}</td><td>${escapeHtml(it.name||'')}</td><td>${escapeHtml(it.qty||'')}</td><td>${money(it.price)}</td><td>${money(parseQty(it.qty)*n(it.price))}</td></tr>`).join('') : '<tr><td colspan="5" class="text-center text-muted">No items found.</td></tr>';
  openModal('Scanned Purchase File', `<div class="professional-form"><div class="form-section"><div class="d-flex justify-content-between align-items-start flex-wrap gap-3"><div><h4><i class="bi bi-box-seam"></i> Purchase Details</h4><p class="text-muted fw-bold mb-0">${escapeHtml(pur.supplier || 'Supplier')}</p></div>${barcodeBlock(recordBarcode('PUR', pur), 'Purchase Barcode')}</div><div class="row g-3 mt-2"><div class="col-md-4"><label class="form-label">Date</label><div class="form-control bg-light">${escapeHtml(formatDate(pur.date))}</div></div><div class="col-md-4"><label class="form-label">Phone</label><div class="form-control bg-light">${escapeHtml(pur.phone || '-')}</div></div><div class="col-md-4"><label class="form-label">Due</label><div class="form-control bg-light">${money(pur.due)}</div></div></div><div class="table-responsive mt-3"><table class="table table-bordered"><thead><tr><th>SL</th><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table></div></div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Close</button><button class="btn btn-dark" onclick="printPurchase('${escapeHtml(idOf(pur))}')"><i class="bi bi-printer"></i> Print Copy</button></div></div>`);
}
function initDashboardScanner(){
  const startBtn = qs('#startScannerBtn');
  if(!startBtn) return;
  if(startBtn.dataset.scannerBound === '1'){
    dashboardScanStatus('Ready to scan. Use HTTPS and allow camera permission.', 'info');
    return;
  }
  startBtn.dataset.scannerBound = '1';
  startBtn.addEventListener('click', startDashboardScanner);
  const stopBtn = qs('#stopScannerBtn');
  if(stopBtn) stopBtn.addEventListener('click', () => stopDashboardScanner(true));
  const viewBtn = qs('#viewScannedFileBtn');
  if(viewBtn) viewBtn.addEventListener('click', viewScannedFile);
  const resultInput = qs('#scannerResultInput');
  if(resultInput){
    let scannerInputTimer = null;
    resultInput.addEventListener('input', e => {
      clearTimeout(scannerInputTimer);
      scannerInputTimer = setTimeout(async()=>{ await ensureDashboardScannerData(); showScannerMatch(e.target.value); },250);
    });
    resultInput.addEventListener('keydown', async e=>{
      if(e.key === 'Enter'){
        e.preventDefault();
        await viewScannedFile();
      }
    });
  }
  const fileInput = qs('#scannerImageInput');
  if(fileInput) fileInput.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    await scanDashboardImageFile(file);
    e.target.value='';
  });
  const collapse = qs('#dashboardScannerCollapse');
  if(collapse) collapse.addEventListener('hidden.bs.collapse', () => stopDashboardScanner(false));
  if(!window.__dashboardScannerLifecycleBound){
    window.__dashboardScannerLifecycleBound = true;
    window.addEventListener('beforeunload', () => stopDashboardScanner(false));
    document.addEventListener('visibilitychange', () => { if(document.hidden) stopDashboardScanner(false); });
  }
  dashboardScanStatus('Ready to scan. Use HTTPS and allow camera permission.', 'info');
}

function showReports(){ window.location.href = 'reports.html'; }

function ensurePageTotalBox(id, beforeSelector){
  let box = qs(`#${id}`);
  if(box) return box;
  const anchor = qs(beforeSelector);
  if(!anchor || !anchor.parentNode) return null;
  box = document.createElement('div');
  box.id = id;
  box.className = 'page-total-grid';
  anchor.parentNode.insertBefore(box, anchor);
  return box;
}
function pageTotalCard(label, value, icon='bi-calculator', cls=''){
  return `<div class="page-total-card ${cls}"><div class="page-total-icon"><i class="bi ${icon}"></i></div><div><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div></div>`;
}
function renderCustomerPageTotals(){
  const box = ensurePageTotalBox('customerPageTotals', '#customersList');
  if(!box) return;
  const summary=state.customerSummary||{};
  const totalCustomers = n(summary.totalCustomers ?? state.customers.length);
  const opening = n(summary.openingBalance ?? state.customers.reduce((sum,c)=>sum+n(c.openingBalance),0));
  const totalBill = n(summary.totalBill ?? state.invoices.reduce((sum,inv)=>sum+n(inv.amount),0));
  const totalReceived = n(summary.totalReceived ?? state.invoices.reduce((sum,inv)=>sum+n(inv.paid),0));
  const totalDue = n(summary.totalDue ?? state.customers.reduce((sum,c)=>sum+Math.max(0, customerCurrentDue(c)),0));
  box.innerHTML = [
    pageTotalCard('Total Customers', String(totalCustomers), 'bi-people-fill', 'blue'),
    pageTotalCard('Opening Balance', money(opening), 'bi-wallet2', 'neutral'),
    pageTotalCard('Total Bill', money(totalBill), 'bi-receipt-cutoff', 'amber'),
    pageTotalCard('Total Received', money(totalReceived), 'bi-cash-coin', 'green'),
    pageTotalCard('Total Due', money(totalDue), 'bi-exclamation-circle', totalDue>0?'red':'green')
  ].join('');
}
function renderPurchasePageTotals(){
  const anchor = qs('#purchaseTableBody')?.closest('.table-card') || qs('#purchaseTableBody');
  if(!anchor) return;
  let box = qs('#purchasePageTotals');
  if(!box){
    box = document.createElement('div');
    box.id = 'purchasePageTotals';
    box.className = 'page-total-grid';
    anchor.parentNode.insertBefore(box, anchor);
  }
  const summary=state.purchaseSummary||{};
  const totalPurchases = n(summary.totalPurchases ?? state.purchases.length);
  const totalPurchase = n(summary.totalPurchase ?? state.purchases.reduce((sum,p)=>sum+n(p.amount),0));
  const totalPaid = n(summary.totalPaid ?? state.purchases.reduce((sum,p)=>sum+n(p.paid),0));
  const totalDue = n(summary.totalDue ?? state.purchases.reduce((sum,p)=>sum+Math.max(0,n(p.due)),0));
  const totalDiscount = n(summary.totalDiscount ?? state.purchases.reduce((sum,p)=>sum+n(p.discount),0));
  box.innerHTML = [
    pageTotalCard('Total Purchases', String(totalPurchases), 'bi-box-seam', 'blue'),
    pageTotalCard('Total Purchase', money(totalPurchase), 'bi-cart-check', 'amber'),
    pageTotalCard('Total Paid', money(totalPaid), 'bi-cash-coin', 'green'),
    pageTotalCard('Total Due', money(totalDue), 'bi-exclamation-circle', totalDue>0?'red':'green'),
    pageTotalCard('Total Discount', money(totalDiscount), 'bi-percent', 'neutral')
  ].join('');
}
function currentMistriSummary(){
  const summary = state.mistriSummary || {};
  const list = state.mistris || [];
  const fallback = {
    totalMistris: list.length,
    totalMemoReferences: list.reduce((sum,m)=>sum+n(m.memoReferenceCount ?? (Array.isArray(m.rewards)?m.rewards.length:0)),0),
    totalMemoAmount: list.reduce((sum,m)=>sum+n(m.totalMemoAmount),0),
    totalPoints: list.reduce((sum,m)=>sum+n(m.pointsBalance ?? m.totalPoints),0),
    totalPaidReward: list.reduce((sum,m)=>sum+n(m.totalRewardPaidAmount),0),
    totalDueReward: list.reduce((sum,m)=>sum+n(m.rewardBalanceAmount),0)
  };
  return {
    totalMistris: n(summary.totalMistris ?? fallback.totalMistris),
    totalMemoReferences: n(summary.totalMemoReferences ?? fallback.totalMemoReferences),
    totalMemoAmount: n(summary.totalMemoAmount ?? fallback.totalMemoAmount),
    totalPoints: n(summary.totalPoints ?? fallback.totalPoints),
    totalPaidReward: n(summary.totalPaidReward ?? fallback.totalPaidReward),
    totalDueReward: n(summary.totalDueReward ?? fallback.totalDueReward)
  };
}
async function loadMistriSummary(){
  try{
    const res = await api('/mistris/summary');
    state.mistriSummary = res?.data || res?.summary || res || null;
  }catch(e){
    // Keep page usable if older backend does not have summary endpoint.
    state.mistriSummary = null;
  }
  renderMistriPageTotals();
}
function renderMistriPageTotals(){
  const box = ensurePageTotalBox('mistriPageTotals', '#mistrisList');
  if(!box) return;
  const s = currentMistriSummary();
  box.innerHTML = [
    pageTotalCard('Total Mistri', String(s.totalMistris), 'bi-person-gear', 'blue'),
    pageTotalCard('Memo References', String(s.totalMemoReferences), 'bi-journal-text', 'neutral'),
    pageTotalCard('Memo Amount', money(s.totalMemoAmount), 'bi-receipt', 'amber'),
    pageTotalCard('Point Balance', String(s.totalPoints.toFixed(0)), 'bi-stars', 'green'),
    pageTotalCard('Paid Reward', money(s.totalPaidReward), 'bi-cash-coin', 'neutral'),
    pageTotalCard('Due Reward', money(s.totalDueReward), 'bi-exclamation-circle', s.totalDueReward>0?'red':'green')
  ].join('');
}

async function initCustomers(){
  bindPagedInfiniteScroll();
  await Promise.all([loadNextPagedList('customers',true),loadCustomerSummary()]);
  const search=qs('#customerSearch'); if(search) search.oninput=()=>debouncePagedReload('customers');
  const addBtn=qs('#newCustomerBtn'); if(addBtn) addBtn.onclick=()=>showCustomerForm();
  const statementBtn=qs('#customerStatementBtn'); if(statementBtn) statementBtn.onclick=async()=>{ await ensureCustomersLoaded(); showCustomerStatementPicker(); };
}
function renderCustomers(){
  renderCustomerPageTotals();
  const q = lower(qs('#customerSearch')?.value || '');
  const list = state.customers.filter(c => lower(c.name).includes(q) || lower(c.category).includes(q) || lower(c.phone).includes(q));
  const wrap = qs('#customersList');
  if(!wrap) return;
  wrap.innerHTML = list.length ? list.map(c => {
    const due = customerCurrentDue(c); const isDue = due > 0;
    return `<article class="person-card"><div class="avatar-circle">${escapeHtml((c.name||'?')[0]).toUpperCase()}</div><div class="person-card-body"><h3>${escapeHtml(c.name)}</h3><div class="meta"><span><i class="bi bi-phone"></i>${escapeHtml(c.phone || 'No phone')}</span><span><i class="bi bi-tag"></i>${escapeHtml(c.category || 'general')}</span><span><i class="bi bi-geo-alt"></i>${escapeHtml(c.address || 'No address')}</span></div><div class="financial-line"><span class="money-pill">Opening ${money(c.openingBalance)}</span><span class="money-pill ${isDue?'due':'advance'}">${isDue ? 'Due' : 'Advance'} ${money(Math.abs(due))}</span></div><div class="card-actions"><button class="btn btn-sm btn-outline-info" onclick="showCustomerProfile('${idOf(c)}')"><i class="bi bi-eye"></i> View</button><button class="btn btn-sm btn-outline-primary" onclick="showCustomerForm('${idOf(c)}')"><i class="bi bi-pencil"></i> Edit</button><button class="btn btn-sm btn-primary" onclick="showInvoiceForm(null,'${idOf(c)}')"><i class="bi bi-receipt"></i> New Bill</button><button class="btn btn-sm btn-outline-success" onclick="showReceivePayment('${idOf(c)}')"><i class="bi bi-cash"></i> Payment</button><button class="btn btn-sm btn-outline-dark" onclick="showCustomerStatement('${idOf(c)}')"><i class="bi bi-file-text"></i> Statement</button><button class="btn btn-sm btn-outline-danger" onclick="deleteRecord('/customers','${idOf(c)}', initCustomers)"><i class="bi bi-trash"></i></button></div></div></article>`;
  }).join('') : '<div class="empty-state">No customers found.</div>';
}

async function showCustomerProfile(customerId){
  const allInvoices=await ensureInvoicesLoaded();
  const c = state.customers.find(x => idOf(x) === customerId);
  if(!c){ toast('Customer not found', 'error'); return; }
  const invoices = allInvoices.filter(inv => sameName(inv.customer, c.name)).sort((a,b)=>new Date(b.date)-new Date(a.date));
  const totalBill = invoices.reduce((sum, inv) => sum + n(inv.amount), 0);
  const totalReceived = invoices.reduce((sum, inv) => sum + n(inv.paid), 0);
  const currentBalance = customerCurrentDue(c);
  const invoiceRows = invoices.length ? invoices.slice(0, 12).map((inv, i)=>`<tr><td>${i+1}</td><td>${formatDate(inv.date)}</td><td>${escapeHtml(idOf(inv).length>10?'...'+idOf(inv).slice(-6):idOf(inv))}</td><td>${money(inv.amount)}</td><td>${money(inv.paid)}</td><td><span class="status-badge ${n(inv.due)<=0?'paid':'due'}">${n(inv.due)<=0?'Paid':'Due'}</span></td></tr>`).join('') : '<tr><td colspan="6" class="text-center text-muted py-3">No invoice history found.</td></tr>';
  openModal(`Customer View - ${escapeHtml(c.name || 'Customer')}`, `<div class="professional-form"><div class="row g-3"><div class="col-lg-4"><div class="form-section h-100"><div class="text-center mb-3"><div class="avatar-circle mx-auto mb-3" style="width:86px;height:86px;font-size:34px;">${escapeHtml((c.name||'?')[0]).toUpperCase()}</div><h4 class="mb-1">${escapeHtml(c.name || 'Unnamed Customer')}</h4><p class="text-muted mb-0">${escapeHtml(c.category || 'General Customer')}</p></div><div class="due-indicator ${currentBalance>0?'due':'advance'}"><span>${currentBalance>0?'Current Due':'Advance / Clear'}</span><span>${money(Math.abs(currentBalance))}</span></div></div></div><div class="col-lg-8"><div class="form-section h-100"><h4><i class="bi bi-person-lines-fill"></i> Customer Details</h4><div class="row g-3"><div class="col-md-6"><label class="form-label">Full Name</label><div class="form-control bg-light">${escapeHtml(c.name || '-')}</div></div><div class="col-md-6"><label class="form-label">Phone</label><div class="form-control bg-light">${escapeHtml(c.phone || '-')}</div></div><div class="col-md-6"><label class="form-label">Email</label><div class="form-control bg-light">${escapeHtml(c.email || '-')}</div></div><div class="col-md-6"><label class="form-label">Category</label><div class="form-control bg-light">${escapeHtml(c.category || '-')}</div></div><div class="col-12"><label class="form-label">Address</label><div class="form-control bg-light" style="min-height:48px;">${escapeHtml(c.address || '-')}</div></div></div></div></div></div><div class="row g-3 mt-1"><div class="col-md-3"><div class="supplier-kpi-card"><span>Opening Balance</span><strong>${money(c.openingBalance)}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card"><span>Total Bill</span><strong>${money(totalBill)}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card success"><span>Total Received</span><strong>${money(totalReceived)}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card ${currentBalance>0?'danger':'success'}"><span>Balance</span><strong>${money(Math.abs(currentBalance))}</strong></div></div></div><div class="form-section mt-3"><div class="d-flex justify-content-between align-items-center mb-2"><h4><i class="bi bi-receipt"></i> Latest Invoice History</h4><button class="btn btn-sm btn-outline-dark" onclick="showCustomerStatement('${escapeHtml(customerId)}')"><i class="bi bi-file-text"></i> Statement</button></div><div class="table-responsive"><table class="table table-bordered align-middle"><thead><tr><th>SL</th><th>Date</th><th>Invoice ID</th><th>Bill</th><th>Received</th><th>Status</th></tr></thead><tbody>${invoiceRows}</tbody></table></div></div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Close</button><button class="btn btn-primary" onclick="showCustomerForm('${escapeHtml(customerId)}')"><i class="bi bi-pencil-square"></i> Edit Customer</button></div></div>`);
}

function showCustomerForm(customerId){
  const c = state.customers.find(x => idOf(x) === customerId) || {};
  const editing = !!customerId;
  openModal(editing ? 'Edit Customer' : 'Create New Customer', `<form id="customerForm"><div class="row g-3"><div class="col-lg-5"><div class="form-section"><h4>Basic Information</h4><label class="form-label">Customer Full Name</label><input class="form-control" name="name" value="${escapeHtml(c.name||'')}" required><label class="form-label mt-3">Category (e.g. Retail, Wholesale)</label><input class="form-control" name="category" value="${escapeHtml(c.category||'')}"><label class="form-label mt-3">Opening Balance</label><input class="form-control" name="openingBalance" type="number" step="any" value="${n(c.openingBalance)}"></div></div><div class="col-lg-7"><div class="form-section"><h4>Contact Details</h4><div class="row g-3"><div class="col-md-6"><label class="form-label">Mobile Number</label><input class="form-control" name="phone" value="${escapeHtml(c.phone||'')}" required></div><div class="col-md-6"><label class="form-label">Email Address</label><input class="form-control" name="email" value="${escapeHtml(c.email||'')}"></div><div class="col-12"><label class="form-label">Full Address</label><textarea class="form-control" name="address" rows="3">${escapeHtml(c.address||'')}</textarea></div></div></div></div></div><div class="text-end"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Cancel</button> <button class="btn btn-primary" type="submit">${editing?'Update':'Save'} Customer</button></div></form>`, {onShow:(content)=>{ qs('#customerForm',content).onsubmit = async e => { e.preventDefault(); const fd = new FormData(e.target); const openingBalance = n(fd.get('openingBalance')); const body = {name: fd.get('name').trim(), phone: fd.get('phone').trim(), email: fd.get('email').trim(), category: fd.get('category').trim(), openingBalance, balance: editing ? n(c.balance) : openingBalance, address: fd.get('address').trim()}; try{ if(editing) await api(`/customers/${customerId}`,{method:'PUT',body:JSON.stringify(body)}); else await api('/customers',{method:'POST',body:JSON.stringify(body)}); closeModal(); toast(`Customer ${editing?'Updated':'Added'} Successfully`); await initCustomers(); }catch(err){ toast(err.message,'error'); } }; }});
}
async function showReceivePayment(customerId){
  const requestKey = 'collection-'+Date.now()+'-'+Array.from(crypto.getRandomValues(new Uint8Array(8))).map(v=>v.toString(16).padStart(2,'0')).join('');
  const c = state.customers.find(x=>idOf(x)===customerId); if(!c) return;
  const currentDue = customerCurrentDue(c);
  openModal('Receive Payment', `<form id="paymentForm"><p><strong>Customer:</strong> ${escapeHtml(c.name)}</p><div class="due-indicator ${currentDue>0?'due':'advance'}"><span>Current Balance</span><span>${money(Math.abs(currentDue))} ${currentDue>0?'(Due)':'(Adv)'}</span></div><label class="form-label mt-3">Amount to Receive</label><input class="form-control" type="number" step="any" name="amount" required autofocus><label class="form-label mt-3">Description</label><input class="form-control" name="description" placeholder="Payment Received"><div class="text-end mt-4"><button class="btn btn-secondary" data-bs-dismiss="modal" type="button">Cancel</button> <button class="btn btn-primary" type="submit">Confirm</button></div></form>`, {onShow:(content)=>{ qs('#paymentForm',content).onsubmit=async e=>{ e.preventDefault(); const fd=new FormData(e.target); const amount=n(fd.get('amount')); if(amount<=0){toast('Please enter a valid amount','error');return;} const desc=fd.get('description').trim() || 'Payment Received'; const body={customer:c.name, phone:c.phone, address:c.address, date:new Date().toISOString(), subtotal:0.0, discount:0.0, amount:0.0, paid:amount, due:0.0, prev_due:currentDue, total_payable:currentDue, isPaid:true, items:[{name:desc, qty:1, price:0.0}], description:desc}; try{ await api('/invoices',{method:'POST',headers:{'Idempotency-Key':requestKey},body:JSON.stringify(body)}); closeModal(); toast('Payment received successfully'); await safeAfterBusinessSave(); }catch(err){ toast(err.message,'error'); }}; }});
}
function showCustomerStatementPicker(){
  openModal('Select Customer Statement', `<div class="list-group">${(fullDataCache.customers||state.customers||[]).map(c=>`<button class="list-group-item list-group-item-action" onclick="showCustomerStatement('${idOf(c)}')"><strong>${escapeHtml(c.name)}</strong><br><small>${escapeHtml(c.phone||'')}</small></button>`).join('')}</div>`);
}
function statementCell(value){
  return escapeHtml(value ?? '').replace(/\n/g, '<br>');
}
function customerStatementRows(entries){
  return entries.map(e=>`<tr><td>${e.sl}</td><td>${e.date}</td><td>${statementCell(e.product)}</td><td>${statementCell(e.qty)}</td><td>${statementCell(e.price)}</td><td>${statementCell(e.description)}</td><td>${e.prevDue}</td><td>${e.discount}</td><td>${e.bill}</td><td>${e.receive}</td><td>${n(e.balance).toFixed(2)}</td></tr>`).join('');
}
async function showCustomerStatement(customerId){
  await ensureInvoicesLoaded();
  const c=state.customers.find(x=>idOf(x)===customerId); if(!c) return;
  const startDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const endDate = new Date();
  const entries = calculateCustomerStatement(c, startDate, endDate);
  const rows = customerStatementRows(entries);
  const finalBalance = entries.length ? n(entries[entries.length-1].balance) : n(c.openingBalance);
  const totalBill = entries.reduce((sum,e)=>sum+n(e.bill),0);
  const totalReceive = entries.reduce((sum,e)=>sum+n(e.receive),0);
  openModal(`Customer Statement - ${escapeHtml(c.name)}`, `<div class="professional-form"><div class="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-3"><div><h5 class="mb-1">MS LITON TRADERS</h5><p class="mb-0 text-muted fw-bold">Gaibandha Main Branch | Gaibandha, Bangladesh | 01714741749</p><p class="mb-0"><strong>Customer:</strong> ${escapeHtml(c.name || '-')} &nbsp; <strong>Phone:</strong> ${escapeHtml(c.phone || '-')}</p><p class="mb-0"><strong>Period:</strong> ${formatDate(startDate)} to ${formatDate(endDate)}</p></div><button class="btn btn-primary" onclick="printCustomerStatement('${escapeHtml(customerId)}')"><i class="bi bi-printer"></i> Print Statement</button></div><div class="row g-3 mb-3"><div class="col-md-4"><div class="supplier-kpi-card"><span>Total Bill</span><strong>${money(totalBill)}</strong></div></div><div class="col-md-4"><div class="supplier-kpi-card success"><span>Total Received</span><strong>${money(totalReceive)}</strong></div></div><div class="col-md-4"><div class="supplier-kpi-card ${finalBalance>0?'danger':'success'}"><span>Closing Balance</span><strong>${money(Math.abs(finalBalance))}</strong></div></div></div><div class="table-responsive"><table class="table table-bordered statement-table align-middle"><thead><tr><th>SL</th><th>Date</th><th>Product</th><th>Qty</th><th>Price</th><th>Description</th><th>Prev Due</th><th>Discount</th><th>Bill</th><th>Receive</th><th>Balance</th></tr></thead><tbody>${rows}</tbody></table></div></div>`);
}
function printCustomerStatement(customerId){
  const c=state.customers.find(x=>idOf(x)===customerId); if(!c){ toast('Customer not found','error'); return; }
  const startDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const endDate = new Date();
  const entries = calculateCustomerStatement(c, startDate, endDate);
  const rows = customerStatementRows(entries);
  const finalBalance = entries.length ? n(entries[entries.length-1].balance) : n(c.openingBalance);
  const totalBill = entries.reduce((sum,e)=>sum+n(e.bill),0);
  const totalReceive = entries.reduce((sum,e)=>sum+n(e.receive),0);
  const statementCode = `CUST-STMT-${String(idOf(c) || c.phone || c.name || Date.now()).slice(-14).toUpperCase()}`;
  const extraStyle = `<style>@page{size:A4 landscape;margin:10mm}.print-page{max-width:none}.statement-print-table{font-size:11px}.statement-print-table th,.statement-print-table td{padding:6px;vertical-align:top}.statement-print-table td:nth-child(3),.statement-print-table td:nth-child(4),.statement-print-table td:nth-child(5),.statement-print-table td:nth-child(6){white-space:normal}.statement-summary{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:16px}.statement-summary div{border:1px solid #e2e8f0;border-radius:14px;background:#f8fafc;padding:12px}.statement-summary span{display:block;font-size:11px;font-weight:900;color:#64748b;text-transform:uppercase;letter-spacing:.08em}.statement-summary strong{font-size:18px;color:#0f172a}.signature-row{display:grid;grid-template-columns:1fr 1fr;gap:120px;margin-top:42px;font-weight:900;text-align:center}.signature-row div{border-top:1px solid #111827;padding-top:8px}@media print{.statement-summary div{break-inside:avoid}.signature-row{break-inside:avoid}}</style>`;
  const html = `<html><head><title>Customer Statement</title>${standardPrintStyle()}${extraStyle}</head><body><div class="print-page">${printCopyHeader('Customer Statement', statementCode, 'Statement Barcode')}<div class="doc-info"><div><span>Customer</span><strong>${escapeHtml(c.name || '-')}</strong></div><div><span>Phone</span><strong>${escapeHtml(c.phone || '-')}</strong></div><div><span>Period</span><strong>${formatDate(startDate)} to ${formatDate(endDate)}</strong></div><div><span>Category</span><strong>${escapeHtml(c.category || '-')}</strong></div><div><span>Email</span><strong>${escapeHtml(c.email || '-')}</strong></div><div><span>Address</span><strong>${escapeHtml(c.address || '-')}</strong></div></div><table class="table statement-print-table"><thead><tr><th>SL</th><th>Date</th><th>Product</th><th>Qty</th><th>Price</th><th>Description</th><th>Prev Due</th><th>Discount</th><th>Bill</th><th>Receive</th><th>Balance</th></tr></thead><tbody>${rows}</tbody></table><div class="statement-summary"><div><span>Total Bill</span><strong>Tk.${totalBill.toFixed(2)}</strong></div><div><span>Total Received</span><strong>Tk.${totalReceive.toFixed(2)}</strong></div><div><span>Closing Balance</span><strong>Tk.${Math.abs(finalBalance).toFixed(2)} ${finalBalance>0?'Due':'Advance/Clear'}</strong></div></div><div class="signature-row"><div>Customer Signature</div><div>Authorized Signature</div></div></div></body></html>`;
  printHtml(html);
}
function calculateCustomerStatement(customer, startDate, endDate){
  const customerName = lower(customer.name); let periodOpeningBalance = n(customer.openingBalance);
  const all = (fullDataCache.invoices||state.invoices||[]).filter(inv=>lower(inv.customer)===customerName).sort((a,b)=>new Date(a.date)-new Date(b.date));
  all.forEach(inv=>{ if(new Date(inv.date) < startDate) periodOpeningBalance += (n(inv.amount) - n(inv.paid)); });
  let runningBalance = periodOpeningBalance;
  const entries=[{sl:1,date:formatDate(startDate),product:'Opening Balance',qty:'-',unit:'-',price:'-',description:'Balance Brought Forward',prevDue:runningBalance.toFixed(2),discount:'0.00',bill:'0.00',billReturn:'0.00',receive:'0.00',moneyReturn:'0.00',balance:runningBalance}];
  let sl=2;
  all.filter(inv=>new Date(inv.date)>=startDate && new Date(inv.date)<=endDate).forEach(inv=>{ const billAmount=n(inv.amount), paidAmount=n(inv.paid), discountAmount=n(inv.discount), isMoneyReturn=paidAmount<0; const items=inv.items||[]; if(billAmount!==0 || paidAmount!==0){ const currentPrevDue=runningBalance; runningBalance += (billAmount-paidAmount); entries.push({sl:sl++,date:formatDate(inv.date),product:billAmount>0?items.map(i=>i.name||'N/A').join('\n'):'-',qty:billAmount>0?items.map(i=>String(i.qty??'0')).join('\n'):'-',unit:billAmount>0?'pcs':'-',price:billAmount>0?items.map(i=>n(i.price).toFixed(2)).join('\n'):'-',description:inv.description || (billAmount>0?`Invoice #${idOf(inv)}`:(isMoneyReturn?`Money Return (#${idOf(inv)})`:`Payment Received (#${idOf(inv)})`)),prevDue:currentPrevDue.toFixed(2),discount:discountAmount.toFixed(2),bill:billAmount.toFixed(2),billReturn:'0.00',receive:isMoneyReturn?'0.00':paidAmount.toFixed(2),moneyReturn:isMoneyReturn?Math.abs(paidAmount).toFixed(2):'0.00',balance:runningBalance}); }});
  return entries;
}

function renderInvoicePrintFromQuery(params){
  if(!hasPerm('sales.print')){ const pc=qs('.page-content'); if(pc) pc.innerHTML = noPermissionHtml(); return; }
  let inv = null;
  const printId = params.get('print') || '';
  const key = params.get('printKey') || '';
  if(key){ try{ inv = JSON.parse(sessionStorage.getItem(key) || 'null'); }catch(e){} }
  if(!inv && printId) inv = (state.invoices || []).find(x => idOf(x) === printId || invoiceDisplayId(x) === printId);
  const content = qs('.page-content');
  if(content){ content.classList.add('invoice-print-screen'); content.innerHTML = `<div class="invoice-print-toolbar no-print"><button class="btn btn-outline-secondary" onclick="goInvoiceList()"><i class="bi bi-arrow-left"></i> Invoice List</button><button class="btn btn-primary" onclick="window.print()"><i class="bi bi-printer"></i> Print</button></div><div id="invoicePrintMount"></div>`; }
  if(!inv){ const mount=qs('#invoicePrintMount'); if(mount) mount.innerHTML='<div class="alert alert-warning">Invoice data not found. Please open print from invoice list.</div>'; return; }
  const html = buildInvoicePrintHtml(inv);
  applyInvoicePrintRuntimeStyle(html);
  const body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] || html;
  const mount=qs('#invoicePrintMount'); if(mount) mount.innerHTML = body;
  setTimeout(()=>window.print(), 650);
}
async function initInvoices(){
  document.body.classList.remove('invoice-create-mode','invoice-print-mode');
  const params=new URLSearchParams(window.location.search||'');
  const printMode=params.has('print');
  const createMode=params.get('create')==='1'||params.has('edit');
  if(printMode||createMode){
    await loadAll();
    if(printMode){ document.body.classList.add('invoice-print-mode'); renderInvoicePrintFromQuery(params); return; }
    renderInvoiceFullPage(params.get('edit')||'',params.get('customerId')||''); return;
  }
  bindPagedInfiniteScroll(); await loadNextPagedList('invoices',true);
  const search=qs('#invoiceSearch'); if(search) search.oninput=()=>debouncePagedReload('invoices');
  const addBtn=qs('#newInvoiceBtn'); if(addBtn) addBtn.onclick=()=>showInvoiceForm();
  const refreshBtn=qs('#refreshInvoicesBtn'); if(refreshBtn) refreshBtn.onclick=()=>{
    const returnsView = qs('#salesReturnsView');
    if(returnsView && returnsView.style.display !== 'none'){
      loadSalesReturns();
    } else {
      loadNextPagedList('invoices',true);
    }
  };

  // Tab switching between Invoices and Sales Returns
  const tabInvoicesBtn = qs('#tabInvoicesBtn');
  const tabReturnsBtn = qs('#tabReturnsBtn');
  const invoicesView = qs('#invoicesView');
  const salesReturnsView = qs('#salesReturnsView');
  const pageHeader = qs('#invoicePageHeader');
  const pageSubheader = qs('#invoicePageSubheader');

  const switchToInvoices = () => {
    if(tabInvoicesBtn) tabInvoicesBtn.classList.add('active');
    if(tabReturnsBtn) tabReturnsBtn.classList.remove('active');
    if(invoicesView) invoicesView.style.display = '';
    if(salesReturnsView) salesReturnsView.style.display = 'none';
    if(pageHeader) pageHeader.textContent = 'Invoice History';
    if(pageSubheader) pageSubheader.textContent = 'New invoice, customer billing, payment, due, product returns and print';
    try {
      const url = new URL(window.location);
      if(url.searchParams.has('tab')){
        url.searchParams.delete('tab');
        window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
      }
    } catch(e){}
    renderInvoices();
  };

  const switchToReturns = async () => {
    if(tabReturnsBtn) tabReturnsBtn.classList.add('active');
    if(tabInvoicesBtn) tabInvoicesBtn.classList.remove('active');
    if(invoicesView) invoicesView.style.display = 'none';
    if(salesReturnsView) salesReturnsView.style.display = '';
    if(pageHeader) pageHeader.textContent = 'Sales Returns';
    if(pageSubheader) pageSubheader.textContent = 'Product returns, condition assessment, customer due adjustment and refunds';
    try {
      const url = new URL(window.location);
      if(url.searchParams.get('tab') !== 'returns'){
        url.searchParams.set('tab', 'returns');
        window.history.replaceState({}, '', url.pathname + '?' + url.searchParams.toString());
      }
    } catch(e){}
    await loadSalesReturns();
  };

  if(tabInvoicesBtn && tabReturnsBtn){
    tabInvoicesBtn.onclick = switchToInvoices;
    tabReturnsBtn.onclick = switchToReturns;
  }
  const returnSearch = qs('#returnSearch');
  if(returnSearch) returnSearch.oninput = () => renderSalesReturns();

  if(params.get('tab') === 'returns' || window.location.hash === '#returns'){
    await switchToReturns();
  }
}
function renderInvoices(){
  document.body.classList.remove('invoice-create-mode','invoice-print-mode');
  const pc = qs('.page-content');
  if(pc) pc.classList.remove('invoice-create-page-content');
  const tableBody = qs('#invoiceTableBody');
  if(!tableBody) return;
  const q=lower(qs('#invoiceSearch')?.value||'');
  const data=state.invoices.filter(inv=>lower(idOf(inv)).includes(q)||lower(inv.customer).includes(q)||(n(inv.due)<=0?'paid':'due').includes(q));
  tableBody.innerHTML = data.length ? data.map((inv,i)=>{
    const status = invoicePaymentStatus(inv);
    const invId = idOf(inv);
    const shortId = invId.length>10?'...'+invId.slice(-6):invId;
    const customerObj = (fullDataCache.customers || state.customers || []).find(c => sameName(c.name, inv.customer));
    const customerId = customerObj ? idOf(customerObj) : (inv.customerId || '');

    const viewBtn = hasPerm('sales.view') ? `<button class="btn btn-sm btn-outline-secondary" title="View" onclick="showInvoiceDetails('${escapeHtml(invId)}')"><i class="bi bi-eye"></i></button>` : '';
    const printBtn = hasPerm('sales.print') ? `<button class="btn btn-sm btn-outline-dark" title="Print" onclick="printInvoice('${escapeHtml(invId)}')"><i class="bi bi-printer"></i></button>` : '';
    const payBtn = customerId && hasPerm('sales.create') ? `<button class="btn btn-sm btn-outline-success" title="Payment" onclick="showReceivePayment('${escapeHtml(customerId)}')"><i class="bi bi-cash"></i></button>` : '';
    const returnBtn = hasPerm('sales_returns.create') ? `<button class="btn btn-sm btn-outline-warning" title="Return Product" onclick="openReturnModal('${escapeHtml(invId)}')"><i class="bi bi-arrow-return-left"></i></button>` : '';
    const editBtn = hasPerm('sales.edit') ? `<button class="btn btn-sm btn-outline-primary" title="Edit" onclick="showInvoiceForm('${escapeHtml(invId)}')"><i class="bi bi-pencil"></i></button>` : '';
    const deleteBtn = hasPerm('sales.delete') ? `<button class="btn btn-sm btn-outline-danger" title="Delete" onclick="deleteRecord('/invoices','${escapeHtml(invId)}', initInvoices)"><i class="bi bi-trash"></i></button>` : '';
    return `<tr><td>${i+1}</td><td>${formatDate(inv.date)}</td><td>${escapeHtml(shortId)}</td><td>${escapeHtml(inv.customer)}</td><td><strong>${money(inv.amount)}</strong></td><td><span class="status-badge ${status.cls}">${escapeHtml(status.label)}</span></td><td><div class="invoice-action-group">${viewBtn}${printBtn}${payBtn}${returnBtn}${editBtn}${deleteBtn}</div></td></tr>`;
  }).join('') : '<tr><td colspan="7" class="text-center text-muted py-4">No invoices found.</td></tr>';
}

async function ensureStockProductsLoaded(){
  try{ return await ensureFullList('products','/stock/products'); }catch(err){ console.warn('Stock products load skipped:',err.message); return fullDataCache.products||state.products||[]; }
}
function productSearchText(p){ return [p.product_id,p.barcode,p.name,p.brand,p.category,p.category_name,p.color_name,p.color_code,p.size,p.size_name,p.unit,p.status].join(' ').toLowerCase(); }
function normalizeStockProduct(raw={}){
  return {
    ...raw,
    product_id: raw.product_id || raw.productId || raw.id || idOf(raw),
    barcode: raw.barcode || raw.qr_code || '',
    name: raw.name || raw.product_name || raw.productName || '',
    category: raw.category_name || raw.category || '',
    category_id: raw.category_id || raw.categoryId || '',
    size: raw.size_name || raw.size || raw.litre || raw.size_litre || '',
    size_id: raw.size_id || raw.sizeId || '',
    color_name: raw.color_name || raw.colorName || '',
    color_code: raw.color_code || raw.colorCode || '',
    sale_price: n(raw.sale_price ?? raw.salePrice ?? raw.price),
    purchase_price: canViewBuyRate() ? n(raw.purchase_price ?? raw.purchasePrice) : 0,
    current_stock: n(raw.current_stock ?? raw.currentStock),
    minimum_stock: n(raw.minimum_stock ?? raw.minimumStock),
    unit: raw.unit || ''
  };
}
function localStockProductSearch(term='', limit=20){
  const q = String(term || '').trim().toLowerCase();
  return (fullDataCache.products || state.products || [])
    .map(normalizeStockProduct)
    .filter(p => !q || productSearchText(p).includes(q))
    .sort((a,b)=> (n(b.current_stock)>0)-(n(a.current_stock)>0) || String(a.name).localeCompare(String(b.name)))
    .slice(0, limit);
}
async function searchStockProductsForInvoice(term=''){
  const q = String(term || '').trim();
  try{
    const res = await api(`/stock/products/search?q=${encodeURIComponent(q)}&limit=20`);
    const rows = (unwrapResponse(res) || res?.data || []).map(normalizeStockProduct);
    if(rows.length) return rows;
  }catch(err){ console.warn('Stock product search fallback:', err.message); }
  await ensureStockProductsLoaded();
  return localStockProductSearch(q, 20);
}
function invoiceStockSuggestionHtml(p){
  const status = n(p.current_stock) <= 0 ? 'Out of Stock' : (n(p.current_stock) <= n(p.minimum_stock) && n(p.minimum_stock)>0 ? 'Low Stock' : 'Available');
  const statusClass = n(p.current_stock) <= 0 ? 'out' : 'ok';
  const title = `${p.name || 'Product'}${p.brand ? ' • '+p.brand : ''}`;
  const meta = `${p.size || '-'} | Code: ${p.color_code || '-'} | ${p.category || '-'} | Barcode: ${p.barcode || '-'}`;
  const buyInfo = canViewBuyRate() && n(p.purchase_price) ? `<small>Buy: ${money(p.purchase_price)}</small>` : '';
  return `<button type="button" class="stock-suggest-item" data-product='${escapeHtml(JSON.stringify(p))}'><span class="stock-suggest-main"><strong>${escapeHtml(title)}</strong><small>${escapeHtml(meta)}</small>${buyInfo}</span><span class="stock-suggest-side"><b>Sale: ${money(p.sale_price)}</b><em class="${statusClass}">Stock: ${n(p.current_stock)} • ${escapeHtml(status)}</em></span></button>`;
}
function fillInvoiceRowFromProduct(tr, product){
  const p = normalizeStockProduct(product);
  qs('.item-name', tr).value = p.name || '';
  qs('.item-price', tr).value = n(p.sale_price);
  if(qs('.item-qty', tr) && !n(qs('.item-qty', tr).value)) qs('.item-qty', tr).value = 1;
  const map = {
    '.item-product-id': p.product_id || idOf(p), '.item-barcode': p.barcode, '.item-brand': p.brand,
    '.item-category': p.category, '.item-category-id': p.category_id, '.item-size': p.size, '.item-size-id': p.size_id,
    '.item-color-name': p.color_name, '.item-color-code': p.color_code, '.item-unit': p.unit,
    '.item-purchase-price': n(p.purchase_price), '.item-current-stock': n(p.current_stock)
  };
  Object.entries(map).forEach(([sel,val])=>{ const el=qs(sel,tr); if(el) el.value = val ?? ''; });
  const brandCell=qs('.item-brand-cell',tr); if(brandCell) brandCell.textContent = p.brand || '-';
  const categoryCell=qs('.item-category-cell',tr); if(categoryCell) categoryCell.textContent = p.category || '-';
  const sizeCell=qs('.item-size-cell',tr); if(sizeCell) sizeCell.textContent = p.size || '-';
  const colorCell=qs('.item-color-cell',tr); if(colorCell) colorCell.textContent = [p.color_name,p.color_code].filter(Boolean).join(' / ') || '-';
  const buyCell=qs('.item-buy-rate-cell',tr); if(buyCell) buyCell.textContent = money(n(p.purchase_price));
  const stockCell=qs('.item-stock-cell',tr); if(stockCell) stockCell.innerHTML = n(p.current_stock) <= 0 ? `<span class="text-danger fw-bold">${n(p.current_stock)}</span>` : `<span class="text-success fw-bold">${n(p.current_stock)}</span>`;
  const metaSize=qs('.item-meta-size',tr); if(metaSize) metaSize.textContent = p.size || '';
  const metaColor=qs('.item-meta-color',tr); if(metaColor) metaColor.textContent = [p.color_name,p.color_code].filter(Boolean).join(' / ');
  const metaStock=qs('.item-meta-stock',tr); if(metaStock) metaStock.textContent = `Stock: ${n(p.current_stock)}`;
  updateItemTotals('#invoiceItemsBody');
}
function validateInvoiceStockRows(){
  for(const tr of qsa('#invoiceItemsBody tr')){
    const productId = qs('.item-product-id', tr)?.value || '';
    const name = qs('.item-name', tr)?.value.trim() || '';
    if(!name) continue;
    const availableRaw = qs('.item-current-stock', tr)?.value;
    if(!productId){ continue; }
    const available = n(availableRaw);
    const qty = parseQty(qs('.item-qty', tr)?.value || 0);
    if(availableRaw !== '' && available <= 0){ toast(`${name} is Out of Stock.`, 'error'); qs('.item-name',tr)?.focus(); return false; }
    if(availableRaw !== '' && qty > available){ toast(`Only ${available} items available in stock for ${name}.`, 'error'); qs('.item-qty',tr)?.focus(); return false; }
  }
  return true;
}
function bindInvoiceStockSuggestions(content){
  const tbody = qs('#invoiceItemsBody', content); if(!tbody || tbody.dataset.stockSuggestionBound === '1') return;
  tbody.dataset.stockSuggestionBound = '1';
  let timer = null;
  const hideAll = () => qsa('.stock-product-suggestions', tbody).forEach(box=>{ box.innerHTML=''; box.classList.remove('show'); });
  function placeSuggestionBox(input, box){
    if(!input || !box) return;
    const rect = input.getBoundingClientRect();
    const width = Math.max(360, Math.min(rect.width + 240, window.innerWidth - 24));
    const left = Math.min(Math.max(12, rect.left), window.innerWidth - width - 12);
    const top = Math.min(rect.bottom + 6, window.innerHeight - 260);
    box.style.left = `${left}px`;
    box.style.top = `${Math.max(8, top)}px`;
    box.style.width = `${width}px`;
  }
  async function renderForInput(input){
    const wrap = input.closest('.invoice-product-picker');
    const box = qs('.stock-product-suggestions', wrap);
    if(!box) return;
    const list = await searchStockProductsForInvoice(input.value);
    box.innerHTML = list.length ? list.map(invoiceStockSuggestionHtml).join('') : '<div class="stock-suggest-empty">No stock product found — you can type item manually.</div>';
    placeSuggestionBox(input, box);
    box.classList.add('show');
  }
  tbody.addEventListener('focusin', e=>{ const input=e.target.closest('.item-name'); if(input) renderForInput(input); });
  tbody.addEventListener('input', e=>{
    const input=e.target.closest('.item-name'); if(!input) return;
    const tr=input.closest('tr');
    ['.item-product-id','.item-barcode','.item-brand','.item-category','.item-category-id','.item-size','.item-size-id','.item-color-name','.item-color-code','.item-unit','.item-purchase-price','.item-current-stock'].forEach(sel=>{ const el=qs(sel,tr); if(el) el.value=''; });
    if(qs('.item-brand-cell',tr)) qs('.item-brand-cell',tr).textContent='-'; if(qs('.item-category-cell',tr)) qs('.item-category-cell',tr).textContent='-'; qs('.item-size-cell',tr).textContent='-'; qs('.item-color-cell',tr).textContent='-'; qs('.item-stock-cell',tr).textContent='-'; if(qs('.item-buy-rate-cell',tr)) qs('.item-buy-rate-cell',tr).textContent=money(0);
    clearTimeout(timer); timer=setTimeout(()=>renderForInput(input), 180);
  });
  tbody.addEventListener('mousedown', e=>{
    const item=e.target.closest('.stock-suggest-item'); if(!item) return;
    e.preventDefault();
    const tr=item.closest('tr');
    try{ fillInvoiceRowFromProduct(tr, JSON.parse(item.dataset.product || '{}')); }catch(err){ toast('Product select failed','error'); }
    hideAll();
    qs('.item-qty', tr)?.focus();
  });
  tbody.addEventListener('input', e=>{ if(e.target.closest('.item-qty')) validateInvoiceStockRows(); });
  document.addEventListener('mousedown', e=>{ if(!content.contains(e.target)) return; if(!e.target.closest('.invoice-product-picker') && !e.target.closest('.stock-product-suggestions')) hideAll(); }, {capture:true});
  window.addEventListener('resize', hideAll);
  window.addEventListener('scroll', hideAll, true);
}

function invoicePaymentStatus(inv={}){
  const due = n(inv.due ?? inv.remainingDue);
  const paid = n(inv.paid);
  const totalPayable = n(inv.total_payable ?? inv.totalPayable ?? inv.amount);
  if(due <= 0) return {label:'Paid', cls:'paid'};
  if(paid > 0 && paid < totalPayable) return {label:'Partial', cls:'partial'};
  return {label:'Due', cls:'due'};
}
function invoiceDisplayId(inv={}){
  return inv.id || inv.invoice_id || inv.invoiceId || inv.invoice_no || inv.invoiceNo || idOf(inv) || 'New Invoice';
}
function invoiceItemLineTotal(it={}){ return parseQty(it.qty) * n(it.price || it.sale_price); }
function invoiceSummary(inv={}){
  const items = inv.items || [];
  const subtotal = n(inv.subtotal ?? items.reduce((sum,it)=>sum+invoiceItemLineTotal(it),0));
  const discount = n(inv.discount);
  const amount = n(inv.amount ?? clamp0(subtotal - discount));
  const previousDue = n(inv.prev_due ?? inv.previousDue ?? inv.previous_due);
  const totalPayable = n(inv.total_payable ?? inv.totalPayable ?? (amount + previousDue));
  const paid = n(inv.paid);
  const due = n(inv.due ?? clamp0(totalPayable - paid));
  return {subtotal, discount, amount, previousDue, totalPayable, paid, due};
}
function invoicePrintRows(inv={}){
  const items = inv.items || [];
  if(!items.length) return '<tr><td colspan="9" class="inv-empty">No item found</td></tr>';
  return items.map((it,i)=>{
    const product = it.name || it.product_name || it.productName || it.title || '-';
    const brand = it.brand || '-';
    const color = [it.color_name || it.colorName || '', it.color_code || it.colorCode || it.color || ''].filter(Boolean).join(' / ') || '-';
    const size = it.size || it.size_name || it.sizeName || it.litre || it.size_litre || '-';
    const qty = parseQty(it.qty);
    const rate = n(it.price || it.sale_price || it.salePrice);
    const discount = n(it.discount || 0);
    const total = invoiceItemLineTotal(it);
    return `<tr>
      <td class="text-center">${i+1}</td>
      <td class="product-cell"><strong>${escapeHtml(product)}</strong></td>
      <td>${escapeHtml(color)}</td>
      <td>${escapeHtml(size)}</td>
      <td>${escapeHtml(brand)}</td>
      <td class="text-center">${escapeHtml(qty)}</td>
      <td class="text-end">${rate.toFixed(2)}</td>
      <td class="text-end">${discount.toFixed(2)}</td>
      <td class="text-end"><strong>${total.toFixed(2)}</strong></td>
    </tr>`;
  }).join('');
}
function invoiceMemoPrintStyle(){
  return `<style>
    @page{size:A4;margin:10mm}
    :root{
      --inv-blue:#165ecb;
      --inv-blue-dark:#0f2b63;
      --inv-blue-soft:#eef5ff;
      --inv-border:#c8d8ef;
      --inv-text:#1f2937;
      --inv-muted:#64748b;
      --inv-bg:#ffffff;
    }
    *{box-sizing:border-box}
    html,body{margin:0;padding:0;background:#f3f4f6;color:var(--inv-text);font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.35}
    .invoice-print-sheet{width:100%;max-width:190mm;margin:0 auto;background:var(--inv-bg);border:1px solid var(--inv-border);border-radius:16px;overflow:hidden}
    .invoice-print-inner{padding:10mm 10mm 8mm}
    .inv-header{display:grid;grid-template-columns:1.35fr .75fr;gap:14px;align-items:start}
    .inv-brand{display:flex;gap:10px;align-items:flex-start}
    .inv-logo{width:44px;height:44px;object-fit:contain;border-radius:50%;border:1px solid var(--inv-border);padding:4px;background:#fff;flex:0 0 auto}
    .inv-shop-name{margin:0;font-size:22px;line-height:1.05;font-weight:900;letter-spacing:.02em;color:#111827;text-transform:uppercase}
    .inv-doc-subtitle{margin:3px 0 7px;color:var(--inv-blue);font-size:12px;font-weight:900;text-transform:uppercase}
    .inv-meta{margin:2px 0;color:#334155;font-size:10.5px;font-weight:700;line-height:1.45}
    .inv-barcode-panel{border:1px solid var(--inv-border);border-radius:12px;padding:8px;background:#fff;text-align:center}
    .inv-barcode-title{font-size:10px;font-weight:900;letter-spacing:.08em;color:#475569;text-transform:uppercase;margin-bottom:4px}
    .inv-barcode-panel .barcode-block{border:0;padding:0;display:block;background:transparent}
    .inv-barcode-panel .barcode-block span{display:none}
    .inv-barcode-panel .barcode-svg{width:100%;max-width:210px;height:46px}
    .inv-rule{height:2px;background:#203458;margin:11px 0 14px;border-radius:999px}
    .inv-top-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:12px}
    .inv-mini-card,.inv-info-card,.inv-summary-card{border:1px solid var(--inv-border);border-radius:12px;background:#fff;overflow:hidden}
    .inv-mini-card{padding:8px 10px;min-height:44px}
    .inv-mini-card .label{display:block;color:#64748b;font-size:9px;font-weight:900;text-transform:uppercase;letter-spacing:.08em;margin-bottom:3px}
    .inv-mini-card .value{font-size:11px;font-weight:900;color:#111827;word-break:break-word}
    .inv-status-pill{display:inline-flex;align-items:center;padding:4px 12px;border-radius:999px;background:#dcedff;color:#274c7e;font-size:10px;font-weight:900;text-transform:uppercase;min-width:110px}
    .inv-info-grid{display:grid;grid-template-columns:1.1fr .9fr;gap:12px;margin-bottom:14px}
    .inv-info-card h3{margin:0;padding:9px 12px;border-bottom:1px solid var(--inv-border);font-size:11px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;color:#0f172a}
    .inv-info-body{padding:10px 12px;min-height:96px}
    .inv-info-body p{margin:0 0 5px;font-size:11px;font-weight:800;color:#334155}
    .inv-info-body p:last-child{margin-bottom:0}
    .inv-info-body strong{color:#111827;font-size:13px}
    .inv-item-table{width:100%;border-collapse:collapse;table-layout:fixed;border:1px solid var(--inv-border)}
    .inv-item-table thead{display:table-header-group}
    .inv-item-table tr{page-break-inside:avoid}
    .inv-item-table th,.inv-item-table td{border:1px solid var(--inv-border);padding:5px 6px;vertical-align:top;background:#fff}
    .inv-item-table th{background:#132547;color:#fff;font-size:10px;font-weight:900;text-align:left}
    .inv-item-table td{font-size:10.4px;color:#1f2937}
    .inv-item-table td.text-center{text-align:center}
    .inv-item-table td.text-end{text-align:right}
    .inv-item-table .product-cell strong{display:block;font-size:10.6px}
    .inv-item-table .product-cell small{display:block;margin-top:2px;color:#64748b;font-size:9px;font-weight:700}
    .inv-empty{text-align:center;color:#64748b;padding:16px!important}
    .inv-bottom{display:grid;grid-template-columns:1fr 72mm;gap:16px;align-items:start;margin-top:14px}
    .inv-summary-card{padding:8px 10px}
    .inv-summary-line{display:grid;grid-template-columns:1fr auto;align-items:center;padding:3px 0;border-bottom:1px dashed #d7e1ef;font-size:11px;font-weight:800;color:#334155}
    .inv-summary-line:last-child{border-bottom:0}
    .inv-summary-line strong{font-size:11px;color:#111827}
    .inv-summary-line.grand{margin:6px -10px -8px;padding:11px 10px;background:var(--inv-blue-soft);border-top:1px solid var(--inv-border);border-bottom:0;font-size:11.5px}
    .inv-summary-line.grand strong{font-size:14px;color:#0f172a}
    .inv-summary-line.due strong{color:#b91c1c}
    .inv-signatures{display:grid;grid-template-columns:1fr 1fr;gap:20mm;margin-top:40px}
    .inv-signatures div{text-align:center;border-top:1px solid #334155;padding-top:7px;font-size:11px;font-weight:900;color:#1f2937}
    .inv-footer-note{text-align:center;margin-top:10px;font-size:10px;font-weight:700;color:#64748b}
    @media screen{body{padding:20px}.invoice-print-sheet{box-shadow:0 16px 40px rgba(15,23,42,.10)}}
    @media print{
      html,body{background:#fff!important;margin:0!important;padding:0!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      .sidebar,.app-sidebar,.topbar,.app-topbar,.dashboard-header,.btn,button,.form-control,.form-select,.scanner-card,.modal-backdrop,.navigation,.nav,.navbar,.invoice-print-toolbar,.no-print{display:none!important}
      .main-content,.page-content,.content,.container,.container-fluid{margin:0!important;padding:0!important;width:100%!important;max-width:none!important;box-shadow:none!important;border:0!important;background:#fff!important}
      .invoice-print-sheet{box-shadow:none!important;border:0!important;border-radius:0!important;width:100%!important;max-width:190mm!important;margin:0 auto!important}
      .invoice-print-inner{padding:0!important}
    }
  </style>`;
}
function buildInvoicePrintHtml(inv={}){
  const sum = invoiceSummary(inv);
  const status = invoicePaymentStatus(inv);
  const invNo = invoiceDisplayId(inv);
  const paymentMethod = inv.payment_method || inv.paymentMethod || 'Cash';
  const createdBy = inv.created_by || inv.createdBy || currentCmsUser()?.name || '-';
  const printedAt = new Date();
  const style = invoiceMemoPrintStyle();
  const barcode = barcodeBlock(invNo, 'Invoice Barcode');
  const content = `<div class="invoice-print-sheet">
    <div class="invoice-print-inner">
      <div class="inv-header">
        <div class="inv-brand">
          ${shopLogoImg('inv-logo')}
          <div>
            <h1 class="inv-shop-name">${escapeHtml(SHOP_INFO.name)}</h1>
            <div class="inv-doc-subtitle">Sales Invoice</div>
            <p class="inv-meta">${escapeHtml(SHOP_INFO.branch)}</p>
            <p class="inv-meta">${escapeHtml(SHOP_INFO.address)}</p>
            <p class="inv-meta">Phone: ${escapeHtml(SHOP_INFO.phone)}</p>
          </div>
        </div>
        <div class="inv-barcode-panel">
          <div class="inv-barcode-title">Invoice Barcode</div>
          ${barcode}
        </div>
      </div>
      <div class="inv-rule"></div>

      <div class="inv-top-grid">
        <div class="inv-mini-card"><span class="label">Invoice No</span><div class="value">${escapeHtml(invNo)}</div></div>
        <div class="inv-mini-card"><span class="label">Date</span><div class="value">${formatDate(inv.date || inv.createdAt)}</div></div>
        <div class="inv-mini-card"><span class="label">Status</span><div class="value"><span class="inv-status-pill">${escapeHtml(status.label)}</span></div></div>
      </div>

      <div class="inv-info-grid">
        <div class="inv-info-card">
          <h3>Customer Information</h3>
          <div class="inv-info-body">
            <p><strong>Name:</strong> ${escapeHtml(inv.customer || '-')}</p>
            <p><strong>Phone:</strong> ${escapeHtml(inv.phone || '-')}</p>
            <p><strong>Address:</strong> ${escapeHtml(inv.address || '-')}</p>
          </div>
        </div>
        <div class="inv-info-card">
          <h3>Payment Information</h3>
          <div class="inv-info-body">
            <p><strong>Payment Method:</strong> ${escapeHtml(paymentMethod)}</p>
            <p><strong>Created By:</strong> ${escapeHtml(createdBy)}</p>
            <p><strong>Printed:</strong> ${formatDate(printedAt)}, ${printedAt.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit', second:'2-digit'})}</p>
          </div>
        </div>
      </div>

      <table class="inv-item-table">
        <colgroup>
          <col style="width:6%"><col style="width:28%"><col style="width:17%"><col style="width:15%"><col style="width:15%"><col style="width:7%"><col style="width:13%"><col style="width:15%"><col style="width:14%">
        </colgroup>
        <thead>
          <tr>
            <th>SL</th>
            <th>Product</th>
            <th>Color/Code</th>
            <th>Size/Litre</th>
            <th>Brand</th>
            <th>Qty</th>
            <th>Price</th>
            <th>Discount</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>${invoicePrintRows(inv)}</tbody>
      </table>

      <div class="inv-bottom">
        <div></div>
        <div class="inv-summary-card">
          <div class="inv-summary-line"><span>Subtotal</span><strong>Tk.${sum.subtotal.toFixed(2)}</strong></div>
          <div class="inv-summary-line"><span>Discount</span><strong>Tk.${sum.discount.toFixed(2)}</strong></div>
          <div class="inv-summary-line"><span>Invoice Amount</span><strong>Tk.${sum.amount.toFixed(2)}</strong></div><div class="inv-summary-line"><span>Previous Balance</span><strong>Tk.${sum.previousDue.toFixed(2)}</strong></div>
          <div class="inv-summary-line"><span>Paid Amount</span><strong>Tk.${sum.paid.toFixed(2)}</strong></div>
          <div class="inv-summary-line due"><span>Current Due</span><strong>Tk.${sum.due.toFixed(2)}</strong></div>
          <div class="inv-summary-line grand"><span>Total Payable</span><strong>Tk.${sum.totalPayable.toFixed(2)}</strong></div>
        </div>
      </div>

      <div class="inv-signatures">
        <div>Customer Signature</div>
        <div>Authorized Signature</div>
      </div>
      <div class="inv-footer-note">${escapeHtml(inv.notes || 'Thank you for your business.')}</div>
    </div>
  </div>`;
  return `<html><head><title>Invoice ${escapeHtml(invNo)}</title>${style}</head><body>${content}</body></html>`;
}
function printHtml(html, targetWindow=null){
  const w = targetWindow || window.open('', '_blank');
  if(!w){ toast('Print window was blocked. Please allow popups or use the Print button from invoice view.','error'); return false; }
  try{
    w.document.open();
    w.document.write(html);
    w.document.close();
    setTimeout(()=>{ try{ w.focus(); w.print(); }catch(e){ console.warn('Print skipped:', e); } }, 550);
    return true;
  }catch(err){
    toast('Print window could not be opened. Please try again from invoice view.','error');
    return false;
  }
}

function applyInvoicePrintRuntimeStyle(html=''){
  const styleContents = [];
  const matches = html.match(/<style[^>]*>[\s\S]*?<\/style>/gi) || [];
  matches.forEach(block => {
    const body = block.replace(/^<style[^>]*>/i, '').replace(/<\/style>$/i, '');
    if(body.trim()) styleContents.push(body);
  });
  if(!styleContents.length) return;
  let styleEl = document.getElementById('invoiceMemoPrintRuntimeStyle');
  if(!styleEl){
    styleEl = document.createElement('style');
    styleEl.id = 'invoiceMemoPrintRuntimeStyle';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = styleContents.join('\n');
}

function ensureDirectInvoicePrintMount(){
  let mount = document.getElementById('invoiceDirectPrintMount');
  if(!mount){
    mount = document.createElement('div');
    mount.id = 'invoiceDirectPrintMount';
    mount.className = 'invoice-direct-print-mount';
    document.body.appendChild(mount);
  }
  if(!document.getElementById('invoiceDirectPrintStyle')){
    const style = document.createElement('style');
    style.id = 'invoiceDirectPrintStyle';
    style.textContent = `.invoice-direct-print-mount{display:none;}@media print{body.invoice-direct-printing > *:not(.invoice-direct-print-mount){display:none!important;}body.invoice-direct-printing .invoice-direct-print-mount{display:block!important;position:static!important;inset:auto!important;width:100%!important;min-height:auto!important;background:#fff!important;overflow:visible!important;}body.invoice-direct-printing{background:#fff!important;margin:0!important;padding:0!important;}body.invoice-direct-printing .invoice-print-sheet,body.invoice-direct-printing .memo-print-page{margin:0 auto!important;}}`;
    document.head.appendChild(style);
  }
  return mount;
}
function printInvoiceDirect(inv){
  const mount = ensureDirectInvoicePrintMount();
  const html = buildInvoicePrintHtml(inv);
  applyInvoicePrintRuntimeStyle(html);
  const body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] || html;
  mount.innerHTML = body;
  document.body.classList.add('invoice-direct-printing');
  setTimeout(() => {
    try{ window.print(); }catch(err){ console.warn('Print skipped:', err); toast('Print could not start. Please try again.', 'error'); }
    setTimeout(() => {
      document.body.classList.remove('invoice-direct-printing');
      mount.innerHTML = '';
    }, 900);
  }, 160);
  return true;
}
function openInvoicePrintWindow(inv, targetWindow=null){
  if(targetWindow) return printHtml(buildInvoicePrintHtml(inv), targetWindow);
  return printInvoiceDirect(inv);
}
function printInvoice(id){
  if(!hasPerm('sales.print')){ toast('You do not have permission to print invoice.','error'); return; }
  const inv=state.invoices.find(x=>idOf(x)===id);
  if(inv) openInvoicePrintWindow(inv);
}
function printInvoiceData(inv){
  if(!hasPerm('sales.print')){ toast('You do not have permission to print invoice.','error'); return; }
  openInvoicePrintWindow(inv);
}
function showInvoiceDetails(invoiceId){
  if(!hasPerm('sales.view')){ toast('You do not have permission to view invoice.','error'); return; }
  const inv = state.invoices.find(x=>idOf(x)===invoiceId);
  if(!inv){ toast('Invoice not found. Please refresh.','error'); return; }
  const sum = invoiceSummary(inv);
  const status = invoicePaymentStatus(inv);
  const customerObj = (fullDataCache.customers || state.customers || []).find(c => sameName(c.name, inv.customer));
  const customerId = customerObj ? idOf(customerObj) : (inv.customerId || '');
  const rows = (inv.items || []).map((it,i)=>{
    const color = [it.color_name || it.colorName || '', it.color_code || it.colorCode || it.color || ''].filter(Boolean).join(' / ') || '-';
    return `<tr><td>${i+1}</td><td><strong>${escapeHtml(it.name || '')}</strong></td><td>${escapeHtml(it.brand || '-')}</td><td>${escapeHtml(it.category || '-')}</td><td>${escapeHtml(color)}</td><td>${escapeHtml(it.size || '-')}</td><td>${escapeHtml(it.qty ?? '')}</td><td>${money(it.price || it.sale_price)}</td><td>${money(it.discount || 0)}</td><td>${money(invoiceItemLineTotal(it))}</td></tr>`;
  }).join('') || '<tr><td colspan="10" class="text-center text-muted">No item found</td></tr>';
  openModal('Invoice Details', `<div class="invoice-details-view"><div class="invoice-view-header"><div><span class="invoice-view-label">Sales Invoice</span><h3>${escapeHtml(invoiceDisplayId(inv))}</h3><p>${formatDate(inv.date || inv.createdAt)} • Created by ${escapeHtml(inv.created_by || inv.createdBy || currentCmsUser()?.name || '-')}</p></div><span class="status-badge ${status.cls}">${escapeHtml(status.label)}</span></div><div class="row g-3"><div class="col-lg-7"><div class="invoice-info-card"><h4>Customer Information</h4><p><strong>Name:</strong> ${escapeHtml(inv.customer || '-')}</p><p><strong>Phone:</strong> ${escapeHtml(inv.phone || '-')}</p><p><strong>Address:</strong> ${escapeHtml(inv.address || '-')}</p></div></div><div class="col-lg-5"><div class="invoice-info-card"><h4>Payment Summary</h4><div class="invoice-summary-line"><span>Subtotal</span><strong>${money(sum.subtotal)}</strong></div><div class="invoice-summary-line"><span>Discount</span><strong>${money(sum.discount)}</strong></div><div class="invoice-summary-line"><span>Previous Due</span><strong>${money(sum.previousDue)}</strong></div><div class="invoice-summary-line total"><span>Total Payable</span><strong>${money(sum.totalPayable)}</strong></div><div class="invoice-summary-line"><span>Paid</span><strong>${money(sum.paid)}</strong></div><div class="invoice-summary-line due"><span>Due</span><strong>${money(sum.due)}</strong></div></div></div></div><div class="invoice-info-card mt-3"><h4>Product Items</h4><div class="table-responsive"><table class="table table-bordered align-middle invoice-detail-table"><thead><tr><th>SL</th><th>Product</th><th>Brand</th><th>Category</th><th>Color/Code</th><th>Size/Litre</th><th>Qty</th><th>Price</th><th>Discount</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table></div></div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal"><i class="bi bi-arrow-left"></i> Back</button>${hasPerm('sales.print') ? `<button class="btn btn-outline-dark" type="button" onclick="printInvoice('${escapeHtml(invoiceId)}')"><i class="bi bi-printer"></i> Print</button>` : ''}${customerId && hasPerm('sales.create') ? `<button class="btn btn-outline-success" type="button" onclick="closeModal();showReceivePayment('${escapeHtml(customerId)}')"><i class="bi bi-cash"></i> Payment</button>` : ''}${hasPerm('sales_returns.create') ? `<button class="btn btn-outline-warning" type="button" onclick="closeModal();openReturnModal('${escapeHtml(invoiceId)}')"><i class="bi bi-arrow-return-left"></i> Return Product</button>` : ''}${hasPerm('sales.edit') ? `<button class="btn btn-outline-primary" type="button" onclick="showInvoiceForm('${escapeHtml(invoiceId)}')"><i class="bi bi-pencil-square"></i> Edit</button>` : ''}${hasPerm('sales.delete') ? `<button class="btn btn-outline-danger" type="button" onclick="closeModal();deleteRecord('/invoices','${escapeHtml(invoiceId)}', initInvoices)"><i class="bi bi-trash"></i> Delete</button>` : ''}</div></div>`);
}
function invoiceFullPageUrl(invoiceId='', customerId=''){
  const params = new URLSearchParams();
  if(invoiceId) params.set('edit', invoiceId); else params.set('create', '1');
  if(customerId) params.set('customerId', customerId);
  return `invoices.html?${params.toString()}`;
}
function invoiceRenderLoading(title='Opening invoice form...'){
  const pc = qs('.page-content');
  if(!pc) return;
  pc.innerHTML = `<div class="table-card" style="padding:32px 24px;text-align:center"><div class="spinner-border text-primary mb-3"></div><h4 style="font-weight:800;margin-bottom:8px">${escapeHtml(title)}</h4><p class="text-muted mb-0">Please wait...</p></div>`;
}
function invoiceListRoute(){ return 'invoices.html'; }
function goInvoiceList(){
  if(document.body.dataset.page === 'invoices' && qs('.page-content')){
    if(window.history && window.history.pushState) window.history.pushState({}, '', invoiceListRoute());
    document.body.classList.remove('invoice-create-mode');
    document.body.classList.remove('invoice-print-mode');
    const pc = qs('.page-content');
    if(pc) pc.classList.remove('invoice-create-page-content');
    renderInvoices();
    const search = qs('#invoiceSearch'); if(search) search.oninput = renderInvoices;
    const addBtn = qs('#newInvoiceBtn'); if(addBtn) addBtn.onclick = () => showInvoiceForm();
    window.scrollTo({top:0, behavior:'smooth'});
    return;
  }
  window.location.href = invoiceListRoute();
}
async function showInvoiceForm(invoiceId=null, customerId=null){
  if(invoiceId && !hasPerm('sales.edit')){ toast('You do not have permission to edit invoice.','error'); return; }
  if(!invoiceId && !hasPerm('sales.create')){ toast('You do not have permission to create invoice.','error'); return; }
  const targetUrl = invoiceFullPageUrl(invoiceId || '', customerId || '');
  if(document.body.dataset.page === 'invoices' && qs('.page-content')){
    invoiceRenderLoading(invoiceId ? 'Opening invoice editor...' : 'Opening create invoice...');
    const [allCustomers,allInvoices,allProducts,allMistris]=await Promise.all([ensureCustomersLoaded(),ensureInvoicesLoaded(),ensureStockProductsLoaded(),ensureMistrisLoaded()]);
    state.customers=allCustomers; state.invoices=allInvoices; state.products=allProducts; state.mistris=allMistris;
    if(window.history && window.history.pushState) window.history.pushState({}, '', targetUrl);
    requestAnimationFrame(() => {
      renderInvoiceFullPage(invoiceId || null, customerId || null);
      window.scrollTo({top:0, behavior:'smooth'});
    });
    return;
  }
  window.location.href = targetUrl;
}
function invoiceFormHtml(inv={}, customer={}, editing=false){
  const status = editing ? invoicePaymentStatus(inv) : {label:'Draft', cls:'partial'};
  const items = (inv.items && inv.items.length ? inv.items : [{name:'',qty:1,price:0.0}]);
  const user = currentCmsUser() || {};
  const buyRateHead = canViewBuyRate() ? '<th class="buy-rate-col">Buy Rate</th>' : '';
  const buyRateCol = canViewBuyRate() ? '<col class="invoice-col-buy">' : '';
  return `<form id="invoiceForm" class="invoice-form-shell invoice-full-page-form invoice-compact-manual-form" novalidate>
    <div class="invoice-create-topbar">
      <div>
        <span class="invoice-create-label">Sales / Customer Memo</span>
        <h2>${editing ? 'Edit Invoice' : 'Create Invoice'}</h2>
        <p>Invoice No: <strong>${escapeHtml(editing ? invoiceDisplayId(inv) : 'Auto Generated')}</strong> &nbsp; • &nbsp; Date: <strong>${formatDate(inv.date || new Date())}</strong></p>
      </div>
      <button class="btn btn-outline-secondary" type="button" onclick="goInvoiceList()"><i class="bi bi-arrow-left"></i> Back to Invoice List</button>
    </div>

    <div class="invoice-full-grid">
      <section class="form-section invoice-card-section invoice-customer-section">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
          <h4><i class="bi bi-person-lines-fill"></i> Customer Information</h4>
          ${hasPerm('customer.create') ? '<button class="btn btn-sm btn-outline-primary" type="button" onclick="showCustomerForm()"><i class="bi bi-person-plus"></i> Add Customer</button>' : ''}
        </div>
        <div class="row g-3">
          <div class="col-lg-4 col-md-6"><label class="form-label">Customer Search / Select</label><input class="form-control" name="customer" list="customersDatalist" value="${escapeHtml(inv.customer || customer.name || '')}" required><datalist id="customersDatalist">${state.customers.map(c=>`<option value="${escapeHtml(c.name)}">`).join('')}</datalist></div>
          <div class="col-lg-3 col-md-6"><label class="form-label">Phone</label><input class="form-control" name="phone" value="${escapeHtml(inv.phone || customer.phone || '')}"></div>
          <div class="col-lg-3 col-md-6"><label class="form-label">Date</label><input class="form-control" type="date" name="date" value="${toInputDate(inv.date || new Date())}"></div>
          <div class="col-lg-2 col-md-6"><label class="form-label">Status</label><div class="form-control bg-light fw-bold"><span class="status-badge ${status.cls}">${escapeHtml(status.label)}</span></div></div>
          <div class="col-lg-8"><label class="form-label">Address</label><input class="form-control" name="address" value="${escapeHtml(inv.address || customer.address || '')}"></div>
          <div class="col-lg-4"><label class="form-label">Reference Mistri Contact</label><div class="mistri-reference-wrap"><input class="form-control mistri-reference-input" name="mistriReferencePhone" value="${escapeHtml(mistriInvoiceReferenceFields(inv).mistriReferencePhone)}" placeholder="Search phone/name - confidential" autocomplete="off"><div class="mistri-reference-suggestions" id="mistriReferenceSuggestBox"></div></div><small class="text-muted">Hidden from memo print. ৳1000 sale = 1 point.</small></div>
        </div>
      </section>

      <section class="form-section invoice-card-section invoice-items-section">
        <div class="d-flex justify-content-between align-items-center gap-2 flex-wrap mb-2">
          <div><h4><i class="bi bi-box-seam"></i> Product Items</h4><p class="invoice-section-hint">Search stock product or type manual item. Suggestions show from stock automatically.</p></div>
          <div class="d-flex gap-2 flex-wrap"><button class="btn btn-outline-primary" type="button" id="addInvoiceItem"><i class="bi bi-plus-circle"></i> Add Item</button></div>
        </div>
        <div class="invoice-item-scroll invoice-wide-table-wrap"><table class="table items-table invoice-stock-items-table invoice-create-items-table"><colgroup><col class="invoice-col-sl"><col class="invoice-col-product"><col class="invoice-col-brand"><col class="invoice-col-category"><col class="invoice-col-color"><col class="invoice-col-size"><col class="invoice-col-stock"><col class="invoice-col-qty">${buyRateCol}<col class="invoice-col-sale"><col class="invoice-col-discount"><col class="invoice-col-total"><col class="invoice-col-action"></colgroup><thead><tr><th>SL</th><th class="product-search-head">Product Search / Select</th><th>Brand</th><th>Category</th><th>Color / Code</th><th>Size / Litre</th><th>Stock</th><th>Qty</th>${buyRateHead}<th>Sale Price</th><th>Discount</th><th>Total</th><th>Action</th></tr></thead><tbody id="invoiceItemsBody">${items.map((it,i)=>itemRowHtml(it,i,'invoice')).join('')}</tbody></table></div>
        <small class="d-block text-muted fw-semibold mt-2"><i class="bi bi-info-circle"></i> Stock products auto-fill details. Manual item is allowed if not available in stock. Buy Rate is internal and visible only for Admin/allowed roles.</small>
      </section>

      <section class="form-section invoice-card-section invoice-payment-wide-section">
        <h4><i class="bi bi-calculator"></i> Payment Summary</h4>
        <div class="invoice-payment-grid">
          <div id="invoiceTotalsBox" class="invoice-total-live-box"></div>
          <div><label class="form-label">Discount</label><input class="form-control calc-field" name="discount" type="number" step="any" value="${n(inv.discount)}"></div>
          <div><label class="form-label">Paid Amount</label><input class="form-control calc-field" name="paid" type="number" step="any" value="${n(inv.paid)}"></div>
          <div><label class="form-label">Payment Method</label><select class="form-control" name="paymentMethod"><option value="Cash">Cash</option><option value="bKash">bKash</option><option value="Nagad">Nagad</option><option value="Bank">Bank</option><option value="Due/Unpaid">Due/Unpaid</option></select></div>
          <div id="invoiceDueBox"></div>
        </div>
        <input type="hidden" name="previousDue" value="0">
      </section>

      <div class="invoice-form-actions invoice-bottom-actions">
        <button class="btn btn-primary" type="submit" id="saveInvoiceBtn" data-permission="sales.create"><i class="bi bi-check-circle"></i> ${editing?'Update Invoice':'Save Invoice'}</button>
        ${hasPerm('sales.print') ? `<button class="btn btn-dark" type="button" id="savePrintInvoiceBtn" data-permission="sales.print"><i class="bi bi-printer"></i> ${editing?'Update & Print':'Save & Print'}</button>` : ''}
        ${editing && hasPerm('sales.print') ? `<button class="btn btn-outline-dark" type="button" id="printExistingInvoiceBtn"><i class="bi bi-file-earmark-text"></i> Print</button>` : ''}
        <button class="btn btn-outline-secondary" type="button" onclick="goInvoiceList()"><i class="bi bi-x-circle"></i> Cancel / Back</button>
      </div>
    </div>
  </form>`;
}
function renderInvoiceFullPage(invoiceId=null, customerId=null){
  document.body.classList.add('invoice-create-mode');
  document.body.classList.remove('invoice-print-mode');
  if(invoiceId && !hasPerm('sales.edit')){ const pc = qs('.page-content'); if(pc) pc.innerHTML = noPermissionHtml(); return; }
  if(!invoiceId && !hasPerm('sales.create')){ const pc = qs('.page-content'); if(pc) pc.innerHTML = noPermissionHtml(); return; }
  const inv = state.invoices.find(x=>idOf(x)===invoiceId) || {};
  const customer = state.customers.find(c=>idOf(c)===customerId) || state.customers.find(c=>sameName(c.name, inv.customer)) || {};
  const content = qs('.page-content');
  if(!content) return;
  content.classList.add('invoice-create-page-content');
  content.innerHTML = invoiceFormHtml(inv, customer, !!invoiceId);
  bindInvoiceForm(content, invoiceId);
}
function collectInvoicePayload(form, invoiceId){
  const phone=form.phone.value.trim();
  if(phone && phone.length !== 11) throw new Error('Mobile number must be 11 digits');
  if(!form.customer.value.trim()) throw new Error('Please select customer.');
  if(!validateInvoiceStockRows()) throw new Error('__stock_error__');
  const validItems=collectItems('#invoiceItemsBody').filter(i=>i.name).map(i=>({name:i.name,qty:parseQty(i.qty),price:n(i.price), product_id:i.product_id, productId:i.productId, barcode:i.barcode, brand:i.brand, category:i.category, category_id:i.category_id, size:i.size, size_id:i.size_id, color_name:i.color_name, color_code:i.color_code, unit:i.unit, purchase_price:n(i.purchase_price), current_stock:i.current_stock}));
  if(!validItems.length) throw new Error('Please add at least one product.');
  if(validItems.some(i=>parseQty(i.qty)<=0)) throw new Error('Quantity must be greater than 0.');
  const prev=n(form.previousDue.value);
  const t=invoiceTotals(validItems, form.discount.value, form.paid.value, prev);
  const refPhone=normalizeContactNumber(form.mistriReferencePhone?.value || '');
  const refMistri=referencedMistriByPhone(refPhone);
  return {customer:form.customer.value.trim(), phone, address:form.address.value.trim(), date:new Date(form.date.value || new Date()).toISOString(), subtotal:t.subtotal, discount:n(form.discount.value), amount:t.total, paid:n(form.paid.value), due:clamp0(t.remainingDue), isPaid:t.remainingDue<=0, prev_due:clamp0(prev), total_payable:clamp0(t.totalPayable), payment_method:form.paymentMethod?.value || '', paymentMethod:form.paymentMethod?.value || '', items:validItems, description:'Invoice generated via app', mistriReferencePhone:refPhone || null, referenceMistriPhone:refPhone || null, mistriReferenceName:refMistri ? refMistri.name : null, referenceMistriName:refMistri ? refMistri.name : null};
}
function setInvoiceSaving(form, saving, message=''){
  form.dataset.saving = saving ? '1' : '0';
  qsa('button', form).forEach(btn=>{ if(btn.id === 'printExistingInvoiceBtn') return; btn.disabled = !!saving; });
  let status = qs('#invoiceSaveStatus', form);
  if(!status){
    status = document.createElement('div');
    status.id = 'invoiceSaveStatus';
    status.className = 'invoice-save-status';
    qs('.invoice-form-actions', form)?.prepend(status);
  }
  status.innerHTML = saving ? `<span class="spinner-border spinner-border-sm me-2"></span>${escapeHtml(message || 'Saving invoice...')}` : '';
}
async function saveInvoiceFromForm(form, invoiceId, options={}){
  if(form.dataset.saving === '1') return null;
  let body;
  try{ body = collectInvoicePayload(form, invoiceId); }
  catch(err){ if(err.message !== '__stock_error__') toast(err.message,'error'); if(options.printWindow && !options.printWindow.closed) options.printWindow.close(); return null; }
  setInvoiceSaving(form, true, options.printMode ? 'Saving invoice...' : 'Saving invoice...');
  try{
    const savedInvoice = invoiceId ? await api(`/invoices/${invoiceId}`,{method:'PUT',body:JSON.stringify(body)}) : await api('/invoices',{method:'POST',body:JSON.stringify(body)});
    const invoiceRecord = savedInvoice?.data || savedInvoice?.result || savedInvoice || body;
    const mergedRecord = {...body, ...invoiceRecord};
    if(idOf(mergedRecord)) state.invoices = [mergedRecord, ...state.invoices.filter(inv => idOf(inv) !== idOf(mergedRecord))];
    await persistMistriRewardSync();
    const refPhone=normalizeContactNumber(form.mistriReferencePhone?.value || '');
    const refMistri=referencedMistriByPhone(refPhone);
    if(refMistri && idOf(refMistri)) await refreshSingleMistriFromDatabase(idOf(refMistri));
    renderInvoices();
    setInvoiceSaving(form, false);
    closeModal();
    if(options.printMode){
      toast('Invoice saved successfully. Opening print popup...');
      openInvoicePrintWindow(mergedRecord);
    }else{
      toast('Invoice saved successfully.');
      if(idOf(mergedRecord)) setTimeout(()=>{ window.location.href='invoices.html'; }, 350);
    }
    await safeAfterBusinessSave();
    return mergedRecord;
  }catch(err){
    setInvoiceSaving(form, false);
    if(options.printWindow && !options.printWindow.closed) options.printWindow.close();
    toast(err.message || 'Failed to save invoice.','error');
    return null;
  }
}
function bindInvoiceForm(content, invoiceId){
  const form=qs('#invoiceForm',content);
  const update = () => {
    const items = collectItems('#invoiceItemsBody');
    const customerName = form.customer.value;
    const prev = calcPreviousDueForCustomer(customerName, invoiceId||'');
    form.previousDue.value = prev;
    const t = invoiceTotals(items, form.discount.value, form.paid.value, prev);
    const invoiceTotalsBox = qs('#invoiceTotalsBox',content);
    const invoiceDueBox = qs('#invoiceDueBox',content);
    if(invoiceTotalsBox) invoiceTotalsBox.innerHTML = `<div class="total-row"><span>Subtotal</span><strong>${money(t.subtotal)}</strong></div><div class="total-row"><span>Discount</span><strong>${money(n(form.discount.value))}</strong></div><div class="total-row"><span>Previous Due</span><strong>${money(prev)}</strong></div><div class="total-row"><span>Grand Total</span><strong>${money(t.totalPayable)}</strong></div><div class="total-row"><span>Paid Amount</span><strong>${money(n(form.paid.value))}</strong></div>`;
    if(invoiceDueBox) invoiceDueBox.innerHTML = `<div class="due-indicator ${t.remainingDue>=0?'due':'advance'}"><span>${t.remainingDue>=0?'Current Invoice Due':'Advance Balance'}</span><span>${money(Math.abs(t.remainingDue))}</span></div>`;
    updateItemTotals('#invoiceItemsBody');
  };
  content.addEventListener('input', e=>{ if(e.target.matches('input,textarea,select')){ autoFillCustomer(form); update(); }});
  const addInvoiceItemRow = () => { qs('#invoiceItemsBody',content).insertAdjacentHTML('beforeend', itemRowHtml({name:'',qty:1,price:0}, qs('#invoiceItemsBody',content).children.length, 'invoice')); update(); };
  qs('#addInvoiceItem',content).onclick = addInvoiceItemRow;
  bindItemEnterNext(content, '#invoiceItemsBody', addInvoiceItemRow);
  bindInvoiceStockSuggestions(content);
  bindMistriReferenceSuggestions(content);
  qs('#invoiceItemsBody',content).onclick = e => { if(e.target.closest('.remove-item')){ const rows=qsa('tr', qs('#invoiceItemsBody',content)); if(rows.length>1) e.target.closest('tr').remove(); renumberRows(qs('#invoiceItemsBody',content)); update(); }};
  form.onsubmit=async e=>{ e.preventDefault(); await saveInvoiceFromForm(form, invoiceId, {printMode:false}); };
  const savePrintBtn = qs('#savePrintInvoiceBtn', content);
  if(savePrintBtn) savePrintBtn.onclick = async () => {
    if(!hasPerm('sales.print')){ toast('You do not have permission to print invoice.','error'); return; }
    await saveInvoiceFromForm(form, invoiceId, {printMode:true});
  };
  const printExisting = qs('#printExistingInvoiceBtn', content);
  if(printExisting) printExisting.onclick = () => printInvoice(invoiceId);
  update();
}

// ==========================================
// Sales Return / Customer Product Return Module
// ==========================================

async function loadSalesReturns(){
  try {
    const res = await api('/sales-returns');
    state.salesReturns = (res && res.data) || (Array.isArray(res) ? res : []);
    renderSalesReturns();
  } catch(err) {
    console.error('Failed to load sales returns:', err);
    toast(err.message || 'Failed to load sales returns', 'error');
  }
}

function renderSalesReturns(){
  const tableBody = qs('#returnTableBody');
  if(!tableBody) return;
  const q = lower(qs('#returnSearch')?.value || '');
  const data = (state.salesReturns || []).filter(r => {
    const retNo = lower(r.returnNumber || '');
    const invNo = lower(r.invoiceDisplayId || idOf(r.invoice) || '');
    const cust = lower(r.customer?.name || r.customerName || (typeof r.customer === 'string' ? r.customer : '') || '');
    const reason = lower(r.reason || '');
    const status = lower(r.status || '');
    return !q || retNo.includes(q) || invNo.includes(q) || cust.includes(q) || reason.includes(q) || status.includes(q);
  });

  tableBody.innerHTML = data.length ? data.map((ret) => {
    const retId = idOf(ret);
    const dateStr = formatDate(ret.returnDate || ret.createdAt);
    const retNo = escapeHtml(ret.returnNumber || '-');
    const invNo = escapeHtml(ret.invoiceDisplayId || (ret.invoice ? (ret.invoice.invoiceId || idOf(ret.invoice)) : '-'));
    const custName = escapeHtml(ret.customer?.name || ret.customerName || (typeof ret.customer === 'string' ? ret.customer : '-') || '-');
    const totalAmt = money(ret.grossReturnAmount || 0);
    const dueAdj = money(ret.dueAdjustment || 0);
    const refund = money(ret.refundAmount || 0);
    const method = escapeHtml(ret.refundMethod || 'None');
    const isCompleted = (ret.status || 'Completed') === 'Completed';
    const statusBadge = isCompleted 
      ? '<span class="status-badge paid">Completed</span>'
      : '<span class="status-badge due">Cancelled</span>';

    const viewBtn = hasPerm('sales_returns.view') 
      ? `<button class="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1" title="View Details" onclick="showReturnDetails('${escapeHtml(retId)}')"><i class="bi bi-eye"></i><span class="d-none d-lg-inline">View</span></button>` 
      : '';
    const printBtn = hasPerm('sales_returns.print') 
      ? `<button class="btn btn-sm btn-outline-dark d-inline-flex align-items-center gap-1" title="Print Return Voucher" onclick="printReturnVoucher('${escapeHtml(retId)}')"><i class="bi bi-printer"></i><span class="d-none d-lg-inline">Print</span></button>` 
      : '';
    const cancelBtn = (isCompleted && hasPerm('sales_returns.cancel')) 
      ? `<button class="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1" title="Cancel Return" onclick="cancelSalesReturn('${escapeHtml(retId)}')"><i class="bi bi-x-circle"></i><span class="d-none d-lg-inline">Cancel</span></button>` 
      : '';

    return `<tr>
      <td><strong>${retNo}</strong></td>
      <td>${dateStr}</td>
      <td>${invNo}</td>
      <td>${custName}</td>
      <td><strong>${totalAmt}</strong></td>
      <td>${dueAdj}</td>
      <td>${refund}</td>
      <td><span class="badge bg-light text-dark border">${method}</span></td>
      <td>${statusBadge}</td>
      <td><div class="invoice-action-group">${viewBtn}${printBtn}${cancelBtn}</div></td>
    </tr>`;
  }).join('') : '<tr><td colspan="10" class="text-center text-muted py-4">No sales returns found.</td></tr>';
}

async function openReturnModal(invoiceId){
  if(!hasPerm('sales_returns.create')){
    toast('You do not have permission to create sales returns.', 'error');
    return;
  }
  try {
    const [invRes, banksRes, mobileRes] = await Promise.all([
      api(`/sales-returns/invoice/${encodeURIComponent(invoiceId)}/returnable-items`),
      (hasPerm('bank.view') || hasPerm('bank.create')) ? api('/banks').catch(() => []) : Promise.resolve([]),
      (hasPerm('mobile_banking.view') || hasPerm('mobile_banking.create')) ? api('/mobile-banking/accounts').catch(() => []) : Promise.resolve([])
    ]);

    const data = invRes?.data || invRes;
    if(!data || !data.invoiceId){
      toast('Could not load invoice returnable items.', 'error');
      return;
    }

    const banks = (Array.isArray(banksRes) ? banksRes : banksRes?.data) || [];
    const mobileAccounts = (Array.isArray(mobileRes) ? mobileRes : mobileRes?.data) || [];

    const items = data.items || [];
    const hasReturnable = items.some(it => it.remainingReturnableQty > 0);

    const rows = items.map((it, idx) => {
      const disabled = it.remainingReturnableQty <= 0;
      const color = [it.color_name, it.color_code].filter(Boolean).join(' / ') || '-';
      const sizeOrUnit = [it.size, it.unit].filter(Boolean).join(' • ') || '-';
      return `<tr class="${disabled ? 'table-light text-muted' : ''}" data-idx="${idx}">
        <td>${idx + 1}</td>
        <td>
          <strong class="d-block text-dark">${escapeHtml(it.productName || 'Item')}</strong>
          <small class="d-block text-muted">${escapeHtml(it.brand || '-')} • ${escapeHtml(sizeOrUnit)} • ${escapeHtml(color)}</small>
        </td>
        <td class="text-center fw-semibold">${it.soldQty}</td>
        <td class="text-center text-muted">${it.alreadyReturnedQty}</td>
        <td class="text-center"><strong class="badge ${it.remainingReturnableQty > 0 ? 'bg-success-subtle text-success border border-success' : 'bg-secondary'}">${it.remainingReturnableQty}</strong></td>
        <td style="width: 105px;">
          <input type="number" class="form-control form-control-sm return-qty-input text-end fw-bold" 
            data-idx="${idx}"
            data-price="${n(it.originalSalePrice)}" 
            data-max="${it.remainingReturnableQty}" 
            min="0" max="${it.remainingReturnableQty}" 
            value="0" step="any" ${disabled ? 'disabled' : ''}>
        </td>
        <td class="text-end">${money(it.originalSalePrice)}</td>
        <td class="text-end fw-bold return-row-total" id="returnRowTotal_${idx}">${money(0)}</td>
        <td style="width: 130px;">
          <select class="form-select form-select-sm return-condition-select" data-idx="${idx}" ${disabled ? 'disabled' : ''}>
            <option value="Good" selected>Good</option>
            <option value="Damaged">Damaged</option>
            <option value="Defective">Defective</option>
            <option value="Expired">Expired</option>
          </select>
        </td>
      </tr>`;
    }).join('') || '<tr><td colspan="9" class="text-center text-muted py-4">No items found on invoice.</td></tr>';

    const custDue = Math.max(0, n(data.customerCurrentDue));
    const isRegisteredCustomer = Boolean(data.customer && !/walk-in|cash customer/i.test(String(data.customer)));

    // Only show refund methods backed by implemented modules
    const methodOptions = [];
    if (custDue > 0) {
      methodOptions.push({ value: 'Reduce Customer Due', label: 'Reduce Customer Due' });
    }
    methodOptions.push({ value: 'Cash Refund', label: 'Cash Refund' });
    if ((hasPerm('bank.view') || hasPerm('bank.create')) && banks.length > 0) {
      methodOptions.push({ value: 'Bank Refund', label: 'Bank Refund' });
    }
    if ((hasPerm('mobile_banking.view') || hasPerm('mobile_banking.create')) && mobileAccounts.length > 0) {
      methodOptions.push({ value: 'Mobile Banking Refund', label: 'Mobile Banking Refund' });
    }
    if (isRegisteredCustomer) {
      methodOptions.push({ value: 'Store Credit', label: 'Store Credit' });
    }

    const defaultMethod = custDue > 0 ? 'Reduce Customer Due' : 'Cash Refund';

    const methodOptionsHtml = methodOptions.map(m => `<option value="${escapeHtml(m.value)}" ${m.value === defaultMethod ? 'selected' : ''}>${escapeHtml(m.label)}</option>`).join('');

    const bankOptionsHtml = '<option value="">Select Bank Account...</option>' + banks.map(b => `<option value="${idOf(b)}">${escapeHtml(b.bankName)} - ${escapeHtml(b.accountNumber)} (${escapeHtml(b.accountName)})</option>`).join('');

    const mobileOptionsHtml = '<option value="">Select Mobile Account...</option>' + mobileAccounts.map(m => `<option value="${idOf(m)}">${escapeHtml(m.provider)} - ${escapeHtml(m.accountNumber)} (${escapeHtml(m.accountName || m.accountType)})</option>`).join('');

    const html = `
      <div class="sales-return-form-wrapper">
        <div class="return-modal-header-card mb-3">
          <div class="return-modal-header-grid">
            <div class="info-col">
              <span>Customer</span>
              <strong>${escapeHtml(data.customer || 'Walk-in Customer')}</strong>
              <small class="text-muted d-block">${escapeHtml(data.customerPhone || '-')}</small>
            </div>
            <div class="info-col">
              <span>Invoice Number</span>
              <strong>#${escapeHtml(data.invoiceDisplayId || String(data.invoiceId))}</strong>
            </div>
            <div class="info-col">
              <span>Invoice Date</span>
              <strong>${formatDate(data.invoiceDate)}</strong>
            </div>
            <div class="info-col">
              <span>Customer Current Due</span>
              <strong class="text-danger" id="returnCustomerCurrentDue">${money(custDue)}</strong>
            </div>
          </div>
        </div>

        ${!hasReturnable ? `<div class="alert alert-warning py-2 mb-3"><i class="bi bi-info-circle me-1"></i> All products from this invoice have already been returned.</div>` : ''}

        <div class="table-responsive mb-3">
          <table class="table table-sm align-middle table-hover border">
            <thead class="table-light">
              <tr>
                <th style="width: 40px;">SL</th>
                <th>Product</th>
                <th class="text-center" style="width: 90px;">Sold Qty</th>
                <th class="text-center" style="width: 110px;">Already Returned</th>
                <th class="text-center" style="width: 120px;">Available to Return</th>
                <th style="width: 105px;">Return Qty</th>
                <th class="text-end" style="width: 110px;">Original Rate</th>
                <th class="text-end" style="width: 115px;">Return Total</th>
                <th style="width: 130px;">Condition</th>
              </tr>
            </thead>
            <tbody id="returnModalItemBody">
              ${rows}
            </tbody>
          </table>
        </div>

        <div class="sales-return-summary-card card p-3 mb-3 border">
          <div class="row g-3">
            <div class="col-lg-6">
              <div class="p-3 bg-light rounded-3 border h-100">
                <h6 class="fw-bold mb-3 d-flex align-items-center gap-2">
                  <i class="bi bi-calculator text-primary"></i> Return Financial Preview
                </h6>
                <div class="d-flex justify-content-between align-items-center py-2 border-bottom">
                  <span class="text-muted fw-semibold">Gross Return:</span>
                  <strong id="modalGrossReturn" class="fs-6 text-dark">৳0.00</strong>
                </div>
                <div class="d-flex justify-content-between align-items-center py-2 border-bottom">
                  <span class="text-muted fw-semibold">Customer Current Due:</span>
                  <strong id="modalCustomerCurrentDue" class="text-danger">${money(custDue)}</strong>
                </div>
                <div class="d-flex justify-content-between align-items-center py-2 border-bottom">
                  <span class="text-muted fw-semibold">Due Adjustment:</span>
                  <strong id="modalDueAdjustment" class="text-success">-৳0.00</strong>
                </div>
                <div class="d-flex justify-content-between align-items-center py-2">
                  <span class="text-muted fw-semibold">Remaining Refund:</span>
                  <strong id="modalRemainingRefund" class="fs-6 text-primary">৳0.00</strong>
                </div>
              </div>
            </div>

            <div class="col-lg-6">
              <div class="p-3 border rounded-3 h-100 d-flex flex-column justify-content-between">
                <div>
                  <h6 class="fw-bold mb-3 d-flex align-items-center gap-2">
                    <i class="bi bi-wallet2 text-primary"></i> Settlement & Reason
                  </h6>
                  <div class="mb-3">
                    <label class="form-label small fw-bold mb-1" for="modalRefundMethod">Refund Method</label>
                    <select id="modalRefundMethod" class="form-select form-select-sm">
                      ${methodOptionsHtml}
                    </select>
                  </div>

                  <div id="modalBankSelectWrap" class="mb-3" style="display: none;">
                    <label class="form-label small fw-bold mb-1" for="modalBankSelect">Bank Account</label>
                    <select id="modalBankSelect" class="form-select form-select-sm">
                      ${bankOptionsHtml}
                    </select>
                  </div>

                  <div id="modalMobileSelectWrap" class="mb-3" style="display: none;">
                    <label class="form-label small fw-bold mb-1" for="modalMobileSelect">Mobile Banking Account</label>
                    <select id="modalMobileSelect" class="form-select form-select-sm">
                      ${mobileOptionsHtml}
                    </select>
                  </div>

                  <div class="mb-0">
                    <label class="form-label small fw-bold mb-1" for="modalReturnReason">Reason</label>
                    <input type="text" id="modalReturnReason" class="form-control form-control-sm" placeholder="e.g. Defective seal, Damaged goods, Expired, Customer exchange">
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="modal-action-footer">
          <button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Cancel</button>
          <button class="btn btn-primary" type="button" id="modalSubmitReturnBtn" ${!hasReturnable ? 'disabled' : ''}>
            <i class="bi bi-check-circle me-1"></i> Confirm & Complete Return
          </button>
        </div>
      </div>
    `;

    openModal(`Customer Product Return — #${escapeHtml(data.invoiceDisplayId || String(data.invoiceId))}`, html, {
      onShow: (content, modal) => {
        setupReturnModalInteractions(content, data, modal, banks, mobileAccounts, methodOptions);
      }
    });
  } catch(err) {
    console.error('Error opening return modal:', err);
    toast(err.message || 'Failed to open return modal', 'error');
  }
}

function setupReturnModalInteractions(content, data, modal, banks = [], mobileAccounts = [], methodOptions = []){
  const itemInputs = qsa('.return-qty-input', content);
  const methodSelect = qs('#modalRefundMethod', content);
  const bankWrap = qs('#modalBankSelectWrap', content);
  const bankSelect = qs('#modalBankSelect', content);
  const mobileWrap = qs('#modalMobileSelectWrap', content);
  const mobileSelect = qs('#modalMobileSelect', content);
  const submitBtn = qs('#modalSubmitReturnBtn', content);

  const recalc = () => {
    let grossReturn = 0;
    itemInputs.forEach(input => {
      const idx = input.dataset.idx;
      const max = n(input.dataset.max);
      let qty = parseQty(input.value);
      if(qty < 0) { qty = 0; input.value = 0; }
      if(qty > max) { qty = max; input.value = max; }
      const price = n(input.dataset.price);
      const lineTotal = qty * price;
      grossReturn += lineTotal;
      const rowTotalEl = qs(`#returnRowTotal_${idx}`, content);
      if(rowTotalEl) rowTotalEl.textContent = money(lineTotal);
    });

    const currentDue = Math.max(0, n(data.customerCurrentDue));
    const dueAdj = Math.min(currentDue, grossReturn);
    const remainingReturn = Math.max(0, grossReturn - dueAdj);

    const grossEl = qs('#modalGrossReturn', content);
    if(grossEl) grossEl.textContent = money(grossReturn);

    const dueAdjEl = qs('#modalDueAdjustment', content);
    if(dueAdjEl) dueAdjEl.textContent = `-${money(dueAdj)}`;

    const remEl = qs('#modalRemainingRefund', content);
    if(remEl) remEl.textContent = money(remainingReturn);

    if(methodSelect){
      if(remainingReturn > 0 && methodSelect.value === 'Reduce Customer Due'){
        const fallback = methodOptions.find(m => m.value !== 'Reduce Customer Due')?.value || 'Cash Refund';
        methodSelect.value = fallback;
      } else if(remainingReturn === 0 && grossReturn > 0 && currentDue > 0 && methodOptions.some(m => m.value === 'Reduce Customer Due')){
        methodSelect.value = 'Reduce Customer Due';
      }
    }
    updateMethodViews();
  };

  itemInputs.forEach(input => {
    input.oninput = recalc;
  });

  const updateMethodViews = () => {
    const val = methodSelect ? methodSelect.value : '';
    const isBank = val === 'Bank Refund';
    const isMobile = val === 'Mobile Banking Refund';

    if(bankWrap) bankWrap.style.display = isBank ? '' : 'none';
    if(mobileWrap) mobileWrap.style.display = isMobile ? '' : 'none';
  };

  if(methodSelect) methodSelect.onchange = updateMethodViews;
  updateMethodViews();

  submitBtn.onclick = async () => {
    const returnItems = [];
    itemInputs.forEach(input => {
      const idx = input.dataset.idx;
      const it = data.items[idx];
      const qty = parseQty(input.value);
      if(qty > 0 && it){
        const condSelect = qs(`.return-condition-select[data-idx="${idx}"]`, content);
        const cond = condSelect ? condSelect.value : 'Good';
        returnItems.push({
          invoiceItemId: it.invoiceItemId,
          productId: it.productId,
          product_id: it.product_id,
          productName: it.productName,
          barcode: it.barcode,
          returnQty: qty,
          condition: cond,
          stockAction: cond === 'Good' ? 'RESTOCK' : 'QUARANTINE_NON_SELLABLE'
        });
      }
    });

    if(!returnItems.length){
      toast('Please enter return quantity greater than 0 for at least one item.', 'error');
      return;
    }

    const method = methodSelect ? methodSelect.value : 'Cash Refund';
    const isBank = method === 'Bank Refund';
    const isMobile = method === 'Mobile Banking Refund';

    if(isBank && (!bankSelect || !bankSelect.value)){
      toast('Please select a Bank Account for Bank Refund.', 'error');
      return;
    }
    if(isMobile && (!mobileSelect || !mobileSelect.value)){
      toast('Please select a Mobile Banking Account for Mobile Banking Refund.', 'error');
      return;
    }

    const payload = {
      invoiceId: data.invoiceId,
      items: returnItems,
      refundMethod: method,
      bankAccount: isBank ? bankSelect.value : undefined,
      mobileAccount: isMobile ? mobileSelect.value : undefined,
      reason: qs('#modalReturnReason', content)?.value?.trim() || ''
    };

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Processing Return...';

    try {
      const res = await api('/sales-returns', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      closeModal();
      const returnNumber = res?.data?.returnNumber || res?.returnNumber || '';
      toast(`Sales return ${returnNumber} created successfully!`, 'success');

      // Refresh the invoice workspace from the committed return.
      if(window.invoiceWorkspace){
        const viewedInvoice = new URLSearchParams(location.search).get('view');
        if(viewedInvoice) await window.invoiceWorkspace.showDetails(viewedInvoice);
        else renderInvoices();
      } else {
        await loadNextPagedList('invoices', true);
      }
      const returnsView = qs('#salesReturnsView');
      if(returnsView && returnsView.style.display !== 'none'){
        await loadSalesReturns();
      }

      // Offer voucher print
      const createdId = res?.data?._id || res?._id;
      if(createdId){
        setTimeout(() => {
          printReturnVoucher(createdId);
        }, 500);
      }
    } catch(err){
      console.error('Failed to create sales return:', err);
      toast(err.message || 'Failed to complete sales return', 'error');
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="bi bi-check-circle me-1"></i> Confirm & Complete Return';
    }
  };
}

async function showReturnDetails(returnId){
  if(!hasPerm('sales_returns.view')){
    toast('You do not have permission to view sales return details.', 'error');
    return;
  }
  try {
    const res = await api(`/sales-returns/${returnId}`);
    const ret = res?.data || res;
    if(!ret){
      toast('Sales return record not found.', 'error');
      return;
    }

    const isCompleted = (ret.status || 'Completed') === 'Completed';
    const statusBadge = isCompleted 
      ? '<span class="status-badge paid">Completed</span>'
      : '<span class="status-badge due">Cancelled</span>';

    const items = (ret.items || []).map((it, i) => {
      const conditionBadge = it.condition === 'Good' 
        ? '<span class="badge bg-success">Good (Restocked)</span>'
        : `<span class="badge bg-danger">${escapeHtml(it.condition || 'Damaged')} (Quarantined)</span>`;
      return `<tr>
        <td>${i + 1}</td>
        <td><strong>${escapeHtml(it.productName || 'Item')}</strong></td>
        <td>${it.returnQty}</td>
        <td>${money(it.originalSalePrice)}</td>
        <td><strong>${money(it.returnAmount)}</strong></td>
        <td>${conditionBadge}</td>
      </tr>`;
    }).join('') || '<tr><td colspan="6" class="text-center text-muted">No items recorded.</td></tr>';

    const customerName = escapeHtml(ret.customer?.name || ret.customerName || (typeof ret.customer === 'string' ? ret.customer : '-') || '-');
    const customerPhone = escapeHtml(ret.customerPhone || ret.customer?.phone || '-');

    const html = `
      <div class="sales-return-view-wrapper">
        <div class="invoice-view-header mb-3">
          <div>
            <span class="invoice-view-label">Customer Return Voucher</span>
            <h3>${escapeHtml(ret.returnNumber || '-')}</h3>
            <p>${formatDate(ret.returnDate || ret.createdAt)} • Invoice: <strong>#${escapeHtml(ret.invoiceDisplayId || idOf(ret.invoice) || '-')}</strong></p>
          </div>
          ${statusBadge}
        </div>

        <div class="row g-3 mb-3">
          <div class="col-lg-6">
            <div class="card p-3 h-100 bg-light border">
              <h6 class="fw-bold mb-2">Customer Information</h6>
              <p class="mb-1"><strong>Name:</strong> ${customerName}</p>
              <p class="mb-1"><strong>Phone:</strong> ${customerPhone}</p>
              <p class="mb-1"><strong>Return Reason:</strong> ${escapeHtml(ret.reason || 'Not specified')}</p>
              ${ret.status === 'Cancelled' ? `<div class="alert alert-danger py-1 px-2 mt-2 mb-0 small"><strong>Cancelled:</strong> ${escapeHtml(ret.cancelReason || 'Cancelled by user')} (${formatDate(ret.cancelledAt)})</div>` : ''}
            </div>
          </div>
          <div class="col-lg-6">
            <div class="card p-3 h-100 border">
              <h6 class="fw-bold mb-2">Financial Summary</h6>
              <div class="d-flex justify-content-between py-1 border-bottom">
                <span>Gross Return Total:</span>
                <strong>${money(ret.grossReturnAmount || 0)}</strong>
              </div>
              <div class="d-flex justify-content-between py-1 border-bottom">
                <span>Customer Due Adjustment:</span>
                <strong class="text-success">-${money(ret.dueAdjustment || 0)}</strong>
              </div>
              <div class="d-flex justify-content-between py-1 border-bottom">
                <span>Refund Paid:</span>
                <strong class="text-primary">${money(ret.refundAmount || 0)}</strong>
              </div>
              <div class="d-flex justify-content-between py-1 border-bottom">
                <span>Refund Method:</span>
                <span>${escapeHtml(ret.refundMethod || 'None')}</span>
              </div>
              ${n(ret.storeCreditAmount) > 0 ? `<div class="d-flex justify-content-between py-1"><span>Store Credit Added:</span><strong class="text-info">${money(ret.storeCreditAmount)}</strong></div>` : ''}
            </div>
          </div>
        </div>

        <div class="card p-3 border mb-3">
          <h6 class="fw-bold mb-2">Returned Products</h6>
          <div class="table-responsive">
            <table class="table table-bordered table-sm align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th>SL</th>
                  <th>Product</th>
                  <th>Return Qty</th>
                  <th>Unit Price</th>
                  <th>Return Total</th>
                  <th>Condition & Stock</th>
                </tr>
              </thead>
              <tbody>${items}</tbody>
            </table>
          </div>
        </div>

        <div class="modal-action-footer">
          <button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Close</button>
          ${hasPerm('sales_returns.print') ? `<button class="btn btn-outline-dark" type="button" onclick="printReturnVoucher('${escapeHtml(returnId)}')"><i class="bi bi-printer me-1"></i> Print Voucher</button>` : ''}
          ${(isCompleted && hasPerm('sales_returns.cancel')) ? `<button class="btn btn-danger" type="button" onclick="cancelSalesReturn('${escapeHtml(returnId)}')"><i class="bi bi-x-circle me-1"></i> Cancel Return</button>` : ''}
        </div>
      </div>
    `;

    openModal(`Sales Return Details — ${escapeHtml(ret.returnNumber)}`, html);
  } catch(err){
    console.error('Error viewing sales return:', err);
    toast(err.message || 'Failed to load sales return details', 'error');
  }
}

function buildSalesReturnPrintHtml(ret){
  const items = (ret.items || []).map((it, i) => {
    return `<tr>
      <td style="text-align:center">${i + 1}</td>
      <td><strong>${escapeHtml(it.productName || 'Item')}</strong></td>
      <td style="text-align:center">${it.returnQty}</td>
      <td style="text-align:right">${money(it.originalSalePrice)}</td>
      <td style="text-align:right">${money(it.returnAmount)}</td>
      <td style="text-align:center">${escapeHtml(it.condition || 'Good')}</td>
    </tr>`;
  }).join('');

  const customerName = escapeHtml(ret.customer?.name || ret.customerName || (typeof ret.customer === 'string' ? ret.customer : '-') || '-');
  const customerPhone = escapeHtml(ret.customerPhone || ret.customer?.phone || '-');

  return `
    <div class="sales-return-voucher-print">
      <div class="sales-return-voucher-header">
        <div>
          <h2>M/S LITON TRADERS</h2>
          <p>Gaibandha Main Branch • Paints, Hardware & Building Solutions</p>
          <p>Phone: 01712-000000 • Email: contact@mslitontraders.com</p>
        </div>
        <div style="text-align:right">
          <h3 style="margin:0;font-size:16px;color:#5B4FE8">SALES RETURN VOUCHER</h3>
          <p style="margin:4px 0 0;font-weight:700">#${escapeHtml(ret.returnNumber || '-')}</p>
          <p style="margin:2px 0 0;color:#71717A">${formatDate(ret.returnDate || ret.createdAt)}</p>
        </div>
      </div>

      <div class="sales-return-voucher-meta">
        <div>
          <span>Customer Details:</span>
          <strong>${customerName}</strong>
          <div>Phone: ${customerPhone}</div>
        </div>
        <div style="text-align:right">
          <span>Original Invoice:</span>
          <strong>#${escapeHtml(ret.invoiceDisplayId || (ret.invoice ? (ret.invoice.invoiceId || idOf(ret.invoice)) : '-'))}</strong>
          <div>Status: <strong>${escapeHtml(ret.status || 'Completed')}</strong></div>
        </div>
      </div>

      <table class="sales-return-voucher-table">
        <thead>
          <tr>
            <th style="width:40px;text-align:center">SL</th>
            <th>Item Description</th>
            <th style="width:70px;text-align:center">Qty</th>
            <th style="width:100px;text-align:right">Unit Price</th>
            <th style="width:110px;text-align:right">Return Total</th>
            <th style="width:90px;text-align:center">Condition</th>
          </tr>
        </thead>
        <tbody>
          ${items}
        </tbody>
      </table>

      <div class="sales-return-voucher-summary">
        <div><span>Gross Return Value:</span><strong>${money(ret.grossReturnAmount || 0)}</strong></div>
        <div><span>Due Adjusted:</span><strong>-${money(ret.dueAdjustment || 0)}</strong></div>
        <div><span>Refund Paid:</span><strong>${money(ret.refundAmount || 0)}</strong></div>
        <div><span>Refund Method:</span><span>${escapeHtml(ret.refundMethod || 'None')}</span></div>
        ${n(ret.storeCreditAmount) > 0 ? `<div><span>Store Credit:</span><strong>${money(ret.storeCreditAmount)}</strong></div>` : ''}
        <div class="total-row"><span>Net Settlement:</span><strong>${money(ret.grossReturnAmount || 0)}</strong></div>
      </div>

      ${ret.reason ? `<div style="font-size:12px;margin-bottom:20px;color:#52525B"><strong>Return Reason / Note:</strong> ${escapeHtml(ret.reason)}</div>` : ''}

      <div class="sales-return-voucher-signatures">
        <div>Customer Signature</div>
        <div>Authorized Signatory</div>
      </div>
    </div>
  `;
}

async function printReturnVoucher(returnId){
  if(!hasPerm('sales_returns.print')){
    toast('You do not have permission to print return vouchers.', 'error');
    return;
  }
  try {
    let ret = (state.salesReturns || []).find(r => idOf(r) === returnId);
    if(!ret || !ret.items || !ret.items.length){
      const res = await api(`/sales-returns/${returnId}`);
      ret = res?.data || res;
    }
    if(!ret){
      toast('Return record not found.', 'error');
      return;
    }

    const mount = ensureDirectInvoicePrintMount();
    const html = buildSalesReturnPrintHtml(ret);
    mount.innerHTML = html;
    document.body.classList.add('invoice-direct-printing');
    setTimeout(() => {
      try { window.print(); }
      catch(err){ console.warn('Print error:', err); }
      setTimeout(() => {
        document.body.classList.remove('invoice-direct-printing');
        mount.innerHTML = '';
      }, 900);
    }, 160);
  } catch(err){
    console.error('Failed to print return voucher:', err);
    toast(err.message || 'Failed to print voucher', 'error');
  }
}

async function cancelSalesReturn(returnId){
  if(!hasPerm('sales_returns.cancel')){
    toast('You do not have permission to cancel sales returns.', 'error');
    return;
  }
  const reason = prompt('Please enter cancellation reason for this sales return (optional):');
  if(reason === null) return; // User clicked Cancel in prompt

  try {
    await api(`/sales-returns/${returnId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason.trim() || 'Cancelled by authorized user' })
    });
    toast('Sales return cancelled successfully. Stock and balance restored.', 'success');
    closeModal();
    await loadSalesReturns();
    if(qs('#invoicesView')?.style.display !== 'none'){
      await loadNextPagedList('invoices', true);
    }
  } catch(err){
    console.error('Failed to cancel sales return:', err);
    toast(err.message || 'Failed to cancel sales return', 'error');
  }
}

function autoFillCustomer(form){
  const c=state.customers.find(x=>sameName(x.name, form.customer.value));
  if(c){ if(!form.phone.value) form.phone.value=c.phone||''; if(!form.address.value) form.address.value=c.address||''; }
}
function normalizeContactNumber(value){
  return String(value || '').replace(/\D/g, '').trim();
}
function localContactNumber(value){
  let digits = normalizeContactNumber(value);
  if(!digits) return '';
  if(digits.startsWith('880') && digits.length >= 13) digits = '0' + digits.slice(3);
  if(digits.length === 10 && digits.startsWith('1')) digits = '0' + digits;
  if(digits.length > 11 && digits.slice(-10).startsWith('1')) digits = '0' + digits.slice(-10);
  return digits;
}
function contactMatchKey(value){
  const local = localContactNumber(value);
  const digits = local || normalizeContactNumber(value);
  if(!digits) return '';
  return digits.length > 10 ? digits.slice(-10) : digits;
}
function mistriOptionsForReference(){
  return state.mistris.map(m => {
    const phone = normalizeContactNumber(m.phone);
    if(!phone) return '';
    const label = `${m.name || 'Mistri'} | ${phone} | ${m.category || 'general'}`;
    return `<option value="${escapeHtml(phone)}">${escapeHtml(label)}</option>`;
  }).join('');
}

function mistriReferenceSuggestionHtml(m){
  const phone = normalizeContactNumber(m.phone);
  const img = getMistriProfilePhoto(m);
  const avatar = img
    ? `<span class="ref-mistri-avatar"><img src="${escapeHtml(img)}" alt="${escapeHtml(m.name || 'Mistri')}" loading="lazy"></span>`
    : `<span class="ref-mistri-avatar ref-letter">${escapeHtml((m.name || '?')[0]).toUpperCase()}</span>`;
  return `<button type="button" class="ref-mistri-item" data-phone="${escapeHtml(phone)}">${avatar}<span class="ref-mistri-info"><strong>${escapeHtml(m.name || 'Unnamed Mistri')}</strong><small>${escapeHtml(phone || 'No phone')} • ${escapeHtml(m.category || 'general')}</small></span></button>`;
}
async function searchReferenceMistris(term){
  const clean = String(term || '').trim();
  const localMatches = state.mistris.filter(m => {
    const text = `${m.name || ''} ${m.phone || ''} ${m.category || ''} ${m.email || ''}`.toLowerCase();
    return !clean || text.includes(clean.toLowerCase()) || normalizeContactNumber(m.phone).includes(normalizeContactNumber(clean));
  }).slice(0, 8);
  if(clean.length < 2) return localMatches;
  try{
    const params = new URLSearchParams({search: clean, limit: '8'});
    const response = await api(`/mistris/reference-search?${params.toString()}`);
    const remote = unwrapResponse(response) || [];
    if(Array.isArray(remote) && remote.length){
      const oldIds = new Set(state.mistris.map(idOf));
      state.mistris = [...state.mistris, ...remote.filter(m => !oldIds.has(idOf(m)))];
      syncMistriImageCacheFromServer();
      return remote;
    }
  }catch(err){
    console.warn('Mistri reference search fallback:', err.message);
  }
  return localMatches;
}
function bindMistriReferenceSuggestions(content){
  const input = qs('[name="mistriReferencePhone"]', content);
  const box = qs('#mistriReferenceSuggestBox', content);
  if(!input || !box) return;
  let timer = null;
  const hide = () => { box.innerHTML = ''; box.classList.remove('show'); };
  const render = async () => {
    const value = input.value.trim();
    const list = await searchReferenceMistris(value);
    if(!list.length){
      box.innerHTML = `<div class="ref-mistri-empty">No mistri found</div>`;
      box.classList.add('show');
      return;
    }
    box.innerHTML = list.map(mistriReferenceSuggestionHtml).join('');
    box.classList.add('show');
  };
  input.addEventListener('focus', () => render());
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(render, 220);
  });
  input.addEventListener('keydown', e => { if(e.key === 'Escape') hide(); });
  box.addEventListener('mousedown', e => {
    const item = e.target.closest('.ref-mistri-item');
    if(!item) return;
    e.preventDefault();
    input.value = item.dataset.phone || '';
    input.dispatchEvent(new Event('input', {bubbles:true}));
    hide();
  });
  document.addEventListener('mousedown', e => {
    if(!content.contains(e.target)) return;
    if(e.target !== input && !box.contains(e.target)) hide();
  }, {capture:true});
}

function referencedMistriByPhone(phone){
  const clean = normalizeContactNumber(phone);
  if(!clean) return null;
  const key = contactMatchKey(clean);
  return state.mistris.find(m => contactMatchKey(m.phone) === key || normalizeContactNumber(m.phone) === clean) || null;
}
function mistriInvoiceReferenceFields(inv={}){
  const phone = inv.mistriReferencePhone || inv.referenceMistriPhone || inv.referencePhone || inv.mistriPhone || '';
  const mistri = referencedMistriByPhone(phone);
  return {
    mistriReferencePhone: normalizeContactNumber(phone),
    mistriReferenceName: inv.mistriReferenceName || inv.referenceMistriName || (mistri ? mistri.name : '')
  };
}

async function persistMistriRewardSync(){
  try{
    const synced = await api('/mistris/sync-rewards', {method:'POST', body:JSON.stringify({})});
    const list = unwrapResponse(synced) || synced?.data;
    if(Array.isArray(list)){
      state.mistris = list;
      if(page === 'mistris' && typeof renderMistris === 'function') renderMistris();
  if(page === 'expenses' && typeof renderExpenses === 'function') renderExpenses();
  if(page === 'stock' && typeof renderStock === 'function') renderStock();
    }
    return Array.isArray(list) ? list : state.mistris;
  }catch(err){
    console.warn('Mistri database reward sync skipped:', err.message || err);
    return state.mistris;
  }
}
async function refreshSingleMistriFromDatabase(mistriId){
  if(!mistriId) return null;
  try{
    const fresh = await api(`/mistris/${encodeURIComponent(mistriId)}`);
    const mistri = fresh?.data || fresh?.result || fresh;
    if(mistri && idOf(mistri)){
      state.mistris = state.mistris.map(item => idOf(item) === mistriId ? {...item, ...mistri} : item);
      if(!state.mistris.some(item => idOf(item) === idOf(mistri))) state.mistris.unshift(mistri);
      if(page === 'mistris' && typeof renderMistris === 'function') renderMistris();
      return mistri;
    }
  }catch(err){
    console.warn('Mistri profile refresh skipped:', err.message || err);
  }
  return state.mistris.find(x => idOf(x) === mistriId) || null;
}

function autoMistriInvoiceRewards(m, existingRefs=new Set()){
  if(Array.isArray(m?.rewards) && m.rewards.length > 0) return [];
  const phone = contactMatchKey(m?.phone);
  if(!phone) return [];
  return (state.invoices || []).filter(inv => {
    const refPhone = contactMatchKey(inv.mistriReferencePhone || inv.referenceMistriPhone || inv.referencePhone || inv.mistriPhone);
    const mongoId = String(inv._id || '');
    const stringId = String(inv.id || '');
    if(!refPhone || refPhone !== phone || n(inv.amount) <= 0) return false;
    if(mongoId && existingRefs.has(mongoId)) return false;
    if(stringId && existingRefs.has(stringId)) return false;
    return true;
  }).map((inv, index) => {
    const points = Math.floor(n(inv.amount) / 1000);
    return {
      _auto: true,
      _localIndex: `auto-${index}`,
      memoReference: String(inv.id || inv._id || ''),
      invoiceId: String(inv._id || ''),
      memoDate: inv.date || inv.createdAt || new Date(),
      customerName: inv.customer || '',
      memoAmount: n(inv.amount),
      points,
      rewardAmount: points * 10,
      note: 'Auto points from confidential mistri reference on memo'
    };
  }).filter(r => n(r.points) > 0);
}

async function initSuppliers(){
  bindPagedInfiniteScroll(); await Promise.all([loadNextPagedList('suppliers',true),loadSupplierSummary()]);
  const search=qs('#supplierSearch'); if(search) search.oninput=()=>debouncePagedReload('suppliers');
  const addBtn = qs('#newSupplierBtn'); if(addBtn) addBtn.onclick = () => showSupplierForm();
  const statementBtn = qs('#supplierStatementBtn'); if(statementBtn) statementBtn.onclick = showSupplierStatementPicker;
  const list = qs('#suppliersList');
  if(list){
    list.onclick = (event) => {
      const button = event.target.closest('[data-supplier-action]');
      if(!button) return;
      const supplierId = button.dataset.id;
      if(!supplierId){ toast('Supplier ID missing. Refresh the page and try again.', 'error'); return; }
      const action = button.dataset.supplierAction;
      if(action === 'view') showSupplierProfile(supplierId);
      if(action === 'edit') showSupplierForm(supplierId);
      if(action === 'purchase') showPurchaseForm(null, supplierId);
      if(action === 'payment') showSupplierPayment(supplierId);
      if(action === 'statement') showSupplierStatement(supplierId);
      if(action === 'delete') deleteRecord('/suppliers', supplierId, initSuppliers, 'supplier');
    };
  }
}
function renderSuppliers(){
  const q=lower(qs('#supplierSearch')?.value||'');
  const list=state.suppliers.filter(s=>lower(s.name).includes(q)||lower(s.category).includes(q)||lower(s.phone).includes(q)||lower(s.company).includes(q));
  const stats = qs('#supplierStats');
  if(stats){
    const summary=state.supplierSummary||{};
    const totalDue=n(summary.totalDue ?? state.suppliers.reduce((sum,item)=>sum+Math.max(0,supplierCurrentDue(item)),0));
    const advance=n(summary.totalAdvance ?? state.suppliers.reduce((sum,item)=>sum+Math.max(0,-supplierCurrentDue(item)),0));
    const totalSuppliers=n(summary.totalSuppliers ?? state.suppliers.length);
    stats.innerHTML = `<div class="supplier-kpi-card"><span>Total Suppliers</span><strong>${totalSuppliers}</strong></div><div class="supplier-kpi-card danger"><span>Total Due</span><strong>${money(totalDue)}</strong></div><div class="supplier-kpi-card success"><span>Advance</span><strong>${money(advance)}</strong></div>`;
  }
  const container = qs('#suppliersList');
  if(!container) return;
  container.innerHTML = list.length ? list.map(s=>{
    const id=idOf(s);
    const due=supplierCurrentDue(s);
    const isDue=due>0;
    return `<article class="person-card supplier-card-pro"><div class="avatar-circle">${escapeHtml((s.name||'?')[0]).toUpperCase()}</div><div class="person-card-body"><div class="supplier-card-head"><div><h3>${escapeHtml(s.name || 'Unnamed Supplier')}</h3><p>${escapeHtml(s.company || 'No company added')}</p></div><span class="status-badge ${isDue?'due':'paid'}">${isDue?'Due':'Advance / Clear'}</span></div><div class="meta"><span><i class="bi bi-phone"></i>${escapeHtml(s.phone||'No phone')}</span><span><i class="bi bi-building"></i>${escapeHtml(s.company||'No company')}</span><span><i class="bi bi-tag"></i>${escapeHtml(s.category||'general')}</span><span><i class="bi bi-geo-alt"></i>${escapeHtml(s.address||'No address')}</span></div><div class="financial-line"><span class="money-pill">Opening ${money(s.openingBalance)}</span><span class="money-pill ${isDue?'due':'advance'}">${isDue?'Due':'Advance'} ${money(Math.abs(due))}</span></div><div class="card-actions action-row"><button type="button" class="btn btn-sm btn-outline-info" data-supplier-action="view" data-id="${escapeHtml(id)}"><i class="bi bi-eye"></i> View</button><button type="button" class="btn btn-sm btn-outline-primary" data-supplier-action="edit" data-id="${escapeHtml(id)}"><i class="bi bi-pencil-square"></i> Edit</button><button type="button" class="btn btn-sm btn-primary" data-supplier-action="purchase" data-id="${escapeHtml(id)}"><i class="bi bi-box-seam"></i> New Purchase</button><button type="button" class="btn btn-sm btn-outline-success" data-supplier-action="payment" data-id="${escapeHtml(id)}"><i class="bi bi-cash-stack"></i> Payment</button><button type="button" class="btn btn-sm btn-outline-dark" data-supplier-action="statement" data-id="${escapeHtml(id)}"><i class="bi bi-file-earmark-text"></i> Statement</button><button type="button" class="btn btn-sm btn-outline-danger" data-supplier-action="delete" data-id="${escapeHtml(id)}"><i class="bi bi-trash3"></i> Delete</button></div></div></article>`;
  }).join('') : '<div class="empty-state"><i class="bi bi-truck fs-1 d-block mb-2"></i>No suppliers found.</div>';
}

async function showSupplierProfile(supplierId){
  const allPurchases=await ensurePurchasesLoaded();
  const s = state.suppliers.find(x => idOf(x) === supplierId);
  if(!s){ toast('Supplier not found', 'error'); return; }
  const purchases = allPurchases.filter(p => sameName(p.supplier, s.name)).sort((a,b)=>new Date(b.date)-new Date(a.date));
  const totalPurchase = purchases.reduce((sum, pur) => sum + n(pur.amount), 0);
  const totalPaid = purchases.reduce((sum, pur) => sum + n(pur.paid), 0);
  const currentBalance = supplierCurrentDue(s);
  const banks = (s.bankAccounts || []).filter(b => b && (b.bankName || b.accountName || b.accountNumber || b.branch || b.routingNumber || b.swiftCode));
  const mfsList = (s.mobileBankingAccounts || []).filter(m => m && (m.provider || m.number));
  const bankRows = banks.length ? banks.map((b,i)=>`<tr><td>${i+1}</td><td>${escapeHtml(b.bankName || '-')}</td><td>${escapeHtml(b.accountName || '-')}</td><td>${escapeHtml(b.accountNumber || '-')}</td><td>${escapeHtml(b.branch || '-')}</td><td>${escapeHtml(b.routingNumber || '-')}</td><td>${escapeHtml(b.swiftCode || '-')}</td></tr>`).join('') : '<tr><td colspan="7" class="text-center text-muted py-3">No bank account added.</td></tr>';
  const mfsRows = mfsList.length ? mfsList.map((m,i)=>`<tr><td>${i+1}</td><td>${escapeHtml(m.provider || '-')}</td><td>${escapeHtml(m.number || '-')}</td></tr>`).join('') : '<tr><td colspan="3" class="text-center text-muted py-3">No mobile banking account added.</td></tr>';
  const purchaseRows = purchases.length ? purchases.slice(0, 12).map((pur,i)=>`<tr><td>${i+1}</td><td>${formatDate(pur.date)}</td><td>${escapeHtml(idOf(pur).length>10?'...'+idOf(pur).slice(-6):idOf(pur))}</td><td>${money(pur.amount)}</td><td>${money(pur.paid)}</td><td><span class="status-badge ${n(pur.due)<=0?'paid':'due'}">${n(pur.due)<=0?'Paid':'Due'}</span></td></tr>`).join('') : '<tr><td colspan="6" class="text-center text-muted py-3">No purchase history found.</td></tr>';
  openModal(`Supplier View - ${escapeHtml(s.name || 'Supplier')}`, `<div class="professional-form"><div class="row g-3"><div class="col-lg-4"><div class="form-section h-100"><div class="text-center mb-3"><div class="avatar-circle mx-auto mb-3" style="width:86px;height:86px;font-size:34px;">${escapeHtml((s.name||'?')[0]).toUpperCase()}</div><h4 class="mb-1">${escapeHtml(s.name || 'Unnamed Supplier')}</h4><p class="text-muted mb-0">${escapeHtml(s.company || 'No company added')}</p></div><div class="due-indicator ${currentBalance>0?'due':'advance'}"><span>${currentBalance>0?'Current Due':'Advance / Clear'}</span><span>${money(Math.abs(currentBalance))}</span></div>${barcodeBlock(recordBarcode('SUP', s), 'Supplier Barcode')}</div></div><div class="col-lg-8"><div class="form-section h-100"><h4><i class="bi bi-truck"></i> Supplier Details</h4><div class="row g-3"><div class="col-md-6"><label class="form-label">Full Name</label><div class="form-control bg-light">${escapeHtml(s.name || '-')}</div></div><div class="col-md-6"><label class="form-label">Company</label><div class="form-control bg-light">${escapeHtml(s.company || '-')}</div></div><div class="col-md-6"><label class="form-label">Phone</label><div class="form-control bg-light">${escapeHtml(s.phone || '-')}</div></div><div class="col-md-6"><label class="form-label">HR Phone</label><div class="form-control bg-light">${escapeHtml(s.hrPhone || '-')}</div></div><div class="col-md-6"><label class="form-label">Email</label><div class="form-control bg-light">${escapeHtml(s.email || '-')}</div></div><div class="col-md-6"><label class="form-label">Category</label><div class="form-control bg-light">${escapeHtml(s.category || '-')}</div></div><div class="col-12"><label class="form-label">Address</label><div class="form-control bg-light" style="min-height:48px;">${escapeHtml(s.address || '-')}</div></div></div></div></div></div><div class="row g-3 mt-1"><div class="col-md-3"><div class="supplier-kpi-card"><span>Opening Balance</span><strong>${money(s.openingBalance)}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card"><span>Total Purchase</span><strong>${money(totalPurchase)}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card success"><span>Total Paid</span><strong>${money(totalPaid)}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card ${currentBalance>0?'danger':'success'}"><span>Balance</span><strong>${money(Math.abs(currentBalance))}</strong></div></div></div><div class="form-section mt-3"><h4><i class="bi bi-bank"></i> Bank Account Details</h4><div class="table-responsive"><table class="table table-bordered align-middle"><thead><tr><th>SL</th><th>Bank</th><th>A/C Holder</th><th>A/C Number</th><th>Branch</th><th>Routing</th><th>Swift</th></tr></thead><tbody>${bankRows}</tbody></table></div></div><div class="form-section mt-3"><h4><i class="bi bi-phone"></i> Mobile Banking Details</h4><div class="table-responsive"><table class="table table-bordered align-middle"><thead><tr><th>SL</th><th>Provider</th><th>Number</th></tr></thead><tbody>${mfsRows}</tbody></table></div></div><div class="form-section mt-3"><div class="d-flex justify-content-between align-items-center mb-2"><h4><i class="bi bi-box-seam"></i> Latest Purchase History</h4><button class="btn btn-sm btn-outline-dark" onclick="showSupplierStatement('${escapeHtml(supplierId)}')"><i class="bi bi-file-earmark-text"></i> Statement</button></div><div class="table-responsive"><table class="table table-bordered align-middle"><thead><tr><th>SL</th><th>Date</th><th>Purchase ID</th><th>Purchase</th><th>Paid</th><th>Status</th></tr></thead><tbody>${purchaseRows}</tbody></table></div></div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Close</button><button class="btn btn-primary" onclick="showSupplierForm('${escapeHtml(supplierId)}')"><i class="bi bi-pencil-square"></i> Edit Supplier</button></div></div>`);
}

function showSupplierForm(supplierId){
  const s=state.suppliers.find(x=>idOf(x)===supplierId)||{}; const editing=!!supplierId;
  const bank=(s.bankAccounts&&s.bankAccounts[0])||{}; const mfs=(s.mobileBankingAccounts&&s.mobileBankingAccounts[0])||{};
  openModal(editing?'Edit Supplier':'Create New Supplier', `<form id="supplierForm" class="professional-form"><div class="row g-3"><div class="col-lg-5"><div class="form-section"><h4><i class="bi bi-person-vcard"></i> Basic Information</h4><label class="form-label">Full Name</label><input class="form-control" name="name" value="${escapeHtml(s.name||'')}" required><label class="form-label mt-3">Company Name</label><input class="form-control" name="company" value="${escapeHtml(s.company||'')}"><label class="form-label mt-3">Category</label><input class="form-control" name="category" value="${escapeHtml(s.category||'')}"><label class="form-label mt-3">Opening Balance</label><input class="form-control" name="openingBalance" type="number" step="any" value="${n(s.openingBalance)}" ${editing?'readonly':''}></div></div><div class="col-lg-7"><div class="form-section"><h4><i class="bi bi-telephone"></i> Contact Details</h4><div class="row g-3"><div class="col-md-6"><label class="form-label">Phone</label><input class="form-control" name="phone" value="${escapeHtml(s.phone||'')}"></div><div class="col-md-6"><label class="form-label">HR Phone</label><input class="form-control" name="hrPhone" value="${escapeHtml(s.hrPhone||'')}"></div><div class="col-md-6"><label class="form-label">Email</label><input class="form-control" name="email" value="${escapeHtml(s.email||'')}"></div><div class="col-md-6"><label class="form-label">Address</label><input class="form-control" name="address" value="${escapeHtml(s.address||'')}"></div></div></div><div class="form-section"><h4><i class="bi bi-bank"></i> Bank Account</h4><div class="row g-2"><div class="col-md-6"><input class="form-control" name="bankName" placeholder="Bank Name" value="${escapeHtml(bank.bankName||'')}"></div><div class="col-md-6"><input class="form-control" name="branch" placeholder="Branch Name" value="${escapeHtml(bank.branch||'')}"></div><div class="col-md-6"><input class="form-control" name="accountName" placeholder="A/C Holder Name" value="${escapeHtml(bank.accountName||'')}"></div><div class="col-md-6"><input class="form-control" name="accountNumber" placeholder="A/C Number" value="${escapeHtml(bank.accountNumber||'')}"></div><div class="col-md-6"><input class="form-control" name="routingNumber" placeholder="Routing Number" value="${escapeHtml(bank.routingNumber||'')}"></div><div class="col-md-6"><input class="form-control" name="swiftCode" placeholder="Swift Code" value="${escapeHtml(bank.swiftCode||'')}"></div></div></div><div class="form-section"><h4><i class="bi bi-phone"></i> Mobile Banking</h4><div class="row g-2"><div class="col-md-6"><input class="form-control" name="mfsProvider" placeholder="Provider (bKash/Nagad)" value="${escapeHtml(mfs.provider||'')}"></div><div class="col-md-6"><input class="form-control" name="mfsNumber" placeholder="Number" value="${escapeHtml(mfs.number||'')}"></div></div></div></div></div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" type="submit"><i class="bi bi-check2-circle"></i> ${editing?'Update Supplier':'Save Supplier'}</button></div></form>`, {onShow:(content)=>{ qs('#supplierForm',content).onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target); const openingBalance=n(fd.get('openingBalance')); const body={name:fd.get('name').trim(),phone:fd.get('phone').trim(),hrPhone:fd.get('hrPhone').trim(),email:fd.get('email').trim(),company:fd.get('company').trim(),category:fd.get('category').trim(),address:fd.get('address').trim(),openingBalance,balance:editing?n(s.balance):openingBalance,bankAccounts:[{bankName:fd.get('bankName').trim(),accountName:fd.get('accountName').trim(),accountNumber:fd.get('accountNumber').trim(),branch:fd.get('branch').trim(),routingNumber:fd.get('routingNumber').trim(),swiftCode:fd.get('swiftCode').trim()}],mobileBankingAccounts:[{provider:fd.get('mfsProvider').trim(),number:fd.get('mfsNumber').trim()}]}; try{ if(editing) await api(`/suppliers/${supplierId}`,{method:'PUT',body:JSON.stringify(body)}); else await api('/suppliers',{method:'POST',body:JSON.stringify(body)}); closeModal(); toast(`Supplier ${editing?'Updated':'Saved'} Successfully`); await initSuppliers(); }catch(err){ toast(err.message,'error'); }}; }});
}
function showSupplierPayment(supplierId){ const s=state.suppliers.find(x=>idOf(x)===supplierId); if(!s)return; const currentDue=supplierCurrentDue(s); openModal('Make Payment', `<form id="supplierPaymentForm"><p><strong>Supplier:</strong> ${escapeHtml(s.name)}</p><div class="due-indicator ${currentDue>0?'due':'advance'}"><span>Current Balance</span><span>${money(Math.abs(currentDue))} ${currentDue>0?'(Due)':'(Adv)'}</span></div><label class="form-label mt-3">Amount to Pay</label><input class="form-control" type="number" step="any" name="amount" required><label class="form-label mt-3">Description</label><input class="form-control" name="description" placeholder="Payment Made"><div class="text-end mt-4"><button class="btn btn-secondary" data-bs-dismiss="modal" type="button">Cancel</button> <button class="btn btn-primary" type="submit">Confirm</button></div></form>`,{onShow:(content)=>{qs('#supplierPaymentForm',content).onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target);const amount=n(fd.get('amount'));if(amount<=0){toast('Please enter a valid amount','error');return;}const description=fd.get('description').trim()||'Payment Made';const body={supplier:s.name,phone:s.phone,address:s.address,date:new Date().toISOString(),subtotal:0.0,discount:0.0,amount:0.0,paid:amount,due:0.0,isPaid:true,items:[],description};try{await api('/purchases',{method:'POST',body:JSON.stringify(body)});closeModal();toast('Payment made successfully');await safeAfterBusinessSave();}catch(err){toast(err.message,'error');}};}}); }
async function showSupplierStatementPicker(){ await ensureSuppliersLoaded(); openModal('Select Supplier Statement', `<div class="list-group">${(fullDataCache.suppliers||state.suppliers||[]).map(s=>`<button class="list-group-item list-group-item-action" onclick="showSupplierStatement('${idOf(s)}')"><strong>${escapeHtml(s.name)}</strong><br><small>${escapeHtml(s.phone||'')}</small></button>`).join('')}</div>`); }
function supplierStatementRows(entries){
  return entries.map(e=>`<tr><td>${e.sl}</td><td>${e.date}</td><td>${statementCell(e.product)}</td><td>${statementCell(e.qty)}</td><td>${statementCell(e.price)}</td><td>${statementCell(e.description)}</td><td>${e.prevDue}</td><td>${e.labour}</td><td>${e.transport}</td><td>${e.discount}</td><td>${e.bill}</td><td>${e.receive}</td><td>${n(e.balance).toFixed(2)}</td></tr>`).join('');
}
async function showSupplierStatement(supplierId){
  await ensurePurchasesLoaded();
  const s = state.suppliers.find(x=>idOf(x)===supplierId);
  if(!s) return;
  const startDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const endDate = new Date();
  const entries = calculateSupplierStatement(s, startDate, endDate);
  const rows = supplierStatementRows(entries);
  const totalPurchase = entries.reduce((sum,e)=>sum+n(e.bill),0);
  const totalPaid = entries.reduce((sum,e)=>sum+n(e.receive),0);
  const finalBalance = entries.length ? n(entries[entries.length-1].balance) : n(s.openingBalance);
  openModal(`Supplier Statement - ${escapeHtml(s.name)}`, `<div class="professional-form"><div class="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-3"><div><h5 class="mb-1">MS LITON TRADERS</h5><p class="mb-0 text-muted fw-bold">Gaibandha Main Branch | Gaibandha, Bangladesh | 01714741749</p><p class="mb-0"><strong>Supplier:</strong> ${escapeHtml(s.name || '-')} &nbsp; <strong>Phone:</strong> ${escapeHtml(s.phone || '-')}</p><p class="mb-0"><strong>Period:</strong> ${formatDate(startDate)} to ${formatDate(endDate)}</p></div><button class="btn btn-primary" onclick="printSupplierStatement('${escapeHtml(supplierId)}')"><i class="bi bi-printer"></i> Print Statement</button></div><div class="row g-3 mb-3"><div class="col-md-4"><div class="supplier-kpi-card"><span>Total Purchase</span><strong>${money(totalPurchase)}</strong></div></div><div class="col-md-4"><div class="supplier-kpi-card success"><span>Total Paid</span><strong>${money(totalPaid)}</strong></div></div><div class="col-md-4"><div class="supplier-kpi-card ${finalBalance>0?'danger':'success'}"><span>Closing Balance</span><strong>${money(Math.abs(finalBalance))}</strong></div></div></div><div class="table-responsive"><table class="table table-bordered statement-table align-middle"><thead><tr><th>SL</th><th>Date</th><th>Product</th><th>Qty</th><th>Price</th><th>Description</th><th>Prev Due</th><th>Labour</th><th>Transport</th><th>Discount</th><th>Bill</th><th>Paid</th><th>Balance</th></tr></thead><tbody>${rows}</tbody></table></div></div>`);
}
function printSupplierStatement(supplierId){
  const s = state.suppliers.find(x=>idOf(x)===supplierId);
  if(!s) return;
  const startDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const endDate = new Date();
  const entries = calculateSupplierStatement(s, startDate, endDate);
  const rows = supplierStatementRows(entries);
  const totalPurchase = entries.reduce((sum,e)=>sum+n(e.bill),0);
  const totalPaid = entries.reduce((sum,e)=>sum+n(e.receive),0);
  const finalBalance = entries.length ? n(entries[entries.length-1].balance) : n(s.openingBalance);
  const statementCode = `SUP-STMT-${String(idOf(s) || s.phone || s.name || Date.now()).slice(-14).toUpperCase()}`;
  const extraStyle = `<style>@page{size:A4 landscape;margin:10mm}.print-page{max-width:none}.statement-print-table{font-size:10.5px}.statement-print-table th,.statement-print-table td{padding:5px;vertical-align:top}.statement-print-table td:nth-child(3),.statement-print-table td:nth-child(4),.statement-print-table td:nth-child(5),.statement-print-table td:nth-child(6){white-space:normal}.statement-summary{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:16px}.statement-summary div{border:1px solid #e2e8f0;border-radius:14px;background:#f8fafc;padding:12px}.statement-summary span{display:block;font-size:11px;font-weight:900;color:#64748b;text-transform:uppercase;letter-spacing:.08em}.statement-summary strong{font-size:18px;color:#0f172a}.signature-row{display:grid;grid-template-columns:1fr 1fr;gap:120px;margin-top:42px;font-weight:900;text-align:center}.signature-row div{border-top:1px solid #111827;padding-top:8px}@media print{.statement-summary div{break-inside:avoid}.signature-row{break-inside:avoid}}</style>`;
  const html = `<html><head><title>Supplier Statement</title>${standardPrintStyle()}${extraStyle}</head><body><div class="print-page">${printCopyHeader('Supplier Statement', statementCode, 'Statement Barcode')}<div class="doc-info"><div><span>Supplier</span><strong>${escapeHtml(s.name || '-')}</strong></div><div><span>Phone</span><strong>${escapeHtml(s.phone || '-')}</strong></div><div><span>Period</span><strong>${formatDate(startDate)} to ${formatDate(endDate)}</strong></div><div><span>Company</span><strong>${escapeHtml(s.company || '-')}</strong></div><div><span>Category</span><strong>${escapeHtml(s.category || '-')}</strong></div><div><span>Address</span><strong>${escapeHtml(s.address || '-')}</strong></div></div><table class="table statement-print-table"><thead><tr><th>SL</th><th>Date</th><th>Product</th><th>Qty</th><th>Price</th><th>Description</th><th>Prev Due</th><th>Labour</th><th>Transport</th><th>Discount</th><th>Bill</th><th>Paid</th><th>Balance</th></tr></thead><tbody>${rows}</tbody></table><div class="statement-summary"><div><span>Total Purchase</span><strong>Tk.${totalPurchase.toFixed(2)}</strong></div><div><span>Total Paid</span><strong>Tk.${totalPaid.toFixed(2)}</strong></div><div><span>Closing Balance</span><strong>Tk.${Math.abs(finalBalance).toFixed(2)} ${finalBalance>0?'Due':'Advance/Clear'}</strong></div></div><div class="signature-row"><div>Supplier Signature</div><div>Authorized Signature</div></div></div></body></html>`;
  printHtml(html);
}
function calculateSupplierStatement(supplier,startDate,endDate){ const supplierName=lower(supplier.name); let periodOpeningBalance=n(supplier.openingBalance); const all=(fullDataCache.purchases||state.purchases||[]).filter(p=>lower(p.supplier)===supplierName).sort((a,b)=>new Date(a.date)-new Date(b.date)); all.forEach(p=>{if(new Date(p.date)<startDate)periodOpeningBalance+=(n(p.amount)-n(p.paid));}); let runningBalance=periodOpeningBalance; const entries=[{sl:1,date:formatDate(startDate),product:'Opening Balance',qty:'-',unit:'-',price:'-',description:'Balance Brought Forward',prevDue:runningBalance.toFixed(2),labour:'0.00',transport:'0.00',discount:'0.00',bill:'0.00',receive:'0.00',moneyReturn:'0.00',balance:runningBalance}]; let sl=2; all.filter(p=>new Date(p.date)>=startDate&&new Date(p.date)<=endDate).forEach(p=>{const billAmount=n(p.amount),paidAmount=n(p.paid),discountAmount=n(p.discount),labour=n(p.labour_cost??p.labourCost),transport=n(p.transport_cost??p.transportCost),items=p.items||[]; if(billAmount!==0||paidAmount!==0){const currentPrevDue=runningBalance;runningBalance+=(billAmount-paidAmount);const isMoneyReturn=paidAmount<0;entries.push({sl:sl++,date:formatDate(p.date),product:billAmount>0?items.map(i=>i.name||'N/A').join('\n'):'-',qty:billAmount>0?items.map(i=>String(i.qty??'0')).join('\n'):'-',unit:billAmount>0?'pcs':'-',price:billAmount>0?items.map(i=>n(i.price).toFixed(2)).join('\n'):'-',description:billAmount>0?`Purchase #${idOf(p)}`:(isMoneyReturn?`Money Return (#${idOf(p)})`:`Payment Made (#${idOf(p)})`),prevDue:currentPrevDue.toFixed(2),labour:labour.toFixed(2),transport:transport.toFixed(2),discount:discountAmount.toFixed(2),bill:billAmount.toFixed(2),receive:isMoneyReturn?'0.00':paidAmount.toFixed(2),moneyReturn:isMoneyReturn?Math.abs(paidAmount).toFixed(2):'0.00',balance:runningBalance});}}); return entries; }

async function initPurchases(){ bindPagedInfiniteScroll(); await Promise.all([loadNextPagedList('purchases',true),loadPurchaseSummary()]); const search=qs('#purchaseSearch'); if(search) search.oninput=()=>debouncePagedReload('purchases'); const addBtn=qs('#newPurchaseBtn'); if(addBtn) addBtn.onclick=()=>showPurchaseForm(); const refreshBtn=qs('#refreshPurchasesBtn'); if(refreshBtn) refreshBtn.onclick=()=>Promise.all([loadNextPagedList('purchases',true),loadPurchaseSummary()]); }
function renderPurchases(){ renderPurchasePageTotals(); const tableBody = qs('#purchaseTableBody'); if(!tableBody) return; const q=lower(qs('#purchaseSearch')?.value||''); const data=state.purchases.filter(p=>lower(idOf(p)).includes(q)||lower(p.supplier).includes(q)||(n(p.due)<=0?'paid':'due').includes(q)); tableBody.innerHTML=data.length?data.map((p,i)=>`<tr><td>${i+1}</td><td>${formatDate(p.date)}</td><td>${escapeHtml(idOf(p).length>10?'...'+idOf(p).slice(-6):idOf(p))}</td><td>${escapeHtml(p.supplier)}</td><td><strong>${money(p.amount)}</strong></td><td><span class="status-badge ${n(p.due)<=0?'paid':'due'}">${n(p.due)<=0?'Paid':'Due'}</span></td><td><button class="btn btn-sm btn-outline-primary" onclick="showPurchaseForm('${idOf(p)}')"><i class="bi bi-pencil"></i></button> <button class="btn btn-sm btn-outline-dark" onclick="printPurchase('${idOf(p)}')"><i class="bi bi-printer"></i></button> <button class="btn btn-sm btn-outline-danger" onclick="deleteRecord('/purchases','${idOf(p)}', initPurchases)"><i class="bi bi-trash"></i></button></td></tr>`).join(''):'<tr><td colspan="7" class="text-center text-muted py-4">No purchases found.</td></tr>'; }
async function showPurchaseForm(purchaseId=null, supplierId=null){ const [allSuppliers]=await Promise.all([ensureSuppliersLoaded(),ensureStockProductsLoaded()]); const pur=state.purchases.find(x=>idOf(x)===purchaseId)||{}; const supplier=allSuppliers.find(s=>idOf(s)===supplierId)||allSuppliers.find(s=>sameName(s.name,pur.supplier))||{}; const editing=!!purchaseId; const items=(pur.items&&pur.items.length?pur.items:[{name:'',qty:1,price:0.0}]); openModal(editing?'Edit Purchase':'Create Purchase', `<form id="purchaseForm"><div class="row g-3"><div class="col-lg-8"><div class="form-section"><h4>Supplier Information</h4><div class="row g-3"><div class="col-md-4"><label class="form-label">Supplier Name</label><input class="form-control" name="supplier" list="suppliersDatalist" value="${escapeHtml(pur.supplier||supplier.name||'')}" required><datalist id="suppliersDatalist">${allSuppliers.map(s=>`<option value="${escapeHtml(s.name)}">`).join('')}</datalist></div><div class="col-md-4"><label class="form-label">Phone</label><input class="form-control" name="phone" value="${escapeHtml(pur.phone||supplier.phone||'')}"></div><div class="col-md-4"><label class="form-label">Date</label><input class="form-control" type="date" name="date" value="${toInputDate(pur.date||new Date())}"></div><div class="col-12"><label class="form-label">Address</label><input class="form-control" name="address" value="${escapeHtml(pur.address||supplier.address||'')}"></div></div></div><div class="form-section"><h4>Items</h4><div class="table-responsive"><table class="table items-table"><thead><tr><th>SL</th><th>ITEM NAME</th><th>QTY</th><th>PRICE</th><th>TOTAL</th><th></th></tr></thead><tbody id="purchaseItemsBody">${items.map((it,i)=>itemRowHtml(it,i,'purchase')).join('')}</tbody></table></div><button class="btn btn-outline-primary" type="button" id="addPurchaseItem"><i class="bi bi-plus-circle"></i> Add Item</button></div></div><div class="col-lg-4"><div class="totals-box"><div id="purchaseTotalsBox"></div><label class="form-label mt-3">Discount</label><input class="form-control calc-field" name="discount" type="number" step="any" value="${n(pur.discount)}"><label class="form-label mt-3">Labour Cost</label><input class="form-control calc-field" name="labourCost" type="number" step="any" value="${n(pur.labour_cost??pur.labourCost)}"><label class="form-label mt-3">Transport</label><input class="form-control calc-field" name="transportCost" type="number" step="any" value="${n(pur.transport_cost??pur.transportCost)}"><label class="form-label mt-3">Paid Amount</label><input class="form-control calc-field" name="paid" type="number" step="any" value="${n(pur.paid)}"><input type="hidden" name="previousDue" value="0"><div id="purchaseDueBox" class="mt-3"></div><button class="btn btn-primary w-100 mt-4" type="submit">${editing?'UPDATE PURCHASE':'SAVE & PRINT PURCHASE'}</button></div></div></div></form>`,{onShow:(content)=>bindPurchaseForm(content,purchaseId)}); }
function bindPurchaseForm(content,purchaseId){ const form=qs('#purchaseForm',content); const update=()=>{const items=collectItems('#purchaseItemsBody');autoFillSupplier(form);const prev=calcPreviousDueForSupplier(form.supplier.value,purchaseId||'');form.previousDue.value=prev;const t=purchaseTotals(items,form.discount.value,form.paid.value,prev,form.labourCost.value,form.transportCost.value);const purchaseTotalsBox=qs('#purchaseTotalsBox',content);const purchaseDueBox=qs('#purchaseDueBox',content);if(purchaseTotalsBox)purchaseTotalsBox.innerHTML=`<div class="total-row"><span>Subtotal</span><strong>${money(t.subtotal)}</strong></div><div class="total-row"><span>Grand Total</span><strong>${money(t.total)}</strong></div><div class="total-row"><span>${t.totalPayable<0?'Advance Adjusted':'Total Due'}</span><strong>${money(t.totalPayable<0?0:t.totalPayable)}</strong></div>`;if(purchaseDueBox)purchaseDueBox.innerHTML=`<div class="due-indicator ${t.remainingDue>=0?'due':'advance'}"><span>${t.remainingDue>=0?'Balance Due':'Advance Balance'}</span><span>${money(Math.abs(t.remainingDue))}</span></div>`;updateItemTotals('#purchaseItemsBody');}; content.addEventListener('input',e=>{if(e.target.matches('input,textarea'))update();});const addPurchaseItemRow=()=>{qs('#purchaseItemsBody',content).insertAdjacentHTML('beforeend',itemRowHtml({name:'',qty:1,price:0},qs('#purchaseItemsBody',content).children.length,'purchase'));update();};qs('#addPurchaseItem',content).onclick=addPurchaseItemRow;bindItemEnterNext(content,'#purchaseItemsBody',addPurchaseItemRow);qs('#purchaseItemsBody',content).onclick=e=>{if(e.target.closest('.remove-item')){const rows=qsa('tr',qs('#purchaseItemsBody',content));if(rows.length>1)e.target.closest('tr').remove();renumberRows(qs('#purchaseItemsBody',content));update();}};form.onsubmit=async e=>{e.preventDefault();const phone=form.phone.value.trim();if(phone&&phone.length!==11){toast('Mobile number must be 11 digits','error');return;}const validItems=collectItems('#purchaseItemsBody').filter(i=>i.name).map(i=>({name:i.name,qty:parseQty(i.qty),price:n(i.price)}));if(!validItems.length){toast('Please add at least one item','error');return;}const prev=n(form.previousDue.value);const t=purchaseTotals(validItems,form.discount.value,form.paid.value,prev,form.labourCost.value,form.transportCost.value);const body={supplier:form.supplier.value.trim(),phone,address:form.address.value.trim(),date:new Date(form.date.value||new Date()).toISOString(),subtotal:t.subtotal,discount:n(form.discount.value),amount:t.total,paid:n(form.paid.value),due:clamp0(t.remainingDue),prev_due:prev,labour_cost:n(form.labourCost.value),transport_cost:n(form.transportCost.value),total_payable:t.totalPayable,items:validItems};try{if(purchaseId)await api(`/purchases/${purchaseId}`,{method:'PUT',body:JSON.stringify(body)});else await api('/purchases',{method:'POST',body:JSON.stringify(body)});closeModal();toast(purchaseId?'Purchase Updated':'Purchase Saved');await safeAfterBusinessSave(()=>printPurchaseData(body));}catch(err){toast(err.message,'error');}};update(); }
function autoFillSupplier(form){ const s=state.suppliers.find(x=>sameName(x.name,form.supplier.value)); if(s){ if(!form.phone.value)form.phone.value=s.phone||''; if(!form.address.value)form.address.value=s.address||''; } }

async function initMistris(){
  await loadMistriSupportData();
  await loadMistriSummary();
  bindMistriInfiniteScroll();
  const search=qs('#mistriSearch');
  if(search) search.oninput=()=>{
    clearTimeout(mistriPager.searchTimer);
    mistriPager.searchTimer = setTimeout(()=>loadMistriPage({reset:true}), 300);
  };
  const addBtn=qs('#newMistriBtn');
  if(addBtn) addBtn.onclick=()=>showMistriForm();
  await loadMistriPage({reset:true});
}
function imageSrc(value){
  if(value && typeof value === 'object'){
    value = value.url || value.secure_url || value.path || value.src || value.data || value.base64 || value.image || '';
  }
  const src = String(value || '').trim();
  if(!src) return '';
  if(src.startsWith('data:image/')) return src;
  if(src.startsWith('http://') || src.startsWith('https://')) return src;
  const apiRoot = /^https?:$/i.test(window.location.protocol) ? window.location.origin : '';
  if(src.startsWith('/')) return apiRoot ? `${apiRoot}${src}` : src;
  if(src.startsWith('uploads/') || src.startsWith('upload/') || src.startsWith('public/') || src.startsWith('assets/')){
    return apiRoot ? `${apiRoot}/${src}` : src;
  }
  return src;
}
const MISTRI_PHOTO_CACHE_KEY = 'cms_mistri_photo_cache_v1';
function getMistriPhotoCache(){
  try{ return JSON.parse(localStorage.getItem(MISTRI_PHOTO_CACHE_KEY) || '{}'); }catch(e){ return {}; }
}
function setMistriPhotoCache(cache){
  try{ localStorage.setItem(MISTRI_PHOTO_CACHE_KEY, JSON.stringify(cache || {})); }catch(e){}
}
function mistriCacheKeys(m){
  return [idOf(m), m?.phone, m?.name].filter(Boolean).map(v => String(v).trim()).filter(Boolean);
}
function cachedMistriImage(m, field){
  const cache = getMistriPhotoCache();
  for(const key of mistriCacheKeys(m)){
    const value = cache[key]?.[field];
    if(value) return imageSrc(value);
  }
  return '';
}
function saveMistriImageCache(m, images){
  const clean = {
    profilePhoto: imageSrc(images?.profilePhoto || ''),
    nidFrontPhoto: imageSrc(images?.nidFrontPhoto || ''),
    nidBackPhoto: imageSrc(images?.nidBackPhoto || '')
  };
  if(!clean.profilePhoto && !clean.nidFrontPhoto && !clean.nidBackPhoto) return;
  const cache = getMistriPhotoCache();
  for(const key of mistriCacheKeys(m)){
    cache[key] = {...(cache[key] || {}), ...clean};
  }
  setMistriPhotoCache(cache);
}
function deepFieldValue(obj, path){
  if(!obj || !path) return '';
  return String(path).split('.').reduce((acc, key) => acc && acc[key] !== undefined ? acc[key] : '', obj);
}
function mistriImageFromFields(m, fields){
  for(const field of fields){
    const directValue = String(field).includes('.') ? deepFieldValue(m, field) : m?.[field];
    const src = imageSrc(directValue);
    if(src) return src;
  }
  return '';
}
const MISTRI_PROFILE_FIELDS = ['profilePhoto','profile_photo','profilePicture','profile_picture','photo','profileImage','profile_image','imageUrl','image_url','image','avatar','avatarUrl','avatar_url','picture','pictureUrl','picture_url','profile.photo','profile.image','profile.url','photos.profile','photos.profilePhoto','images.profile','images.profilePhoto','documents.profilePhoto'];
const MISTRI_NID_FRONT_FIELDS = ['nidFrontPhoto','nid_front_photo','nidFront','nid_front','nidFrontImage','nid_front_image','nidFrontUrl','nid_front_url','nidPhotoFront','nid_photo_front','nidPhoto','nid_photo','nid.front','nid.frontPhoto','nid.frontImage','nid.frontUrl','nid.cardFront','documents.nidFront','documents.nidFrontPhoto','documents.nid_front','photos.nidFront','photos.nidFrontPhoto','images.nidFront','images.nidFrontPhoto'];
const MISTRI_NID_BACK_FIELDS = ['nidBackPhoto','nid_back_photo','nidBack','nid_back','nidBackImage','nid_back_image','nidBackUrl','nid_back_url','nidPhotoBack','nid_photo_back','nid.back','nid.backPhoto','nid.backImage','nid.backUrl','nid.cardBack','documents.nidBack','documents.nidBackPhoto','documents.nid_back','photos.nidBack','photos.nidBackPhoto','images.nidBack','images.nidBackPhoto'];
function getMistriProfilePhoto(m){
  return mistriImageFromFields(m, MISTRI_PROFILE_FIELDS) || cachedMistriImage(m, 'profilePhoto');
}
function getMistriNidFrontPhoto(m){
  return mistriImageFromFields(m, MISTRI_NID_FRONT_FIELDS) || cachedMistriImage(m, 'nidFrontPhoto');
}
function getMistriNidBackPhoto(m){
  return mistriImageFromFields(m, MISTRI_NID_BACK_FIELDS) || cachedMistriImage(m, 'nidBackPhoto');
}
function syncMistriImageCacheFromServer(){
  state.mistris.forEach(m => {
    const profilePhoto = mistriImageFromFields(m, MISTRI_PROFILE_FIELDS);
    const nidFrontPhoto = mistriImageFromFields(m, MISTRI_NID_FRONT_FIELDS);
    const nidBackPhoto = mistriImageFromFields(m, MISTRI_NID_BACK_FIELDS);
    if(profilePhoto || nidFrontPhoto || nidBackPhoto){
      saveMistriImageCache(m, {profilePhoto, nidFrontPhoto, nidBackPhoto});
    }
  });
}

// Backward-compatible helpers for Mistri dashboard image rendering.
// Keeps old function names from breaking the dashboard after login.
function mistriProfileImage(m){ return getMistriProfilePhoto(m); }
function mistriNidFrontImage(m){ return getMistriNidFrontPhoto(m); }
function mistriNidBackImage(m){ return getMistriNidBackPhoto(m); }

function mistriAvatarHtml(m){
  const src = getMistriProfilePhoto(m);
  if(src) return `<div class="avatar-circle image-avatar"><img src="${escapeHtml(src)}" alt="${escapeHtml(m.name || 'Mistri')} profile photo" loading="lazy"></div>`;
  return `<div class="avatar-circle">${escapeHtml((m.name||'?')[0]).toUpperCase()}</div>`;
}
function mistriDocumentThumb(src, label){
  src = imageSrc(src);
  if(src) return `<button type="button" class="doc-thumb" onclick="openImagePreview('${escapeHtml(src)}','${escapeHtml(label)}')"><img src="${escapeHtml(src)}" alt="${escapeHtml(label)}" loading="lazy"><span>${escapeHtml(label)}</span></button>`;
  return `<div class="doc-thumb empty-doc"><i class="bi bi-card-image"></i><span>${escapeHtml(label)} not added</span></div>`;
}
function getMistriRewards(m){
  const raw = Array.isArray(m?.rewards) ? m.rewards : (Array.isArray(m?.rewardHistory) ? m.rewardHistory : (Array.isArray(m?.memoRewards) ? m.memoRewards : []));
  const normalized = raw.map((r, index) => ({
    ...r,
    _localIndex: index,
    memoReference: r.memoReference || r.memoNo || r.memo || r.reference || r.invoiceId || '',
    invoiceId: r.invoiceId || '',
    memoDate: r.memoDate || r.date || r.createdAt || '',
    customerName: r.customerName || r.customer || r.client || '',
    memoAmount: n(r.memoAmount ?? r.amount ?? r.billAmount ?? r.bill),
    points: n(r.points ?? r.point ?? 0),
    rewardAmount: n(r.rewardAmount ?? r.reward ?? r.rewardTk ?? 0),
    note: r.note || r.description || ''
  }));
  const existingRefs = new Set();
  normalized.forEach(r => {
    if(r.memoReference) existingRefs.add(String(r.memoReference));
    if(r.invoiceId) existingRefs.add(String(r.invoiceId));
  });
  return [...normalized, ...autoMistriInvoiceRewards(m, existingRefs)];
}
function getMistriPayments(m){
  const raw = Array.isArray(m?.payments) ? m.payments : (Array.isArray(m?.rewardPayments) ? m.rewardPayments : []);
  return raw.map((p, index) => ({
    ...p,
    _localIndex: index,
    paymentDate: p.paymentDate || p.date || p.createdAt || new Date(),
    amount: n(p.amount ?? p.paymentAmount ?? p.paidAmount),
    points: n(p.points ?? p.paidPoints),
    method: p.method || p.paymentMethod || 'Cash',
    note: p.note || p.description || ''
  })).filter(p => n(p.amount) > 0 || n(p.points) > 0);
}
function mistriRewardStats(m){
  const rewards = getMistriRewards(m);
  const payments = getMistriPayments(m);
  const calculatedMemoAmount = rewards.reduce((sum, r)=>sum+n(r.memoAmount),0);
  const calculatedPoints = rewards.reduce((sum, r)=>sum+n(r.points),0) + n(m?.openingPoints || m?.basePoints || 0);
  const calculatedRewardAmount = rewards.reduce((sum, r)=>sum+n(r.rewardAmount),0);
  const calculatedPaidAmount = payments.reduce((sum, p)=>sum+n(p.amount),0);
  const calculatedPaidPoints = payments.reduce((sum, p)=>sum+n(p.points),0);

  // Trust verified database numbers directly when available
  const memoAmount = m?.totalMemoAmount !== undefined ? n(m.totalMemoAmount) : calculatedMemoAmount;
  const points = m?.totalPoints !== undefined ? n(m.totalPoints) + n(m?.openingPoints || m?.basePoints || 0) : calculatedPoints;
  const rewardAmount = m?.totalRewardAmount !== undefined ? n(m.totalRewardAmount) : calculatedRewardAmount;
  const rewardPaidAmount = m?.totalRewardPaidAmount !== undefined ? n(m.totalRewardPaidAmount) : calculatedPaidAmount;
  const paidPoints = m?.totalPaidPoints !== undefined ? n(m.totalPaidPoints) : calculatedPaidPoints;
  const rewardBalance = m?.rewardBalanceAmount !== undefined ? n(m.rewardBalanceAmount) : Math.max(rewardAmount - rewardPaidAmount, 0);
  const pointsBalance = m?.pointsBalance !== undefined ? n(m.pointsBalance) : Math.max(points - paidPoints, 0);
  const memoCount = m?.memoReferenceCount !== undefined ? n(m.memoReferenceCount) : rewards.length;
  return {rewards, payments, memoCount, memoAmount, points, rewardAmount, rewardPaidAmount, paidPoints, rewardBalance, pointsBalance};
}
function invoiceMemoOptions(){
  return (fullDataCache.invoices||state.invoices||[]).map(inv => {
    const ref = idOf(inv);
    const label = `${ref} | ${inv.customer || 'Customer'} | ${money(inv.amount)} | ${formatDate(inv.date)}`;
    return `<option value="${escapeHtml(ref)}" data-customer="${escapeHtml(inv.customer || '')}" data-amount="${n(inv.amount)}" data-date="${toInputDate(inv.date || new Date())}">${escapeHtml(label)}</option>`;
  }).join('');
}
function mistriRewardRows(m, limit=0){
  const rewards = getMistriRewards(m).sort((a,b)=>new Date(b.memoDate || b.createdAt || 0)-new Date(a.memoDate || a.createdAt || 0));
  const shown = limit ? rewards.slice(0, limit) : rewards;
  if(!shown.length) return `<tr><td colspan="8" class="text-center text-muted py-4">No memo reward reference added yet.</td></tr>`;
  return shown.map((r, i)=>{ const autoAction = r._auto ? '<span class="status-badge paid"><i class="bi bi-lock"></i> Auto</span>' : `<button type="button" class="btn btn-sm btn-outline-primary" onclick="showMistriRewardForm('${escapeHtml(idOf(m))}', ${Number(r._localIndex)})"><i class="bi bi-pencil"></i></button> <button type="button" class="btn btn-sm btn-outline-danger" onclick="deleteMistriReward('${escapeHtml(idOf(m))}', ${Number(r._localIndex)})"><i class="bi bi-trash3"></i></button>`; return `<tr><td>${i+1}</td><td>${formatDate(r.memoDate)}</td><td><strong>${escapeHtml(r.memoReference || '-')}</strong>${r._auto ? '<br><small class="text-muted">Confidential memo reference</small>' : ''}</td><td>${escapeHtml(r.customerName || '-')}</td><td>${money(r.memoAmount)}</td><td><span class="mistri-point-pill"><i class="bi bi-stars"></i> ${n(r.points).toFixed(0)}</span></td><td>${money(r.rewardAmount)}</td><td class="text-end">${autoAction}</td></tr>`; }).join('');
}
function mistriPaymentRows(m, limit=0){
  const payments = getMistriPayments(m).sort((a,b)=>new Date(b.paymentDate || b.createdAt || 0)-new Date(a.paymentDate || a.createdAt || 0));
  const shown = limit ? payments.slice(0, limit) : payments;
  if(!shown.length) return `<tr><td colspan="6" class="text-center text-muted py-4">No reward payment added yet.</td></tr>`;
  return shown.map((p, i)=>`<tr><td>${i+1}</td><td>${formatDate(p.paymentDate)}</td><td>${money(p.amount)}</td><td><span class="mistri-point-pill"><i class="bi bi-dash-circle"></i> ${n(p.points).toFixed(0)}</span></td><td>${escapeHtml(p.method || 'Cash')}<br><small class="text-muted">${escapeHtml(p.note || '')}</small></td><td class="text-end"><button type="button" class="btn btn-sm btn-outline-danger" onclick="deleteMistriRewardPayment('${escapeHtml(idOf(m))}', ${Number(p._localIndex)})"><i class="bi bi-trash3"></i></button></td></tr>`).join('');
}

function mistriGeneratedPassword(m){
  if(m?.portalPassword) return String(m.portalPassword);
  const digits = localContactNumber(m?.phone || '') || normalizeContactNumber(m?.phone || '');
  const phonePart = (digits.slice(0,5) || '00000').padEnd(5, '0').slice(0,5);
  const firstName = String(m?.name || 'ms').trim().split(/\s+/)[0] || 'ms';
  const chars = Array.from(firstName.replace(/[^\p{L}\p{N}]/gu, '')).slice(0,2).join('').toLowerCase();
  return `${phonePart}${(chars || 'ms').padEnd(2, '0').slice(0,2)}`;
}
function mistriLoginId(m){ return String(m?.portalUserId || m?.phone || '').trim(); }
function mistriPortalLoginBox(m){
  const ready = !!(m?.portalLoginEnabled && m?.portalUserId && m?.portalPassword);
  return `<div class="mistri-login-box"><div><span>Mistri Login User ID</span><strong>${escapeHtml(ready ? mistriLoginId(m) : 'Not created yet')}</strong></div><div><span>Mistri Password</span><strong>${escapeHtml(ready ? mistriGeneratedPassword(m) : 'Click User button')}</strong></div><small>Password rule: first 5 digits of phone + first 2 letters of first name.</small><button type="button" class="btn btn-sm btn-primary mt-2" onclick="showMistriLoginUser('${escapeHtml(idOf(m))}')"><i class="bi bi-person-lock"></i> ${ready ? 'Show User & Password' : 'Create User'}</button></div>`;
}
async function showMistriLoginUser(mistriId){
  const m = state.mistris.find(x => idOf(x) === mistriId);
  if(!m){ toast('Mistri profile not found', 'error'); return; }
  if(!m.phone || !m.name){ toast('Mistri name and phone required before creating login user', 'error'); return; }
  try{
    const res = await api(`/mistris/${encodeURIComponent(mistriId)}/login-user`, {method:'POST', body:JSON.stringify({})});
    const data = res?.data || res?.result || res || {};
    const updated = data.mistri || data.data?.mistri || data;
    const login = data.login || data.data?.login || {userId: updated.portalUserId || mistriLoginId(updated || m), password: updated.portalPassword || mistriGeneratedPassword(updated || m)};
    if(updated && idOf(updated)){ state.mistris = state.mistris.map(item => idOf(item) === mistriId ? {...item, ...updated} : item); }
    renderMistris();
    openModal('Mistri Login User', `<div class="professional-form"><div class="form-section text-center"><div class="confirm-icon"><i class="bi bi-person-lock"></i></div><h4>Login user created for ${escapeHtml((updated && updated.name) || m.name || 'Mistri')}</h4><div class="mistri-login-credentials"><div><span>User ID</span><strong>${escapeHtml(login.userId || '')}</strong></div><div><span>Password</span><strong>${escapeHtml(login.password || '')}</strong></div></div><p class="text-muted fw-semibold mt-3 mb-0">This user/password is saved in database and can be used on Mistri Login.</p></div><div class="modal-action-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Close</button><button class="btn btn-primary" onclick="navigator.clipboard?.writeText('User ID: ${escapeHtml(login.userId || '')}\nPassword: ${escapeHtml(login.password || '')}'); toast('Login copied')"><i class="bi bi-clipboard-check"></i> Copy</button></div></div>`);
  }catch(err){ toast(err.message || 'Mistri login user create failed', 'error'); }
}
function mistriRewardRowsReadOnly(m, limit=0){
  const rows = Array.isArray(m?.rewards) ? m.rewards.map((r,i)=>({...r,_localIndex:i})).slice().reverse() : [];
  const shown = limit ? rows.slice(0, limit) : rows;
  if(!shown.length) return '<tr><td colspan="7" class="text-center text-muted py-3">No memo reward history found.</td></tr>';
  return shown.map((r, i)=>`<tr><td>${i+1}</td><td>${formatDate(r.memoDate)}</td><td><strong>${escapeHtml(r.memoReference || '-')}</strong><br><small class="text-muted">Memo reference history</small></td><td>${escapeHtml(r.customerName || '-')}</td><td>${money(r.memoAmount)}</td><td><span class="mistri-point-pill"><i class="bi bi-stars"></i> ${n(r.points).toFixed(0)}</span></td><td>${money(r.rewardAmount)}</td></tr>`).join('');
}
function mistriPaymentRowsReadOnly(m, limit=0){
  const rows = Array.isArray(m?.payments) ? m.payments.map((p,i)=>({...p,_localIndex:i})).slice().reverse() : [];
  const shown = limit ? rows.slice(0, limit) : rows;
  if(!shown.length) return '<tr><td colspan="5" class="text-center text-muted py-3">No reward payment history found.</td></tr>';
  return shown.map((p, i)=>`<tr><td>${i+1}</td><td>${formatDate(p.paymentDate)}</td><td>${money(p.amount)}</td><td><span class="mistri-point-pill"><i class="bi bi-dash-circle"></i> ${n(p.points).toFixed(0)}</span></td><td>${escapeHtml(p.method || 'Cash')}<br><small class="text-muted">${escapeHtml(p.note || '')}</small></td></tr>`).join('');
}

function mistriTokenRewardRows(m){
  const tokens = Array.isArray(m?.tokenRewards?.tokens) ? m.tokenRewards.tokens : [];
  if(!tokens.length) return '<tr><td colspan="7" class="text-center text-muted py-3">No color company reward tokens found.</td></tr>';
  return tokens.map((t, i) => {
    const compName = t.company?.companyName || t.company?.companyCode || 'Company';
    const date = t.claimedDate ? formatDate(t.claimedDate) : formatDate(t.createdAt);
    const statusBadge = t.status === 'Redeemed'
      ? '<span class="status-badge paid">Redeemed</span>'
      : t.status === 'Claimed'
      ? '<span class="status-badge partial">Claimed</span>'
      : `<span class="status-badge due">${escapeHtml(t.status || 'Available')}</span>`;
    return `<tr>
      <td>${i + 1}</td>
      <td>${date}</td>
      <td><strong>${escapeHtml(t.tokenCode || '-')}</strong><br><small class="text-muted">${escapeHtml(compName)}</small></td>
      <td>${escapeHtml(t.productName || '-')}</td>
      <td><span class="mistri-point-pill"><i class="bi bi-tag"></i> ${n(t.tokenPoints).toFixed(0)}</span></td>
      <td>${money(t.rewardAmount)}</td>
      <td>${statusBadge}</td>
    </tr>`;
  }).join('');
}

function mistriCombinedTotalsBlock(m){
  if(!m?.tokenRewards?.tokens?.length && !m?.combinedTotals) return '';
  const c = m.combinedTotals || {};
  return `<div class="form-section mt-3">
    <h4><i class="bi bi-calculator"></i> Combined Reward Overview</h4>
    <p class="text-muted fw-semibold mb-2">Invoice rewards and Color Company tokens are tracked separately.</p>
    <div class="row g-3">
      <div class="col-md-3"><div class="supplier-kpi-card"><span>Invoice Due</span><strong>${money(c.invoiceBalance ?? m.rewardBalanceAmount)}</strong></div></div>
      <div class="col-md-3"><div class="supplier-kpi-card success"><span>Token Pending</span><strong>${money(c.tokenPendingAmount ?? m.tokenRewards?.pendingAmount ?? 0)}</strong></div></div>
      <div class="col-md-3"><div class="supplier-kpi-card warning"><span>Token Redeemed</span><strong>${money(c.tokenRedeemedAmount ?? m.tokenRewards?.redeemedAmount ?? 0)}</strong></div></div>
      <div class="col-md-3"><div class="supplier-kpi-card danger"><span>Total Outstanding</span><strong>${money(c.totalOutstandingBalance ?? (n(m.rewardBalanceAmount) + n(m.tokenRewards?.pendingAmount)))}</strong></div></div>
    </div>
  </div>`;
}

function renderMistris(){
  renderMistriPageTotals();
  const addBtn = qs('#newMistriBtn');
  if(addBtn) addBtn.style.display = hasPerm('mistri.create') ? '' : 'none';
  const q=lower(qs('#mistriSearch')?.value||'');
  const list=state.mistris.filter(m=>lower(m.name).includes(q)||lower(m.phone).includes(q)||lower(m.category).includes(q)||lower(m.email).includes(q));
  const container = qs('#mistrisList');
  if(!container) return;
  const canEdit = hasPerm('mistri.edit');
  const canDelete = hasPerm('mistri.delete');
  const canView = hasPerm('mistri.view');
  const cardsHtml = list.length?list.map(m=>{
    const id=idOf(m);
    const stats = mistriRewardStats(m);
    const statusText = m.status || 'Active';
    const statusClass = lower(statusText) === 'active' ? 'paid' : 'due';
    const actionButtons = [
      canView ? `<button type="button" class="btn btn-sm btn-outline-dark" onclick="showMistriProfile('${escapeHtml(id)}')"><i class="bi bi-person-vcard"></i> Profile</button>` : '',
      canEdit ? `<button type="button" class="btn btn-sm btn-info" onclick="showMistriLoginUser('${escapeHtml(id)}')"><i class="bi bi-person-lock"></i> User</button>` : '',
      canEdit ? `<button type="button" class="btn btn-sm btn-success" onclick="showMistriRewardForm('${escapeHtml(id)}')"><i class="bi bi-award"></i> Add Memo Reward</button>` : '',
      canEdit ? `<button type="button" class="btn btn-sm btn-warning" onclick="showMistriRewardPaymentForm('${escapeHtml(id)}')"><i class="bi bi-cash-coin"></i> Pay Reward</button>` : '',
      canEdit ? `<button type="button" class="btn btn-sm btn-outline-primary" onclick="showMistriForm('${escapeHtml(id)}')"><i class="bi bi-pencil-square"></i> Edit</button>` : '',
      canDelete ? `<button type="button" class="btn btn-sm btn-outline-danger" onclick="deleteRecord('/mistris','${escapeHtml(id)}', initMistris, 'mistri')"><i class="bi bi-trash3"></i> Delete</button>` : ''
    ];
    return `<article class="person-card mistri-profile-card" data-mistri-id="${escapeHtml(id)}"><div class="mistri-profile-top"><div>${mistriAvatarHtml(m)}</div><div class="mistri-profile-title"><h3>${escapeHtml(m.name || 'Unnamed Mistri')}</h3><p><i class="bi bi-tools"></i> ${escapeHtml(m.category || 'general')}</p><p><i class="bi bi-phone"></i> ${escapeHtml(m.phone || 'No phone')}</p></div><div class="d-flex flex-column align-items-end gap-1"><span class="visually-hidden">${escapeHtml(statusText)}</span><span class="status-badge paid"><i class="bi bi-star-fill text-warning"></i> ${n(m.rating).toFixed(1)}</span></div></div><div class="mistri-profile-stats"><div><span>Memo Ref.</span><strong>${stats.memoCount}</strong></div><div><span>Point Balance</span><strong>${stats.pointsBalance.toFixed(0)}</strong></div><div><span>Due Reward</span><strong>${money(stats.rewardBalance)}</strong></div></div><div class="meta mt-3"><span><i class="bi bi-envelope"></i>${escapeHtml(m.email||'No email')}</span><span><i class="bi bi-geo-alt"></i>${escapeHtml(m.address||'No address')}</span></div><div class="mistri-doc-row">${mistriDocumentThumb(getMistriNidFrontPhoto(m),'NID Front')}${mistriDocumentThumb(getMistriNidBackPhoto(m),'NID Back')}</div><div class="card-actions action-row"><div class="mistri-action-line">${actionButtons.slice(0,3).join('')}</div><div class="mistri-action-line">${actionButtons.slice(3).join('')}</div></div></article>`;
  }).join(''):'<div class="empty-state"><i class="bi bi-person-gear fs-1 d-block mb-2"></i>No mistris found.</div>';
  container.innerHTML = `${cardsHtml}<div id="mistriLoadMoreBox"></div>`;
  renderMistriLoadState();
}
function previewBoxHtml(src, label, type='doc'){
  src = imageSrc(src);
  if(src) return `<img src="${escapeHtml(src)}" alt="${escapeHtml(label)}"><span>${escapeHtml(label)}</span>`;
  return `<i class="bi ${type==='avatar'?'bi-person-bounding-box':'bi-card-image'}"></i><span>${escapeHtml(label)}</span>`;
}
function setPreview(preview, src, label, type='doc'){
  if(!preview) return;
  preview.classList.toggle('has-image', !!imageSrc(src));
  preview.innerHTML = previewBoxHtml(src, label, type);
}
const MISTRI_IMAGE_LIMITS = {
  profilePhoto: { maxSize: 380, maxBytes: 90 * 1024, quality: 0.76 },
  nidFrontPhoto: { maxSize: 900, maxBytes: 220 * 1024, quality: 0.74 },
  nidBackPhoto: { maxSize: 900, maxBytes: 220 * 1024, quality: 0.74 }
};
function dataUrlBytes(dataUrl){
  if(!dataUrl) return 0;
  const base64 = String(dataUrl).split(',')[1] || '';
  return Math.ceil(base64.length * 3 / 4);
}
function canvasToJpeg(canvas, quality){
  const ctx = canvas.getContext('2d');
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL('image/jpeg', quality);
  ctx.restore();
  ctx.putImageData(imageData, 0, 0);
  return url;
}
async function compressImageFile(file, options={}){
  if(!file || !file.name) return '';
  if(!file.type.startsWith('image/')) throw new Error('Only image file is allowed');
  const maxBytes = options.maxBytes || 220 * 1024;
  let maxSize = options.maxSize || 900;
  let quality = options.quality || 0.74;
  const originalDataUrl = await new Promise((resolve, reject)=>{
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Image read failed'));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
  const img = await new Promise((resolve, reject)=>{
    const image = new Image();
    image.onerror = () => reject(new Error('Invalid image file'));
    image.onload = () => resolve(image);
    image.src = originalDataUrl;
  });
  let best = '';
  for(let attempt=0; attempt<10; attempt++){
    const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    best = canvas.toDataURL('image/jpeg', quality);
    if(dataUrlBytes(best) <= maxBytes) return best;
    quality = Math.max(0.42, quality - 0.08);
    maxSize = Math.max(320, Math.round(maxSize * 0.82));
  }
  return best;
}
function bindImagePreview(content, inputName, previewId, label, type='doc'){
  const input = qs(`[name=${inputName}]`, content);
  const preview = qs(`#${previewId}`, content);
  if(!input || !preview) return;
  input.onchange = async () => {
    const file = input.files && input.files[0];
    if(!file){ return; }
    if(!file.type.startsWith('image/')){ toast('Only image file is allowed', 'error'); input.value=''; return; }
    try{
      const compressed = await compressImageFile(file, MISTRI_IMAGE_LIMITS[inputName] || {});
      input.dataset.compressedImage = compressed;
      setPreview(preview, compressed, label, type);
      const kb = Math.round(dataUrlBytes(compressed) / 1024);
      toast(`${label} ready (${kb} KB)`);
    }catch(err){
      input.value='';
      input.dataset.compressedImage='';
      toast(err.message || 'Image processing failed', 'error');
    }
  };
}
async function getCompressedInputImage(content, inputName){
  const input = qs(`[name=${inputName}]`, content);
  if(!input || !input.files || !input.files[0]) return '';
  if(input.dataset.compressedImage) return input.dataset.compressedImage;
  const compressed = await compressImageFile(input.files[0], MISTRI_IMAGE_LIMITS[inputName] || {});
  input.dataset.compressedImage = compressed;
  return compressed;
}
async function fileToCompressedDataUrl(file, maxSize=900, quality=0.78){
  return compressImageFile(file, {maxSize, quality, maxBytes: 220 * 1024});
}
function profileViewPhotoBox(src, label, type='doc'){
  src = imageSrc(src);
  if(src){
    return `<button type="button" class="doc-thumb" style="width:100%;min-height:${type==='profile'?'190px':'150px'}" onclick="openImagePreview('${escapeHtml(src)}','${escapeHtml(label)}')"><img src="${escapeHtml(src)}" alt="${escapeHtml(label)}" loading="lazy"><span>${escapeHtml(label)}</span></button>`;
  }
  return `<div class="doc-thumb empty-doc" style="width:100%;min-height:${type==='profile'?'190px':'150px'}"><i class="bi ${type==='profile'?'bi-person-bounding-box':'bi-card-image'}"></i><span>${escapeHtml(label)} not added</span></div>`;
}
async function showMistriProfile(mistriId){
  let m = state.mistris.find(x => idOf(x) === mistriId);
  if(!m){ toast('Mistri profile not found', 'error'); return; }
  const fresh = await refreshSingleMistriFromDatabase(mistriId);
  if(fresh) m = {...m, ...fresh};
  const profilePhoto = getMistriProfilePhoto(m);
  const nidFrontPhoto = getMistriNidFrontPhoto(m);
  const nidBackPhoto = getMistriNidBackPhoto(m);
  const stats = mistriRewardStats(m);
  openModal('Mistri Profile', `<div class="professional-form mistri-profile-view"><div class="mistri-profile-hero"><div class="mistri-profile-photo-xl">${profilePhoto ? `<img src="${escapeHtml(imageSrc(profilePhoto))}" alt="${escapeHtml(m.name || 'Mistri')}">` : `<span>${escapeHtml((m.name||'?')[0]).toUpperCase()}</span>`}</div><div><h2>${escapeHtml(m.name || 'Unnamed Mistri')}</h2><p><i class="bi bi-tools"></i> ${escapeHtml(m.category || 'general')} &nbsp; <i class="bi bi-phone"></i> ${escapeHtml(m.phone || 'No phone')}</p><div class="mistri-profile-badges"><span><i class="bi bi-star-fill"></i> Rating ${n(m.rating).toFixed(1)}</span><span><i class="bi bi-upc-scan"></i> ${escapeHtml(recordBarcode('MISTRI', m))}</span></div></div></div><div class="row g-3 mt-1"><div class="col-md-3"><div class="supplier-kpi-card"><span>Memo References</span><strong>${stats.memoCount}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card success"><span>Point Balance</span><strong>${stats.pointsBalance.toFixed(0)}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card"><span>Paid Reward</span><strong>${money(stats.rewardPaidAmount)}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card warning"><span>Due Reward</span><strong>${money(stats.rewardBalance)}</strong></div></div></div><div class="row g-3 mt-1"><div class="col-lg-5"><div class="form-section h-100"><h4><i class="bi bi-info-circle"></i> Contact & Identity</h4><div class="profile-info-list"><div><span>Phone</span><strong>${escapeHtml(m.phone || 'No phone')}</strong></div><div><span>Email</span><strong>${escapeHtml(m.email || 'No email')}</strong></div><div><span>Address</span><strong>${escapeHtml(m.address || 'No address')}</strong></div></div>${barcodeBlock(recordBarcode('MISTRI', m), 'Mistri Barcode')}${mistriPortalLoginBox(m)}</div></div><div class="col-lg-7"><div class="form-section h-100"><h4><i class="bi bi-card-heading"></i> NID Photos</h4><div class="row g-3"><div class="col-md-6">${profileViewPhotoBox(nidFrontPhoto,'NID Front Side')}</div><div class="col-md-6">${profileViewPhotoBox(nidBackPhoto,'NID Back Side')}</div></div></div></div></div><div class="form-section mt-3"><div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2"><h4><i class="bi bi-award"></i> Points & Rewards from Memo Reference</h4><button class="btn btn-sm btn-success" onclick="showMistriRewardForm('${escapeHtml(mistriId)}')"><i class="bi bi-plus-circle"></i> Add Memo Reward</button></div><div class="table-responsive"><table class="table table-bordered align-middle"><thead><tr><th>SL</th><th>Date</th><th>Memo Ref.</th><th>Customer</th><th>Memo Amount</th><th>Points</th><th>Reward</th><th class="text-end">Action</th></tr></thead><tbody>${mistriRewardRows(m)}</tbody></table></div></div><div class="form-section mt-3"><div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2"><h4><i class="bi bi-cash-coin"></i> Reward Payment History</h4><button class="btn btn-sm btn-warning" onclick="showMistriRewardPaymentForm('${escapeHtml(mistriId)}')"><i class="bi bi-plus-circle"></i> Add Payment</button></div><div class="table-responsive"><table class="table table-bordered align-middle"><thead><tr><th>SL</th><th>Date</th><th>Paid Amount</th><th>Points Deducted</th><th>Method / Note</th><th class="text-end">Action</th></tr></thead><tbody>${mistriPaymentRows(m)}</tbody></table></div></div>${m.tokenRewards?.tokens?.length ? `<div class="form-section mt-3"><div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2"><h4><i class="bi bi-tag-fill"></i> Color Company Reward Tokens</h4></div><div class="table-responsive"><table class="table table-bordered align-middle"><thead><tr><th>SL</th><th>Claimed Date</th><th>Token Code / Company</th><th>Product</th><th>Points</th><th>Reward</th><th>Status</th></tr></thead><tbody>${mistriTokenRewardRows(m)}</tbody></table></div></div>${mistriCombinedTotalsBlock(m)}` : ''}<div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Close</button><button class="btn btn-info" type="button" onclick="showMistriLoginUser('${escapeHtml(mistriId)}')"><i class="bi bi-person-lock"></i> User</button><button class="btn btn-warning" type="button" onclick="showMistriRewardPaymentForm('${escapeHtml(mistriId)}')"><i class="bi bi-cash-coin"></i> Pay Reward</button><button class="btn btn-success" type="button" onclick="showMistriRewardForm('${escapeHtml(mistriId)}')"><i class="bi bi-award"></i> Add Memo Reward</button><button class="btn btn-primary" type="button" onclick="closeModal(); showMistriForm('${escapeHtml(mistriId)}')"><i class="bi bi-pencil-square"></i> Edit Profile</button></div></div>`);
}

function mistriSavePayload(m, overrides={}){
  return {
    name: overrides.name ?? m.name ?? '',
    phone: overrides.phone ?? m.phone ?? '',
    email: overrides.email ?? m.email ?? null,
    address: overrides.address ?? m.address ?? null,
    category: overrides.category ?? m.category ?? 'general',
    rating: overrides.rating ?? n(m.rating),
    rewards: overrides.rewards ?? getMistriRewards(m),
    payments: overrides.payments ?? getMistriPayments(m)
  };
}
async function showMistriRewardForm(mistriId, rewardIndex=null){
  await ensureInvoicesLoaded();
  const m = state.mistris.find(x => idOf(x) === mistriId);
  if(!m){ toast('Mistri profile not found', 'error'); return; }
  const rewards = getMistriRewards(m);
  const editing = rewardIndex !== null && rewardIndex !== undefined && rewards[Number(rewardIndex)];
  const r = editing ? rewards[Number(rewardIndex)] : {};
  openModal(editing ? 'Edit Mistri Memo Reward' : 'Add Mistri Memo Reward', `<form id="mistriRewardForm" class="professional-form"><div class="form-section"><h4><i class="bi bi-receipt-cutoff"></i> Memo Reference</h4><p class="text-muted fw-semibold mb-3">Add points and reward amount using invoice/memo reference. Selecting an existing memo will auto-fill customer and amount.</p><datalist id="invoiceMemoDatalist">${invoiceMemoOptions()}</datalist><div class="row g-3"><div class="col-md-4"><label class="form-label">Memo / Invoice Reference</label><input class="form-control" name="memoReference" list="invoiceMemoDatalist" value="${escapeHtml(r.memoReference || '')}" required></div><div class="col-md-4"><label class="form-label">Memo Date</label><input class="form-control" type="date" name="memoDate" value="${toInputDate(r.memoDate || new Date())}"></div><div class="col-md-4"><label class="form-label">Customer Name</label><input class="form-control" name="customerName" value="${escapeHtml(r.customerName || '')}"></div><div class="col-md-4"><label class="form-label">Memo Amount</label><input class="form-control reward-calc" type="number" step="any" name="memoAmount" value="${n(r.memoAmount)}"></div><div class="col-md-4"><label class="form-label">Points</label><input class="form-control" type="number" step="1" name="points" value="${n(r.points)}"><small class="text-muted">Default: 1 point per 1000 memo amount.</small></div><div class="col-md-4"><label class="form-label">Reward Amount</label><input class="form-control" type="number" step="any" name="rewardAmount" value="${n(r.rewardAmount)}"><small class="text-muted">Default: 10 taka per point.</small></div><div class="col-12"><label class="form-label">Note</label><textarea class="form-control" name="note" rows="3">${escapeHtml(r.note || '')}</textarea></div></div></div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" type="submit"><i class="bi bi-check2-circle"></i> ${editing ? 'Update' : 'Save'} Memo Reward</button></div></form>`, {onShow:(content)=>{
    const form = qs('#mistriRewardForm', content);
    const memoInput = form.memoReference;
    const autoFillFromMemo = () => {
      const ref = memoInput.value.trim();
      const inv = state.invoices.find(x => idOf(x) === ref || recordBarcode('INV', x) === ref);
      if(inv){
        if(!form.customerName.value) form.customerName.value = inv.customer || '';
        if(!n(form.memoAmount.value)) form.memoAmount.value = n(inv.amount);
        if(!form.memoDate.value) form.memoDate.value = toInputDate(inv.date || new Date());
      }
      if(!n(form.points.value) && n(form.memoAmount.value) > 0){ form.points.value = Math.floor(n(form.memoAmount.value) / 1000); }
      if(!n(form.rewardAmount.value) && n(form.points.value) > 0){ form.rewardAmount.value = n(form.points.value) * 10; }
    };
    memoInput.addEventListener('change', autoFillFromMemo);
    qs('[name=memoAmount]', content).addEventListener('input', () => {
      if(!n(form.points.value)) form.points.value = Math.floor(n(form.memoAmount.value) / 1000);
      if(!n(form.rewardAmount.value)) form.rewardAmount.value = n(form.points.value) * 10;
    });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const reward = {
        memoReference: String(fd.get('memoReference') || '').trim(),
        memoDate: new Date(fd.get('memoDate') || new Date()).toISOString(),
        customerName: String(fd.get('customerName') || '').trim(),
        memoAmount: n(fd.get('memoAmount')),
        points: n(fd.get('points')),
        rewardAmount: n(fd.get('rewardAmount')),
        note: String(fd.get('note') || '').trim(),
        createdAt: r.createdAt || new Date().toISOString()
      };
      if(!reward.memoReference){ toast('Memo reference is required', 'error'); return; }
      const updatedRewards = [...rewards];
      if(editing) updatedRewards[Number(rewardIndex)] = reward; else updatedRewards.unshift(reward);
      const payload = mistriSavePayload(m, {rewards: updatedRewards});
      try{
        const saved = await api(`/mistris/${encodeURIComponent(mistriId)}`, {method:'PUT', body:JSON.stringify(payload)});
        const savedMistri = saved?.data || saved?.result || saved || {...m, rewards: updatedRewards};
        state.mistris = state.mistris.map(item => idOf(item) === mistriId ? {...item, ...savedMistri, rewards: updatedRewards} : item);
        closeModal();
        renderMistris();
        toast(editing ? 'Memo reward updated' : 'Memo reward added');
        showMistriProfile(mistriId);
      }catch(err){ toast(err.message || 'Memo reward save failed', 'error'); }
    };
    autoFillFromMemo();
  }});
}

function showMistriRewardPaymentForm(mistriId){
  const m = state.mistris.find(x => idOf(x) === mistriId);
  if(!m){ toast('Mistri profile not found', 'error'); return; }
  const stats = mistriRewardStats(m);
  if(n(stats.rewardBalance) <= 0){ toast('No due reward amount for this mistri', 'warning'); return; }
  openModal('Mistri Reward Payment', `<form id="mistriRewardPaymentForm" class="professional-form"><div class="form-section"><h4><i class="bi bi-cash-coin"></i> Reward Payment</h4><p class="text-muted fw-semibold mb-3">Payment will minus from this mistri reward balance and points balance.</p><div class="row g-3 mb-2"><div class="col-md-3"><div class="supplier-kpi-card"><span>Due Reward</span><strong>${money(stats.rewardBalance)}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card success"><span>Point Balance</span><strong>${stats.pointsBalance.toFixed(0)}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card"><span>Total Paid</span><strong>${money(stats.rewardPaidAmount)}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card warning"><span>Paid Points</span><strong>${stats.paidPoints.toFixed(0)}</strong></div></div></div><div class="row g-3"><div class="col-md-4"><label class="form-label">Payment Date</label><input class="form-control" type="date" name="paymentDate" value="${toInputDate(new Date())}"></div><div class="col-md-4"><label class="form-label">Payment Amount</label><input class="form-control" type="number" step="any" name="amount" value="${n(stats.rewardBalance)}" required></div><div class="col-md-4"><label class="form-label">Points Deducted</label><input class="form-control" type="number" step="1" name="points" value="${Math.min(Math.floor(n(stats.rewardBalance) / 10), Math.floor(n(stats.pointsBalance)))}"><small class="text-muted">Default: 1 point = ৳10 reward.</small></div><div class="col-md-4"><label class="form-label">Payment Method</label><select class="form-select" name="method"><option>Cash</option><option>Bkash</option><option>Nagad</option><option>Rocket</option><option>Bank</option><option>Other</option></select></div><div class="col-md-8"><label class="form-label">Note</label><input class="form-control" name="note" placeholder="Optional payment note"></div></div></div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Cancel</button><button class="btn btn-warning" type="submit"><i class="bi bi-check2-circle"></i> Save Reward Payment</button></div></form>`, {onShow:(content)=>{
    const form = qs('#mistriRewardPaymentForm', content);
    const amountInput = form.amount;
    const pointsInput = form.points;
    amountInput.addEventListener('input', () => {
      const amount = Math.min(n(amountInput.value), n(stats.rewardBalance));
      pointsInput.value = Math.min(Math.floor(amount / 10), Math.floor(n(stats.pointsBalance)));
    });
    pointsInput.addEventListener('input', () => {
      const points = Math.min(Math.floor(n(pointsInput.value)), Math.floor(n(stats.pointsBalance)));
      amountInput.value = Math.min(points * 10, n(stats.rewardBalance));
    });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const payment = {
        paymentDate: new Date(fd.get('paymentDate') || new Date()).toISOString(),
        amount: n(fd.get('amount')),
        points: Math.floor(n(fd.get('points'))),
        method: String(fd.get('method') || 'Cash').trim(),
        note: String(fd.get('note') || '').trim(),
        createdAt: new Date().toISOString()
      };
      if(payment.amount <= 0){ toast('Payment amount is required', 'error'); return; }
      if(payment.amount > n(stats.rewardBalance)){ toast('Payment amount cannot be more than due reward', 'error'); return; }
      if(payment.points > n(stats.pointsBalance)){ toast('Points deducted cannot be more than point balance', 'error'); return; }
      try{
        const saved = await api(`/mistris/${encodeURIComponent(mistriId)}/reward-payment`, {method:'POST', body:JSON.stringify(payment)});
        const savedMistri = saved?.data || saved?.result || saved || {...m, payments:[payment, ...getMistriPayments(m)]};
        state.mistris = state.mistris.map(item => idOf(item) === mistriId ? {...item, ...savedMistri} : item);
        closeModal();
        renderMistris();
        toast('Reward payment saved');
        showMistriProfile(mistriId);
      }catch(err){
        toast(err.message || 'Reward payment save failed', 'error');
      }
    };
  }});
}
async function deleteMistriRewardPayment(mistriId, paymentIndex){
  const m = state.mistris.find(x => idOf(x) === mistriId);
  if(!m){ toast('Mistri profile not found', 'error'); return; }
  const payments = getMistriPayments(m);
  if(!payments[Number(paymentIndex)]) return;
  if(!confirm('Delete this reward payment?')) return;
  const updatedPayments = payments.filter((_, i)=>i !== Number(paymentIndex));
  try{
    const saved = await api(`/mistris/${encodeURIComponent(mistriId)}`, {method:'PUT', body:JSON.stringify({payments: updatedPayments})});
    const savedMistri = saved?.data || saved?.result || saved || {...m, payments: updatedPayments};
    state.mistris = state.mistris.map(item => idOf(item) === mistriId ? {...item, ...savedMistri, payments: updatedPayments} : item);
    renderMistris();
    toast('Reward payment deleted');
    showMistriProfile(mistriId);
  }catch(err){ toast(err.message || 'Payment delete failed', 'error'); }
}

async function deleteMistriReward(mistriId, rewardIndex){
  const m = state.mistris.find(x => idOf(x) === mistriId);
  if(!m){ toast('Mistri profile not found', 'error'); return; }
  const rewards = getMistriRewards(m);
  if(!rewards[Number(rewardIndex)]) return;
  if(!confirm('Delete this memo reward reference?')) return;
  const updatedRewards = rewards.filter((_, i)=>i !== Number(rewardIndex));
  try{
    const saved = await api(`/mistris/${encodeURIComponent(mistriId)}`, {method:'PUT', body:JSON.stringify(mistriSavePayload(m, {rewards: updatedRewards}))});
    const savedMistri = saved?.data || saved?.result || saved || {...m, rewards: updatedRewards};
    state.mistris = state.mistris.map(item => idOf(item) === mistriId ? {...item, ...savedMistri, rewards: updatedRewards} : item);
    renderMistris();
    toast('Memo reward deleted');
    showMistriProfile(mistriId);
  }catch(err){ toast(err.message || 'Delete failed', 'error'); }
}
function showMistriForm(mistriId){
  const m=state.mistris.find(x=>idOf(x)===mistriId)||{};
  const editing=!!mistriId;
  const profilePhoto = getMistriProfilePhoto(m);
  const nidFrontPhoto = getMistriNidFrontPhoto(m);
  const nidBackPhoto = getMistriNidBackPhoto(m);
  openModal(editing?'Edit Mistri':'Create New Mistri', `<form id="mistriForm" class="professional-form"><div class="row g-3"><div class="col-lg-5"><div class="form-section"><h4><i class="bi bi-person-vcard"></i> Basic Information</h4><label class="form-label">Mistri Full Name</label><input class="form-control" name="name" value="${escapeHtml(m.name||'')}" required><label class="form-label mt-3">Category (e.g. Electrician)</label><input class="form-control" name="category" value="${escapeHtml(m.category||'')}"><label class="form-label mt-3">Rating</label><input class="form-control" name="rating" type="range" min="0" max="5" step="0.5" value="${n(m.rating)}"><div class="mt-2 fw-bold"><span id="ratingValue">${n(m.rating).toFixed(1)}</span> / 5</div></div><div class="form-section"><h4><i class="bi bi-images"></i> Mistri Photo</h4><div class="upload-card profile-upload"><div class="image-preview avatar-upload-preview${profilePhoto ? ' has-image' : ''}" id="profilePhotoPreview">${previewBoxHtml(profilePhoto,'Profile Photo','avatar')}</div><label class="form-label mt-3">Profile Photo</label><input class="form-control" type="file" name="profilePhoto" accept="image/*"></div></div></div><div class="col-lg-7"><div class="form-section"><h4><i class="bi bi-telephone"></i> Contact Details</h4><label class="form-label">Mobile Number</label><input class="form-control" name="phone" value="${escapeHtml(m.phone||'')}" required><label class="form-label mt-3">Email Address (Optional)</label><input class="form-control" name="email" value="${escapeHtml(m.email||'')}"><label class="form-label mt-3">Full Address (Optional)</label><textarea class="form-control" name="address" rows="3">${escapeHtml(m.address||'')}</textarea></div><div class="form-section"><h4><i class="bi bi-card-heading"></i> NID Photos</h4><div class="row g-3"><div class="col-md-6"><div class="upload-card"><div class="image-preview nid-preview${nidFrontPhoto ? ' has-image' : ''}" id="nidFrontPhotoPreview">${previewBoxHtml(nidFrontPhoto,'NID Front Side')}</div><label class="form-label mt-3">NID Front Side Photo</label><input class="form-control" type="file" name="nidFrontPhoto" accept="image/*"></div></div><div class="col-md-6"><div class="upload-card"><div class="image-preview nid-preview${nidBackPhoto ? ' has-image' : ''}" id="nidBackPhotoPreview">${previewBoxHtml(nidBackPhoto,'NID Back Side')}</div><label class="form-label mt-3">NID Back Side Photo</label><input class="form-control" type="file" name="nidBackPhoto" accept="image/*"></div></div></div></div></div></div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" type="submit"><i class="bi bi-check2-circle"></i> ${editing?'Update':'Save'} Mistri</button></div></form>`,{onShow:(content)=>{
    const range=qs('[name=rating]',content),val=qs('#ratingValue',content);
    if(range && val) range.oninput=()=>val.textContent=n(range.value).toFixed(1);
    bindImagePreview(content, 'profilePhoto', 'profilePhotoPreview', 'Profile Photo', 'avatar');
    bindImagePreview(content, 'nidFrontPhoto', 'nidFrontPhotoPreview', 'NID Front Side');
    bindImagePreview(content, 'nidBackPhoto', 'nidBackPhotoPreview', 'NID Back Side');
    qs('#mistriForm',content).onsubmit=async e=>{
      e.preventDefault();
      const submitBtn = e.target.querySelector('button[type="submit"]');
      const originalBtn = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving...';
      try{
        const fd=new FormData(e.target);
        const profileValue = await getCompressedInputImage(content, 'profilePhoto') || profilePhoto || null;
        const nidFrontValue = await getCompressedInputImage(content, 'nidFrontPhoto') || nidFrontPhoto || null;
        const nidBackValue = await getCompressedInputImage(content, 'nidBackPhoto') || nidBackPhoto || null;
        const body={
          name:fd.get('name').trim(),
          phone:fd.get('phone').trim()||null,
          email:fd.get('email').trim()||null,
          category:fd.get('category').trim()||'general',
          rating:n(fd.get('rating')),
          address:fd.get('address').trim()||null,
          profilePhoto: profileValue,
          profileImage: profileValue,
          photo: profileValue,
          nidFrontPhoto: nidFrontValue,
          nidFrontImage: nidFrontValue,
          nidBackPhoto: nidBackValue,
          nidBackImage: nidBackValue
        };
        const imageBundle = {profilePhoto: profileValue, nidFrontPhoto: nidFrontValue, nidBackPhoto: nidBackValue};
        saveMistriImageCache({...m, ...body, _id: mistriId || idOf(m)}, imageBundle);
        const saved = editing
          ? await api(`/mistris/${mistriId}`,{method:'PUT',body:JSON.stringify(body)})
          : await api('/mistris',{method:'POST',body:JSON.stringify(body)});
        const savedMistri = saved?.data || saved?.result || saved || body;
        saveMistriImageCache({...body, ...savedMistri, _id: idOf(savedMistri) || mistriId || idOf(m)}, imageBundle);
        const savedId = idOf(savedMistri) || mistriId || idOf(m);
        const mergedMistri = {...m, ...body, ...savedMistri, _id: savedId || idOf(savedMistri)};
        if(editing){ state.mistris = state.mistris.map(item => idOf(item) === mistriId ? mergedMistri : item); }
        else{ state.mistris = [mergedMistri, ...state.mistris.filter(item => idOf(item) !== savedId)]; }
        renderMistris();
        closeModal();
        toast(`Mistri ${editing?'Updated':'Added'} Successfully`);
        await initMistris();
      }catch(err){
        submitBtn.disabled=false;
        submitBtn.innerHTML=originalBtn;
        toast(err.message,'error');
      }
    };
  }});
}
function openImagePreview(src, title='Image Preview'){
  src = imageSrc(src);
  if(!src) return;
  openModal(title, `<div class="image-preview-modal"><img src="${escapeHtml(src)}" alt="${escapeHtml(title)}"></div>`);
}
window.openImagePreview=openImagePreview;
window.loadMoreMistris=loadMoreMistris;

function bindItemEnterNext(content, tbodySel, addRowFn){
  const tbody = qs(tbodySel, content);
  if(!tbody || tbody.dataset.enterNextBound === '1') return;
  tbody.dataset.enterNextBound = '1';
  tbody.addEventListener('keydown', e => {
    if(e.key !== 'Enter') return;
    const input = e.target.closest('input.item-name, input.item-qty, input.item-price');
    if(!input) return;
    e.preventDefault();
    const inputs = qsa('input.item-name, input.item-qty, input.item-price', tbody);
    const index = inputs.indexOf(input);
    if(index >= 0 && index < inputs.length - 1){
      const next = inputs[index + 1];
      next.focus();
      if(typeof next.select === 'function') next.select();
      return;
    }
    if(typeof addRowFn === 'function') addRowFn();
    setTimeout(() => {
      const freshInputs = qsa('input.item-name, input.item-qty, input.item-price', tbody);
      const next = freshInputs[index + 1] || qs('tr:last-child .item-name', tbody);
      if(next){
        next.focus();
        if(typeof next.select === 'function') next.select();
      }
    }, 0);
  });
}


function itemRowHtml(item={}, index=0, type='generic'){
  const isInvoice = type === 'invoice';
  const productName = item.name || item.product_name || item.productName || '';
  const itemBrand = item.brand || '-';
  const itemCategory = item.category || item.category_name || '-';
  const itemSize = item.size || item.size_name || item.litre || '-';
  const itemColor = [item.color_name || '', item.color_code || item.color || ''].filter(Boolean).join(' / ') || '-';
  const stockValue = item.current_stock !== undefined && item.current_stock !== null && item.current_stock !== '' ? n(item.current_stock) : '';
  const purchaseValue = n(item.purchase_price || item.purchasePrice || 0);
  const saleValue = n(item.price || item.sale_price || 0);
  const productMeta = isInvoice ? `<div class="invoice-product-picker"><input class="form-control item-name invoice-product-search-input" value="${escapeHtml(productName)}" placeholder="Search stock product or type manual item" autocomplete="off"><div class="stock-product-suggestions"></div><div class="invoice-product-meta"><span class="item-meta-size">${escapeHtml(itemSize !== '-' ? itemSize : '')}</span><span class="item-meta-color">${escapeHtml(itemColor !== '-' ? itemColor : '')}</span><span class="item-meta-stock">${stockValue !== '' ? `Stock: ${escapeHtml(stockValue)}` : ''}</span></div><input type="hidden" class="item-product-id" value="${escapeHtml(item.product_id || item.productId || item.product || '')}"><input type="hidden" class="item-barcode" value="${escapeHtml(item.barcode || '')}"><input type="hidden" class="item-brand" value="${escapeHtml(item.brand || '')}"><input type="hidden" class="item-category" value="${escapeHtml(item.category || item.category_name || '')}"><input type="hidden" class="item-category-id" value="${escapeHtml(item.category_id || '')}"><input type="hidden" class="item-size" value="${escapeHtml(item.size || item.size_name || '')}"><input type="hidden" class="item-size-id" value="${escapeHtml(item.size_id || '')}"><input type="hidden" class="item-color-name" value="${escapeHtml(item.color_name || '')}"><input type="hidden" class="item-color-code" value="${escapeHtml(item.color_code || '')}"><input type="hidden" class="item-unit" value="${escapeHtml(item.unit || '')}"><input type="hidden" class="item-purchase-price" value="${purchaseValue}"><input type="hidden" class="item-current-stock" value="${stockValue !== '' ? stockValue : ''}"></div>` : `<input class="form-control item-name" value="${escapeHtml(productName)}" placeholder="Item name">`;
  if(isInvoice){
    const buyCell = canViewBuyRate() ? `<td class="item-buy-rate-cell buy-rate-col">${money(purchaseValue)}</td>` : '';
    return `<tr data-row class="invoice-stock-row"><td class="row-sl">${index+1}</td><td class="invoice-product-col">${productMeta}</td><td class="item-brand-cell">${escapeHtml(itemBrand)}</td><td class="item-category-cell">${escapeHtml(itemCategory)}</td><td class="item-color-cell">${escapeHtml(itemColor)}</td><td class="item-size-cell">${escapeHtml(itemSize)}</td><td class="item-stock-cell">${stockValue !== '' ? escapeHtml(stockValue) : '-'}</td><td><input class="form-control item-qty invoice-qty-input" value="${escapeHtml(item.qty??1)}"></td>${buyCell}<td class="item-sale-cell"><input class="form-control item-price invoice-price-input" type="number" step="any" value="${saleValue}"></td><td class="item-discount-cell"><span class="text-muted fw-bold">-</span></td><td class="item-total">${money(parseQty(item.qty??1)*saleValue)}</td><td><button type="button" class="btn btn-sm btn-outline-danger remove-item"><i class="bi bi-x"></i></button></td></tr>`;
  }
  return `<tr data-row><td class="row-sl">${index+1}</td><td>${productMeta}</td><td><input class="form-control item-qty" value="${escapeHtml(item.qty??1)}"></td><td><input class="form-control item-price" type="number" step="any" value="${n(item.price)}"></td><td class="item-total">${money(parseQty(item.qty??1)*n(item.price))}</td><td><button type="button" class="btn btn-sm btn-outline-danger remove-item"><i class="bi bi-x"></i></button></td></tr>`;
}
function collectItems(tbodySel){ return qsa(`${tbodySel} tr`).map(tr=>({
  name:qs('.item-name',tr)?.value.trim() || '',
  qty:qs('.item-qty',tr)?.value || 0,
  price:n(qs('.item-price',tr)?.value),
  product_id:qs('.item-product-id',tr)?.value || '',
  productId:qs('.item-product-id',tr)?.value || '',
  barcode:qs('.item-barcode',tr)?.value || '',
  brand:qs('.item-brand',tr)?.value || '',
  category:qs('.item-category',tr)?.value || '',
  category_id:qs('.item-category-id',tr)?.value || '',
  size:qs('.item-size',tr)?.value || '',
  size_id:qs('.item-size-id',tr)?.value || '',
  color_name:qs('.item-color-name',tr)?.value || '',
  color_code:qs('.item-color-code',tr)?.value || '',
  unit:qs('.item-unit',tr)?.value || '',
  purchase_price:n(qs('.item-purchase-price',tr)?.value),
  current_stock:qs('.item-current-stock',tr)?.value === '' ? null : n(qs('.item-current-stock',tr)?.value)
})); }
function updateItemTotals(tbodySel){ qsa(`${tbodySel} tr`).forEach(tr=>{ const qty=qs('.item-qty',tr); const price=qs('.item-price',tr); const totalBox=qs('.item-total',tr); if(!qty || !price || !totalBox) return; const total=parseQty(qty.value)*n(price.value); totalBox.textContent=money(total); const stock=n(qs('.item-current-stock',tr)?.value); const stockBox=qs('.item-stock-cell',tr); if(stockBox && qs('.item-current-stock',tr)?.value !== '') stockBox.innerHTML = parseQty(qty.value)>stock ? `<span class="text-danger fw-bold">${stock}</span>` : `<span class="text-success fw-bold">${stock}</span>`; }); }
function renumberRows(tbody){ qsa('tr',tbody).forEach((tr,i)=>{ const sl=qs('.row-sl',tr); if(sl) sl.textContent=i+1; }); }
function toInputDate(value){ const d=new Date(value); if(Number.isNaN(d.getTime())) return new Date().toISOString().slice(0,10); return d.toISOString().slice(0,10); }
function removeLocalRecord(endpoint, id){
  const map = {
    '/customers': 'customers',
    '/invoices': 'invoices',
    '/suppliers': 'suppliers',
    '/purchases': 'purchases',
    '/mistris': 'mistris',
    '/stock/products': 'products'
  };
  const key = map[endpoint];
  if(key && Array.isArray(state[key])){
    state[key] = state[key].filter(item => idOf(item) !== id);
  }
}
function renderCurrentPage(){
  if(page === 'customers' && typeof renderCustomers === 'function') renderCustomers();
  if(page === 'invoices' && typeof renderInvoices === 'function') renderInvoices();
  if(page === 'suppliers' && typeof renderSuppliers === 'function') renderSuppliers();
  if(page === 'purchases' && typeof renderPurchases === 'function') renderPurchases();
  if(page === 'mistris' && typeof renderMistris === 'function') renderMistris();
  if(page === 'expenses' && typeof renderExpenses === 'function') renderExpenses();
  if(page === 'stock' && typeof renderStock === 'function') renderStock();
  if(page === 'dashboard' && typeof initDashboard === 'function') initDashboard();
}
function deletePermissionForEndpoint(endpoint=''){ const e=String(endpoint); if(e.includes('invoice')) return 'sales.delete'; if(e.includes('purchase')) return 'purchase.delete'; if(e.includes('customer')) return 'customer.delete'; if(e.includes('supplier')) return 'supplier.delete'; if(e.includes('mistri')) return 'mistri.delete'; if(e.includes('expense')) return 'expense.delete'; if(e.includes('stock')) return 'stock.delete'; return ''; }
async function deleteRecord(endpoint,id,refreshFn,label='record'){
  const perm = deletePermissionForEndpoint(endpoint); if(perm && !hasPerm(perm)){ toast('You do not have permission to delete this record.', 'error'); return; }
  if(!id){ toast('Record ID missing. Refresh the page and try again.', 'error'); return; }
  openModal('Confirm Delete', `<div class="confirm-delete-box"><div class="confirm-icon"><i class="bi bi-exclamation-triangle"></i></div><h4>Delete this ${escapeHtml(label)}?</h4><p>This action will remove the selected ${escapeHtml(label)} from the database. Please confirm before continuing.</p><div class="d-flex justify-content-end gap-2 mt-4"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button><button type="button" class="btn btn-danger" id="confirmDeleteBtn"><i class="bi bi-trash3"></i> Delete</button></div></div>`, {onShow:(content)=>{
    const btn=qs('#confirmDeleteBtn', content);
    btn.onclick=async()=>{
      const original=btn.innerHTML;
      btn.disabled=true;
      btn.innerHTML='<span class="spinner-border spinner-border-sm me-2"></span>Deleting...';
      try{
        await api(`${endpoint}/${encodeURIComponent(id)}`,{method:'DELETE'});

        // Remove immediately from the current screen so a stale/cached GET response cannot show it again.
        removeLocalRecord(endpoint, id);
        renderCurrentPage();

        closeModal();
        toast(`${label.charAt(0).toUpperCase()+label.slice(1)} deleted successfully`);

        // Re-sync with server using no-cache GET. If server data is fresh, the deleted row will stay removed.
        if(typeof refreshFn === 'function') await refreshFn();
        removeLocalRecord(endpoint, id);
        renderCurrentPage();
      }catch(err){
        btn.disabled=false;
        btn.innerHTML=original;
        toast(err.message,'error');
      }
    };
  }});
}
function printPurchase(id){ const pur=state.purchases.find(x=>idOf(x)===id); if(pur) printPurchaseData(pur); }
function printPurchaseData(pur){
  const items=pur.items||[];
  const purCode = recordBarcode('PUR', pur);
  const html=`<html><head><title>Purchase</title>${standardPrintStyle()}</head><body><div class="print-page">${printCopyHeader('Purchase Copy', purCode, 'Purchase / Supplier Barcode')}<div class="doc-info"><div><span>Supplier</span><strong>${escapeHtml(pur.supplier||'')}</strong></div><div><span>Phone</span><strong>${escapeHtml(pur.phone||'')}</strong></div><div><span>Date</span><strong>${formatDate(pur.date)}</strong></div></div><table class="table"><thead><tr><th>SL</th><th>ITEM NAME</th><th>QTY</th><th>PRICE</th><th>TOTAL</th></tr></thead><tbody>${items.map((it,i)=>`<tr><td>${i+1}</td><td>${escapeHtml(it.name||'')}</td><td>${it.qty}</td><td>${n(it.price).toFixed(2)}</td><td>${(parseQty(it.qty)*n(it.price)).toFixed(2)}</td></tr>`).join('')}</tbody></table><div class="sum"><div>Subtotal: Tk.${n(pur.subtotal).toFixed(2)}</div><div>Discount: Tk.${n(pur.discount).toFixed(2)}</div><div>Labour Cost: Tk.${n(pur.labour_cost??pur.labourCost).toFixed(2)}</div><div>Transport: Tk.${n(pur.transport_cost??pur.transportCost).toFixed(2)}</div><strong>Grand Total: Tk.${n(pur.amount).toFixed(2)}</strong><div>Total Due: Tk.${n(pur.total_payable??pur.amount).toFixed(2)}</div><div>Paid Amount: Tk.${n(pur.paid).toFixed(2)}</div><h3>${n(pur.due)>=0?'Balance Due':'Advance Balance'}: Tk.${Math.abs(n(pur.due)).toFixed(2)}</h3></div></div></body></html>`;
  printHtml(html);
}




// Settings and Event pages now use backend database with localStorage fallback. Existing business calculations/API flows remain untouched.
const SETTINGS_USERS_KEY = 'cms_settings_users_v1';
const SETTINGS_ROLES_KEY = 'cms_settings_roles_v1';
const EVENTS_KEY = 'cms_events_v1';
state.settingUsers = [];
state.roles = [];
state.events = [];

function readLocalList(key, fallback=[]){
  try{
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    return Array.isArray(value) ? value : fallback;
  }catch(e){ return fallback; }
}
function writeLocalList(key, value){
  try{ localStorage.setItem(key, JSON.stringify(Array.isArray(value) ? value : [])); }catch(e){}
}
function localId(prefix){ return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2,8)}`; }
function defaultRoles(){
  return [
    {id:'role_admin', name:'Admin', description:'Main Admin - full access to all CMS sections', permissions:ALL_PERMISSION_KEYS, status:'Active'},
    {id:'role_manager', name:'Manager', description:'Manage daily business operation', permissions:['dashboard.view','sales.view','sales.create','sales.edit','sales.print','purchase.view','purchase.create','purchase.edit','purchase.print','expense.view','expense.create','expense.edit','expense.print','customer.view','customer.create','customer.edit','customer.print','supplier.view','supplier.create','supplier.edit','supplier.print','reports.view','reports.sales.view','reports.purchase.view','reports.expense.view','reports.print','barcode.view','barcode.scan','barcode.open_result'], status:'Active'},
    {id:'role_sales', name:'Sales', description:'Invoice and customer operation'},
    {id:'role_purchase', name:'Purchase', description:'Purchase and supplier operation'},
    {id:'role_viewer', name:'Viewer', description:'View-only role label'}
  ];
}
async function loadSettingsData(){
  bindPagedInfiniteScroll();
  await Promise.all([loadNextPagedList('roles',true),loadNextPagedList('users',true)]);
  if(!state.roles.length){ state.roles=defaultRoles().slice(0,LIST_PAGE_SIZE); writeLocalList(SETTINGS_ROLES_KEY,state.roles); }
  if(!state.settingUsers.length){
    const current=JSON.parse(localStorage.getItem('cms_user')||'{}');
    state.settingUsers=[{id:'user_current',name:current.name||'Admin',email:current.email||'admin@cms.local',phone:current.phone||'',role:'Admin',status:'Active'}];
    writeLocalList(SETTINGS_USERS_KEY,state.settingUsers);
  }
}

function getRoles(){
  if(state.roles && state.roles.length) return state.roles;
  const roles = readLocalList(SETTINGS_ROLES_KEY, []);
  if(roles.length) return roles;
  const defaults = defaultRoles(); writeLocalList(SETTINGS_ROLES_KEY, defaults); return defaults;
}
function getSettingUsers(){
  if(state.settingUsers && state.settingUsers.length) return state.settingUsers;
  const users = readLocalList(SETTINGS_USERS_KEY, []);
  if(users.length) return users;
  const current = JSON.parse(localStorage.getItem('cms_user') || '{}');
  const seed = [{id:'user_current', name:current.name || 'Admin', email:current.email || 'admin@cms.local', phone:current.phone || '', role:'Admin', status:'Active'}];
  writeLocalList(SETTINGS_USERS_KEY, seed); return seed;
}
function saveSettingUsers(users){ state.settingUsers = users; writeLocalList(SETTINGS_USERS_KEY, users); }
function saveRoles(roles){ state.roles = roles; writeLocalList(SETTINGS_ROLES_KEY, roles); }
function rolePasswordFor(roleName){
  const role = getRoles().find(r => sameName(r.name, roleName));
  return role?.defaultPassword || role?.password || '';
}
function passwordMask(value){ return value ? 'Password set' : 'No password'; }

function rolePermissionCount(role){ return isAdminUser({role:role.name, isAdmin:lower(role.name)==='admin'}) ? ALL_PERMISSION_KEYS.length : (Array.isArray(role.permissions) ? role.permissions.length : 0); }
function permissionGroupHtml(selected=[], disabled=false){
  const selectedSet = new Set(selected || []);
  return `<div class="permission-module-grid">${PERMISSION_GROUPS.map(group => `<div class="permission-module-card"><div class="permission-module-head"><i class="bi ${group.icon}"></i><span>${escapeHtml(group.title)}</span></div><div class="permission-checkbox-row">${group.permissions.map(([key,label]) => `<label><input type="checkbox" name="permissions" value="${escapeHtml(key)}" ${selectedSet.has(key)?'checked':''} ${disabled?'disabled':''}> <span>${escapeHtml(label)}</span></label>`).join('')}</div></div>`).join('')}</div>`;
}
async function initSettings(){
  await loadSettingsData();
  renderSettings();
  const userBtn = qs('#newSettingUserBtn');
  if(userBtn) userBtn.onclick = () => showSettingUserForm();
  const roleBtn = qs('#newRoleBtn');
  if(roleBtn) roleBtn.onclick = () => showRoleForm();
}
function renderSettings(){
  const users = getSettingUsers();
  const roles = getRoles();
  const current = JSON.parse(localStorage.getItem('cms_user') || '{}');
  const currentBox = qs('#currentUserBox');
  if(currentBox){ currentBox.innerHTML = `<div class="settings-current-avatar">${escapeHtml((current.name || 'U')[0]).toUpperCase()}</div><div><h4>${escapeHtml(current.name || 'User')}</h4><p>${escapeHtml(current.email || 'No email')}</p><small>${escapeHtml(current.phone || 'No phone')}</small></div>`; }
  const summary = qs('#roleSummaryBox');
  if(summary){ summary.innerHTML = roles.map(r => `<span class="role-chip"><i class="bi bi-shield-check"></i>${escapeHtml(r.name)}</span>`).join(''); }
  const userWrap = qs('#settingsUsersList');
  if(userWrap){ userWrap.innerHTML = users.length ? users.map(u => `<div class="settings-list-item"><div class="settings-user-mini"><div class="settings-mini-avatar">${escapeHtml((u.name||'U')[0]).toUpperCase()}</div><div><strong>${escapeHtml(u.name || 'Unnamed User')}</strong><span>${escapeHtml(u.email || 'No email')} • ${escapeHtml(u.phone || 'No phone')}</span><small><i class="bi bi-key"></i> ${escapeHtml(passwordMask(u.password || u.passwordSet || rolePasswordFor(u.role)))}</small></div></div><div class="settings-item-actions"><span class="status-badge paid">${escapeHtml(u.role || 'User')}</span><span class="status-badge ${lower(u.status)==='inactive'?'due':'paid'}">${escapeHtml(u.status || 'Active')}</span>${hasPerm('users.edit')?`<button class="btn btn-sm btn-outline-primary" onclick="showSettingUserForm('${escapeHtml(idOf(u))}')"><i class="bi bi-pencil-square"></i></button>`:''}${hasPerm('users.delete')?`<button class="btn btn-sm btn-outline-danger" onclick="deleteSettingUser('${escapeHtml(idOf(u))}')"><i class="bi bi-trash3"></i></button>`:''}</div></div>`).join('') : '<div class="empty-state">No users found.</div>'; }
  const roleWrap = qs('#settingsRolesList');
  if(roleWrap){ roleWrap.innerHTML = roles.length ? roles.map(r => `<div class="settings-list-item ${lower(r.name)==='admin'?'admin-role-lock':''}"><div><strong>${escapeHtml(r.name || 'Role')}</strong><span>${escapeHtml(r.description || 'No description')}</span><small><i class="bi bi-key"></i> ${escapeHtml(passwordMask(r.defaultPassword || r.password || r.passwordSet))} • ${rolePermissionCount(r)} permissions</small></div><div class="settings-item-actions"><span class="status-badge ${lower(r.status)==='inactive'?'due':'paid'}">${escapeHtml(r.status || 'Active')}</span>${hasPerm('roles.edit')||hasPerm('roles.permission_manage')?`<button class="btn btn-sm btn-outline-primary" onclick="showRoleForm('${escapeHtml(idOf(r))}')"><i class="bi bi-pencil-square"></i></button>`:''}${hasPerm('roles.delete')&&lower(r.name)!=='admin'?`<button class="btn btn-sm btn-outline-danger" onclick="deleteRole('${escapeHtml(idOf(r))}')"><i class="bi bi-trash3"></i></button>`:''}</div></div>`).join('') : '<div class="empty-state">No roles found.</div>'; }
}
function showSettingUserForm(userId=''){
  if(userId && !hasPerm('users.edit')){ toast('You do not have permission to edit users.', 'error'); return; }
  if(!userId && !hasPerm('users.create')){ toast('You do not have permission to create users.', 'error'); return; }
  const users = getSettingUsers();
  const roles = getRoles();
  const u = users.find(x => idOf(x) === userId) || {};
  const editing = !!userId;
  openModal(editing ? 'Edit User' : 'Add User', `<form id="settingUserForm" class="professional-form"><div class="form-section"><h4><i class="bi bi-person-gear"></i> User Information</h4><div class="row g-3"><div class="col-md-6"><label class="form-label">Full Name</label><input class="form-control" name="name" value="${escapeHtml(u.name||'')}" required></div><div class="col-md-6"><label class="form-label">Email</label><input class="form-control" name="email" type="email" value="${escapeHtml(u.email||'')}"></div><div class="col-md-6"><label class="form-label">Phone</label><input class="form-control" name="phone" value="${escapeHtml(u.phone||'')}"></div><div class="col-md-6"><label class="form-label">Password</label><input class="form-control" name="password" type="password" placeholder="${editing?'Leave blank to keep current password':'Set user login password'}"><small class="text-muted">${editing?'Blank রাখলে আগের password থাকবে.':'এই password দিয়ে user login করতে পারবে.'}</small></div><div class="col-md-6"><label class="form-label">Role</label><select class="form-select" name="role">${roles.map(r=>`<option value="${escapeHtml(r.name)}" ${sameName(r.name,u.role)?'selected':''}>${escapeHtml(r.name)}</option>`).join('')}</select></div><div class="col-md-6"><label class="form-label">Status</label><select class="form-select" name="status"><option ${lower(u.status)!=='inactive'?'selected':''}>Active</option><option ${lower(u.status)==='inactive'?'selected':''}>Inactive</option></select></div></div></div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" type="submit">${editing?'Update':'Save'} User</button></div></form>`, {onShow:(content)=>{
    qs('#settingUserForm', content).onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const typedPassword = fd.get('password').trim();
      const selectedRole = fd.get('role');
      const item = {name:fd.get('name').trim(), email:fd.get('email').trim(), phone:fd.get('phone').trim(), role:selectedRole, status:fd.get('status')};
      if(typedPassword) item.password = typedPassword;
      try{
        if(editing) await api(`/users/${userId}`, {method:'PUT', body:JSON.stringify(item)});
        else await api('/users', {method:'POST', body:JSON.stringify(item)});
        await loadSettingsData(); closeModal(); toast(`User ${editing?'updated':'created'} successfully`); renderSettings();
      }catch(err){
        const localItem = {id:userId || localId('user'), ...item, password: typedPassword || u.password || rolePasswordFor(selectedRole)};
        const next = editing ? users.map(x => idOf(x) === userId ? localItem : x) : [localItem, ...users];
        saveSettingUsers(next); closeModal(); toast(`User saved locally: ${err.message}`, 'error'); renderSettings();
      }
    };
  }});
}
async function deleteSettingUser(userId){
  if(!hasPerm('users.delete')){ toast('You do not have permission to delete users.', 'error'); return; }
  if(!confirm('Delete this user from settings?')) return;
  try{ await api(`/users/${userId}`, {method:'DELETE'}); await loadSettingsData(); toast('User deleted successfully'); }
  catch(err){ saveSettingUsers(getSettingUsers().filter(u => idOf(u) !== userId)); toast(`User deleted locally: ${err.message}`, 'error'); }
  renderSettings();
}
function showRoleForm(roleId=''){
  if(roleId && !hasAnyPerm(['roles.edit','roles.permission_manage'])){ toast('You do not have permission to edit roles.', 'error'); return; }
  if(!roleId && !hasPerm('roles.create')){ toast('You do not have permission to create roles.', 'error'); return; }
  const roles = getRoles();
  const r = roles.find(x => idOf(x) === roleId) || {};
  const editing = !!roleId;
  const adminRole = lower(r.name) === 'admin';
  const selectedPermissions = adminRole ? ALL_PERMISSION_KEYS : (Array.isArray(r.permissions) ? r.permissions : []);
  openModal(editing ? 'Edit Role & Permissions' : 'Add Role', `<form id="roleForm" class="professional-form"><div class="form-section"><h4><i class="bi bi-shield-lock"></i> Role Information</h4><div class="row g-3"><div class="col-md-6"><label class="form-label">Role Name</label><input class="form-control" name="name" value="${escapeHtml(r.name||'')}" ${adminRole?'readonly':''} required></div><div class="col-md-6"><label class="form-label">Status</label><select class="form-select" name="status" ${adminRole?'disabled':''}><option ${lower(r.status)!=='inactive'?'selected':''}>Active</option><option ${lower(r.status)==='inactive'?'selected':''}>Inactive</option></select></div><div class="col-md-6"><label class="form-label">Default User Password</label><input class="form-control" name="defaultPassword" type="password" placeholder="${editing?'Leave blank to keep current password':'Set password for this role'}"><small class="text-muted">User password blank থাকলে এই role password use হবে.</small></div><div class="col-md-6"><label class="form-label">Role Login Email</label><input class="form-control" name="loginEmail" type="email" value="${escapeHtml(r.loginEmail || r.email || '')}" placeholder="example@email.com"></div><div class="col-md-6"><label class="form-label">Role Login Phone</label><input class="form-control" name="loginPhone" value="${escapeHtml(r.loginPhone || r.phone || '')}" placeholder="Optional phone login"></div><div class="col-12"><label class="form-label">Description</label><textarea class="form-control" name="description" rows="2">${escapeHtml(r.description||'')}</textarea></div></div></div><div class="form-section"><h4><i class="bi bi-ui-checks-grid"></i> Module Permissions</h4><p class="text-muted fw-semibold mb-3">Only checked modules/actions will be visible and usable for this role. Admin always has all permissions.</p>${permissionGroupHtml(selectedPermissions, adminRole || !hasPerm('roles.permission_manage'))}</div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" type="submit">${editing?'Update':'Save'} Role</button></div></form>`, {onShow:(content)=>{
    qs('#roleForm', content).onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const roleName = fd.get('name').trim();
      const typedPassword = fd.get('defaultPassword').trim();
      const permissions = adminRole ? ALL_PERMISSION_KEYS : Array.from(e.target.querySelectorAll('input[name="permissions"]:checked')).map(x=>x.value);
      const item = {name:roleName, description:fd.get('description').trim(), loginEmail:fd.get('loginEmail').trim(), loginPhone:fd.get('loginPhone').trim(), status:adminRole?'Active':fd.get('status'), permissions};
      if(typedPassword) item.defaultPassword = typedPassword;
      try{
        if(editing) await api(`/roles/${roleId}`, {method:'PUT', body:JSON.stringify(item)});
        else await api('/roles', {method:'POST', body:JSON.stringify(item)});
        await loadSettingsData(); closeModal(); toast(`Role ${editing?'updated':'created'} successfully`); renderSettings();
      }catch(err){
        const localItem = {id:roleId || localId('role'), ...item, defaultPassword: typedPassword || r.defaultPassword || r.password || '', permissions:item.permissions};
        const next = editing ? roles.map(x => idOf(x) === roleId ? localItem : x) : [localItem, ...roles];
        saveRoles(next); closeModal(); toast(`Role saved locally: ${err.message}`, 'error'); renderSettings();
      }
    };
  }});
}
async function deleteRole(roleId){
  if(!hasPerm('roles.delete')){ toast('You do not have permission to delete roles.', 'error'); return; }
  const role = getRoles().find(r => idOf(r) === roleId);
  if(lower(role?.name) === 'admin'){ toast('Main Admin role cannot be deleted.', 'error'); return; }
  if(!confirm('Delete this role label?')) return;
  try{ await api(`/roles/${roleId}`, {method:'DELETE'}); await loadSettingsData(); toast('Role deleted successfully'); }
  catch(err){ saveRoles(getRoles().filter(r => idOf(r) !== roleId)); toast(`Role deleted locally: ${err.message}`, 'error'); }
  renderSettings();
}
async function loadEventsData(){ await loadNextPagedList('events',true); await loadEventSummary(); }
function getEvents(){ return state.events && state.events.length ? state.events : readLocalList(EVENTS_KEY, []); }
function saveEvents(events){ state.events = events; writeLocalList(EVENTS_KEY, events); }
function getEventSponsors(ev){ return Array.isArray(ev.sponsors) ? ev.sponsors : []; }
const EVENT_PHOTO_CACHE_KEY = 'cms_event_photo_cache_v1';
function eventPhotoCache(){ try{return JSON.parse(localStorage.getItem(EVENT_PHOTO_CACHE_KEY)||'{}')||{};}catch(e){return{};} }
function saveEventPhotoCache(ev, photo){
  const id = idOf(ev); const src = imageSrc(photo || ev?.eventPhoto || ev?.photo || '');
  if(!id || !src) return;
  const cache = eventPhotoCache(); cache[id] = src;
  try{ localStorage.setItem(EVENT_PHOTO_CACHE_KEY, JSON.stringify(cache)); }catch(e){}
}
function getEventPhoto(ev){
  const src = imageSrc(ev?.eventPhoto || ev?.event_photo || ev?.eventImage || ev?.event_image || ev?.photo || ev?.image || ev?.banner || ev?.bannerImage || '');
  if(src){ saveEventPhotoCache(ev, src); return src; }
  const id = idOf(ev); return id ? imageSrc(eventPhotoCache()[id] || '') : '';
}
async function getEventPhotoInput(content, currentPhoto=''){
  const input = qs('input[name="eventPhoto"]', content);
  if(!input || !input.files || !input.files[0]) return currentPhoto || '';
  if(input.dataset.compressedImage) return input.dataset.compressedImage;
  const compressed = await compressImageFile(input.files[0], {maxSize:1100, quality:0.78, maxBytes:320*1024});
  input.dataset.compressedImage = compressed;
  return compressed;
}
function sponsorChecklist(list, label, inputName, selectedIds=[]){
  if(!list.length) return `<div class="sponsor-checklist-empty">No ${escapeHtml(label)} found.</div>`;
  return `<div class="sponsor-checklist">${list.map(item => {
    const id = idOf(item);
    const checked = selectedIds.includes(id) ? 'checked' : '';
    const title = item.name || item.company || 'Unnamed';
    const sub = [item.phone || item.hrPhone || '', item.category || item.company || ''].filter(Boolean).join(' • ');
    return `<label class="form-check d-flex gap-2 align-items-start border-bottom py-2 m-0"><input class="form-check-input mt-1" type="checkbox" name="${escapeHtml(inputName)}" value="${escapeHtml(id)}" ${checked}><span><strong>${escapeHtml(title)}</strong>${sub ? `<small class="d-block text-muted">${escapeHtml(sub)}</small>` : ''}</span></label>`;
  }).join('')}</div>`;
}
async function ensureEventSupportData(){ await Promise.all([ensureCustomersLoaded(),ensureSuppliersLoaded(),ensureMistrisLoaded()]); }
function collectSelectedSponsors(form){
  const selected = [];
  const addFrom = (inputName, type, source) => {
    Array.from(form.querySelectorAll(`input[name="${inputName}"]:checked`)).forEach(input => {
      const found = source.find(item => idOf(item) === input.value);
      if(found){ selected.push({type, id:idOf(found), name:found.name || found.company || 'Unnamed', phone:found.phone || found.hrPhone || '', category:found.category || found.company || ''}); }
    });
  };
  addFrom('sponsorCustomers','Customer',fullDataCache.customers||state.customers||[]);
  addFrom('sponsorSuppliers','Supplier',fullDataCache.suppliers||state.suppliers||[]);
  addFrom('sponsorMistris','Mistri',fullDataCache.mistris||state.mistris||[]);
  return selected;
}
async function initEvents(){
  bindPagedInfiniteScroll(); await loadEventsData();
  const search=qs('#eventSearch'); if(search) search.oninput=()=>debouncePagedReload('events');
  const addBtn=qs('#newEventBtn'); if(addBtn) addBtn.onclick=()=>showEventForm();
}
function eventStatus(event){
  if(lower(event.status) === 'completed') return 'Completed';
  const date = new Date(`${event.date || ''}T${event.time || '00:00'}`);
  if(!Number.isNaN(date.getTime()) && date < new Date(new Date().setHours(0,0,0,0))) return 'Expired';
  return event.status || 'Upcoming';
}
function renderEvents(){
  const events = getEvents().sort((a,b)=>String(a.date).localeCompare(String(b.date)) || String(a.time).localeCompare(String(b.time)));
  const q = lower(qs('#eventSearch')?.value || '');
  const list = events.filter(ev => {
    const sponsorText = getEventSponsors(ev).map(sp => `${sp.type} ${sp.name} ${sp.phone} ${sp.category}`).join(' ');
    return [ev.title, ev.type, ev.location, ev.status, sponsorText].some(v => lower(v).includes(q));
  });
  const eventSummary=state.eventSummary||{};
  if(qs('#totalEventsCount')) qs('#totalEventsCount').textContent = n(eventSummary.totalEvents ?? events.length);
  if(qs('#upcomingEventsCount')) qs('#upcomingEventsCount').textContent = n(eventSummary.upcomingEvents ?? events.filter(e=>lower(eventStatus(e))==='upcoming').length);
  if(qs('#completedEventsCount')) qs('#completedEventsCount').textContent = n(eventSummary.completedEvents ?? events.filter(e=>lower(eventStatus(e))==='completed').length);
  const wrap = qs('#eventsList'); if(!wrap) return;
  wrap.innerHTML = list.length ? list.map(ev => {
    const eventId = idOf(ev);
    const status = eventStatus(ev);
    const badgeClass = lower(status)==='completed' ? 'paid' : (lower(status)==='expired' ? 'due' : 'paid');
    const sponsors = getEventSponsors(ev);
    const photo = getEventPhoto(ev);
    const photoHtml = photo ? `<div class="event-photo-thumb"><img src="${escapeHtml(photo)}" alt="${escapeHtml(ev.title || 'Event')} photo" loading="lazy"></div>` : '';
    const sponsorHtml = sponsors.length ? `<div class="meta mt-2"><span><i class="bi bi-award"></i><strong>Members/Sponsors:</strong></span>${sponsors.slice(0,6).map((sp,idx) => `<span><i class="bi bi-person-badge"></i>${escapeHtml(sp.type)}: ${escapeHtml(sp.name)}${sp.phone ? ' • ' + escapeHtml(sp.phone) : ''}</span>`).join('')}${sponsors.length>6?`<span>+${sponsors.length-6} more</span>`:''}</div>` : `<div class="meta mt-2"><span><i class="bi bi-award"></i>No member selected</span></div>`;
    return `<article class="event-card">${photoHtml}<div class="event-date"><strong>${escapeHtml(String(ev.date || '--').slice(8,10) || '--')}</strong><span>${escapeHtml(String(ev.date || '').slice(0,7) || 'No date')}</span></div><div class="event-body"><div class="supplier-card-head"><div><h3>${escapeHtml(ev.title || 'Untitled Event')}</h3><p>${escapeHtml(ev.type || 'General')}</p></div><span class="status-badge ${badgeClass}">${escapeHtml(status)}</span></div><div class="meta"><span><i class="bi bi-clock"></i>${escapeHtml(ev.time || 'No time')}</span><span><i class="bi bi-geo-alt"></i>${escapeHtml(ev.location || 'No location')}</span></div>${sponsorHtml}<p class="event-note">${escapeHtml(ev.description || 'No description')}</p><div class="card-actions action-row"><button class="btn btn-sm btn-outline-secondary" onclick="showEventView('${escapeHtml(eventId)}')"><i class="bi bi-eye"></i> View</button><button class="btn btn-sm btn-outline-primary" onclick="showEventForm('${escapeHtml(eventId)}')"><i class="bi bi-pencil-square"></i> Edit</button><button class="btn btn-sm btn-outline-info" onclick="showEventMembersForm('${escapeHtml(eventId)}')"><i class="bi bi-person-plus"></i> Add Member</button><button class="btn btn-sm btn-outline-dark" onclick="showEventPrintPanel('${escapeHtml(eventId)}')"><i class="bi bi-printer"></i> Print Token</button><button class="btn btn-sm btn-outline-success" onclick="markEventCompleted('${escapeHtml(eventId)}')"><i class="bi bi-check2-circle"></i> Complete</button><button class="btn btn-sm btn-outline-danger" onclick="deleteEvent('${escapeHtml(eventId)}')"><i class="bi bi-trash3"></i> Delete</button></div></div></article>`;
  }).join('') : '<div class="empty-state"><i class="bi bi-calendar-event fs-1 d-block mb-2"></i>No events found.</div>';
}

function showEventView(eventId){
  const ev = getEvents().find(x => idOf(x) === eventId);
  if(!ev){ toast('Event not found', 'error'); return; }
  const photo = getEventPhoto(ev);
  const sponsors = getEventSponsors(ev);
  const grouped = {
    Customer: sponsors.filter(sp => lower(sp.type) === 'customer'),
    Supplier: sponsors.filter(sp => lower(sp.type) === 'supplier'),
    Mistri: sponsors.filter(sp => lower(sp.type) === 'mistri')
  };
  const memberList = Object.entries(grouped).map(([type, items]) => {
    const rows = items.length ? items.map((sp, idx) => `<div class="event-member-row"><div><strong>${escapeHtml(sp.name || 'Unnamed')}</strong><span>${escapeHtml(sp.phone || 'No phone')} ${sp.category ? ' • '+escapeHtml(sp.category) : ''}</span></div><span class="event-mini-type">${escapeHtml(type)} #${idx+1}</span></div>`).join('') : `<div class="empty-state small-empty">No ${escapeHtml(type)} selected.</div>`;
    return `<div class="col-lg-4"><div class="form-section h-100"><h4><i class="bi bi-person-badge"></i> ${escapeHtml(type)} Members</h4>${rows}</div></div>`;
  }).join('');
  const tokenId = recordBarcode('EVENT', ev);
  openModal(`Event View - ${escapeHtml(ev.title || 'Event')}`, `<div class="professional-form event-view-modal"><div class="row g-3"><div class="col-lg-4"><div class="form-section h-100 text-center"><h4><i class="bi bi-calendar-event"></i> Event Photo</h4>${photo ? `<img class="event-view-photo" src="${escapeHtml(photo)}" alt="Event photo">` : `<div class="event-view-photo empty-doc"><i class="bi bi-image"></i><span>No event photo</span></div>`}<h3 class="mt-3 mb-1">${escapeHtml(ev.title || 'Untitled Event')}</h3><p class="text-muted fw-bold mb-3">${escapeHtml(ev.type || 'General')}</p><span class="status-badge ${lower(eventStatus(ev)) === 'completed' ? 'paid' : 'due'}">${escapeHtml(eventStatus(ev))}</span>${barcodeBlock(tokenId, 'Event Barcode')}</div></div><div class="col-lg-8"><div class="form-section h-100"><h4><i class="bi bi-info-circle"></i> Event Information</h4><div class="row g-3"><div class="col-md-6"><label class="form-label">Title</label><div class="form-control bg-light">${escapeHtml(ev.title || '-')}</div></div><div class="col-md-6"><label class="form-label">Type</label><div class="form-control bg-light">${escapeHtml(ev.type || '-')}</div></div><div class="col-md-4"><label class="form-label">Date</label><div class="form-control bg-light">${escapeHtml(formatDate(ev.date) || '-')}</div></div><div class="col-md-4"><label class="form-label">Time</label><div class="form-control bg-light">${escapeHtml(ev.time || '-')}</div></div><div class="col-md-4"><label class="form-label">Status</label><div class="form-control bg-light">${escapeHtml(eventStatus(ev))}</div></div><div class="col-12"><label class="form-label">Location</label><div class="form-control bg-light">${escapeHtml(ev.location || '-')}</div></div><div class="col-12"><label class="form-label">Description / Note</label><div class="form-control bg-light" style="min-height:90px">${escapeHtml(ev.description || '-')}</div></div></div></div></div></div><div class="row g-3 mt-1">${memberList}</div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Close</button><button class="btn btn-outline-info" onclick="showEventMembersForm('${escapeHtml(eventId)}')"><i class="bi bi-person-plus"></i> Add Member</button><button class="btn btn-outline-dark" onclick="showEventPrintPanel('${escapeHtml(eventId)}')"><i class="bi bi-printer"></i> Print Token</button><button class="btn btn-primary" onclick="showEventForm('${escapeHtml(eventId)}')"><i class="bi bi-pencil-square"></i> Edit Event</button></div></div>`);
}

async function showEventForm(eventId=''){ await ensureEventSupportData();
  const events = getEvents();
  const ev = events.find(x => idOf(x) === eventId) || {};
  const editing = !!eventId;
  const selectedSponsors = getEventSponsors(ev);
  const selectedCustomerIds = selectedSponsors.filter(sp => lower(sp.type) === 'customer').map(sp => sp.id);
  const selectedSupplierIds = selectedSponsors.filter(sp => lower(sp.type) === 'supplier').map(sp => sp.id);
  const selectedMistriIds = selectedSponsors.filter(sp => lower(sp.type) === 'mistri').map(sp => sp.id);
  const currentPhoto = getEventPhoto(ev);
  openModal(editing ? 'Edit Event' : 'Create Event', `<form id="eventForm" class="professional-form"><div class="form-section"><h4><i class="bi bi-calendar-event"></i> Event Information</h4><div class="row g-3"><div class="col-md-6"><label class="form-label">Event Title</label><input class="form-control" name="title" value="${escapeHtml(ev.title||'')}" required></div><div class="col-md-3"><label class="form-label">Type</label><input class="form-control" name="type" value="${escapeHtml(ev.type||'General')}"></div><div class="col-md-3"><label class="form-label">Status</label><select class="form-select" name="status"><option ${lower(ev.status)!=='completed'?'selected':''}>Upcoming</option><option ${lower(ev.status)==='completed'?'selected':''}>Completed</option></select></div><div class="col-md-4"><label class="form-label">Date</label><input class="form-control" type="date" name="date" value="${escapeHtml(ev.date || new Date().toISOString().slice(0,10))}" required></div><div class="col-md-4"><label class="form-label">Time</label><input class="form-control" type="time" name="time" value="${escapeHtml(ev.time || '')}"></div><div class="col-md-4"><label class="form-label">Location</label><input class="form-control" name="location" value="${escapeHtml(ev.location||'')}"></div><div class="col-md-5"><label class="form-label">Event Photo</label><input class="form-control" type="file" name="eventPhoto" accept="image/*"><small class="text-muted">Photo will be compressed before save.</small></div><div class="col-md-7"><div class="image-preview event-photo-preview${currentPhoto?' has-image':''}" id="eventPhotoPreview">${currentPhoto?`<img src="${escapeHtml(currentPhoto)}" alt="Event photo">`:`<i class="bi bi-image"></i><span>Event photo not added</span>`}</div></div><div class="col-12"><label class="form-label">Description / Note</label><textarea class="form-control" name="description" rows="4">${escapeHtml(ev.description||'')}</textarea></div></div></div><div class="form-section"><h4><i class="bi bi-award"></i> Sponsor / Member Checklist</h4><p class="text-muted fw-semibold mb-3">Tick Customer, Supplier and Mistri members. When you edit this event, saved members will stay checked and editable.</p><div class="row g-3"><div class="col-lg-4"><label class="form-label">Customer</label>${sponsorChecklist(fullDataCache.customers||state.customers||[], 'Customer', 'sponsorCustomers', selectedCustomerIds)}</div><div class="col-lg-4"><label class="form-label">Supplier / Sponsor</label>${sponsorChecklist(fullDataCache.suppliers||state.suppliers||[], 'Supplier', 'sponsorSuppliers', selectedSupplierIds)}</div><div class="col-lg-4"><label class="form-label">Mistri</label>${sponsorChecklist(fullDataCache.mistris||state.mistris||[], 'Mistri', 'sponsorMistris', selectedMistriIds)}</div></div></div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" type="submit">${editing?'Update':'Save'} Event</button></div></form>`, {onShow:(content)=>{
    bindImagePreview(content, 'eventPhoto', 'eventPhotoPreview', 'Event Photo');
    qs('#eventForm', content).onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const photoValue = await getEventPhotoInput(content, currentPhoto);
      const item = {title:fd.get('title').trim(), type:fd.get('type').trim(), status:fd.get('status'), date:fd.get('date'), time:fd.get('time'), location:fd.get('location').trim(), description:fd.get('description').trim(), eventPhoto:photoValue, photo:photoValue, sponsors:collectSelectedSponsors(e.target)};
      try{
        let saved;
        if(editing) saved = await api(`/events/${eventId}`, {method:'PUT', body:JSON.stringify(item)});
        else saved = await api('/events', {method:'POST', body:JSON.stringify(item)});
        saveEventPhotoCache({...item, ...(unwrapResponse(saved)||{}), _id:eventId || idOf(unwrapResponse(saved)||{})}, photoValue);
        await loadEventsData(); closeModal(); toast(`Event ${editing?'updated':'created'} successfully`); renderEvents();
      }catch(err){
        const localItem = {id:eventId || localId('event'), ...ev, ...item};
        saveEventPhotoCache(localItem, photoValue);
        const next = editing ? events.map(x => idOf(x) === eventId ? localItem : x) : [localItem, ...events];
        saveEvents(next); closeModal(); toast(`Event saved locally: ${err.message}`, 'error'); renderEvents();
      }
    };
  }});
}
async function showEventMembersForm(eventId){ await ensureEventSupportData();
  const events = getEvents();
  const ev = events.find(x => idOf(x) === eventId);
  if(!ev){ toast('Event not found','error'); return; }
  const selectedSponsors = getEventSponsors(ev);
  const selectedCustomerIds = selectedSponsors.filter(sp => lower(sp.type) === 'customer').map(sp => sp.id);
  const selectedSupplierIds = selectedSponsors.filter(sp => lower(sp.type) === 'supplier').map(sp => sp.id);
  const selectedMistriIds = selectedSponsors.filter(sp => lower(sp.type) === 'mistri').map(sp => sp.id);
  openModal('Add / Edit Event Members', `<form id="eventMembersForm" class="professional-form"><div class="form-section"><h4><i class="bi bi-person-plus"></i> ${escapeHtml(ev.title || 'Event')} Members</h4><p class="text-muted fw-semibold mb-3">Select individual Customer, Supplier/Sponsor and Mistri for this event.</p><div class="row g-3"><div class="col-lg-4"><label class="form-label">Customer</label>${sponsorChecklist(fullDataCache.customers||state.customers||[], 'Customer', 'sponsorCustomers', selectedCustomerIds)}</div><div class="col-lg-4"><label class="form-label">Supplier / Sponsor</label>${sponsorChecklist(fullDataCache.suppliers||state.suppliers||[], 'Supplier', 'sponsorSuppliers', selectedSupplierIds)}</div><div class="col-lg-4"><label class="form-label">Mistri</label>${sponsorChecklist(fullDataCache.mistris||state.mistris||[], 'Mistri', 'sponsorMistris', selectedMistriIds)}</div></div></div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" type="submit"><i class="bi bi-check2-circle"></i> Save Members</button></div></form>`, {onShow:(content)=>{
    qs('#eventMembersForm', content).onsubmit = async e => {
      e.preventDefault();
      const body = {...ev, sponsors:collectSelectedSponsors(e.target)};
      try{ await api(`/events/${eventId}/members`, {method:'PATCH', body:JSON.stringify({sponsors:body.sponsors})}); await loadEventsData(); closeModal(); toast('Event members updated'); renderEvents(); }
      catch(err){ saveEvents(events.map(x => idOf(x) === eventId ? body : x)); closeModal(); toast(`Members saved locally: ${err.message}`, 'error'); renderEvents(); }
    };
  }});
}
function eventPrintStyle(){
  return `<style>
    *{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;padding:24px;color:#111827;background:#f3f4f6}.print-doc{max-width:860px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:26px;padding:0;overflow:hidden;box-shadow:0 18px 45px rgba(15,23,42,.16)}.print-shop-top{display:flex;justify-content:space-between;gap:16px;align-items:center;background:#ffffff;color:#0f172a;border-bottom:4px solid #1d4ed8;padding:18px 24px}.print-shop-brand{display:flex;align-items:center;gap:14px}.print-shop-logo{width:70px;height:70px;border-radius:18px;object-fit:cover;border:2px solid #e5e7eb}.print-shop-brand h2{margin:0;font-size:25px;font-weight:900;letter-spacing:.05em}.print-shop-brand p{margin:4px 0 0;color:#475569;font-weight:800;line-height:1.4}.print-hero{background:linear-gradient(135deg,#0f172a,#1d4ed8,#16a34a);color:#fff;padding:30px;text-align:center;position:relative}.print-hero:after{content:"";position:absolute;inset:auto 30px -18px 30px;height:36px;border-radius:999px;background:rgba(255,255,255,.2);filter:blur(12px)}.print-hero h1{margin:0;font-size:34px;font-weight:900;letter-spacing:.08em}.print-hero p{margin:8px 0 0;color:#e0f2fe;font-weight:700}.print-body{padding:30px}.print-photo{width:100%;max-height:230px;object-fit:cover;border-radius:18px;margin:0 0 18px;border:5px solid #fff;box-shadow:0 10px 25px rgba(15,23,42,.16)}.print-title{font-size:30px;margin:0 0 14px;font-weight:900;color:#0f172a}.print-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:18px 0}.print-box{border:1px solid #dbeafe;background:#f8fafc;border-radius:16px;padding:14px}.print-box span{display:block;font-size:11px;color:#64748b;font-weight:900;text-transform:uppercase;letter-spacing:.07em}.print-box strong{font-size:17px;color:#0f172a}.print-note{border-left:5px solid #2563eb;background:#eff6ff;padding:14px 16px;border-radius:14px;margin:16px 0;color:#1f2937}.barcode-block{display:inline-block;background:#fff;border:1px solid #cbd5e1;border-radius:14px;padding:9px 12px;text-align:center;min-width:280px;box-shadow:0 6px 18px rgba(15,23,42,.08)}.barcode-block span{display:block;font-size:10px;text-transform:uppercase;font-weight:900;color:#334155;margin-bottom:4px;letter-spacing:.08em}.barcode-svg{width:270px;max-width:100%;height:auto}.print-barcode-wrap{text-align:center;margin:20px 0 4px}.token{max-width:600px}.token .print-hero{padding:24px}.token .print-title{text-align:center}.token-number{font-size:30px;font-weight:900;text-align:center;margin:14px auto;border:2px dashed #1d4ed8;border-radius:16px;padding:16px;background:#eff6ff;color:#1e3a8a}.token-valid{text-align:center;font-weight:900;text-transform:uppercase;color:#166534;background:#dcfce7;border-radius:999px;padding:10px 16px;margin-top:16px}.member-badge{display:inline-block;border-radius:999px;background:#fef3c7;color:#92400e;padding:6px 12px;font-weight:900;margin-bottom:12px}@media print{body{background:#fff;padding:0}.print-doc{box-shadow:none;border:1px solid #111827}.print-shop-top,.print-hero{print-color-adjust:exact;-webkit-print-color-adjust:exact}.barcode-block{break-inside:avoid}button{display:none}}
  </style>`;
}
function eventPrintHeader(title, barcodeValue='', barcodeLabel='Event Barcode'){
  return `<div class="print-shop-top"><div class="print-shop-brand">${shopLogoImg()}<div><h2>${escapeHtml(SHOP_INFO.name)}</h2><p>${escapeHtml(SHOP_INFO.branch)}<br>${escapeHtml(SHOP_INFO.address)} | Phone: ${escapeHtml(SHOP_INFO.phone)}</p></div></div>${barcodeValue ? barcodeBlock(barcodeValue, barcodeLabel) : ''}</div>`;
}

function printHtmlDocument(title, html){
  const win = window.open('', '_blank', 'width=900,height=700');
  if(!win){ toast('Popup blocked. Please allow popup for print.', 'error'); return; }
  win.document.write(`<!doctype html><html><head><title>${escapeHtml(title)}</title>${eventPrintStyle()}</head><body>${html}<script>window.onload=function(){window.print();}</script></body></html>`);
  win.document.close();
}
function eventPrintPhoto(ev){ const photo = getEventPhoto(ev); return photo ? `<img class="print-photo" src="${escapeHtml(photo)}" alt="Event Photo">` : ''; }
function sponsorTokenNo(ev, sp, index){ return `${String(ev.date||'').replaceAll('-','') || 'EVENT'}-${String(sp.type||'MEM').slice(0,3).toUpperCase()}-${String(index+1).padStart(3,'0')}`; }
function printEventInvitation(eventId, sponsorIndex){
  const ev = getEvents().find(x => idOf(x) === eventId); if(!ev) return toast('Event not found','error');
  const sp = getEventSponsors(ev)[Number(sponsorIndex)]; if(!sp) return toast('Member not found','error');
  const token = sponsorTokenNo(ev, sp, Number(sponsorIndex));
  const html = `<div class="print-doc invitation">${eventPrintHeader('Event Invitation', token, 'Invitation Barcode')}<div class="print-hero"><h1>OFFICIAL EVENT INVITATION</h1><p>${escapeHtml(SHOP_INFO.name)}</p></div><div class="print-body">${eventPrintPhoto(ev)}<span class="member-badge">${escapeHtml(sp.type || 'Member')} Invitation</span><h2 class="print-title">${escapeHtml(ev.title || 'Event')}</h2><div class="print-grid"><div class="print-box"><span>Invited Member</span><strong>${escapeHtml(sp.name || 'Guest')}</strong></div><div class="print-box"><span>Member Type</span><strong>${escapeHtml(sp.type || 'Member')}</strong></div><div class="print-box"><span>Phone</span><strong>${escapeHtml(sp.phone || 'N/A')}</strong></div><div class="print-box"><span>Date & Time</span><strong>${escapeHtml(formatDate(ev.date))} ${escapeHtml(ev.time || '')}</strong></div><div class="print-box"><span>Location</span><strong>${escapeHtml(ev.location || 'N/A')}</strong></div><div class="print-box"><span>Invitation No</span><strong>${escapeHtml(token)}</strong></div></div><div class="print-note"><strong>Invitation Note:</strong> ${escapeHtml(ev.description || 'You are cordially invited to attend this event.')}</div><div class="print-barcode-wrap">${barcodeBlock(token, 'Invitation Barcode')}</div></div></div>`;
  printHtmlDocument('Event Invitation', html);
}

function printEventFoodToken(eventId, sponsorIndex){
  const ev = getEvents().find(x => idOf(x) === eventId); if(!ev) return toast('Event not found','error');
  const sp = getEventSponsors(ev)[Number(sponsorIndex)]; if(!sp) return toast('Member not found','error');
  const token = sponsorTokenNo(ev, sp, Number(sponsorIndex));
  const html = `<div class="print-doc token">${eventPrintHeader('Food Token', token, 'Food Token Barcode')}<div class="print-hero"><h1>FOOD TOKEN</h1><p>${escapeHtml(ev.title || 'Event')}</p></div><div class="print-body"><h2 class="print-title">${escapeHtml(ev.title || 'Event')}</h2><div class="token-number">${escapeHtml(token)}</div><div class="print-grid"><div class="print-box"><span>Name</span><strong>${escapeHtml(sp.name || 'Guest')}</strong></div><div class="print-box"><span>Type</span><strong>${escapeHtml(sp.type || 'Member')}</strong></div><div class="print-box"><span>Phone</span><strong>${escapeHtml(sp.phone || 'N/A')}</strong></div><div class="print-box"><span>Date</span><strong>${escapeHtml(formatDate(ev.date))}</strong></div></div><div class="print-barcode-wrap">${barcodeBlock(token, 'Food Token Barcode')}</div><div class="token-valid">Valid for one person only</div></div></div>`;
  printHtmlDocument('Food Token', html);
}

function showEventPrintPanel(eventId){
  const ev = getEvents().find(x => idOf(x) === eventId);
  if(!ev){ toast('Event not found','error'); return; }
  const sponsors = getEventSponsors(ev);
  const rows = sponsors.length ? sponsors.map((sp,idx)=>`<div class="settings-list-item"><div><strong>${escapeHtml(sp.name || 'Guest')}</strong><span>${escapeHtml(sp.type || 'Member')} • ${escapeHtml(sp.phone || 'No phone')}</span></div><div class="settings-item-actions"><button class="btn btn-sm btn-outline-primary" onclick="printEventInvitation('${escapeHtml(eventId)}','${idx}')"><i class="bi bi-envelope-paper"></i> Invitation</button><button class="btn btn-sm btn-outline-success" onclick="printEventFoodToken('${escapeHtml(eventId)}','${idx}')"><i class="bi bi-ticket-perforated"></i> Food Token</button></div></div>`).join('') : '<div class="empty-state">No member selected. Click Add Member first.</div>';
  openModal('Print Invitation / Food Token', `<div class="professional-form"><div class="form-section"><h4><i class="bi bi-printer"></i> ${escapeHtml(ev.title || 'Event')}</h4><p class="text-muted fw-semibold">Print individual invitation or food token for Customer, Supplier/Sponsor and Mistri.</p><div class="settings-list">${rows}</div></div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Close</button></div></div>`);
}
async function deleteEvent(eventId){
  if(!confirm('Delete this event?')) return;
  try{ await api(`/events/${eventId}`, {method:'DELETE'}); await loadEventsData(); toast('Event deleted successfully'); }
  catch(err){ saveEvents(getEvents().filter(e => idOf(e) !== eventId)); toast(`Event deleted locally: ${err.message}`, 'error'); }
  renderEvents();
}
async function markEventCompleted(eventId){
  try{ await api(`/events/${eventId}/complete`, {method:'PATCH'}); await loadEventsData(); toast('Event marked as completed'); }
  catch(err){ saveEvents(getEvents().map(e => idOf(e) === eventId ? {...e, status:'Completed'} : e)); toast(`Event completed locally: ${err.message}`, 'error'); }
  renderEvents();
}


function portalProfileIdentifiers(user={}){
  const ids = [];
  try{
    const cached = JSON.parse(localStorage.getItem('cms_mistri_profile_cache') || 'null');
    if(cached){
      if(idOf(cached)) ids.push({key:'mistriId', value:idOf(cached)});
      if(cached.phone) ids.push({key:'phone', value:cached.phone});
      if(cached.portalUserId) ids.push({key:'loginId', value:cached.portalUserId});
    }
  }catch(e){}
  if(user.mistriId) ids.push({key:'mistriId', value:user.mistriId});
  if(user.phone) ids.push({key:'phone', value:user.phone});
  if(user.email) ids.push({key:'loginId', value:user.email});
  if(user.name) ids.push({key:'name', value:user.name});
  const seen = new Set();
  return ids.filter(item => {
    const key = `${item.key}:${String(item.value || '').trim()}`;
    if(!item.value || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
function normalizePortalProfileResponse(response){
  const m = response?.data?.mistri || response?.data || response?.mistri || response?.profile || response?.result || response;
  return m && (idOf(m) || m._id || m.phone) ? m : null;
}
async function fetchMistriDashboardProfile(){
  const response = await api('/mistris/portal/me');
  const mistri = normalizePortalProfileResponse(response);
  if(!mistri) throw new Error('Mistri profile not loaded');
  return mistri;
}
async function initMistriDashboard(){
  const wrap = qs('#mistriDashboardContent');
  const user = currentCmsUser();

  // Show last known profile instantly, then refresh from database.
  try{
    const cached = JSON.parse(localStorage.getItem('cms_mistri_profile_cache') || 'null');
    if(cached && (idOf(cached) || cached._id || cached.phone)) renderMistriDashboardProfile(cached);
  }catch(e){}

  try{
    const mistri = await fetchMistriDashboardProfile(user);
    if(!mistri || (!idOf(mistri) && !mistri.phone)){
      throw new Error('Mistri profile not found');
    }
    try{ localStorage.setItem('cms_mistri_profile_cache', JSON.stringify(mistri)); }catch(e){}
    renderMistriDashboardProfile(mistri);
  }catch(err){
    if(wrap) wrap.innerHTML = `<div class="empty-state"><i class="bi bi-person-x"></i><h4>Mistri profile not loaded</h4><p>${escapeHtml(err.message || 'Please contact admin to open Mistri profile and click the User button again.')}</p><button class="btn btn-outline-primary" type="button" onclick="location.reload()"><i class="bi bi-arrow-clockwise"></i> Try Again</button></div>`;
  }
}
function renderMistriDashboardProfile(m){
  const wrap = qs('#mistriDashboardContent');
  if(!wrap) return;
  const stats = mistriRewardStats(m);
  const profilePhoto = getMistriProfilePhoto(m);
  const nidFrontPhoto = getMistriNidFrontPhoto(m);
  const nidBackPhoto = getMistriNidBackPhoto(m);
  try{ localStorage.setItem('cms_mistri_profile_cache', JSON.stringify(m)); }catch(e){}
  wrap.innerHTML = `<div class="mistri-portal-hero"><div class="mistri-portal-id">${profilePhoto ? `<img src="${escapeHtml(profilePhoto)}" alt="Mistri Photo">` : mistriAvatarHtml(m)}<div><span class="readonly-badge"><i class="bi bi-lock"></i> Read Only Mistri Portal</span><h2>${escapeHtml(m.name || 'Mistri')}</h2><p>${escapeHtml(m.category || 'General')} • ${escapeHtml(m.phone || 'No phone')}</p></div></div><div class="mistri-portal-login"><span>User ID</span><strong>${escapeHtml(mistriLoginId(m))}</strong><small>Login password follows admin rule.</small></div></div>
  <div class="row g-3 mt-2"><div class="col-md-3"><div class="supplier-kpi-card"><span>Memo References</span><strong>${stats.memoCount}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card success"><span>Point Balance</span><strong>${stats.pointsBalance.toFixed(0)}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card"><span>Paid Reward</span><strong>${money(stats.rewardPaidAmount)}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card warning"><span>Due Reward</span><strong>${money(stats.rewardBalance)}</strong></div></div></div>
  <div class="d-flex flex-wrap justify-content-end gap-2 mt-3"><button type="button" class="btn btn-dark" onclick="printMistriStatement()"><i class="bi bi-printer"></i> Print Statement</button></div>
  <div class="row g-3 mt-1"><div class="col-lg-5"><div class="form-section h-100"><h4><i class="bi bi-person-badge"></i> Profile Details</h4><div class="profile-info-list"><div><span>Name</span><strong>${escapeHtml(m.name || '-')}</strong></div><div><span>Phone</span><strong>${escapeHtml(m.phone || '-')}</strong></div><div><span>Email</span><strong>${escapeHtml(m.email || '-')}</strong></div><div><span>Address</span><strong>${escapeHtml(m.address || '-')}</strong></div><div><span>Rating</span><strong>${n(m.rating).toFixed(1)} / 5</strong></div></div></div></div><div class="col-lg-7"><div class="form-section h-100"><h4><i class="bi bi-card-heading"></i> Identity Photos</h4><div class="row g-3"><div class="col-md-6">${profileViewPhotoBox(nidFrontPhoto,'NID Front Side')}</div><div class="col-md-6">${profileViewPhotoBox(nidBackPhoto,'NID Back Side')}</div></div></div></div></div>
  <div class="form-section mt-3"><h4><i class="bi bi-receipt-cutoff"></i> Memo Reward History</h4><div class="table-responsive"><table class="table table-bordered align-middle"><thead><tr><th>SL</th><th>Date</th><th>Memo Ref.</th><th>Customer</th><th>Memo Amount</th><th>Points</th><th>Reward</th></tr></thead><tbody>${mistriRewardRowsReadOnly(m)}</tbody></table></div></div>
  <div class="form-section mt-3"><h4><i class="bi bi-cash-coin"></i> Reward Payment History</h4><div class="table-responsive"><table class="table table-bordered align-middle"><thead><tr><th>SL</th><th>Date</th><th>Paid Amount</th><th>Points Deducted</th><th>Method / Note</th></tr></thead><tbody>${mistriPaymentRowsReadOnly(m)}</tbody></table></div></div>
  ${m.tokenRewards?.tokens?.length ? `<div class="form-section mt-3"><h4><i class="bi bi-tag-fill"></i> Color Company Reward Tokens</h4><div class="table-responsive"><table class="table table-bordered align-middle"><thead><tr><th>SL</th><th>Claimed Date</th><th>Token Code / Company</th><th>Product</th><th>Points</th><th>Reward</th><th>Status</th></tr></thead><tbody>${mistriTokenRewardRows(m)}</tbody></table></div></div>${mistriCombinedTotalsBlock(m)}` : ''}`;
}

function currentMistriDashboardProfile(){
  try{
    const cached = JSON.parse(localStorage.getItem('cms_mistri_profile_cache') || 'null');
    if(cached && (idOf(cached) || cached._id || cached.phone)) return cached;
  }catch(e){}
  return null;
}
function mistriStatementRewardRows(m){
  const rewards = getMistriRewards(m).sort((a,b)=>new Date(a.memoDate || a.createdAt || 0)-new Date(b.memoDate || b.createdAt || 0));
  if(!rewards.length) return `<tr><td colspan="7" class="text-center text-muted py-4">No memo reference found.</td></tr>`;
  return rewards.map((r,i)=>`<tr><td>${i+1}</td><td>${formatDate(r.memoDate)}</td><td>${escapeHtml(r.memoReference || '-')}</td><td>${escapeHtml(r.customerName || '-')}</td><td>${money(r.memoAmount)}</td><td>${n(r.points).toFixed(0)}</td><td>${money(r.rewardAmount)}</td></tr>`).join('');
}
function mistriStatementPaymentRows(m){
  const payments = getMistriPayments(m).sort((a,b)=>new Date(a.paymentDate || a.createdAt || 0)-new Date(b.paymentDate || b.createdAt || 0));
  if(!payments.length) return `<tr><td colspan="5" class="text-center text-muted py-4">No reward payment found.</td></tr>`;
  return payments.map((p,i)=>`<tr><td>${i+1}</td><td>${formatDate(p.paymentDate)}</td><td>${money(p.amount)}</td><td>${n(p.points).toFixed(0)}</td><td>${escapeHtml(p.method || 'Cash')}<br><small>${escapeHtml(p.note || '')}</small></td></tr>`).join('');
}
async function latestMistriStatementProfile(){
  const cached = currentMistriDashboardProfile();
  try{
    const latest = await fetchMistriDashboardProfile(currentCmsUser());
    if(latest && (idOf(latest) || latest._id || latest.phone)){
      try{ localStorage.setItem('cms_mistri_profile_cache', JSON.stringify(latest)); }catch(e){}
      return latest;
    }
  }catch(e){
    // Printing must still work from the already loaded dashboard cache if the network is slow.
  }
  return cached;
}
function buildMistriStatementHtml(m){
  const stats = mistriRewardStats(m);
  const barcode = recordBarcode('MISTRI-STMT', m);
  const printedAt = new Date();
  const style = `<style>
    @page{size:A4 portrait;margin:10mm}
    .print-page{max-width:980px}
    .statement-title{display:flex;justify-content:space-between;gap:12px;align-items:flex-end;margin:14px 0 8px}
    .statement-title h3{margin:0;font-size:18px;font-weight:900;color:#0f172a}
    .statement-title small{font-weight:800;color:#64748b}
    .kpi-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:16px 0}
    .kpi-grid div{border:1px solid #dbeafe;background:#f8fafc;border-radius:12px;padding:12px;break-inside:avoid}
    .kpi-grid span{display:block;font-size:10px;font-weight:900;color:#64748b;text-transform:uppercase;letter-spacing:.08em}
    .kpi-grid strong{font-size:18px;color:#0f172a}
    .mistri-statement-table{font-size:11px;margin-top:8px}
    .mistri-statement-table th,.mistri-statement-table td{padding:7px;vertical-align:top}
    .mistri-statement-table td:nth-child(3),.mistri-statement-table td:nth-child(4),.mistri-statement-table td:nth-child(5){white-space:normal}
    .statement-note{border-left:4px solid #2563eb;background:#eff6ff;border-radius:12px;padding:10px 12px;margin:12px 0;color:#1e3a8a;font-weight:800}
    .signature-row{display:grid;grid-template-columns:1fr 1fr;gap:110px;margin-top:44px;font-weight:900;text-align:center}
    .signature-row div{border-top:1px solid #111827;padding-top:10px}
    @media print{body{padding:0}.kpi-grid,.signature-row,.sum{break-inside:avoid}.print-copy-header{break-inside:avoid}}
  </style>`;
  return `<!doctype html><html><head><meta charset="UTF-8"><title>Mistri Statement</title>${standardPrintStyle()}${style}</head><body><div class="print-page">${printCopyHeader('Mistri Reward Statement', barcode, 'Statement Barcode')}<div class="doc-info"><div><span>Mistri Name</span><strong>${escapeHtml(m.name || '-')}</strong></div><div><span>Phone</span><strong>${escapeHtml(m.phone || '-')}</strong></div><div><span>Category</span><strong>${escapeHtml(m.category || 'General')}</strong></div><div><span>Address</span><strong>${escapeHtml(m.address || '-')}</strong></div><div><span>Statement Date</span><strong>${formatDate(printedAt)}</strong></div><div><span>User ID</span><strong>${escapeHtml(mistriLoginId(m) || '-')}</strong></div></div><div class="kpi-grid"><div><span>Memo References</span><strong>${stats.memoCount}</strong></div><div><span>Point Balance</span><strong>${stats.pointsBalance.toFixed(0)}</strong></div><div><span>Paid Reward</span><strong>${money(stats.rewardPaidAmount)}</strong></div><div><span>Due Reward</span><strong>${money(stats.rewardBalance)}</strong></div></div><div class="statement-note">This statement is read-only and generated from mistri memo reference and reward payment records.</div><div class="statement-title"><h3>Memo Reference History</h3><small>Reference details are confidential and shown only in this mistri statement.</small></div><table class="table mistri-statement-table"><thead><tr><th>SL</th><th>Date</th><th>Memo Ref.</th><th>Customer</th><th>Memo Amount</th><th>Points</th><th>Reward</th></tr></thead><tbody>${mistriStatementRewardRows(m)}</tbody></table><div class="statement-title"><h3>Reward Payment History</h3></div><table class="table mistri-statement-table"><thead><tr><th>SL</th><th>Date</th><th>Paid Amount</th><th>Points Deducted</th><th>Method / Note</th></tr></thead><tbody>${mistriStatementPaymentRows(m)}</tbody></table>${m.tokenRewards?.tokens?.length ? `<div class="statement-title"><h3>Color Company Reward Tokens</h3><small>Company-specific token rewards (separate from invoice rewards).</small></div><table class="table mistri-statement-table"><thead><tr><th>SL</th><th>Date</th><th>Token Code</th><th>Company / Product</th><th>Points</th><th>Reward</th><th>Status</th></tr></thead><tbody>${m.tokenRewards.tokens.map((t,i)=>`<tr><td>${i+1}</td><td>${formatDate(t.claimedDate || t.createdAt)}</td><td><strong>${escapeHtml(t.tokenCode || '-')}</strong></td><td>${escapeHtml(t.company?.companyName || t.company?.companyCode || '-')}<br><small>${escapeHtml(t.productName || '')}</small></td><td>${n(t.tokenPoints).toFixed(0)}</td><td>${money(t.rewardAmount)}</td><td>${escapeHtml(t.status || 'Claimed')}</td></tr>`).join('')}</tbody></table>` : ''}<div class="sum"><strong>Total Memo Amount: ${money(stats.memoAmount)}</strong><strong>Total Reward: ${money(stats.rewardAmount)}</strong><strong>Paid Reward: ${money(stats.rewardPaidAmount)}</strong><h3>Due Reward: ${money(stats.rewardBalance)}</h3><strong>Point Balance: ${stats.pointsBalance.toFixed(0)}</strong>${m.tokenRewards?.tokens?.length ? `<div style="border-top:1px dashed #cbd5e1;margin-top:8px;padding-top:8px"><strong>Token Reward Pending: ${money(m.combinedTotals?.tokenPendingAmount ?? m.tokenRewards?.pendingAmount ?? 0)}</strong><h3>Total Outstanding Reward: ${money(m.combinedTotals?.totalOutstandingBalance ?? (n(stats.rewardBalance) + n(m.tokenRewards?.pendingAmount || 0)))}</h3></div>` : ''}</div><div class="signature-row"><div>Mistri Signature</div><div>Authorized Signature</div></div></div><script>window.onload=function(){setTimeout(function(){window.print();},350);};<\/script></body></html>`;
}
async function printMistriStatement(){
  const w = window.open('', '_blank', 'width=980,height=720');
  if(!w){ toast('Popup blocked. Please allow popup for print.', 'error'); return; }
  try{
    w.document.open();
    w.document.write(`<!doctype html><html><head><meta charset="UTF-8"><title>Preparing Mistri Statement</title>${standardPrintStyle()}</head><body><div class="print-page"><h2>Preparing Mistri Statement...</h2><p>Please wait while the latest mistri profile is loaded.</p></div></body></html>`);
    w.document.close();
    const m = await latestMistriStatementProfile();
    if(!m){ throw new Error('Mistri profile not loaded yet. Please reload dashboard and try again.'); }
    const html = buildMistriStatementHtml(m);
    w.document.open();
    w.document.write(html);
    w.document.close();
  }catch(err){
    try{
      w.document.open();
      w.document.write(`<!doctype html><html><head><meta charset="UTF-8"><title>Mistri Statement Error</title>${standardPrintStyle()}</head><body><div class="print-page"><h2>Mistri Statement could not be printed</h2><p>${escapeHtml(err.message || 'Unknown print error')}</p></div></body></html>`);
      w.document.close();
    }catch(e){}
    toast(err.message || 'Mistri statement print failed', 'error');
  }
}



/* ==========================================================
   Expense module - added without changing existing workflows
========================================================== */
const EXPENSE_CATEGORIES = [
  'Shop Rent','Staff Salary','Electricity Bill','Transport Cost','Loading/Unloading','Internet/Phone Bill','Tea/Snacks','Product Damage/Loss','Maintenance/Repair','Marketing/Poster','Paint Mixing Machine Maintenance','Color Sample Cost','Delivery Cost','Bucket/Container Cost','Brush/Roller/Tools Cost','Expired Paint Loss','Supplier Transport Cost','Worker Commission','Shop Decoration','Other Expense'
];
const EXPENSE_PAYMENT_METHODS = ['Cash','bKash','Nagad','Bank','Due/Unpaid'];
const EXPENSE_STATUS = ['Paid','Unpaid','Partial'];
const EXPENSE_PERMISSION_KEYS = ALL_PERMISSION_KEYS;

function expenseIdOf(expense){ return expense?.expense_id || expense?.expenseId || idOf(expense); }
function expenseAttachment(expense){ return imageSrc(expense?.attachment || expense?.receiptPhoto || expense?.billPhoto || ''); }
function expenseCurrentUserName(){ const u=currentCmsUser(); return u.name || u.email || 'User'; }
function nextExpenseId(){
  const max = state.expenses.reduce((m,e)=>{
    const num = parseInt(String(expenseIdOf(e)||'').replace(/\D/g,''),10) || 0;
    return Math.max(m,num);
  },0);
  return `EXP-${String(max+1).padStart(4,'0')}`;
}
function toDateStart(value){ const d=value?new Date(value):null; if(!d || Number.isNaN(d.getTime())) return null; d.setHours(0,0,0,0); return d; }
function toDateEnd(value){ const d=value?new Date(value):null; if(!d || Number.isNaN(d.getTime())) return null; d.setHours(23,59,59,999); return d; }
function expenseMatchesFilters(expense){
  const from = toDateStart(qs('#expenseDateFrom')?.value || '');
  const to = toDateEnd(qs('#expenseDateTo')?.value || '');
  const d = new Date(expense.date || expense.created_at || expense.createdAt || Date.now());
  if(from && d < from) return false;
  if(to && d > to) return false;
  const cat = qs('#expenseCategoryFilter')?.value || '';
  const method = qs('#expensePaymentFilter')?.value || '';
  const status = qs('#expenseStatusFilter')?.value || '';
  if(cat && expense.category !== cat) return false;
  if(method && (expense.payment_method || expense.paymentMethod) !== method) return false;
  if(status && expense.status !== status) return false;
  const q = lower(qs('#expenseSearch')?.value || '');
  if(q){
    const hay = `${expenseIdOf(expense)} ${expense.category||''} ${expense.title||''} ${expense.purpose||''} ${expense.receiver_name||''} ${expense.receiverName||''} ${expense.reference_no||''} ${expense.referenceNo||''} ${expense.paid_by||''}`.toLowerCase();
    if(!hay.includes(q)) return false;
  }
  return true;
}
function filteredExpenses(source=state.expenses){ return (source||[]).filter(expenseMatchesFilters).sort((a,b)=>new Date(b.date||b.createdAt)-new Date(a.date||a.createdAt)); }
function expenseSummaryFrom(list){
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  return list.reduce((acc,e)=>{
    const amount = n(e.amount);
    const d = new Date(e.date || e.created_at || e.createdAt || Date.now());
    acc.totalExpense += amount;
    if(d >= todayStart) acc.todayExpense += amount;
    if(d >= monthStart) acc.thisMonthExpense += amount;
    const method = e.payment_method || e.paymentMethod || '';
    if(method === 'Cash') acc.cashExpense += amount;
    if(['bKash','Nagad','Bank'].includes(method)) acc.onlinePaymentExpense += amount;
    if(method === 'Due/Unpaid' || e.status === 'Unpaid' || e.status === 'Partial') acc.dueExpense += amount;
    return acc;
  }, {todayExpense:0,thisMonthExpense:0,totalExpense:0,cashExpense:0,onlinePaymentExpense:0,dueExpense:0});
}
function expenseSummaryCard(label, value, icon, cls=''){
  return `<div class="expense-summary-card ${cls}"><div><i class="bi ${icon}"></i><span>${escapeHtml(label)}</span></div><strong>${escapeHtml(value)}</strong></div>`;
}
function renderExpenseSummaryCards(){
  const box = qs('#expenseSummaryCards'); if(!box) return;
  const summary = state.expenseSummary || expenseSummaryFrom(filteredExpenses());
  box.innerHTML = [
    expenseSummaryCard('Today Expense', money(summary.todayExpense), 'bi-calendar-day', 'danger'),
    expenseSummaryCard('This Month Expense', money(summary.thisMonthExpense), 'bi-calendar3', 'warning'),
    expenseSummaryCard('Total Expense', money(summary.totalExpense), 'bi-wallet2', 'primary'),
    expenseSummaryCard('Cash Expense', money(summary.cashExpense), 'bi-cash-stack', 'success'),
    expenseSummaryCard('Online Payment Expense', money(summary.onlinePaymentExpense), 'bi-phone', 'info'),
    expenseSummaryCard('Due Expense', money(summary.dueExpense), 'bi-hourglass-split', 'danger')
  ].join('');
}
function renderDashboardExpenseSummary(){
  const box = qs('#dashboardExpenseSummary'); if(!box) return;
  const summary = expenseSummaryFrom(state.expenses || []);
  const totalSales = state.invoices.reduce((sum,inv)=>sum+n(inv.amount),0);
  const totalPurchase = state.purchases.reduce((sum,p)=>sum+n(p.amount),0);
  const salesProfit = totalSales - totalPurchase;
  const netProfit = salesProfit - summary.totalExpense;
  box.innerHTML = [
    expenseSummaryCard('Today Expense', money(summary.todayExpense), 'bi-calendar-day', 'danger'),
    expenseSummaryCard('This Month Expense', money(summary.thisMonthExpense), 'bi-calendar3', 'warning'),
    expenseSummaryCard('Total Expense', money(summary.totalExpense), 'bi-wallet2', 'primary'),
    expenseSummaryCard('Net Profit', money(netProfit), 'bi-graph-up-arrow', netProfit>=0?'success':'danger')
  ].join('');
}
function renderExpenseCategoryOptions(){
  const filter = qs('#expenseCategoryFilter');
  if(filter && filter.children.length <= 1){
    filter.insertAdjacentHTML('beforeend', EXPENSE_CATEGORIES.map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join(''));
  }
}
async function loadExpenses(){ return loadNextPagedList('expenses',true); }
async function refreshExpensePagedList(){ state.expenseSummary=null; await Promise.all([loadExpenses(),loadExpenseSummary()]); }
async function initExpenses(){
  renderExpenseCategoryOptions(); bindPagedInfiniteScroll(); await refreshExpensePagedList();
  ['expenseDateFrom','expenseDateTo','expenseCategoryFilter','expensePaymentFilter','expenseStatusFilter','expenseSearch'].forEach(id=>{
    const el=qs(`#${id}`); if(!el) return; const handler=()=>debouncePagedReload('expenses'); el.oninput=handler; if(el.tagName==='SELECT') el.onchange=handler;
  });
  qs('#resetExpenseFilterBtn')?.addEventListener('click',()=>{
    ['expenseDateFrom','expenseDateTo','expenseCategoryFilter','expensePaymentFilter','expenseStatusFilter','expenseSearch'].forEach(id=>{ const el=qs(`#${id}`); if(el) el.value=''; });
    state.expenseSummary=null; Promise.all([loadNextPagedList('expenses',true),loadExpenseSummary()]);
  });
  qs('#newExpenseBtn')?.addEventListener('click',()=>showExpenseForm());
  qs('#printExpenseReportBtn')?.addEventListener('click',printExpenseReport);
}
function renderExpenses(){
  renderExpenseSummaryCards();
  const body = qs('#expenseTableBody'); if(!body) return;
  const list = filteredExpenses();
  if(!list.length){ body.innerHTML = `<tr><td colspan="9" class="text-center text-muted py-4">No expenses found.</td></tr>`; return; }
  body.innerHTML = list.map(e=>`<tr><td>${formatDate(e.date)}</td><td><strong>${escapeHtml(expenseIdOf(e))}</strong></td><td>${escapeHtml(e.category||'-')}</td><td>${escapeHtml(e.title||e.purpose||'-')}</td><td><strong>${money(e.amount)}</strong></td><td>${escapeHtml(e.payment_method||e.paymentMethod||'-')}</td><td>${escapeHtml(e.paid_by||e.paidBy||'-')}</td><td><span class="status-badge ${lower(e.status)==='paid'?'paid':'due'}">${escapeHtml(e.status||'Paid')}</span></td><td><button class="btn btn-sm btn-outline-dark" onclick="showExpenseView('${escapeHtml(idOf(e))}')"><i class="bi bi-eye"></i></button> <button class="btn btn-sm btn-outline-primary" onclick="showExpenseForm('${escapeHtml(idOf(e))}')"><i class="bi bi-pencil"></i></button> <button class="btn btn-sm btn-outline-danger" onclick="deleteExpense('${escapeHtml(idOf(e))}')"><i class="bi bi-trash"></i></button></td></tr>`).join('');
}
async function getExpenseFull(expenseId){
  let e = state.expenses.find(x=>idOf(x)===expenseId) || null;
  try{
    const res = await api(`/expenses/${expenseId}`);
    const full = res?.data || res;
    if(full && idOf(full)){
      state.expenses = [full, ...state.expenses.filter(x=>idOf(x)!==idOf(full))];
      return full;
    }
  }catch(err){ console.warn('Expense detail fallback:', err.message); }
  return e;
}
function expensePhotoPreview(src){
  src = imageSrc(src || '');
  return src ? `<button type="button" class="doc-thumb" style="width:100%;min-height:180px" onclick="openImagePreview('${escapeHtml(src)}','Expense Receipt')"><img src="${escapeHtml(src)}" alt="Expense receipt"><span>Bill / Receipt Photo</span></button>` : `<div class="doc-thumb empty-doc" style="width:100%;min-height:180px"><i class="bi bi-receipt"></i><span>No bill/receipt photo</span></div>`;
}
async function showExpenseForm(expenseId=''){
  const e = expenseId ? await getExpenseFull(expenseId) : {};
  const editing = !!expenseId;
  const currentAttachment = expenseAttachment(e);
  const expenseCode = editing ? expenseIdOf(e) : nextExpenseId();
  openModal(editing?'Edit Expense':'Add Expense', `<form id="expenseForm" class="professional-form"><div class="form-section"><h4><i class="bi bi-wallet2"></i> Expense Information</h4><div class="row g-3"><div class="col-md-3"><label class="form-label">Expense ID</label><input class="form-control" name="expense_id" value="${escapeHtml(expenseCode)}" readonly></div><div class="col-md-3"><label class="form-label">Date</label><input class="form-control" type="date" name="date" value="${toInputDate(e.date || new Date())}" required></div><div class="col-md-6"><label class="form-label">Expense Category</label><select class="form-select" name="category" required>${EXPENSE_CATEGORIES.map(c=>`<option value="${escapeHtml(c)}" ${c===(e.category||'')?'selected':''}>${escapeHtml(c)}</option>`).join('')}</select></div><div class="col-md-8"><label class="form-label">Expense Title / Purpose</label><input class="form-control" name="title" value="${escapeHtml(e.title||e.purpose||'')}" required></div><div class="col-md-4"><label class="form-label">Amount</label><input class="form-control" type="number" step="any" min="0" name="amount" value="${n(e.amount)}" required></div><div class="col-md-4"><label class="form-label">Payment Method</label><select class="form-select" name="payment_method">${EXPENSE_PAYMENT_METHODS.map(m=>`<option value="${escapeHtml(m)}" ${m===(e.payment_method||e.paymentMethod||'Cash')?'selected':''}>${escapeHtml(m)}</option>`).join('')}</select></div><div class="col-md-4"><label class="form-label">Paid By</label><input class="form-control" name="paid_by" value="${escapeHtml(e.paid_by||e.paidBy||expenseCurrentUserName())}"></div><div class="col-md-4"><label class="form-label">Status</label><select class="form-select" name="status">${EXPENSE_STATUS.map(st=>`<option value="${escapeHtml(st)}" ${st===(e.status||'Paid')?'selected':''}>${escapeHtml(st)}</option>`).join('')}</select></div><div class="col-md-6"><label class="form-label">Receiver / Vendor Name</label><input class="form-control" name="receiver_name" value="${escapeHtml(e.receiver_name||e.receiverName||'')}"></div><div class="col-md-6"><label class="form-label">Reference / Voucher No</label><input class="form-control" name="reference_no" value="${escapeHtml(e.reference_no||e.referenceNo||'')}"></div><div class="col-md-5"><label class="form-label">Bill / Receipt Photo Upload</label><input class="form-control" type="file" name="expenseAttachment" accept="image/*"><small class="text-muted">Photo will be compressed before save.</small></div><div class="col-md-7"><div class="image-preview expense-photo-preview" id="expenseAttachmentPreview">${expensePhotoPreview(currentAttachment)}</div></div><div class="col-12"><label class="form-label">Note</label><textarea class="form-control" name="note" rows="3">${escapeHtml(e.note||'')}</textarea></div></div></div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" type="submit">${editing?'Update Expense':'Save Expense'}</button></div></form>`, {onShow:(content)=>bindExpenseForm(content, expenseId, currentAttachment)});
}
function bindExpenseForm(content, expenseId, currentAttachment=''){
  const form = qs('#expenseForm', content);
  const input = qs('[name="expenseAttachment"]', content);
  const preview = qs('#expenseAttachmentPreview', content);
  if(input){
    input.onchange = async()=>{
      const file = input.files && input.files[0];
      if(!file) return;
      if(!file.type.startsWith('image/')){ toast('Only image file is allowed','error'); input.value=''; return; }
      try{
        const data = await fileToCompressedDataUrl(file, 1000, 0.76);
        input.dataset.compressedImage = data;
        if(preview) preview.innerHTML = expensePhotoPreview(data);
        toast('Receipt photo ready');
      }catch(err){ toast(err.message || 'Image processing failed','error'); input.value=''; }
    };
  }
  form.onsubmit = async e=>{
    e.preventDefault();
    const fd = new FormData(form);
    let attachment = currentAttachment || '';
    if(input && input.files && input.files[0]) attachment = input.dataset.compressedImage || await fileToCompressedDataUrl(input.files[0], 1000, 0.76);
    const body = {
      expense_id: fd.get('expense_id'),
      date: new Date(fd.get('date') || new Date()).toISOString(),
      category: fd.get('category'),
      title: fd.get('title').trim(),
      amount: n(fd.get('amount')),
      payment_method: fd.get('payment_method'),
      paid_by: fd.get('paid_by').trim(),
      receiver_name: fd.get('receiver_name').trim(),
      reference_no: fd.get('reference_no').trim(),
      attachment,
      status: fd.get('status'),
      note: fd.get('note').trim(),
      created_by: expenseCurrentUserName()
    };
    if(!body.title){ toast('Expense title/purpose is required','error'); return; }
    if(!body.category){ toast('Expense category is required','error'); return; }
    try{
      const saved = expenseId ? await api(`/expenses/${expenseId}`, {method:'PUT', body:JSON.stringify(body)}) : await api('/expenses', {method:'POST', body:JSON.stringify(body)});
      const item = saved?.data || saved;
      if(item && idOf(item)) state.expenses = [item, ...state.expenses.filter(x=>idOf(x)!==idOf(item))];
      await loadExpenses();
      closeModal(); toast(expenseId?'Expense updated successfully':'Expense saved successfully'); renderExpenses(); renderDashboardExpenseSummary();
    }catch(err){ toast(err.message || 'Expense save failed','error'); }
  };
}
async function showExpenseView(expenseId){
  const e = await getExpenseFull(expenseId);
  if(!e){ toast('Expense not found','error'); return; }
  openModal('Expense Details', `<div class="professional-form"><div class="form-section"><div class="d-flex justify-content-between align-items-start flex-wrap gap-3"><div><h4><i class="bi bi-wallet2"></i> ${escapeHtml(expenseIdOf(e))}</h4><p class="text-muted fw-bold mb-0">${escapeHtml(e.title||'-')}</p></div>${barcodeBlock(recordBarcode('EXP', e), 'Expense Barcode')}</div><div class="row g-3 mt-2"><div class="col-md-3"><label class="form-label">Date</label><div class="form-control bg-light">${formatDate(e.date)}</div></div><div class="col-md-3"><label class="form-label">Category</label><div class="form-control bg-light">${escapeHtml(e.category||'-')}</div></div><div class="col-md-3"><label class="form-label">Amount</label><div class="form-control bg-light">${money(e.amount)}</div></div><div class="col-md-3"><label class="form-label">Status</label><div class="form-control bg-light">${escapeHtml(e.status||'-')}</div></div><div class="col-md-4"><label class="form-label">Payment Method</label><div class="form-control bg-light">${escapeHtml(e.payment_method||'-')}</div></div><div class="col-md-4"><label class="form-label">Paid By</label><div class="form-control bg-light">${escapeHtml(e.paid_by||'-')}</div></div><div class="col-md-4"><label class="form-label">Receiver / Vendor</label><div class="form-control bg-light">${escapeHtml(e.receiver_name||'-')}</div></div><div class="col-md-6"><label class="form-label">Reference / Voucher No</label><div class="form-control bg-light">${escapeHtml(e.reference_no||'-')}</div></div><div class="col-md-6"><label class="form-label">Created By</label><div class="form-control bg-light">${escapeHtml(e.created_by||'-')}</div></div><div class="col-12"><label class="form-label">Note</label><div class="form-control bg-light" style="min-height:72px">${escapeHtml(e.note||'-')}</div></div><div class="col-12">${expensePhotoPreview(expenseAttachment(e))}</div></div></div><div class="modal-action-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Close</button><button class="btn btn-primary" onclick="showExpenseForm('${escapeHtml(idOf(e))}')"><i class="bi bi-pencil"></i> Edit</button></div></div>`);
}
async function deleteExpense(expenseId){
  if(!confirm('Delete this expense?')) return;
  try{ await api(`/expenses/${expenseId}`, {method:'DELETE'}); state.expenses = state.expenses.filter(e=>idOf(e)!==expenseId); toast('Expense deleted successfully'); renderExpenses(); renderDashboardExpenseSummary(); }
  catch(err){ toast(err.message || 'Expense delete failed','error'); }
}
function expenseReportRows(list){
  if(!list.length) return `<tr><td colspan="8" class="text-center">No expense found.</td></tr>`;
  return list.map((e,i)=>`<tr><td>${i+1}</td><td>${formatDate(e.date)}</td><td>${escapeHtml(expenseIdOf(e))}</td><td>${escapeHtml(e.category||'-')}</td><td>${escapeHtml(e.title||'-')}</td><td>${money(e.amount)}</td><td>${escapeHtml(e.payment_method||'-')}</td><td>${escapeHtml(e.status||'-')}</td></tr>`).join('');
}
async function printExpenseReport(){
  let source=state.expenses||[];
  try{ const params=new URLSearchParams(); Object.entries(currentPagedParams('expenses')).forEach(([k,v])=>{if(v)params.set(k,v)}); source=unwrapResponse(await api(`/expenses?${params.toString()}`))||source; }catch(err){}
  const list = filteredExpenses(source);
  const total = list.reduce((s,e)=>s+n(e.amount),0);
  const from = qs('#expenseDateFrom')?.value || '';
  const to = qs('#expenseDateTo')?.value || '';
  const category = qs('#expenseCategoryFilter')?.value || 'All Categories';
  const method = qs('#expensePaymentFilter')?.value || 'All Methods';
  const status = qs('#expenseStatusFilter')?.value || 'All Status';
  const printedAt = new Date();
  const barcode = `EXP-REPORT-${Date.now()}`;
  const html = `<!doctype html><html><head><meta charset="UTF-8"><title>Expense Report</title>${standardPrintStyle()}<style>@page{size:A4 landscape;margin:10mm}.print-page{max-width:1180px}.report-meta{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin:16px 0}.report-meta div{border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;padding:10px}.report-meta span{display:block;font-size:10px;font-weight:900;color:#64748b;text-transform:uppercase}.report-meta strong{font-size:13px}.table th,.table td{font-size:11px;padding:7px}.signature-row{display:grid;grid-template-columns:1fr 1fr;gap:120px;margin-top:42px;text-align:center;font-weight:900}.signature-row div{border-top:1px solid #111827;padding-top:10px}</style></head><body><div class="print-page">${printCopyHeader('Expense Report', barcode, 'Report Barcode')}<div class="report-meta"><div><span>Date Range</span><strong>${escapeHtml(from||'Start')} - ${escapeHtml(to||'Today')}</strong></div><div><span>Category</span><strong>${escapeHtml(category)}</strong></div><div><span>Payment</span><strong>${escapeHtml(method)}</strong></div><div><span>Status</span><strong>${escapeHtml(status)}</strong></div><div><span>Printed Date</span><strong>${formatDate(printedAt)}</strong></div></div><table class="table"><thead><tr><th>SL</th><th>Date</th><th>Expense ID</th><th>Category</th><th>Purpose</th><th>Amount</th><th>Payment</th><th>Status</th></tr></thead><tbody>${expenseReportRows(list)}</tbody></table><div class="sum"><strong>Total Expense Amount</strong><h3>${money(total)}</h3></div><div class="signature-row"><div>Prepared By</div><div>Authorized Signature</div></div></div></body></html>`;
  printHtml(html);
}



/* =========================
   Report Generate Module
   Added without changing existing business workflows/calculations.
========================= */
const REPORT_TYPES = [
  {id:'loans', title:'Loan Report', icon:'bi-cash-coin', sub:'Receivables, payables and interest'},
  {id:'sales', title:'Sales Report', icon:'bi-receipt', sub:'Invoices, customers and products'},
  {id:'sales-returns', title:'Sales Return Report', icon:'bi-arrow-return-left', sub:'Product returns, refunds & due adjustments'},
  {id:'purchases', title:'Purchase Report', icon:'bi-box-seam', sub:'Supplier and product purchases'},
  {id:'expenses', title:'Expense Report', icon:'bi-wallet2', sub:'Expense categories and payments'},
  {id:'profit-loss', title:'Profit/Loss Report', icon:'bi-cash-coin', sub:'Sales minus purchase and expense'},
  {id:'customer-due', title:'Customer Due Report', icon:'bi-people-fill', sub:'Customer balances and dues'},
  {id:'supplier-due', title:'Supplier Due Report', icon:'bi-truck', sub:'Supplier balances and dues'},
  {id:'stock', title:'Stock Report', icon:'bi-boxes', sub:'Purchase stock minus sold stock'},
  {id:'payments', title:'Payment Report', icon:'bi-credit-card-2-back', sub:'Cash in and cash out'},
  {id:'daily-summary', title:'Daily Summary Report', icon:'bi-calendar2-check', sub:'Daily business summary'}
];
let activeReportType = 'sales';
let currentReport = null;
const reportPager = { page:0, limit:LIST_PAGE_SIZE, hasMore:true, loading:false, total:0, queryKey:'', localMode:false };
let reportRenderLimit = LIST_PAGE_SIZE;
const REPORT_LABELS = {
  loanCashIn:'Loan Cash In',loanCashOut:'Loan Cash Out',loanNumber:'Loan #',partyName:'Party',loanType:'Loan Type',principalAmount:'Principal',interestAmount:'Interest',totalPayable:'Total Payable',outstandingAmount:'Outstanding',startDate:'Start Date',maturityDate:'Due Date',
  date:'Date', invoice:'Invoice No', customer:'Customer', product:'Product', qty:'Qty', price:'Price', total:'Total', discount:'Discount', received:'Received', due:'Due', status:'Status', purchase:'Purchase No', supplier:'Supplier', transport:'Transport', expense_id:'Expense ID', category:'Category', title:'Purpose', amount:'Amount', payment_method:'Payment Method', paid_by:'Paid By', receiver_name:'Receiver/Vendor', reference_no:'Reference/Voucher', totalSales:'Total Sales', grossSales:'Gross Sales', salesReturns:'Sales Returns', netSales:'Net Sales', totalPurchaseCost:'Purchase Cost', grossProfit:'Gross Profit', totalExpense:'Total Expense', netProfit:'Net Profit', dueSales:'Due Sales', duePurchase:'Due Purchase', finalCashBalance:'Final Cash Balance', phone:'Phone', totalInvoiceAmount:'Total Invoice Amount', paidAmount:'Paid Amount', dueAmount:'Due Amount', lastPaymentDate:'Last Payment Date', lastInvoiceDate:'Last Invoice Date', totalPurchaseAmount:'Total Purchase Amount', lastPurchaseDate:'Last Purchase Date', product_id:'Product ID', barcode:'Barcode', brand:'Brand', colorCode:'Color/Code', sizeLitre:'Size/Litre', openingStock:'Opening Stock', purchaseStock:'Purchase Stock', soldStock:'Sold Stock', damageExpiredStock:'Damage/Expired', currentStock:'Current Stock', minimumStock:'Minimum Stock', stockStatus:'Stock Status', lowStockAlert:'Low Stock Alert', stockValue:'Stock Value', type:'Payment Type', name:'Name', method:'Method', cashIn:'Cash In', cashOut:'Cash Out', reference:'Reference', todaySales:'Today Sales', todayGrossSales:'Today Gross Sales', todaySalesReturns:'Today Sales Returns', todayPurchase:'Today Purchase', todayExpense:'Today Expense', todayCollection:'Today Collection', todayPayment:'Today Payment', todayDueSales:'Today Due Sales', todayDuePurchase:'Today Due Purchase', todayNetProfit:'Today Net Profit', cashBalance:'Cash Balance', returnNumber:'Return No', rate:'Rate', dueAdjustment:'Due Adjustment', refundAmount:'Refund Amount', storeCredit:'Store Credit', refundMethod:'Refund Method', condition:'Condition'
};
function reportTitle(type=activeReportType){ return REPORT_TYPES.find(r=>r.id===type)?.title || 'Report'; }
function reportFilterValues(){
  const pm = qs('#reportPaymentFilter')?.value || '';
  const prd = qs('#reportProductFilter')?.value || '';
  return {
    start_date: qs('#reportStartDate')?.value || '',
    end_date: qs('#reportEndDate')?.value || '',
    customer_id: qs('#reportCustomerFilter')?.value || '',
    supplier_id: qs('#reportSupplierFilter')?.value || '',
    category: qs('#reportCategoryFilter')?.value || '',
    payment_method: pm,
    refund_method: pm,
    status: qs('#reportStatusFilter')?.value || '',
    product_id: prd,
    invoice: prd,
    product: prd,
    search: qs('#reportSearch')?.value || '',
    ...(activeReportType==='loans' ? { loanType:qs('#loanReportType')?.value||'', partyType:qs('#loanReportPartyType')?.value||'', status:qs('#loanReportStatus')?.value||'' } : {})
  };
}
function reportQueryString(filters){ const p = new URLSearchParams(); Object.entries(filters||{}).forEach(([k,v])=>{ if(v) p.set(k,v); }); return p.toString(); }
function reportDateInRange(value, start, end){ const d = new Date(value || 0); if(Number.isNaN(d.getTime())) return false; if(start && d < new Date(`${start}T00:00:00`)) return false; if(end && d > new Date(`${end}T23:59:59`)) return false; return true; }
function reportStatus(amount, paid, due){ if(n(due) <= 0) return 'Paid'; if(n(paid) <= 0) return 'Unpaid'; return 'Partial'; }
function reportStatusMatch(status, amount, paid, due){ const s=lower(status); if(!s) return true; if(s==='due only') return n(due)>0; if(s==='paid only') return n(due)<=0; if(s==='partial due') return n(due)>0 && n(paid)>0; return lower(reportStatus(amount, paid, due)) === s || lower(status) === lower(reportStatus(amount, paid, due)); }
function reportInvoiceFilterMatch(record, partyField, partyName, start, end, status){ const due=Math.max(0,n(record?.amount)-n(record?.paid)); return reportDateInRange(record?.date||record?.createdAt,start,end) && (!partyName||sameName(record?.[partyField],partyName)) && reportStatusMatch(status,record?.amount,record?.paid,due); }
function reportExpenseFilterMatch(expense, filters, start, end){ return reportDateInRange(expense?.date||expense?.createdAt,start,end) && (!filters.category||sameName(expense?.category,filters.category)) && (!filters.payment_method||sameName(expense?.payment_method,filters.payment_method)) && (!filters.status||sameName(expense?.status,filters.status)); }
function rowSearch(row, search){ if(!search) return true; return Object.values(row||{}).join(' ').toLowerCase().includes(lower(search)); }
function reportSum(rows, key){ return (rows||[]).reduce((s,r)=>s+n(r[key]),0); }
function reportGroupedOutstanding(records, nameField){ const grouped=new Map(); (records||[]).forEach(record=>{ const key=lower(record?.[nameField]) || String(idOf(record)); grouped.set(key,n(grouped.get(key))+n(record.amount)-n(record.paid)); }); return Array.from(grouped.values()).reduce((total,value)=>total+Math.max(0,value),0); }
function reportOpeningAtStart(openingBalance, records, start){ if(!start) return n(openingBalance); const startDate=new Date(`${start}T00:00:00`); return n(openingBalance)+(records||[]).filter(record=>new Date(record.date||record.createdAt||0)<startDate).reduce((total,record)=>total+n(record.amount)-n(record.paid),0); }
function uniqueValues(list, key){ return Array.from(new Set((list||[]).map(x=>x?.[key]).filter(Boolean))).sort((a,b)=>String(a).localeCompare(String(b))); }
function setReportDropdowns(){ const c=qs('#reportCustomerFilter'), s=qs('#reportSupplierFilter'), cat=qs('#reportCategoryFilter'); if(c) c.innerHTML='<option value="">All Customers</option>'+state.customers.map(x=>`<option value="${escapeHtml(idOf(x))}">${escapeHtml(x.name||'')}</option>`).join(''); if(s) s.innerHTML='<option value="">All Suppliers</option>'+state.suppliers.map(x=>`<option value="${escapeHtml(idOf(x))}">${escapeHtml(x.name||'')}</option>`).join(''); if(cat){ const cats=uniqueValues(state.expenses,'category'); cat.innerHTML='<option value="">All Categories</option>'+cats.map(x=>`<option>${escapeHtml(x)}</option>`).join(''); } }
function reportTypePermission(type){ const map={'loans':'reports.loans.view','sales':'reports.sales.view','sales-returns':'sales_returns.view','purchases':'reports.purchase.view','expenses':'reports.expense.view','profit-loss':'reports.profit_loss.view','customer-due':'reports.customer_due.view','supplier-due':'reports.supplier_due.view','stock':'reports.stock.view','payments':'reports.payment.view','daily-summary':'reports.daily_summary.view'}; return map[type] || 'reports.view'; }
function renderReportTypes(){ renderLoanReportFilters(); const wrap=qs('#reportTypeGrid'); if(!wrap) return; const allowedTypes = REPORT_TYPES.filter(r=>hasPerm(reportTypePermission(r.id))); if(!allowedTypes.some(r=>r.id===activeReportType) && allowedTypes[0]) activeReportType=allowedTypes[0].id; wrap.innerHTML = allowedTypes.map(r=>`<button type="button" class="report-type-btn ${r.id===activeReportType?'active':''}" data-report-type="${escapeHtml(r.id)}"><i class="bi ${escapeHtml(r.icon)}"></i><div><span>${escapeHtml(r.title)}</span><small>${escapeHtml(r.sub)}</small></div></button>`).join(''); qsa('[data-report-type]', wrap).forEach(btn=>btn.onclick=()=>{ activeReportType=btn.dataset.reportType; renderReportTypes(); generateReport(); }); }
function reportColumnsFor(type){ const map={sales:['date','invoice','customer','product','qty','price','total','discount','received','due','status'], 'sales-returns':['date','returnNumber','invoice','customer','product','qty','rate','total','dueAdjustment','refundAmount','storeCredit','refundMethod','condition','status'], purchases:['date','purchase','supplier','product','qty','price','total','transport','paid','due','status'], expenses:['date','expense_id','category','title','amount','payment_method','paid_by','receiver_name','reference_no','status'], 'profit-loss':['totalSales','totalPurchaseCost','grossProfit','totalExpense','netProfit','dueSales','duePurchase','finalCashBalance'], 'customer-due':['customer','phone','totalInvoiceAmount','paidAmount','dueAmount','lastPaymentDate','lastInvoiceDate'], 'supplier-due':['supplier','phone','totalPurchaseAmount','paidAmount','dueAmount','lastPaymentDate','lastPurchaseDate'], stock:['product_id','barcode','product','brand','category','colorCode','sizeLitre','openingStock','purchaseStock','soldStock','damageExpiredStock','currentStock','minimumStock','stockStatus','stockValue'], payments:['date','type','name','method','cashIn','cashOut','reference'], 'daily-summary':['date','todaySales','todayPurchase','todayExpense','todayCollection','todayPayment','todayDueSales','todayDuePurchase','todayNetProfit','cashBalance']}; return map[type] || []; }
function buildLocalReport(type, filters){ const rows=[]; const start=filters.start_date, end=filters.end_date, search=filters.search; const byId=(list,id)=>list.find(x=>idOf(x)===id); const customerName=filters.customer_id ? byId(state.customers,filters.customer_id)?.name : ''; const supplierName=filters.supplier_id ? byId(state.suppliers,filters.supplier_id)?.name : '';
  if(!hasPerm(reportTypePermission(type))){ return {success:false,title:'No Permission',columns:[],rows:[],summary:[],filters}; }
  if(type==='sales-returns'){ (state.salesReturns||[]).filter(ret=>reportDateInRange(ret.returnDate||ret.createdAt,start,end) && (!customerName||sameName(ret.customer,customerName))).forEach(ret=>{ (ret.items||[]).forEach((it,idx)=>rows.push({date:formatDate(ret.returnDate||ret.createdAt), returnNumber:ret.returnNumber, invoice:ret.invoiceDisplayId||'-', customer:ret.customer||'', product:it.productName||'', qty:it.returnQty||0, rate:n(it.originalSalePrice), total:n(it.returnAmount), dueAdjustment:idx===0?n(ret.dueAdjustment):0, refundAmount:idx===0?n(ret.refundAmount):0, storeCredit:idx===0?n(ret.storeCreditAmount):0, refundMethod:ret.refundMethod||'None', condition:it.condition||'Good', status:ret.status||'Completed'})); }); }
  if(type==='sales'){ state.invoices.filter(inv=>reportDateInRange(inv.date||inv.createdAt,start,end) && (!customerName||sameName(inv.customer,customerName)) && reportStatusMatch(filters.status, inv.amount, inv.paid, inv.due)).forEach(inv=>{ const items=(inv.items&&inv.items.length)?inv.items:[{name:'-',qty:1,price:inv.amount}]; items.forEach((it,index)=>{ rows.push({date:formatDate(inv.date||inv.createdAt), invoice:inv.id||idOf(inv).slice(-8), _record:String(inv._id||inv.id||''), customer:inv.customer||'', product:it.name||'', qty:it.qty||'', price:n(it.price), total:parseQty(it.qty)*n(it.price), discount:index===0?n(inv.discount):0, received:index===0?n(inv.paid):0, due:index===0?Math.max(0,n(inv.amount)-n(inv.paid)):0, status:reportStatus(inv.amount,inv.paid,Math.max(0,n(inv.amount)-n(inv.paid)))}); }); }); }
  if(type==='purchases'){ state.purchases.filter(p=>reportDateInRange(p.date||p.createdAt,start,end) && (!supplierName||sameName(p.supplier,supplierName)) && reportStatusMatch(filters.status, p.amount, p.paid, p.due)).forEach(p=>{ const items=(p.items&&p.items.length)?p.items:[{name:'-',qty:1,price:p.amount}]; items.forEach((it,index)=>rows.push({date:formatDate(p.date||p.createdAt), purchase:idOf(p).slice(-8), supplier:p.supplier||'', product:it.name||'', qty:it.qty||'', price:n(it.price), total:parseQty(it.qty)*n(it.price), transport:index===0?n(p.transport_cost??p.transportCost):0, paid:index===0?n(p.paid):0, due:index===0?Math.max(0,n(p.amount)-n(p.paid)):0, status:reportStatus(p.amount,p.paid,Math.max(0,n(p.amount)-n(p.paid)))})); }); }
  if(type==='expenses'){ state.expenses.filter(e=>reportDateInRange(e.date||e.createdAt,start,end)&&(!filters.category||e.category===filters.category)&&(!filters.payment_method||e.payment_method===filters.payment_method)&&(!filters.status||e.status===filters.status)).forEach(e=>rows.push({date:formatDate(e.date||e.createdAt), expense_id:e.expense_id||idOf(e).slice(-8), category:e.category||'', title:e.title||'', amount:n(e.amount), payment_method:e.payment_method||'', paid_by:e.paid_by||'', receiver_name:e.receiver_name||'', reference_no:e.reference_no||'', status:e.status||''})); }
  if(type==='profit-loss'){ const inv=state.invoices.filter(i=>reportInvoiceFilterMatch(i,'customer',customerName,start,end,filters.status)); const pur=state.purchases.filter(p=>reportInvoiceFilterMatch(p,'supplier',supplierName,start,end,filters.status)); const exp=state.expenses.filter(e=>reportExpenseFilterMatch(e,filters,start,end)); const totalSales=inv.reduce((s,i)=>s+n(i.amount),0), totalPurchaseCost=pur.reduce((s,p)=>s+n(p.amount),0), totalExpense=exp.reduce((s,e)=>s+n(e.amount),0), grossProfit=totalSales-totalPurchaseCost, netProfit=grossProfit-totalExpense, dueSales=reportGroupedOutstanding(inv,'customer'), duePurchase=reportGroupedOutstanding(pur,'supplier'), finalCashBalance=inv.reduce((s,i)=>s+n(i.paid),0)-pur.reduce((s,p)=>s+n(p.paid),0)-exp.filter(e=>!sameName(e.status,'Unpaid')).reduce((s,e)=>s+n(e.amount),0); rows.push({totalSales,totalPurchaseCost,grossProfit,totalExpense,netProfit,dueSales,duePurchase,finalCashBalance}); }
  if(type==='customer-due'){ state.customers.filter(c=>!filters.customer_id||idOf(c)===filters.customer_id).forEach(c=>{ const allInvs=state.invoices.filter(i=>sameName(i.customer,c.name)); const invs=allInvs.filter(i=>reportDateInRange(i.date||i.createdAt,start,end)); const rets=(state.salesReturns||[]).filter(r=>r.status==='Completed'&&sameName(r.customer,c.name)); const periodRets=rets.filter(r=>reportDateInRange(r.returnDate||r.createdAt,start,end)); const priorRets=start?rets.filter(r=>new Date(r.returnDate||r.createdAt)<new Date(`${start}T00:00:00`)):[]; const priorAdj=priorRets.reduce((s,r)=>s+n(r.dueAdjustment)+n(r.storeCreditAmount),0); const periodAdj=periodRets.reduce((s,r)=>s+n(r.dueAdjustment)+n(r.storeCreditAmount),0); const totalInvoiceAmount=Math.max(0,reportOpeningAtStart(c.openingBalance,allInvs,start)-priorAdj)+invs.reduce((sum,i)=>sum+n(i.amount),0); const paidAmount=invs.reduce((sum,i)=>sum+n(i.paid),0); const dueAmount=Math.max(0,totalInvoiceAmount-paidAmount-periodAdj); const recent=[...invs].sort((a,b)=>new Date(b.date||b.createdAt)-new Date(a.date||a.createdAt)); const lastPaid=recent.find(i=>n(i.paid)>0); rows.push({customer:c.name, phone:c.phone, totalInvoiceAmount, paidAmount, dueAmount, lastPaymentDate:formatDate(lastPaid?.date||lastPaid?.createdAt), lastInvoiceDate:formatDate(recent[0]?.date||recent[0]?.createdAt)}); }); }
  if(type==='supplier-due'){ state.suppliers.filter(sup=>!filters.supplier_id||idOf(sup)===filters.supplier_id).forEach(sup=>{ const allPurs=state.purchases.filter(p=>sameName(p.supplier,sup.name)); const purs=allPurs.filter(p=>reportDateInRange(p.date||p.createdAt,start,end)); const totalPurchaseAmount=reportOpeningAtStart(sup.openingBalance,allPurs,start)+purs.reduce((sum,p)=>sum+n(p.amount),0); const paidAmount=purs.reduce((sum,p)=>sum+n(p.paid),0); const dueAmount=Math.max(0,totalPurchaseAmount-paidAmount); const recent=[...purs].sort((a,b)=>new Date(b.date||b.createdAt)-new Date(a.date||a.createdAt)); const lastPaid=recent.find(p=>n(p.paid)>0); rows.push({supplier:sup.name, phone:sup.phone, totalPurchaseAmount, paidAmount, dueAmount, lastPaymentDate:formatDate(lastPaid?.date||lastPaid?.createdAt), lastPurchaseDate:formatDate(recent[0]?.date||recent[0]?.createdAt)}); }); }
  if(type==='stock'){ (state.products||[]).forEach(p=>{ rows.push({product_id:p.product_id||'', barcode:productBarcode(p), product:p.name||'', brand:p.brand||'', category:p.category||'', colorCode:p.color_code||p.color_name||'', sizeLitre:p.size||p.unit||'', openingStock:n(p.opening_stock), purchaseStock:0, soldStock:0, damageExpiredStock:0, currentStock:n(p.current_stock), minimumStock:n(p.minimum_stock), stockStatus:productStatus(p), stockValue:n(p.current_stock)*n(p.purchase_price)}); }); if(!rows.length){ const map=new Map(); const rec=name=>{ name=String(name||'').trim()||'Unknown Product'; if(!map.has(name)) map.set(name,{product:name,product_id:'',barcode:'',brand:'',category:'',colorCode:'',sizeLitre:'',openingStock:0,purchaseStock:0,soldStock:0,damageExpiredStock:0,currentStock:0,minimumStock:0,stockStatus:'',stockValue:0,costTotal:0,costQty:0}); return map.get(name); }; state.purchases.forEach(p=>(p.items||[]).forEach(it=>{ const r=rec(it.name); const qty=parseQty(it.qty); r.purchaseStock+=qty; r.currentStock+=qty; r.costTotal+=qty*n(it.price); r.costQty+=qty; })); state.invoices.forEach(inv=>(inv.items||[]).forEach(it=>{ const r=rec(it.name); const qty=parseQty(it.qty); r.soldStock+=qty; r.currentStock-=qty; })); Array.from(map.values()).forEach(r=>{ const avg=r.costQty?r.costTotal/r.costQty:0; r.stockValue=r.currentStock*avg; r.stockStatus=r.currentStock<=0?'Out of Stock':(r.currentStock<=5?'Low Stock':'Available'); delete r.costTotal; delete r.costQty; rows.push(r); }); } }
  if(type==='payments'){ const includeCash=!filters.payment_method||sameName(filters.payment_method,'Cash'); if(includeCash) state.invoices.filter(i=>reportInvoiceFilterMatch(i,'customer',customerName,start,end,filters.status)&&n(i.paid)>0).forEach(i=>rows.push({date:formatDate(i.date||i.createdAt), type:'Customer Payment', name:i.customer, method:'Cash', cashIn:n(i.paid), cashOut:0, reference:i.id||idOf(i).slice(-8)})); if(includeCash) state.purchases.filter(p=>reportInvoiceFilterMatch(p,'supplier',supplierName,start,end,filters.status)&&n(p.paid)>0).forEach(p=>rows.push({date:formatDate(p.date||p.createdAt), type:'Supplier Payment', name:p.supplier, method:'Cash', cashIn:0, cashOut:n(p.paid), reference:idOf(p).slice(-8)})); state.expenses.filter(e=>reportExpenseFilterMatch(e,filters,start,end)&&!sameName(e.status,'Unpaid')).forEach(e=>rows.push({date:formatDate(e.date||e.createdAt), type:'Expense Payment', name:e.receiver_name||e.title, method:e.payment_method, cashIn:0, cashOut:n(e.amount), reference:e.expense_id||idOf(e).slice(-8)})); (state.salesReturns||[]).filter(r=>r.status==='Completed'&&r.refundMethod==='Cash Refund'&&n(r.refundAmount)>0&&reportDateInRange(r.returnDate||r.createdAt,start,end)).forEach(r=>rows.push({date:formatDate(r.returnDate||r.createdAt), type:'Sales Return Refund', name:r.customer, method:'Cash', cashIn:0, cashOut:n(r.refundAmount), reference:r.returnNumber})); }
  if(type==='daily-summary'){ const inv=state.invoices.filter(i=>reportInvoiceFilterMatch(i,'customer',customerName,start,end,filters.status)); const pur=state.purchases.filter(p=>reportInvoiceFilterMatch(p,'supplier',supplierName,start,end,filters.status)); const exp=state.expenses.filter(e=>reportExpenseFilterMatch(e,filters,start,end)); const rets=(state.salesReturns||[]).filter(r=>r.status==='Completed'&&reportDateInRange(r.returnDate||r.createdAt,start,end)); const todayGrossSales=inv.reduce((s,i)=>s+n(i.amount),0); const todaySalesReturns=rets.reduce((s,r)=>s+n(r.grossReturnAmount),0); const todaySales=Math.max(0,todayGrossSales-todaySalesReturns); const todayPurchase=pur.reduce((s,p)=>s+n(p.amount),0); const todayExpense=exp.reduce((s,e)=>s+n(e.amount),0); const todayCollection=inv.reduce((s,i)=>s+n(i.paid),0); const cashRefunds=rets.filter(r=>r.refundMethod==='Cash Refund').reduce((s,r)=>s+n(r.refundAmount),0); const todayPayment=pur.reduce((s,p)=>s+n(p.paid),0)+exp.filter(e=>!sameName(e.status,'Unpaid')).reduce((s,e)=>s+n(e.amount),0)+cashRefunds; const todayDueSales=reportGroupedOutstanding(inv,'customer'); const todayDuePurchase=reportGroupedOutstanding(pur,'supplier'); const todayNetProfit=todaySales-todayPurchase-todayExpense; const cashBalance=todayCollection-todayPayment; rows.push({date:`${start||'Start'} to ${end||'Today'}`, todayGrossSales,todaySalesReturns,todaySales,todayPurchase,todayExpense,todayCollection,todayPayment,todayDueSales,todayDuePurchase,todayNetProfit,cashBalance}); }
  let finalRows = rows; if(filters.product_id) finalRows = finalRows.filter(r=>rowSearch(r, filters.product_id)); if(search) finalRows = finalRows.filter(r=>rowSearch(r, search)); if(type==='stock' && lower(filters.status)==='low stock only') finalRows=finalRows.filter(r=>n(r.currentStock)>0&&((n(r.minimumStock)>0&&n(r.currentStock)<=n(r.minimumStock))||lower(r.stockStatus)==='low stock')); if(type==='stock' && lower(filters.status)==='out of stock only') finalRows=finalRows.filter(r=>n(r.currentStock)<=0||lower(r.stockStatus)==='out of stock'); if(['customer-due','supplier-due'].includes(type)&&filters.status) finalRows=finalRows.filter(r=>reportStatusMatch(filters.status, r.totalInvoiceAmount||r.totalPurchaseAmount, r.paidAmount, r.dueAmount));
  const columns=reportColumnsFor(type); const summary=reportSummary(type, finalRows); return {success:true,title:reportTitle(type),columns,rows:finalRows,summary,filters}; }
function reportSummary(type, rows){
  const r=rows||[];
  if(type==='sales-returns') return [['Return Amount',reportSum(r,'total')],['Due Adjustment',reportSum(r,'dueAdjustment')],['Refund Amount',reportSum(r,'refundAmount')],['Store Credit',reportSum(r,'storeCredit')]];
  if(type==='sales'){
    const totalGross = reportSum(r, 'total');
    const matchedInvIds = new Set(r.map(x => String(x.invoice || x._record || '')));
    const rets = (state.salesReturns || []).filter(ret => ret.status === 'Completed' && (matchedInvIds.has(String(ret.invoiceDisplayId)) || matchedInvIds.has(String(ret.invoice))));
    const totalRet = rets.reduce((s, ret) => s + n(ret.grossReturnAmount), 0);
    const net = Math.max(0, totalGross - totalRet);
    return [['Gross Sales', totalGross], ['Sales Returns', totalRet], ['Net Sales', net], ['Total Discount', reportSum(r,'discount')], ['Total Received', reportSum(r,'received')], ['Total Due', reportSum(r,'due')]];
  }
  if(type==='purchases') return [['Total Purchase',reportSum(r,'total')],['Transport Cost',reportSum(r,'transport')],['Paid Purchase',reportSum(r,'paid')],['Due Purchase',reportSum(r,'due')]];
  if(type==='expenses') return [['Total Expense',reportSum(r,'amount')],['Cash Expense',r.filter(x=>x.payment_method==='Cash').reduce((s,x)=>s+n(x.amount),0)],['Online Payment Expense',r.filter(x=>['bKash','Nagad','Bank'].includes(x.payment_method)).reduce((s,x)=>s+n(x.amount),0)],['Due Expense',r.filter(x=>/unpaid|partial/i.test(x.status)).reduce((s,x)=>s+n(x.amount),0)]];
  if(type==='profit-loss'){ const x=r[0]||{}; return [['Gross Sales',n(x.grossSales||x.totalSales)],['Sales Returns',n(x.salesReturns||0)],['Net Sales',n(x.totalSales)],['Gross Profit',n(x.grossProfit)],['Total Expense',n(x.totalExpense)],['Net Profit',n(x.netProfit)]]; }
  if(type==='customer-due') return [['Customers',r.length],['Total Invoice',reportSum(r,'totalInvoiceAmount')],['Total Paid',reportSum(r,'paidAmount')],['Total Due',reportSum(r,'dueAmount')]];
  if(type==='supplier-due') return [['Suppliers',r.length],['Total Purchase',reportSum(r,'totalPurchaseAmount')],['Total Paid',reportSum(r,'paidAmount')],['Total Due',reportSum(r,'dueAmount')]];
  if(type==='stock') return [['Products',r.length],['Purchase Stock',reportSum(r,'purchaseStock')],['Sold Stock',reportSum(r,'soldStock')],['Stock Value',reportSum(r,'stockValue')]];
  if(type==='payments') return [['Cash Received',reportSum(r,'cashIn')],['Cash Out',reportSum(r,'cashOut')],['Final Balance',reportSum(r,'cashIn')-reportSum(r,'cashOut')]];
  if(type==='daily-summary'){ const x=r[0]||{}; return [['Gross Sales',n(x.todayGrossSales||x.todaySales)],['Sales Returns',n(x.todaySalesReturns||0)],['Net Sales',n(x.todaySales)],['Today Purchase',n(x.todayPurchase)],['Today Expense',n(x.todayExpense)],['Today Net Profit',n(x.todayNetProfit)]]; }
  return [['Rows',r.length]];
}
async function loadReportOptions(){
  try{
    const data=await api('/reports/options'); const opts=data?.data||{};
    state.customers=Array.isArray(opts.customers)?opts.customers:[];
    state.suppliers=Array.isArray(opts.suppliers)?opts.suppliers:[];
    state.expenses=(Array.isArray(opts.expense_categories)?opts.expense_categories:[]).map(category=>({category}));
  }catch(err){
    const [customers,suppliers,expenses]=await Promise.all([
      api('/customers?page=1&limit=100').catch(()=>({data:[]})),
      api('/suppliers?page=1&limit=100').catch(()=>({data:[]})),
      api('/expenses?page=1&limit=100').catch(()=>({data:[]}))
    ]);
    state.customers=unwrapResponse(customers)||[]; state.suppliers=unwrapResponse(suppliers)||[]; state.expenses=unwrapResponse(expenses)||[];
  }
}
function reportLoadStateContainer(){
  const anchor=qs('#reportTableBody'); if(!anchor) return null;
  const host=anchor.closest('.table-card')||anchor.closest('.table-responsive')||anchor.parentElement;
  let box=qs('#reportInfiniteLoadState');
  if(!box){ box=document.createElement('div'); box.id='reportInfiniteLoadState'; box.className='infinite-load-state'; host.insertAdjacentElement('afterend',box); }
  return box;
}
function renderReportLoadState(){
  const box=reportLoadStateContainer(); if(!box) return;
  const loaded=(currentReport?.rows||[]).length;
  if(reportPager.loading) box.innerHTML=`<span class="spinner-border spinner-border-sm me-2"></span>Loading ${LIST_PAGE_SIZE} records...`;
  else if(reportPager.hasMore) box.innerHTML=`<button type="button" class="btn btn-sm btn-outline-primary" onclick="loadNextReportPage()"><i class="bi bi-arrow-down-circle"></i> Load next ${LIST_PAGE_SIZE}</button><small>Scroll down to load automatically</small>`;
  else box.innerHTML=loaded?'<span><i class="bi bi-check2-circle"></i> All records loaded</span>':'';
}
async function loadNextReportPage(reset=false){
  if(!hasPerm(reportTypePermission(activeReportType))){ toast('You do not have permission to view this report.','error'); return; }
  const filters=reportFilterValues(); const queryKey=`${activeReportType}:${JSON.stringify(filters)}`;
  if(reset||reportPager.queryKey!==queryKey){ reportPager.page=0; reportPager.hasMore=true; reportPager.total=0; reportPager.queryKey=queryKey; reportPager.localMode=false; reportRenderLimit=LIST_PAGE_SIZE; currentReport=null; }
  if(!reset && reportPager.localMode){ reportRenderLimit=Math.min(reportRenderLimit+LIST_PAGE_SIZE,(currentReport?.rows||[]).length); reportPager.hasMore=reportRenderLimit<(currentReport?.rows||[]).length; renderReportResult(currentReport); renderReportLoadState(); return; }
  if(reportPager.loading||(!reset&&!reportPager.hasMore)) return;
  reportPager.loading=true; renderReportLoadState();
  try{
    const pageNo=reportPager.page+1; const params=new URLSearchParams({page:String(pageNo),limit:String(reportPager.limit)});
    Object.entries(filters).forEach(([k,v])=>{if(v)params.set(k,v)});
    const result=await api(`/reports/${activeReportType}?${params.toString()}`);
    if(!result?.success) throw new Error(result?.message||'Report load failed');
    const incoming=Array.isArray(result.rows)?result.rows:[];
    currentReport=reportPager.page===0 ? {...result,rows:incoming} : {...currentReport,...result,rows:[...(currentReport?.rows||[]),...incoming]};
    reportPager.localMode=false; reportRenderLimit=currentReport.rows.length;
    reportPager.page=pageNo; reportPager.total=n(result.total ?? currentReport.rows.length);
    reportPager.hasMore=result.hasMore!==undefined?Boolean(result.hasMore):incoming.length===reportPager.limit;
  }catch(err){
    if(activeReportType==='loans'){ toast(err.message || 'Loan report unavailable','error'); reportPager.hasMore=false; return; }
    if(reportPager.page===0){
      await loadAll(); setReportDropdowns();
      const result=buildLocalReport(activeReportType,filters); currentReport=result;
      reportPager.total=(result.rows||[]).length; reportPager.localMode=true; reportPager.hasMore=reportPager.total>LIST_PAGE_SIZE; reportRenderLimit=LIST_PAGE_SIZE;
    }else toast(err.message||'Report load failed','error');
  }finally{ reportPager.loading=false; if(currentReport) renderReportResult(currentReport); renderReportLoadState(); }
}
async function generateReport(){ return loadNextReportPage(true); }
function reportCell(value){ if(typeof value==='number') return money(value); return escapeHtml(value ?? ''); }
function renderReportResult(rep){ const title=qs('#activeReportTitle'), meta=qs('#activeReportMeta'), head=qs('#reportTableHead'), body=qs('#reportTableBody'), foot=qs('#reportTableFoot'), count=qs('#reportRowCount'), cards=qs('#reportSummaryCards'); const allRows=rep.rows||[], visibleRows=allRows.slice(0,reportRenderLimit); if(title) title.textContent=rep.title||reportTitle(); if(meta){ const f=rep.filters||{}; meta.textContent=`Date: ${f.start_date||'Start'} to ${f.end_date||'Today'} • Generated ${new Date().toLocaleString()}`; } if(count){ const shown=Math.min(reportRenderLimit,allRows.length); const total=Math.max(reportPager.total,allRows.length); count.textContent=`${shown}${total>shown?' of '+total:''} Rows`; } if(cards){ cards.innerHTML=(rep.summary||[]).map((s,i)=>`<div class="report-summary-card ${['blue','green','amber','red','purple'][i%5]}"><span>${escapeHtml(Array.isArray(s)?s[0]:s.label)}</span><strong>${typeof (Array.isArray(s)?s[1]:s.value)==='number'?money(Array.isArray(s)?s[1]:s.value):escapeHtml(Array.isArray(s)?s[1]:s.value)}</strong></div>`).join('') || '<div class="empty-state py-4">No summary available.</div>'; } const cols=rep.columns||[]; if(head) head.innerHTML=`<tr>${cols.map(c=>`<th>${escapeHtml(REPORT_LABELS[c]||c)}</th>`).join('')}</tr>`; if(body) body.innerHTML=visibleRows.length ? visibleRows.map(row=>`<tr>${cols.map(c=>`<td>${reportCell(row[c])}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${cols.length||1}" class="text-center text-muted py-4">No data found.</td></tr>`; if(foot){ const numeric=cols.filter(c=>allRows.some(r=>typeof r[c]==='number')); foot.innerHTML=numeric.length?`<tr class="report-total-footer"><td colspan="${Math.max(1,cols.length-numeric.length)}">Loaded Total</td>${numeric.map(c=>`<td>${money(reportSum(allRows,c))}</td>`).join('')}</tr>`:''; } }
function reportPrintHtml(rep, pdfMode=false){ const f=rep.filters||{}; const cols=rep.columns||[]; const filterText=[f.start_date||'Start', f.end_date||'Today'].join(' to '); const rows=(rep.rows||[]).map((row,i)=>`<tr><td>${i+1}</td>${cols.map(c=>`<td>${reportCell(row[c])}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length+1}" style="text-align:center;color:#64748b">No data found</td></tr>`; const summary=(rep.summary||[]).map(s=>`<div><span>${escapeHtml(Array.isArray(s)?s[0]:s.label)}</span><strong>${typeof (Array.isArray(s)?s[1]:s.value)==='number'?money(Array.isArray(s)?s[1]:s.value):escapeHtml(Array.isArray(s)?s[1]:s.value)}</strong></div>`).join(''); return `<!doctype html><html><head><meta charset="UTF-8"><title>${escapeHtml(rep.title||reportTitle())}</title>${standardPrintStyle()}<style>@page{size:A4 landscape;margin:10mm}.print-page{max-width:1180px}.report-meta{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:16px 0}.report-meta div,.report-summary-print div{border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;padding:10px}.report-meta span,.report-summary-print span{display:block;font-size:10px;font-weight:900;color:#64748b;text-transform:uppercase}.report-summary-print{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:14px 0}.table th,.table td{font-size:11px;padding:7px}.print-small-note{font-size:12px;color:#64748b;font-weight:700;margin-top:10px}</style></head><body><div class="print-page">${printCopyHeader(rep.title||reportTitle(), `REPORT-${activeReportType}-${Date.now()}`, 'Report Barcode')}<div class="report-meta"><div><span>Date Range</span><strong>${escapeHtml(filterText)}</strong></div><div><span>Search</span><strong>${escapeHtml(f.search||'All')}</strong></div><div><span>Category/Method</span><strong>${escapeHtml(f.category||f.payment_method||'All')}</strong></div><div><span>Printed</span><strong>${escapeHtml(new Date().toLocaleString())}</strong></div></div><div class="report-summary-print">${summary}</div><table class="table"><thead><tr><th>SL</th>${cols.map(c=>`<th>${escapeHtml(REPORT_LABELS[c]||c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table><p class="print-small-note">${pdfMode?'Use browser Save as PDF to export this report.':''}</p></div></body></html>`; }
async function fullCurrentReport(){ const filters=reportFilterValues(); try{ const qsText=reportQueryString(filters); const data=await api(`/reports/${activeReportType}${qsText?'?'+qsText:''}`); if(data?.success) return data; }catch(err){} return currentReport; }
async function printCurrentReport(pdfMode=false){ const rep=await fullCurrentReport(); if(!rep){ toast('Please generate report first.','error'); return; } printHtml(reportPrintHtml(rep,pdfMode)); }
function exportReportPdf(){ return printCurrentReport(true); }
async function exportReportExcel(){ const rep=await fullCurrentReport(); if(!rep){ toast('Please generate report first.','error'); return; } const cols=rep.columns||[]; const title=rep.title||reportTitle(); const rows=[`<tr><th colspan="${cols.length}">${escapeHtml(title)}</th></tr>`, `<tr>${cols.map(c=>`<th>${escapeHtml(REPORT_LABELS[c]||c)}</th>`).join('')}</tr>`, ...(rep.rows||[]).map(row=>`<tr>${cols.map(c=>`<td>${reportCell(row[c])}</td>`).join('')}</tr>`)]; const html=`<html><head><meta charset="UTF-8"></head><body><table>${rows.join('')}</table></body></html>`; const blob=new Blob([html],{type:'application/vnd.ms-excel'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`${title.replace(/[^a-z0-9]+/gi,'_').toLowerCase()}_${Date.now()}.xls`; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(a.href); }
function resetReportFilters(){ ['#reportStartDate','#reportEndDate','#reportCustomerFilter','#reportSupplierFilter','#reportCategoryFilter','#reportPaymentFilter','#reportStatusFilter','#reportProductFilter','#reportSearch','#loanReportType','#loanReportPartyType','#loanReportStatus'].forEach(sel=>{ const el=qs(sel); if(el) el.value=''; }); generateReport(); }
async function initReports(){ bindPagedInfiniteScroll(); await loadReportOptions(); setReportDropdowns(); const urlType=new URLSearchParams(location.search).get('type'); if(urlType && REPORT_TYPES.some(r=>r.id===urlType)) activeReportType=urlType; renderReportTypes(); qs('#generateReportBtn')?.addEventListener('click', generateReport); qs('#resetReportBtn')?.addEventListener('click', resetReportFilters); qs('#printReportBtn')?.addEventListener('click', ()=>printCurrentReport(false)); qs('#exportPdfBtn')?.addEventListener('click', exportReportPdf); qs('#exportExcelBtn')?.addEventListener('click', exportReportExcel); ['#reportStartDate','#reportEndDate','#reportCustomerFilter','#reportSupplierFilter','#reportCategoryFilter','#reportPaymentFilter','#reportStatusFilter'].forEach(sel=>qs(sel)?.addEventListener('change', generateReport)); qs('#reportSearch')?.addEventListener('keydown', e=>{ if(e.key==='Enter') generateReport(); }); qs('#reportProductFilter')?.addEventListener('keydown', e=>{ if(e.key==='Enter') generateReport(); }); generateReport(); }


// ===============================
// Stock Management Module
// ===============================
const STOCK_DEFAULT_CATEGORIES = ['Paint','Primer','Sealer','Putty','Thinner','Varnish','Brush','Roller','Sandpaper','Spray Paint','Color Pigment','Adhesive','Tools','Hardware','Other'];
const STOCK_DEFAULT_SIZES = ['250 ml','500 ml','1 Litre','2 Litre','3.64 Litre','4 Litre','5 Litre','10 Litre','18 Litre','20 Litre'];
const STOCK_DEFAULT_UNITS = ['Piece','Bucket','Can','Box','Packet','Kg','Litre','Roll','Set','Other'];
function stockCategoryRecords(){ return Array.isArray(state.stockMeta?.category_records) ? state.stockMeta.category_records : []; }
function stockSizeRecords(){ return Array.isArray(state.stockMeta?.size_records) ? state.stockMeta.size_records : []; }
function stockMetaNameList(list){ return (Array.isArray(list)?list:[]).map(x => typeof x === 'string' ? x : (x?.name || '')).filter(Boolean); }
function stockCategories(){ return Array.from(new Set([...stockMetaNameList(state.stockMeta?.categories), ...stockCategoryRecords().filter(x=>lower(x.status)!=='inactive').map(x=>x.name), ...STOCK_DEFAULT_CATEGORIES].filter(Boolean))).sort(); }
function stockSizes(){ return Array.from(new Set([...stockMetaNameList(state.stockMeta?.sizes), ...stockSizeRecords().filter(x=>lower(x.status)!=='inactive').map(x=>x.name), ...STOCK_DEFAULT_SIZES].filter(Boolean))); }
function stockUnits(){ return Array.from(new Set([...(state.stockMeta?.units || []), ...STOCK_DEFAULT_UNITS].filter(Boolean))); }
function productStatus(p){ if(lower(p.status)==='inactive') return 'Inactive'; const stock=n(p.current_stock); const min=n(p.minimum_stock); if(stock<=0) return 'Out of Stock'; if(min>0 && stock<=min) return 'Low Stock'; return 'Available'; }
function stockStatusClass(status){ const s=lower(status); if(s.includes('out')) return 'danger'; if(s.includes('low')) return 'warning'; if(s.includes('inactive')) return 'muted'; return 'paid'; }
function productImage(p){ return imageSrc(p?.image || p?.productImage || p?.photo || ''); }
function productCode(p){ return p?.product_id || recordBarcode('PRD', p); }
function productBarcode(p){ return p?.barcode || p?.product_id || recordBarcode('PRD', p); }
async function reloadStockProducts(reset=true){
  await loadNextPagedList('stock',reset);
  try{ const meta=await api('/stock/meta'); state.stockMeta=meta?.data||meta||state.stockMeta; }catch(e){}
  return state.products;
}
function stockSummaryFromState(){
  const products = state.products || [];
  return state.stockSummary || {
    total_products: products.length,
    total_stock_quantity: products.reduce((sum,p)=>sum+n(p.current_stock),0),
    total_stock_value: products.reduce((sum,p)=>sum+n(p.current_stock)*n(p.purchase_price),0),
    low_stock_items: products.filter(p=>productStatus(p)==='Low Stock').length,
    out_of_stock_items: products.filter(p=>productStatus(p)==='Out of Stock').length,
    damaged_expired_items: 0
  };
}
function renderStockSummaryCards(){
  const wrap=qs('#stockSummaryCards'); if(!wrap) return;
  const s=stockSummaryFromState();
  const cards=[
    ['blue','bi-boxes','Total Products',s.total_products,'Product profiles'],
    ['green','bi-stack','Total Stock Qty',s.total_stock_quantity,'Available quantity'],
    ['purple','bi-currency-dollar','Stock Value',money(s.total_stock_value),'Current stock × purchase price'],
    ['amber','bi-exclamation-triangle','Low Stock',s.low_stock_items,'Need reorder'],
    ['danger','bi-x-octagon','Out of Stock',s.out_of_stock_items,'Unavailable items'],
    ['orange','bi-bandaid','Damaged/Expired',s.damaged_expired_items,'Adjustment history']
  ];
  wrap.innerHTML = cards.map(c=>`<div class="stock-summary-card ${c[0]}"><div><i class="bi ${c[1]}"></i><span>${escapeHtml(c[2])}</span></div><strong>${typeof c[3]==='number'?Number(c[3]).toFixed(c[2].includes('Qty')?2:0):c[3]}</strong><p>${escapeHtml(c[4])}</p></div>`).join('');
}
function fillStockFilters(){
  const cat=qs('#stockCategoryFilter'), brand=qs('#stockBrandFilter');
  if(cat){ const current=cat.value; cat.innerHTML='<option value="">All Categories</option>'+stockCategories().map(x=>`<option>${escapeHtml(x)}</option>`).join(''); cat.value=current; }
  if(brand){ const brands=Array.from(new Set([...(state.stockMeta?.brands||[]),...(state.products||[]).map(p=>p.brand)].filter(Boolean))).sort(); const current=brand.value; brand.innerHTML='<option value="">All Brands</option>'+brands.map(x=>`<option>${escapeHtml(x)}</option>`).join(''); brand.value=current; }
}
function filteredStockProducts(source=state.products){
  const q=lower(qs('#stockSearch')?.value||''), cat=qs('#stockCategoryFilter')?.value||'', brand=qs('#stockBrandFilter')?.value||'', status=qs('#stockStatusFilter')?.value||'';
  return (source||[]).filter(p=>{
    const hay=[p.product_id,p.barcode,p.name,p.brand,p.category,p.color_name,p.color_code,p.size,p.unit,p.status].join(' ').toLowerCase();
    if(q && !hay.includes(q)) return false;
    if(cat && p.category!==cat) return false;
    if(brand && p.brand!==brand) return false;
    if(status && productStatus(p)!==status && p.status!==status) return false;
    return true;
  });
}
function renderStock(){
  renderStockSummaryCards(); fillStockFilters();
  const tbody=qs('#stockTableBody'); if(!tbody) return;
  const data=filteredStockProducts();
  tbody.innerHTML = data.length ? data.map(p=>{
    const id=idOf(p), status=productStatus(p), img=productImage(p);
    return `<tr><td><strong>${escapeHtml(productCode(p))}</strong></td><td>${escapeHtml(productBarcode(p))}</td><td><div class="stock-product-cell">${img?`<img src="${escapeHtml(img)}" alt="${escapeHtml(p.name||'Product')}">`:`<span class="stock-product-icon"><i class="bi bi-box-seam"></i></span>`}<div><strong>${escapeHtml(p.name||'')}</strong><small>${escapeHtml(p.note||'')}</small></div></div></td><td>${escapeHtml(p.brand||'-')}</td><td>${escapeHtml(p.category||'-')}</td><td>${escapeHtml([p.color_name,p.color_code].filter(Boolean).join(' / ')||'-')}</td><td>${escapeHtml(p.size||p.unit||'-')}</td><td>${money(p.purchase_price)}</td><td>${money(p.sale_price)}</td><td><strong>${n(p.current_stock)}</strong></td><td>${n(p.minimum_stock)}</td><td><span class="status-badge ${stockStatusClass(status)}">${escapeHtml(status)}</span></td><td><div class="stock-action-group"><button class="btn btn-sm btn-outline-info" onclick="showProductView('${escapeHtml(id)}')"><i class="bi bi-eye"></i></button>${hasPerm('stock.edit')?`<button class="btn btn-sm btn-outline-primary" onclick="showProductForm('${escapeHtml(id)}')"><i class="bi bi-pencil"></i></button>`:''}${hasPerm('stock.adjust')?`<button class="btn btn-sm btn-outline-warning" onclick="showStockAdjustForm('${escapeHtml(id)}')"><i class="bi bi-sliders"></i></button>`:''}${hasPerm('stock.movement.view')?`<button class="btn btn-sm btn-outline-secondary" onclick="showStockMovements('${escapeHtml(id)}')"><i class="bi bi-clock-history"></i></button>`:''}${hasPerm('stock.print')?`<button class="btn btn-sm btn-outline-dark" onclick="printProductBarcode('${escapeHtml(id)}')"><i class="bi bi-upc"></i></button>`:''}${hasPerm('stock.delete')?`<button class="btn btn-sm btn-outline-danger" onclick="deleteProduct('${escapeHtml(id)}')"><i class="bi bi-trash"></i></button>`:''}</div></td></tr>`;
  }).join('') : '<tr><td colspan="13" class="text-center text-muted py-4">No stock products found.</td></tr>';
}
async function initStock(){
  bindPagedInfiniteScroll();
  try{ const meta=await api('/stock/meta'); state.stockMeta=meta?.data||meta||state.stockMeta; }catch(e){}
  await reloadStockProducts(true).catch(e=>toast(e.message,'error'));
  ['#stockSearch','#stockCategoryFilter','#stockBrandFilter','#stockStatusFilter'].forEach(sel=>{ const el=qs(sel); if(!el)return; const handler=()=>debouncePagedReload('stock'); if(sel==='#stockSearch')el.oninput=handler; else el.onchange=handler; });
  qs('#newProductBtn')?.addEventListener('click', ()=>showProductForm());
  qs('#manageCategoriesBtn')?.addEventListener('click', showStockCategoryManager);
  qs('#manageSizesBtn')?.addEventListener('click', showStockSizeManager);
  qs('#refreshStockBtn')?.addEventListener('click',()=>reloadStockProducts(true));
  qs('#printStockReportBtn')?.addEventListener('click', printStockReport);
  qs('#exportStockExcelBtn')?.addEventListener('click', exportStockExcel);
  qs('#lowStockOnlyBtn')?.addEventListener('click',()=>{ if(qs('#stockStatusFilter'))qs('#stockStatusFilter').value='Low Stock'; loadNextPagedList('stock',true); });
  qs('#outStockOnlyBtn')?.addEventListener('click',()=>{ if(qs('#stockStatusFilter'))qs('#stockStatusFilter').value='Out of Stock'; loadNextPagedList('stock',true); });
}
async function stockImageValue(input){
  if(!input || !input.files || !input.files[0]) return '';
  try{ return await compressImageFile(input.files[0], {maxSize:900, quality:0.76, maxBytes:220*1024}); }
  catch(e){ toast('Product image skipped: '+e.message, 'error'); return ''; }
}
function productOptionsHtml(selected){ return stockCategories().map(x=>`<option ${x===selected?'selected':''}>${escapeHtml(x)}</option>`).join(''); }
function sizeOptionsHtml(selected){ return stockSizes().map(x=>`<option ${x===selected?'selected':''}>${escapeHtml(x)}</option>`).join(''); }
function unitOptionsHtml(selected){ return stockUnits().map(x=>`<option ${x===selected?'selected':''}>${escapeHtml(x)}</option>`).join(''); }

async function refreshStockMeta(){
  try{ const meta = await api('/stock/meta'); state.stockMeta = meta?.data || meta || state.stockMeta; }catch(err){ console.warn('Stock meta refresh skipped:', err.message); }
  return state.stockMeta;
}
async function quickAddStockCategory(form){
  if(!hasPerm('stock.category.create')){ toast('You do not have permission to add category.','error'); return; }
  const name = prompt('Enter new stock category name');
  if(!name || !name.trim()) return;
  try{
    const saved = await api('/stock/categories', {method:'POST', body:JSON.stringify({name:name.trim(), status:'Active'})});
    await refreshStockMeta();
    const select = form.querySelector('[name="category"]');
    if(select){ select.innerHTML = productOptionsHtml(name.trim()); select.value = name.trim(); }
    toast('Category added successfully');
  }catch(err){ toast(err.message || 'Category save failed','error'); }
}
async function quickAddStockSize(form){
  if(!hasPerm('stock.size.create')){ toast('You do not have permission to add size/litre.','error'); return; }
  const name = prompt('Enter new Size / Litre name');
  if(!name || !name.trim()) return;
  let unit = 'Litre';
  const low = name.toLowerCase();
  if(low.includes('ml')) unit = 'ml'; else if(low.includes('kg')) unit = 'Kg'; else if(low.includes('piece')) unit = 'Piece';
  try{
    const saved = await api('/stock/sizes', {method:'POST', body:JSON.stringify({name:name.trim(), unit_type:unit, status:'Active'})});
    await refreshStockMeta();
    const select = form.querySelector('[name="size"]');
    if(select){ select.innerHTML = sizeOptionsHtml(name.trim()); select.value = name.trim(); }
    toast('Size/Litre added successfully');
  }catch(err){ toast(err.message || 'Size/Litre save failed','error'); }
}


async function stockCategoryRows(){ const res = await api('/stock/categories'); return unwrapResponse(res) || []; }
async function stockSizeRows(){ const res = await api('/stock/sizes'); return unwrapResponse(res) || []; }
async function showStockCategoryManager(){
  if(!hasPerm('stock.category.view')){ toast('You do not have permission to view categories.','error'); return; }
  let rows=[]; try{ rows=await stockCategoryRows(); }catch(err){ toast(err.message,'error'); return; }
  openModal('Stock Categories', `<div class="professional-form"><div class="form-section"><div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3"><h4><i class="bi bi-tags"></i> Category Management</h4>${hasPerm('stock.category.create')?`<button class="btn btn-primary" type="button" id="addCategoryManagerBtn"><i class="bi bi-plus-circle"></i> Add Category</button>`:''}</div><div class="table-responsive"><table class="table app-table"><thead><tr><th>Category ID</th><th>Name</th><th>Description</th><th>Status</th><th>Action</th></tr></thead><tbody>${rows.map(c=>`<tr><td>${escapeHtml(c.category_id||'')}</td><td>${escapeHtml(c.name||'')}</td><td>${escapeHtml(c.description||'-')}</td><td><span class="status-badge ${lower(c.status)==='inactive'?'due':'paid'}">${escapeHtml(c.status||'Active')}</span></td><td>${hasPerm('stock.category.edit')?`<button class="btn btn-sm btn-outline-primary" data-cat-edit="${escapeHtml(idOf(c))}" data-name="${escapeHtml(c.name||'')}" data-desc="${escapeHtml(c.description||'')}" data-status="${escapeHtml(c.status||'Active')}"><i class="bi bi-pencil"></i></button>`:''} ${hasPerm('stock.category.delete')?`<button class="btn btn-sm btn-outline-danger" data-cat-delete="${escapeHtml(idOf(c))}"><i class="bi bi-trash"></i></button>`:''}</td></tr>`).join('') || '<tr><td colspan="5" class="text-center text-muted py-4">No category found.</td></tr>'}</tbody></table></div></div><div class="modal-action-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Close</button></div></div>`, {onShow:(content)=>{
    qs('#addCategoryManagerBtn',content)?.addEventListener('click', async()=>{ const name=prompt('Category name'); if(!name?.trim()) return; try{ await api('/stock/categories',{method:'POST',body:JSON.stringify({name:name.trim(), status:'Active'})}); closeModal(); await refreshStockMeta(); toast('Category added'); showStockCategoryManager(); }catch(err){ toast(err.message,'error'); } });
    content.addEventListener('click', async e=>{ const edit=e.target.closest('[data-cat-edit]'); const del=e.target.closest('[data-cat-delete]'); if(edit){ const name=prompt('Category name', edit.dataset.name||''); if(!name?.trim()) return; const desc=prompt('Description', edit.dataset.desc||'') || ''; const status=confirm('Keep category Active? OK = Active, Cancel = Inactive')?'Active':'Inactive'; try{ await api(`/stock/categories/${edit.dataset.catEdit}`,{method:'PUT',body:JSON.stringify({name:name.trim(), description:desc, status})}); closeModal(); await refreshStockMeta(); toast('Category updated'); showStockCategoryManager(); }catch(err){ toast(err.message,'error'); } } if(del){ if(!confirm('Delete this category?')) return; try{ await api(`/stock/categories/${del.dataset.catDelete}`,{method:'DELETE'}); closeModal(); await refreshStockMeta(); toast('Category deleted'); showStockCategoryManager(); }catch(err){ toast(err.message,'error'); } } });
  }});
}
async function showStockSizeManager(){
  if(!hasPerm('stock.size.view')){ toast('You do not have permission to view size/litre.','error'); return; }
  let rows=[]; try{ rows=await stockSizeRows(); }catch(err){ toast(err.message,'error'); return; }
  openModal('Stock Size / Litre', `<div class="professional-form"><div class="form-section"><div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3"><h4><i class="bi bi-rulers"></i> Size / Litre Management</h4>${hasPerm('stock.size.create')?`<button class="btn btn-primary" type="button" id="addSizeManagerBtn"><i class="bi bi-plus-circle"></i> Add Size/Litre</button>`:''}</div><div class="table-responsive"><table class="table app-table"><thead><tr><th>Size ID</th><th>Name</th><th>Unit Type</th><th>Status</th><th>Action</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${escapeHtml(x.size_id||'')}</td><td>${escapeHtml(x.name||'')}</td><td>${escapeHtml(x.unit_type||'-')}</td><td><span class="status-badge ${lower(x.status)==='inactive'?'due':'paid'}">${escapeHtml(x.status||'Active')}</span></td><td>${hasPerm('stock.size.edit')?`<button class="btn btn-sm btn-outline-primary" data-size-edit="${escapeHtml(idOf(x))}" data-name="${escapeHtml(x.name||'')}" data-unit="${escapeHtml(x.unit_type||'Litre')}" data-status="${escapeHtml(x.status||'Active')}"><i class="bi bi-pencil"></i></button>`:''} ${hasPerm('stock.size.delete')?`<button class="btn btn-sm btn-outline-danger" data-size-delete="${escapeHtml(idOf(x))}"><i class="bi bi-trash"></i></button>`:''}</td></tr>`).join('') || '<tr><td colspan="5" class="text-center text-muted py-4">No size/litre found.</td></tr>'}</tbody></table></div></div><div class="modal-action-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Close</button></div></div>`, {onShow:(content)=>{
    qs('#addSizeManagerBtn',content)?.addEventListener('click', async()=>{ const name=prompt('Size / Litre name'); if(!name?.trim()) return; const unit=prompt('Unit type', name.toLowerCase().includes('ml')?'ml':'Litre') || 'Litre'; try{ await api('/stock/sizes',{method:'POST',body:JSON.stringify({name:name.trim(), unit_type:unit.trim(), status:'Active'})}); closeModal(); await refreshStockMeta(); toast('Size/Litre added'); showStockSizeManager(); }catch(err){ toast(err.message,'error'); } });
    content.addEventListener('click', async e=>{ const edit=e.target.closest('[data-size-edit]'); const del=e.target.closest('[data-size-delete]'); if(edit){ const name=prompt('Size / Litre name', edit.dataset.name||''); if(!name?.trim()) return; const unit=prompt('Unit type', edit.dataset.unit||'Litre') || 'Litre'; const status=confirm('Keep size Active? OK = Active, Cancel = Inactive')?'Active':'Inactive'; try{ await api(`/stock/sizes/${edit.dataset.sizeEdit}`,{method:'PUT',body:JSON.stringify({name:name.trim(), unit_type:unit.trim(), status})}); closeModal(); await refreshStockMeta(); toast('Size/Litre updated'); showStockSizeManager(); }catch(err){ toast(err.message,'error'); } } if(del){ if(!confirm('Delete this size/litre?')) return; try{ await api(`/stock/sizes/${del.dataset.sizeDelete}`,{method:'DELETE'}); closeModal(); await refreshStockMeta(); toast('Size/Litre deleted'); showStockSizeManager(); }catch(err){ toast(err.message,'error'); } } });
  }});
}

function showProductForm(productId=''){
  const p=(state.products||[]).find(x=>idOf(x)===productId)||{}; const editing=!!productId; const img=productImage(p);
  openModal(editing?'Edit Product':'Add Product', `<form id="stockProductForm" class="professional-form"><div class="row g-3"><div class="col-lg-8"><div class="form-section"><h4><i class="bi bi-box-seam"></i> Product Information</h4><div class="row g-3"><div class="col-md-4"><label class="form-label">Product ID</label><input class="form-control" name="product_id" value="${escapeHtml(p.product_id||'Auto Generate')}" ${editing?'readonly':'readonly'}></div><div class="col-md-4"><label class="form-label">Barcode / QR Code</label><div class="input-group"><input class="form-control" name="barcode" value="${escapeHtml(p.barcode||'')}" placeholder="Auto if blank"><button class="btn btn-outline-primary" type="button" id="generateProductBarcodeBtn"><i class="bi bi-upc-scan"></i></button></div></div><div class="col-md-4"><label class="form-label">Status</label><select class="form-select" name="status"><option ${productStatus(p)==='Available'?'selected':''}>Available</option><option ${productStatus(p)==='Low Stock'?'selected':''}>Low Stock</option><option ${productStatus(p)==='Out of Stock'?'selected':''}>Out of Stock</option><option ${productStatus(p)==='Inactive'?'selected':''}>Inactive</option></select></div><div class="col-md-6"><label class="form-label">Product Name</label><input class="form-control" name="name" value="${escapeHtml(p.name||'')}" required></div><div class="col-md-3"><label class="form-label">Brand</label><input class="form-control" name="brand" value="${escapeHtml(p.brand||'')}"></div><div class="col-md-3"><label class="form-label">Category</label><div class="input-group"><select class="form-select" name="category">${productOptionsHtml(p.category||'Paint')}</select>${hasPerm('stock.category.create')?`<button class="btn btn-outline-primary" type="button" id="addStockCategoryBtn" title="Add Category"><i class="bi bi-plus-lg"></i></button>`:''}</div></div><div class="col-md-4"><label class="form-label">Color Name</label><input class="form-control" name="color_name" value="${escapeHtml(p.color_name||'')}"></div><div class="col-md-4"><label class="form-label">Color Code</label><input class="form-control" name="color_code" value="${escapeHtml(p.color_code||'')}"></div><div class="col-md-2"><label class="form-label">Size / Litre</label><div class="input-group"><select class="form-select" name="size">${sizeOptionsHtml(p.size||'')}</select>${hasPerm('stock.size.create')?`<button class="btn btn-outline-primary" type="button" id="addStockSizeBtn" title="Add Size/Litre"><i class="bi bi-plus-lg"></i></button>`:''}</div></div><div class="col-md-2"><label class="form-label">Unit</label><select class="form-select" name="unit">${unitOptionsHtml(p.unit||'Piece')}</select></div></div></div><div class="form-section"><h4><i class="bi bi-calculator"></i> Price & Stock</h4><div class="row g-3"><div class="col-md-3"><label class="form-label">Purchase Price</label><input class="form-control" name="purchase_price" type="number" step="any" value="${n(p.purchase_price)}"></div><div class="col-md-3"><label class="form-label">Sale Price</label><input class="form-control" name="sale_price" type="number" step="any" value="${n(p.sale_price)}"></div><div class="col-md-3"><label class="form-label">Opening Stock</label><input class="form-control" name="opening_stock" type="number" step="any" value="${n(p.opening_stock)}" ${editing?'':'required'}></div><div class="col-md-3"><label class="form-label">Current Stock</label><input class="form-control" name="current_stock" type="number" step="any" value="${n(p.current_stock)}"></div><div class="col-md-3"><label class="form-label">Minimum Alert</label><input class="form-control" name="minimum_stock" type="number" step="any" value="${n(p.minimum_stock)}"></div><div class="col-md-9"><label class="form-label">Note</label><input class="form-control" name="note" value="${escapeHtml(p.note||'')}"></div></div></div></div><div class="col-lg-4"><div class="form-section h-100"><h4><i class="bi bi-image"></i> Product Image</h4><div class="stock-product-preview">${img?`<img src="${escapeHtml(img)}" alt="${escapeHtml(p.name||'Product')}">`:`<i class="bi bi-image"></i><span>No image</span>`}</div><input class="form-control mt-3" type="file" name="imageFile" accept="image/*"><input type="hidden" name="oldImage" value="${escapeHtml(p.image||'')}">${editing?barcodeBlock(productBarcode(p),'Product Barcode','mt-3'):''}</div></div></div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" type="submit"><i class="bi bi-check-circle"></i> ${editing?'Update':'Save'} Product</button></div></form>`, {onShow:(content)=>{
    const form=qs('#stockProductForm',content); qs('#generateProductBarcodeBtn',content).onclick=()=>{ const base=form.product_id.value && form.product_id.value!=='Auto Generate'?form.product_id.value:'PRD'; form.barcode.value=`${base.replace(/[^A-Z0-9]/gi,'')}${String(Date.now()).slice(-6)}`; };
    qs('#addStockCategoryBtn',content)?.addEventListener('click', ()=>quickAddStockCategory(form));
    qs('#addStockSizeBtn',content)?.addEventListener('click', ()=>quickAddStockSize(form));
    form.onsubmit=async e=>{ e.preventDefault(); const fd=new FormData(form); const image=await stockImageValue(form.imageFile) || fd.get('oldImage') || ''; const body={ product_id: editing?p.product_id:'', barcode:fd.get('barcode').trim(), name:fd.get('name').trim(), brand:fd.get('brand').trim(), category:fd.get('category'), color_name:fd.get('color_name').trim(), color_code:fd.get('color_code').trim(), size:fd.get('size'), unit:fd.get('unit'), purchase_price:n(fd.get('purchase_price')), sale_price:n(fd.get('sale_price')), opening_stock:n(fd.get('opening_stock')), current_stock:editing?n(fd.get('current_stock')):n(fd.get('opening_stock')), minimum_stock:n(fd.get('minimum_stock')), image, status:fd.get('status'), note:fd.get('note').trim() }; try{ const saved=editing?await api(`/stock/products/${productId}`,{method:'PUT',body:JSON.stringify(body)}):await api('/stock/products',{method:'POST',body:JSON.stringify(body)}); const rec=saved?.data||saved; if(idOf(rec)){ state.products=[rec,...state.products.filter(x=>idOf(x)!==idOf(rec))]; } closeModal(); toast(editing?'Product updated':'Product saved'); await reloadStockProducts(); renderStock(); }catch(err){ toast(err.message,'error'); } };
  }});
}
function showProductView(productId){ const p=(state.products||[]).find(x=>idOf(x)===productId); if(!p){toast('Product not found','error');return;} const img=productImage(p); const status=productStatus(p); openModal('Product Details', `<div class="professional-form"><div class="stock-profile-hero"><div class="stock-profile-photo">${img?`<img src="${escapeHtml(img)}" alt="${escapeHtml(p.name)}">`:`<i class="bi bi-box-seam"></i>`}</div><div><h2>${escapeHtml(p.name||'Product')}</h2><p>${escapeHtml(p.brand||'-')} • ${escapeHtml(p.category||'-')} • ${escapeHtml(p.size||'-')}</p><span class="status-badge ${stockStatusClass(status)}">${escapeHtml(status)}</span></div>${barcodeBlock(productBarcode(p),'Product Barcode')}</div><div class="row g-3 mt-2"><div class="col-md-3"><div class="supplier-kpi-card"><span>Current Stock</span><strong>${n(p.current_stock)}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card"><span>Minimum Stock</span><strong>${n(p.minimum_stock)}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card success"><span>Sale Price</span><strong>${money(p.sale_price)}</strong></div></div><div class="col-md-3"><div class="supplier-kpi-card"><span>Stock Value</span><strong>${money(n(p.current_stock)*n(p.purchase_price))}</strong></div></div></div><div class="form-section mt-3"><h4>Product Information</h4><div class="row g-3"><div class="col-md-4"><label class="form-label">Product ID</label><div class="form-control bg-light">${escapeHtml(p.product_id||'-')}</div></div><div class="col-md-4"><label class="form-label">Barcode</label><div class="form-control bg-light">${escapeHtml(productBarcode(p))}</div></div><div class="col-md-4"><label class="form-label">Color</label><div class="form-control bg-light">${escapeHtml([p.color_name,p.color_code].filter(Boolean).join(' / ')||'-')}</div></div><div class="col-12"><label class="form-label">Note</label><div class="form-control bg-light">${escapeHtml(p.note||'-')}</div></div></div></div><div class="modal-action-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Close</button>${hasPerm('stock.movement.view')?`<button class="btn btn-outline-secondary" onclick="showStockMovements('${escapeHtml(productId)}')">Movement</button>`:''}${hasPerm('stock.adjust')?`<button class="btn btn-warning" onclick="showStockAdjustForm('${escapeHtml(productId)}')">Adjust</button>`:''}${hasPerm('stock.print')?`<button class="btn btn-dark" onclick="printProductBarcode('${escapeHtml(productId)}')">Print Barcode</button>`:''}</div></div>`); }
function showStockAdjustForm(productId){ const p=(state.products||[]).find(x=>idOf(x)===productId); if(!p){toast('Product not found','error');return;} openModal('Stock Adjustment', `<form id="stockAdjustForm" class="professional-form"><div class="form-section"><h4><i class="bi bi-sliders"></i> Adjust ${escapeHtml(p.name||'Product')}</h4><div class="row g-3"><div class="col-md-4"><label class="form-label">Current Stock Before</label><input class="form-control" name="before" value="${n(p.current_stock)}" readonly></div><div class="col-md-4"><label class="form-label">Adjustment Type</label><select class="form-select" name="adjustment_type" required><option>Add Stock</option><option>Reduce Stock</option><option>Damage Stock</option><option>Expired Stock</option><option>Correction</option></select></div><div class="col-md-4"><label class="form-label">Quantity</label><input class="form-control" name="quantity" type="number" step="any" min="0" required></div><div class="col-md-4"><label class="form-label">Date</label><input class="form-control" name="date" type="date" value="${toInputDate(new Date())}"></div><div class="col-md-8"><label class="form-label">Reason</label><input class="form-control" name="reason" placeholder="Reason / reference"></div><div class="col-12"><label class="form-label">Note</label><textarea class="form-control" name="note" rows="2"></textarea></div></div></div><div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Cancel</button><button class="btn btn-warning" type="submit">Save Adjustment</button></div></form>`, {onShow:(content)=>{ qs('#stockAdjustForm',content).onsubmit=async e=>{ e.preventDefault(); const f=e.target; const body={product:productId, adjustment_type:f.adjustment_type.value, quantity:n(f.quantity.value), reason:f.reason.value.trim(), date:f.date.value, note:f.note.value.trim()}; try{ await api('/stock/adjustments',{method:'POST',body:JSON.stringify(body)}); closeModal(); toast('Stock adjusted'); await reloadStockProducts(); renderStock(); }catch(err){ toast(err.message,'error'); } }; }}); }
async function showStockMovements(productId){ const p=(state.products||[]).find(x=>idOf(x)===productId); if(!p){toast('Product not found','error');return;} let rows=[]; try{ const data=await api(`/stock/products/${productId}/movements`); rows=unwrapResponse(data)||[]; }catch(err){ toast(err.message,'error'); }
  openModal('Stock Movement History', `<div class="professional-form"><div class="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-3"><div><h5 class="mb-1">${escapeHtml(p.name||'Product')}</h5><p class="text-muted fw-bold mb-0">${escapeHtml(productCode(p))} • Current Stock: ${n(p.current_stock)}</p></div>${barcodeBlock(productBarcode(p),'Product Barcode')}</div><div class="table-responsive"><table class="table table-bordered align-middle"><thead><tr><th>SL</th><th>Date</th><th>Movement ID</th><th>Type</th><th>Qty</th><th>Source/Reason</th><th>Reference</th><th>Before</th><th>After</th><th>By</th></tr></thead><tbody>${rows.length?rows.map((m,i)=>`<tr><td>${i+1}</td><td>${formatDate(m.date||m.createdAt)}</td><td>${escapeHtml(m.movement_id||'')}</td><td><span class="status-badge ${m.movement_type==='IN'?'paid':'due'}">${escapeHtml(m.movement_type||'')}</span></td><td>${n(m.quantity)}</td><td>${escapeHtml(m.source||m.note||'')}</td><td>${escapeHtml(m.reference_no||'')}</td><td>${n(m.stock_before)}</td><td>${n(m.stock_after)}</td><td>${escapeHtml(m.created_by||'')}</td></tr>`).join(''):'<tr><td colspan="10" class="text-center text-muted py-4">No movement found.</td></tr>'}</tbody></table></div><div class="modal-action-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Close</button></div></div>`); }
function printProductBarcode(productId){ const p=(state.products||[]).find(x=>idOf(x)===productId); if(!p){toast('Product not found','error');return;} const html=`<html><head><title>Product Barcode</title>${standardPrintStyle()}<style>@page{size:80mm 50mm;margin:4mm}.print-page{max-width:320px;border:0;box-shadow:none;padding:10px;text-align:center}.print-copy-header{display:block;border-bottom:1px solid #111;padding-bottom:6px;margin-bottom:6px}.print-shop-left{display:block}.print-shop-logo{width:42px;height:42px}.print-copy-header h1{font-size:14px}.print-copy-header h2{font-size:11px}.print-copy-header p{font-size:9px}.barcode-block{border:0;min-width:0;padding:4px}.barcode-svg{width:250px}.label-product{font-weight:900;font-size:13px;margin:4px 0}.label-meta{font-size:10px;font-weight:800;color:#334155}</style></head><body><div class="print-page">${printCopyHeader('Product Label')}<div class="label-product">${escapeHtml(p.name||'Product')}</div><div class="label-meta">${escapeHtml(p.brand||'')} ${escapeHtml(p.size||'')} • ${money(p.sale_price)}</div>${barcodeBlock(productBarcode(p),'Product Barcode')}</div></body></html>`; printHtml(html); }
function stockReportRows(source=state.products){ return filteredStockProducts(source); }
async function printStockReport(){ const allProducts=await ensureStockProductsLoaded(); const rows=stockReportRows(allProducts); const s=stockSummaryFromState(); const body=rows.map((p,i)=>`<tr><td>${i+1}</td><td>${escapeHtml(productCode(p))}</td><td>${escapeHtml(productBarcode(p))}</td><td>${escapeHtml(p.name||'')}</td><td>${escapeHtml(p.brand||'')}</td><td>${escapeHtml(p.category||'')}</td><td>${escapeHtml([p.color_name,p.color_code].filter(Boolean).join(' / '))}</td><td>${escapeHtml(p.size||'')}</td><td>${n(p.opening_stock)}</td><td>${n(p.current_stock)}</td><td>${n(p.minimum_stock)}</td><td>${escapeHtml(productStatus(p))}</td><td>${money(n(p.current_stock)*n(p.purchase_price))}</td></tr>`).join('') || '<tr><td colspan="13" style="text-align:center">No data found</td></tr>'; const html=`<html><head><title>Stock Report</title>${standardPrintStyle()}<style>@page{size:A4 landscape;margin:10mm}.print-page{max-width:1180px}.table th,.table td{font-size:10px;padding:6px}.report-summary-print{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:14px 0}.report-summary-print div{border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;padding:10px}.report-summary-print span{display:block;font-size:10px;font-weight:900;color:#64748b;text-transform:uppercase}</style></head><body><div class="print-page">${printCopyHeader('Stock Report',`STOCK-${Date.now()}`,'Report Barcode')}<div class="report-summary-print"><div><span>Total Products</span><strong>${s.total_products||rows.length}</strong></div><div><span>Total Qty</span><strong>${n(s.total_stock_quantity)}</strong></div><div><span>Low Stock</span><strong>${n(s.low_stock_items)}</strong></div><div><span>Stock Value</span><strong>${money(s.total_stock_value)}</strong></div></div><table class="table"><thead><tr><th>SL</th><th>Product ID</th><th>Barcode</th><th>Product</th><th>Brand</th><th>Category</th><th>Color/Code</th><th>Size</th><th>Opening</th><th>Current</th><th>Min</th><th>Status</th><th>Value</th></tr></thead><tbody>${body}</tbody></table><p style="font-weight:800;color:#64748b">Printed: ${new Date().toLocaleString()}</p></div></body></html>`; printHtml(html); }
async function exportStockExcel(){ const allProducts=await ensureStockProductsLoaded(); const rows=stockReportRows(allProducts); const html=`<html><head><meta charset="UTF-8"></head><body><table><tr><th colspan="12">MS LITON TRADERS - Stock Report</th></tr><tr><th>Product ID</th><th>Barcode</th><th>Product</th><th>Brand</th><th>Category</th><th>Color Code</th><th>Size</th><th>Purchase Price</th><th>Sale Price</th><th>Current Stock</th><th>Minimum Stock</th><th>Status</th></tr>${rows.map(p=>`<tr><td>${escapeHtml(productCode(p))}</td><td>${escapeHtml(productBarcode(p))}</td><td>${escapeHtml(p.name||'')}</td><td>${escapeHtml(p.brand||'')}</td><td>${escapeHtml(p.category||'')}</td><td>${escapeHtml(p.color_code||'')}</td><td>${escapeHtml(p.size||'')}</td><td>${n(p.purchase_price)}</td><td>${n(p.sale_price)}</td><td>${n(p.current_stock)}</td><td>${n(p.minimum_stock)}</td><td>${escapeHtml(productStatus(p))}</td></tr>`).join('')}</table></body></html>`; const blob=new Blob([html],{type:'application/vnd.ms-excel'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`stock_report_${Date.now()}.xls`; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(a.href); }
function deleteProduct(productId){ deleteRecord('/stock/products', productId, initStock, 'product'); }

function protectByRecordId(fn, createPerm, editPerm){ return function(id='', ...args){ const perm = id ? editPerm : createPerm; if(!hasPerm(perm)){ toast('You do not have permission to perform this action.', 'error'); return; } return fn.call(this, id, ...args); }; }
try{
  showInvoiceForm = protectByRecordId(showInvoiceForm, 'sales.create', 'sales.edit');
  showPurchaseForm = protectByRecordId(showPurchaseForm, 'purchase.create', 'purchase.edit');
  showExpenseForm = protectByRecordId(showExpenseForm, 'expense.create', 'expense.edit');
  showProductForm = protectByRecordId(showProductForm, 'stock.create', 'stock.edit');
  showCustomerForm = protectByRecordId(showCustomerForm, 'customer.create', 'customer.edit');
  showSupplierForm = protectByRecordId(showSupplierForm, 'supplier.create', 'supplier.edit');
  showMistriForm = protectByRecordId(showMistriForm, 'mistri.create', 'mistri.edit');
  printInvoice = protectAction('sales.print', printInvoice);
  printPurchase = protectAction('purchase.print', printPurchase);
  printExpenseReport = protectAction('expense.print', printExpenseReport);
  printCustomerStatement = protectAction('customer.print', printCustomerStatement);
  printSupplierStatement = protectAction('supplier.print', printSupplierStatement);
  printMistriStatement = protectAction('mistri.print', printMistriStatement);
  printCurrentReport = protectAction('reports.print', printCurrentReport);
  exportReportPdf = protectAction('reports.export', exportReportPdf);
  exportReportExcel = protectAction('reports.export', exportReportExcel);
  printProductBarcode = protectAction('stock.print', printProductBarcode);
  printStockReport = protectAction('stock.print', printStockReport);
  exportStockExcel = protectAction('stock.export', exportStockExcel);
}catch(e){ console.warn('Permission wrappers skipped:', e); }



// Bank Management module: account profiles with paged debit/credit ledger.
let bankStatementTransactions = [];
const bankStatementPager = { accountId:'', page:0, limit:20, hasMore:true, loading:false, filters:{search:'',paymentMethod:'',chequeStatus:''} };

async function loadBankSummary(){
  try{
    const params=currentPagedParams('banks'); const q=new URLSearchParams();
    Object.entries(params).forEach(([key,value])=>{ if(value) q.set(key,value); });
    state.bankSummary=(await bankApi(`summary?${q.toString()}`))?.data||null;
  }catch(e){ state.bankSummary=null; }
  renderBankSummary();
}

function renderBankSummary(){
  const box=qs('#bankSummaryCards'); if(!box) return;
  const x=state.bankSummary||{};
  box.innerHTML=`
    <div class="bank-summary-card blue"><div><span>Total Accounts</span><i class="bi bi-bank"></i></div><strong>${n(x.totalAccounts)}</strong><p>${n(x.activeAccounts)} active accounts</p></div>
    <div class="bank-summary-card green"><div><span>Total Credit</span><i class="bi bi-arrow-down-left-circle"></i></div><strong>${money(x.totalCredit)}</strong><p>Cleared money received</p></div>
    <div class="bank-summary-card danger"><div><span>Total Debit</span><i class="bi bi-arrow-up-right-circle"></i></div><strong>${money(x.totalDebit)}</strong><p>Cleared money paid</p></div>
    <div class="bank-summary-card purple"><div><span>Current Balance</span><i class="bi bi-wallet2"></i></div><strong>${money(x.currentBalance)}</strong><p>Combined bank balance</p></div>
    <div class="bank-summary-card amber"><div><span>Transactions</span><i class="bi bi-arrow-left-right"></i></div><strong>${n(x.transactionCount)}</strong><p>All bank entries</p></div>
    <div class="bank-summary-card cyan"><div><span>NPSB</span><i class="bi bi-lightning-charge"></i></div><strong>${n(x.npsbTransactionCount)}</strong><p>NPSB transfers</p></div>
    <div class="bank-summary-card orange"><div><span>Pending Cheques</span><i class="bi bi-card-text"></i></div><strong>${n(x.pendingChequeCount)}</strong><p>${n(x.clearedChequeCount)} cleared cheques</p></div>`;
}

function bankActionButtons(account){
  const id=escapeHtml(idOf(account));
  return `<div class="card-actions">
    ${hasPerm('bank.create')?`<button class="btn btn-sm btn-success" onclick="showBankTransactionForm('${id}','Credit')"><i class="bi bi-plus-circle"></i> Credit</button><button class="btn btn-sm btn-danger" onclick="showBankTransactionForm('${id}','Debit')"><i class="bi bi-dash-circle"></i> Debit</button><button class="btn btn-sm btn-outline-info" onclick="showBankTransactionForm('${id}','Credit','','NPSB')"><i class="bi bi-lightning-charge"></i> NPSB</button><button class="btn btn-sm btn-outline-warning" onclick="showBankTransactionForm('${id}','Credit','','Cheque')"><i class="bi bi-card-text"></i> Cheque</button>`:''}
    <button class="btn btn-sm btn-outline-dark" onclick="showBankStatement('${id}')"><i class="bi bi-journal-text"></i> Statement</button>
    ${hasPerm('bank.edit')?`<button class="btn btn-sm btn-outline-primary" onclick="showBankAccountForm('${id}')"><i class="bi bi-pencil"></i> Edit</button>`:''}
    ${hasPerm('bank.delete')?`<button class="btn btn-sm btn-outline-danger" onclick="deleteBankAccount('${id}')"><i class="bi bi-trash"></i></button>`:''}
  </div>`;
}

function renderBankManagement(){
  renderBankSummary();
  const list=qs('#bankAccountsList'); if(!list) return;
  const rows=state.bankAccounts||[];
  list.innerHTML=rows.length?rows.map(account=>{
    const status=String(account.status||'Active');
    return `<article class="bank-account-card">
      <div class="bank-account-head"><div class="bank-account-icon"><i class="bi bi-bank2"></i></div><div><h3>${escapeHtml(account.bankName)}</h3><p>${escapeHtml(account.accountName)} · ${escapeHtml(account.accountType||'Current')}</p></div><span class="status-badge ${status==='Active'?'paid':'muted'}">${escapeHtml(status)}</span></div>
      <div class="bank-account-number"><span>Account Number</span><strong>${escapeHtml(account.accountNumber)}</strong></div>
      <div class="bank-account-meta"><span><i class="bi bi-geo-alt"></i>${escapeHtml(account.branch||'No branch')}</span><span><i class="bi bi-diagram-3"></i>${escapeHtml(account.routingNumber||'No routing')}</span></div>
      <div class="bank-money-grid"><div class="credit"><span>Credit</span><strong>${money(account.totalCredit)}</strong></div><div class="debit"><span>Debit</span><strong>${money(account.totalDebit)}</strong></div><div class="balance"><span>Balance</span><strong>${money(account.currentBalance)}</strong></div><div><span>Entries</span><strong>${n(account.transactionCount)}</strong></div></div>
      <div class="bank-channel-stats"><span><i class="bi bi-lightning-charge"></i> NPSB: <strong>${n(account.npsbTransactionCount)}</strong></span><span><i class="bi bi-card-text"></i> Cheques: <strong>${n(account.chequeTransactionCount)}</strong></span><span class="pending"><i class="bi bi-hourglass-split"></i> Pending: <strong>${n(account.pendingChequeCount)}</strong></span></div>
      ${bankActionButtons(account)}
    </article>`;
  }).join(''):'<div class="empty-state bank-empty-state"><i class="bi bi-bank"></i><h3>No bank accounts found</h3><p>Add your first bank account profile.</p></div>';
  renderPagedLoadState('banks');
}

async function initBankManagement(){
  bindPagedInfiniteScroll();
  await Promise.all([loadNextPagedList('banks',true),loadBankSummary()]);
  qs('#newBankAccountBtn')?.addEventListener('click',()=>showBankAccountForm());
  qs('#refreshBanksBtn')?.addEventListener('click',()=>Promise.all([loadNextPagedList('banks',true),loadBankSummary()]));
  qs('#bankSearch')?.addEventListener('input',()=>{ debouncePagedReload('banks'); clearTimeout(getPagedState('banks').summaryTimer); getPagedState('banks').summaryTimer=setTimeout(loadBankSummary,360); });
  qs('#bankStatusFilter')?.addEventListener('change',()=>Promise.all([loadNextPagedList('banks',true),loadBankSummary()]));
  qs('#resetBankFilterBtn')?.addEventListener('click',()=>{ if(qs('#bankSearch'))qs('#bankSearch').value=''; if(qs('#bankStatusFilter'))qs('#bankStatusFilter').value=''; Promise.all([loadNextPagedList('banks',true),loadBankSummary()]); });
}

function showBankAccountForm(accountId=''){
  const account=state.bankAccounts.find(x=>idOf(x)===accountId)||null;
  const editing=!!account;
  openModal(editing?'Edit Bank Account':'Add Bank Account',`<form id="bankAccountForm">
    <div class="form-section"><h4><i class="bi bi-bank"></i> Account Profile</h4><div class="row g-3">
      <div class="col-md-4"><label class="form-label">Bank Name *</label><input class="form-control" name="bankName" value="${escapeHtml(account?.bankName||'')}" required></div>
      <div class="col-md-4"><label class="form-label">Account Name *</label><input class="form-control" name="accountName" value="${escapeHtml(account?.accountName||'')}" required></div>
      <div class="col-md-4"><label class="form-label">Account Number *</label><input class="form-control" name="accountNumber" value="${escapeHtml(account?.accountNumber||'')}" required></div>
      <div class="col-md-4"><label class="form-label">Branch</label><input class="form-control" name="branch" value="${escapeHtml(account?.branch||'')}"></div>
      <div class="col-md-4"><label class="form-label">Account Type</label><select class="form-select" name="accountType">${['Current','Savings','Loan','Other'].map(v=>`<option ${account?.accountType===v?'selected':''}>${v}</option>`).join('')}</select></div>
      <div class="col-md-4"><label class="form-label">Opening Balance</label><input class="form-control" type="number" step="0.01" name="openingBalance" value="${n(account?.openingBalance)}"></div>
      <div class="col-md-4"><label class="form-label">Routing Number</label><input class="form-control" name="routingNumber" value="${escapeHtml(account?.routingNumber||'')}"></div>
      <div class="col-md-4"><label class="form-label">SWIFT Code</label><input class="form-control" name="swiftCode" value="${escapeHtml(account?.swiftCode||'')}"></div>
      <div class="col-md-4"><label class="form-label">Status</label><select class="form-select" name="status"><option ${account?.status!=='Inactive'?'selected':''}>Active</option><option ${account?.status==='Inactive'?'selected':''}>Inactive</option></select></div>
      <div class="col-12"><label class="form-label">Note</label><textarea class="form-control" name="note" rows="3">${escapeHtml(account?.note||'')}</textarea></div>
    </div></div>
    <div class="d-flex justify-content-end gap-2"><button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" type="submit"><i class="bi bi-check2-circle"></i> ${editing?'Update':'Save'} Account</button></div>
  </form>`,{onShow:(content)=>{
    qs('#bankAccountForm',content).onsubmit=async e=>{
      e.preventDefault(); const fd=new FormData(e.target);
      const body={bankName:fd.get('bankName'),accountName:fd.get('accountName'),accountNumber:fd.get('accountNumber'),branch:fd.get('branch'),accountType:fd.get('accountType'),openingBalance:n(fd.get('openingBalance')),routingNumber:fd.get('routingNumber'),swiftCode:fd.get('swiftCode'),status:fd.get('status'),note:fd.get('note')};
      try{ await bankApi(editing?`${accountId}`:'',{method:editing?'PUT':'POST',body:JSON.stringify(body)}); closeModal(); toast(`Bank account ${editing?'updated':'saved'} successfully`); await Promise.all([loadNextPagedList('banks',true),loadBankSummary()]); }catch(err){ toast(err.message,'error'); }
    };
  }});
}

function showBankTransactionForm(accountId,type='Credit',transactionId='',defaultMethod='Bank'){
  const account=state.bankAccounts.find(x=>idOf(x)===accountId)||null;
  const tx=bankStatementTransactions.find(x=>idOf(x)===transactionId)||null;
  const editing=!!tx; const selectedType=tx?.type||type; const selectedMethod=tx?.paymentMethod||defaultMethod||'Bank';
  const chequeStatus=tx?.chequeStatus||'Pending';
  openModal(editing?'Edit Bank Transaction':`Add ${selectedMethod==='Bank'?selectedType:selectedMethod}`,`<form id="bankTransactionForm">
    <div class="bank-transaction-account"><i class="bi bi-bank"></i><div><span>Bank Account</span><strong>${escapeHtml(account?.bankName||'Bank Account')} · ${escapeHtml(account?.accountNumber||'')}</strong><small>Current balance: ${money(account?.currentBalance)}</small></div></div>
    <div class="form-section"><h4>Transaction Details</h4><div class="row g-3">
      <div class="col-md-4"><label class="form-label">Type *</label><select class="form-select" name="type"><option ${selectedType==='Credit'?'selected':''}>Credit</option><option ${selectedType==='Debit'?'selected':''}>Debit</option></select></div>
      <div class="col-md-4"><label class="form-label">Method *</label><select class="form-select" name="paymentMethod"><option value="Bank" ${selectedMethod==='Bank'?'selected':''}>Bank Transfer</option><option value="NPSB" ${selectedMethod==='NPSB'?'selected':''}>NPSB</option><option value="Cheque" ${selectedMethod==='Cheque'?'selected':''}>Cheque</option></select></div>
      <div class="col-md-4"><label class="form-label">Amount *</label><input class="form-control" type="number" min="0.01" step="0.01" name="amount" value="${tx?n(tx.amount):''}" required></div>
      <div class="col-md-4"><label class="form-label">Transaction Date *</label><input class="form-control" type="date" name="date" value="${tx?dashboardDateKey(tx.date):dashboardDateKey(new Date())}" required></div>
      <div class="col-md-8"><label class="form-label">Description *</label><input class="form-control" name="description" value="${escapeHtml(tx?.description||'')}" placeholder="Deposit, payment, transfer purpose..." required></div>
      <div class="col-md-4" data-common-reference><label class="form-label" id="bankReferenceLabel">Reference No.</label><input class="form-control" name="referenceNo" value="${escapeHtml(tx?.referenceNo||'')}"></div>

      <div class="col-12 bank-method-fields" data-method-fields="NPSB"><div class="bank-method-panel npsb"><h5><i class="bi bi-lightning-charge"></i> NPSB Transfer Information</h5><div class="row g-3">
        <div class="col-md-4"><label class="form-label">Other Bank Name</label><input class="form-control" name="counterpartyBank" value="${escapeHtml(tx?.counterpartyBank||'')}"></div>
        <div class="col-md-4"><label class="form-label">Account Name</label><input class="form-control" name="counterpartyAccountName" value="${escapeHtml(tx?.counterpartyAccountName||'')}"></div>
        <div class="col-md-4"><label class="form-label">Account Number</label><input class="form-control" name="counterpartyAccountNumber" value="${escapeHtml(tx?.counterpartyAccountNumber||'')}"></div>
      </div></div></div>

      <div class="col-12 bank-method-fields" data-method-fields="Cheque"><div class="bank-method-panel cheque"><h5><i class="bi bi-card-text"></i> Cheque Information</h5><div class="row g-3">
        <div class="col-md-4"><label class="form-label">Cheque Number *</label><input class="form-control" name="chequeNumber" value="${escapeHtml(tx?.chequeNumber||'')}"></div>
        <div class="col-md-4"><label class="form-label">Cheque Bank *</label><input class="form-control" name="chequeBank" value="${escapeHtml(tx?.counterpartyBank||'')}"></div>
        <div class="col-md-4"><label class="form-label">Cheque Date *</label><input class="form-control" type="date" name="chequeDate" value="${tx?.chequeDate?dashboardDateKey(tx.chequeDate):dashboardDateKey(new Date())}"></div>
        <div class="col-md-4"><label class="form-label">Cheque Status *</label><select class="form-select" name="chequeStatus">${['Pending','Cleared','Bounced','Cancelled'].map(v=>`<option ${chequeStatus===v?'selected':''}>${v}</option>`).join('')}</select></div>
        <div class="col-md-4" data-cleared-date><label class="form-label">Cleared Date</label><input class="form-control" type="date" name="clearedDate" value="${tx?.clearedDate?dashboardDateKey(tx.clearedDate):dashboardDateKey(new Date())}"></div>
        <div class="col-md-4"><label class="form-label">Party / Account Name</label><input class="form-control" name="chequeAccountName" value="${escapeHtml(tx?.counterpartyAccountName||'')}"></div>
      </div><div class="bank-cheque-note"><i class="bi bi-info-circle"></i> Pending, bounced or cancelled cheques are recorded but not included in the bank balance. Only cleared cheques affect credit/debit totals.</div></div></div>

      <div class="col-12"><label class="form-label">Note</label><textarea class="form-control" name="note" rows="3">${escapeHtml(tx?.note||'')}</textarea></div>
    </div></div>
    <div class="d-flex justify-content-end gap-2"><button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button><button class="btn ${selectedType==='Debit'?'btn-danger':'btn-success'}" type="submit"><i class="bi bi-check2-circle"></i> Save Transaction</button></div>
  </form>`,{onShow:(content)=>{
    const form=qs('#bankTransactionForm',content);
    const updateMethodFields=()=>{
      const method=form.paymentMethod.value;
      qsa('[data-method-fields]',content).forEach(el=>el.classList.toggle('d-none',el.dataset.methodFields!==method));
      const referenceLabel=qs('#bankReferenceLabel',content);
      if(referenceLabel) referenceLabel.textContent=method==='NPSB'?'NPSB Transaction / Reference ID *':'Reference No.';
      const referenceInput=form.referenceNo;
      if(referenceInput) referenceInput.required=method==='NPSB';
      const chequeRequired=method==='Cheque';
      ['chequeNumber','chequeBank','chequeDate','chequeStatus'].forEach(name=>{ if(form[name]) form[name].required=chequeRequired; });
      const isCleared=chequeRequired && form.chequeStatus?.value==='Cleared';
      qs('[data-cleared-date]',content)?.classList.toggle('d-none',!isCleared);
      if(form.clearedDate) form.clearedDate.required=isCleared;
    };
    form.paymentMethod.addEventListener('change',updateMethodFields);
    form.chequeStatus?.addEventListener('change',updateMethodFields);
    form.type.addEventListener('change',e=>{ const btn=qs('button[type="submit"]',content); btn.className=`btn ${e.target.value==='Debit'?'btn-danger':'btn-success'}`; });
    updateMethodFields();
    form.onsubmit=async e=>{
      e.preventDefault(); const fd=new FormData(e.target); const method=fd.get('paymentMethod');
      const body={
        type:fd.get('type'), amount:n(fd.get('amount')), date:fd.get('date'), description:fd.get('description'),
        paymentMethod:method, referenceNo:fd.get('referenceNo'), note:fd.get('note'),
        counterpartyBank:method==='Cheque'?fd.get('chequeBank'):fd.get('counterpartyBank'),
        counterpartyAccountName:method==='Cheque'?fd.get('chequeAccountName'):fd.get('counterpartyAccountName'),
        counterpartyAccountNumber:method==='NPSB'?fd.get('counterpartyAccountNumber'):'',
        chequeNumber:method==='Cheque'?fd.get('chequeNumber'):'', chequeDate:method==='Cheque'?fd.get('chequeDate'):'',
        chequeStatus:method==='Cheque'?fd.get('chequeStatus'):'Pending', clearedDate:method==='Cheque'&&fd.get('chequeStatus')==='Cleared'?fd.get('clearedDate'):''
      };
      try{ await bankApi(editing?`${accountId}/transactions/${transactionId}`:`${accountId}/transactions`,{method:editing?'PUT':'POST',body:JSON.stringify(body)}); closeModal(); toast(`${method} transaction saved successfully`); await Promise.all([loadNextPagedList('banks',true),loadBankSummary()]); }catch(err){ toast(err.message,'error'); }
    };
  }});
}

function bankMethodName(tx){ return ['NPSB','Cheque'].includes(tx?.paymentMethod)?tx.paymentMethod:'Bank'; }
function bankChequeStatusClass(status){ return status==='Cleared'?'paid':status==='Pending'?'warning':status==='Bounced'?'danger':'muted'; }
function bankTransactionReferenceHtml(tx){
  const method=bankMethodName(tx);
  if(method==='NPSB') return `<strong>${escapeHtml(tx.referenceNo||'-')}</strong>${tx.counterpartyBank?`<small class="d-block text-muted">${escapeHtml(tx.counterpartyBank)}${tx.counterpartyAccountNumber?` · ${escapeHtml(tx.counterpartyAccountNumber)}`:''}</small>`:''}`;
  if(method==='Cheque') return `<strong>${escapeHtml(tx.chequeNumber||'-')}</strong><small class="d-block text-muted">${escapeHtml(tx.counterpartyBank||'')}${tx.chequeDate?` · ${formatDate(tx.chequeDate)}`:''}</small>`;
  return escapeHtml(tx.referenceNo||'-');
}

async function showBankStatement(accountId){
  let account=state.bankAccounts.find(x=>idOf(x)===accountId);
  if(!account){ try{ account=(await bankApi(`${accountId}`))?.data; }catch(err){ return toast(err.message,'error'); } }
  openModal('Bank Account Statement',`<div class="bank-statement-profile">
    <div><span>Bank</span><strong>${escapeHtml(account.bankName)}</strong><small>${escapeHtml(account.accountName)} · ${escapeHtml(account.accountNumber)}</small></div>
    <div><span>Total Credit</span><strong class="text-success">${money(account.totalCredit)}</strong></div><div><span>Total Debit</span><strong class="text-danger">${money(account.totalDebit)}</strong></div><div><span>Current Balance</span><strong class="text-primary">${money(account.currentBalance)}</strong></div>
  </div>
  <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 my-3"><div><strong>${n(account.transactionCount)} Transactions</strong><div class="text-muted small">${n(account.npsbTransactionCount)} NPSB · ${n(account.chequeTransactionCount)} cheques · ${n(account.pendingChequeCount)} pending</div></div><div class="d-flex gap-2 flex-wrap">${hasPerm('bank.create')?`<button class="btn btn-success btn-sm" onclick="showBankTransactionForm('${escapeHtml(accountId)}','Credit')">Add Credit</button><button class="btn btn-danger btn-sm" onclick="showBankTransactionForm('${escapeHtml(accountId)}','Debit')">Add Debit</button><button class="btn btn-info btn-sm" onclick="showBankTransactionForm('${escapeHtml(accountId)}','Credit','','NPSB')"><i class="bi bi-lightning-charge"></i> NPSB</button><button class="btn btn-warning btn-sm" onclick="showBankTransactionForm('${escapeHtml(accountId)}','Credit','','Cheque')"><i class="bi bi-card-text"></i> Cheque</button>`:''}${hasPerm('bank.print')?`<button class="btn btn-dark btn-sm" onclick="printBankStatement('${escapeHtml(accountId)}')"><i class="bi bi-printer"></i> Print</button>`:''}</div></div>
  <div class="bank-statement-filters row g-2 mb-3"><div class="col-md-5"><div class="search-bar-wrap mb-0"><i class="bi bi-search"></i><input id="bankStatementSearch" type="search" placeholder="Reference, cheque no., bank or description..."></div></div><div class="col-md-3"><select class="form-select" id="bankStatementMethod"><option value="">All Methods</option><option value="Bank">Bank Transfer</option><option value="NPSB">NPSB</option><option value="Cheque">Cheque</option></select></div><div class="col-md-3"><select class="form-select" id="bankStatementChequeStatus"><option value="">All Cheque Status</option><option>Pending</option><option>Cleared</option><option>Bounced</option><option>Cancelled</option></select></div><div class="col-md-1 d-grid"><button class="btn btn-outline-secondary" id="resetBankStatementFilters" title="Reset"><i class="bi bi-x-lg"></i></button></div></div>
  <div class="table-responsive bank-statement-table-wrap"><table class="table app-table"><thead><tr><th>Date</th><th>Type</th><th>Method</th><th>Description</th><th>Reference / Details</th><th>Status</th><th>Credit</th><th>Debit</th><th>Action</th></tr></thead><tbody id="bankStatementBody"><tr><td colspan="9" class="text-center py-4">Loading transactions...</td></tr></tbody></table></div><div id="bankStatementLoadState" class="infinite-load-state"></div>`,{onShow:(content)=>{
    bankStatementPager.filters={search:'',paymentMethod:'',chequeStatus:''};
    const reload=()=>loadBankStatementPage(accountId,true);
    let searchTimer;
    qs('#bankStatementSearch',content)?.addEventListener('input',e=>{ bankStatementPager.filters.search=e.target.value.trim(); clearTimeout(searchTimer); searchTimer=setTimeout(reload,350); });
    qs('#bankStatementMethod',content)?.addEventListener('change',e=>{ bankStatementPager.filters.paymentMethod=e.target.value; const status=qs('#bankStatementChequeStatus',content); if(status){ const chequeOnly=e.target.value && e.target.value!=='Cheque'; status.disabled=chequeOnly; if(chequeOnly){ status.value=''; bankStatementPager.filters.chequeStatus=''; } } reload(); });
    qs('#bankStatementChequeStatus',content)?.addEventListener('change',e=>{ bankStatementPager.filters.chequeStatus=e.target.value; reload(); });
    qs('#resetBankStatementFilters',content)?.addEventListener('click',()=>{ const search=qs('#bankStatementSearch',content); const method=qs('#bankStatementMethod',content); const status=qs('#bankStatementChequeStatus',content); if(search)search.value=''; if(method)method.value=''; if(status){status.value='';status.disabled=false;} bankStatementPager.filters={search:'',paymentMethod:'',chequeStatus:''}; reload(); });
    loadBankStatementPage(accountId,true);
  }});
}

function renderBankStatementRows(){
  const body=qs('#bankStatementBody'); if(!body) return;
  body.innerHTML=bankStatementTransactions.length?bankStatementTransactions.map(tx=>{
    const method=bankMethodName(tx); const isPendingCheque=method==='Cheque'&&tx.chequeStatus!=='Cleared';
    const statusHtml=method==='Cheque'?`<span class="status-badge ${bankChequeStatusClass(tx.chequeStatus)}">${escapeHtml(tx.chequeStatus||'Pending')}</span>`:'<span class="status-badge paid">Completed</span>';
    return `<tr><td>${formatDate(tx.date)}</td><td><span class="status-badge ${tx.type==='Credit'?'paid':'due'}">${escapeHtml(tx.type)}</span></td><td><span class="bank-method-badge ${method.toLowerCase()}">${escapeHtml(method)}</span></td><td><strong>${escapeHtml(tx.description)}</strong>${tx.note?`<small class="d-block text-muted">${escapeHtml(tx.note)}</small>`:''}</td><td>${bankTransactionReferenceHtml(tx)}</td><td>${statusHtml}</td><td class="text-success fw-bold">${tx.type==='Credit'?`${money(tx.amount)}${isPendingCheque?'<small class="d-block text-muted">Not posted</small>':''}`:'-'}</td><td class="text-danger fw-bold">${tx.type==='Debit'?`${money(tx.amount)}${isPendingCheque?'<small class="d-block text-muted">Not posted</small>':''}`:'-'}</td><td><div class="stock-action-group">${hasPerm('bank.edit')?`<button class="btn btn-sm btn-outline-primary" onclick="showBankTransactionForm('${escapeHtml(bankStatementPager.accountId)}','${escapeHtml(tx.type)}','${escapeHtml(idOf(tx))}')"><i class="bi bi-pencil"></i></button>`:''}${hasPerm('bank.delete')?`<button class="btn btn-sm btn-outline-danger" onclick="deleteBankTransaction('${escapeHtml(bankStatementPager.accountId)}','${escapeHtml(idOf(tx))}')"><i class="bi bi-trash"></i></button>`:''}</div></td></tr>`;
  }).join(''):'<tr><td colspan="9" class="text-center text-muted py-4">No bank, NPSB or cheque transaction found.</td></tr>';
  const box=qs('#bankStatementLoadState'); if(!box) return;
  if(bankStatementPager.loading) box.innerHTML='<span class="spinner-border spinner-border-sm me-2"></span>Loading 20 transactions...';
  else if(bankStatementPager.hasMore) box.innerHTML=`<button class="btn btn-sm btn-outline-primary" onclick="loadBankStatementPage('${escapeHtml(bankStatementPager.accountId)}')"><i class="bi bi-arrow-down-circle"></i> Load next 20</button>`;
  else box.innerHTML=bankStatementTransactions.length?'<span><i class="bi bi-check2-circle"></i> All transactions loaded</span>':'';
}

async function loadBankStatementPage(accountId,reset=false){
  if(bankStatementPager.loading || (!reset&&!bankStatementPager.hasMore)) return;
  if(reset||bankStatementPager.accountId!==accountId){ bankStatementPager.accountId=accountId; bankStatementPager.page=0; bankStatementPager.hasMore=true; bankStatementTransactions=[]; }
  bankStatementPager.loading=true; renderBankStatementRows();
  try{
    const next=bankStatementPager.page+1; const params=new URLSearchParams({page:String(next),limit:String(bankStatementPager.limit)});
    const filters=bankStatementPager.filters||{}; Object.entries(filters).forEach(([key,value])=>{ if(value) params.set(key,value); });
    const response=await bankApi(`${accountId}/transactions?${params.toString()}`); const parsed=parsePagedResponse(response); bankStatementTransactions=next===1?parsed.data:appendUniqueRecords(bankStatementTransactions,parsed.data); bankStatementPager.page=next; bankStatementPager.hasMore=response?.hasMore!==undefined?Boolean(response.hasMore):parsed.data.length===bankStatementPager.limit;
  }
  catch(err){ toast(err.message,'error'); }
  finally{ bankStatementPager.loading=false; renderBankStatementRows(); }
}

async function deleteBankTransaction(accountId,transactionId){
  if(!confirm('Delete this bank transaction? Balance totals will be recalculated.')) return;
  try{ await bankApi(`${accountId}/transactions/${transactionId}`,{method:'DELETE'}); toast('Bank transaction deleted'); await Promise.all([loadNextPagedList('banks',true),loadBankSummary()]); await showBankStatement(accountId); }catch(err){ toast(err.message,'error'); }
}

async function deleteBankAccount(accountId){
  if(!confirm('Delete this bank account profile?')) return;
  try{ await bankApi(`${accountId}`,{method:'DELETE'}); toast('Bank account deleted'); await Promise.all([loadNextPagedList('banks',true),loadBankSummary()]); }catch(err){ toast(err.message,'error'); }
}

async function printBankStatement(accountId){
  try{
    const response=await bankApi(`${accountId}/transactions`); const account=response.account||state.bankAccounts.find(x=>idOf(x)===accountId)||{}; const rows=unwrapResponse(response)||[];
    const html=`<!doctype html><html><head><title>Bank Statement</title>${standardPrintStyle()}</head><body><div class="print-page">${printCopyHeader('Bank Account Statement',recordBarcode('BANK',account),'Account Barcode')}<div class="doc-info"><div><span>Bank</span><strong>${escapeHtml(account.bankName||'')}</strong></div><div><span>Account Name</span><strong>${escapeHtml(account.accountName||'')}</strong></div><div><span>Account Number</span><strong>${escapeHtml(account.accountNumber||'')}</strong></div><div><span>Opening Balance</span><strong>${money(account.openingBalance)}</strong></div><div><span>Total Credit</span><strong>${money(account.totalCredit)}</strong></div><div><span>Total Debit</span><strong>${money(account.totalDebit)}</strong></div></div><table class="table"><thead><tr><th>Date</th><th>Type</th><th>Method</th><th>Description</th><th>Reference / Details</th><th>Status</th><th>Credit</th><th>Debit</th></tr></thead><tbody>${rows.map(tx=>{ const method=bankMethodName(tx); const ref=method==='Cheque'?`${tx.chequeNumber||'-'} / ${tx.counterpartyBank||''}`:method==='NPSB'?`${tx.referenceNo||'-'} / ${tx.counterpartyBank||''}`:(tx.referenceNo||'-'); const status=method==='Cheque'?(tx.chequeStatus||'Pending'):'Completed'; return `<tr><td>${formatDate(tx.date)}</td><td>${escapeHtml(tx.type)}</td><td>${escapeHtml(method)}</td><td>${escapeHtml(tx.description)}</td><td>${escapeHtml(ref)}</td><td>${escapeHtml(status)}</td><td>${tx.type==='Credit'?money(tx.amount):'-'}</td><td>${tx.type==='Debit'?money(tx.amount):'-'}</td></tr>`; }).join('')||'<tr><td colspan="8">No transactions</td></tr>'}</tbody></table><div class="sum"><strong>Transactions: ${n(account.transactionCount)}</strong><strong>NPSB: ${n(account.npsbTransactionCount)}</strong><strong>Cheques: ${n(account.chequeTransactionCount)} (${n(account.pendingChequeCount)} pending)</strong><strong>Total Credit: ${money(account.totalCredit)}</strong><strong>Total Debit: ${money(account.totalDebit)}</strong><h3>Current Balance: ${money(account.currentBalance)}</h3></div></div><script>window.onload=()=>window.print()<\/script></body></html>`;
    const w=window.open('','_blank'); if(!w) throw new Error('Popup blocked'); w.document.write(html); w.document.close();
  }catch(err){ toast(err.message,'error'); }
}

async function initSalesReturns(){
  await loadSalesReturns();
  const search = qs('#returnSearch');
  if(search) search.oninput = () => renderSalesReturns();
  const refreshBtn = qs('#refreshReturnsBtn');
  if(refreshBtn) refreshBtn.onclick = () => loadSalesReturns();
}

window.initBankManagement=initBankManagement; window.showBankAccountForm=showBankAccountForm; window.showBankTransactionForm=showBankTransactionForm; window.showBankStatement=showBankStatement; window.loadBankStatementPage=loadBankStatementPage; window.deleteBankTransaction=deleteBankTransaction; window.deleteBankAccount=deleteBankAccount; window.printBankStatement=printBankStatement; window.loadNextPagedList=loadNextPagedList; window.loadNextReportPage=loadNextReportPage; window.goInvoiceList=goInvoiceList; window.showCustomerProfile=showCustomerProfile; window.showCustomerForm=showCustomerForm; window.showInvoiceForm=showInvoiceForm; window.showReceivePayment=showReceivePayment; window.showCustomerStatement=showCustomerStatement; window.printCustomerStatement=printCustomerStatement; window.deleteRecord=deleteRecord; window.showSupplierProfile=showSupplierProfile; window.showSupplierForm=showSupplierForm; window.showPurchaseForm=showPurchaseForm; window.showSupplierPayment=showSupplierPayment; window.showSupplierStatement=showSupplierStatement; window.printSupplierStatement=printSupplierStatement; window.printMistriStatement=printMistriStatement; window.initReports=initReports; window.generateReport=generateReport; window.printCurrentReport=printCurrentReport; window.exportReportPdf=exportReportPdf; window.exportReportExcel=exportReportExcel; window.showExpenseForm=showExpenseForm; window.showExpenseView=showExpenseView; window.deleteExpense=deleteExpense; window.printExpenseReport=printExpenseReport; window.showProductForm=showProductForm; window.showProductView=showProductView; window.showStockAdjustForm=showStockAdjustForm; window.showStockMovements=showStockMovements; window.printProductBarcode=printProductBarcode; window.deleteProduct=deleteProduct; window.printStockReport=printStockReport; window.exportStockExcel=exportStockExcel; window.showMistriForm=showMistriForm; window.showMistriProfile=showMistriProfile; window.showMistriLoginUser=showMistriLoginUser; window.showMistriRewardForm=showMistriRewardForm; window.deleteMistriReward=deleteMistriReward; window.printInvoice=printInvoice; window.printPurchase=printPurchase; window.showSettingUserForm=showSettingUserForm; window.deleteSettingUser=deleteSettingUser; window.showRoleForm=showRoleForm; window.deleteRole=deleteRole; window.showEventView=showEventView; window.showEventForm=showEventForm; window.showEventMembersForm=showEventMembersForm; window.showEventPrintPanel=showEventPrintPanel; window.printEventInvitation=printEventInvitation; window.printEventFoodToken=printEventFoodToken; window.deleteEvent=deleteEvent; window.markEventCompleted=markEventCompleted; window.openReturnModal=openReturnModal; window.loadSalesReturns=loadSalesReturns; window.renderSalesReturns=renderSalesReturns; window.showReturnDetails=showReturnDetails; window.printReturnVoucher=printReturnVoucher; window.cancelSalesReturn=cancelSalesReturn; window.initSalesReturns=initSalesReturns;

document.addEventListener('DOMContentLoaded', async () => {
  if(page==='login') return initLogin();
  if(!authGuard()) return;
  initLayout();
  if(window.__permissionBlocked) return;
  if(page==='dashboard') await initDashboard();
  if(page==='customers') await initCustomers();
  if(page==='invoices') await initInvoices();
  if(page==='sales-returns') await initSalesReturns();
  if(page==='suppliers') await initSuppliers();
  if(page==='purchases') await initPurchases();
  if(page==='expenses') await initExpenses();
  if(page==='bank-management') await initBankManagement();
  if(page==='stock') await initStock();
  if(page==='reports') await initReports();
  if(page==='mistris') await initMistris();
  if(page==='mistri-dashboard') await initMistriDashboard();
  if(page==='settings') initSettings();
  if(page==='events') initEvents();
});


function renderLoanReportFilters(){ const isLoan=activeReportType==='loans'; ['#reportCustomerFilter','#reportSupplierFilter','#reportCategoryFilter','#reportPaymentFilter','#reportStatusFilter','#reportProductFilter'].forEach(sel=>{const holder=qs(sel)?.closest('[class*="col-"]');if(holder)holder.hidden=isLoan;}); let box=qs('#loanReportFilters'); if(!box){ box=document.createElement('div'); box.id='loanReportFilters'; box.className='d-flex gap-2 flex-wrap mb-3'; qs('#reportTypeGrid')?.insertAdjacentElement('afterend',box); } box.style.display=activeReportType==='loans'?'flex':'none'; if(box.children.length)return; box.innerHTML='<select class="form-select w-auto" id="loanReportType"><option value="">All Loan Types</option><option>GIVEN</option><option>TAKEN</option></select><select class="form-select w-auto" id="loanReportPartyType"><option value="">All Party Types</option>'+['CUSTOMER','SUPPLIER','MISTRI','EMPLOYEE','OTHER'].map(v=>'<option>'+v+'</option>').join('')+'</select><select class="form-select w-auto" id="loanReportStatus"><option value="">All Loan Statuses</option>'+['Active','Partially Paid','Paid','Overdue','Cancelled'].map(v=>'<option>'+v+'</option>').join('')+'</select>'; box.querySelectorAll('select').forEach(el=>el.addEventListener('change',generateReport)); }
