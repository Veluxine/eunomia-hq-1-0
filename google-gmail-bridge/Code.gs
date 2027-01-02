/**
 * Eunomia HQ Gmail bridge. Uses the Gmail API read-only scope and sends only
 * the approved employee report CSV to the HQ Worker. It does not modify mail.
 * Configure Script Properties: HQ_INGEST_URL, HQ_BRIDGE_TOKEN, DOMO_FROM.
 */
function syncDomoReports() {
  const props = PropertiesService.getScriptProperties();
  const endpoint = props.getProperty('HQ_INGEST_URL');
  const token = props.getProperty('HQ_BRIDGE_TOKEN');
  const allowedFrom = (props.getProperty('DOMO_FROM') || '').trim().toLowerCase();
  if (!endpoint || !token || !allowedFrom) throw new Error('Set HQ_INGEST_URL, HQ_BRIDGE_TOKEN, and exact DOMO_FROM first.');

  const query = 'newer_than:2d has:attachment filename:csv';
  const result = Gmail.Users.Messages.list('me', { q: query, maxResults: 100 });
  const messages = (result.messages || []).slice().reverse();
  const processed = JSON.parse(props.getProperty('PROCESSED_IDS') || '[]');
  const processedSet = new Set(processed);

  for (const item of messages) {
    if (processedSet.has(item.id)) continue;
    const message = Gmail.Users.Messages.get('me', item.id, { format: 'full' });
    const headers = Object.fromEntries((message.payload.headers || []).map(h => [h.name.toLowerCase(), h.value]));
    const from = (headers.from || '').toLowerCase();
    if (!from.includes(allowedFrom)) continue;
    const csv = findEmployeeCsv_(message.payload, item.id);
    if (!csv) continue;
    const response = UrlFetchApp.fetch(endpoint, {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + token },
      payload: JSON.stringify({ csv: csv.text, messageId: item.id, subject: headers.subject || 'DOMO employee report' }),
      muteHttpExceptions: true
    });
    if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) {
      throw new Error('HQ import failed (' + response.getResponseCode() + '): ' + response.getContentText().slice(0, 160));
    }
    processedSet.add(item.id);
  }
  props.setProperty('PROCESSED_IDS', JSON.stringify([...processedSet].slice(-150)));
}

function findEmployeeCsv_(payload, messageId) {
  const parts = flattenParts_(payload);
  for (const part of parts) {
    const filename = part.filename || '';
    if (!/results.by.employee.combined/i.test(filename) || !/\.csv$/i.test(filename)) continue;
    let data = part.body && part.body.data;
    if (!data && part.body && part.body.attachmentId) {
      data = Gmail.Users.Messages.Attachments.get('me', messageId, part.body.attachmentId).data;
    }
    if (!data) continue;
    const bytes = Utilities.base64DecodeWebSafe(data);
    if (bytes.length > 2000000) throw new Error('Employee CSV attachment exceeds 2 MB.');
    return { filename: filename, text: Utilities.newBlob(bytes).getDataAsString('UTF-8') };
  }
  return null;
}

function flattenParts_(part) {
  let out = [];
  if (part.parts) for (const child of part.parts) out = out.concat(flattenParts_(child));
  else out.push(part);
  return out;
}

function installHourlyTrigger() {
  for (const trigger of ScriptApp.getProjectTriggers()) {
    if (trigger.getHandlerFunction() === 'syncDomoReports') ScriptApp.deleteTrigger(trigger);
  }
  ScriptApp.newTrigger('syncDomoReports').timeBased().everyHours(1).create();
}
