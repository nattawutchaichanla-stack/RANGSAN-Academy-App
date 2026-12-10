/**
 * RANGSAN Academy — ใบประกาศอัตโนมัติจาก Canva
 *
 * The app sends one student (name, course, date). This script:
 *   1. fills the team's Canva certificate design (Canva Connect "autofill"),
 *   2. exports it as a PDF and keeps a copy in Google Drive,
 *   3. answers with the Canva edit link and the Drive PDF link.
 *
 * Secrets live ONLY in Script properties (Project Settings → Script properties):
 *   CANVA_CLIENT_ID      — from Canva Developer Portal → your integration → Credentials
 *   CANVA_CLIENT_SECRET  — same place ("Generate secret"); never paste it anywhere else
 *   CANVA_DESIGN_ID      — the certificate design, e.g. DAGx_h839Do (the part after /design/ in its link)
 *   FIELD_MAP (optional) — JSON: which value goes into which Canva field,
 *                          e.g. {"ชื่อ":"name","คอร์ส":"course","วันที่":"date_th"}
 *                          values: name, name_th, name_en, course, course_full, date_th, date_en, instructor, booking_no
 * The script stores the Canva tokens itself (CANVA_REFRESH_TOKEN …) after you connect once.
 *
 * Deploy → New deployment → Web app → Execute as: Me · Who has access: Anyone.
 * Open  <web app URL>?action=connect  once to sign in to Canva.
 * Open  <web app URL>?action=fields   to see the fields of the design and how they will be filled.
 */

const CANVA_API = 'https://api.canva.com/rest/v1';
const CANVA_AUTH = 'https://www.canva.com/api/oauth/authorize';
const CANVA_SCOPES = 'design:meta:read design:content:read design:content:write brandtemplate:meta:read brandtemplate:content:read';
const PDF_FOLDER_NAME = 'RANGSAN ใบประกาศ (PDF)';

function props_(){ return PropertiesService.getScriptProperties(); }
function prop_(k){ return (props_().getProperty(k) || '').trim(); }
function json_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function page_(title, body){
  return HtmlService.createHtmlOutput(
    `<meta name="viewport" content="width=device-width,initial-scale=1"><div style="font-family:sans-serif;max-width:560px;margin:40px auto;padding:0 16px;line-height:1.6">
     <h2>${title}</h2>${body}</div>`).setTitle(title);
}
function redirectUri_(){ return ScriptApp.getService().getUrl(); }

/* ---------- OAuth (authorization code + PKCE) ---------- */
function b64url_(bytes){ return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, ''); }
function randomString_(n){
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  let s = ''; for(let i = 0; i < n; i++) s += chars.charAt(Math.floor(Math.random() * chars.length)); return s;
}
function startConnect_(){
  const id = prop_('CANVA_CLIENT_ID');
  if(!id || !prop_('CANVA_CLIENT_SECRET')) return page_('ยังตั้งค่าไม่ครบ', 'ใส่ <b>CANVA_CLIENT_ID</b> และ <b>CANVA_CLIENT_SECRET</b> ใน Script properties ก่อน');
  const verifier = randomString_(64), state = randomString_(24);
  const challenge = b64url_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, verifier, Utilities.Charset.US_ASCII));
  CacheService.getScriptCache().put('pkce_' + state, verifier, 900);
  const url = CANVA_AUTH + '?' + [
    'code_challenge=' + challenge, 'code_challenge_method=s256',
    'scope=' + encodeURIComponent(CANVA_SCOPES), 'response_type=code',
    'client_id=' + encodeURIComponent(id), 'state=' + state,
    'redirect_uri=' + encodeURIComponent(redirectUri_())].join('&');
  return page_('เชื่อมต่อ Canva', `<p>กดปุ่มด้านล่าง แล้วล็อกอิน Canva และกด <b>Allow</b></p>
    <p><a href="${url}" target="_top" style="display:inline-block;padding:12px 18px;border-radius:10px;background:#7D2AE8;color:#fff;text-decoration:none;font-weight:700">เชื่อมต่อ Canva</a></p>
    <p style="color:#666;font-size:13px">Redirect URL ที่ต้องใส่ในหน้า integration ของ Canva:<br><code>${redirectUri_()}</code></p>`);
}
function finishConnect_(code, state){
  const verifier = CacheService.getScriptCache().get('pkce_' + state);
  if(!verifier) return page_('ลิงก์หมดอายุ', 'เปิด <code>?action=connect</code> ใหม่อีกครั้ง');
  const tok = tokenRequest_({ grant_type:'authorization_code', code: code, code_verifier: verifier, redirect_uri: redirectUri_() });
  if(!tok.access_token) return page_('เชื่อมต่อไม่สำเร็จ', '<pre>' + JSON.stringify(tok) + '</pre>');
  saveTokens_(tok);
  return page_('เชื่อมต่อ Canva แล้ว ✓', 'ปิดหน้านี้ได้เลย แล้วลองกดสร้างใบประกาศในแอพ');
}
function tokenRequest_(form){
  const auth = Utilities.base64Encode(prop_('CANVA_CLIENT_ID') + ':' + prop_('CANVA_CLIENT_SECRET'));
  const res = UrlFetchApp.fetch(CANVA_API + '/oauth/token', {
    method:'post', muteHttpExceptions:true, headers:{ Authorization:'Basic ' + auth }, payload: form });
  try{ return JSON.parse(res.getContentText()); }catch(e){ return { error: res.getContentText() }; }
}
function saveTokens_(tok){
  const p = { CANVA_ACCESS_TOKEN: tok.access_token, CANVA_TOKEN_EXPIRES: String(Date.now() + (Number(tok.expires_in) || 3600) * 1000 - 60000) };
  if(tok.refresh_token) p.CANVA_REFRESH_TOKEN = tok.refresh_token;   // Canva rotates the refresh token: keep the newest
  props_().setProperties(p);
}
function accessToken_(){
  if(prop_('CANVA_ACCESS_TOKEN') && Number(prop_('CANVA_TOKEN_EXPIRES')) > Date.now()) return prop_('CANVA_ACCESS_TOKEN');
  const rt = prop_('CANVA_REFRESH_TOKEN');
  if(!rt) throw new Error('ยังไม่ได้เชื่อมต่อ Canva — เปิด ?action=connect ก่อน');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    if(prop_('CANVA_ACCESS_TOKEN') && Number(prop_('CANVA_TOKEN_EXPIRES')) > Date.now()) return prop_('CANVA_ACCESS_TOKEN');
    const tok = tokenRequest_({ grant_type:'refresh_token', refresh_token: rt });
    if(!tok.access_token) throw new Error('ต่ออายุการเชื่อมต่อ Canva ไม่สำเร็จ — เปิด ?action=connect ใหม่ (' + JSON.stringify(tok).slice(0, 200) + ')');
    saveTokens_(tok); return tok.access_token;
  } finally { lock.releaseLock(); }
}
function api_(method, path, body){
  const opt = { method: method, muteHttpExceptions:true, headers:{ Authorization:'Bearer ' + accessToken_() } };
  if(body){ opt.contentType = 'application/json'; opt.payload = JSON.stringify(body); }
  const res = UrlFetchApp.fetch(CANVA_API + path, opt), code = res.getResponseCode();
  let data; try{ data = JSON.parse(res.getContentText()); }catch(e){ data = { raw: res.getContentText() }; }
  if(code >= 300) throw new Error('Canva ' + code + ': ' + (data.message || data.code || JSON.stringify(data)).toString().slice(0, 300));
  return data;
}

/* ---------- fields: what the design asks for, and which value fills each ---------- */
function datasetFields_(){
  const d = api_('get', '/designs/' + encodeURIComponent(prop_('CANVA_DESIGN_ID')) + '/dataset');
  return d.dataset || {};
}
function guessValue_(field){
  const f = String(field).toLowerCase();
  if(/อังกฤษ|english|(^|[_\s])en($|[_\s])/.test(f)){
    if(/ชื่อ|name/.test(f)) return 'name_en';
    if(/วัน|date/.test(f)) return 'date_en';
  }
  if(/ไทย|thai|(^|[_\s])th($|[_\s])/.test(f)){
    if(/ชื่อ|name/.test(f)) return 'name_th';
    if(/วัน|date/.test(f)) return 'date_th';
  }
  if(/อาจารย์|instructor|teacher/.test(f)) return 'instructor';
  if(/เลขที่|no\.?$|number|booking/.test(f)) return 'booking_no';
  if(/คอร์ส|course|หลักสูตร/.test(f)) return 'course';
  if(/วัน|date/.test(f)) return /[ก-๙]/.test(field) ? 'date_th' : 'date_en';
  if(/ชื่อ|name/.test(f)) return 'name';
  return '';
}
function fieldMap_(fields){
  let custom = {}; try{ custom = JSON.parse(prop_('FIELD_MAP') || '{}'); }catch(e){}
  const map = {};
  Object.keys(fields).forEach(k=>{ if(fields[k].type === 'text') map[k] = custom[k] || guessValue_(k); });
  return map;
}

/* ---------- make one certificate ---------- */
function makeCertificate_(s){
  const fields = datasetFields_(), map = fieldMap_(fields), data = {};
  Object.keys(map).forEach(k=>{ const v = s[map[k]]; if(v) data[k] = { type:'text', text: String(v) }; });
  if(!Object.keys(data).length) throw new Error('ไม่พบช่องข้อมูลในแบบใบประกาศ — เพิ่มช่องด้วยแอพ Data autofill ใน Canva ก่อน');
  const title = ('ใบประกาศ ' + (s.name || '') + ' ' + (s.date_th || '')).trim().slice(0, 255);
  let job = api_('post', '/autofills', { type:'create_from_design', design_id: prop_('CANVA_DESIGN_ID'), title: title, data: data }).job;
  for(let i = 0; job.status === 'in_progress' && i < 30; i++){ Utilities.sleep(1500); job = api_('get', '/autofills/' + job.id).job; }
  if(job.status !== 'success') throw new Error('Canva สร้างใบไม่สำเร็จ: ' + JSON.stringify(job.error || job.status));
  const design = job.result.design;
  // PDF
  let ex = api_('post', '/exports', { design_id: design.id, format:{ type:'pdf' } }).job;
  for(let i = 0; ex.status === 'in_progress' && i < 40; i++){ Utilities.sleep(1500); ex = api_('get', '/exports/' + ex.id).job; }
  let pdfUrl = '', pdfName = '';
  if(ex.status === 'success' && ex.urls && ex.urls[0]){
    const blob = UrlFetchApp.fetch(ex.urls[0]).getBlob();
    pdfName = (title.replace(/[\\/:*?"<>|]/g, '') || 'ใบประกาศ') + '.pdf';
    blob.setName(pdfName);
    const file = pdfFolder_().createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    pdfUrl = file.getUrl();
  }
  return { ok:true, designId: design.id, editUrl: design.urls && design.urls.edit_url || design.url, viewUrl: design.urls && design.urls.view_url || '',
           thumb: design.thumbnail && design.thumbnail.url || '', pdfUrl: pdfUrl, pdfName: pdfName, filled: Object.keys(data) };
}
function pdfFolder_(){
  const it = DriveApp.getFoldersByName(PDF_FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(PDF_FOLDER_NAME);
}

/* ---------- web app ---------- */
function doGet(e){
  const q = (e && e.parameter) || {};
  if(q.code && q.state) return finishConnect_(q.code, q.state);
  if(q.error) return page_('Canva ไม่อนุญาต', '<pre>' + q.error + ' ' + (q.error_description || '') + '</pre>');
  if(q.action === 'connect') return startConnect_();
  if(q.action === 'fields'){
    try{
      const f = datasetFields_(), m = fieldMap_(f);
      const rows = Object.keys(f).map(k=> `<tr><td><b>${k}</b></td><td>${f[k].type}</td><td>${m[k] || '<i>ไม่เติม</i>'}</td></tr>`).join('');
      return page_('ช่องข้อมูลในแบบใบประกาศ', `<table border="1" cellpadding="6" style="border-collapse:collapse"><tr><th>ช่องใน Canva</th><th>ชนิด</th><th>จะเติมด้วย</th></tr>${rows}</table>
        <p style="font-size:13px;color:#666">ถ้าจับคู่ผิด ใส่ FIELD_MAP ใน Script properties เช่น {"ชื่อ":"name_en"}</p>`);
    }catch(err){ return page_('อ่านช่องข้อมูลไม่ได้', '<pre>' + err.message + '</pre>'); }
  }
  return json_({ ok:true, service:'RANGSAN certificates', connected: !!prop_('CANVA_REFRESH_TOKEN'), design: !!prop_('CANVA_DESIGN_ID') });
}
function doPost(e){
  try{
    const s = JSON.parse(e.postData.contents || '{}');
    if(s.action === 'status') return json_({ ok:true, connected: !!prop_('CANVA_REFRESH_TOKEN') });
    if(!s.name) return json_({ ok:false, error:'ไม่มีชื่อผู้เรียน' });
    return json_(makeCertificate_(s));
  }catch(err){
    return json_({ ok:false, error: String(err && err.message || err) });
  }
}

/* run once from the editor to grant Drive / external-request permissions */
function authorizeOnce(){ pdfFolder_(); UrlFetchApp.fetch('https://www.canva.com', { muteHttpExceptions:true }); }
