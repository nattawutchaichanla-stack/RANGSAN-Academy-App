/**
 * RANGSAN Academy · ตัวรับไฟล์ PDF ค่าคอม → Google Drive
 * วางไฟล์นี้ใน Apps Script ของบัญชีที่จะเก็บไฟล์ แล้ว Deploy เป็น Web app
 * (Execute as: Me · Who has access: Anyone)
 *
 * ไฟล์จะถูกเก็บที่:  My Drive / ค่าคอมรังสรรค์ / 2026-12 (ธ.ค. 69) / ค่าคอม-อ.ตั้ม-2026-12.pdf
 * ถ้ากดบันทึกซ้ำ เดือนเดียวกัน คนเดียวกัน → แทนที่ไฟล์เดิม (ไฟล์เก่าย้ายไปถังขยะ)
 */

const KEY = 'rsg-eRZcsuKY-oPU_w1W';      // ต้องตรงกับในแอป (ห้ามแก้)
const ROOT_FOLDER = 'ค่าคอมรังสรรค์';

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.key !== KEY) return json_({ ok: false, error: 'รหัสไม่ถูกต้อง' });

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const root = folder_(DriveApp.getRootFolder(), ROOT_FOLDER);
      if (d.ping) {
        return json_({ ok: true, owner: Session.getEffectiveUser().getEmail(), folderUrl: root.getUrl() });
      }
      if (!d.data) return json_({ ok: false, error: 'ไม่มีไฟล์' });

      const sub = d.month ? folder_(root, clean_(d.month)) : root;
      const name = clean_(d.fileName || 'ค่าคอม.pdf');

      let replaced = false;
      const old = sub.getFilesByName(name);
      while (old.hasNext()) { old.next().setTrashed(true); replaced = true; }

      const blob = Utilities.newBlob(Utilities.base64Decode(d.data), 'application/pdf', name);
      const file = sub.createFile(blob);
      file.setDescription('ค่าคอม ' + (d.who || '') + ' · บันทึกโดย ' + (d.by || '-') + ' · ' + new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' }));

      return json_({ ok: true, url: file.getUrl(), folderUrl: sub.getUrl(), name: name, replaced: replaced });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function doGet() {
  return json_({ ok: true, app: 'RANGSAN · ค่าคอม → Google Drive' });
}

// กด ▶ Run ฟังก์ชันนี้ 1 ครั้งตอนติดตั้ง เพื่ออนุญาตสิทธิ์ Drive และสร้างโฟลเดอร์
function setup() {
  const root = folder_(DriveApp.getRootFolder(), ROOT_FOLDER);
  Logger.log('พร้อมใช้งาน · โฟลเดอร์: ' + root.getUrl());
}

function folder_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}
function clean_(s) {
  return String(s).replace(/[\\/:*?"<>|]/g, '-').trim().slice(0, 120);
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
