/**
 * RANGSAN Academy — ตัวกลางเชื่อม "กิจกรรม / วันไม่ว่าง / วันหยุด" จากแอพ เข้า Google Calendar ของทีม
 *
 * ติดตั้ง (ทำครั้งเดียว ใช้บัญชี Google ของร้าน):
 *  1. เปิด https://script.google.com → New project → ลบโค้ดเดิม แล้ววางไฟล์นี้ทั้งหมด → ตั้งชื่อ "RANGSAN Calendar"
 *  2. Project Settings (รูปเฟือง) → Time zone เลือก (GMT+07:00) Bangkok
 *  3. Deploy → New deployment → Select type: Web app
 *       Execute as: Me   ·   Who has access: Anyone   → Deploy → กด Authorize access แล้วอนุญาต
 *  4. คัดลอก Web app URL (ลงท้าย /exec) ไปวางในแอพ: ปฏิทิน → แถบ "📆 ปฏิทินทีม" → ตั้งค่า
 *  5. ในแอพกด "ซิงค์ทั้งหมด" หนึ่งครั้ง กิจกรรมที่มีอยู่จะเข้าไปในปฏิทินชื่อ "RANGSAN Academy"
 *
 * ให้อาจารย์เห็นปฏิทินบนมือถือ:
 *  calendar.google.com → ปฏิทิน "RANGSAN Academy" → การตั้งค่าและการแชร์ → แชร์กับบุคคลที่ระบุ → ใส่ Gmail ของอาจารย์
 *  อาจารย์กดรับในอีเมล แล้วเปิดแสดงปฏิทินนี้ในแอพปฏิทินของมือถือ จะมีแจ้งเตือนก่อนกิจกรรมเอง
 *
 * ถ้าแก้โค้ดภายหลัง: Deploy → Manage deployments → แก้ไข (ดินสอ) → Version: New version → Deploy  (URL เดิมใช้ต่อได้)
 */

const CAL_NAME = 'RANGSAN Academy';
const TZ = 'Asia/Bangkok';

function getCal_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('CAL_ID');
  let cal = id ? CalendarApp.getCalendarById(id) : null;
  if (!cal) {
    const found = CalendarApp.getCalendarsByName(CAL_NAME);
    cal = found && found.length ? found[0] : CalendarApp.createCalendar(CAL_NAME, { timeZone: TZ, color: CalendarApp.Color.BROWN });
    props.setProperty('CAL_ID', cal.getId());
  }
  return cal;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// เปิด URL ในเบราว์เซอร์เพื่อเช็คว่าใช้งานได้
function doGet() {
  try {
    const cal = getCal_();
    return json_({ ok: true, calendarId: cal.getId(), name: cal.getName() });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

// body: { op: 'upsert' | 'delete' | 'sync', items: [ { id, title, allDay, start:'YYYY-MM-DD', end:'YYYY-MM-DD', from:'HH:MM', to:'HH:MM', desc } ] }
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const op = body.op || 'upsert';
    const items = Array.isArray(body.items) ? body.items : [];
    const cal = getCal_();
    const props = PropertiesService.getScriptProperties();
    const results = [];
    items.forEach(function (it) {
      try { results.push(apply_(cal, props, op === 'delete' ? 'delete' : 'upsert', it)); }
      catch (err) { results.push({ id: it && it.id, ok: false, error: String(err) }); }
    });
    let removed = 0;
    if (op === 'sync') { // ลบนัดที่แอพไม่มีแล้ว (เฉพาะนัดที่ตัวกลางนี้สร้าง)
      const keep = {};
      items.forEach(function (it) { keep['ev_' + it.id] = true; });
      const all = props.getProperties();
      Object.keys(all).forEach(function (k) {
        if (k.indexOf('ev_') !== 0 || keep[k]) return;
        try { const ev = cal.getEventById(all[k]); if (ev) ev.deleteEvent(); } catch (err) {}
        props.deleteProperty(k); removed++;
      });
    }
    const failed = results.filter(function (r) { return r.ok === false; });
    return json_({ ok: failed.length === 0, done: results.length - failed.length, failed: failed, removed: removed, calendarId: cal.getId() });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function ymd_(s) { const p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
function at_(s, hm) { const d = ymd_(s); const t = String(hm || '00:00').split(':').map(Number); d.setHours(t[0] || 0, t[1] || 0, 0, 0); return d; }

function apply_(cal, props, op, it) {
  if (!it || !it.id) return { ok: false, error: 'missing id' };
  const key = 'ev_' + it.id;
  const evId = props.getProperty(key);
  let ev = null;
  if (evId) { try { ev = cal.getEventById(evId); } catch (err) { ev = null; } }

  if (op === 'delete') {
    if (ev) ev.deleteEvent();
    props.deleteProperty(key);
    return { id: it.id, ok: true, deleted: true };
  }

  const title = String(it.title || 'กิจกรรม').slice(0, 250);
  const desc = String(it.desc || '');
  const start = it.start, end = it.end || it.start;
  if (ev && ev.isAllDayEvent() !== !!it.allDay) { ev.deleteEvent(); ev = null; } // เปลี่ยนชนิดนัด → สร้างใหม่

  if (it.allDay) {
    const s = ymd_(start), eEx = ymd_(end); eEx.setDate(eEx.getDate() + 1); // วันสิ้นสุดของนัดทั้งวันนับแบบไม่รวม
    if (ev) ev.setAllDayDates(s, eEx); else ev = cal.createAllDayEvent(title, s, eEx, { description: desc });
  } else {
    const s = at_(start, it.from), e2 = at_(end, it.to || it.from);
    if (e2 <= s) e2.setTime(s.getTime() + 60 * 60 * 1000);
    if (ev) ev.setTime(s, e2); else ev = cal.createEvent(title, s, e2, { description: desc });
  }
  ev.setTitle(title);
  ev.setDescription(desc);
  ev.removeAllReminders();
  if (it.allDay) { ev.addPopupReminder(6 * 60); }            // 18:00 ของวันก่อนหน้า
  else { ev.addPopupReminder(24 * 60); ev.addPopupReminder(60); } // ล่วงหน้า 1 วัน และ 1 ชั่วโมง
  props.setProperty(key, ev.getId());
  return { id: it.id, ok: true, eventId: ev.getId() };
}
