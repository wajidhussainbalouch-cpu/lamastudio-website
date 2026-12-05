/* AskLama v4 — prevent unstyled chat flashes on slow page loads. */
(() => {
  'use strict';
  if (document.getElementById('askLamaChatBox')) return;

  // Keep all widget markup out of layout until its own stylesheet is ready.
  // This must not rely on external CSS, which may arrive after the dashboard.
  const root = document.createElement('div');
  root.className = 'asklama-widget-container';
  root.style.display = 'none';
  let stylesReady = false, stylesLoading = false, pendingOpen = false;
  root.innerHTML = [
    "<div class='asklama-scrim' id='askLamaScrim' aria-hidden='true' hidden style='display:none'></div>",
    "<section class='asklama-chat-box' id='askLamaChatBox' role='dialog' aria-modal='true' aria-label='AskLama chat' aria-hidden='true' hidden style='display:none'>",
      "<div class='asklama-header'>",
        "<div class='asklama-heading'><strong>AskLama AI Guide</strong><small>LAMA Studio · Your digital assistant</small></div>",
        "<div class='asklama-header-actions'>",
          "<button type='button' id='askLamaClearBtn' title='Clear chat' aria-label='Clear conversation'>Clear</button>",
          "<button type='button' class='asklama-close' id='askLamaCloseBtn' aria-label='Close AskLama chat'>×</button>",
        "</div>",
      "</div>",
      "<div class='asklama-messages' id='askLamaMessages' role='log' aria-live='polite' aria-relevant='additions text'>",
        "<div class='asklama-msg bot'>Hello! 👋 I’m AskLama, your LAMA Studio guide. How can I help you today?</div>",
      "</div>",
      "<div class='asklama-voice-tools'><label for='askLamaVoiceLang'>Voice language</label><select id='askLamaVoiceLang'><option value='en-PK'>English</option><option value='ur-PK'>اردو</option></select><button type='button' id='askLamaReadBtn' disabled>Listen to reply</button></div>",
      "<form class='asklama-compose' id='askLamaForm'>",
        "<button type='button' class='asklama-mic' id='askLamaMicBtn' aria-label='Speak question' aria-pressed='false' title='Speak question'>🎙️</button>",
        "<input type='text' id='askLamaInput' name='question' placeholder='Type your question…' aria-label='Message to AskLama' autocomplete='off' maxlength='1200' required>",
        "<button type='submit' id='askLamaSendBtn'>Send</button>",
      "</form>",
      "<div class='asklama-status' id='askLamaStatus' role='status' aria-live='polite'>Do not share passwords or personal school records.</div>",
    "</section>",
    "<button type='button' class='asklama-mascot-btn' id='askLamaMascotBtn' aria-label='Open AskLama chat' aria-expanded='false' aria-controls='askLamaChatBox' title='Chat with AskLama'>",
      "<img src='/ask-lama-3d.png' alt='' loading='lazy'>",
    "</button>"
  ].join('');
  document.body.appendChild(root);

  const get = id => document.getElementById(id);
  const chatBox = get('askLamaChatBox');
  const scrim = get('askLamaScrim');
  const messages = get('askLamaMessages');
  const form = get('askLamaForm');
  const input = get('askLamaInput');
  const send = get('askLamaSendBtn');
  const clear = get('askLamaClearBtn');
  const close = get('askLamaCloseBtn');
  const mascot = get('askLamaMascotBtn');
  const status = get('askLamaStatus');
  const welcome = messages.firstElementChild.textContent;
  let open = false;
  let busy = false;
  let returnFocus = null;
  let history = [];
  const mic=get('askLamaMicBtn'), lang=get('askLamaVoiceLang'), read=get('askLamaReadBtn');
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  let recognition=null,lastAnswer='',speaking=false;
  function stopVoice(){
    if(recognition){const active=recognition;recognition=null;try{active.abort()}catch(_){}}
    mic.setAttribute('aria-pressed','false');mic.textContent='🎙️';
    if(speaking&&window.speechSynthesis){window.speechSynthesis.cancel();speaking=false;read.textContent='Listen to reply'}
  }
  if(!Recognition){mic.disabled=true;mic.title='Voice input unavailable on this browser';mic.setAttribute('aria-label','Voice input unavailable; type your question')}
  mic.addEventListener('click',()=>{
    if(!Recognition||busy)return;
    if(recognition){recognition.stop();return}
    if(input.value.trim()&&!confirm('Replace the current question with a voice transcript?'))return;
    if(!confirm('Use your microphone for general software questions? Your browser may send audio to its speech recognition provider. Do not speak passwords or student records.'))return;
    try{
      const r=new Recognition();recognition=r;r.lang=lang.value;r.continuous=false;r.interimResults=false;r.maxAlternatives=1;
      r.onstart=()=>{if(recognition!==r)return;mic.setAttribute('aria-pressed','true');mic.textContent='■';status.textContent='Listening… tap again to stop.'};
      r.onresult=e=>{if(recognition!==r||!open)return;const text=Array.from(e.results).map(v=>v[0]?.transcript||'').join(' ').trim().slice(0,1200);if(text){input.value=text;status.textContent='Voice question transcribed. Review it and press Send.'}};
      r.onerror=e=>{if(recognition===r)status.textContent='Voice recognition unavailable ('+e.error+'). You can type instead.'};
      r.onend=()=>{if(recognition!==r)return;recognition=null;mic.setAttribute('aria-pressed','false');mic.textContent='🎙️';if(status.textContent.startsWith('Listening'))status.textContent='Listening stopped. Review your question or type it.'};
      r.start();
    }catch(e){stopVoice();status.textContent='Could not start microphone. Use typing instead.'}
  });
  read.addEventListener('click',()=>{
    if(!window.speechSynthesis||!window.SpeechSynthesisUtterance||!lastAnswer)return;
    if(speaking){window.speechSynthesis.cancel();speaking=false;read.textContent='Listen to reply';return}
    const u=new SpeechSynthesisUtterance(lastAnswer);const language=/[\u0600-\u06ff]/.test(lastAnswer)?'ur-PK':lang.value;u.lang=language;const voices=window.speechSynthesis.getVoices();const voice=voices.find(v=>v.lang.toLowerCase().startsWith(language.slice(0,2)));if(voice)u.voice=voice;
    u.onend=u.onerror=()=>{speaking=false;read.textContent='Listen to reply'};speaking=true;read.textContent='Stop reading';window.speechSynthesis.speak(u)
  });

  function mobile() {
    return window.matchMedia && window.matchMedia('(max-width: 640px)').matches;
  }

  function fitMobileKeyboard() {
    if (!open || !mobile() || !window.visualViewport) {
      chatBox.style.height = '';
      chatBox.style.top = '';
      chatBox.style.bottom = '';
      return;
    }
    const viewport = window.visualViewport;
    const top = Math.max(8, Math.round(viewport.offsetTop + 8));
    const height = Math.max(180, Math.round(viewport.height - 16));
    chatBox.style.top = top + 'px';
    chatBox.style.height = height + 'px';
    chatBox.style.bottom = 'auto';
  }

  function setOpen(next) {
    if (!stylesReady) {
      pendingOpen = next;
      if (next) loadStyles();
      return;
    }
    if (open === next) return;
    open = next;
    if (next) returnFocus = document.activeElement;
    // Enforce hidden state independently of CSS, including cached/late styles.
    chatBox.hidden = !next;
    chatBox.style.display = next ? '' : 'none';
    scrim.hidden = !next;
    scrim.style.display = next ? '' : 'none';
    root.classList.toggle('is-open', next);
    chatBox.classList.toggle('active', next);
    scrim.classList.toggle('active', next);
    chatBox.setAttribute('aria-hidden', String(!next));
    mascot.setAttribute('aria-expanded', String(next));
    document.body.classList.toggle('asklama-open', next);
    fitMobileKeyboard();
    if (next) {
      // Don't open the on-screen keyboard over chat when opening on Android.
      if (!mobile()) input.focus();
      messages.scrollTop = messages.scrollHeight;
    } else {
      stopVoice();
      if (returnFocus && typeof returnFocus.focus === 'function') returnFocus.focus();
      returnFocus = null;
    }
  }

  function loadStyles() {
    if (stylesReady || stylesLoading) return;
    stylesLoading = true;
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = '/ask-lama.css?v=4';
    stylesheet.addEventListener('load', () => {
      stylesReady = true;
      stylesLoading = false;
      root.style.display = '';
      if (pendingOpen) { pendingOpen = false; setOpen(true); }
    });
    stylesheet.addEventListener('error', () => {
      stylesLoading = false;
      pendingOpen = false;
      root.style.display = 'none';
      if (typeof stylesheet.remove === 'function') stylesheet.remove();
    });
    document.head.appendChild(stylesheet);
  }

  window.toggleLamaChat = function(force) {
    setOpen(typeof force === 'boolean' ? force : !(open || pendingOpen));
  };

  function bubble(text, kind) {
    const node = document.createElement('div');
    node.className = 'asklama-msg ' + (kind || 'bot');
    node.textContent = text;
    messages.appendChild(node);
    messages.scrollTop = messages.scrollHeight;
    return node;
  }

  // Derive academy paper counts from the actual published browser registry.
  // These totals include only approved, public 100-MCQ papers, not drafts.
  // Unlike a hardcoded number, this stays current when the academy publishes papers.
  function academyPaperAnswer(question) {
    const path = String(window.location?.pathname || '');
    if (!path.startsWith('/education-academy/')) return null;
    const q = String(question || '').toLocaleLowerCase('en').trim();
    const countQuestion = /\b(how many|number of|total|count|available|kitne|kitnay)\b/.test(q)
      && /\b(mock|practice|papers?|tests?|exams?)\b/.test(q);
    if (!countQuestion) return null;
    // Do not pretend to know another job's total based on the active job.
    if (/\b(information officer|junior clerk|headmaster|headmistress|shm|assistant|stenographer)\b/.test(q)) return null;
    const library = window.LamaPpscPaperLibrary;
    if (!library || typeof library.list !== 'function' || typeof library.forJob !== 'function') return null;
    try {
      const publicPapers = library.list();
      if (!Array.isArray(publicPapers)) return null;
      const currentJob = typeof library.selectedJob === 'function' ? library.selectedJob() : null;
      const jobPapers = currentJob?.id ? library.forJob(currentJob.id) : null;
      const total = publicPapers.length;
      const selected = Array.isArray(jobPapers) ? jobPapers.length : null;
      const parts = ['The published LAMA PPSC Preparation Academy library currently lists ' + total +
        ' full-length practice paper' + (total === 1 ? '' : 's') + ' across its available job categories.'];
      if (selected !== null) {
        parts.push('Your selected track (' + (currentJob.label || 'current job') + ') has ' +
          selected + ' published paper' + (selected === 1 ? '' : 's') + '.');
      }
      parts.push('Choose a different job in Question Bank Library to see its published papers. Drafts and upcoming papers are not included.');
      return parts.join(' ');
    } catch (_) { return null; }
  }

  async function handleUserMessage(event) {
    if (event) event.preventDefault();
    if (busy) return;
    const question = input.value.trim();
    if (!question) return;
    if (question.length > 1200) {
      status.textContent = 'Please shorten your question to 1,200 characters.';
      return;
    }

    stopVoice();lastAnswer='';read.disabled=true;
    busy = true;
    mic.disabled=true;
    send.disabled = true;
    clear.disabled = true;
    send.textContent = 'Sending…';
    bubble(question, 'user');
    input.value = '';
    const reply = bubble('Thinking…', 'bot loading');
    status.textContent = 'Generating a reply…';

    const localPaperAnswer = academyPaperAnswer(question);
    const controller = new AbortController();
    const timeout = localPaperAnswer ? null : setTimeout(() => controller.abort(), 34000);
    try {
      const response = localPaperAnswer ? {
        ok:true, json: async () => ({text:localPaperAnswer,source:'academy-paper-registry'})
      } : await fetch('/api/generate', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        credentials: 'same-origin',
        signal: controller.signal,
        body: JSON.stringify({prompt: question, history: history.slice(-6), pagePath: window.location?.pathname || '/'})
      });
      let data = {};
      try { data = await response.json(); }
      catch (error) { throw new Error('The AI service returned an invalid response.'); }
      if (!response.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : 'AI service unavailable.');
      }
      const answer = typeof data.text === 'string' ? data.text.trim() : '';
      if (!answer) throw new Error('No reply was returned. Please try again.');
      reply.textContent = answer;
      lastAnswer=answer;read.disabled=!(window.speechSynthesis&&window.SpeechSynthesisUtterance);
      reply.classList.remove('loading');
      history.push({role:'user',text:question}, {role:'model',text:answer});
      history = history.slice(-8);
      status.textContent = data.source === 'academy-paper-registry' ? 'From the currently loaded published academy paper library.' : data.source === 'site-guide' ? 'From LAMA Studio help information. Ask a follow-up.' : 'AI reply received. Ask a follow-up question.';
    } catch (error) {
      reply.classList.remove('loading');
      reply.classList.add('error');
      reply.textContent = error.name === 'AbortError'
        ? 'This request took too long. Please check your connection and try again.'
        : error instanceof TypeError
          ? 'Could not connect to AskLama. Check your connection and try again.'
          : String(error.message || 'Unable to get a reply. Please try again.');
      status.textContent = 'Reply not received. You can try again.';
    } finally {
      if (timeout !== null) clearTimeout(timeout);
      busy = false;
      mic.disabled=!Recognition;
      send.disabled = false;
      clear.disabled = false;
      send.textContent = 'Send';
      messages.scrollTop = messages.scrollHeight;
    }
  }

  mascot.addEventListener('click', () => setOpen(!open));
  close.addEventListener('click', () => setOpen(false));
  scrim.addEventListener('click', () => setOpen(false));
  form.addEventListener('submit', handleUserMessage);
  clear.addEventListener('click', () => {
    if (busy) return;
    stopVoice();lastAnswer='';read.disabled=true;
    messages.replaceChildren();
    bubble(welcome, 'bot');
    history = [];
    status.textContent = 'Conversation cleared. Ask a new question.';
    input.value = '';
  });
  document.addEventListener('keydown', event => {
    if (open && event.key === 'Escape') setOpen(false);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', fitMobileKeyboard);
    window.visualViewport.addEventListener('scroll', fitMobileKeyboard);
  }
  window.addEventListener('resize', fitMobileKeyboard);
  window.addEventListener('pagehide',stopVoice);

  // Expose a minimal test interface; this contains no credentials or secrets.
  window.__askLamaUI = {setOpen, handleUserMessage, isOpen:()=>open, isBusy:()=>busy};
  loadStyles();
})();
