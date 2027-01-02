/**
 * Eunomia HQ Gmail bridge. Reads the approved employee report CSV from Gmail
 * and sends it to the HQ Worker. It does not modify or delete email.
 * Configure Script Properties: HQ_INGEST_URL, HQ_BRIDGE_TOKEN, DOMO_FROM.
 */
function syncDomoReports() {
  const props = PropertiesService.getScriptProperties();
  const endpoint = props.getProperty('HQ_INGEST_URL');
  const token = props.getProperty('HQ_BRIDGE_TOKEN');
  const allowedFrom = (props.getProperty('DOMO_FROM') || '').trim().toLowerCase();

  if (!endpoint || !token || !allowedFrom) {
    throw new Error('Set HQ_INGEST_URL, HQ_BRIDGE_TOKEN, and exact DOMO_FROM first.');
  }

  // Keep a week of history available so a temporary bridge outage does not lose a report.
  const threads = GmailApp.search('newer_than:7d has:attachment filename:csv', 0, 100);
  // V2 intentionally replays the latest eligible report after the employee schema upgrade.
  const processed = JSON.parse(props.getProperty('PROCESSED_IDS_V2') || '[]');
  const processedSet = new Set(processed);

  for (const thread of threads) {
    for (const message of thread.getMessages()) {
      const messageId = message.getId();
      if (processedSet.has(messageId)) continue;

      const from = (message.getFrom() || '').toLowerCase();
      if (!from.includes(allowedFrom)) continue;

      const attachments = message.getAttachments({
        includeInlineImages: false,
        includeAttachments: true
      });
      const attachment = attachments.find(file => {
        const name = file.getName() || '';
        return /results.by.employee.combined/i.test(name) && /\.csv$/i.test(name);
      });
      if (!attachment) continue;

      const csvText = attachment.getDataAsString('UTF-8');
      const reportText = [
        message.getSubject() || '',
        message.getPlainBody() || '',
        message.getBody() || ''
      ].join(' ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ');
      const response = UrlFetchApp.fetch(endpoint, {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + token },
        payload: JSON.stringify({
          csv: csvText,
          messageId: messageId,
          subject: message.getSubject() || 'DOMO employee report',
          period: reportPeriod_(reportText)
        }),
        muteHttpExceptions: true
      });

      if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) {
        throw new Error(
          'HQ import failed (' + response.getResponseCode() + '): ' +
          response.getContentText().slice(0, 160)
        );
      }

      processedSet.add(messageId);
    }
  }

  props.setProperty('PROCESSED_IDS_V2', JSON.stringify([...processedSet].slice(-150)));
}

function reportPeriod_(text) {
  if (/month\s+to\s+date/i.test(text)) return 'Month to Date';
  if (/week\s+to\s+date/i.test(text)) return 'Week to Date';
  if (/previous\s+month/i.test(text)) return 'Previous Month';
  if (/\byesterday\b/i.test(text)) return 'Yesterday';
  if (/\btoday\b/i.test(text)) return 'Today';
  return 'Domo report';
}

function installQuarterHourTrigger() {
  for (const trigger of ScriptApp.getProjectTriggers()) {
    if (trigger.getHandlerFunction() === 'syncDomoReports') {
      ScriptApp.deleteTrigger(trigger);
    }
  }

  ScriptApp.newTrigger('syncDomoReports')
    .timeBased()
    .everyMinutes(15)
    .create();
}
