/**
 * Document Tracking Database API
 * ผูกกับชีต "ติดตามเอกสาร 70" (คอลัมน์ A-F: planId, id, step, location, notes, lastModified)
 *
 * GET  ?action=tracking  -> คืนข้อมูลสถานะติดตามทั้งหมดเป็น JSON (หน้าเว็บใช้แทนการอ่าน CSV สาธารณะ
 *                           ทำให้ชีตไม่ต้องแชร์แบบ "ทุกคนที่มีลิงก์")
 * GET  (ไม่มี action)      -> ข้อความตรวจสถานะ API
 * POST (JSON body)         -> เพิ่ม/อัปเดตสถานะของรายการ (จับคู่ด้วย planId + id)
 *
 * หลังแก้ไฟล์นี้ ต้อง Deploy > Manage deployments > แก้ deployment เดิม > Version: New version
 * (ถ้ากด New deployment จะได้ URL ใหม่ ต้องไปเปลี่ยน TRACKING_APPS_SCRIPT_URL ใน index.html ด้วย)
 * Who has access ต้องเป็น "Anyone"
 */

function getTrackingSheet_() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
}

function doGet(e) {
  var action = e && e.parameter ? e.parameter.action : '';

  if (action === 'tracking') {
    var sheet = getTrackingSheet_();
    // getDisplayValues ให้ค่าเป็นข้อความตามที่เห็นในชีต (เหมือนที่ export CSV เคยให้)
    var values = sheet.getDataRange().getDisplayValues();
    var headers = values.length ? values[0].map(function (h) { return String(h).trim(); }) : [];
    var rows = [];
    for (var i = 1; i < values.length; i++) {
      var r = values[i];
      if (!String(r[1] || '').trim()) continue; // ข้ามแถวที่ไม่มี id
      var obj = {};
      for (var c = 0; c < headers.length; c++) {
        if (headers[c]) obj[headers[c]] = r[c];
      }
      rows.push(obj);
    }
    return ContentService.createTextOutput(JSON.stringify({ ok: true, rows: rows }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  return ContentService.createTextOutput("Document Tracking Database API is Ready.")
    .setMimeType(ContentService.MimeType.TEXT);
}

function doPost(e) {
  // ล็อกกันกรณีเจ้าหน้าที่หลายคนกดบันทึกพร้อมกัน แล้วเกิดแถวซ้ำ/เขียนทับกัน
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = getTrackingSheet_();
    var data = JSON.parse(e.postData.contents);

    var planId = data.planId;
    var id = data.id;
    var step = data.step;
    var location = data.location;
    var notes = data.notes;
    var lastModified = data.lastModified;

    var rows = sheet.getDataRange().getValues();

    // ค้นหาแถวที่ตรงกับ planId และ id
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) == String(planId) && String(rows[i][1]) == String(id)) {
        sheet.getRange(i + 1, 3, 1, 4).setValues([[step, location, notes, lastModified]]); // C-F
        return ContentService.createTextOutput("Updated");
      }
    }

    // หากไม่พบ ให้เพิ่มแถวใหม่
    sheet.appendRow([planId, id, step, location, notes, lastModified]);
    return ContentService.createTextOutput("Added");
  } finally {
    lock.releaseLock();
  }
}
