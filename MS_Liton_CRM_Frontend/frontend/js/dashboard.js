/* Dashboard-only presentation: one request, no collection downloads or local financial fallback. */
const businessDashboard = (() => {
  let bound=false, loading=false, charts={}, lastData=null;
  const el=id=>document.getElementById(id);
  const escape=value=>String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const amount=value=>'৳ '+Number(value).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2});
  const metric=(key,value,currency=true)=>`<strong data-metric="${key}" data-value="${value}">${currency?amount(value):Number(value).toLocaleString('en-BD')}</strong>`;
  const row=(label,key,value,currency=true)=>`<div class="dbi-row"><span>${label}</span>${metric(key,value,currency)}</div>`;
  const state=(section)=>`<div class="dbi-state${section?.state==='error'?' error':''}">${section?.state==='error'?'Unable to load data':section?.state==='forbidden'?'Access restricted':'Loading…'}</div>`;
  function list(target, section, fields) { el(target).innerHTML=section?.state==='ready'?fields.map(([label,key,currency=true])=>row(label,key,section.data[key],currency)).join(''):state(section); }
  function chart(key,section,series,labels,colors) {
    charts[key]?.destroy(); delete charts[key];
    const plot=el('dbi'+key+'Plot'),table=el('dbi'+key+'Table'); table.innerHTML='';
    if(section.state!=='ready'){plot.hidden=true;table.innerHTML=state(section);return;}
    if(!section.data.series.length){plot.hidden=true;table.innerHTML='<div class="dbi-state">No recorded activity in this period.</div>';return;}
    plot.hidden=false;
    if(typeof Chart==='undefined'){
      plot.hidden=true;table.innerHTML='<p class="dbi-note">Chart unavailable. Recorded values are shown below.</p><table><thead><tr><th>Date</th>'+labels.map(l=>'<th>'+l+'</th>').join('')+'</tr></thead><tbody>'+section.data.series.map(r=>'<tr><td>'+escape(r.date)+'</td>'+series.map(f=>'<td>'+amount(r[f])+'</td>').join('')+'</tr>').join('')+'</tbody></table>';return;
    }
    charts[key]=new Chart(el('dbi'+key+'Chart'),{type:'line',data:{labels:section.data.series.map(r=>r.date),datasets:series.map((f,i)=>({label:labels[i],data:section.data.series.map(r=>r[f]),borderColor:colors[i],backgroundColor:colors[i],borderWidth:2,pointRadius:section.data.series.length>35?0:2,tension:0.15,fill:false}))},options:{responsive:true,maintainAspectRatio:false,animation:false,interaction:{mode:'index',intersect:false},plugins:{legend:{position:'bottom',labels:{boxWidth:9,boxHeight:9,font:{size:10},usePointStyle:true}},tooltip:{callbacks:{label:ctx=>ctx.dataset.label+': '+amount(ctx.parsed.y)}}},scales:{x:{grid:{display:false},ticks:{maxTicksLimit:7,maxRotation:0,font:{size:10}}},y:{grid:{color:'#f1f5f9'},ticks:{font:{size:10},callback:v=>Number(v).toLocaleString('en-BD',{notation:'compact'})}}}}});
  }
  function render(data) {
    lastData=data;const s=data.sections;
    const kpis=[['Net Sales','sales','netSales','bi-receipt','Selected period'],['Purchases','purchases','purchases','bi-box-seam','Selected period'],['Expenses','expenses','expenses','bi-wallet2','Selected period'],['Net Profit','profit','netProfit','bi-graph-up','Operational approximation'],['Customer Due','customers','customerDue','bi-people','Current balance'],['Supplier Due','suppliers','supplierDue','bi-truck','Current balance']];
    el('dbiKpis').innerHTML=kpis.map(([label,section,key,icon,note])=>`<article class="dbi-kpi"><i class="bi ${icon}"></i><span class="dbi-kpi-label">${label}</span>${s[section].state==='ready'?metric(key,s[section].data[key]):state(s[section])}<small>${note}</small></article>`).join('');
    el('dbiSalesCard').hidden=s.sales.state==='forbidden';
    list('dbiSalesTotals',s.sales,[['Gross Sales','grossSales'],['Sales Returns','salesReturns'],['Net Sales','netSales']]);
    chart('Sales',s.sales,['grossSales','salesReturns','netSales'],['Gross Sales','Returns','Net Sales'],['#94a3b8','#d97706','#2563eb']);
    el('dbiCashCard').hidden=s.cash.state==='forbidden';chart('Cash',s.cash,['cashIn','cashOut'],['Cash In','Cash Out'],['#059669','#64748b']);
    el('dbiFinance').innerHTML='<div id="dbiFlow"></div><div class="dbi-section-label">Current financial accounts</div><div id="dbiBank"></div><div id="dbiMobile"></div><div class="dbi-section-label">Operational breakdown · selected period</div><div id="dbiBreakdown"></div>';
    list('dbiFlow',s.cash,[['Cash In','cashIn'],['Cash Out','cashOut'],['Cash Balance · net movement','cashBalance'],['Loan Cash In','loanCashIn'],['Loan Cash Out','loanCashOut']]);
    list('dbiBank',s.bank,[['Bank Balance','bankBalance']]);list('dbiMobile',s.mobile,[['Mobile Banking Balance','mobileBalance']]);
    el('dbiBreakdown').innerHTML=[['Net Sales','sales','netSales'],['Purchases','purchases','purchases'],['Expenses','expenses','expenses'],['Gross Profit','profit','grossProfit'],['Net Profit','profit','netProfit']].map(([label,section,key])=>s[section].state==='ready'?row(label,key,s[section].data[key]):`<div class="dbi-row"><span>${label}</span>${state(s[section])}</div>`).join('');
    for(const [card,target,section,fields] of [
      ['dbiLoanCard','dbiLoans','loans',[['Loan Given','principalGiven'],['Outstanding Receivable','outstandingReceivable'],['Loan Taken','principalTaken'],['Outstanding Payable','outstandingPayable'],['Overdue Loans','overdueLoans',false]]],
      ['dbiStockCard','dbiStock','stock',[['Total Products','totalProducts',false],['Available','available',false],['Low Stock','lowStock',false],['Out of Stock','outOfStock',false],['Inactive','inactive',false]]],
      ['dbiMistriCard','dbiMistri','mistri',[['Total Mistri','totalMistris',false],['Memo References','memoReferences',false],['Outstanding Rewards','mistriDue']]],
      ['dbiTokenCard','dbiTokens','tokens',[['Total Tokens','totalTokens',false],['Available','available',false],['Claimed','claimed',false],['Redeemed','redeemed',false],['Outstanding Reward','outstandingReward']]]
    ]){el(card).hidden=s[section].state==='forbidden';list(target,s[section],fields);}
    const alerts=[['customers','customerDue','Customer balances due','customers.html',true],['suppliers','supplierDue','Supplier balances due','suppliers.html',true],['stock','lowStock','Low stock products','stock.html',false],['stock','outOfStock','Out of stock products','stock.html',false],['loans','overdueLoans','Overdue loans','loans.html',false],['mistri','mistriDue','Unpaid memo rewards','mistris.html',true]];
    const errors=alerts.filter(([section])=>s[section].state==='error');
    const visible=alerts.filter(([section,key])=>s[section].state==='ready'&&s[section].data[key]>0);
    const available=alerts.some(([section])=>s[section].state==='ready');
    el('dbiAlertList').innerHTML=visible.map(([section,key,label,href,currency])=>`<a class="dbi-alert" href="${href}"><span>${label} ↗</span><strong>${currency?amount(s[section].data[key]):s[section].data[key]}</strong></a>`).join('')+(errors.length?'<div class="dbi-state error">Some alert sources could not load.</div>':'')+(!visible.length&&!errors.length?`<div class="dbi-state">${available?'No actionable alerts in accessible data.':'No accessible alert sources.'}</div>`:'');
    const icons={'Invoice':'bi-receipt','Purchase':'bi-box-seam','Sales return':'bi-arrow-return-left','Expense':'bi-wallet2','Loan movement':'bi-cash-coin','Reward token':'bi-award'};
    el('dbiActivity').innerHTML=s.activity.state==='ready'?(s.activity.data.rows.map(r=>`<a class="dbi-activity" href="${r.href}"><i class="bi ${icons[r.type]}"></i><div><strong>${escape(r.type)} · ${escape(r.description)}</strong><small>${escape(new Date(r.time).toLocaleString('en-GB',{timeZone:'Asia/Dhaka',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}))} · Dhaka</small></div><span>${r.amount==null?'':amount(r.amount)}</span></a>`).join('')||`<div class="dbi-state">${s.activity.data.sources?'No recorded activity in this period.':'No accessible activity sources.'}</div>`)+(s.activity.data.partial?'<div class="dbi-state error">Some activity sources could not load.</div>':''):state(s.activity);
    const error=Object.values(s).some(v=>v.state==='error')||s.activity.data?.partial;
    el('dbiStatus').classList.toggle('error',error);
    el('dbiStatus').textContent=(error?'Some sections could not load. ':'')+(data.period.from?`${data.period.from} – ${data.period.to}`:'All recorded dates')+' · Asia/Dhaka · Updated '+new Date(data.generatedAt).toLocaleTimeString('en-GB',{timeZone:'Asia/Dhaka',hour:'2-digit',minute:'2-digit'});
  }
  function loadingState(error=false) {
    const message=error?'Unable to load data':'Loading…';
    for(const key of Object.keys(charts)){charts[key].destroy();delete charts[key];}
    el('dbiKpis').innerHTML=['Net Sales','Purchases','Expenses','Net Profit','Customer Due','Supplier Due'].map(label=>`<article class="dbi-kpi"><span class="dbi-kpi-label">${label}</span><div class="dbi-state${error?' error':''}">${message}</div></article>`).join('');
    for(const id of ['dbiSalesTotals','dbiFinance','dbiLoans','dbiStock','dbiAlertList','dbiMistri','dbiTokens','dbiActivity','dbiSalesTable','dbiCashTable'])el(id).innerHTML=`<div class="dbi-state${error?' error':''}">${message}</div>`;
    el('dbiSalesPlot').hidden=true;el('dbiCashPlot').hidden=true;
  }
  async function reload() {
    if(loading)return;loading=true;loadingState();el('dbiRefresh').disabled=true;el('dbiApply').disabled=true;el('dbiRange').disabled=true;
    el('dbiStatus').classList.remove('error');el('dbiStatus').textContent='Loading dashboard…';
    try{
      const query=new URLSearchParams({range:el('dbiRange').value});
      if(query.get('range')==='custom'){query.set('from',el('dbiFrom').value);query.set('to',el('dbiTo').value);}
      const response=await fetch('/api/dashboard/summary?'+query,{headers:{Authorization:'Bearer '+localStorage.getItem('cms_token')}});
      const data=await response.json();if(!response.ok||!data.success)throw new Error(data.message||'Unable to load dashboard');render(data);
    }catch(error){lastData=null;loadingState(true);el('dbiStatus').classList.add('error');el('dbiStatus').textContent=error.message+'. Use Refresh to retry.';}
    finally{loading=false;el('dbiRefresh').disabled=false;el('dbiApply').disabled=false;el('dbiRange').disabled=false;}
  }
  async function init() {
    if(bound)return;bound=true;el('topbarTitle').textContent='Dashboard';
    const today=new Date(Date.now()+21600000).toISOString().slice(0,10);el('dbiFrom').value=today;el('dbiTo').value=today;
    el('dbiRange').addEventListener('change',()=>{el('dbiCustom').hidden=el('dbiRange').value!=='custom';if(el('dbiRange').value!=='custom')reload();});
    el('dbiApply').addEventListener('click',()=>{if(!el('dbiFrom').value||!el('dbiTo').value||el('dbiFrom').value>el('dbiTo').value){el('dbiStatus').textContent='Choose a valid start and end date.';el('dbiStatus').classList.add('error');return;}reload();});
    el('dbiRefresh').addEventListener('click',reload);
    if(hasPerm('barcode.scan')) {initDashboardScanner();el('dashboardScannerCollapse').addEventListener('shown.bs.collapse',ensureDashboardScannerData);}
    else {el('dbiScannerToggle').hidden=true;el('dashboardScannerCollapse').hidden=true;}
    await reload();
  }
  return {init,reload,get data(){return lastData;},get chartCount(){return Object.keys(charts).length;}};
})();
async function initDashboard(){await businessDashboard.init();}
