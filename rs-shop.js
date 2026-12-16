/* RANGSAN showcase shop for the 3D walk (and read-only for the film page).
   It works on the very same records as the app's ตู้โชว์ (index.html ?showcase):
     shared_retail_products   stock + price (read; stock is taken off when an order is placed)
     shared_showcase_layout   which cubby each product sits in ("จัดตู้" in the app)
     shared_standalone_sales  the order, as a self-purchase (self:true) — shows in ยอดตู้โชว์
     shared_stock_movements   one 'sale' line per item
     shared_saleslip_<id>     the transfer slip
     shared_notices           the bell in the app
     shared_line_relay_url    the team LINE group
   PromptPay goes to the company's locked ID, the same one the app uses. */

const SB_URL = 'https://fidvmovostpqyfawzbyu.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpZHZtb3Zvc3RwcXlmYXd6Ynl1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc5MTgyMTEsImV4cCI6MjEwMzQ5NDIxMX0.7rJHyRccmZpziiMr2IlLnwceG7UQ2Ss0oehdFiMS6z8';
const PROMPTPAY_ID = '0105567121929';
const ADMIN = 'อาจารย์โจ';
const H = ()=> ({ apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' });
async function sget(key){
  const r = await fetch(`${SB_URL}/rest/v1/storage?key=eq.${encodeURIComponent(key)}&select=value`, { headers: H() });
  if(!r.ok) throw new Error('load ' + r.status); const rows = await r.json(); return rows && rows.length ? rows[0].value : null;
}
async function sset(key, value){
  const r = await fetch(`${SB_URL}/rest/v1/storage`, { method: 'POST', headers: { ...H(), Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ key, value }) });
  if(!r.ok) throw new Error('save ' + r.status);
}
const sjson = async (key, dflt)=>{ const v = await sget(key); try{ return v ? JSON.parse(v) : dflt; }catch(e){ return dflt; } };

/* ---------- the app's showcase rules (same as index.html) ---------- */
const PACK_IMG = [['รังสรรค์ชาไต้หวัน','rs_taiwan'], ['รังสรรค์ชาไทย','rs_thaitea'], ['ใบชาไต้หวัน','taiwan_leaf'], ['อาบัง','abang'], ['ปักษ์ใต้','paktai'], ['เดอะรังสรรค์','therangsan'], ['AMETHYST','amethyst'], ['Amethyst','amethyst'], ['อเมทิสต์','amethyst'],
  ['ศรีนวล','srinuan'], ['แมวเป้า','maewblow'], ['เทพสามตา','thepsamta'], ['ใบชาเขียว','greentea'], ['ใบชาไทย','thaitea'],
  ['ชิซึโอกะ','matcha_shizuoka'], ['มัทฉะพรีเมี','matcha_premium'], ['มะลิ 250','jasmine250'], ['มะลิ','jasmine'],
  ['ไซรัปส้ม','syrup_orange'], ['ไซรัปเสาวรส','syrup_passion'], ['ไซรัปแอปเปิ้ล','syrup_apple'], ['ไซรัปบลูฮาวาย','syrup_bluehawaii'], ['ไซรัปคาราเมล','syrup_caramel'],
  ['ผงปั่น','pw_frappe'], ['ผงมะนาว','pw_lime'], ['ผงครีมชีส','pw_creamcheese'], ['นมผงฮอกไกโด','pw_hokkaido'],
  ['Colombia','colombia'], ['Vanilla Whisky','vanilla_whisky'], ['มัทฉะ','matcha_sao']];
export const packImg = p=>{ if(!p) return ''; if(p.photo) return p.photo; const n = String(p.name || ''); const m = PACK_IMG.find(([k])=> n.includes(k)); return m ? `brand/packs/${m[1]}.webp` : ''; };
export const scBase = n=> n.replace(/\s*\d+(\.\d+)?\s*(กรัม|g|กก\.?|kg|มล\.?|ml)\s*$/i, '').trim();
export const scSize = n=>{ const m = n.match(/(\d+(?:\.\d+)?)\s*(กรัม|g|กก\.?|kg|มล\.?|ml)\s*$/i); if(!m) return 0; const v = +m[1]; return /กก|kg/i.test(m[2]) ? v * 1000 : v; };
export const scSizeTag = n=>{ const g = scSize(n); return !g ? '' : g >= 1000 ? `${+(g / 1000).toFixed(1)}kg` : `${g}g`; };
export const scUnit = p=> p.category === 'ไส้ขนม' ? 'กระปุก' : p.category === 'ไซรัป' ? 'ขวด' : 'ถุง';
const prodMin = p=> p.minStock != null ? Number(p.minStock) : 3;
const scHash = s=>{ let h = 0; for(const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
const scSkin = (p, base)=>{ const c = p.category || '', h = scHash(base); const pool = c === 'เมล็ดกาแฟ' ? ['black', 'white', 'black', 'kraft'] : c === 'ใบชา/ชาผง' ? ['white', 'gold', 'red', 'green', 'white'] : c === 'ไส้ขนม' ? ['jar'] : ['white', 'white', 'kraft']; return pool[h % pool.length]; };
const SC_COLS = 6;
const stockOf = p=> Number(p.stock) || 0;
const keyOf = p=> p.id ? 'id:' + p.id : 'n:' + p.name;
const money = n=> '฿' + Math.round(Number(n) || 0).toLocaleString('th-TH');
const esc = s=> String(s == null ? '' : s).replace(/[&<>"]/g, c=> ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));

export const SHOP = { products: [], groups: [], cells: [], loaded: false };
export async function loadShowcase(){
  const [prods, layout] = await Promise.all([sjson('shared_retail_products', []), sjson('shared_showcase_layout', null)]);
  SHOP.products = (prods || []).filter(p=> p && p.name && stockOf(p) < 999 && p.showcase !== false);
  const order = ['เมล็ดกาแฟ', 'ใบชา/ชาผง', 'ผงชงเครื่องดื่ม', 'ครีมเมอร์/นมผง', 'ไส้ขนม'];
  const by = new Map(); SHOP.products.forEach(p=>{ const k = (p.category || '') + '|' + scBase(p.name); if(!by.has(k)) by.set(k, []); by.get(k).push(p); });
  SHOP.groups = [...by.values()].map(l=> l.sort((a, b)=> scSize(a.name) - scSize(b.name)))
    .sort((a, b)=>{ const ia = order.indexOf(a[0].category), ib = order.indexOf(b[0].category); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || scBase(a[0].name).localeCompare(scBase(b[0].name), 'th'); });
  // same placement as the app: the team's arrangement first, everything else fills the gaps
  const slots = (layout && layout.slots) || {}, rows = +(layout && layout.rows) || 0, key = g=> (g[0].category || '') + '|' + scBase(g[0].name);
  let maxIdx = -1; SHOP.groups.forEach(g=>{ const i = slots[key(g)]; if(Number.isInteger(i) && i > maxIdx) maxIdx = i; });
  const cells = new Array(Math.max(Math.max(2, Math.ceil((SHOP.groups.length + 1) / SC_COLS)), rows, Math.ceil((maxIdx + 1) / SC_COLS)) * SC_COLS).fill(null), rest = [];
  SHOP.groups.forEach(g=>{ const i = slots[key(g)]; if(Number.isInteger(i) && i >= 0 && i < cells.length && !cells[i]) cells[i] = g; else rest.push(g); });
  rest.forEach(g=>{ let i = cells.indexOf(null); if(i < 0){ cells.push(...new Array(SC_COLS).fill(null)); i = cells.indexOf(null); } cells[i] = g; });
  SHOP.cells = cells; SHOP.loaded = true;
  return SHOP;
}
// what the 3D cabinet draws for each cubby
export function cabinetCells(){
  return SHOP.cells.map(g=>{ if(!g) return null;
    const base = scBase(g[0].name), avail = g.filter(p=> stockOf(p) > 0), prices = g.map(p=> Number(p.price) || 0), lo = Math.min(...prices), hi = Math.max(...prices);
    const show = (g.length > 1 && avail.length ? g : avail).slice(-2), maxSize = Math.max(0, ...show.map(p=> scSize(p.name)));
    const lbl = base.replace(/^(กาแฟ|ใบชา|ผง|รังสรรค์)\s*/, '').slice(0, 12) || base.slice(0, 12);
    const total = avail.reduce((t, p)=> t + stockOf(p), 0), low = avail.length === 1 && stockOf(avail[0]) < prodMin(avail[0]);
    return { name: base, price: `Price ${lo.toLocaleString('th-TH')}${hi > lo ? '–' + hi.toLocaleString('th-TH') : ''}.-`, out: !avail.length,
      packs: show.map(p=> ({ img: packImg(p), skin: scSkin(p, base), label: lbl, big: show.length === 1 || scSize(p.name) === maxSize, gone: stockOf(p) <= 0 })),
      badge: avail.length ? `${low ? 'เหลือ ' : ''}${total} ${scUnit(g[0])}` : '', low };
  });
}

/* ---------- cart ---------- */
const CART_KEY = 'rs_walk_cart';
let cart = {}; try{ cart = JSON.parse(localStorage.getItem(CART_KEY) || '{}') || {}; }catch(e){ cart = {}; }
const saveCart = ()=>{ try{ localStorage.setItem(CART_KEY, JSON.stringify(cart)); }catch(e){} };
const findP = k=> SHOP.products.find(p=> keyOf(p) === k);
export function cartLines(){ return Object.entries(cart).map(([k, q])=> ({ p: findP(k), qty: q })).filter(l=> l.p && l.qty > 0); }
export const cartCount = ()=> cartLines().reduce((t, l)=> t + l.qty, 0);
export const cartTotal = ()=> cartLines().reduce((t, l)=> t + l.qty * (Number(l.p.price) || 0), 0);
function setQty(p, q){ const k = keyOf(p); q = Math.max(0, Math.min(stockOf(p), q)); if(q) cart[k] = q; else delete cart[k]; saveCart(); }
function pruneCart(){ Object.keys(cart).forEach(k=>{ const p = findP(k); if(!p || stockOf(p) <= 0) delete cart[k]; else if(cart[k] > stockOf(p)) cart[k] = stockOf(p); }); saveCart(); }

/* ---------- PromptPay ---------- */
function crc16(str){ let crc = 0xFFFF; for(let c = 0; c < str.length; c++){ crc ^= str.charCodeAt(c) << 8; for(let i = 0; i < 8; i++){ crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1); crc &= 0xFFFF; } } return crc.toString(16).toUpperCase().padStart(4, '0'); }
const tlv = (t, v)=> t + String(v.length).padStart(2, '0') + v;
function ppPayload(id, amount){
  let clean = id.replace(/\D/g, ''); const sub = clean.length === 13 ? tlv('02', clean) : tlv('01', '66' + (clean.length === 10 ? clean.slice(1) : clean));
  let p = tlv('00', '01') + tlv('01', amount ? '12' : '11') + tlv('29', tlv('00', 'A000000677010111') + sub) + tlv('52', '0000') + tlv('53', '764');
  if(amount) p += tlv('54', Number(amount).toFixed(2)); p += tlv('58', 'TH') + '6304'; return p + crc16(p);
}
let qrLib = null;
function loadQrLib(){ if(qrLib) return qrLib; qrLib = new Promise((res, rej)=>{ if(typeof window.qrcode === 'function') return res(window.qrcode); const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'; s.onload = ()=> res(window.qrcode); s.onerror = rej; document.head.appendChild(s); }); return qrLib; }
async function qrSvg(amount){
  const qrcode = await loadQrLib(); const data = ppPayload(PROMPTPAY_ID, amount); let qr = null;
  for(let t = 1; t <= 15 && !qr; t++){ try{ const c = qrcode(t, 'M'); c.addData(data); c.make(); qr = c; }catch(e){} }
  if(!qr) return ''; const n = qr.getModuleCount(), cell = 200 / n; let cells = '';
  for(let r = 0; r < n; r++) for(let c = 0; c < n; c++) if(qr.isDark(r, c)) cells += `<rect x="${(c * cell).toFixed(2)}" y="${(r * cell).toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}"/>`;
  return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;shape-rendering:crispEdges"><rect width="200" height="200" fill="#fff"/><g fill="#000">${cells}</g></svg>`;
}
function resizeImage(file, max = 1300, q = .8){ return new Promise((res, rej)=>{ const fr = new FileReader(); fr.onload = ()=>{ const im = new Image(); im.onload = ()=>{ const s = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', q)); }; im.onerror = rej; im.src = fr.result; }; fr.onerror = rej; fr.readAsDataURL(file); }); }
const ymd = ()=>{ const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* ---------- place the order: same records as a showcase self-purchase in the app ---------- */
export async function placeOrder({ name, phone, pay, slip, pickup }){
  const lines = cartLines(); if(!lines.length) throw new Error('ตะกร้าว่าง');
  // stock may have moved since the case was drawn: check against the latest copy before taking money for it
  const latest = await sjson('shared_retail_products', []);
  const short = [];
  const pick = l=> latest.find(x=> (l.p.id && x.id === l.p.id) || x.name === l.p.name);
  lines.forEach(l=>{ const x = pick(l); if(!x) short.push(`${l.p.name} (ถูกนำออกจากตู้แล้ว)`); else if(stockOf(x) < l.qty) short.push(`${l.p.name} เหลือ ${stockOf(x)} ${scUnit(x)}`); });
  if(short.length){ const e = new Error('สต๊อกเปลี่ยน: ' + short.join(', ')); e.stock = true; throw e; }
  const id = 's_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const items = lines.map(l=> ({ name: pick(l).name, price: Number(pick(l).price) || 0, qty: l.qty }));
  const rec = { id, date: ymd(), time: new Date().toISOString(), seller: 'ลูกค้าสั่งจากเดินชม 3D', self: true, via: 'walk3d', buyer: { name, phone },
    items, total: items.reduce((t, i)=> t + i.price * i.qty, 0), payMethod: pay === 'cash' ? 'cash' : 'transfer', pickup };
  if(pay === 'cash') rec.cashPending = true;
  else { const key = 'shared_saleslip_' + id; try{ await sset(key, slip); rec.slipKey = key; rec.slipSig = slip.length + ':' + slip.slice(-64); }catch(e){ rec.slip = slip; } }
  const sales = await sjson('shared_standalone_sales', []); sales.push(rec); await sset('shared_standalone_sales', JSON.stringify(sales));
  const prods = await sjson('shared_retail_products', []);
  items.forEach(it=>{ const x = prods.find(p=> p.name === it.name); if(x) x.stock = Math.max(0, stockOf(x) - it.qty); });
  await sset('shared_retail_products', JSON.stringify(prods));
  const mv = await sjson('shared_stock_movements', []);
  items.forEach(it=> mv.push({ date: new Date().toISOString(), productName: it.name, type: 'sale', qty: it.qty, note: `ลูกค้าสั่งจากเดินชม 3D · ${name}${phone ? ' ' + phone : ''}`, who: 'ลูกค้า: ' + name, evidenceKey: rec.slipKey || '' }));
  await sset('shared_stock_movements', JSON.stringify(mv));
  cart = {}; saveCart();
  notify(rec).catch(()=>{});
  return rec;
}
async function notify(rec){
  const qty = rec.items.reduce((t, i)=> t + i.qty, 0), txt = rec.items.map(i=> `${i.name} ×${i.qty}`).join(', ');
  const n = { id: 'shop|' + rec.id, kind: 'showcase', via: 'walk3d', name: rec.buyer.name, phone: rec.buyer.phone, item: txt, qty, items: rec.items, total: rec.total, slipKey: rec.slipKey || '', cash: rec.payMethod === 'cash', to: [ADMIN], at: new Date().toISOString(), by: 'ลูกค้า' };
  const list = await sjson('shared_notices', []); await sset('shared_notices', JSON.stringify([n, ...list.filter(x=> x.id !== n.id)].slice(0, 300)));
  const relay = await sget('shared_line_relay_url').catch(()=> null);
  if(relay) await fetch(relay, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ message: ['🛍 ลูกค้าสั่งจากเดินชมร้าน 3D', '', `👤 ${rec.buyer.name}${rec.buyer.phone ? ' · 📞 ' + rec.buyer.phone : ''}`, ...rec.items.map(i=> `• ${i.name} × ${i.qty}`), `💰 ${money(rec.total)} ${rec.payMethod === 'cash' ? '(💵 จ่ายเงินสดตอนรับของ)' : '(แนบสลิปแล้ว — รอตรวจ)'}`, `📦 ${rec.pickup}`].join('\n') }) }).catch(()=>{});
}

/* ================= the shop sheet ================= */
const CSS = `
.rss{ position:fixed; z-index:40; inset:auto 0 0 0; height:min(90vh, 900px); display:flex; flex-direction:column; color:#f6f0e2; font-family:'IBM Plex Sans Thai', system-ui, sans-serif;
  background:rgba(14,30,19,.94); -webkit-backdrop-filter:blur(16px) saturate(1.2); backdrop-filter:blur(16px) saturate(1.2); border-radius:24px 24px 0 0; border:1px solid rgba(243,215,142,.22);
  box-shadow:0 -20px 50px -20px rgba(0,0,0,.6); transform:translateY(105%); transition:transform .45s cubic-bezier(.2,1,.3,1); }
.rss.on{ transform:none; }
@media (min-width:860px){ .rss{ inset:14px 14px 14px auto; width:470px; height:auto; border-radius:24px; transform:translateX(110%); } .rss.on{ transform:none; } }
.rss *{ box-sizing:border-box; }
.rss-h{ display:flex; align-items:center; gap:12px; padding:16px 18px 12px; border-bottom:1px solid rgba(246,240,226,.08); }
.rss-h .ic{ width:40px; height:40px; border-radius:12px; display:grid; place-items:center; font-size:20px; background:linear-gradient(145deg,#F3D78E,#B98A33); }
.rss-h b{ display:block; font-size:16px; } .rss-h small{ font-size:12px; color:rgba(246,240,226,.6); }
.rss-x, .rss-back{ margin-left:auto; width:38px; height:38px; border-radius:50%; border:0; background:rgba(246,240,226,.1); color:#f6f0e2; font-size:16px; cursor:pointer; flex:none; }
.rss-back{ margin-left:0; }
.rss-b{ flex:1; overflow:auto; padding:14px 16px 18px; overscroll-behavior:contain; }
.rss-grid{ display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; padding:10px; border-radius:16px; background:#8a5523; background:linear-gradient(#a86a31,#8a5523); box-shadow:inset 0 0 0 4px #b97a3e; }
@media (min-width:560px) and (max-width:859px){ .rss-grid{ grid-template-columns:repeat(4,minmax(0,1fr)); } }
.rss-cub{ position:relative; aspect-ratio:1/1.05; border:0; padding:0; border-radius:8px; cursor:pointer; background:linear-gradient(#b5763d,#9a5f2b); box-shadow:inset 0 6px 10px rgba(0,0,0,.28), inset 0 -2px 0 rgba(255,255,255,.08); color:#fff; font-family:inherit; overflow:hidden; text-align:left; }
.rss-cub.empty{ cursor:default; opacity:.45; }
.rss-cub .pk{ position:absolute; left:50%; bottom:30%; height:56%; display:flex; align-items:flex-end; gap:2px; transform:translateX(-46%); }
.rss-cub .pk img{ height:100%; width:auto; filter:drop-shadow(0 4px 4px rgba(0,0,0,.35)); }
.rss-cub .pk .bag{ height:100%; aspect-ratio:2/3; border-radius:4px 4px 3px 3px; display:grid; place-items:center; font-size:9px; font-weight:700; padding:3px; text-align:center; line-height:1.15; box-shadow:0 4px 6px rgba(0,0,0,.3); }
.rss-cub .cnt{ position:absolute; right:6px; top:6px; font-size:10.5px; font-weight:700; color:#1d1a16; background:#fff; border-radius:999px; padding:2px 7px; }
.rss-cub .cnt.low{ background:#F3D78E; }
.rss-cub .card{ position:absolute; left:5px; right:5px; bottom:5px; padding:4px 6px 5px; border-radius:6px; background:#1f3a5f; line-height:1.25; }
.rss-cub .card b{ display:block; font-size:11px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.rss-cub .card em{ font-style:normal; font-size:10.5px; color:#F3D78E; font-weight:600; }
.rss-cub.out .card em{ color:#ff9b9b; } .rss-cub.out .pk{ opacity:0; }
.rss-cub.out::after{ content:'หมดชั่วคราว'; position:absolute; left:50%; top:38%; transform:translate(-50%,-50%) rotate(-8deg); font-size:11px; font-weight:700; color:#F3D78E; border:1.5px dashed rgba(243,215,142,.8); padding:2px 8px; border-radius:6px; white-space:nowrap; }
.rss-cub .inc{ position:absolute; left:6px; top:6px; font-size:10.5px; font-weight:700; background:#7BD389; color:#0B2A15; border-radius:999px; padding:2px 7px; }
.rss-note{ margin:12px 2px 0; font-size:12px; color:rgba(246,240,226,.6); line-height:1.6; }
.rss-row{ display:flex; align-items:center; gap:12px; padding:12px; border-radius:16px; background:rgba(246,240,226,.06); border:1px solid rgba(246,240,226,.08); margin-bottom:8px; }
.rss-row .fig{ width:54px; height:64px; flex:none; display:grid; place-items:center; } .rss-row .fig img{ max-height:100%; max-width:100%; }
.rss-row .t{ flex:1; min-width:0; } .rss-row .t b{ display:block; font-size:14.5px; } .rss-row .t small{ font-size:12px; color:rgba(246,240,226,.6); }
.rss-row .t small.low{ color:#F3D78E; }
.rss-row .pr{ font-weight:700; color:#F3D78E; font-size:14px; white-space:nowrap; }
.rss-q{ display:flex; align-items:center; gap:4px; }
.rss-q button{ width:32px; height:32px; border-radius:10px; border:0; background:rgba(246,240,226,.12); color:#f6f0e2; font-size:18px; cursor:pointer; }
.rss-q button.add{ width:auto; padding:0 12px; font-size:13px; font-weight:700; background:linear-gradient(140deg,#F8E2A6,#D2A24A); color:#0B2A15; }
.rss-q b{ min-width:22px; text-align:center; font-size:15px; }
.rss-q button:disabled{ opacity:.35; cursor:default; }
.rss-f{ display:block; margin:10px 0; } .rss-f span{ display:block; font-size:12px; color:rgba(246,240,226,.7); margin-bottom:5px; }
.rss-f input{ width:100%; padding:12px 14px; border-radius:12px; border:1px solid rgba(246,240,226,.18); background:rgba(0,0,0,.25); color:#f6f0e2; font:inherit; font-size:15px; }
.rss-f.miss input{ border-color:#ff8a8a; }
.rss-mode{ display:flex; gap:8px; margin:12px 0; } .rss-mode button{ flex:1; padding:11px; border-radius:12px; border:1px solid rgba(246,240,226,.18); background:transparent; color:#f6f0e2; font:inherit; font-weight:600; cursor:pointer; }
.rss-mode button.on{ background:rgba(243,215,142,.14); border-color:#F3D78E; color:#F3D78E; }
.rss-pay{ display:flex; gap:14px; align-items:center; padding:12px; border-radius:16px; background:rgba(246,240,226,.06); }
.rss-qr{ width:132px; height:132px; flex:none; border-radius:10px; overflow:hidden; background:#fff; display:grid; place-items:center; color:#333; font-size:11px; }
.rss-pay b{ display:block; font-size:14px; } .rss-pay small{ display:block; font-size:12px; color:rgba(246,240,226,.65); margin:3px 0 10px; line-height:1.5; }
.rss-slip{ display:inline-block; padding:9px 12px; border-radius:10px; border:1px dashed rgba(243,215,142,.6); color:#F3D78E; font-size:13px; font-weight:600; cursor:pointer; }
.rss-slip.ok{ border-style:solid; background:rgba(123,211,137,.12); border-color:#7BD389; color:#9BE3A8; }
.rss-cash{ padding:12px 14px; border-radius:14px; background:rgba(246,240,226,.06); font-size:13.5px; line-height:1.6; }
.rss-pick{ padding:10px 12px; border-radius:12px; background:rgba(243,215,142,.08); border:1px solid rgba(243,215,142,.22); font-size:13px; line-height:1.6; margin:12px 0 4px; }
.rss-foot{ padding:12px 16px calc(env(safe-area-inset-bottom) + 14px); border-top:1px solid rgba(246,240,226,.08); }
.rss-go{ width:100%; display:flex; align-items:center; justify-content:space-between; gap:10px; padding:15px 18px; border-radius:16px; border:0; cursor:pointer; font:inherit; font-size:15.5px; font-weight:700; color:#0B2A15; background:linear-gradient(140deg,#F8E2A6,#D2A24A); box-shadow:0 10px 24px -10px rgba(210,162,74,.8); }
.rss-go:disabled{ opacity:.45; cursor:default; }
.rss-go.ghost{ background:transparent; color:#f6f0e2; box-shadow:inset 0 0 0 1px rgba(246,240,226,.3); justify-content:center; }
.rss-done{ text-align:center; padding:10px 4px; } .rss-done .ok{ width:64px; height:64px; margin:6px auto 12px; border-radius:50%; display:grid; place-items:center; font-size:30px; background:#7BD389; color:#0B2A15; }
.rss-done h3{ margin:0 0 6px; font-size:21px; } .rss-done p{ margin:4px 0; color:rgba(246,240,226,.78); font-size:14px; line-height:1.6; }
.rss-done .no{ display:inline-block; margin:10px 0; padding:8px 16px; border-radius:12px; background:rgba(243,215,142,.12); color:#F3D78E; font-weight:700; letter-spacing:.08em; }
.rss-err{ margin:10px 0 0; padding:10px 12px; border-radius:12px; background:rgba(255,138,138,.12); color:#ffb3b3; font-size:13px; line-height:1.5; }
.rss-load{ padding:40px 0; text-align:center; color:rgba(246,240,226,.6); }
.rss-cartbtn{ position:fixed; z-index:7; right:calc(env(safe-area-inset-right) + 16px); bottom:calc(env(safe-area-inset-bottom) + 90px); display:none; align-items:center; gap:8px; padding:11px 16px; border-radius:999px; border:1px solid rgba(243,215,142,.4); background:rgba(11,42,21,.85); color:#F3D78E; font:700 14px 'IBM Plex Sans Thai', sans-serif; cursor:pointer; -webkit-backdrop-filter:blur(10px); backdrop-filter:blur(10px); }
.rss-cartbtn.on{ display:flex; } .rss-cartbtn i{ font-style:normal; background:#F3D78E; color:#0B2A15; border-radius:999px; padding:0 8px; }
`;
const BAGC = { black: ['#1d1c1b', '#d9b25f'], white: ['#f3f1ea', '#2b2b2b'], kraft: ['#c9a36d', '#3a2a1a'], gold: ['#c9a04f', '#2b2210'], red: ['#b3261e', '#fff3e0'], green: ['#2f7d3b', '#f4f1e6'], jar: ['#e9dcc0', '#3a2a1a'] };
const packHTML = (p, base)=>{ const img = packImg(p); if(img) return `<img src="${esc(img)}" alt="" loading="lazy">`;
  const [bg, fg] = BAGC[scSkin(p, base)] || BAGC.white; const lbl = base.replace(/^(กาแฟ|ใบชา|ผง|รังสรรค์)\s*/, '').slice(0, 12) || base.slice(0, 12);
  return `<span class="bag" style="background:${bg};color:${fg}">${esc(lbl)}</span>`; };

export function createShopUI({ getMe, onOpen, onClose, onOrder }){
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.className = 'rss'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'ตู้โชว์สินค้า RANGSAN'); document.body.appendChild(el);
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'rss-cartbtn'; document.body.appendChild(btn);
  btn.onclick = ()=> open('cart');
  let view = 'cab', gi = -1, form = { name: '', phone: '', pay: 'qr', slip: '' }, busy = false, err = '', isOpen = false, lastRec = null;
  const paintBtn = ()=>{ const n = cartCount(); btn.classList.toggle('on', n > 0 && !isOpen); btn.innerHTML = `🧺 ตะกร้า <i>${n}</i> ${money(cartTotal())}`; };
  const head = (t, s, back)=> `<div class="rss-h">${back ? `<button type="button" class="rss-back" data-back aria-label="กลับ">‹</button>` : '<span class="ic">🛍</span>'}<div><b>${t}</b><small>${s}</small></div><button type="button" class="rss-x" data-close aria-label="ปิด">✕</button></div>`;
  const footCart = ()=>{ const n = cartCount(); return `<div class="rss-foot"><button type="button" class="rss-go" data-tocart ${n ? '' : 'disabled'}><span>🧺 ${n ? `${n} ชิ้น` : 'ยังไม่มีสินค้าในตะกร้า'}</span><span>${n ? money(cartTotal()) + ' · ชำระเงิน →' : ''}</span></button></div>`; };
  const inCart = g=> g.reduce((t, p)=> t + (cart[keyOf(p)] || 0), 0);
  function render(){
    if(!SHOP.loaded){ el.innerHTML = head('ตู้โชว์สินค้า RANGSAN', 'กำลังเปิดตู้…') + '<div class="rss-b"><p class="rss-load">กำลังโหลดสต๊อกจริงจากร้าน…</p></div>'; bind(); return; }
    if(view === 'cab'){
      const cells = SHOP.cells.map((g, i)=>{ if(!g) return `<div class="rss-cub empty" aria-hidden="true"></div>`;
        const base = scBase(g[0].name), avail = g.filter(p=> stockOf(p) > 0), prices = g.map(p=> Number(p.price) || 0), lo = Math.min(...prices), hi = Math.max(...prices), n = inCart(g);
        const total = avail.reduce((t, p)=> t + stockOf(p), 0), low = avail.length === 1 && stockOf(avail[0]) < prodMin(avail[0]);
        return `<button type="button" class="rss-cub${avail.length ? '' : ' out'}" data-g="${i}" aria-label="${esc(base)}">
          <span class="pk">${avail.slice(-2).map(p=> packHTML(p, base)).join('')}</span>${avail.length ? `<span class="cnt${low ? ' low' : ''}">${low ? 'เหลือ ' : ''}${total} ${scUnit(g[0])}</span>` : ''}
          ${n ? `<span class="inc">ในตะกร้า ${n}</span>` : ''}<span class="card"><b>${esc(base)}</b><em>${avail.length ? `${lo.toLocaleString('th-TH')}${hi > lo ? '–' + hi.toLocaleString('th-TH') : ''}.-` : 'หมดชั่วคราว'}</em></span></button>`; }).join('');
      el.innerHTML = head('ตู้โชว์สินค้า RANGSAN', `สต๊อกจริงจากหน้าร้าน · ${SHOP.groups.length} รายการ`) + `<div class="rss-b"><div class="rss-grid">${cells}</div>
        <p class="rss-note">แตะช่องสินค้าเพื่อเลือกขนาดและจำนวน · รับสินค้าที่เคาน์เตอร์ RANGSAN${getMe().when ? ` ในวันเรียน (${esc(getMe().when)})` : ''}</p></div>` + footCart();
    } else if(view === 'pick'){
      const g = SHOP.cells[gi] || [], base = g.length ? scBase(g[0].name) : '';
      const rows = g.map(p=>{ const v = stockOf(p), q = cart[keyOf(p)] || 0, low = v > 0 && v < prodMin(p);
        return `<div class="rss-row"><span class="fig">${packHTML(p, base)}</span><span class="t"><b>${esc(scSizeTag(p.name) || p.name)}</b><small class="${low ? 'low' : ''}">${v > 0 ? `${low ? 'เหลือ' : 'มี'} ${v} ${scUnit(p)}` : 'หมดชั่วคราว'}</small></span>
          <span class="pr">${money(p.price)}</span><span class="rss-q">${q ? `<button type="button" data-dec="${esc(keyOf(p))}" aria-label="ลด">−</button><b>${q}</b><button type="button" data-inc="${esc(keyOf(p))}" aria-label="เพิ่ม" ${q >= v ? 'disabled' : ''}>+</button>`
            : `<button type="button" class="add" data-inc="${esc(keyOf(p))}" ${v > 0 ? '' : 'disabled'}>＋ ใส่ตะกร้า</button>`}</span></div>`; }).join('');
      el.innerHTML = head(esc(base), g[0] ? esc(g[0].category || 'สินค้า') : '', true) + `<div class="rss-b">${rows}<p class="rss-note">ราคาและจำนวนตรงกับตู้โชว์หน้าร้านตอนนี้</p></div>` + footCart();
    } else if(view === 'cart'){
      pruneCart(); const lines = cartLines(), total = cartTotal(), me = getMe();
      if(!form.name && me.name && me.name !== 'ผู้เรียน') form.name = me.name;
      const rows = lines.map(({ p, qty })=> `<div class="rss-row"><span class="fig">${packHTML(p, scBase(p.name))}</span><span class="t"><b>${esc(p.name)}</b><small>${money(p.price)} / ${scUnit(p)}</small></span>
        <span class="rss-q"><button type="button" data-dec="${esc(keyOf(p))}" aria-label="ลด">−</button><b>${qty}</b><button type="button" data-inc="${esc(keyOf(p))}" aria-label="เพิ่ม" ${qty >= stockOf(p) ? 'disabled' : ''}>+</button></span></div>`).join('');
      el.innerHTML = head('ตะกร้า · ชำระเงิน', lines.length ? `${cartCount()} ชิ้น · ${money(total)}` : 'ยังไม่มีสินค้า', true) + `<div class="rss-b">
        ${lines.length ? rows : '<p class="rss-load">ตะกร้ายังว่าง — กลับไปเลือกจากตู้โชว์ได้เลย</p>'}
        ${lines.length ? `<div class="rss-pick">📦 รับสินค้าที่เคาน์เตอร์ RANGSAN${me.when ? ` ในวันเรียน <b>${esc(me.when)}</b>` : ' ในวันเรียน'} · ทีมงานแพ็กเตรียมไว้ให้</div>
        <label class="rss-f" data-f="name"><span>ชื่อ (ไว้เรียกรับของ)</span><input id="rssName" type="text" maxlength="40" autocomplete="name" value="${esc(form.name)}" placeholder="เช่น มายด์"></label>
        <label class="rss-f"><span>เบอร์โทร (ไม่บังคับ)</span><input id="rssPhone" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" value="${esc(form.phone)}" placeholder="08x-xxx-xxxx"></label>
        <div class="rss-mode"><button type="button" data-pay="qr" class="${form.pay === 'qr' ? 'on' : ''}">📱 โอนตอนนี้ (QR)</button><button type="button" data-pay="cash" class="${form.pay === 'cash' ? 'on' : ''}">💵 จ่ายตอนรับของ</button></div>
        ${form.pay === 'qr' ? `<div class="rss-pay"><div class="rss-qr" id="rssQr">กำลังสร้าง QR…</div><div><b>สแกนจ่าย PromptPay ${money(total)}</b><small>ยอดในคิวอาร์ล็อกตามตะกร้าแล้ว<br>บริษัท ไชยจันลา จำกัด</small>
          <label class="rss-slip${form.slip ? ' ok' : ''}"><input type="file" accept="image/*" id="rssSlip" hidden>${form.slip ? '✓ แนบสลิปแล้ว (แตะเพื่อเปลี่ยน)' : '📎 แนบสลิปที่โอนแล้ว'}</label></div></div>`
          : `<div class="rss-cash">💵 ชำระ <b>${money(total)}</b> ที่เคาน์เตอร์ตอนรับสินค้า<br><small style="color:rgba(246,240,226,.6)">ทีมงานกันสินค้าไว้ให้ และรับเงินตอนส่งของ · ไม่ต้องแนบสลิป</small></div>`}
` : ''}${err ? `<div class="rss-err">${esc(err)}</div>` : ''}</div>
        <div class="rss-foot"><button type="button" class="rss-go" data-order ${lines.length && !busy && form.name.trim() && (form.pay === 'cash' || form.slip) ? '' : 'disabled'}><span>${busy ? 'กำลังส่งคำสั่งซื้อ…' : 'ยืนยันคำสั่งซื้อ'}</span><span>${lines.length ? money(total) : ''}</span></button></div>`;
      if(lines.length && form.pay === 'qr') qrSvg(total).then(svg=>{ const q = el.querySelector('#rssQr'); if(q) q.innerHTML = svg || 'สร้าง QR ไม่ได้ — เลือกจ่ายตอนรับของได้'; }).catch(()=>{ const q = el.querySelector('#rssQr'); if(q) q.textContent = 'สร้าง QR ไม่ได้ — เลือกจ่ายตอนรับของได้'; });
    } else if(view === 'done'){
      const r = lastRec;
      el.innerHTML = head('สั่งซื้อเรียบร้อย', 'ทีมงานได้รับแจ้งแล้ว') + `<div class="rss-b"><div class="rss-done"><div class="ok">✓</div><h3>ขอบคุณครับ คุณ${esc(r.buyer.name)}</h3>
        <span class="no">เลขที่ ${esc(r.id.slice(2).toUpperCase())}</span>
        ${r.items.map(i=> `<p>${esc(i.name)} × ${i.qty} · ${money(i.price * i.qty)}</p>`).join('')}<p><b>รวม ${money(r.total)}</b></p>
        <p>${r.payMethod === 'cash' ? `💵 ชำระ ${money(r.total)} ตอนรับสินค้าที่เคาน์เตอร์` : '📎 แนบสลิปแล้ว ทีมงานจะตรวจให้'}</p><p>📦 ${esc(r.pickup)}</p>
        <p style="font-size:12.5px;color:rgba(246,240,226,.55)">แคปหน้าจอนี้ไว้ แล้วแจ้งชื่อหรือเลขที่กับทีมงานตอนรับของ</p></div></div>
        <div class="rss-foot"><button type="button" class="rss-go ghost" data-close>เดินชมต่อ</button></div>`;
    }
    bind();
  }
  function bind(){
    el.querySelectorAll('[data-close]').forEach(b=> b.onclick = close);
    const back = el.querySelector('[data-back]'); if(back) back.onclick = ()=>{ view = 'cab'; err = ''; render(); };
    el.querySelectorAll('[data-g]').forEach(b=> b.onclick = ()=>{ gi = +b.dataset.g; view = 'pick'; render(); });
    el.querySelectorAll('[data-inc]').forEach(b=> b.onclick = ()=>{ const p = findP(b.dataset.inc); if(p){ setQty(p, (cart[keyOf(p)] || 0) + 1); render(); paintBtn(); } });
    el.querySelectorAll('[data-dec]').forEach(b=> b.onclick = ()=>{ const p = findP(b.dataset.dec); if(p){ setQty(p, (cart[keyOf(p)] || 0) - 1); render(); paintBtn(); } });
    const tc = el.querySelector('[data-tocart]'); if(tc) tc.onclick = ()=>{ view = 'cart'; render(); };
    el.querySelectorAll('[data-pay]').forEach(b=> b.onclick = ()=>{ form.pay = b.dataset.pay; render(); });
    const nm = el.querySelector('#rssName'), ph = el.querySelector('#rssPhone'), go = el.querySelector('[data-order]');
    const ready = ()=>{ if(go) go.disabled = !(cartLines().length && !busy && form.name.trim() && (form.pay === 'cash' || form.slip)); };
    if(nm) nm.oninput = ()=>{ form.name = nm.value; ready(); }; if(ph) ph.oninput = ()=>{ form.phone = ph.value; };
    const sl = el.querySelector('#rssSlip'); if(sl) sl.onchange = async ()=>{ const f = sl.files[0]; if(!f) return; try{ form.slip = await resizeImage(f); }catch(e){ err = 'แนบรูปไม่สำเร็จ ลองรูปอื่น'; } render(); };
    if(go) go.onclick = async ()=>{
      if(go.disabled) return; busy = true; err = ''; render();
      try{
        const me = getMe();
        lastRec = await placeOrder({ name: form.name.trim(), phone: form.phone.trim(), pay: form.pay, slip: form.slip, pickup: `รับที่เคาน์เตอร์ RANGSAN${me.when ? ' วันเรียน ' + me.when : ' ในวันเรียน'}` });
        form.slip = ''; view = 'done'; busy = false; await loadShowcase().catch(()=>{}); render(); paintBtn(); if(onOrder) onOrder(lastRec);
      }catch(e){ busy = false; err = e.stock ? e.message + ' — ปรับจำนวนในตะกร้าแล้วลองใหม่' : 'ส่งคำสั่งซื้อไม่สำเร็จ เช็คอินเทอร์เน็ตแล้วลองใหม่ หรือโทร 061 732 1346';
        if(e.stock) await loadShowcase().catch(()=>{}); render(); }
    };
  }
  function open(v, g){ view = v || 'cab'; if(g != null){ gi = g; view = 'pick'; } err = ''; isOpen = true; el.classList.add('on'); paintBtn(); render(); if(onOpen) onOpen();
    if(!SHOP.loaded) loadShowcase().then(render).catch(()=>{ el.querySelector('.rss-b').innerHTML = '<p class="rss-load">เปิดตู้ไม่สำเร็จ — เช็คอินเทอร์เน็ตแล้วลองใหม่</p>'; }); }
  function close(){ if(busy) return; isOpen = false; el.classList.remove('on'); paintBtn(); if(onClose) onClose(); }
  paintBtn();
  return { open, close, get isOpen(){ return isOpen; }, refresh: ()=>{ paintBtn(); if(isOpen) render(); } };
}
