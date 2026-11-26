/* Naraya Circular System - vanilla JS frontend for the supplied PHP REST API */
const API_BASE = 'http://127.0.0.1:8000';
const TOKEN_KEY = 'naraya_access_token';
const USER_KEY = 'naraya_current_user';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = { user: null, route: 'overview', cache: {}, orderCart: [], search: '' };

const orgMeta = {
  'naraya-farm': { name: 'Naraya Farm', short: 'NF', subtitle: 'Agriculture workspace', kicker: 'AGRICULTURE OPERATIONS', icon: 'sprout' },
  'hotel-kencana': { name: 'Kekancan Group', short: 'KG', subtitle: 'Food supply workspace', kicker: 'FOOD SUPPLY OPERATIONS', icon: 'package-check' },
  'rumah-kompos': { name: 'Rumah Kompos', short: 'RK', subtitle: 'Waste & compost workspace', kicker: 'CIRCULAR WASTE OPERATIONS', icon: 'recycle' },
  'super-admin': { name: 'Super Admin', short: 'SA', subtitle: 'System workspace', kicker: 'SYSTEM OVERVIEW', icon: 'shield-check' }
};
const statusLabels = {
  pending: 'Menunggu', confirmed: 'Dikonfirmasi', processing: 'Diproses', ready_to_ship: 'Siap dikirim', shipped: 'Dikirim', delivered: 'Terkirim', completed: 'Selesai', cancelled: 'Dibatalkan',
  recorded: 'Tercatat', scheduled: 'Terjadwal', picked_up: 'Diambil', received: 'Diterima', processed: 'Selesai diproses', rejected: 'Ditolak',
  created: 'Dibuat', matured: 'Matang', ready_for_distribution: 'Siap distribusi', distributed: 'Didistribusikan', sent: 'Terkirim'
};

function token() { return localStorage.getItem(TOKEN_KEY) || ''; }
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
}
function money(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value || 0));
}
function number(value, digits = 0) {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: digits }).format(Number(value || 0));
}
function dateTime(value) {
  if (!value) return '—';
  const d = new Date(String(value).replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? esc(value) : d.toLocaleString('id-ID', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
}
function dateOnly(value) {
  if (!value) return '—';
  const d = new Date(String(value).replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? esc(value) : d.toLocaleDateString('id-ID', { day:'2-digit', month:'short', year:'numeric' });
}
function icon(name, size = 16) { return `<i data-lucide="${esc(name)}" width="${size}" height="${size}"></i>`; }
function drawIcons(root = document) {
  if (window.lucide?.createIcons) window.lucide.createIcons({ root });
}
function toast(message, type = 'success') {
  const node = document.createElement('div');
  node.className = `toast ${type === 'error' ? 'error' : ''}`;
  node.innerHTML = `${icon(type === 'error' ? 'alert-circle' : 'check-circle-2')}<span>${esc(message)}</span>`;
  $('#toast-container').append(node);
  drawIcons(node);
  setTimeout(() => node.remove(), 3600);
}

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && typeof options.body !== 'string') {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }
  if (token() && options.auth !== false) headers.Authorization = `Bearer ${token()}`;
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch (error) {
    throw new Error(`Tidak dapat terhubung ke API (${API_BASE}). Pastikan backend PHP berjalan.`);
  }
  const raw = await response.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { message: raw || 'Respons server tidak valid.' }; }
  if (!response.ok) {
    const message = data.message || data.error || `HTTP ${response.status}`;
    throw new Error(message);
  }
  return data;
}

function roleName(user = state.user) {
  if (!user) return 'User';
  const map = { super_admin:'Super Admin', farm_admin:'Farm Administrator', farm_staff:'Farm Staff', hotel_admin:'Kekancan Administrator', hotel_staff:'Kekancan Staff', compost_admin:'Compost Administrator', compost_staff:'Compost Staff' };
  return map[user.role] || user.role;
}
function orgInfo(user = state.user) {
  if (!user) return orgMeta['super-admin'];
  return orgMeta[user.role === 'super_admin' ? 'super-admin' : (user.organization || 'super-admin')] || orgMeta['super-admin'];
}
function isAdmin() { return state.user?.role === 'super_admin'; }
function isFarm() { return state.user?.organization === 'naraya-farm'; }
function isKekancan() { return state.user?.organization === 'hotel-kencana'; }
function isCompost() { return state.user?.organization === 'rumah-kompos'; }

async function checkHealth() {
  const status = $('#login-api-status');
  const pill = $('#connection-pill');
  try {
    await api('/api/health', { auth: false });
    if (status) { status.className = 'api-status online'; status.innerHTML = '<span class="status-dot"></span> API online'; }
    if (pill) { pill.classList.remove('offline'); pill.innerHTML = '<span class="status-dot"></span><span>API connected</span>'; }
    return true;
  } catch (error) {
    if (status) { status.className = 'api-status offline'; status.innerHTML = '<span class="status-dot"></span> API offline'; }
    if (pill) { pill.classList.add('offline'); pill.innerHTML = '<span class="status-dot"></span><span>API offline</span>'; }
    return false;
  }
}

function showLogin() {
  $('#login-screen').hidden = false;
  $('#app-shell').hidden = true;
  state.user = null;
  drawIcons();
}
function showApp() {
  $('#login-screen').hidden = true;
  $('#app-shell').hidden = false;
  configureShell();
  renderPage('overview');
  drawIcons();
}
function initials(name) {
  return String(name || 'U').split(/\s+/).slice(0,2).map(part => part[0]?.toUpperCase() || '').join('') || 'U';
}

const navConfig = [
  { section: 'MAIN', items: [
    { id:'overview', label:'Overview', icon:'layout-dashboard', allow:'all' },
    { id:'circular', label:'Circular Monitoring', icon:'recycle', allow:'admin' }
  ]},
  { section: 'OPERATIONS', items: [
    { id:'products', label:'Products & Inventory', icon:'package', allow:'products' },
    { id:'orders', label:'Orders & Procurement', icon:'clipboard-list', allow:'farm-kek-admin' },
    { id:'waste', label:'Waste Management', icon:'leaf', allow:'waste' },
    { id:'batches', label:'Compost Batches', icon:'layers-3', allow:'batches' },
    { id:'distributions', label:'Compost Distribution', icon:'truck', allow:'compost-admin' }
  ]},
  { section: 'INSIGHTS', items: [
    { id:'reports', label:'Reports & Analytics', icon:'chart-no-axes-combined', allow:'all' }
  ]},
  { section: 'ACCOUNT', items: [
    { id:'profile', label:'My Profile', icon:'user-round', allow:'all' }
  ]}
];
function canSee(allow) {
  if (allow === 'all') return true;
  if (allow === 'admin') return isAdmin();
  if (allow === 'products') return isAdmin() || isFarm() || isKekancan();
  if (allow === 'farm-kek-admin') return isAdmin() || isFarm() || isKekancan();
  if (allow === 'waste') return isAdmin() || isKekancan() || isCompost();
  if (allow === 'batches') return isAdmin() || isFarm() || isCompost();
  if (allow === 'compost-admin') return isAdmin() || isCompost();
  return false;
}
function configureShell() {
  const org = orgInfo();
  $('#org-avatar').textContent = org.short;
  $('#org-name').textContent = org.name;
  $('#org-subtitle').textContent = org.subtitle;
  $('#user-name').textContent = state.user.name;
  $('#user-role').textContent = roleName();
  $('#user-avatar').textContent = initials(state.user.name);
  $('#top-avatar').textContent = initials(state.user.name);
  $('#topbar-date').textContent = new Date().toLocaleDateString('id-ID', { weekday:'short', day:'2-digit', month:'short', year:'numeric' });
  const nav = $('#main-nav');
  nav.innerHTML = navConfig.map(group => {
    const visible = group.items.filter(item => canSee(item.allow));
    if (!visible.length) return '';
    return `<div class="nav-section-label">${group.section}</div>${visible.map(item => `<button class="nav-item ${state.route === item.id ? 'active' : ''}" data-route="${item.id}">${icon(item.icon)}<span>${item.label}</span></button>`).join('')}`;
  }).join('');
  drawIcons(nav);
}

function pageHead(kicker, title, description, actions = '') {
  return `<div class="page-head"><div><div class="page-kicker">${esc(kicker)}</div><h1>${esc(title)}</h1><p>${esc(description)}</p></div><div class="page-actions">${actions}</div></div>`;
}
function statCard(label, value, foot, iconName, tone = 'green') {
  return `<article class="stat-card"><div class="stat-top"><span class="stat-label">${esc(label)}</span><span class="stat-icon ${tone}">${icon(iconName)}</span></div><div class="stat-value">${value}</div><div class="stat-foot">${foot || '&nbsp;'}</div></article>`;
}
function statusBadge(status) {
  const cls = String(status || '').toLowerCase();
  return `<span class="status-badge ${esc(cls)}">${esc(statusLabels[cls] || status || '—')}</span>`;
}
function emptyState(title, detail, iconName = 'inbox') {
  return `<div class="empty-state">${icon(iconName,24)}<b>${esc(title)}</b><p>${esc(detail)}</p></div>`;
}
function renderTable(headers, rows, emptyTitle = 'Belum ada data', emptyDesc = 'Data akan tampil di sini setelah tercatat.') {
  if (!rows.length) return emptyState(emptyTitle, emptyDesc);
  return `<div class="table-wrap"><table class="data-table"><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}
function loadingPage() { $('#page-content').innerHTML = '<div class="loading-page"><span class="loader"></span><p>Memuat data dari database…</p></div>'; }
function renderError(error, retryRoute = state.route) {
  $('#page-content').innerHTML = `<div class="panel error-panel">${icon('alert-triangle',26)}<h3>Data belum dapat dimuat</h3><p>${esc(error.message || error)}<br>Periksa koneksi API, PHP, dan database MySQL.</p><button class="btn btn-primary btn-sm" data-action="retry" data-route="${retryRoute}">${icon('refresh-cw')} Coba lagi</button></div>`;
  drawIcons();
}

async function renderPage(route) {
  state.route = route;
  state.search = '';
  configureShell();
  const navItem = $(`[data-route="${route}"]`, $('#main-nav'));
  const activeLabel = navItem?.querySelector('span')?.textContent || ({ circular:'Circular Monitoring' }[route]) || 'My Profile';
  $('#breadcrumb-current').textContent = activeLabel;
  loadingPage();
  try {
    if (route === 'overview') await renderDashboard();
    else if (route === 'products') await renderProducts();
    else if (route === 'orders') await renderOrders();
    else if (route === 'waste') await renderWaste();
    else if (route === 'batches') await renderBatches();
    else if (route === 'distributions') await renderDistributions();
    else if (route === 'circular') await renderCircular();
    else if (route === 'reports') await renderReports();
    else if (route === 'profile') renderProfile();
    else renderError(new Error('Halaman tidak ditemukan.'));
  } catch (error) { renderError(error, route); }
  drawIcons();
}

async function getOverviewData() {
  if (isAdmin()) {
    const [products, orders, waste, batches, distributions] = await Promise.all([
      api('/api/products'), api('/api/orders'), api('/api/waste'), api('/api/compost/batches'), api('/api/compost/distributions')
    ]);
    return { products, orders, waste, batches, distributions };
  }
  if (isFarm()) {
    const [dashboard, products, orders] = await Promise.all([api('/api/dashboard/naraya-farm'), api('/api/products'), api('/api/orders')]);
    return { dashboard, products, orders };
  }
  if (isKekancan()) {
    const [dashboard, products, waste] = await Promise.all([api('/api/dashboard/hotel-kencana'), api('/api/products'), api('/api/waste')]);
    return { dashboard, products, orders: dashboard.orders || [], waste };
  }
  const [dashboard, waste, batches, distributions] = await Promise.all([
    api('/api/dashboard/rumah-kompos'), api('/api/waste'), api('/api/compost/batches'), api('/api/compost/distributions')
  ]);
  return { dashboard, waste, batches, distributions };
}
function activityRows(data) {
  let items = [];
  (data.orders || []).slice(0,3).forEach(o => items.push({ icon:'clipboard-list', title:`Pesanan ${o.order_code}`, sub:`${statusLabels[o.status] || o.status} · ${dateTime(o.created_at)}`, value:money(o.total_amount) }));
  (data.waste || []).slice(0,2).forEach(w => items.push({ icon:'leaf', title:`Limbah ${w.shipment_code}`, sub:`${number(w.weight_kg,1)} kg · ${dateTime(w.created_at)}`, value:statusLabels[w.status] || w.status }));
  (data.batches || []).slice(0,2).forEach(b => items.push({ icon:'recycle', title:`Batch ${b.batch_code}`, sub:`Input ${number(b.input_weight_kg,1)} kg`, value:statusLabels[b.status] || b.status }));
  (data.distributions || []).slice(0,2).forEach(d => items.push({ icon:'truck', title:`Distribusi ${d.distribution_code}`, sub:`${number(d.quantity_kg,1)} kg kompos`, value:statusLabels[d.status] || d.status }));
  return items.slice(0,5);
}
function chartFor(data) {
  let values = [];
  let label = 'Aktivitas tercatat';
  if (data.orders?.length) {
    label = 'Pesanan berdasarkan status';
    const groups = {};
    data.orders.forEach(row => groups[statusLabels[row.status] || row.status] = (groups[statusLabels[row.status] || row.status] || 0) + 1);
    values = Object.entries(groups).slice(0,6).map(([name, value]) => ({ name, value }));
  } else if (data.batches?.length) {
    label = 'Batch kompos berdasarkan status';
    const groups = {};
    data.batches.forEach(row => groups[statusLabels[row.status] || row.status] = (groups[statusLabels[row.status] || row.status] || 0) + 1);
    values = Object.entries(groups).slice(0,6).map(([name, value]) => ({ name, value }));
  } else if (data.products?.length) {
    label = 'Stok produk teratas (kg)';
    values = [...data.products].sort((a,b) => Number(b.stock)-Number(a.stock)).slice(0,6).map(p => ({ name:p.name, value:Number(p.stock) }));
  }
  if (!values.length) return `<div class="chart-wrap">${emptyState('Belum ada aktivitas', 'Grafik muncul setelah data transaksi atau operasional tersedia.', 'chart-no-axes-combined')}</div>`;
  const max = Math.max(...values.map(v => v.value), 1);
  return `<div class="chart-wrap"><div class="mini-bars">${values.map(v => `<div class="mini-bar-group"><div class="mini-bar" style="height:${Math.max(5, v.value/max*92)}%" title="${esc(v.name)}: ${number(v.value,1)}"></div><span class="mini-bar-label">${esc(v.name.length > 9 ? v.name.slice(0,8)+'…' : v.name)}</span></div>`).join('')}</div><div class="chart-legend"><span><i class="legend-dot"></i>${esc(label)}</span></div></div>`;
}

async function renderDashboard() {
  const data = await getOverviewData();
  state.cache.overview = data;
  const org = orgInfo();
  let stats = [];
  if (isAdmin()) {
    const totalWaste = data.waste.reduce((s,r)=>s+Number(r.weight_kg||0),0);
    const compostInput = data.batches.reduce((s,r)=>s+Number(r.input_weight_kg||0),0);
    const distributed = data.distributions.reduce((s,r)=>s+Number(r.quantity_kg||0),0);
    stats = [
      statCard('Produk terdaftar', number(data.products.length), 'Katalog seluruh sistem', 'package','green'),
      statCard('Pesanan tercatat', number(data.orders.length), 'Pengadaan antarorganisasi', 'clipboard-list','blue'),
      statCard('Limbah organik', `${number(totalWaste,1)} <small>kg</small>`, 'Total shipment tercatat', 'leaf','amber'),
      statCard('Kompos terdistribusi', `${number(distributed,1)} <small>kg</small>`, `${number(compostInput,1)} kg input batch`, 'recycle','purple')
    ];
  } else if (isFarm()) {
    const d = data.dashboard;
    stats = [statCard('Produk pertanian', number(d.product_count), 'Produk di katalog farm', 'package','green'), statCard('Stok menipis', number(d.low_stock?.length || 0), 'Perlu perhatian', 'alert-triangle','amber'), statCard('Pesanan menunggu', number(d.pending_orders), 'Perlu diproses', 'clipboard-list','blue'), statCard('Kompos diterima', `${number(d.compost_received_kg,1)} <small>kg</small>`, 'Distribusi tercatat', 'recycle','purple')];
  } else if (isKekancan()) {
    const d = data.dashboard;
    const total = (data.orders || []).reduce((s,r)=>s+Number(r.total_amount||0),0);
    stats = [statCard('Pesanan pengadaan', number(data.orders.length), 'Pesanan terbaru dari API', 'clipboard-list','blue'), statCard('Nilai pesanan', money(total), 'Dari daftar pesanan terbaru', 'wallet','green'), statCard('Limbah menunggu', number(d.waste_pending), 'Menunggu penjemputan', 'leaf','amber'), statCard('Limbah tercatat', `${number(d.waste_total_kg,1)} <small>kg</small>`, 'Total berat shipment', 'recycle','purple')];
  } else {
    const d = data.dashboard;
    stats = [statCard('Limbah diterima', `${number(d.incoming_waste_kg,1)} <small>kg</small>`, 'Received, processing, processed', 'leaf','green'), statCard('Batch aktif', number(d.active_batches?.length || 0), 'Dalam proses pengolahan', 'layers-3','blue'), statCard('Kompos siap', `${number(d.ready_compost_kg,1)} <small>kg</small>`, 'Siap untuk distribusi', 'package-check','amber'), statCard('Distribusi tercatat', number(data.distributions.length), 'Riwayat distribusi', 'truck','purple')];
  }
  const activities = activityRows(data);
  const actions = isKekancan() || isAdmin() ? `<button class="btn btn-primary btn-sm" data-action="new-order">${icon('plus')} Buat pengadaan</button>` : '';
  $('#page-content').innerHTML = `${pageHead(org.kicker, `Selamat datang, ${state.user.name.split(' ')[0]}`, 'Ringkasan aktivitas dan performa operasional organisasi Anda.', actions)}
    <section class="hero-banner"><div class="hero-copy"><span class="org-pill">${icon(org.icon)} ${esc(org.name)}</span><div class="hero-label">NARAYA CIRCULAR ECOSYSTEM</div><h2>Better flow. Better future.</h2><p>Kelola aktivitas hari ini dan jaga setiap proses dalam rantai sirkular tetap terhubung.</p></div><div class="hero-side"><b>${new Date().toLocaleDateString('id-ID',{day:'2-digit',month:'short'})}</b><span>${new Date().toLocaleDateString('id-ID',{weekday:'long',year:'numeric'})}</span></div></section>
    <section class="stat-grid">${stats.join('')}</section>
    <section class="dashboard-grid"><article class="panel"><div class="panel-head"><div><div class="panel-title">Operational snapshot</div><div class="panel-subtitle">Visualisasi berdasarkan data yang tersedia di database</div></div><span class="tag">LIVE DATA</span></div>${chartFor(data)}</article>
    <article class="panel"><div class="panel-head"><div><div class="panel-title">Aktivitas terbaru</div><div class="panel-subtitle">Aktivitas yang tercatat melalui API</div></div></div><div class="activity-list">${activities.length ? activities.map(item => `<div class="activity-row"><span class="activity-icon">${icon(item.icon)}</span><span class="activity-meta"><b>${esc(item.title)}</b><small>${esc(item.sub)}</small></span><span class="activity-value">${esc(item.value)}</span></div>`).join('') : emptyState('Belum ada aktivitas', 'Aktivitas akan ditampilkan ketika transaksi baru dibuat.')}</div></article></section>
    <section class="panel"><div class="panel-head"><div><div class="panel-title">Quick access</div><div class="panel-subtitle">Lanjutkan pekerjaan pada modul operasional</div></div></div><div class="quick-access-grid">${quickAccessCards().join('')}</div></section>`;
}
function quickAccessCards() {
  const cards = [
    ...(isAdmin()||isFarm()||isKekancan() ? [{id:'products',name:'Produk & Stok',desc:'Lihat katalog dan ketersediaan',icon:'package'}] : []),
    ...(isAdmin()||isFarm()||isKekancan() ? [{id:'orders',name:'Pengadaan',desc:'Pantau alur pemesanan produk',icon:'clipboard-list'}] : []),
    ...(isAdmin()||isKekancan()||isCompost() ? [{id:'waste',name:'Limbah Organik',desc:'Catat dan proses pengiriman limbah',icon:'leaf'}] : []),
    ...(isAdmin()||isCompost() ? [{id:'batches',name:'Batch Kompos',desc:'Kelola pengolahan kompos',icon:'layers-3'}] : [])
  ];
  return cards.map(c => `<button class="quick-card" data-route="${c.id}"><span>${icon(c.icon)}</span><b>${c.name}</b><small>${c.desc}</small>${icon('arrow-up-right')}</button>`);
}

async function renderProducts() {
  const products = await api('/api/products');
  state.cache.products = products;
  const canManage = isAdmin() || isFarm();
  const actions = canManage ? `<button class="btn btn-primary btn-sm" data-action="add-product">${icon('plus')} Tambah produk</button>` : '';
  const rows = products.map(p => `<tr data-search="${esc(`${p.name} ${p.category} ${p.description||''}`.toLowerCase())}"><td><span class="cell-primary">${esc(p.name)}</span><span class="cell-secondary">SKU #${p.id}</span></td><td>${esc(p.category || '—')}</td><td>${money(p.price)}</td><td>${number(p.stock,1)} ${esc(p.unit)}</td><td>${Number(p.stock)<=Number(p.low_stock_threshold) ? '<span class="status-badge pending">Stok menipis</span>' : '<span class="status-badge completed">Tersedia</span>'}</td><td>${canManage ? `<button class="table-action" data-action="edit-product" data-id="${p.id}" title="Edit">${icon('pencil')}</button> <button class="table-action" data-action="delete-product" data-id="${p.id}" title="Hapus">${icon('trash-2')}</button>` : '<span class="muted-text">Read only</span>'}</td></tr>`);
  $('#page-content').innerHTML = `${pageHead('PRODUCT CATALOG','Products & Inventory','Pantau harga, ketersediaan, dan stok produk pertanian.',actions)}
    <section class="stat-grid">${statCard('Total produk',number(products.length),'Produk dalam katalog','package','green')}${statCard('Stok tersedia',`${number(products.reduce((s,p)=>s+Number(p.stock||0),0),1)} <small>unit</small>`,'Akumulasi stok seluruh produk','boxes','blue')}${statCard('Stok menipis',number(products.filter(p=>Number(p.stock)<=Number(p.low_stock_threshold)).length),'Di bawah ambang minimum','alert-triangle','amber')}${statCard('Rata-rata harga',money(products.length?products.reduce((s,p)=>s+Number(p.price||0),0)/products.length:0),'Harga per item katalog','tag','purple')}</section>
    <section class="panel"><div class="panel-head"><div><div class="panel-title">Product catalog</div><div class="panel-subtitle">Data produk diambil langsung dari database naraya_circular</div></div><span class="tag">${products.length} ITEMS</span></div><div class="table-toolbar"><label class="search-field">${icon('search')}<input id="table-search" type="search" placeholder="Cari nama atau kategori produk…"></label><select class="filter-select" id="stock-filter"><option value="all">Semua stok</option><option value="low">Stok menipis</option><option value="available">Tersedia</option></select></div><div id="products-table">${renderTable(['Produk','Kategori','Harga','Stok','Ketersediaan','Aksi'],rows,'Belum ada produk','Tambahkan produk untuk mulai menggunakan katalog.')}</div><div class="table-foot"><span>Menampilkan ${products.length} produk</span><span>Source: MySQL · products</span></div></section>`;
  $('#table-search').addEventListener('input', filterProducts);
  $('#stock-filter').addEventListener('change', filterProducts);
}
function filterProducts() {
  const q = $('#table-search').value.toLowerCase(); const filter = $('#stock-filter').value;
  $$('#products-table tbody tr').forEach(row => {
    const product = (state.cache.products || []).find(p => row.querySelector('[data-action="edit-product"]')?.dataset.id == p.id || row.querySelector('[data-action="delete-product"]')?.dataset.id == p.id || row.textContent.includes(p.name));
    const matchText = row.dataset.search.includes(q);
    const matchStock = !product || filter==='all' || (filter==='low' ? Number(product.stock)<=Number(product.low_stock_threshold) : Number(product.stock)>Number(product.low_stock_threshold));
    row.hidden = !(matchText && matchStock);
  });
}

function openModal(title, subtitle, body, onSubmit, submitLabel = 'Simpan') {
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal-backdrop" data-modal-backdrop><form class="modal" id="active-modal-form"><div class="modal-head"><div><h3>${esc(title)}</h3><p>${esc(subtitle)}</p></div><button type="button" class="modal-close" data-action="close-modal">${icon('x')}</button></div><div class="modal-body">${body}</div><div class="modal-actions"><button type="button" class="btn-outline" data-action="close-modal">Batal</button><button type="submit" class="btn btn-primary btn-sm">${esc(submitLabel)}</button></div></form></div>`;
  drawIcons(root);
  $('#active-modal-form').addEventListener('submit', async event => {
    event.preventDefault();
    const submit = $('button[type="submit"]', event.currentTarget); submit.disabled = true; submit.textContent = 'Menyimpan…';
    try { await onSubmit(new FormData(event.currentTarget)); root.innerHTML = ''; }
    catch (error) { toast(error.message, 'error'); submit.disabled = false; submit.textContent = submitLabel; }
  });
  $('[data-modal-backdrop]', root).addEventListener('click', e => { if (e.target === e.currentTarget) root.innerHTML = ''; });
}
function closeModal() { $('#modal-root').innerHTML = ''; }

function productForm(product = {}) {
  const editing = Boolean(product.id);
  const body = `<div class="form-grid"><div class="form-field full"><label>Nama produk *</label><input name="name" required value="${esc(product.name||'')}" placeholder="Contoh: Selada hidroponik"></div><div class="form-field"><label>Kategori</label><input name="category" value="${esc(product.category||'Sayuran')}"></div><div class="form-field"><label>Satuan *</label><select name="unit"><option value="kg" ${product.unit==='kg'?'selected':''}>Kilogram (kg)</option><option value="pcs" ${product.unit==='pcs'?'selected':''}>Pieces (pcs)</option><option value="ikat" ${product.unit==='ikat'?'selected':''}>Ikat</option></select></div><div class="form-field"><label>Harga per satuan (Rp) *</label><input name="price" type="number" min="0" step="1" required value="${esc(product.price??0)}"></div><div class="form-field"><label>Stok saat ini</label><input name="stock" type="number" min="0" step="0.1" value="${esc(product.stock??0)}"></div><div class="form-field"><label>Ambang stok minimum</label><input name="low_stock_threshold" type="number" min="0" step="0.1" value="${esc(product.low_stock_threshold??10)}"></div><div class="form-field full"><label>Deskripsi</label><textarea name="description" placeholder="Deskripsi singkat produk">${esc(product.description||'')}</textarea></div></div>`;
  openModal(editing?'Edit produk':'Tambah produk', 'Lengkapi detail produk pertanian.', body, async form => {
    const payload = Object.fromEntries(form.entries());
    ['price','stock','low_stock_threshold'].forEach(k=>payload[k]=Number(payload[k]||0));
    if (editing) await api(`/api/products/${product.id}`, { method:'PUT', body:payload });
    else await api('/api/products', { method:'POST', body:payload });
    toast(editing?'Produk berhasil diperbarui.':'Produk berhasil ditambahkan.'); renderPage('products');
  });
}

async function renderOrders() {
  const orders = await api('/api/orders');
  state.cache.orders = orders;
  const canCreate = isAdmin() || isKekancan();
  const canUpdate = isAdmin() || isFarm();
  const actions = canCreate ? `<button class="btn btn-primary btn-sm" data-action="new-order">${icon('plus')} Buat pengadaan</button>` : '';
  const rows = orders.map(o=>`<tr><td><span class="cell-primary">${esc(o.order_code)}</span><span class="cell-secondary">${dateTime(o.created_at)}</span></td><td>${esc(o.created_by||'—')}</td><td>${money(o.total_amount)}</td><td>${statusBadge(o.status)}</td><td><button class="table-action" data-action="order-detail" data-id="${o.id}" title="Lihat detail">${icon('eye')}</button> ${canUpdate?`<button class="table-action" data-action="order-status" data-id="${o.id}" data-status="${esc(o.status)}" title="Ubah status">${icon('arrow-left-right')}</button>`:''}</td></tr>`);
  const total = orders.reduce((s,o)=>s+Number(o.total_amount||0),0);
  $('#page-content').innerHTML = `${pageHead('PROCUREMENT & ORDERS','Orders & Procurement','Kelola pengadaan produk dari Naraya Farm ke Kekancan Group.',actions)}<section class="stat-grid">${statCard('Total pesanan',number(orders.length),'Semua pesanan tercatat','clipboard-list','blue')}${statCard('Menunggu',number(orders.filter(o=>o.status==='pending').length),'Perlu tindak lanjut','clock','amber')}${statCard('Selesai',number(orders.filter(o=>['completed','delivered'].includes(o.status)).length),'Terkirim atau selesai','check-circle-2','green')}${statCard('Nilai transaksi',money(total),'Akumulasi nilai pesanan','wallet','purple')}</section><section class="panel"><div class="panel-head"><div><div class="panel-title">Procurement records</div><div class="panel-subtitle">Pengadaan antarorganisasi — bukan data penjualan hotel</div></div><span class="tag">${orders.length} ORDERS</span></div><div class="table-toolbar"><label class="search-field">${icon('search')}<input id="order-search" type="search" placeholder="Cari kode pesanan atau pembuat…"></label><select id="order-filter" class="filter-select"><option value="all">Semua status</option>${Object.entries(statusLabels).filter(([k])=>['pending','confirmed','processing','ready_to_ship','shipped','delivered','completed','cancelled'].includes(k)).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></div><div id="orders-table">${renderTable(['Kode pesanan','Dibuat oleh','Total','Status','Aksi'],rows,'Belum ada pesanan','Pesanan pengadaan yang dibuat Kekancan Group akan muncul di sini.')}</div><div class="table-foot"><span>${orders.length} pesanan ditemukan</span><span>Source: MySQL · orders</span></div></section>`;
  $('#order-search').addEventListener('input', filterOrders); $('#order-filter').addEventListener('change', filterOrders);
}
function filterOrders() {
  const q=$('#order-search').value.toLowerCase(), f=$('#order-filter').value;
  $$('#orders-table tbody tr').forEach(row=>{const st=Object.keys(statusLabels).find(k=>row.querySelector(`.status-badge.${k}`));row.hidden=!(row.textContent.toLowerCase().includes(q)&&(f==='all'||st===f));});
}
async function createOrderModal() {
  const products = await api('/api/products');
  state.orderCart = [];
  const available = products.filter(p=>Number(p.stock)>0);
  const body = `<div class="inline-note">Pilih produk dan jumlah yang dibutuhkan. Harga serta subtotal dihitung dari katalog Naraya Farm yang aktif.</div><div class="form-grid" style="margin-top:13px"><div class="form-field full"><label>Produk</label><select id="cart-product">${available.map(p=>`<option value="${p.id}">${esc(p.name)} — ${money(p.price)}/${esc(p.unit)} (stok ${number(p.stock,1)})</option>`).join('')}</select></div><div class="form-field"><label>Jumlah</label><input id="cart-quantity" type="number" min="0.1" step="0.1" value="1"></div><div class="form-field" style="justify-content:flex-end"><button type="button" id="cart-add" class="btn-outline">${icon('plus')} Tambahkan item</button></div><div class="form-field full"><label>Catatan pengadaan</label><textarea id="order-notes" placeholder="Catatan pengiriman atau kebutuhan hotel"></textarea></div></div><div class="order-cart" id="order-cart-view">${cartMarkup()}</div>`;
  openModal('Buat pengadaan baru','Buat pesanan produk kepada Naraya Farm.',body,async()=>{
    if (!state.orderCart.length) throw new Error('Tambahkan minimal satu produk ke pesanan.');
    const notes=$('#order-notes')?.value||'';
    const result=await api('/api/orders',{method:'POST',body:{notes,items:state.orderCart.map(i=>({product_id:i.id,quantity:i.quantity}))}});
    toast(`Pesanan ${result.order_code} berhasil dibuat.`); state.orderCart=[]; renderPage('orders');
  },'Kirim pengadaan');
  $('#cart-add').addEventListener('click',()=>{
    const id=Number($('#cart-product').value), qty=Number($('#cart-quantity').value), p=available.find(x=>Number(x.id)===id);
    if(!p||qty<=0){toast('Pilih produk dan jumlah yang valid.','error');return;}
    const current=state.orderCart.find(i=>i.id===id); const next=(current?.quantity||0)+qty;
    if(next>Number(p.stock)){toast(`Stok ${p.name} tidak mencukupi.`,'error');return;}
    if(current)current.quantity=next;else state.orderCart.push({id:p.id,name:p.name,unit:p.unit,price:Number(p.price),quantity:qty});
    $('#order-cart-view').innerHTML=cartMarkup();
  });
  $('#order-cart-view').addEventListener('click',e=>{const btn=e.target.closest('[data-remove-cart]');if(btn){state.orderCart=state.orderCart.filter(i=>i.id!==Number(btn.dataset.removeCart));$('#order-cart-view').innerHTML=cartMarkup();}});
}
function cartMarkup(){
  if(!state.orderCart.length)return '<div class="muted-text">Belum ada item yang ditambahkan.</div>';
  const total=state.orderCart.reduce((s,i)=>s+i.quantity*i.price,0);
  return `${state.orderCart.map(i=>`<div class="cart-row"><span><b>${esc(i.name)}</b><br><small>${number(i.quantity,1)} ${esc(i.unit)} × ${money(i.price)}</small></span><b>${money(i.quantity*i.price)}</b><button type="button" data-remove-cart="${i.id}" aria-label="Hapus item">×</button></div>`).join('')}<div class="cart-total"><span>Estimasi total</span><b>${money(total)}</b></div>`;
}
async function showOrderDetail(id){
  const order=await api(`/api/orders/${id}`);
  const items=(order.items||[]).map(i=>`<tr><td>${esc(i.product_name)}</td><td>${number(i.quantity,1)}</td><td>${money(i.unit_price)}</td><td>${money(i.subtotal)}</td></tr>`);
  const body=`<div class="report-kpi"><div><small>Kode pesanan</small><b style="font-size:12px">${esc(order.order_code)}</b></div><div><small>Status</small><b style="font-size:12px">${esc(statusLabels[order.status]||order.status)}</b></div><div><small>Total</small><b style="font-size:12px">${money(order.total_amount)}</b></div></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Produk</th><th>Jumlah</th><th>Harga</th><th>Subtotal</th></tr></thead><tbody>${items.join('')}</tbody></table></div><p class="muted-text" style="margin-top:13px">Catatan: ${esc(order.notes||'Tidak ada catatan')} · Dibuat ${dateTime(order.created_at)}</p>`;
  openModal('Detail pengadaan','Informasi item dan nilai pesanan.',body,async()=>{},'Tutup');
  const submit=$('#active-modal-form button[type="submit"]'); submit.type='button'; submit.addEventListener('click',closeModal);
  $('.modal-actions .btn-outline').addEventListener('click',closeModal);
}
async function changeOrderStatus(id,current){
  const statuses=['confirmed','processing','ready_to_ship','shipped','delivered','completed','cancelled'];
  const body=`<div class="form-field"><label>Status pesanan saat ini</label><div>${statusBadge(current)}</div></div><div class="form-field" style="margin-top:14px"><label>Status baru</label><select name="status">${statuses.map(s=>`<option value="${s}" ${s===current?'selected':''}>${statusLabels[s]}</option>`).join('')}</select></div>`;
  openModal('Perbarui status pesanan','Perubahan status akan disimpan ke database.',body,async form=>{await api(`/api/orders/${id}/status`,{method:'PUT',body:{status:form.get('status')}});toast('Status pesanan berhasil diperbarui.');renderPage('orders');});
}

async function renderWaste(){
  const waste=await api('/api/waste');state.cache.waste=waste;
  const canCreate=isAdmin()||isKekancan(), canUpdate=isAdmin()||isCompost();
  const actions=canCreate?`<button class="btn btn-primary btn-sm" data-action="add-waste">${icon('plus')} Catat limbah</button>`:'';
  const rows=waste.map(w=>`<tr><td><span class="cell-primary">${esc(w.shipment_code)}</span><span class="cell-secondary">${dateTime(w.created_at)}</span></td><td>${esc(w.waste_type)}</td><td>${number(w.weight_kg,1)} kg</td><td>${statusBadge(w.status)}</td><td>${esc(w.recorded_by||'—')}</td><td>${canUpdate?`<button class="table-action" data-action="waste-status" data-id="${w.id}" data-status="${esc(w.status)}">${icon('arrow-left-right')}</button>`:'<span class="muted-text">Read only</span>'}</td></tr>`);
  const total=waste.reduce((s,w)=>s+Number(w.weight_kg||0),0);
  $('#page-content').innerHTML=`${pageHead('ORGANIC WASTE','Waste Management','Catat pengiriman limbah organik dan pantau proses penerimaan di Rumah Kompos.',actions)}<section class="stat-grid">${statCard('Total pengiriman',number(waste.length),'Shipment tercatat','truck','blue')}${statCard('Total berat',`${number(total,1)} <small>kg</small>`,'Akumulasi berat limbah','scale','green')}${statCard('Menunggu proses',number(waste.filter(w=>['recorded','scheduled','picked_up'].includes(w.status)).length),'Belum diterima / diproses','clock','amber')}${statCard('Selesai diproses',number(waste.filter(w=>w.status==='processed').length),'Status processed','check-circle-2','purple')}</section><section class="panel"><div class="panel-head"><div><div class="panel-title">Organic waste shipments</div><div class="panel-subtitle">Alur pencatatan limbah dari aktivitas rantai pasok</div></div><span class="tag">${waste.length} SHIPMENTS</span></div>${renderTable(['Kode shipment','Jenis limbah','Berat','Status','Dicatat oleh','Aksi'],rows,'Belum ada shipment limbah','Shipment limbah organik akan muncul setelah dicatat.') }<div class="table-foot"><span>${waste.length} shipment ditemukan</span><span>Source: MySQL · waste_shipments</span></div></section>`;
}
function addWasteModal(){
  const body=`<div class="form-grid"><div class="form-field full"><label>Jenis limbah organik *</label><select name="waste_type"><option>Sisa makanan</option><option>Sisa sayuran dan buah</option><option>Campuran limbah dapur</option><option>Limbah pertanian</option><option>Lainnya</option></select></div><div class="form-field"><label>Berat limbah (kg) *</label><input name="weight_kg" type="number" min="0.1" step="0.1" required placeholder="Contoh: 45"></div><div class="form-field full"><label>Catatan</label><textarea name="notes" placeholder="Asal limbah, jadwal, atau informasi tambahan"></textarea></div></div>`;
  openModal('Catat limbah organik','Buat catatan shipment untuk diteruskan ke Rumah Kompos.',body,async form=>{const payload=Object.fromEntries(form.entries());payload.weight_kg=Number(payload.weight_kg);const result=await api('/api/waste',{method:'POST',body:payload});toast(`Shipment ${result.shipment_code} berhasil dicatat.`);renderPage('waste');});
}
async function changeWasteStatus(id,current){
  const statuses=['scheduled','picked_up','received','processing','processed','rejected'];
  const body=`<div class="form-field"><label>Status saat ini</label><div>${statusBadge(current)}</div></div><div class="form-field" style="margin-top:14px"><label>Status baru</label><select name="status">${statuses.map(s=>`<option value="${s}" ${s===current?'selected':''}>${statusLabels[s]}</option>`).join('')}</select></div>`;
  openModal('Update status limbah','Perbarui hasil pemeriksaan atau penerimaan limbah.',body,async form=>{await api(`/api/waste/${id}/status`,{method:'PUT',body:{status:form.get('status')}});toast('Status limbah berhasil diperbarui.');renderPage('waste');});
}

async function renderBatches(){
  const batches=await api('/api/compost/batches');state.cache.batches=batches;
  const canManage=isAdmin()||isCompost();
  const actions=canManage?`<button class="btn btn-primary btn-sm" data-action="add-batch">${icon('plus')} Buat batch</button>`:'';
  const rows=batches.map(b=>`<tr><td><span class="cell-primary">${esc(b.batch_code)}</span><span class="cell-secondary">${dateTime(b.created_at)}</span></td><td>${number(b.input_weight_kg,1)} kg</td><td>${b.output_weight_kg==null?'—':`${number(b.output_weight_kg,1)} kg`}</td><td>${statusBadge(b.status)}</td><td>${dateOnly(b.estimated_finished_at)}</td><td>${canManage?`<button class="table-action" data-action="batch-status" data-id="${b.id}" data-status="${esc(b.status)}" data-output="${esc(b.output_weight_kg??'')}">${icon('pencil')}</button>`:'<span class="muted-text">Read only</span>'}</td></tr>`);
  const input=batches.reduce((s,b)=>s+Number(b.input_weight_kg||0),0),output=batches.reduce((s,b)=>s+Number(b.output_weight_kg||0),0);
  $('#page-content').innerHTML=`${pageHead('COMPOST PRODUCTION','Compost Batch Management','Kelola batch pengolahan, berat bahan masuk, hasil kompos, dan kematangan.',actions)}<section class="stat-grid">${statCard('Total batch',number(batches.length),'Batch tercatat','layers-3','green')}${statCard('Bahan masuk',`${number(input,1)} <small>kg</small>`,'Input ke batch kompos','scale','blue')}${statCard('Hasil kompos',`${number(output,1)} <small>kg</small>`,'Output yang tercatat','recycle','purple')}${statCard('Siap distribusi',number(batches.filter(b=>b.status==='ready_for_distribution').length),'Batch siap dikirim','package-check','amber')}</section><section class="panel"><div class="panel-head"><div><div class="panel-title">Compost production batches</div><div class="panel-subtitle">Progres produksi pupuk kompos</div></div><span class="tag">${batches.length} BATCHES</span></div>${renderTable(['Kode batch','Bahan masuk','Hasil kompos','Status','Estimasi selesai','Aksi'],rows,'Belum ada batch kompos','Buat batch baru setelah bahan organik diterima.') }<div class="table-foot"><span>${batches.length} batch ditemukan</span><span>Source: MySQL · compost_batches</span></div></section>`;
}
function addBatchModal(){
  const body=`<div class="form-grid"><div class="form-field full"><label>Berat bahan masuk (kg) *</label><input name="input_weight_kg" type="number" min="0.1" step="0.1" required placeholder="Contoh: 45"></div><div class="form-field full"><label>Catatan proses</label><textarea name="notes" placeholder="Sumber bahan, komposisi, atau metode pengolahan"></textarea></div></div>`;
  openModal('Buat batch kompos','Catat bahan organik yang mulai diproses.',body,async form=>{const payload=Object.fromEntries(form.entries());payload.input_weight_kg=Number(payload.input_weight_kg);const result=await api('/api/compost/batches',{method:'POST',body:payload});toast(`Batch ${result.batch_code} berhasil dibuat.`);renderPage('batches');});
}
async function changeBatchStatus(id,current,output){
  const statuses=['processing','matured','ready_for_distribution','distributed'];
  const body=`<div class="form-grid"><div class="form-field full"><label>Status baru</label><select name="status">${statuses.map(s=>`<option value="${s}" ${s===current?'selected':''}>${statusLabels[s]}</option>`).join('')}</select></div><div class="form-field"><label>Berat hasil kompos (kg)</label><input name="output_weight_kg" type="number" min="0" step="0.1" value="${esc(output)}" placeholder="Opsional"></div><div class="form-field"><label>Estimasi selesai</label><input name="estimated_finished_at" type="datetime-local"></div></div>`;
  openModal('Perbarui batch kompos','Masukkan output saat tersedia dan perbarui tahap pengolahan.',body,async form=>{const payload=Object.fromEntries(form.entries());payload.output_weight_kg=payload.output_weight_kg===''?null:Number(payload.output_weight_kg);if(!payload.estimated_finished_at)delete payload.estimated_finished_at;else payload.estimated_finished_at=payload.estimated_finished_at.replace('T',' ');await api(`/api/compost/batches/${id}`,{method:'PUT',body:payload});toast('Batch berhasil diperbarui.');renderPage('batches');});
}

async function renderDistributions(){
  const [distributions,batches]=await Promise.all([api('/api/compost/distributions'),api('/api/compost/batches')]);state.cache.distributions=distributions;state.cache.batches=batches;
  const actions=`<button class="btn btn-primary btn-sm" data-action="add-distribution">${icon('plus')} Catat distribusi</button>`;
  const rows=distributions.map(d=>`<tr><td><span class="cell-primary">${esc(d.distribution_code)}</span><span class="cell-secondary">${dateTime(d.distributed_at)}</span></td><td>${esc((batches.find(b=>Number(b.id)===Number(d.batch_id))||{}).batch_code||`Batch #${d.batch_id}`)}</td><td>${number(d.quantity_kg,1)} kg</td><td>${statusBadge(d.status)}</td><td>${esc(d.notes||'—')}</td></tr>`);
  const total=distributions.reduce((s,d)=>s+Number(d.quantity_kg||0),0);
  $('#page-content').innerHTML=`${pageHead('COMPOST LOGISTICS','Compost Distribution','Catat distribusi pupuk kompos yang dikirim kembali ke Naraya Farm.',actions)}<section class="stat-grid">${statCard('Total distribusi',number(distributions.length),'Pengiriman tercatat','truck','blue')}${statCard('Total kompos',`${number(total,1)} <small>kg</small>`,'Akumulasi distribusi','recycle','green')}${statCard('Menunggu diterima',number(distributions.filter(d=>d.status==='sent').length),'Status sent','clock','amber')}${statCard('Sudah diterima',number(distributions.filter(d=>d.status==='received').length),'Status received','check-circle-2','purple')}</section><section class="panel"><div class="panel-head"><div><div class="panel-title">Distribution records</div><div class="panel-subtitle">Pengiriman kompos dari Rumah Kompos ke Naraya Farm</div></div><span class="tag">${distributions.length} RECORDS</span></div>${renderTable(['Kode distribusi','Batch sumber','Kuantitas','Status','Catatan'],rows,'Belum ada distribusi','Catat distribusi ketika kompos siap dikirim.') }<div class="table-foot"><span>${distributions.length} distribusi ditemukan</span><span>Source: MySQL · compost_distributions</span></div></section>`;
}
function addDistributionModal(){
  const batches=(state.cache.batches||[]).filter(b=>['matured','ready_for_distribution'].includes(b.status));
  if(!batches.length){toast('Belum ada batch berstatus matang atau siap distribusi.','error');return;}
  const body=`<div class="form-grid"><div class="form-field full"><label>Batch kompos *</label><select name="batch_id">${batches.map(b=>`<option value="${b.id}">${esc(b.batch_code)} — ${statusLabels[b.status]} (${number(b.output_weight_kg||0,1)} kg)</option>`).join('')}</select></div><div class="form-field"><label>Jumlah distribusi (kg) *</label><input name="quantity_kg" type="number" min="0.1" step="0.1" required></div><div class="form-field full"><label>Catatan</label><textarea name="notes" placeholder="Tujuan atau catatan pengiriman"></textarea></div></div>`;
  openModal('Catat distribusi kompos','Catat berat kompos yang dikirim ke Naraya Farm.',body,async form=>{const payload=Object.fromEntries(form.entries());payload.batch_id=Number(payload.batch_id);payload.quantity_kg=Number(payload.quantity_kg);const result=await api('/api/compost/distributions',{method:'POST',body:payload});toast(`Distribusi ${result.distribution_code} berhasil dicatat.`);renderPage('distributions');});
}

async function renderCircular(){
  if(!isAdmin())throw new Error('Circular Monitoring hanya tersedia untuk Super Admin.');
  const [products,orders,waste,batches,distributions]=await Promise.all([api('/api/products'),api('/api/orders'),api('/api/waste'),api('/api/compost/batches'),api('/api/compost/distributions')]);
  const stock=products.reduce((s,p)=>s+Number(p.stock||0),0), orderTotal=orders.reduce((s,o)=>s+Number(o.total_amount||0),0), wasteKg=waste.reduce((s,w)=>s+Number(w.weight_kg||0),0), inputKg=batches.reduce((s,b)=>s+Number(b.input_weight_kg||0),0), outputKg=batches.reduce((s,b)=>s+Number(b.output_weight_kg||0),0), distributedKg=distributions.reduce((s,d)=>s+Number(d.quantity_kg||0),0);
  const flow=[
    {icon:'sprout',title:'Naraya Farm',sub:'Produk & stok',value:`${number(stock,1)} kg*`},
    {icon:'package-check',title:'Kekancan Group',sub:'Pengadaan',value:`${orders.length} pesanan`},
    {icon:'hotel',title:'Kebutuhan hotel',sub:'Tujuan suplai',value:'Melalui Kekancan'},
    {icon:'leaf',title:'Limbah organik',sub:'Shipment tercatat',value:`${number(wasteKg,1)} kg`},
    {icon:'recycle',title:'Rumah Kompos',sub:'Input batch',value:`${number(inputKg,1)} kg`},
    {icon:'tractor',title:'Kembali ke farm',sub:'Kompos dikirim',value:`${number(distributedKg,1)} kg`}
  ];
  const statusRows=[['Katalog produk',number(products.length)],['Pesanan pengadaan',number(orders.length)],['Nilai pesanan',money(orderTotal)],['Limbah organik tercatat',`${number(wasteKg,1)} kg`],['Input batch kompos',`${number(inputKg,1)} kg`],['Output kompos tercatat',`${number(outputKg,1)} kg`],['Kompos didistribusikan',`${number(distributedKg,1)} kg`]];
  $('#page-content').innerHTML=`${pageHead('SYSTEM-WIDE VISIBILITY','Circular Economy Monitoring','Pantau perpindahan produk, pengadaan, limbah, produksi kompos, dan distribusi berdasarkan data aktual.')}
    <section class="hero-banner"><div class="hero-copy"><span class="org-pill">${icon('globe-2')} GLOBAL OPERATIONS</span><div class="hero-label">CIRCULAR ECONOMY LOOP</div><h2>From farm to supply, back to soil.</h2><p>Jejak operasional lintas organisasi dalam satu ekosistem terintegrasi.</p></div><div class="hero-side"><b>${number(distributedKg,1)} kg</b><span>Kompos terdistribusi</span></div></section>
    <section class="panel" style="margin-bottom:16px"><div class="panel-head"><div><div class="panel-title">End-to-end circular flow</div><div class="panel-subtitle">Alur proses utama dan ringkasan kuantitas dari database</div></div><span class="tag">LIVE DATABASE</span></div><div class="cycle-flow">${flow.map(f=>`<div class="cycle-step"><div class="cycle-step-icon">${icon(f.icon,20)}</div><b>${esc(f.title)}</b><small>${esc(f.sub)}</small><strong>${esc(f.value)}</strong></div>`).join('')}</div><div class="cycle-note">* Stok adalah akumulasi stok katalog, bukan total hasil produksi. Data hotel ditampilkan sebagai tujuan pemenuhan melalui Kekancan Group; hotel bukan akun organisasi terpisah di sistem.</div></section>
    <section class="dashboard-grid"><article class="panel"><div class="panel-head"><div><div class="panel-title">System data points</div><div class="panel-subtitle">Nilai yang tersedia dari tabel database asli</div></div></div><div class="activity-list">${statusRows.map(([k,v])=>`<div class="activity-row"><span class="activity-meta"><b>${esc(k)}</b></span><span class="activity-value">${esc(v)}</span></div>`).join('')}</div></article><article class="panel"><div class="panel-head"><div><div class="panel-title">Data integrity note</div><div class="panel-subtitle">Interpretasi metrik circularity</div></div></div><div style="padding:0 18px 18px"><div class="inline-note">Persentase pemanfaatan limbah belum dihitung karena struktur database awal belum menghubungkan setiap shipment limbah ke batch kompos tertentu. Menghitung rasio dari total global berisiko menghasilkan angka yang menyesatkan. Data berat limbah, input batch, output, dan distribusi tetap ditampilkan secara terpisah.</div><div style="margin-top:12px" class="inline-note">Data produksi pertanian per periode juga belum memiliki tabel pencatatan tersendiri. Karena itu, monitoring ini menggunakan stok katalog sebagai ketersediaan produk, bukan mengklaimnya sebagai hasil panen.</div></div></article></section>`;
}

async function getReportData(){
  const data={};
  if(isAdmin()||isFarm()||isKekancan()){data.products=await api('/api/products');data.orders=await api('/api/orders');}
  if(isAdmin()||isKekancan()||isCompost())data.waste=await api('/api/waste');
  if(isAdmin()||isFarm()||isCompost())data.batches=await api('/api/compost/batches');
  if(isAdmin()||isCompost())data.distributions=await api('/api/compost/distributions');
  return data;
}
async function renderReports(){
  const data=await getReportData();state.cache.reports=data;
  const products=data.products||[],orders=data.orders||[],waste=data.waste||[],batches=data.batches||[],dist=data.distributions||[];
  const rows=[];
  if(products.length)rows.push(['Produk terdaftar',products.length,'items']);
  if(orders.length)rows.push(['Nilai pengadaan',orders.reduce((s,o)=>s+Number(o.total_amount||0),0),'IDR']);
  if(waste.length)rows.push(['Limbah organik',waste.reduce((s,w)=>s+Number(w.weight_kg||0),0),'kg']);
  if(batches.length)rows.push(['Input produksi kompos',batches.reduce((s,b)=>s+Number(b.input_weight_kg||0),0),'kg']);
  if(batches.length)rows.push(['Output kompos',batches.reduce((s,b)=>s+Number(b.output_weight_kg||0),0),'kg']);
  if(dist.length)rows.push(['Kompos didistribusikan',dist.reduce((s,d)=>s+Number(d.quantity_kg||0),0),'kg']);
  const actions=`<button class="btn btn-primary btn-sm" data-action="export-report">${icon('download')} Export CSV</button>`;
  $('#page-content').innerHTML=`${pageHead('BUSINESS INTELLIGENCE','Reports & Analytics','Ringkasan indikator sesuai akses organisasi dan sumber data yang tersedia.',actions)}<section class="panel" style="margin-bottom:16px"><div class="panel-head"><div><div class="panel-title">Operational summary</div><div class="panel-subtitle">Tidak menggunakan angka simulasi atau data transaksi hardcoded</div></div><span class="tag">DATABASE SUMMARY</span></div><div class="report-kpi">${rows.slice(0,3).map(r=>`<div><small>${esc(r[0])}</small><b>${r[2]==='IDR'?money(r[1]):number(r[1],1)+' '+r[2]}</b></div>`).join('') || '<div class="inline-note">Belum ada data untuk ditampilkan.</div>'}</div>${renderTable(['Indikator','Nilai','Satuan'],rows.map(r=>`<tr><td class="cell-primary">${esc(r[0])}</td><td>${r[2]==='IDR'?money(r[1]):number(r[1],1)}</td><td>${esc(r[2])}</td></tr>`),'Belum ada data laporan','Data akan muncul setelah transaksi tercatat.') }<div class="table-foot"><span>${rows.length} indikator</span><span>Generated: ${dateTime(new Date())}</span></div></section><div class="inline-note">Catatan: modul laporan ini merangkum data yang tersedia pada tabel inti. Riwayat perubahan status, penjualan hotel terpisah, dan laporan produksi pertanian per periode belum tersedia pada backend sumber, sehingga tidak ditampilkan sebagai angka.</div>`;
}
function exportReport(){
  const data=state.cache.reports||{};const lines=[['Module','Record','Value','Unit']];
  (data.products||[]).forEach(p=>lines.push(['Product',p.name,p.stock,p.unit]));
  (data.orders||[]).forEach(o=>lines.push(['Procurement',o.order_code,o.total_amount,'IDR']));
  (data.waste||[]).forEach(w=>lines.push(['Waste',w.shipment_code,w.weight_kg,'kg']));
  (data.batches||[]).forEach(b=>lines.push(['Compost Batch',b.batch_code,b.input_weight_kg,'kg input']));
  (data.distributions||[]).forEach(d=>lines.push(['Compost Distribution',d.distribution_code,d.quantity_kg,'kg']));
  const csv=lines.map(row=>row.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\r\n');
  const blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8;'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`naraya-report-${new Date().toISOString().slice(0,10)}.csv`;a.click();URL.revokeObjectURL(url);toast('Laporan CSV berhasil diekspor.');
}
function renderProfile(){
  const org=orgInfo();
  $('#page-content').innerHTML=`${pageHead('ACCOUNT SETTINGS','My Profile','Informasi akun dan koneksi workspace.') }<section class="panel" style="max-width:720px"><div class="panel-head"><div><div class="panel-title">Account information</div><div class="panel-subtitle">Identitas pengguna yang sedang masuk</div></div><span class="tag">ACTIVE SESSION</span></div><div style="display:flex;align-items:center;gap:15px;padding:18px 19px;border-bottom:1px solid #edf1ed"><span class="user-avatar" style="width:48px;height:48px;font-size:15px">${initials(state.user.name)}</span><div><b style="font:800 14px Manrope;color:#304938">${esc(state.user.name)}</b><div class="muted-text" style="margin-top:4px">${esc(roleName())}</div></div></div><div class="setting-row"><div><b>Nama lengkap</b><small>Nama akun terautentikasi</small></div><span>${esc(state.user.name)}</span></div><div class="setting-row"><div><b>Email address</b><small>Email untuk login</small></div><span>${esc(state.user.email)}</span></div><div class="setting-row"><div><b>Organisasi</b><small>Workspace aktif</small></div><span>${esc(org.name)}</span></div><div class="setting-row"><div><b>Role</b><small>Hak akses berdasarkan role API</small></div><span class="tag">${esc(state.user.role)}</span></div><div class="setting-row"><div><b>API endpoint</b><small>REST API local development</small></div><code class="code-pill">${API_BASE}</code></div><div style="padding:17px 19px"><button class="btn btn-outline" data-action="logout">${icon('log-out')} Keluar dari akun</button></div></section>`;
}

async function handleAction(actionEl){
  const action=actionEl.dataset.action, id=Number(actionEl.dataset.id);
  if(action==='retry')return renderPage(actionEl.dataset.route||state.route);
  if(action==='close-modal')return closeModal();
  if(action==='logout')return logout();
  if(action==='add-product')return productForm();
  if(action==='edit-product'){const p=(state.cache.products||[]).find(x=>Number(x.id)===id);if(p)return productForm(p);}
  if(action==='delete-product'){
    const p=(state.cache.products||[]).find(x=>Number(x.id)===id);
    if(!confirm(`Hapus produk "${p?.name||'ini'}"? Tindakan ini tidak dapat dibatalkan.`))return;
    try{await api(`/api/products/${id}`,{method:'DELETE'});toast('Produk berhasil dihapus.');renderPage('products');}catch(e){toast(e.message,'error');}return;
  }
  if(action==='new-order')return createOrderModal().catch(e=>toast(e.message,'error'));
  if(action==='order-detail')return showOrderDetail(id).catch(e=>toast(e.message,'error'));
  if(action==='order-status')return changeOrderStatus(id,actionEl.dataset.status);
  if(action==='add-waste')return addWasteModal();
  if(action==='waste-status')return changeWasteStatus(id,actionEl.dataset.status);
  if(action==='add-batch')return addBatchModal();
  if(action==='batch-status')return changeBatchStatus(id,actionEl.dataset.status,actionEl.dataset.output);
  if(action==='add-distribution')return addDistributionModal();
  if(action==='export-report')return exportReport();
}

async function logout(){
  try{await api('/api/logout',{method:'POST'});}catch{}
  localStorage.removeItem(TOKEN_KEY);localStorage.removeItem(USER_KEY);state.cache={};showLogin();checkHealth();
}
async function login(email,password){
  const button=$('#login-submit');button.disabled=true;button.innerHTML='<span>Memverifikasi…</span><span class="loader" style="width:14px;height:14px;border-width:2px;border-color:rgba(255,255,255,.3);border-top-color:white"></span>';
  try{
    const result=await api('/api/login',{method:'POST',auth:false,body:{email,password}});
    localStorage.setItem(TOKEN_KEY,result.token);
    const profile=await api('/api/me');
    state.user=profile.user;localStorage.setItem(USER_KEY,JSON.stringify(state.user));state.cache={};showApp();
  }catch(error){toast(error.message==='Invalid credentials'?'Email atau password tidak sesuai.':error.message,'error');}
  finally{button.disabled=false;button.innerHTML='<span>Masuk ke dashboard</span>'+icon('arrow-up-right');drawIcons(button);}
}
async function restoreSession(){
  if(!token())return false;
  try{const result=await api('/api/me');state.user=result.user;localStorage.setItem(USER_KEY,JSON.stringify(state.user));showApp();return true;}
  catch{localStorage.removeItem(TOKEN_KEY);localStorage.removeItem(USER_KEY);return false;}
}

// Global event delegation keeps the frontend dependency-free.
document.addEventListener('click', async event=>{
  const routeButton=event.target.closest('[data-route]');
  if(routeButton){event.preventDefault();const route=routeButton.dataset.route;if(route){closeSidebar();renderPage(route);}return;}
  const actionEl=event.target.closest('[data-action]');
  if(actionEl){event.preventDefault();await handleAction(actionEl);return;}
});
$('#login-form').addEventListener('submit',event=>{event.preventDefault();login($('#login-email').value.trim(),$('#login-password').value);});
$('#toggle-password').addEventListener('click',()=>{const input=$('#login-password');input.type=input.type==='password'?'text':'password';});
$('#demo-toggle').addEventListener('click',()=>{const list=$('#demo-list');list.hidden=!list.hidden;$('#demo-toggle').classList.toggle('open',!list.hidden);});
$$('#demo-list button[data-email]').forEach(button=>button.addEventListener('click',()=>{$('#login-email').value=button.dataset.email;$('#login-password').value='password';}));
$('#refresh-btn').addEventListener('click',()=>renderPage(state.route));
$('#top-avatar').addEventListener('click',()=>renderPage('profile'));
$('#user-menu-btn').addEventListener('click',()=>{
  const answer=confirm('Keluar dari akun Naraya Circular?');if(answer)logout();
});
$('#mobile-menu').addEventListener('click',()=>{$('#sidebar').classList.add('open');$('#sidebar-backdrop').hidden=false;});
$('#sidebar-close').addEventListener('click',closeSidebar);
$('#sidebar-backdrop').addEventListener('click',closeSidebar);
function closeSidebar(){$('#sidebar').classList.remove('open');$('#sidebar-backdrop').hidden=true;}

(async function init(){
  drawIcons();
  const connected=await checkHealth();
  const restored=await restoreSession();
  if(!restored)showLogin();
  if(!connected)toast('API belum aktif. Jalankan backend PHP dan MySQL terlebih dahulu.','error');
})();
