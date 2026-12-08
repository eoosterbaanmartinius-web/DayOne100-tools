/**
 * Final Countdown RSVP · Google Apps Script
 *
 * Setup, once:
 * 1. Create a new Google Sheet, e.g. "Final Countdown RSVP".
 * 2. Extensions > Apps Script. Replace the code with this file and save.
 * 3. Deploy > New deployment > type "Web app".
 *    Execute as: Me. Who has access: Anyone. Click Deploy and allow access.
 * 4. Copy the web app URL (ends in /exec) into SHEET_URL in final-countdown/index.html.
 *
 * Each guest gets one row (matched by a random id kept in their browser),
 * so changing an answer updates the row instead of adding a new one.
 * The page only reads names and what people bring for guests who said yes.
 */
const SHEET_NAME = 'RSVP';

function sheet_() {
  const ss = SpreadsheetApp.getActive();
  let s = ss.getSheetByName(SHEET_NAME);
  if (!s) {
    s = ss.insertSheet(SHEET_NAME);
    s.appendRow(['id', 'name', 'bringing', 'coming', 'updated']);
  }
  return s;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Stops a value from being read as a spreadsheet formula.
function clean_(v, max) {
  let s = String(v || '').trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function doGet() {
  const values = sheet_().getDataRange().getValues().slice(1);
  const rows = values
    .filter(r => r[3] === 'yes')
    .map(r => ({ name: String(r[1]).replace(/^'/, ''), bring: String(r[2]).replace(/^'/, ''), go: 'ja' }));
  return json_({ rows: rows });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents || '{}');
    const id = String(d.id || '').slice(0, 64);
    const name = clean_(d.name, 60);
    if (!id || !name) return json_({ ok: false });
    const rec = [id, name, clean_(d.bring, 140), d.go === 'ja' ? 'yes' : 'no', new Date()];
    const s = sheet_();
    const ids = s.getRange(1, 1, s.getLastRow(), 1).getValues();
    for (let i = 1; i < ids.length; i++) {
      if (ids[i][0] === id) {
        s.getRange(i + 1, 1, 1, rec.length).setValues([rec]);
        return json_({ ok: true });
      }
    }
    s.appendRow(rec);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false });
  } finally {
    lock.releaseLock();
  }
}
