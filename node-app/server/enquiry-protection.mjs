import {isIP} from 'node:net';

// Trust forwarding only from the explicitly trusted local proxy transport.
export function enquiryClientIP(req,{trustProxy=false,unixSocket=false}={}) {
  const direct=req.socket.remoteAddress||'unknown';
  const forwarded=String(req.headers['x-forwarded-for']||'').split(',')[0].trim();
  const local=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(direct)||(unixSocket&&!req.socket.remoteAddress);
  return trustProxy&&local&&isIP(forwarded)?forwarded:direct;
}

// Flags never reject or archive a potentially legitimate enquiry.
export function enquiryReviewFlags(body) {
  const flags=[];
  const domain=String(body.email||'').toLowerCase().split('@').pop();
  if(['cocopat.us','in-wonderchef.com','retromaison.com'].includes(domain)) flags.push('Sender domain requires independent identity verification');
  const message=String(body.message||'');
  if(/(?:we (?:provide|offer).{0,100}(?:developers|calling|seo services)|Rs\.?\s*2\s*per minute|three.day.{0,100}(?:training|course)|decision.maker responsible for Business Development)/is.test(message)) flags.push('Possible vendor or promotional message; review purchase intent');
  if((message.match(/https?:\/\//gi)||[]).length>4) flags.push('Multiple external links; review before opening');
  return flags;
}

export function enquirySource(req,origin) {
  // Referrer is a client declaration, not proof of identity or an SEO channel.
  let page='';
  try { const u=new URL(req.headers.referer); if(u.origin===origin) page=u.pathname.slice(0,500); } catch {}
  return {endpoint:'/api/contact',page,origin:String(req.headers.origin||'').slice(0,200),userAgent:String(req.headers['user-agent']||'').slice(0,500)};
}

export const normalizedEnquiryMessage = value => String(value).normalize('NFKC').trim().replace(/\s+/gu,' ');

// Explicit QA labels only: ordinary customer language such as "testing an MVP"
// must not classify a buyer as a test. Flags remain advisory, never a rejection.
export function enquiryAnalyticsStatus(body,flags=[]) {
  const message=String(body.message||'').trim();
  const name=String(body.name||'').trim();
  if(/^(?:INTERNAL SEO TEST\b|TEST ONLY:)/i.test(message)&&/^(?:SEO verification test|NekSoft SEO Test|NekSoft Conversion QA)$/i.test(name))return 'test';
  return flags.length?'review_required':'unverified';
}
