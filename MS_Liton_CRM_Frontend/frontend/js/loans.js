(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const cash = value => `৳${Number(value || 0).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2})}`;
  const day = value => value ? new Date(new Date(value).getTime()+21600000).toISOString().slice(0,10) : '';
  const today = () => day(new Date());
  const can = p => typeof hasPerm === 'function' && hasPerm(p);
  const notify = (message, type='error') => typeof toast === 'function' ? toast(message,type) : alert(message);
  let page=1, hasMore=false, requestVersion=0;
  async function request(path, options={}) {
    const res = await fetch(`/api${path}`,{...options,headers:{'Content-Type':'application/json',Authorization:`Bearer ${localStorage.getItem('cms_token') || ''}`,...options.headers}});
    const payload = await res.json();
    if (!res.ok) throw new Error(payload.error || payload.message || `Request failed (${res.status})`);
    return payload;
  }
  function badge(status) { return `<span class="module-badge ${status==='Overdue'?'inactive':status==='Paid'?'active':''}">${esc(status)}</span>`; }
  function button(action,label,permission,id) { return can(permission)?`<button class="btn btn-sm btn-outline-secondary" data-action="${action}" data-id="${id}">${label}</button>`:''; }
  async function load() {
    const version=++requestVersion;
    const params=new URLSearchParams(new FormData($('#loanFilters'))); params.set('page',page);params.set('limit',20);
    try {
      const [list,summary]=await Promise.all([request(`/loans?${params}`),request(`/loans/summary?${params}`)]);
      if(version!==requestVersion)return;
      hasMore=list.hasMore;
      $('#loanSummary').innerHTML=[['Total Loan Given',summary.data.principalGiven],['Outstanding Receivable',summary.data.outstandingReceivable],['Total Loan Taken',summary.data.principalTaken],['Outstanding Payable',summary.data.outstandingPayable],['Overdue Loans',summary.data.overdueLoans]].map(([label,value],i)=>`<div class="module-summary-card ${i===4?'warning':''}"><div><small>${label}</small><strong>${i===4?Number(value):cash(value)}</strong></div></div>`).join('');
      $('#loanContent').innerHTML=`<div class="table-responsive"><table class="table"><thead><tr>${['Loan #','Party','Type','Principal','Interest','Total Payable','Paid','Outstanding','Start Date','Due Date','Status','Actions'].map(s=>`<th>${s}</th>`).join('')}</tr></thead><tbody>${list.data.map(l=>`<tr><td>${esc(l.loanNumber)}</td><td>${esc(l.partyName)}<small class="d-block text-muted">${esc(l.phone)}</small></td><td>${l.loanType==='GIVEN'?'Given':'Taken'}</td>${['principalAmount','interestAmount','totalPayable','paidAmount','outstandingAmount'].map(k=>`<td>${cash(l[k])}</td>`).join('')}<td>${day(l.startDate)}</td><td>${day(l.maturityDate)}</td><td>${badge(l.status)}</td><td><div class="d-flex gap-1 flex-wrap">${button('view','View','loans.view',l._id)}${l.status!=='Cancelled'&&l.outstandingAmount>0?button('payment','Payment','loans.payment',l._id):''}${l.status!=='Cancelled'?button('edit','Edit','loans.edit',l._id):''}${button('statement','Statement','loans.print',l._id)}${button('print','Print','loans.print',l._id)}${l.status!=='Cancelled'&&l.paidAmount===0?button('cancel','Cancel','loans.cancel',l._id):''}</div></td></tr>`).join('') || '<tr><td colspan="12" class="text-center p-4">No loans found</td></tr>'}</tbody></table></div>`;
      $('#loanPage').textContent=`Page ${page} · ${list.total} loans`;
      $('#loanPrevious').disabled=page===1;$('#loanNext').disabled=!hasMore;
    } catch(err) { if(version!==requestVersion)return;notify(err.message);$('#loanContent').innerHTML=`<div class="module-empty">${esc(err.message)}</div>`; }
  }
  function drawer(title,html,ready) {
    const content=$('#mainModalContent');content.innerHTML=`<div class="modal-header"><h5>${esc(title)}</h5><button class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button></div><div class="modal-body">${html}</div>`;
    const modal=bootstrap.Modal.getOrCreateInstance($('#mainModal'));modal.show();ready?.(content,modal);
  }
  function field(label,name,type='text',value='',extra='') { return `<div class="col-md-6"><label class="form-label" for="lf-${name}">${label}</label><input id="lf-${name}" class="form-control" name="${name}" type="${type}" value="${esc(value)}" ${extra}></div>`; }
  function select(label,name,values,value='') { return `<div class="col-md-6"><label class="form-label" for="lf-${name}">${label}</label><select id="lf-${name}" class="form-select" name="${name}">${values.map(v=>{const [key,label]=Array.isArray(v)?v:[v,v];return `<option value="${esc(key)}" ${key===value?'selected':''}>${esc(label)}</option>`;}).join('')}</select></div>`; }
  function financialFields(l={}) {
    return field('Principal','principalAmount','number',l.principalAmount||'','required min="0.01" step="0.01"')+select('Interest','interestType',[['NONE','Interest Free'],['FIXED','Fixed Amount'],['PERCENTAGE','Percentage']],l.interestType||'NONE')+field('Interest Rate (%)','interestRate','number',l.interestRate||0,'min="0" max="1000" step="0.01"')+field('Fixed Interest','interestAmount','number',l.interestType==='FIXED'?l.interestAmount:0,'min="0" step="0.01"')+field('Start Date','startDate','date',day(l.startDate)||today(),'required')+field('Maturity Date','maturityDate','date',day(l.maturityDate),'required')+select('Repayment Schedule','installmentEnabled',[['false','Single repayment'],['true','Installments']],String(l.installmentEnabled||false))+select('Frequency','installmentFrequency',['Weekly','Monthly','Quarterly','Custom'],l.installmentFrequency||'Monthly')+field('Installment Amount','installmentAmount','number',l.installmentAmount||'','min="0.01" step="0.01"')+field('Custom Due Dates (comma separated YYYY-MM-DD)','customDueDates','text',(l.installments||[]).map(i=>day(i.dueDate)).join(', '))+'<div class="col-12"><div id="loanPreview" class="alert alert-light border"></div><p class="text-muted small">Flat interest. Repayments settle principal first, then interest. Installment dates must fit within maturity.</p></div>';
  }
  function fundingFields() { return select('Payment Method','paymentMethod',['Cash','Bank','Mobile Banking'])+'<div class="col-md-6" id="loanAccountField"><label class="form-label" for="loanAccount">Account</label><select id="loanAccount" class="form-select" name="fundingAccount"><option value="">Select account</option></select></div>'; }
  async function bindFunding(form,options) {
    const method=form.elements.paymentMethod, account=form.elements.fundingAccount;
    function update(){ $('#loanAccountField').hidden=method.value==='Cash'; account.required=method.value!=='Cash'; const rows=method.value==='Bank'?options.banks:options.mobile;account.innerHTML='<option value="">Select account</option>'+rows.map(a=>`<option value="${esc(a._id)}">${esc(a.bankName||a.provider)} — ${esc(a.accountName)} (${esc(a.accountNumber)})</option>`).join(''); }
    method.addEventListener('change',update);update();
  }
  function financialBody(form) {
    const b=Object.fromEntries(new FormData(form));
    b.interestEnabled=b.interestType!=='NONE';b.installmentEnabled=b.installmentEnabled==='true';
    ['principalAmount','interestRate','interestAmount','installmentAmount'].forEach(k=>{b[k]=Number(b[k]||0);});
    b.customDueDates=String(b.customDueDates||'').split(',').map(s=>s.trim()).filter(Boolean);
    if(b.paymentMethod){b.bankAccount=b.paymentMethod==='Bank'?b.fundingAccount:null;b.mobileBankingAccount=b.paymentMethod==='Mobile Banking'?b.fundingAccount:null;delete b.fundingAccount;}
    return b;
  }
  function preview(form) {
    const b=financialBody(form), interest=!b.interestEnabled?0:b.interestType==='FIXED'?b.interestAmount:Math.round(b.principalAmount*b.interestRate)/100;
    $('#loanPreview').textContent=`Principal ${cash(b.principalAmount)} · Interest ${cash(interest)} · Total Payable ${cash(b.principalAmount+interest)} · Outstanding ${cash(b.principalAmount+interest)}`;
    form.elements.interestRate.disabled=b.interestType!=='PERCENTAGE';form.elements.interestAmount.disabled=b.interestType!=='FIXED';
    ['installmentFrequency','installmentAmount','customDueDates'].forEach(k=>{form.elements[k].disabled=!b.installmentEnabled||(k==='customDueDates'&&b.installmentFrequency!=='Custom');});
  }
  function bindSubmit(form,modal,path,method,build) {
    let busy=false, key=crypto.randomUUID(), failedBody=null;
    form.addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;const btn=form.querySelector('[type="submit"]');btn.disabled=true;
      try { const body=build();const serialized=JSON.stringify(body);if(failedBody&&failedBody!==serialized)key=crypto.randomUUID();failedBody=serialized;
        await request(path,{method,headers:{'Idempotency-Key':key},body:serialized});modal.hide();notify('Loan saved','success');await load();
      } catch(err){notify(err.message);}finally{busy=false;btn.disabled=false;}
    });
  }
  async function loanForm(id='') {
    const l=id?(await request(`/loans/${id}`)).data:null;
    const financial=!l||l.paidAmount===0;
    const options=(await request('/loans/options')).data;
    const partyFields=select('Party Type','partyType',['OTHER','CUSTOMER','SUPPLIER','MISTRI','EMPLOYEE'],l?.partyType||'OTHER')+field('Find linked party (name / phone)','partySearch')+'<div class="col-md-6" id="loanPartyField"><label class="form-label" for="loanParty">Party</label><select id="loanParty" class="form-select" name="party"></select></div>'+field('Party Name','partyName','text',l?.partyName||'','required')+field('Phone','phone','text',l?.phone||'')+field('Address','address','text',l?.address||'');
    drawer(l?'Edit Loan':'+ New Loan',`<form id="loanForm"><div class="row g-3">${l?'':select('Loan Type','loanType',[['GIVEN','Loan Given'],['TAKEN','Loan Taken']])}${partyFields}${financial?financialFields(l||{}):'<div class="col-12 alert alert-info">Financial fields and dates are locked because repayments exist.</div>'}${l?'':fundingFields()}${field('Purpose','purpose','text',l?.purpose||'')}${field('Notes','notes','text',l?.notes||'')}</div>${l&&financial?'<p class="text-muted mt-3">Changing principal reverses the original movement and records a replacement. History is preserved.</p>':''}<div class="mt-4"><button class="btn btn-primary" type="submit">Save Loan</button></div></form>`,async(content,modal)=>{
      const form=content.querySelector('form');
      if(!l)await bindFunding(form,options);
      if(financial){form.addEventListener('input',()=>preview(form));preview(form);}
      let partyRequest=0;
      async function parties(){const version=++partyRequest,type=form.elements.partyType.value;$('#loanPartyField').hidden=type==='OTHER';form.elements.partySearch.closest('.col-md-6').hidden=type==='OTHER';form.elements.partyName.required=type==='OTHER';form.elements.party.required=type!=='OTHER';
        if(type==='OTHER')return;
        try {const opts=(await request(`/loans/options?partyType=${encodeURIComponent(type)}&search=${encodeURIComponent(form.elements.partySearch.value)}`)).data;if(version!==partyRequest)return;
          const rows=opts.parties;if(l?.party&&type===l.partyType&&!rows.some(p=>p._id===l.party))rows.unshift({_id:l.party,name:l.partyName,phone:l.phone});
          form.elements.party.innerHTML='<option value="">Select party</option>'+rows.map(p=>`<option value="${p._id}" ${p._id===l?.party?'selected':''}>${esc(p.name)} (${esc(p.phone)})</option>`).join('');
        }catch(err){notify(err.message);}
      }
      form.elements.partyType.addEventListener('change',parties);let timeout;form.elements.partySearch.addEventListener('input',()=>{clearTimeout(timeout);timeout=setTimeout(parties,300);});await parties();
      bindSubmit(form,modal,l?`/loans/${id}`:'/loans',l?'PUT':'POST',()=>{const b=financial?financialBody(form):Object.fromEntries(new FormData(form));delete b.partySearch;return b;});
    });
  }
  async function paymentForm(id) {
    const [loan,options]=await Promise.all([request(`/loans/${id}`),request('/loans/options')]);
    const l=loan.data;
    drawer(l.loanType==='GIVEN'?'Receive Repayment':'Pay Repayment',`<p>${esc(l.partyName)} · Outstanding <strong>${cash(l.outstandingAmount)}</strong></p><form id="loanPaymentForm"><div class="row g-3">${field('Amount','amount','number','','required min="0.01" step="0.01" max="'+l.outstandingAmount+'"')}${field('Payment Date','paymentDate','date',today(),'required max="'+today()+'"')}${fundingFields()}${field('Reference','reference')}${field('Notes','notes')}</div><button type="submit" class="btn btn-primary mt-4">Record Payment</button></form>`,async(content,modal)=>{const form=content.querySelector('form');await bindFunding(form,options.data);bindSubmit(form,modal,`/loans/${id}/payments`,'POST',()=>{const b=Object.fromEntries(new FormData(form));b.amount=Number(b.amount);b.bankAccount=b.paymentMethod==='Bank'?b.fundingAccount:null;b.mobileBankingAccount=b.paymentMethod==='Mobile Banking'?b.fundingAccount:null;delete b.fundingAccount;return b;});});
  }
  function statement(l) {
    const table=(headers,rows)=>`<div class="table-responsive"><table class="table"><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')||`<tr><td colspan="${headers.length}">No records</td></tr>`}</tbody></table></div>`;
    const account=p=>p.bankAccount?`${p.bankAccount.bankName} / ${p.bankAccount.accountNumber}`:p.mobileBankingAccount?`${p.mobileBankingAccount.provider} / ${p.mobileBankingAccount.accountNumber}`:'Cash';
    return `<h3>${esc(l.loanNumber)}</h3><p>${esc(l.partyName)} · ${esc(l.phone)} · ${l.loanType==='GIVEN'?'Loan Given':'Loan Taken'} · ${esc(l.status)}</p><p>${esc(l.address||'')}</p><div class="doc-info">${[['Principal',cash(l.principalAmount)],['Interest',cash(l.interestAmount)],['Total Payable',cash(l.totalPayable)],['Total Paid',cash(l.paidAmount)],['Outstanding',cash(l.outstandingAmount)],['Start Date',day(l.startDate)],['Maturity Date',day(l.maturityDate)],['Purpose',l.purpose],['Notes',l.notes]].map(([k,v])=>`<div><span>${k}</span><strong>${esc(v||'-')}</strong></div>`).join('')}</div><h4 class="mt-4">Payment & Movement History</h4>${table(['Date','Payment #','Kind','Direction','Amount','Principal','Interest','Method','Account','Reference','Operator'],l.payments.map(p=>`<tr>${[day(p.paymentDate),p.paymentNumber,p.kind,p.paymentDirection,cash(p.amount),cash(p.principalAmount),cash(p.interestAmount),p.paymentMethod,account(p),p.reference,p.createdBy].map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`))}${l.installmentEnabled?'<h4>Installments</h4>'+table(['#','Due Date','Amount','Paid','Balance','Status'],l.installments.map(i=>`<tr>${[i.installmentNumber,day(i.dueDate),cash(i.amount),cash(i.paidAmount),cash(i.balance),i.status].map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`)):''}<h4>Activity</h4>${table(['Date','Action','Operator','Notes'],(l.audit||[]).map(a=>`<tr>${[day(a.date),a.action,a.operator,a.notes].map(v=>`<td>${esc(v||'')}</td>`).join('')}</tr>`))}`;
  }
  async function view(id,mode='view') {
    const l=(await request(`/loans/${id}${mode==='view'?'':'/statement'}`)).data;
    if(mode==='print') {printHtml(`<!doctype html><html><head><meta charset="UTF-8"><title>Loan Statement</title>${standardPrintStyle()}<style>@page{size:A4 landscape;margin:10mm}.print-page{max-width:1180px}.table th,.table td{font-size:10px;overflow-wrap:anywhere}.doc-info{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.doc-info span{display:block;color:#64748b}</style></head><body><div class="print-page">${printCopyHeader('Loan Statement')}${statement(l)}</div></body></html>`);return;}
    drawer(mode==='statement'?'Loan Statement':'Loan Details',statement(l)+(can('loans.print')?'<button class="btn btn-dark mt-3" id="printLoanStatement">Print Statement</button>':''),()=>$('#printLoanStatement')?.addEventListener('click',()=>view(id,'print').catch(e=>notify(e.message))));
  }
  function cancelForm(id) {drawer('Cancel Loan','<p>The original disbursement or receipt will be reversed using its original account. Permanent history is preserved. Loans with repayments cannot be cancelled.</p><form><label class="form-label" for="loanCancelReason">Reason</label><textarea id="loanCancelReason" class="form-control" name="reason" required></textarea><button type="submit" class="btn btn-danger mt-3">Cancel & Reverse</button></form>',(content,modal)=>{const form=content.querySelector('form');bindSubmit(form,modal,`/loans/${id}/cancel`,'POST',()=>({reason:form.elements.reason.value}));});}
  document.addEventListener('DOMContentLoaded',()=>{
    if(document.body.dataset.page!=='loans'||window.__permissionBlocked||!localStorage.getItem('cms_token'))return;
    $('#newLoan').addEventListener('click',()=>loanForm().catch(e=>notify(e.message)));
    $('#loanFilters').addEventListener('submit',e=>{e.preventDefault();page=1;load();});
    $('#loanFilters').querySelectorAll('select,input[type="date"]').forEach(el=>el.addEventListener('change',()=>{page=1;load();}));
    $('#loanPrevious').addEventListener('click',()=>{if(page>1){page--;load();}});$('#loanNext').addEventListener('click',()=>{if(hasMore){page++;load();}});
    $('#loanContent').addEventListener('click',async e=>{const btn=e.target.closest('[data-action]');if(!btn)return;const {id,action}=btn.dataset;try{if(action==='payment')await paymentForm(id);else if(action==='edit')await loanForm(id);else if(action==='cancel')cancelForm(id);else await view(id,action);}catch(err){notify(err.message);}});
    load();
  });
})();
