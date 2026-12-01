// ESC Filler email sender, version 2.
// Works with ESC Filler v1 and v2. New in v2: CC, optional PDF copies, optional filing in Google Drive.
//
// Setup (about 2 minutes):
// 1. Open your existing project at https://script.google.com (or create a new one).
// 2. Replace all the code with this file and click Save.
// 3. For PDF copies only: on the left click Services (+), pick "Drive API", click Add.
// 4. Deploy > Manage deployments > edit (pencil) > Version: New version > Deploy.
//    (Editing the existing deployment keeps the same /exec link, so the app needs no change.)
// 5. The first run asks for permission to send email and use Drive. Allow it.

// Only allow sending to these email domains, so nobody else can use this to send mail.
// Leave empty [] to allow any address.
var ALLOWED_DOMAINS = [];   // e.g. ['yourcompany.com', 'gmail.com']

// Top folder in Google Drive for filed reports (used only when the app asks for filing).
var DRIVE_FOLDER_NAME = 'ESC Filler Reports';

var MAX_ATTACH_BYTES = 24 * 1024 * 1024; // Gmail's limit is 25 MB

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var opts = data.options || {};
    var recipients = splitList(data.to);
    var cc = splitList(data.cc);
    if (!recipients.length) throw new Error('No recipient.');
    checkDomains(recipients.concat(cc));

    var blobs = (data.files || []).map(function (f) {
      return Utilities.newBlob(Utilities.base64Decode(f.b64), f.mime, f.name);
    });
    var notes = [];

    // Optional PDF copies of the Word reports (needs the Drive API service).
    if (opts.pdf) {
      blobs.slice().forEach(function (b) {
        if (!/\.docx$/i.test(b.getName())) return;
        try { blobs.push(docxToPdf(b)); }
        catch (err) { notes.push('PDF copy of ' + b.getName() + ' was not made: ' + err.message); }
      });
    }

    // Optional filing in Google Drive: ESC Filler Reports / <site folder> / files
    var filedLinks = [];
    if (opts.drive) {
      try {
        var top = folderByName(DriveApp.getRootFolder(), DRIVE_FOLDER_NAME);
        blobs.forEach(function (b) {
          var site = (opts.siteFolders && opts.siteFolders[b.getName()]) || 'Logs';
          var f = folderByName(top, site).createFile(b.copyBlob().setName(b.getName()));
          filedLinks.push(b.getName() + ': ' + f.getUrl());
        });
      } catch (err) { notes.push('Filing in Drive failed: ' + err.message); }
    }

    var total = blobs.reduce(function (n, b) { return n + b.getBytes().length; }, 0);
    if (total > MAX_ATTACH_BYTES) throw new Error('Attachments are ' + Math.round(total / 1048576) + ' MB; email allows about 24 MB. Send fewer sites at a time.');

    var body = (data.body || '') + (notes.length ? '\n\nNotes:\n- ' + notes.join('\n- ') : '') + (filedLinks.length ? '\n\nFiled in Google Drive:\n' + filedLinks.join('\n') : '');
    var msg = { to: recipients.join(','), subject: data.subject || 'ESC Inspection Reports', body: body, attachments: blobs, name: 'ESC Filler' };
    if (cc.length) msg.cc = cc.join(',');
    MailApp.sendEmail(msg);
    return json({ ok: true, notes: notes, filed: filedLinks.length });
  } catch (err) {
    return json({ ok: false, error: String(err.message || err) });
  }
}

function doGet() {
  return json({ ok: true, version: 2, message: 'ESC Filler email sender v2 is running.' });
}

function splitList(v) { return String(v || '').split(/[,;]\s*/).map(function (s) { return s.trim(); }).filter(String); }

function checkDomains(list) {
  if (!ALLOWED_DOMAINS.length) return;
  list.forEach(function (r) {
    var domain = r.split('@').pop().toLowerCase();
    if (ALLOWED_DOMAINS.indexOf(domain) === -1) throw new Error('Sending to ' + r + ' is not allowed.');
  });
}

// Converts a .docx blob to PDF through a temporary Google Doc. Layout can shift slightly.
function docxToPdf(blob) {
  var tmp = Drive.Files.create({ name: blob.getName(), mimeType: MimeType.GOOGLE_DOCS }, blob);
  try {
    var pdf = DriveApp.getFileById(tmp.id).getAs(MimeType.PDF);
    return pdf.setName(blob.getName().replace(/\.docx$/i, '.pdf'));
  } finally {
    DriveApp.getFileById(tmp.id).setTrashed(true);
  }
}

function folderByName(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
