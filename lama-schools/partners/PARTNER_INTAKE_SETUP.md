# LAMA Schools Partner Enquiry — deployment and security checklist

## Current state
- The partner site at `/partners/` has a non-binding application form.
- `/api/lama-partner-config` reports whether safe server-side email intake is configured.
- `/api/lama-partner-enquiry` validates required fields and consent, uses Cloudflare Turnstile server-side verification, then delivers the enquiry to `info@lamastudio.pk` using Brevo transactional email.
- When the service is not configured/available, the browser opens a prepared email instead. The visitor must click Send in their own email app.
- There is **no database**, no administrator dashboard, no live application list, and no claim that enquiries are automatically stored.

## Before activation
1. Verify `info@lamastudio.pk` as a permitted Brevo transactional sender; confirm sender-domain authentication and mail deliverability.
2. Create a Cloudflare Turnstile widget allowing `lamaschools.lamastudio.pk`. Also permit `www.lamastudio.pk` only if the form is deployed there.
3. In the Vercel project `lamastudio-website` → Settings → Environment Variables, add:
   - `BREVO_API_KEY` — **sensitive secret**, not public.
   - `PARTNER_TURNSTILE_SECRET` — **sensitive secret**, not public.
   - `PARTNER_TURNSTILE_SITE_KEY` — public site key, Vercel environment variable so page config is only shown when configured.
   Target production; redeploy after changes. Do not place private keys in GitHub or the browser.
4. Review Vercel/server firewall or WAF rate-limiting for `/api/lama-partner-enquiry`, email sending quotas and suspicious traffic. Turnstile alone is not a rate limiter.
5. Add a privacy notice explaining what personal data the enquiry sends, who receives it, retention, access and deletion/contact requests.
6. Do not use student or staff personal data in enquiry messages.

## Production acceptance tests
- Form on the LAMA Schools custom domain opens challenge when enabled.
- One genuine dummy enquiry is received at `info@lamastudio.pk`, with correct reply-to.
- Missing fields, invalid email/phone/model, absent consent, missing/expired bot token, foreign origin, wrong content type, oversized form and honeypot submissions are rejected.
- Brevo outage results in visible email fallback, never a false success.
- Confirm no secret is exposed by `/api/lama-partner-config` or any frontend JavaScript.
- Confirm CAPTCHA and form work on Android Chrome and desktop.

## Management dashboard — still to build
Use a **separate** verified data store, not LAMA PPSC Academy, LAMA Bazaar or production school databases. Plan:
- Named administrator accounts with MFA, least-privilege access, encrypted data and server-enforced authorization.
- Application records: school model, proposed site, budget range, building and initial student target.
- Stages: new → contacted → feasibility → review → approved/declined; audit changes and authorized notes.
- Email confirmation, consent/retention policy, export and deletion requests, anti-abuse monitoring.
- No franchise-payment workflow until legal agreements and regulatory processes are approved.

## Original illustrated PDF
The 10-page image PDF was created in this conversation but has **not** been transferred to the website repository. The website currently offers a ten-section printable HTML prospectus. Upload the final approved image PDF as `lama-schools/partners/LAMA_Schools_Professional_Partner_Proposal_10_Pages.pdf`, then add a verified download link. Do not link to a missing file.
