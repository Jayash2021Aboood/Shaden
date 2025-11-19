(function(){
  // Utility selectors
  const qs = s => document.querySelector(s);
  const qsa = s => Array.from(document.querySelectorAll(s));

  // --- Header / hamburger ---
  const hamburger = qs('#hamburger');
  const nav = qs('.nav');
  if(hamburger){
    hamburger.addEventListener('click', ()=>{
      const expanded = hamburger.getAttribute('aria-expanded') === 'true';
      hamburger.setAttribute('aria-expanded', String(!expanded));
      nav.style.display = expanded ? 'none' : 'block';
    });
  }

  // --- Hero animation on scroll ---
  const heroArt = qs('.hero-art');
  if(heroArt){
    const obs = new IntersectionObserver(entries=>{
      entries.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('fade-in'); obs.unobserve(e.target); } });
    },{threshold:0.25});
    obs.observe(heroArt);
  }

  // --- Form: multi-step behavior ---
  const form = qs('#multi-form');
  const steps = qsa('.form-step');
  const progress = qs('#form-progress');
  let currentStep = 0; // index

  function showStep(i){
    steps.forEach((el,idx)=>{
      el.hidden = idx !== i;
    });
    currentStep = i;
    const pct = Math.round(((i) / (steps.length-1)) * 100);
    if(progress) progress.style.width = pct + '%';
    // focus first input in step
    const first = steps[i].querySelector('input,select,button,textarea');
    if(first) first.focus();
  }

  showStep(0);

  // Next/Prev buttons
  document.addEventListener('click', (e)=>{
    const btn = e.target.closest('[data-action]');
    if(!btn) return;
    const action = btn.getAttribute('data-action');
    if(action === 'next'){
      // validate current step
      if(!validateStep(currentStep)) return;
      showStep(Math.min(steps.length-1, currentStep+1));
    }
    if(action === 'prev'){
      showStep(Math.max(0, currentStep-1));
    }
  });

  // Simple validation for required fields on step 0
  function validateStep(i){
    const step = steps[i];
    const required = Array.from(step.querySelectorAll('[required]'));
    let ok = true;
    required.forEach(inp=>{
      const errorId = inp.id + '-error';
      let errorEl = document.getElementById(errorId);
      if (!errorEl) {
        errorEl = document.createElement('div');
        errorEl.id = errorId;
        errorEl.className = 'invalid-feedback d-block';
        inp.insertAdjacentElement('afterend', errorEl);
      }
      errorEl.textContent = '';
      if(!inp.value.trim()){
        inp.classList.add('is-invalid');
        inp.setAttribute('aria-invalid','true');
        errorEl.textContent = 'هذا الحقل مطلوب';
        ok = false;
      } else if(inp.type === 'email'){
        const re = /^\S+@\S+\.\S+$/;
        if(!re.test(inp.value)){
          inp.classList.add('is-invalid');
          inp.setAttribute('aria-invalid','true');
          errorEl.textContent = 'يرجى إدخال بريد إلكتروني صحيح';
          ok = false;
        }
      } else {
        inp.classList.remove('is-invalid');
        inp.removeAttribute('aria-invalid');
      }
      inp.addEventListener('input', ()=>{
        inp.classList.remove('is-invalid');
        inp.removeAttribute('aria-invalid');
        errorEl.textContent = '';
      }, {once:true});
    });
    return ok;
  }

  // Update sugar label live
  const sugar = qs('#sugar');
  const sugarVal = qs('#sugar-val');
  if(sugar && sugarVal){
    sugar.addEventListener('input', ()=> sugarVal.textContent = sugar.value);
  }

  // Review step population
  function populateReview(){
    const review = qs('#review-block');
    const formData = new FormData(form);
    const lines = [];
    for(const [k,v] of formData.entries()){
      lines.push(`<div><strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</div>`);
    }
    review.innerHTML = lines.join('');
  }

  // Escape helper
  function escapeHtml(s){ return String(s).replace(/[&<>"]|'/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c]); }

  // On submit: add to table and refresh charts
  const customers = []; // in-memory store: {name,email,bean,roast,sugar,freq}

  form.addEventListener('submit', (e)=>{
    e.preventDefault();
    // final validation
    if(!validateStep(currentStep)) return;
    const data = new FormData(form);
    const now = new Date();
    const orderDate = now.toLocaleDateString('en-GB');
    const entry = {
      name: data.get('fullName').trim(),
      email: data.get('email').trim(),
      bean: data.get('beanType') || 'Blend',
      roast: data.get('roast') || 'Medium',
      sugar: data.get('sugar') || '0',
      notes: data.get('notes') || '',
      freq: randomFreq(),
      orderDate
    };
    customers.push(entry);
    addRow(entry);
    updateCharts();
    // reset to step 1
    form.reset();
    showStep(0);
    // accessible confirmation
    const live = document.getElementById('sr-live') || (function(){ const d=document.createElement('div'); d.id='sr-live'; d.setAttribute('aria-live','polite'); d.className='sr-only'; document.body.appendChild(d); return d; })();
    live.textContent = `Registration for ${entry.name} complete.`;
  });

  // when entering review step, populate
  qsa('[data-action="next"]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      // if moving to review (step index last), populate
      if(currentStep+1 === steps.length-1){ populateReview(); }
    });
  });

  // --- Table handling ---
  const tableBody = qs('#customers-table tbody');
  function addRow(item){
    const tr = document.createElement('tr');
    const beanBadge = `<span class='badge badge-bean badge-${(item.bean||'').toLowerCase()}'>${escapeHtml(item.bean)}</span>`;
    const roastBadge = `<span class='badge badge-roast badge-${(item.roast||'').toLowerCase()}'>${escapeHtml(item.roast)}</span>`;
    tr.innerHTML = `<td>${escapeHtml(item.name)}</td><td>${escapeHtml(item.email)}</td><td>${beanBadge}</td><td>${roastBadge}</td><td>${escapeHtml(item.sugar)}</td><td>${escapeHtml(item.freq)}</td><td>${escapeHtml(item.orderDate||'')}</td>`;
    tableBody.appendChild(tr);
  }

  // Basic table sorting
  qsa('#customers-table th').forEach(th=>{
    th.addEventListener('click', ()=>{
      const key = th.getAttribute('data-sort');
      sortTableBy(key);
    });
  });

  function sortTableBy(key){
    const map = { name:0, email:1, bean:2, roast:3, sugar:4, freq:5 };
    const idx = map[key] ?? 0;
    const rows = Array.from(tableBody.querySelectorAll('tr'));
    rows.sort((a,b)=> a.children[idx].textContent.localeCompare(b.children[idx].textContent, undefined, {numeric:true}));
    tableBody.innerHTML = '';
    rows.forEach(r=>tableBody.appendChild(r));
  }

  // --- Charts (Chart.js) ---
  const beanCtx = qs('#beanChart');
  const freqCtx = qs('#freqChart');
  let beanChart, freqChart;

  function initCharts(){
    beanChart = new Chart(beanCtx.getContext('2d'),{
      type:'pie',
      data:{labels:[],datasets:[{data:[],backgroundColor:['#6b4226','#8d5b3d','#b07a5a','#d5b0a0']}]},
      options:{responsive:true,plugins:{legend:{position:'bottom'}}}
    });

    freqChart = new Chart(freqCtx.getContext('2d'),{
      type:'bar',
      data:{labels:['Rare','Occasional','Regular','Frequent'],datasets:[{label:'Customers',data:[],backgroundColor:'#6b4226'}]},
      options:{responsive:true,scales:{y:{beginAtZero:true}}}
    });
  }

  function updateCharts(){
    // bean distribution
    const counts = {};
    customers.forEach(c=> counts[c.bean] = (counts[c.bean]||0)+1);
    const labels = Object.keys(counts);
    const data = labels.map(l=>counts[l]);
    beanChart.data.labels = labels;
    beanChart.data.datasets[0].data = data;
    beanChart.update();

    // freq buckets
    const buckets = { Rare:0, Occasional:0, Regular:0, Frequent:0 };
    customers.forEach(c=> buckets[c.freq] = (buckets[c.freq]||0)+1);
    freqChart.data.datasets[0].data = Object.values(buckets);
    freqChart.update();
  }

  function randomFreq(){
    const arr=['Rare','Occasional','Regular','Frequent'];
    return arr[Math.floor(Math.random()*arr.length)];
  }

  // initialize charts when canvas present
  if(beanCtx && freqCtx){ initCharts(); }

  // --- data notice ---
  const notice = qs('#data-notice');
  const dismiss = qs('#dismiss-notice');
  setTimeout(()=> notice && notice.classList.add('show'), 700);
  if(dismiss) dismiss.addEventListener('click', ()=> notice.classList.remove('show'));

  // --- small helpers: when step changes to review, populate ---
  // Also update year in footer
  const year = new Date().getFullYear(); qs('#year').textContent = year;

  // --- fade in observed elements ---
  const fades = qsa('.card, .hero-copy, .card-small');
  const fadeObs = new IntersectionObserver(entries=>{
    entries.forEach(e=>{ if(e.isIntersecting) e.target.classList.add('fade-in'); });
  }, {threshold:0.12});
  fades.forEach(el=>fadeObs.observe(el));

  document.addEventListener('DOMContentLoaded', function() {
    // بيانات أولية للعملاء
    const initialCustomers = [
      {name:'Ali Hassan',email:'ali.hassan@email.com',bean:'Arabica',roast:'Medium',sugar:'2',notes:'',freq:'Regular',orderDate: randomOrderDate()},
      {name:'Sara Ahmed',email:'sara.ahmed@email.com',bean:'Robusta',roast:'Dark',sugar:'1',notes:'',freq:'Frequent',orderDate: randomOrderDate()},
      {name:'John Smith',email:'john.smith@email.com',bean:'Blend',roast:'Light',sugar:'0',notes:'Loves vanilla',freq:'Occasional',orderDate: randomOrderDate()},
      {name:'Fatima Noor',email:'fatima.noor@email.com',bean:'Liberica',roast:'Medium',sugar:'3',notes:'',freq:'Regular',orderDate: randomOrderDate()},
      {name:'Mohamed Salah',email:'m.salah@email.com',bean:'Arabica',roast:'Dark',sugar:'2',notes:'',freq:'Frequent',orderDate: randomOrderDate()},
      {name:'Layla Samir',email:'layla.samir@email.com',bean:'Robusta',roast:'Medium',sugar:'1',notes:'',freq:'Rare',orderDate: randomOrderDate()},
      {name:'Omar Khaled',email:'omar.khaled@email.com',bean:'Blend',roast:'Light',sugar:'4',notes:'',freq:'Regular',orderDate: randomOrderDate()},
      {name:'Emily Rose',email:'emily.rose@email.com',bean:'Arabica',roast:'Medium',sugar:'2',notes:'',freq:'Occasional',orderDate: randomOrderDate()},
      {name:'Yousef Adel',email:'yousef.adel@email.com',bean:'Liberica',roast:'Dark',sugar:'0',notes:'Prefers no sugar',freq:'Frequent',orderDate: randomOrderDate()},
      {name:'Mona Fathi',email:'mona.fathi@email.com',bean:'Robusta',roast:'Medium',sugar:'2',notes:'',freq:'Regular',orderDate: randomOrderDate()},
      {name:'David Lee',email:'david.lee@email.com',bean:'Blend',roast:'Light',sugar:'3',notes:'',freq:'Rare',orderDate: randomOrderDate()},
      {name:'Nour Hassan',email:'nour.hassan@email.com',bean:'Arabica',roast:'Medium',sugar:'1',notes:'',freq:'Occasional',orderDate: randomOrderDate()},
      {name:'Huda Sami',email:'huda.sami@email.com',bean:'Robusta',roast:'Dark',sugar:'2',notes:'',freq:'Regular',orderDate: randomOrderDate()},
      {name:'Khaled Omar',email:'khaled.omar@email.com',bean:'Liberica',roast:'Medium',sugar:'2',notes:'',freq:'Frequent',orderDate: randomOrderDate()},
      {name:'Linda Brown',email:'linda.brown@email.com',bean:'Blend',roast:'Light',sugar:'0',notes:'No sugar',freq:'Occasional',orderDate: randomOrderDate()}
    ];
    initialCustomers.forEach(c => {
      customers.push(c);
      addRow(c);
    });
    updateCharts();
  });

  // Helper to get a random date in the last 30 days
  function randomOrderDate() {
    const now = new Date();
    const daysAgo = Math.floor(Math.random()*30);
    const d = new Date(now.getTime() - daysAgo*24*60*60*1000);
    return d.toLocaleDateString('en-GB');
  }

})();
/* Script for Coffee Insights demo: multi-step form, validation, dashboard, charts, animations
   - Multi-step form with progress
   - Client-side validation
   - Table insertion and sorting
   - Chart.js pie and bar charts updated on submit
   - Fade-in on scroll and small UI interactions (hamburger, notice)
*/

(function(){
  // Utility selectors
  const qs = s => document.querySelector(s);
  const qsa = s => Array.from(document.querySelectorAll(s));

  // --- Header / hamburger ---
  const hamburger = qs('#hamburger');
  const nav = qs('.nav');
  if(hamburger){
    hamburger.addEventListener('click', ()=>{
      const expanded = hamburger.getAttribute('aria-expanded') === 'true';
      hamburger.setAttribute('aria-expanded', String(!expanded));
      nav.style.display = expanded ? 'none' : 'block';
    });
  }

  // --- Hero animation on scroll ---
  const heroArt = qs('.hero-art');
  if(heroArt){
    const obs = new IntersectionObserver(entries=>{
      entries.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('fade-in'); obs.unobserve(e.target); } });
    },{threshold:0.25});
    obs.observe(heroArt);
  }

  // --- Form: multi-step behavior ---
  const form = qs('#multi-form');
  const steps = qsa('.form-step');
  const progress = qs('#form-progress');
  let currentStep = 0; // index

  function showStep(i){
    steps.forEach((el,idx)=>{
      el.hidden = idx !== i;
    });
    currentStep = i;
    const pct = Math.round(((i) / (steps.length-1)) * 100);
    if(progress) progress.style.width = pct + '%';
    // focus first input in step
    const first = steps[i].querySelector('input,select,button,textarea');
    if(first) first.focus();
  }

  showStep(0);

  // Next/Prev buttons
  document.addEventListener('click', (e)=>{
    const btn = e.target.closest('[data-action]');
    if(!btn) return;
    const action = btn.getAttribute('data-action');
    if(action === 'next'){
      // validate current step
      if(!validateStep(currentStep)) return;
      showStep(Math.min(steps.length-1, currentStep+1));
    }
    if(action === 'prev'){
      showStep(Math.max(0, currentStep-1));
    }
  });

  // Simple validation for required fields on step 0
  function validateStep(i){
    const step = steps[i];
    const required = Array.from(step.querySelectorAll('[required]'));
    let ok = true;
    required.forEach(inp=>{
      const errorId = inp.id + '-error';
      let errorEl = document.getElementById(errorId);
      if (!errorEl) {
        errorEl = document.createElement('div');
        errorEl.id = errorId;
        errorEl.className = 'invalid-feedback d-block';
        inp.insertAdjacentElement('afterend', errorEl);
      }
      errorEl.textContent = '';
      if(!inp.value.trim()){
        inp.classList.add('is-invalid');
        inp.setAttribute('aria-invalid','true');
        errorEl.textContent = 'هذا الحقل مطلوب';
        ok = false;
      } else if(inp.type === 'email'){
        const re = /^\S+@\S+\.\S+$/;
        if(!re.test(inp.value)){
          inp.classList.add('is-invalid');
          inp.setAttribute('aria-invalid','true');
          errorEl.textContent = 'يرجى إدخال بريد إلكتروني صحيح';
          ok = false;
        }
      } else {
        inp.classList.remove('is-invalid');
        inp.removeAttribute('aria-invalid');
      }
      inp.addEventListener('input', ()=>{
        inp.classList.remove('is-invalid');
        inp.removeAttribute('aria-invalid');
        errorEl.textContent = '';
      }, {once:true});
    });
    return ok;
  }

  // Update sugar label live
  const sugar = qs('#sugar');
  const sugarVal = qs('#sugar-val');
  if(sugar && sugarVal){
    sugar.addEventListener('input', ()=> sugarVal.textContent = sugar.value);
  }

  // Review step population
  function populateReview(){
    const review = qs('#review-block');
    const formData = new FormData(form);
    const lines = [];
    for(const [k,v] of formData.entries()){
      lines.push(`<div><strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</div>`);
    }
    review.innerHTML = lines.join('');
  }

  // Escape helper
  function escapeHtml(s){ return String(s).replace(/[&<>"]|'/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c]); }

  // On submit: add to table and refresh charts
  const customers = []; // in-memory store: {name,email,bean,roast,sugar,freq}

  form.addEventListener('submit', (e)=>{
    e.preventDefault();
    // final validation
    if(!validateStep(currentStep)) return;
    const data = new FormData(form);
    const now = new Date();
    const orderDate = now.toLocaleDateString('en-GB');
    const entry = {
      name: data.get('fullName').trim(),
      email: data.get('email').trim(),
      bean: data.get('beanType') || 'Blend',
      roast: data.get('roast') || 'Medium',
      sugar: data.get('sugar') || '0',
      notes: data.get('notes') || '',
      freq: randomFreq(),
      orderDate
    };
    customers.push(entry);
    addRow(entry);
    updateCharts();
    // reset to step 1
    form.reset();
    showStep(0);
    // accessible confirmation
    const live = document.getElementById('sr-live') || (function(){ const d=document.createElement('div'); d.id='sr-live'; d.setAttribute('aria-live','polite'); d.className='sr-only'; document.body.appendChild(d); return d; })();
    live.textContent = `Registration for ${entry.name} complete.`;
  });

  // when entering review step, populate
  qsa('[data-action="next"]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      // if moving to review (step index last), populate
      if(currentStep+1 === steps.length-1){ populateReview(); }
    });
  });

  // --- Table handling ---
  const tableBody = qs('#customers-table tbody');
  function addRow(item){
    const tr = document.createElement('tr');
    const beanBadge = `<span class='badge badge-bean badge-${(item.bean||'').toLowerCase()}'>${escapeHtml(item.bean)}</span>`;
    const roastBadge = `<span class='badge badge-roast badge-${(item.roast||'').toLowerCase()}'>${escapeHtml(item.roast)}</span>`;
    tr.innerHTML = `<td>${escapeHtml(item.name)}</td><td>${escapeHtml(item.email)}</td><td>${beanBadge}</td><td>${roastBadge}</td><td>${escapeHtml(item.sugar)}</td><td>${escapeHtml(item.freq)}</td><td>${escapeHtml(item.orderDate||'')}</td>`;
    tableBody.appendChild(tr);
  }

  // Basic table sorting
  qsa('#customers-table th').forEach(th=>{
    th.addEventListener('click', ()=>{
      const key = th.getAttribute('data-sort');
      sortTableBy(key);
    });
  });

  function sortTableBy(key){
    const map = { name:0, email:1, bean:2, roast:3, sugar:4, freq:5 };
    const idx = map[key] ?? 0;
    const rows = Array.from(tableBody.querySelectorAll('tr'));
    rows.sort((a,b)=> a.children[idx].textContent.localeCompare(b.children[idx].textContent, undefined, {numeric:true}));
    tableBody.innerHTML = '';
    rows.forEach(r=>tableBody.appendChild(r));
  }

  // --- Charts (Chart.js) ---
  const beanCtx = qs('#beanChart');
  const freqCtx = qs('#freqChart');
  let beanChart, freqChart;

  function initCharts(){
    beanChart = new Chart(beanCtx.getContext('2d'),{
      type:'pie',
      data:{labels:[],datasets:[{data:[],backgroundColor:['#6b4226','#8d5b3d','#b07a5a','#d5b0a0']}]},
      options:{responsive:true,plugins:{legend:{position:'bottom'}}}
    });

    freqChart = new Chart(freqCtx.getContext('2d'),{
      type:'bar',
      data:{labels:['Rare','Occasional','Regular','Frequent'],datasets:[{label:'Customers',data:[],backgroundColor:'#6b4226'}]},
      options:{responsive:true,scales:{y:{beginAtZero:true}}}
    });
  }

  function updateCharts(){
    // bean distribution
    const counts = {};
    customers.forEach(c=> counts[c.bean] = (counts[c.bean]||0)+1);
    const labels = Object.keys(counts);
    const data = labels.map(l=>counts[l]);
    beanChart.data.labels = labels;
    beanChart.data.datasets[0].data = data;
    beanChart.update();

    // freq buckets
    const buckets = { Rare:0, Occasional:0, Regular:0, Frequent:0 };
    customers.forEach(c=> buckets[c.freq] = (buckets[c.freq]||0)+1);
    freqChart.data.datasets[0].data = Object.values(buckets);
    freqChart.update();
  }

  function randomFreq(){
    const arr=['Rare','Occasional','Regular','Frequent'];
    return arr[Math.floor(Math.random()*arr.length)];
  }

  // initialize charts when canvas present
  if(beanCtx && freqCtx){ initCharts(); }

  // --- data notice ---
  const notice = qs('#data-notice');
  const dismiss = qs('#dismiss-notice');
  setTimeout(()=> notice && notice.classList.add('show'), 700);
  if(dismiss) dismiss.addEventListener('click', ()=> notice.classList.remove('show'));

  // --- small helpers: when step changes to review, populate ---
  // Also update year in footer
  const year = new Date().getFullYear(); qs('#year').textContent = year;

  // --- fade in observed elements ---
  const fades = qsa('.card, .hero-copy, .card-small');
  const fadeObs = new IntersectionObserver(entries=>{
    entries.forEach(e=>{ if(e.isIntersecting) e.target.classList.add('fade-in'); });
  }, {threshold:0.12});
  fades.forEach(el=>fadeObs.observe(el));

  document.addEventListener('DOMContentLoaded', function() {
    // بيانات أولية للعملاء
    const initialCustomers = [
      {name:'Ali Hassan',email:'ali.hassan@email.com',bean:'Arabica',roast:'Medium',sugar:'2',notes:'',freq:'Regular',orderDate: randomOrderDate()},
      {name:'Sara Ahmed',email:'sara.ahmed@email.com',bean:'Robusta',roast:'Dark',sugar:'1',notes:'',freq:'Frequent',orderDate: randomOrderDate()},
      {name:'John Smith',email:'john.smith@email.com',bean:'Blend',roast:'Light',sugar:'0',notes:'Loves vanilla',freq:'Occasional',orderDate: randomOrderDate()},
      {name:'Fatima Noor',email:'fatima.noor@email.com',bean:'Liberica',roast:'Medium',sugar:'3',notes:'',freq:'Regular',orderDate: randomOrderDate()},
      {name:'Mohamed Salah',email:'m.salah@email.com',bean:'Arabica',roast:'Dark',sugar:'2',notes:'',freq:'Frequent',orderDate: randomOrderDate()},
      {name:'Layla Samir',email:'layla.samir@email.com',bean:'Robusta',roast:'Medium',sugar:'1',notes:'',freq:'Rare',orderDate: randomOrderDate()},
      {name:'Omar Khaled',email:'omar.khaled@email.com',bean:'Blend',roast:'Light',sugar:'4',notes:'',freq:'Regular',orderDate: randomOrderDate()},
      {name:'Emily Rose',email:'emily.rose@email.com',bean:'Arabica',roast:'Medium',sugar:'2',notes:'',freq:'Occasional',orderDate: randomOrderDate()},
      {name:'Yousef Adel',email:'yousef.adel@email.com',bean:'Liberica',roast:'Dark',sugar:'0',notes:'Prefers no sugar',freq:'Frequent',orderDate: randomOrderDate()},
      {name:'Mona Fathi',email:'mona.fathi@email.com',bean:'Robusta',roast:'Medium',sugar:'2',notes:'',freq:'Regular',orderDate: randomOrderDate()},
      {name:'David Lee',email:'david.lee@email.com',bean:'Blend',roast:'Light',sugar:'3',notes:'',freq:'Rare',orderDate: randomOrderDate()},
      {name:'Nour Hassan',email:'nour.hassan@email.com',bean:'Arabica',roast:'Medium',sugar:'1',notes:'',freq:'Occasional',orderDate: randomOrderDate()},
      {name:'Huda Sami',email:'huda.sami@email.com',bean:'Robusta',roast:'Dark',sugar:'2',notes:'',freq:'Regular',orderDate: randomOrderDate()},
      {name:'Khaled Omar',email:'khaled.omar@email.com',bean:'Liberica',roast:'Medium',sugar:'2',notes:'',freq:'Frequent',orderDate: randomOrderDate()},
      {name:'Linda Brown',email:'linda.brown@email.com',bean:'Blend',roast:'Light',sugar:'0',notes:'No sugar',freq:'Occasional',orderDate: randomOrderDate()}
    ];
    initialCustomers.forEach(c => {
      customers.push(c);
      addRow(c);
    });
    updateCharts();
  });

  // Helper to get a random date in the last 30 days
  function randomOrderDate() {
    const now = new Date();
    const daysAgo = Math.floor(Math.random()*30);
    const d = new Date(now.getTime() - daysAgo*24*60*60*1000);
    return d.toLocaleDateString('en-GB');
  }

})();

