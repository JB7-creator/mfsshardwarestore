/* ================================================================
   MFS HARDWARE — admin-ai-assist.js  v3.0
   Full AI Assistant for the entire admin panel
   Powered by Groq (FREE — works in Kenya, no card needed)
   Get key: console.groq.com → API Keys → Create (sign in with Gmail)
   ================================================================
   FEATURES:
   ✅ Product Form  — fills ALL fields (name→specs→SEO→price)
   ✅ Smart Pricing — suggests competitive Kenya market price
   ✅ Low Stock     — drafts WhatsApp reorder msg to supplier
   ✅ Sales Insight — reads orders, tells you what action to take
   ✅ Photo Tips    — best photo angles per product category
   ✅ Banner AI     — writes headline, subtext, CTA for banners
   ✅ SEO AI        — writes meta title + description for Google
   ✅ Order AI      — drafts SMS/WhatsApp reply to customer
   ✅ Dashboard AI  — daily business summary & recommendations
   ✅ Assistant     — chat with AI about any store problem
   ================================================================ */

(function () {
  'use strict';

  /* ── CONFIG ─────────────────────────────────────────────────── */
  var KEY_STORAGE = 'mfsGroqApiKey';
  var GROQ_URL    = 'https://api.groq.com/openai/v1/chat/completions';
  var GROQ_MODEL  = 'llama-3.3-70b-versatile'; // best free model on Groq

  var SYSTEM_PROMPT =
    'You are MFS AI, a smart business assistant for MFS Hardware Store in Muriru, Narumoru Town, Kenya. ' +
    'The store sells: Tools, Paints, Tiles, Cement, Plumbing, Electrical, Roofing, Welding, Safety, Ceiling materials. ' +
    'Customers pay via MPesa. Prices are in Kenya Shillings (KES). ' +
    'You are helpful, practical, and give specific actionable advice suited to a Kenyan hardware business. ' +
    'Keep responses concise and direct. When giving prices always use KES. ' +
    'When drafting messages always write in a friendly Kenyan business tone.';

  /* ── PAGE DETECTION ─────────────────────────────────────────── */
  function getPage() {
    var p = window.location.pathname;
    if (p.includes('product-list') || p.includes('07admin-p')) return 'products';
    if (p.includes('banners')      || p.includes('12admin'))   return 'banners';
    if (p.includes('06admin')      || p.includes('dashboard')) return 'dashboard';
    if (p.includes('orders'))                                   return 'orders';
    return 'admin';
  }

  /* ── GROQ API CALL ──────────────────────────────────────────── */
  function callGroq(messages, onDone, onError, onChunk) {
    var key = localStorage.getItem(KEY_STORAGE);
    if (!key) { onError('no_key'); return; }
    var streaming = typeof onChunk === 'function';
    fetch(GROQ_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
      body: JSON.stringify({
        model:       GROQ_MODEL,
        temperature: 0.45,
        max_tokens:  1200,
        stream:      streaming,
        messages:    [{ role: 'system', content: SYSTEM_PROMPT }].concat(messages)
      })
    })
    .then(function (r) {
      if (!r.ok) return r.json().then(function (e) { throw new Error((e.error && e.error.message) || r.status); });
      if (!streaming) return r.json().then(function (d) { onDone(d.choices[0].message.content); });
      // streaming
      var reader = r.body.getReader();
      var dec = new TextDecoder();
      var buf = '';
      function pump() {
        reader.read().then(function (x) {
          if (x.done) { onDone(buf); return; }
          var lines = dec.decode(x.value).split('\n');
          lines.forEach(function (line) {
            line = line.replace(/^data: /, '').trim();
            if (!line || line === '[DONE]') return;
            try {
              var delta = JSON.parse(line).choices[0].delta.content || '';
              buf += delta;
              onChunk(delta, buf);
            } catch (e) {}
          });
          pump();
        }).catch(onError);
      }
      pump();
    })
    .catch(onError);
  }

  /* ══════════════════════════════════════════════════════════════
     FLOATING AI ASSISTANT PANEL
  ══════════════════════════════════════════════════════════════ */
  function buildAssistantPanel() {
    if (document.getElementById('mfsAiPanel')) return;

    /* Inject styles */
    var style = document.createElement('style');
    style.textContent = [
      '#mfsAiFab{position:fixed;bottom:24px;right:24px;width:54px;height:54px;border-radius:50%;',
        'background:linear-gradient(135deg,#f97316,#ef4444);border:none;cursor:pointer;z-index:9990;',
        'box-shadow:0 4px 20px rgba(249,115,22,.45);display:flex;align-items:center;justify-content:center;',
        'transition:transform .2s,box-shadow .2s;color:#fff;font-size:22px}',
      '#mfsAiFab:hover{transform:scale(1.1);box-shadow:0 6px 28px rgba(249,115,22,.6)}',
      '#mfsAiFab .fab-pulse{position:absolute;top:-3px;right:-3px;width:14px;height:14px;',
        'background:#10b981;border-radius:50%;border:2px solid #fff;animation:aipulse 2s infinite}',
      '@keyframes aipulse{0%,100%{transform:scale(1)}50%{transform:scale(1.25)}}',

      '#mfsAiPanel{position:fixed;bottom:88px;right:24px;width:380px;max-width:calc(100vw - 32px);',
        'background:#fff;border-radius:16px;box-shadow:0 12px 48px rgba(0,0,0,.18);z-index:9991;',
        'display:none;flex-direction:column;overflow:hidden;',
        'animation:aislide .25s ease;max-height:calc(100vh - 120px)}',
      '@keyframes aislide{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}',

      '#mfsAiHead{background:linear-gradient(135deg,#f97316,#ef4444);padding:14px 18px;',
        'display:flex;align-items:center;gap:10px;flex-shrink:0}',
      '#mfsAiHead .ai-avatar{width:34px;height:34px;background:rgba(255,255,255,.2);',
        'border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0}',
      '#mfsAiHead .ai-title{color:#fff;font-weight:700;font-size:14px;line-height:1.2}',
      '#mfsAiHead .ai-sub{color:rgba(255,255,255,.75);font-size:11px}',
      '#mfsAiClose{margin-left:auto;background:none;border:none;color:#fff;font-size:18px;cursor:pointer;',
        'padding:4px;line-height:1;opacity:.8}',
      '#mfsAiClose:hover{opacity:1}',

      '#mfsAiTabs{display:flex;background:#f7f8fc;border-bottom:1px solid #e9eaef;flex-shrink:0;overflow-x:auto;scrollbar-width:none}',
      '#mfsAiTabs::-webkit-scrollbar{display:none}',
      '.ai-tab{padding:9px 14px;font-size:12px;font-weight:600;border:none;background:none;cursor:pointer;',
        'color:#5c6070;white-space:nowrap;border-bottom:2px solid transparent;transition:all .15s}',
      '.ai-tab.active{color:#f97316;border-bottom-color:#f97316;background:#fff}',
      '.ai-tab:hover:not(.active){color:#1e2330}',

      '#mfsAiBody{flex:1;overflow-y:auto;min-height:0}',

      /* CHAT TAB */
      '#mfsAiChat{display:flex;flex-direction:column;height:100%}',
      '#mfsAiMsgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;min-height:200px}',
      '.ai-msg{max-width:86%;padding:10px 13px;border-radius:12px;font-size:13px;line-height:1.5}',
      '.ai-msg.ai{background:#f7f8fc;border-radius:4px 12px 12px 12px;color:#1e2330;align-self:flex-start}',
      '.ai-msg.user{background:linear-gradient(135deg,#f97316,#ef4444);color:#fff;',
        'border-radius:12px 4px 12px 12px;align-self:flex-end}',
      '.ai-msg.typing span{display:inline-block;width:6px;height:6px;background:#9ba3b4;border-radius:50%;',
        'animation:aitype .9s infinite;margin:0 2px}',
      '.ai-msg.typing span:nth-child(2){animation-delay:.2s}',
      '.ai-msg.typing span:nth-child(3){animation-delay:.4s}',
      '@keyframes aitype{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-6px)}}',
      '#mfsAiInput{display:flex;gap:8px;padding:12px;border-top:1px solid #e9eaef;flex-shrink:0}',
      '#mfsAiInput textarea{flex:1;resize:none;border:1.5px solid #e9eaef;border-radius:8px;',
        'padding:8px 11px;font-size:13px;font-family:inherit;outline:none;line-height:1.4;max-height:100px}',
      '#mfsAiInput textarea:focus{border-color:#f97316}',
      '#mfsAiSend{background:linear-gradient(135deg,#f97316,#ef4444);border:none;border-radius:8px;',
        'color:#fff;padding:8px 14px;cursor:pointer;font-size:15px;flex-shrink:0;align-self:flex-end}',
      '#mfsAiSend:disabled{opacity:.5;cursor:not-allowed}',

      /* TOOLS TAB */
      '#mfsAiTools{padding:14px;display:flex;flex-direction:column;gap:8px}',
      '.ai-tool-btn{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1.5px solid #e9eaef;',
        'border-radius:10px;background:#fff;cursor:pointer;transition:all .15s;text-align:left;width:100%}',
      '.ai-tool-btn:hover{border-color:#f97316;background:#fff7f0;transform:translateX(2px)}',
      '.ai-tool-btn .tool-icon{width:36px;height:36px;border-radius:8px;display:flex;align-items:center;',
        'justify-content:center;font-size:17px;flex-shrink:0}',
      '.ai-tool-btn .tool-text strong{display:block;font-size:13px;color:#1e2330;font-weight:700}',
      '.ai-tool-btn .tool-text span{font-size:11.5px;color:#5c6070}',

      /* RESULT OVERLAY */
      '#mfsAiResult{position:absolute;inset:0;background:#fff;z-index:10;display:none;flex-direction:column}',
      '#mfsAiResultHead{padding:12px 16px;border-bottom:1px solid #e9eaef;display:flex;align-items:center;gap:10px}',
      '#mfsAiResultHead button{background:none;border:none;cursor:pointer;color:#5c6070;font-size:13px;',
        'display:flex;align-items:center;gap:5px;padding:4px 8px;border-radius:6px}',
      '#mfsAiResultHead button:hover{background:#f7f8fc;color:#1e2330}',
      '#mfsAiResultTitle{font-weight:700;font-size:14px;color:#1e2330;margin-left:4px}',
      '#mfsAiResultBody{flex:1;overflow-y:auto;padding:16px;font-size:13px;line-height:1.7;color:#1e2330}',
      '#mfsAiResultBody pre{background:#f7f8fc;border-radius:8px;padding:12px;font-size:12px;',
        'white-space:pre-wrap;word-break:break-word;font-family:monospace}',
      '#mfsAiResultActions{padding:12px 16px;border-top:1px solid #e9eaef;display:flex;gap:8px;flex-wrap:wrap}',
      '.rai-btn{padding:8px 16px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;border:none}',
      '.rai-btn.copy{background:#f7f8fc;border:1.5px solid #e9eaef;color:#1e2330}',
      '.rai-btn.copy:hover{background:#e9eaef}',
      '.rai-btn.whatsapp{background:#25D366;color:#fff}',
      '.rai-btn.apply{background:linear-gradient(135deg,#f97316,#ef4444);color:#fff}',

      /* SETUP PANEL */
      '#mfsAiSetup{padding:20px}',
      '.setup-step{display:flex;gap:12px;margin-bottom:14px;align-items:flex-start}',
      '.setup-num{width:26px;height:26px;background:linear-gradient(135deg,#f97316,#ef4444);',
        'border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;',
        'font-size:12px;font-weight:800;flex-shrink:0;margin-top:1px}',
      '.setup-step p{font-size:13px;color:#1e2330;margin:0}',
      '.setup-step a{color:#f97316;font-weight:700}',
      '#mfsAiKeyWrap{display:flex;gap:8px;margin-top:14px}',
      '#mfsAiKeyInput{flex:1;padding:10px 13px;border:1.5px solid #e9eaef;border-radius:8px;',
        'font-size:13px;font-family:monospace;outline:none}',
      '#mfsAiKeyInput:focus{border-color:#f97316}',
      '#mfsAiKeySave{padding:10px 18px;background:linear-gradient(135deg,#f97316,#ef4444);',
        'color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap}',
      '#mfsAiKeyMsg{margin-top:10px;font-size:12px}',

      /* QUICK CHIPS */
      '.ai-chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 10px}',
      '.ai-chip{padding:5px 12px;background:#f7f8fc;border:1px solid #e9eaef;border-radius:20px;',
        'font-size:11.5px;font-weight:600;color:#5c6070;cursor:pointer;transition:all .15s}',
      '.ai-chip:hover{background:#fff7f0;border-color:#f97316;color:#f97316}',

      /* SETUP BTN IN TOPBAR */
      '#aiSetupBtn{display:inline-flex;align-items:center;gap:6px;padding:6px 16px;border:none;',
        'border-radius:20px;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit}',
    ].join('');
    document.head.appendChild(style);

    /* FAB button */
    var fab = document.createElement('button');
    fab.id = 'mfsAiFab';
    fab.title = 'MFS AI Assistant';
    fab.innerHTML = '🤖<span class="fab-pulse"></span>';
    fab.onclick = togglePanel;
    document.body.appendChild(fab);

    /* Main panel */
    var panel = document.createElement('div');
    panel.id = 'mfsAiPanel';
    panel.innerHTML = [
      /* Header */
      '<div id="mfsAiHead">',
        '<div class="ai-avatar">🤖</div>',
        '<div><div class="ai-title">MFS AI Assistant</div>',
        '<div class="ai-sub" id="aiStatusDot">● Ready — Groq powered</div></div>',
        '<button id="mfsAiClose" onclick="document.getElementById(\'mfsAiPanel\').style.display=\'none\'">✕</button>',
      '</div>',

      /* Tabs */
      '<div id="mfsAiTabs">',
        '<button class="ai-tab active" onclick="switchTab(\'chat\')">💬 Chat</button>',
        '<button class="ai-tab" onclick="switchTab(\'tools\')">⚡ Tools</button>',
        '<button class="ai-tab" onclick="switchTab(\'setup\')">⚙️ Setup</button>',
      '</div>',

      /* Body */
      '<div id="mfsAiBody" style="position:relative">',

        /* Chat tab */
        '<div id="tabChat" style="display:flex;flex-direction:column;height:420px">',
          '<div id="mfsAiMsgs"></div>',
          '<div class="ai-chips" id="aiChips"></div>',
          '<div id="mfsAiInput">',
            '<textarea id="mfsAiTxt" rows="2" placeholder="Ask me anything about your store…"></textarea>',
            '<button id="mfsAiSend" onclick="sendChat()">➤</button>',
          '</div>',
        '</div>',

        /* Tools tab */
        '<div id="tabTools" style="display:none">',
          '<div id="mfsAiTools"></div>',
        '</div>',

        /* Setup tab */
        '<div id="tabSetup" style="display:none">',
          '<div id="mfsAiSetup">',
            '<div style="background:#fff7f0;border:1.5px solid #fed7aa;border-radius:10px;padding:14px;margin-bottom:16px">',
              '<strong style="font-size:13px;color:#7c2d12">🔑 Groq API Key Setup</strong>',
              '<p style="font-size:12px;color:#7c2d12;margin-top:4px">Free forever · Works in Kenya · No credit card</p>',
            '</div>',
            '<div class="setup-step"><div class="setup-num">1</div>',
              '<p>Go to <a href="https://console.groq.com" target="_blank">console.groq.com</a></p></div>',
            '<div class="setup-step"><div class="setup-num">2</div>',
              '<p>Click <strong>Sign in with Google</strong> using your Gmail</p></div>',
            '<div class="setup-step"><div class="setup-num">3</div>',
              '<p>Click <strong>API Keys</strong> → <strong>Create API Key</strong> → copy it</p></div>',
            '<div class="setup-step"><div class="setup-num">4</div>',
              '<p>Paste the key below (starts with <code>gsk_</code>)</p></div>',
            '<div id="mfsAiKeyWrap">',
              '<input id="mfsAiKeyInput" type="password" placeholder="gsk_...">',
              '<button id="mfsAiKeySave" onclick="saveApiKey()">Save Key</button>',
            '</div>',
            '<div id="mfsAiKeyMsg"></div>',
          '</div>',
        '</div>',

        /* Result overlay */
        '<div id="mfsAiResult">',
          '<div id="mfsAiResultHead">',
            '<button onclick="closeResult()"><i class="fa fa-arrow-left"></i> Back</button>',
            '<span id="mfsAiResultTitle"></span>',
          '</div>',
          '<div id="mfsAiResultBody"></div>',
          '<div id="mfsAiResultActions"></div>',
        '</div>',

      '</div>', // end body
    ].join('');
    document.body.appendChild(panel);

    buildTools();
    buildChips();
    showWelcome();
    refreshTopBtn();

    /* Enter key sends message */
    document.getElementById('mfsAiTxt').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); }
    });
  }

  /* ── TOGGLE PANEL ─────────────────────────────────────────── */
  function togglePanel() {
    var p = document.getElementById('mfsAiPanel');
    if (!p) return;
    var open = p.style.display === 'flex';
    p.style.display = open ? 'none' : 'flex';
    if (!open && !localStorage.getItem(KEY_STORAGE)) switchTab('setup');
  }

  /* ── TABS ─────────────────────────────────────────────────── */
  window.switchTab = function (name) {
    ['chat','tools','setup'].forEach(function (t) {
      document.getElementById('tab' + t.charAt(0).toUpperCase() + t.slice(1)).style.display = t === name ? (t === 'chat' ? 'flex' : 'block') : 'none';
    });
    document.querySelectorAll('.ai-tab').forEach(function (btn, i) {
      btn.classList.toggle('active', ['chat','tools','setup'][i] === name);
    });
    closeResult();
  };

  /* ── WELCOME MESSAGE ──────────────────────────────────────── */
  function showWelcome() {
    var page = getPage();
    var greetings = {
      products:  'Hi! I\'m your MFS AI Assistant 👋\n\nI can help you:\n• Fill ALL product fields instantly\n• Suggest the right price for Kenya market\n• Write SEO titles for Google\n• Tips on taking better product photos\n\nType a question or click ⚡ Tools to get started!',
      banners:   'Hi! I\'m here to help with your banners 👋\n\nI can write:\n• Attention-grabbing headlines\n• Compelling subtext\n• Strong call-to-action text\n\nJust tell me the promotion or product and I\'ll write the copy!',
      dashboard: 'Good day! 📊 I\'m your business AI.\n\nPaste your recent order data or ask me:\n• "How can I increase sales this week?"\n• "What should I promote right now?"\n• "Give me ideas for a flash sale"\n\nI\'m here to help grow MFS Hardware!',
      orders:    'Hi! I can help with your orders 👋\n\nI can draft:\n• Order confirmation WhatsApp messages\n• Delivery update SMS to customers\n• Delay apology messages\n• Custom replies for any situation\n\nTell me about an order and I\'ll write the message!',
      admin:     'Hi! I\'m your MFS AI Assistant 👋\n\nI can help with any part of running your hardware store — pricing, messages, marketing, stock, SEO and more.\n\nWhat do you need help with today?'
    };
    addMsg('ai', greetings[page] || greetings.admin);
  }

  /* ── QUICK CHIPS (context-aware) ──────────────────────────── */
  function buildChips() {
    var page = getPage();
    var chips = {
      products: ['Fill this product','Suggest a price','Write SEO title','Photo tips','Reorder message'],
      banners:  ['Write banner for Paints','Flash sale headline','New arrivals banner','Weekend offer copy'],
      dashboard:['How to increase sales','Best product to promote','Flash sale ideas','Slow-moving stock tips'],
      orders:   ['Order confirmation msg','Delivery delay apology','Out of stock reply','Thank you message'],
      admin:    ['How to attract more customers','Suggest a promotion','WhatsApp marketing tip','Pricing strategy']
    };
    var list = chips[page] || chips.admin;
    var container = document.getElementById('aiChips');
    if (!container) return;
    container.innerHTML = list.map(function (c) {
      return '<span class="ai-chip" onclick="chipClick(\'' + c.replace(/'/g, "\\'") + '\')">' + c + '</span>';
    }).join('');
  }

  window.chipClick = function (text) {
    document.getElementById('mfsAiTxt').value = text;
    sendChat();
  };

  /* ── CHAT ─────────────────────────────────────────────────── */
  window.sendChat = function () {
    var txt = (document.getElementById('mfsAiTxt').value || '').trim();
    if (!txt) return;
    if (!localStorage.getItem(KEY_STORAGE)) {
      switchTab('setup');
      addMsg('ai', '⚠️ Please set up your free Groq API key first — click the Setup tab above.');
      return;
    }
    addMsg('user', txt);
    document.getElementById('mfsAiTxt').value = '';
    document.getElementById('mfsAiSend').disabled = true;

    /* Build context from current page */
    var context = buildPageContext();
    var messages = [
      { role: 'user', content: (context ? context + '\n\n' : '') + txt }
    ];

    var typingEl = addTyping();
    var replyEl  = null;

    callGroq(messages,
      function (full) {
        typingEl.remove();
        addMsg('ai', full);
        document.getElementById('mfsAiSend').disabled = false;
      },
      function (err) {
        typingEl.remove();
        var msg = err === 'no_key'
          ? '⚠️ No API key — go to ⚙️ Setup tab to add your free Groq key.'
          : '❌ Error: ' + err + '. Check your internet and try again.';
        addMsg('ai', msg);
        document.getElementById('mfsAiSend').disabled = false;
      }
    );
  };

  function addMsg(role, text) {
    var msgs = document.getElementById('mfsAiMsgs');
    if (!msgs) return null;
    var d = document.createElement('div');
    d.className = 'ai-msg ' + role;
    d.style.whiteSpace = 'pre-wrap';
    d.textContent = text;
    msgs.appendChild(d);
    msgs.scrollTop = msgs.scrollHeight;
    return d;
  }

  function addTyping() {
    var msgs = document.getElementById('mfsAiMsgs');
    var d = document.createElement('div');
    d.className = 'ai-msg ai typing';
    d.innerHTML = '<span></span><span></span><span></span>';
    msgs.appendChild(d);
    msgs.scrollTop = msgs.scrollHeight;
    return d;
  }

  /* ── BUILD PAGE CONTEXT ───────────────────────────────────── */
  function buildPageContext() {
    var ctx = [];
    var page = getPage();
    ctx.push('[Admin page: ' + page + ']');

    if (page === 'products') {
      var name  = val('p-name');
      var brand = val('p-brand');
      var cat   = val('p-category');
      var price = val('p-price');
      if (name)  ctx.push('Current product: ' + name);
      if (brand) ctx.push('Brand: ' + brand);
      if (cat)   ctx.push('Category: ' + cat);
      if (price) ctx.push('Current price: KES ' + price);
    }
    if (page === 'dashboard') {
      try {
        var orders = JSON.parse(localStorage.getItem('mfsOrders') || '[]');
        if (orders.length) {
          var total = orders.reduce(function(s,o){ return s + (Number(o.total)||0); }, 0);
          ctx.push('Recent orders count: ' + orders.length);
          ctx.push('Recent revenue: KES ' + total.toLocaleString());
        }
      } catch(e){}
    }
    return ctx.join('\n');
  }

  function val(id) {
    var el = document.getElementById(id);
    return el ? (el.value || '').trim() : '';
  }

  /* ══════════════════════════════════════════════════════════════
     TOOLS
  ══════════════════════════════════════════════════════════════ */
  function buildTools() {
    var tools = [
      { icon:'📝', label:'Fill All Product Fields',  desc:'Auto-fill every field for current product',  color:'#fff7f0', fn:'toolFillProduct'  },
      { icon:'💰', label:'Smart Pricing',             desc:'Get competitive Kenya market price',          color:'#f0fdf4', fn:'toolPricing'      },
      { icon:'📦', label:'Low Stock — Reorder Msg',   desc:'Draft WhatsApp to your supplier',            color:'#eff6ff', fn:'toolReorder'      },
      { icon:'📊', label:'Sales Insight',             desc:'AI reads your data & advises next action',   color:'#fdf4ff', fn:'toolInsight'      },
      { icon:'📸', label:'Product Photo Tips',        desc:'Best angles & lighting for this product',    color:'#fefce8', fn:'toolPhotoTips'    },
      { icon:'🎯', label:'Write Banner Copy',         desc:'Headline, subtext & CTA for any promo',      color:'#fff1f2', fn:'toolBanner'       },
      { icon:'🔍', label:'SEO Meta Tags',             desc:'Google-optimised title & description',       color:'#f0fdfa', fn:'toolSEO'          },
      { icon:'💬', label:'Draft Customer Message',    desc:'WhatsApp/SMS for any order situation',       color:'#f5f3ff', fn:'toolOrderMsg'     },
      { icon:'🤔', label:'Ask for Advice',            desc:'Any business problem — AI suggests solution',color:'#fff7f0', fn:'toolAdvice'       },
    ];

    var container = document.getElementById('mfsAiTools');
    if (!container) return;
    container.innerHTML = tools.map(function (t) {
      return '<button class="ai-tool-btn" onclick="runTool(\'' + t.fn + '\')">' +
        '<div class="tool-icon" style="background:' + t.color + '">' + t.icon + '</div>' +
        '<div class="tool-text"><strong>' + t.label + '</strong><span>' + t.desc + '</span></div>' +
        '</button>';
    }).join('');
  }

  window.runTool = function (fn) {
    var tools = {
      toolFillProduct: toolFillProduct,
      toolPricing:     toolPricing,
      toolReorder:     toolReorder,
      toolInsight:     toolInsight,
      toolPhotoTips:   toolPhotoTips,
      toolBanner:      toolBanner,
      toolSEO:         toolSEO,
      toolOrderMsg:    toolOrderMsg,
      toolAdvice:      toolAdvice
    };
    if (tools[fn]) tools[fn]();
  };

  /* ── TOOL: FILL ALL PRODUCT FIELDS ───────────────────────── */
  function toolFillProduct() {
    var name     = val('p-name');
    var brand    = val('p-brand');
    var category = val('p-category');

    if (!name) {
      showResult('📝 Fill Product', 'Please type the product name in the form first, then click this tool.');
      return;
    }

    showResult('📝 Filling all fields for: ' + name, '<i class="fa fa-spinner fa-spin"></i> AI is writing everything…');

    var catHints = {
      'Tools':'Power (W), voltage (V), RPM, weight (kg), warranty, chuck size if drill.',
      'Paints':'Coverage (m²/L), finish, drying time, coats needed, base (water/oil).',
      'Tiles':'Dimensions (mm), thickness (mm), finish, slip resistance, PEI rating.',
      'Cement':'Grade (e.g. 32.5N), bag weight (kg), yield (bags/m³), setting time (min).',
      'Plumbing':'Diameter (mm), pressure rating (bar), material, connection type.',
      'Electrical':'Voltage (V), current (A), cable cross-section (mm²), insulation type.',
      'Roofing':'Gauge, length (m), coating, profile type, colour options.',
      'Welding':'Amperage (A), voltage (V), electrode diameter (mm), duty cycle (%), weight.',
      'Safety':'Standard/certification, material, size range, protection type.',
      'Ceiling':'Dimensions (mm), thickness (mm), fire rating, moisture resistance.'
    };

    var hint = catHints[category] || 'Include 6 relevant technical specs.';
    var prompt = 'Product: ' + name + (brand ? '\nBrand: ' + brand : '') + (category ? '\nCategory: ' + category : '') +
      '\n\nSpecs to include: ' + hint +
      '\n\nReturn ONLY valid JSON (no markdown):\n' +
      '{"short_desc":"max 100 chars benefit statement",' +
      '"description":"2-3 sentence full description for Kenya customers",' +
      '"specs":[{"key":"Name","value":"value with unit"}],' +
      '"price_hint":"typical Kenya retail price range in KES",' +
      '"offer_badge":"e.g. BEST SELLER or empty string",' +
      '"seo_title":"Google search optimised product title max 60 chars",' +
      '"seo_desc":"Google meta description 120-155 chars for Kenya buyers"}';

    callGroq([{ role:'user', content:prompt }], function (text) {
      try {
        text = text.replace(/```json|```/gi,'').trim();
        var m = text.match(/\{[\s\S]*\}/);
        var d = JSON.parse(m[0]);

        /* Apply to form */
        applyField('p-short-desc',   d.short_desc);
        applyField('p-description',  d.description);
        applyField('p-offerText',    d.offer_badge);
        applyField('p-seo-title',    d.seo_title);
        applyField('p-seo-desc',     d.seo_desc);

        /* Price hint */
        if (d.price_hint) {
          var ph = document.getElementById('ai-price-hint');
          if (!ph && document.getElementById('p-price')) {
            ph = document.createElement('span');
            ph.id = 'ai-price-hint';
            ph.style.cssText = 'display:block;margin-top:5px;font-size:12px;color:#f97316;font-weight:600';
            document.getElementById('p-price').parentNode.appendChild(ph);
          }
          if (ph) ph.textContent = '💡 Suggested: ' + d.price_hint;
        }

        /* Specs */
        if (d.specs && typeof addSpecRow === 'function') {
          var b = document.getElementById('specsBuilder');
          if (b) {
            b.querySelectorAll('.spec-row').forEach(function (r) {
              var ins = r.querySelectorAll('input');
              if ((!ins[0]||!ins[0].value)&&(!ins[1]||!ins[1].value)) r.remove();
            });
            d.specs.forEach(function (s, i) {
              setTimeout(function () {
                addSpecRow();
                var rows = document.querySelectorAll('#specsBuilder .spec-row');
                var last = rows[rows.length-1];
                if (!last) return;
                var ins = last.querySelectorAll('input');
                if (ins[0]) ins[0].value = s.key;
                if (ins[1]) ins[1].value = s.value;
              }, i * 80);
            });
          }
        }

        if (typeof autoSKU === 'function') setTimeout(autoSKU, 500);

        var filledCount = [d.short_desc,d.description,d.offer_badge,d.seo_title,d.seo_desc].filter(Boolean).length + (d.specs||[]).length;
        showResult('✅ All fields filled!',
          '**' + name + '** is ready.\n\n' +
          '• Short description: ✅\n' +
          '• Full description: ✅\n' +
          '• ' + (d.specs||[]).length + ' spec rows added: ✅\n' +
          '• SEO title: ✅\n' +
          '• SEO description: ✅\n' +
          (d.price_hint ? '• Price suggestion: ' + d.price_hint + '\n' : '') +
          '\nReview and adjust anything, then hit Save Product.',
          []
        );
      } catch(e) {
        showResult('⚠️ Parse Error', 'AI returned unexpected format. Try again.\n\nRaw: ' + text.slice(0,200));
      }
    }, function(err) {
      showResult('❌ Error', handleErr(err));
    });
  }

  function applyField(id, value) {
    if (!value) return;
    var el = document.getElementById(id);
    if (!el) return;
    el.value = value;
    el.style.transition = 'background .4s';
    el.style.background = '#fff7f0';
    setTimeout(function(){ el.style.background=''; }, 1500);
  }

  /* ── TOOL: SMART PRICING ──────────────────────────────────── */
  function toolPricing() {
    var name = val('p-name') || prompt('Enter product name:');
    if (!name) return;
    var cat  = val('p-category');

    showResult('💰 Smart Pricing', '<i class="fa fa-spinner fa-spin"></i> Researching Kenya market prices for <strong>' + esc(name) + '</strong>…');

    callGroq([{ role:'user', content:
      'Give me Kenya retail pricing for: ' + name + (cat ? ' (' + cat + ')' : '') + '\n\n' +
      'Include:\n' +
      '1. Typical price range in KES (low end, mid, premium)\n' +
      '2. What competitors like Jumia.co.ke, BuildMart, or local hardware shops charge\n' +
      '3. Recommended selling price for MFS Hardware to be competitive but profitable\n' +
      '4. Any pricing strategy tips (e.g. bundle pricing, bulk discount)\n\n' +
      'Be specific with KES figures. Keep it practical for a small hardware store.'
    }], function(text) {
      showResult('💰 Pricing for: ' + name, text, [
        { label:'📋 Copy', cls:'copy', action: function(){ copyText(text); } },
        { label:'Apply to form', cls:'apply', action: function(){
          /* Extract first KES figure and put in price field */
          var m = text.match(/KES\s*([\d,]+)/);
          if (m && document.getElementById('p-price')) {
            document.getElementById('p-price').value = m[1].replace(/,/g,'');
            addMsg('ai', '✅ Price KES ' + m[1] + ' applied to form field.');
            closeResult();
          }
        }}
      ]);
    }, function(err){ showResult('❌ Error', handleErr(err)); });
  }

  /* ── TOOL: REORDER WHATSAPP MSG ───────────────────────────── */
  function toolReorder() {
    var name  = val('p-name') || prompt('Product name:');
    var stock = val('p-stock') || prompt('Current stock quantity:');
    if (!name) return;

    showResult('📦 Reorder Message', '<i class="fa fa-spinner fa-spin"></i> Drafting WhatsApp message to supplier…');

    callGroq([{ role:'user', content:
      'Write a short, professional WhatsApp message to a supplier in Kenya to reorder:\n\n' +
      'Product: ' + name + '\n' +
      (stock ? 'Current stock remaining: ' + stock + ' units\n' : '') +
      '\nThe message should:\n' +
      '- Be friendly and professional (Kenyan business tone)\n' +
      '- State the product clearly\n' +
      '- Ask for availability and best price\n' +
      '- Request delivery timeline\n' +
      '- Be short (under 80 words)\n' +
      '- End with MFS Hardware Store, Muriru'
    }], function(text) {
      showResult('📦 Supplier Reorder — ' + name, text, [
        { label:'📋 Copy', cls:'copy', action: function(){ copyText(text); }},
        { label:'📱 Open WhatsApp', cls:'whatsapp', action: function(){
          window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
        }}
      ]);
    }, function(err){ showResult('❌ Error', handleErr(err)); });
  }

  /* ── TOOL: SALES INSIGHT ──────────────────────────────────── */
  function toolInsight() {
    showResult('📊 Sales Insight', '<i class="fa fa-spinner fa-spin"></i> Analysing your store data…');

    /* Gather all available data */
    var orders = [];
    var products = [];
    try { orders   = JSON.parse(localStorage.getItem('mfsOrders')   || '[]'); } catch(e){}
    try { products = JSON.parse(localStorage.getItem('mfsProducts') || '[]'); } catch(e){}

    var totalRev  = orders.reduce(function(s,o){ return s + (Number(o.total)||0); }, 0);
    var topProds  = {};
    orders.forEach(function(o){
      (o.items||[]).forEach(function(i){
        topProds[i.name] = (topProds[i.name]||0) + (i.qty||1);
      });
    });
    var topList = Object.entries ? Object.entries(topProds).sort(function(a,b){return b[1]-a[1];}).slice(0,5) : [];

    var lowStock = products.filter(function(p){ return p.stock > 0 && p.stock <= (p.lowStockAlert||5); });

    var context = 'MFS Hardware Store — Muriru, Narumoru\n' +
      'Total orders on record: ' + orders.length + '\n' +
      'Total revenue: KES ' + totalRev.toLocaleString() + '\n' +
      (topList.length ? 'Top selling products: ' + topList.map(function(x){return x[0]+'('+x[1]+')'}).join(', ') + '\n' : '') +
      (lowStock.length ? 'Low stock products: ' + lowStock.map(function(p){return p.name+'('+p.stock+' left)'}).join(', ') + '\n' : '') +
      'Today: ' + new Date().toDateString();

    callGroq([{ role:'user', content:
      context + '\n\n' +
      'Give me:\n' +
      '1. A brief analysis of business performance\n' +
      '2. Top 3 specific actions I should take THIS WEEK to increase sales\n' +
      '3. Any product or category I should focus on promoting\n' +
      '4. One creative promotion idea suitable for a Kenya hardware store\n' +
      'Be specific and practical.'
    }], function(text){
      showResult('📊 Business Insight & Recommendations', text, [
        { label:'📋 Copy', cls:'copy', action: function(){ copyText(text); }}
      ]);
    }, function(err){ showResult('❌ Error', handleErr(err)); });
  }

  /* ── TOOL: PHOTO TIPS ─────────────────────────────────────── */
  function toolPhotoTips() {
    var name = val('p-name') || prompt('Product name:');
    var cat  = val('p-category') || '';
    if (!name) return;

    showResult('📸 Photo Tips', '<i class="fa fa-spinner fa-spin"></i> Getting photo tips for <strong>' + esc(name) + '</strong>…');

    callGroq([{ role:'user', content:
      'Give practical product photography tips for: ' + name + (cat ? ' (' + cat + ')' : '') + '\n\n' +
      'The seller uses a smartphone (not a professional camera) in Kenya.\n\n' +
      'Include:\n' +
      '1. Best background to use (what they can easily find at home/shop)\n' +
      '2. Best lighting (natural light tips for Kenya weather)\n' +
      '3. Best angles to shoot (main shot + 2-3 detail shots)\n' +
      '4. What to include in the frame to show scale/size\n' +
      '5. One common mistake to avoid\n' +
      'Keep tips short and practical.'
    }], function(text){
      showResult('📸 Photo Tips — ' + name, text, [
        { label:'📋 Copy', cls:'copy', action: function(){ copyText(text); }}
      ]);
    }, function(err){ showResult('❌ Error', handleErr(err)); });
  }

  /* ── TOOL: BANNER COPY ────────────────────────────────────── */
  function toolBanner() {
    var promo = prompt('What is the promotion or product? (e.g. "20% off Duracoat Paints this weekend")');
    if (!promo) return;

    showResult('🎯 Banner Copy', '<i class="fa fa-spinner fa-spin"></i> Writing banner copy…');

    callGroq([{ role:'user', content:
      'Write 3 banner ad options for this promotion:\n"' + promo + '"\n\n' +
      'For each option write:\n' +
      '- Tag: (small label e.g. HOT DEALS, NEW ARRIVALS)\n' +
      '- Headline: (bold main text, max 8 words, punchy)\n' +
      '- Subtext: (1 supporting sentence, max 12 words)\n' +
      '- CTA Button: (2-4 words e.g. "Shop Now", "Grab Deal")\n\n' +
      'Write for a Kenyan hardware store audience. Make it exciting and urgent.'
    }], function(text){
      showResult('🎯 Banner Copy Options', text, [
        { label:'📋 Copy all', cls:'copy', action: function(){ copyText(text); }}
      ]);
    }, function(err){ showResult('❌ Error', handleErr(err)); });
  }

  /* ── TOOL: SEO META TAGS ──────────────────────────────────── */
  function toolSEO() {
    var name = val('p-name') || prompt('Product or page name:');
    var cat  = val('p-category') || '';
    if (!name) return;

    showResult('🔍 SEO Tags', '<i class="fa fa-spinner fa-spin"></i> Writing SEO tags for Google…');

    callGroq([{ role:'user', content:
      'Write SEO meta tags for this product page:\n\n' +
      'Product: ' + name + (cat ? '\nCategory: ' + cat : '') + '\n' +
      'Store: MFS Hardware Store, Muriru, Narumoru Town, Kenya\n\n' +
      'Provide:\n' +
      '1. SEO Title (50-60 chars, include product + location keyword)\n' +
      '2. Meta Description (150-160 chars, include benefit + location + call to action)\n' +
      '3. 5 relevant search keywords Kenyans would type on Google\n' +
      '4. One tip to rank better for this product in Kenya\n\n' +
      'Focus on what Kenyan buyers search for online.'
    }], function(text){
      /* Also try to apply to form fields */
      var titleMatch = text.match(/SEO Title[:\s]+(.+)/i);
      var descMatch  = text.match(/Meta Description[:\s]+(.+)/i);
      if (titleMatch) applyField('p-seo-title', titleMatch[1].replace(/["*]/g,'').trim());
      if (descMatch)  applyField('p-seo-desc',  descMatch[1].replace(/["*]/g,'').trim());

      showResult('🔍 SEO for: ' + name, text, [
        { label:'📋 Copy', cls:'copy', action: function(){ copyText(text); }},
        { label:'✅ Applied to form', cls:'apply', action: function(){ closeResult(); }}
      ]);
    }, function(err){ showResult('❌ Error', handleErr(err)); });
  }

  /* ── TOOL: ORDER MESSAGE ──────────────────────────────────── */
  function toolOrderMsg() {
    var situation = prompt('Describe the order situation:\n(e.g. "Order #42, James ordered 5 bags cement, confirmed, delivering tomorrow to Thika")');
    if (!situation) return;

    showResult('💬 Customer Message', '<i class="fa fa-spinner fa-spin"></i> Drafting message…');

    callGroq([{ role:'user', content:
      'Draft a WhatsApp/SMS message to a customer for this situation:\n\n' + situation +
      '\n\nStore: MFS Hardware Store, Muriru, Narumoru\n\n' +
      'The message should:\n' +
      '- Be warm and professional (Kenyan business style)\n' +
      '- Include key details (order, product, timeline)\n' +
      '- Be under 100 words\n' +
      '- End with a thank you\n' +
      'Also give a short SMS version (under 160 chars) separately.'
    }], function(text){
      showResult('💬 Customer Message', text, [
        { label:'📋 Copy', cls:'copy', action: function(){ copyText(text); }},
        { label:'📱 Open WhatsApp', cls:'whatsapp', action: function(){
          window.open('https://wa.me/?text=' + encodeURIComponent(text.split('\n')[0]), '_blank');
        }}
      ]);
    }, function(err){ showResult('❌ Error', handleErr(err)); });
  }

  /* ── TOOL: BUSINESS ADVICE ────────────────────────────────── */
  function toolAdvice() {
    var problem = prompt('Describe your business challenge or question:\n(e.g. "Sales are slow this week, what should I do?")');
    if (!problem) return;
    document.getElementById('mfsAiTxt').value = problem;
    switchTab('chat');
    sendChat();
  }

  /* ── RESULT OVERLAY ───────────────────────────────────────── */
  function showResult(title, content, actions) {
    var overlay = document.getElementById('mfsAiResult');
    var titleEl = document.getElementById('mfsAiResultTitle');
    var bodyEl  = document.getElementById('mfsAiResultBody');
    var actEl   = document.getElementById('mfsAiResultActions');
    if (!overlay) return;

    titleEl.textContent = title;
    bodyEl.style.whiteSpace = 'pre-wrap';
    bodyEl.innerHTML = content.replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>');

    actEl.innerHTML = '';
    (actions || []).forEach(function(a){
      var btn = document.createElement('button');
      btn.className = 'rai-btn ' + a.cls;
      btn.textContent = a.label;
      btn.onclick = a.action;
      actEl.appendChild(btn);
    });

    overlay.style.display = 'flex';
    overlay.style.flexDirection = 'column';
  }

  window.closeResult = function () {
    var o = document.getElementById('mfsAiResult');
    if (o) o.style.display = 'none';
  };

  /* ── HELPERS ──────────────────────────────────────────────── */
  function copyText(text) {
    navigator.clipboard.writeText(text).then(function(){
      addMsg('ai','✅ Copied to clipboard!');
    }).catch(function(){
      var ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta);
      ta.select(); document.execCommand('copy'); ta.remove();
      addMsg('ai','✅ Copied!');
    });
  }

  function handleErr(err) {
    if (err === 'no_key') return '⚠️ No API key. Go to ⚙️ Setup tab.';
    var m = String(err);
    if (m.includes('401') || m.includes('invalid_api_key')) return '❌ Invalid API key. Go to ⚙️ Setup tab to update it.';
    if (m.includes('429') || m.includes('rate_limit'))      return '⏳ Too many requests. Wait 1 minute and try again.';
    return '❌ Error: ' + m + '. Check your internet and try again.';
  }

  function esc(str){ return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

  /* ── API KEY SAVE ─────────────────────────────────────────── */
  window.saveApiKey = function () {
    var key = (document.getElementById('mfsAiKeyInput').value || '').trim();
    var msg = document.getElementById('mfsAiKeyMsg');
    if (!key || key.length < 20) {
      msg.innerHTML = '<span style="color:#b91c1c">❌ Paste the full key from console.groq.com</span>';
      return;
    }
    localStorage.setItem(KEY_STORAGE, key);
    msg.innerHTML = '<span style="color:#065f46">✅ Key saved! AI Assistant is ready.</span>';
    document.getElementById('mfsAiKeyInput').value = '••••••••••••••••••••';
    refreshTopBtn();
    setTimeout(function(){ switchTab('chat'); }, 1800);
  };

  /* ── TOPBAR BUTTON ────────────────────────────────────────── */
  function refreshTopBtn() {
    var btn = document.getElementById('aiSetupBtn');
    if (!btn) return;
    var ok = !!localStorage.getItem(KEY_STORAGE);
    btn.innerHTML = ok ? '🤖 AI Assistant' : '🤖 Setup AI';
    btn.style.background = ok ? 'linear-gradient(135deg,#10b981,#059669)' : 'linear-gradient(135deg,#f97316,#ef4444)';
    btn.style.color = '#fff';
  }

  function injectTopbarBtn() {
    if (document.getElementById('aiSetupBtn')) return;
    var topRight = document.querySelector('.topbar-right');
    if (!topRight) return;
    var btn = document.createElement('button');
    btn.id = 'aiSetupBtn';
    btn.onclick = togglePanel;
    topRight.insertBefore(btn, topRight.firstChild);
    refreshTopBtn();
  }

  /* ── LEGACY: product form AI Fill button ─────────────────── */
  function injectFormFillBtn() {
    if (document.getElementById('aiFillBtn')) return;
    var nameInput = document.getElementById('p-name');
    if (!nameInput) return;
    var label = nameInput.closest('.pf-group') && nameInput.closest('.pf-group').querySelector('.pf-label');
    if (!label) return;
    var btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'aiFillBtn';
    btn.innerHTML = '✨ AI Fill';
    btn.title = 'Auto-fill all product fields';
    btn.onclick = toolFillProduct;
    btn.style.cssText = 'display:inline-flex;align-items:center;gap:5px;padding:4px 13px;' +
      'background:linear-gradient(135deg,#f97316,#ef4444);color:#fff;border:none;border-radius:20px;' +
      'font-size:11px;font-weight:700;cursor:pointer;margin-left:auto;white-space:nowrap;font-family:inherit';
    label.style.cssText += 'display:flex;align-items:center;width:100%';
    label.appendChild(btn);
  }

  /* ── INIT ─────────────────────────────────────────────────── */
  function init() {
    buildAssistantPanel();
    injectTopbarBtn();
    injectFormFillBtn();
    if (!localStorage.getItem(KEY_STORAGE)) {
      setTimeout(function(){
        var p = document.getElementById('mfsAiPanel');
        if (p) { p.style.display = 'flex'; switchTab('setup'); }
      }, 1500);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();