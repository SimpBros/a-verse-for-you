(function(){
  var C = window.WALL_CONFIG || {};
  var VERSES = window.VERSES || [];
  var $ = function(id){ return document.getElementById(id); };
  var PAGE = 24, shown = PAGE, all = [], DATA = null;
  var TZ = "America/Chicago";
  var byRef = {};
  VERSES.forEach(function(v){ byRef[v.ref] = v; });

  function fmt(n){ return Number(n||0).toLocaleString("en-US"); }
  function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(ch){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch];}); }
  function countUp(el, to){
    if (!el) return;
    var start = null, dur = 900;
    function step(ts){ if(!start) start=ts; var p=Math.min(1,(ts-start)/dur); el.textContent=fmt(Math.round(to*(1-Math.pow(1-p,3)))); if(p<1) requestAnimationFrame(step); }
    requestAnimationFrame(step);
  }
  function verseOf(ref){ return byRef[ref] || null; }
  function isChristmasRef(ref){ var v = verseOf(ref); return v && v.group === "Christmas"; }
  // BSB often prefixes Psalms with a superscription. Keep the official text in the bundle; hide the prefix on the card.
  function displayText(text){
    var s = String(text||"");
    var prefix = /^(A Psalm of David|Of David|A song of ascents|For the choirmaster|A maskil[^.]*|A miktam[^.]*|A prayer of [^.]+|A shiggaion[^.]*|A psalm of [^.]+)\.\s+/i;
    while (prefix.test(s)) s = s.replace(prefix, "");
    return s;
  }

  function ctParts(d){
    var o = {}; new Intl.DateTimeFormat("en-US",{timeZone:TZ,year:"numeric",month:"numeric",day:"numeric"}).formatToParts(d)
      .forEach(function(p){ o[p.type] = +p.value || p.value; }); return o;
  }
  function isChristmasSeason(d){
    var p = ctParts(d || new Date());
    return p.month === 12 || (p.month === 11 && p.day >= 15);
  }
  function christmasKey(d){
    var p = ctParts(d || new Date());
    var year = p.month === 11 ? p.year : p.year; // Nov 15+ or Dec of that year
    return year;
  }
  var CHRISTMAS = isChristmasSeason();
  if (CHRISTMAS) {
    var ban = $("season"); if (ban) ban.hidden = false;
  } else {
    var ss = $("statSeason"); if (ss) ss.hidden = true;
  }

  // Contact
  var contact = (C.contact || "").trim();
  if (contact) {
    var cl = $("contactLine"), to = $("termsOnly"), c = $("contact");
    if (cl) cl.hidden = false;
    if (to) to.hidden = true;
    if (c){ c.href = "mailto:" + contact; c.textContent = contact; }
  }

  // Verse picker, Christmas group first in season
  var sel = $("verse");
  if (sel){
    var groups = {};
    var order = CHRISTMAS
      ? ["Christmas","Comfort","Courage","Hope","Love","Blessing","Faith","Peace","Daily","Family"]
      : ["Comfort","Courage","Hope","Love","Blessing","Faith","Peace","Daily","Family","Christmas"];
    VERSES.forEach(function(v){ (groups[v.group] = groups[v.group] || []).push(v); });
    var ph = document.createElement("option"); ph.value = ""; ph.textContent = "Select a verse…"; sel.appendChild(ph);
    order.forEach(function(g){
      var list = groups[g]; if (!list) return;
      var og = document.createElement("optgroup"); og.label = g;
      list.forEach(function(v){
        var opt = document.createElement("option");
        opt.value = v.ref;
        opt.textContent = v.ref + " — " + v.text.slice(0, 48) + (v.text.length > 48 ? "…" : "");
        og.appendChild(opt);
      });
      sel.appendChild(og);
    });
  }

  function qtyVal(){
    var n = parseInt(($("qty") && $("qty").value) || "1", 10);
    if (!isFinite(n) || n < 1) n = 1;
    if (n > (C.maxQty || 25)) n = C.maxQty || 25;
    return n;
  }
  function formState(){
    return {
      n: (($("honoree") && $("honoree").value) || "").trim(),
      v: (($("verse") && $("verse").value) || "").trim(),
      note: (($("note") && $("note").value) || "").trim(),
      q: qtyVal()
    };
  }

  // Payment button
  var buy = $("buy");
  function checkoutUrl(s){
    if (!C.paymentLink) return "";
    var u = new URL(C.paymentLink, location.href);
    u.searchParams.set("quantity", String(s.q));
    var keys = C.fields || {};
    // Stripe Payment Links accept prefilled custom fields as custom_fields[key][text][value]
    if (s.n && keys.honoree) u.searchParams.set("custom_fields[" + keys.honoree + "][text][value]", s.n);
    if (s.v && keys.verse) u.searchParams.set("custom_fields[" + keys.verse + "][text][value]", s.v);
    if (s.note && keys.note) u.searchParams.set("custom_fields[" + keys.note + "][text][value]", s.note);
    return u.toString();
  }
  function refreshBuy(){
    if (!buy) return;
    var s = formState();
    var price = s.q === 1 ? "$1" : ("$" + s.q);
    if (!C.paymentLink) {
      buy.setAttribute("aria-disabled","true");
      buy.textContent = "Opens soon · " + price;
      buy.href = "#give";
      return;
    }
    buy.removeAttribute("aria-disabled");
    buy.textContent = "Dedicate this verse · " + price;
    buy.href = checkoutUrl(s);
  }

  function cardHTML(d, opts){
    opts = opts || {};
    var v = verseOf(d.v);
    var text = displayText(v && v.text);
    var cls = "card" + (isChristmasRef(d.v) ? " christmas" : "") + (opts.hit ? " hit" : "") + (opts.preview ? " preview" : "");
    var who = d.n || "someone you love";
    var note = d.note ? '<p class="note">“' + esc(d.note) + '”</p>' : "";
    var when = d.t ? new Date(d.t * 1000).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:TZ}) : "";
    var q = (d.q && d.q > 1) ? " · ×" + d.q : "";
    var share = opts.preview ? "" : '<button type="button" class="sharebtn" data-id="' + esc(d.i) + '">Share</button>';
    var foot = opts.preview
      ? '<div class="foot"><span class="meta">This is a preview</span></div>'
      : '<div class="foot"><span class="meta">' + esc(when) + esc(q) + '</span>' + share + '</div>';
    var idAttr = d.i != null ? ' id="d-' + esc(d.i) + '"' : "";
    return '<article class="' + cls + '"' + idAttr + '>' +
      '<div class="for">In honor of <b>' + esc(who) + '</b></div>' +
      '<blockquote><p>' + (text ? esc(text) : "Choose a verse to see it here.") + '</p>' +
      (d.v ? '<cite>' + esc(d.v) + " · BSB</cite>" : "") + "</blockquote>" +
      note + foot + "</article>";
  }

  function renderPreviewSafe(){
    var box = $("liveCard"); if (!box) return;
    var s = formState();
    var html = cardHTML({n:s.n || "their name", v:s.v, note:s.note, q:s.q}, {preview:true});
    // strip id so we can keep #liveCard
    box.outerHTML = html.replace(' class="card', ' id="liveCard" class="card');
  }

  function bindForm(){
    ["honoree","verse","note","qty"].forEach(function(id){
      var el = $(id); if (!el) return;
      el.addEventListener("input", onForm);
      el.addEventListener("change", onForm);
    });
    var minus = $("qtyMinus"), plus = $("qtyPlus"), qty = $("qty");
    if (minus) minus.onclick = function(){ qty.value = Math.max(1, qtyVal()-1); onForm(); };
    if (plus) plus.onclick = function(){ qty.value = Math.min(C.maxQty||25, qtyVal()+1); onForm(); };
    var note = $("note");
    if (note){
      note.addEventListener("input", function(){ $("noteCount").textContent = String(note.value.length); });
    }
  }
  function onForm(){
    var q = $("qty"); if (q) q.value = String(qtyVal());
    var hint = $("qtyHint");
    if (hint) hint.textContent = qtyVal() === 1 ? "$1 each. Same person, same verse." : (fmt(qtyVal()) + " dedications · $" + qtyVal() + " total.");
    refreshBuy();
    renderPreviewSafe();
  }

  if (buy && C.paymentLink){
    buy.addEventListener("click", function(e){
      var s = formState();
      if (!s.n || !s.v){
        e.preventDefault();
        if (!s.n) $("honoree").focus(); else $("verse").focus();
        return;
      }
      buy.href = checkoutUrl(s);
    });
  }

  function siteUrl(){ return (C.siteUrl || (location.href.split("?")[0].split("#")[0])).replace(/\/?$/, "/"); }
  function dedicationUrl(id){ return siteUrl() + "?d=" + encodeURIComponent(id); }
  function shareText(d){ return "Someone dedicated " + d.v + " to you."; }

  function wrapText(ctx, text, x, y, maxW, lineH){
    var words = String(text||"").split(/\s+/), line = "", lines = [];
    words.forEach(function(w){
      var test = line ? line + " " + w : w;
      if (ctx.measureText(test).width > maxW && line){ lines.push(line); line = w; }
      else line = test;
    });
    if (line) lines.push(line);
    lines.forEach(function(ln,i){ ctx.fillText(ln, x, y + i*lineH); });
    return y + lines.length * lineH;
  }

  function drawCard(d){
    var v = verseOf(d.v) || {text:"", ref:d.v};
    var canvas = document.createElement("canvas");
    var W = 1080, H = 1350;
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext("2d");
    // background
    ctx.fillStyle = "#f6efe4";
    ctx.fillRect(0,0,W,H);
    var g = ctx.createRadialGradient(W/2, 80, 20, W/2, 80, 700);
    g.addColorStop(0, "rgba(176,137,58,0.22)");
    g.addColorStop(1, "rgba(246,239,228,0)");
    ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
    // frame
    ctx.strokeStyle = "#b0893a"; ctx.lineWidth = 4;
    ctx.strokeRect(56,56,W-112,H-112);
    ctx.strokeStyle = "#e4d5bf"; ctx.lineWidth = 1;
    ctx.strokeRect(72,72,W-144,H-144);
    // wordmark
    ctx.fillStyle = "#7a3030";
    ctx.font = "700 28px 'Nunito Sans', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.letterSpacing = "6px";
    try { ctx.letterSpacing = "6px"; } catch(e){}
    ctx.fillText("A VERSE FOR YOU", W/2, 160);
    // for
    ctx.fillStyle = "#6e6256";
    ctx.font = "700 26px 'Nunito Sans', system-ui, sans-serif";
    ctx.fillText("IN HONOR OF", W/2, 260);
    ctx.fillStyle = "#7a3030";
    ctx.font = "700 72px 'Cormorant Garamond', Georgia, serif";
    var name = d.n || "You";
    // shrink name if very long
    var nameSize = 72;
    ctx.font = "700 " + nameSize + "px 'Cormorant Garamond', Georgia, serif";
    while (ctx.measureText(name).width > W-220 && nameSize > 36){
      nameSize -= 2; ctx.font = "700 " + nameSize + "px 'Cormorant Garamond', Georgia, serif";
    }
    ctx.fillText(name, W/2, 350);
    // verse
    ctx.fillStyle = "#2a241c";
    ctx.font = "italic 600 42px 'Cormorant Garamond', Georgia, serif";
    ctx.textAlign = "center";
    var y = wrapText(ctx, "“" + displayText(v.text) + "”", W/2, 470, W-220, 56);
    ctx.fillStyle = "#b0893a";
    ctx.font = "700 26px 'Nunito Sans', system-ui, sans-serif";
    ctx.fillText((d.v || "") + "  ·  BSB", W/2, y + 36);
    if (d.note){
      ctx.fillStyle = "#6e6256";
      ctx.font = "italic 400 28px 'Nunito Sans', system-ui, sans-serif";
      wrapText(ctx, "“" + d.note + "”", W/2, y + 100, W-260, 40);
    }
    // footer
    ctx.fillStyle = "#6e6256";
    ctx.font = "600 24px 'Nunito Sans', system-ui, sans-serif";
    ctx.fillText(shareText(d), W/2, H - 140);
    ctx.font = "400 20px 'Nunito Sans', system-ui, sans-serif";
    var host = siteUrl().replace(/^https?:\/\//,"").replace(/\/$/,"");
    ctx.fillText(host, W/2, H - 100);
    return canvas;
  }

  function findDedication(id){
    id = String(id);
    for (var i=0;i<all.length;i++){ if (String(all[i].i) === id) return all[i]; }
    return null;
  }

  function openShare(d){
    var modal = $("shareModal"); if (!modal || !d) return;
    $("shareLead").textContent = shareText(d);
    var canvas = drawCard(d);
    var url = canvas.toDataURL("image/png");
    $("shareImg").src = url;
    var btns = $("shareBtns"); btns.innerHTML = "";
    var link = dedicationUrl(d.i);
    var text = shareText(d);
    var u = encodeURIComponent(link), t = encodeURIComponent(text);
    [["X","https://twitter.com/intent/tweet?text="+t+"&url="+u],
     ["Facebook","https://www.facebook.com/sharer/sharer.php?u="+u],
     ["WhatsApp","https://wa.me/?text="+t+"%20"+u],
     ["Text","sms:?&body="+t+"%20"+u]].forEach(function(l){
      var a=document.createElement("a"); a.href=l[1]; a.target="_blank"; a.rel="noopener"; a.textContent=l[0]; btns.appendChild(a);
    });
    var copy = document.createElement("button"); copy.type="button"; copy.textContent="Copy link";
    copy.onclick = function(){
      navigator.clipboard && navigator.clipboard.writeText(link).then(function(){ copy.textContent="Copied!"; setTimeout(function(){copy.textContent="Copy link";},1500); });
    };
    btns.appendChild(copy);
    var dl = document.createElement("button"); dl.type="button"; dl.textContent="Download image";
    dl.onclick = function(){
      var a=document.createElement("a"); a.href=url; a.download="verse-for-"+String(d.n||"you").replace(/[^\w]+/g,"-")+".png"; a.click();
    };
    btns.appendChild(dl);
    if (navigator.share){
      var sh = document.createElement("button"); sh.type="button"; sh.textContent="Share…";
      sh.onclick = function(){
        var payload = {title:"A Verse For You", text:text, url:link};
        try {
          canvas.toBlob(function(blob){
            if (!blob){ navigator.share(payload).catch(function(){}); return; }
            var file = new File([blob], "verse.png", {type:"image/png"});
            var withFile = {title:"A Verse For You", text:text, url:link, files:[file]};
            if (navigator.canShare && !navigator.canShare(withFile)) navigator.share(payload).catch(function(){});
            else navigator.share(withFile).catch(function(){ navigator.share(payload).catch(function(){}); });
          }, "image/png");
        } catch(e){ navigator.share(payload).catch(function(){}); }
      };
      btns.appendChild(sh);
    }
    modal.hidden = false;
    $("shareClose").focus();
  }
  $("shareClose").onclick = function(){ $("shareModal").hidden = true; };
  $("shareModal").addEventListener("click", function(e){ if (e.target === $("shareModal")) $("shareModal").hidden = true; });
  document.addEventListener("keydown", function(e){ if (e.key === "Escape") $("shareModal").hidden = true; });

  function render(){
    var q = (($("find") && $("find").value) || "").trim().toLowerCase();
    var list = q ? all.filter(function(x){
      return String(x.n||"").toLowerCase().indexOf(q)>-1 || String(x.v||"").toLowerCase().indexOf(q)>-1 || String(x.note||"").toLowerCase().indexOf(q)>-1;
    }) : all;
    var box = $("cards");
    if (!list.length){
      box.innerHTML = '<div class="empty">' + (q ? "No match yet. You could be the first to dedicate a verse for “" + esc(q) + ".”" : "The wall is waiting. Be the first to dedicate a verse.") + "</div>";
      $("moreBtn").hidden = true;
      return;
    }
    box.innerHTML = list.slice(0, shown).map(function(x){ return cardHTML(x, {hit:!!q}); }).join("");
    var mb = $("moreBtn");
    if (list.length > shown){ mb.hidden = false; mb.textContent = "Show more (" + fmt(list.length - shown) + ")"; mb.onclick=function(){ shown += PAGE; render(); }; }
    else mb.hidden = true;
  }

  $("cards").addEventListener("click", function(e){
    var btn = e.target.closest && e.target.closest("button.sharebtn");
    if (!btn) return;
    var d = findDedication(btn.getAttribute("data-id"));
    if (d) openShare(d);
  });

  function apply(d){
    DATA = d || {};
    all = DATA.dedications || [];
    var count = DATA.dedication_count != null ? DATA.dedication_count : all.reduce(function(s,x){return s+(x.q||1);},0);
    var people = DATA.people_honored != null ? DATA.people_honored : (function(){
      var u={}; all.forEach(function(x){ u[String(x.n||"").toLowerCase()]=1; }); return Object.keys(u).filter(Boolean).length;
    })();
    countUp($("sDed"), count);
    countUp($("sPeople"), people);
    if (CHRISTMAS){
      var year = christmasKey();
      var xmas = all.reduce(function(s,x){
        if (!x.t) return s;
        var p = ctParts(new Date(x.t*1000));
        var inSeason = (p.year===year && p.month===12) || (p.year===year && p.month===11 && p.day>=15);
        return inSeason ? s+(x.q||1) : s;
      },0);
      countUp($("sSeason"), xmas);
    }
    render();
    // Deep link
    var params = new URLSearchParams(location.search);
    var deep = params.get("d") || (location.hash && location.hash.indexOf("#d-")===0 ? location.hash.slice(3) : "");
    if (deep){
      var el = $("d-"+deep);
      if (el){
        el.classList.add("hit");
        el.scrollIntoView({behavior:"smooth",block:"center"});
        var rec = findDedication(deep);
        if (rec && params.get("share") === "1") openShare(rec);
      }
    }
  }

  if ($("find")) $("find").addEventListener("input", function(){ shown = PAGE; render(); });

  function load(url, fallback){
    var bust = (url.indexOf("?")>-1?"&":"?") + "t=" + Math.floor(Date.now()/60000);
    fetch(url + bust, {cache:"no-store"}).then(function(r){ if(!r.ok) throw 0; return r.json(); })
      .then(apply).catch(function(){ if (fallback) load(fallback, null); else if (!DATA) apply({}); });
  }

  bindForm();
  onForm();
  load(C.dataUrl || "dedications.json", C.fallbackDataUrl);
  setInterval(function(){ load(C.dataUrl || "dedications.json", null); }, 120000);
})();
