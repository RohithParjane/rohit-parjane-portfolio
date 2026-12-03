// Emails Rohit when a visitor uses "Leave Rohit a message" in the Leo & Hedwig chat.
// Free: uses Resend's free plan (100 emails/day). Needs RESEND_API_KEY in Vercel's environment variables.
// Without the key it does nothing, and the message is still saved in Insights.
const TO = 'rparjane@gmail.com';
const SITE = 'https://rohit-parjane-portfolio.vercel.app';
const PAGES = { recruiter: 'Recruiter view', home: 'Home', work: 'Work', case1: 'Case study 1', case2: 'Case study 2', case5: 'Portfolio case study', about: 'My Story', play: 'Playground', resume: 'Resume', contact: 'Contact', insights: 'Insights' };

const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const readBody = (req) => new Promise((resolve) => {
  if (req.body && typeof req.body === 'object') return resolve(req.body);
  let d = ''; req.on('data', (c) => { d += c; if (d.length > 8000) req.destroy(); });
  req.on('end', () => { try { resolve(JSON.parse(d || '{}')); } catch (e) { resolve({}); } });
  req.on('error', () => resolve({}));
});

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  const done = (code, o) => { res.statusCode = code; res.end(JSON.stringify(o)); };
  if (req.method !== 'POST') return done(405, { ok: false });
  const origin = req.headers.origin || '';
  if (origin && !/^https:\/\/rohit-parjane-portfolio[a-z0-9-]*\.vercel\.app$/.test(origin) && !/^http:\/\/localhost(:\d+)?$/.test(origin)) return done(403, { ok: false });
  const key = process.env.RESEND_API_KEY;
  if (!key) return done(200, { ok: false, reason: 'no-key' });

  const b = await readBody(req);
  const name = String(b.name || '').trim().slice(0, 60);
  const contact = String(b.contact || '').trim().slice(0, 100);
  const msg = String(b.msg || '').trim().slice(0, 1000);
  const page = PAGES[b.page] || 'Home';
  if (name.length < 2 || msg.length < 2 || String(b.w || '')) return done(400, { ok: false });

  const isMail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
  const tel = contact.replace(/[^\d+]/g, '');
  const reply = isMail
    ? `<a href="mailto:${esc(contact)}?subject=${encodeURIComponent('Re: your message on my portfolio')}" style="display:inline-block;padding:10px 18px;border-radius:99px;background:#d6ab60;color:#0f1a35;text-decoration:none;font-weight:600">Reply to ${esc(name.split(' ')[0])}</a>`
    : tel.length >= 8
      ? `<a href="https://wa.me/${esc(tel.replace(/^\+/, ''))}" style="display:inline-block;padding:10px 18px;border-radius:99px;background:#d6ab60;color:#0f1a35;text-decoration:none;font-weight:600">WhatsApp ${esc(name.split(' ')[0])}</a>`
      : '<p style="color:#9aa4c0;margin:0">No email or phone left, so you can’t reply directly.</p>';
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;background:#0f1a35;color:#f1e9d6;padding:24px;border-radius:12px;border:1px solid #d6ab60">
<p style="margin:0 0 4px;color:#d6ab60;font-size:11px;letter-spacing:.18em;text-transform:uppercase">New message from your portfolio</p>
<h2 style="margin:0 0 16px;font-size:20px;color:#fff">${esc(name)}</h2>
<p style="margin:0 0 6px;color:#9aa4c0;font-size:13px">Contact: <span style="color:#fff">${esc(contact || '—')}</span> · Sent from: <span style="color:#fff">${esc(page)}</span></p>
<div style="margin:14px 0 18px;padding:14px;border-radius:8px;background:#1c2b4d;white-space:pre-wrap;line-height:1.5;color:#fff">${esc(msg)}</div>
${reply}
<p style="margin:18px 0 0;font-size:12px;color:#9aa4c0">Also saved in <a href="${SITE}/#insights" style="color:#f6d58b">Insights → Messages from the chat</a>.</p></div>`;

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'Portfolio chat <onboarding@resend.dev>',
        to: [TO],
        subject: `New message from ${name} on your portfolio`,
        html,
        ...(isMail ? { reply_to: contact } : {})
      })
    });
    return done(r.ok ? 200 : 502, { ok: r.ok });
  } catch (e) {
    return done(502, { ok: false });
  }
};
