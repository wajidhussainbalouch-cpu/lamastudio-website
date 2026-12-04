export default function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({enabled:false});}
  const enabled=Boolean(process.env.BREVO_API_KEY && process.env.PARTNER_TURNSTILE_SECRET && process.env.PARTNER_TURNSTILE_SITE_KEY);
  return res.status(200).json({enabled,turnstileSiteKey:enabled?process.env.PARTNER_TURNSTILE_SITE_KEY:null});
}
