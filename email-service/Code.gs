/**
 * خدمة إرسال رسائل منجد. تعمل من حساب Google الخاص بمنجد، وترسل من بريده.
 * خطوات التركيب في README.md.
 */
var TEAM = 'munjid.sa@gmail.com';
var LABELS = {
  type: 'نوع الشريك', name: 'الاسم الكامل', org: 'اسم الجهة', role: 'المسمى الوظيفي',
  phone: 'رقم الجوال', email: 'البريد الإلكتروني', company: 'اسم الشركة', size: 'عدد الموظفين',
  times: 'المواعيد المفضلة للتواصل', need: 'وصف الاحتياج', city: 'المدينة أو نطاق العمل',
  expertise: 'مجال الخبرة أو الخدمات', how: 'كيفية التعاون', link: 'الموقع أو LinkedIn'
};
var REQUIRED = {
  trial: ['email'],
  service: ['name', 'phone', 'email', 'company'],
  partner: ['type', 'name', 'phone', 'email', 'expertise', 'how']
};

function doPost(e) {
  try {
    return reply(handle(JSON.parse(e.postData.contents)));
  } catch (err) {
    console.error(err);
    return reply({ ok: false, error: 'failed' });
  }
}

function handle(d) {
  if (d.website) return { ok: true }; // Filled only by bots.
  var need = Object.prototype.hasOwnProperty.call(REQUIRED, d.kind) ? REQUIRED[d.kind] : null;
  if (!need) return { ok: false, error: 'invalid' };
  var f = {};
  Object.keys(LABELS).forEach(function (k) { f[k] = String((d.fields || {})[k] || '').trim().slice(0, 1000); });
  if (need.some(function (k) { return !f[k]; })) return { ok: false, error: 'invalid' };
  if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/.test(f.email) || f.email.length > 160) return { ok: false, error: 'invalid' };
  if (d.kind !== 'trial' && d.consent !== true) return { ok: false, error: 'invalid' };
  var report = String(d.report || '').slice(0, 20000);
  if (d.kind === 'trial' && !report) return { ok: false, error: 'invalid' };

  var blocked = limited(f.email.toLowerCase());
  if (blocked) return { ok: false, error: blocked };
  if (MailApp.getRemainingDailyQuota() < 2) return { ok: false, error: 'busy' };

  // The team copy goes first so that a request is never lost. A trial is never copied to the team.
  if (d.kind !== 'trial') {
    var rows = Object.keys(LABELS).filter(function (k) { return f[k]; })
      .map(function (k) { return LABELS[k] + ': ' + f[k]; }).join('\n');
    mail(TEAM, (d.kind === 'service' ? 'طلب خدمة جديد' : 'طلب شراكة جديد'),
      rows + (d.kind === 'service' && report ? '\n\n' + report : ''), f.email);
  }
  var safe = withoutLinks(report);
  try {
    if (d.kind === 'trial') mail(f.email, 'تقرير التشخيص المجاني من منجد', 'شكرًا لتجربتك منجد.\n\n' + safe);
    if (d.kind === 'service') mail(f.email, 'وصلنا طلبك | منجد', 'وصلنا طلبك. سنتواصل معك قريبًا لترتيب التشخيص العميق.' + (safe ? '\n\n' + safe : ''));
    if (d.kind === 'partner') mail(f.email, 'وصلنا طلب الشراكة | منجد', 'شكرًا لك، وصلنا طلب الشراكة. سنتواصل معك قريبًا.');
  } catch (err) {
    if (d.kind === 'trial') throw err;
    console.error(err); // The team already has the request, so asking to resend would duplicate it.
  }
  return { ok: true };
}

// Anyone can call this address, so limit how much mail it can send.
function limited(address) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return 'busy';
  try {
    var cache = CacheService.getScriptCache();
    var one = 'e:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, address));
    var mine = Number(cache.get(one) || 0), all = Number(cache.get('all') || 0);
    if (mine >= 3) return 'limit';
    if (all >= 30) return 'busy';
    cache.put(one, String(mine + 1), 3600);
    cache.put('all', String(all + 1), 3600);
    return '';
  } finally {
    lock.releaseLock();
  }
}

// Text written by a visitor must not turn Munjid's mail into someone else's advertisement.
function withoutLinks(s) {
  return s.replace(/(?:https?:\/\/|www\.)\S+/gi, '[رابط محذوف]').replace(/\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:\/\S*)?/gi, '[رابط محذوف]');
}

function mail(to, subject, text, replyTo) {
  var html = '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;font-size:15px;line-height:1.9;color:#0B2D6B;max-width:640px;margin:auto">' +
    '<div style="background:#061B42;color:#fff;padding:16px 20px;border-bottom:4px solid #FA6E29;font-size:20px;font-weight:bold">منجد</div>' +
    '<div style="padding:20px;background:#F6FAFC">' + escapeHtml(text).replace(/\n/g, '<br>') + '</div></div>';
  MailApp.sendEmail({ to: to, subject: subject, body: text, htmlBody: html, name: 'منجد', replyTo: replyTo || TEAM });
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// شغّلها مرة واحدة من المحرر لمنح الصلاحية ووصول رسالة تجريبية إلى بريد منجد.
function testMail() {
  mail(TEAM, 'رسالة تجريبية من موقع منجد', 'خدمة الإرسال تعمل.');
}
