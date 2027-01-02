function decodeAttachment(body, encoding) {
  const normalized = (encoding || '').trim().toLowerCase();
  if (normalized === 'base64') {
    const binary = atob(body.replace(/\s/g, ''));
    return new Uint8Array([...binary].map(character => character.charCodeAt(0)));
  }
  if (normalized === 'quoted-printable') {
    const binary = body.replace(/=\r?\n/g, '').replace(/=([\da-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    return Uint8Array.from(binary, character => character.charCodeAt(0));
  }
  return new TextEncoder().encode(body);
}

function extractCsvAttachments(rawEmail) {
  const match = rawEmail.match(/^content-type:\s*multipart\/[\w.+-]+;[^\r\n]*boundary=(?:"([^"]+)"|([^;\s]+))/im);
  if (!match) return [];
  const boundary = '--' + (match[1] || match[2]);
  return rawEmail.split(boundary).slice(1).flatMap(part => {
    const splitAt = part.search(/\r?\n\r?\n/);
    if (splitAt < 0) return [];
    const headers = part.slice(0, splitAt);
    const filenameMatch = headers.match(/content-disposition:[^\r\n]*filename\*?=(?:utf-8''|"?)([^";\r\n]+)/i);
    const filename = filenameMatch?.[1]?.trim();
    if (!filename || !/\.csv$/i.test(filename)) return [];
    const body = part.slice(splitAt).replace(/^\r?\n\r?\n/, '').replace(/\r?\n--?\s*$/, '').replace(/\r?\n$/, '');
    const transfer = headers.match(/^content-transfer-encoding:\s*([^\r\n]+)/im)?.[1] || '';
    const charset = headers.match(/^content-type:\s*text\/csv[^\r\n]*charset=([^;\s]+)/im)?.[1] || 'utf-8';
    try { return [{ filename, text: new TextDecoder(charset, { fatal: true }).decode(decodeAttachment(body, transfer)) }]; }
    catch { return []; }
  });
}

export async function receiveDomoReport(message, env, summarizeEmployeeCsv) {
  const allowedSenders = (env.DOMO_REPORT_SENDERS || '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
  if (!allowedSenders.length || !allowedSenders.includes(message.from.toLowerCase())) {
    message.setReject('Sender is not approved for Eunomia HQ report import');
    return;
  }
  if (message.rawSize > 5_000_000) {
    message.setReject('Report attachment exceeds Eunomia HQ import limit');
    return;
  }
  const raw = new TextDecoder('latin1').decode(await new Response(message.raw).arrayBuffer());
  const files = extractCsvAttachments(raw);
  const employeeFile = files.find(file => /results.by.employee.combined/i.test(file.filename));
  if (files.length !== 1 || !employeeFile) {
    message.setReject('Expected one Results by Employee Combined CSV');
    return;
  }
  if (!env.SOURCE_LINKS || !/^\d{1,8}$/.test(env.HQ_DISTRICT_ID || '')) {
    message.setReject('Eunomia HQ report storage or district is not configured');
    return;
  }
  let snapshot;
  try {
    snapshot = summarizeEmployeeCsv(employeeFile.text, env.HQ_DISTRICT_ID, 'DOMO scheduled report · received ' + new Date().toISOString());
  } catch {
    message.setReject('Employee report CSV did not match the configured district schema');
    return;
  }
  snapshot.delivery = 'domo_email';
  snapshot.subject = (message.headers.get('subject') || 'DOMO scheduled report').slice(0, 180);
  await env.SOURCE_LINKS.put('employee-summary:v1', JSON.stringify(snapshot));
}
