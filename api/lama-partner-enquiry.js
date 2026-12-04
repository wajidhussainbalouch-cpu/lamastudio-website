/**
 * Non-binding LAMA Schools partner interest email intake.
 * Enabled only when BREVO_API_KEY is configured in Vercel production secrets.
 * No partner data is persisted in School Suite, PPSC Academy or LAMA Bazaar.
 */
const FIELDS = {
  name: 100, email: 160, phone: 35, city: 140, model: 80,
  plan: 80, budget: 80, building: 80, students: 10, notes: 1500
};
const EXPECTED_ORIGINS = new Set([
  'https://lamaschools.lamastudio.pk',
  'https://www.lamastudio.pk'
]);
function clean(value, max) {
  if (typeof value !== 'string') return '';
  return value.normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max);
}
function escapeHtml(s){
  return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({ok:false,message:'POST required'});}
  const origin=req.headers.origin;
  if(!EXPECTED_ORIGINS.has(origin))return res.status(403).json({ok:false,message:'Invalid origin'});
  const size=Number(req.headers['content-length']||0);
  if(size>8000)return res.status(413).json({ok:false,message:'Submission too large'});
  const type=String(req.headers['content-type']||'');
  if(!type.toLowerCase().includes('application/json'))return res.status(415).json({ok:false,message:'JSON required'});
  const raw=req.body;
  if(!raw || Array.isArray(raw)||typeof raw!=='object')return res.status(400).json({ok:false,message:'Invalid form'});
  if(raw.website || raw.nickname)return res.status(400).json({ok:false,message:'Invalid submission'});
  const out={};
  for(const [key,max] of Object.entries(FIELDS))out[key]=clean(raw[key],max);
  if(!out.name || !out.city || !out.phone || !out.email || !out.model || !out.plan || raw.consent!==true){
    return res.status(400).json({ok:false,message:'Please complete required fields and consent'});
  }
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email) || /[\s<>\r\n]/.test(out.email)){
    return res.status(400).json({ok:false,message:'Invalid email address'});
  }
  if(!/^[0-9+ ()\-.]{7,35}$/.test(out.phone))return res.status(400).json({ok:false,message:'Invalid phone number'});
  if(!['LAMA School','LAMA Islamic School','LAMA International School','Undecided / discuss options'].includes(out.model))return res.status(400).json({ok:false,message:'Invalid school model'});
  if(!['Open a new school','Convert an existing school','Explore a joint venture'].includes(out.plan))return res.status(400).json({ok:false,message:'Invalid project type'});
  if(out.students && (!/^\d{1,5}$/.test(out.students)||Number(out.students)>5000))return res.status(400).json({ok:false,message:'Invalid student count'});
  const key=process.env.BREVO_API_KEY, turnstileSecret=process.env.PARTNER_TURNSTILE_SECRET;
  if(!key||!turnstileSecret||!process.env.PARTNER_TURNSTILE_SITE_KEY){
    return res.status(503).json({ok:false,message:'Online submissions are not yet enabled. Use the email option.'});
  }
  const token=clean(raw.turnstileToken,2048);
  if(!token)return res.status(400).json({ok:false,message:'Complete the verification challenge'});
  try{
    const form=new URLSearchParams({secret:turnstileSecret,response:token});
    const check=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:form,
      signal:AbortSignal.timeout(8000)
    });
    if(!check.ok)return res.status(503).json({ok:false,message:'Verification temporarily unavailable'});
    const verified=await check.json();
    if(!verified.success || !['lamaschools.lamastudio.pk','www.lamastudio.pk'].includes(verified.hostname)){
      return res.status(400).json({ok:false,message:'Verification failed. Please try again'});
    }
  }catch(e){return res.status(503).json({ok:false,message:'Verification temporarily unavailable'});}

  const safe=Object.entries(out).map(([k,v])=>'<tr><th align="left" style="padding:8px;border:1px solid #ddd">'+escapeHtml(k)+'</th><td style="padding:8px;border:1px solid #ddd">'+escapeHtml(v)+'</td></tr>').join('');
  try{
    const result=await fetch('https://api.brevo.com/v3/smtp/email',{
      method:'POST',
      headers:{'api-key':key,'content-type':'application/json','accept':'application/json'},
      body:JSON.stringify({
        sender:{name:'LAMA Schools Partnership Website',email:'info@lamastudio.pk'},
        to:[{email:'info@lamastudio.pk',name:'LAMA Schools Partner Desk'}],
        replyTo:{email:out.email,name:out.name},
        subject:'New LAMA Schools Partner Interest — '+out.model,
        htmlContent:'<h2>New non-binding partner enquiry</h2><p>Applicant consented to send the following details. Do not consider this a signed agreement.</p><table style="border-collapse:collapse">'+safe+'</table>',
        textContent:'LAMA Schools partner enquiry\n'+Object.entries(out).map(([k,v])=>k+': '+v).join('\n')
      }),signal:AbortSignal.timeout(9000)
    });
    if(!result.ok){console.error('Partner Brevo provider error',result.status);return res.status(502).json({ok:false,message:'Delivery service is unavailable. Please use email.'});}
    return res.status(200).json({ok:true,message:'Your enquiry was sent to LAMA Schools.'});
  }catch(e){console.error('Partner intake transport failure',e?.name||'error');return res.status(502).json({ok:false,message:'Delivery service is unavailable. Please use email.'});}
}