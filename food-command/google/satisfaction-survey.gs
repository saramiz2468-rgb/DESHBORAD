/**
 * FOOD COMMAND | סקר שביעות רצון – מדור הסעדה
 *
 * Creates five identical survey forms, one per kitchen, all writing to ONE
 * Google Sheet. The kitchen is fixed by the form itself (each kitchen gets
 * its own QR code), and each kitchen's answers land in a tab named with the
 * kitchen id: north, center, center_branch, jerusalem, south.
 *
 * How to run:
 *   1. script.google.com → New project → delete the sample code → paste this file.
 *   2. Choose the function setupSatisfactionSurvey → Run → approve permissions.
 *   3. The run log (יומן ביצוע) shows the spreadsheet link and the 5 form links.
 *      They are also in the "config" tab of the spreadsheet.
 * The script stores no passwords or keys.
 */

var KITCHENS = [
  ['north', 'צפון'],
  ['center', 'מרכז'],
  ['center_branch', 'שלוחת מרכז'],
  ['jerusalem', 'ירושלים'],
  ['south', 'דרום']
];

var RATINGS = [
  'טעם ואיכות המזון',
  'מגוון המנות',
  'כמות המזון',
  'ניקיון חדר האוכל',
  'שירות צוות המטבח',
  'שביעות רצון כללית'
];

function setupSatisfactionSurvey() {
  var ss = SpreadsheetApp.create('FOOD COMMAND | סקר שביעות רצון – תשובות');
  var config = [];
  KITCHENS.forEach(function (k) {
    var id = k[0], name = k[1];
    var form = FormApp.create('סקר שביעות רצון – מדור הסעדה – ' + name);
    form.setTitle('סקר שביעות רצון – מדור הסעדה')
      .setDescription('מטבח: ' + name + '\n\n' +
        'דעתך חשובה לנו! נשמח לקבל את המשוב שלך.\n' +
        'דרג מ־1 עד 5 (5 – מרוצה מאוד).')
      .setCollectEmail(false)
      .setAllowResponseEdits(false)
      .setShowLinkToRespondAgain(false)
      .setConfirmationMessage('תודה על שיתוף הפעולה!');
    RATINGS.forEach(function (title) {
      form.addScaleItem().setTitle(title).setBounds(1, 5).setLabels('לא מרוצה', 'מרוצה מאוד').setRequired(true);
    });
    form.addParagraphTextItem().setTitle('מלל חופשי')
      .setHelpText('נקודות לשימור, הצעות לשיפור, רעיונות, תקלות או הערות נוספות.');
    form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
    SpreadsheetApp.flush();
    var sheet = findSheetForForm_(ss, form.getId());
    if (sheet) sheet.setName(id);
    config.push([id, name, form.getPublishedUrl(), form.getEditUrl(), form.getId()]);
  });
  var cfg = ss.insertSheet('config');
  cfg.getRange(1, 1, 1, 5).setValues([['kitchen_id', 'kitchen_name', 'form_url', 'edit_url', 'form_id']]);
  cfg.getRange(2, 1, config.length, 5).setValues(config);
  ss.getSheets().forEach(function (s) {
    var keep = s.getName() === 'config' || KITCHENS.some(function (k) { return k[0] === s.getName(); });
    if (!keep && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s);
  });
  Logger.log('גיליון התשובות: ' + ss.getUrl());
  config.forEach(function (r) { Logger.log(r[1] + ': ' + r[2]); });
}

function findSheetForForm_(ss, formId) {
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    var url = sheets[i].getFormUrl();
    if (url && url.indexOf(formId) !== -1) return sheets[i];
  }
  return null;
}
