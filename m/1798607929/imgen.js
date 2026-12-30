/* BURIN part: imgen (loaded when first used) */
/* ---------- task 3.6 (owner 20 Dec 2026): a beautiful picture from an image maker, the labels by the app. The part
   m/imgen.js, switched off with "imgen" in flags.json.

   An image maker (gpt-image of OpenAI, the Gemini image models of Google, the image models of OpenRouter, or AI เสริม of
   BURIN through the server function "ai") paints a far nicer picture than a drawing in SVG, but gets Thai letters,
   numbers and labels wrong, cannot be changed a part at a time, and costs many times more. So it is used only for a
   picture of a real thing (an organ, a cell, an animal, apparatus, a scene) that the AI who made the drawing called a
   picture, only when the person taps the offer that says its price, and it is told to paint no words at all. The app
   then asks the AI that reads pictures where each part is, and writes every label itself as a text box with a thin
   line to its part: the labels are Thai, right, and can be changed with a double tap. Diagrams that must follow the
   facts (vectors, circuits, graphs, geometry) stay drawings in SVG and are never offered. Nothing here runs until the
   offer is tapped; the list of models of a provider is asked once a week and kept on this device ---------- */
const IG = { busy: false };
/* dollars for one picture (landscape, medium quality): only to tell the price before it is made */
const IG_USD = [[/pro-image|gemini-3.*image/i, 0.134], [/flash-image/i, 0.039], [/gpt-image-1-mini/i, 0.015], [/gpt-image-1\.5/i, 0.05], [/gpt-image/i, 0.063], [/gpt-5-image-mini/i, 0.02], [/gpt-5-image/i, 0.08], [/dall-e-3/i, 0.08]];
const IG_RATE = 34;
/* the models each provider is asked for, best value first */
const IG_PREF = {
  openai: [/^gpt-image-1\.5$/, /^gpt-image-1$/, /^gpt-image-1-mini$/, /^gpt-image/, /^dall-e-3$/],
  gemini: [/^gemini-[\d.]+-flash-image$/, /^gemini-[\d.]+-flash-image/, /flash-image/, /pro-image/],
  openrouter: [/^google\/gemini-[\d.]+-flash-image$/, /^google\/gemini-[\d.]+-flash-image/, /^google\/.*flash-image/, /^openai\/gpt-5-image-mini/, /^openai\/gpt.*image/, /^google\/.*image/]
};
const IG_DEF = { openai: 'gpt-image-1', gemini: 'gemini-2.5-flash-image', openrouter: 'google/gemini-2.5-flash-image' };

/* where the picture is made: the person's own key first when it is the AI that draws, then AI เสริม of BURIN */
function igSource() {
  const K = AI.cfg.key, V = KEY_VENDORS[K.vendor] || KEY_VENDORS.other;
  const key = igKeyOk() ? { kind: 'key', vendor: K.vendor, name: V.name.replace(/\s*\(.*\)/, ''), url: K.url || V.url } : null;
  if (key && AI.src('draw') === 'key') return key;
  if (igBurinOk()) return { kind: 'burin', vendor: 'burin', name: 'AI ของ BURIN' };
  return key;
}
async function igModel(src) {
  if (src.kind === 'burin') return '';
  const K = AI.cfg.key, sig = src.vendor + '|' + String(K.key || '').slice(-6);
  try { const v = JSON.parse(store_ls.get('tp-igm') || 'null'); if (v && v.sig === sig && v.id && now() - (+v.at || 0) < 7 * 864e5) return v.id; } catch (e) { /* ask */ }
  let ids = [];
  try {
    const ask = src.vendor === 'openrouter'
      ? aiFetch('https://openrouter.ai/api/v1/models', {}).then((r) => (r.data || []).filter((m) => m.architecture && (m.architecture.output_modalities || []).includes('image')).map((m) => m.id))
      : listModels(src.url, K.key, src.vendor);
    ids = await Promise.race([ask, new Promise((res) => setTimeout(() => res(null), 5000))]) || [];
  } catch (e) { ids = []; }
  let id = '';
  for (const re of IG_PREF[src.vendor] || []) { const m = ids.filter((x) => re.test(x) && !/preview|exp/i.test(x)).sort().reverse()[0] || ids.filter((x) => re.test(x)).sort().reverse()[0]; if (m) { id = m; break; } }
  if (!id) return IG_DEF[src.vendor] || '';
  store_ls.set('tp-igm', JSON.stringify({ sig, id, at: now() }));
  return id;
}
/* about what one picture costs, in baht (the labels are found by the AI that reads, a small part of it) */
function igPrice(src, model) {
  let usd = 0.04;
  if (src && src.kind === 'burin') usd = 0.039;
  else for (const [re, u] of IG_USD) if (re.test(model || '')) { usd = u; break; }
  return usd * IG_RATE;
}
const igBaht = (b) => (b < 1 ? b.toFixed(2) : b.toFixed(1));

/* what the painter is told: the subject from the AI that drew it, in one style, and never a word in the picture */
function igPrompt(plan) {
  const parts = plan.labels.length ? ' Show clearly, each easy to point at: ' + plan.labels.map((l) => l.en).join(', ') + '.' : '';
  return 'An illustration for a school textbook: ' + plan.desc + parts
    + ' Style: realistic, detailed textbook illustration, accurate to the science, natural colours and textures, gentle shading, crisp outlines, plain white background,'
    + ' the subject large and centred with clear empty space on the left and right for labels.'
    + ' Absolutely no text: no letters, no words, no numbers, no labels, no captions, no arrows with words, no watermark, no signature.'
    + (plan.sketch ? ' The attached sketch shows the layout and the parts wanted: follow its content and arrangement, not its handwriting or rough lines.' : '');
}
function igB64Blob(b64, type) {
  const bin = atob(b64), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Blob([u], { type: type || 'image/png' });
}
function igDataBlob(url) {
  const m = /^data:(image\/[\w.+-]+);base64,(.+)$/.exec(String(url || ''));
  return m ? igB64Blob(m[2], m[1]) : null;
}
/* the picture itself, as a Blob; a picture the provider's filter refused says so */
async function igMake(plan, src, model, signal) {
  try { return await igMake1(plan, src, model, signal); }
  catch (e) { if (e && /^http_4\d\d$/.test(e.code || '') && /safety|content.?polic|moderation|prohibit|blocked/i.test(e.message || '')) throw { code: 'ig_safety' }; throw e; }
}
async function igMake1(plan, src, model, signal) {
  const prompt = plan.edit || igPrompt(plan), K = AI.cfg.key, sk = plan.sketch && src.vendor !== 'openai' ? plan.sketch : null;
  if (src.kind === 'burin') {
    let tok = ''; try { const r = await CLOUD.client.auth.getSession(); tok = (r && r.data && r.data.session && r.data.session.access_token) || ''; } catch (e) { tok = ''; }
    if (!tok) throw { code: 'session_expired' };
    const images = sk ? [await baiPic(sk)] : [];
    let r, j = null;
    try { r = await fetch(String(CLOUD.cfg.url || '').replace(/\/+$/, '') + '/functions/v1/ai', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok, apikey: CLOUD.cfg.key || '' }, body: JSON.stringify({ prompt, images, task: 'image', max: 1000 }), signal }); }
    catch (e) { if (e && e.name === 'AbortError') throw { code: 'cancelled' }; throw { code: 'network', message: String((e && e.message) || e) }; }
    try { j = await r.json(); } catch (e) { j = null; }
    const b = j && igDataBlob(j.image);
    if (b) { clearTimeout(BAI.t); BAI.t = setTimeout(() => baiLoad(true), 1500); return b; }
    const why = j && j.error;
    if (r.status === 401 || why === 'auth') throw { code: 'session_expired' };
    /* the server cannot paint (no image model set, or not AI เสริม): not offered again for a day */
    if (why === 'image' || why === 'paid') { store_ls.set('tp-igoff', String(now())); throw { code: 'ig_off' }; }
    if (why === 'month' || why === 'pool' || why === 'budget' || why === 'confirm') { baiLoad(true); throw { code: 'burin_' + why }; }
    if (why === 'safety') throw { code: 'ig_safety' };
    throw { code: 'burin_model' };
  }
  if (src.vendor === 'openai') {
    const dalle = /dall-e/.test(model);
    const body = dalle ? { model, prompt, n: 1, size: '1792x1024', response_format: 'b64_json' } : { model, prompt, n: 1, size: '1536x1024', quality: 'medium' };
    const r = await aiFetch(String(src.url || 'https://api.openai.com/v1').replace(/\/+$/, '') + '/images/generations', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + K.key }, body: JSON.stringify(body), signal });
    const d = r.data && r.data[0];
    if (d && d.b64_json) return igB64Blob(d.b64_json, 'image/png');
    throw { code: 'ig_empty' };
  }
  if (src.vendor === 'gemini') {
    const parts = [{ text: prompt }];
    if (sk) parts.push({ inline_data: { mime_type: sk.type || 'image/png', data: await blobToB64(sk) } });
    const r = await aiFetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': K.key }, body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: plan.edit ? { responseModalities: ['TEXT', 'IMAGE'] } : { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: '4:3' } } }), signal });
    const c0 = (r.candidates || [])[0], ps = (c0 && c0.content && c0.content.parts) || [];
    for (const p of ps) { const d = p.inlineData || p.inline_data; if (d && d.data) return igB64Blob(d.data, d.mimeType || d.mime_type); }
    if (c0 && /SAFETY|PROHIBITED|BLOCK/i.test(String(c0.finishReason || ''))) throw { code: 'ig_safety' };
    throw { code: 'ig_empty' };
  }
  /* OpenRouter: a chat that answers with a picture */
  const content = [{ type: 'text', text: prompt }];
  if (sk) content.push({ type: 'image_url', image_url: { url: 'data:' + (sk.type || 'image/png') + ';base64,' + await blobToB64(sk) } });
  const r = await aiFetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + K.key }, body: JSON.stringify(Object.assign({ model, messages: [{ role: 'user', content }], modalities: ['image', 'text'] }, plan.edit ? {} : { image_config: { aspect_ratio: '4:3' } })), signal });
  const m = r.choices && r.choices[0] && r.choices[0].message, im = m && m.images && m.images[0];
  const b = im && igDataBlob((im.image_url && im.image_url.url) || im.url);
  if (b) return b;
  throw { code: 'ig_empty' };
}

/* a picture of the page changed by the image maker (the companion, palfix.js): it is given that very picture */
async function igEdit(blob, prompt, src, model, signal) {
  if (src.vendor !== 'openai') return igMake({ edit: prompt, sketch: blob, labels: [] }, src, model, signal);
  if (/dall-e/.test(model)) throw { code: 'bad_model' }; const f = new FormData(); f.append('model', model); f.append('prompt', prompt); f.append('size', 'auto'); f.append('image', blob, 'page.' + (/png/.test(blob.type) ? 'png' : 'jpg'));
  const r = await aiFetch(String(src.url || 'https://api.openai.com/v1').replace(/\/+$/, '') + '/images/edits', { method: 'POST', headers: { authorization: 'Bearer ' + AI.cfg.key.key }, body: f, signal }), d = r.data && r.data[0]; if (d && d.b64_json) return igB64Blob(d.b64_json, 'image/png'); throw { code: 'ig_empty' };
}
/* where each part is in the picture: asked of the AI that reads pictures (the cheap one), 0 to 1000 of the picture */
async function igLocate(blob, plan, signal) {
  if (!plan.labels.length || !AI.ready('read') || (AI.limits('read') && !AI.limits('read').images)) return null;
  const prompt = 'The picture is an illustration of: ' + plan.desc + '\nFor each numbered part below, give the point ON that part where a label\'s pointer line should touch it (inside the part, near its middle), as x and y from 0 to 1000 of the picture\'s width and height, 0 0 being the top left.\n'
    + plan.labels.map((l, i) => (i + 1) + '. ' + l.en).join('\n')
    + '\nReply with one line per part you can see and nothing else:\n@@AT number x y';
  let res;
  try { res = await AI.run('read', prompt, { images: [blob], signal, maxTokens: 600, noNotation: true }); } catch (e) { if (e && e.code === 'cancelled') throw e; return null; }
  const out = {};
  for (const ln of String(res.text || '').split('\n')) {
    const m = /@@\s*AT\s+(\d+)\D+?(-?[\d.]+)\D+?(-?[\d.]+)/i.exec(ln); if (!m) continue;
    const i = +m[1] - 1, x = +m[2], y = +m[3];
    if (i >= 0 && i < plan.labels.length && isFinite(x) && isFinite(y)) out[i] = [clamp(x, 0, 1000), clamp(y, 0, 1000)];
  }
  return out;
}

/* the picture with its labels in two columns, left and right, each label at the height of its part (pushed apart so
   none overlap) with a line to the part. Only numbers: measure(text) gives the width of a label on the page */
function igLayout(ar, labels, pts, opt) {
  const fs = opt.fs || 20, sp = Math.round(fs * 1.6 + 16), gap = 34, measure = opt.measure;
  const L = [], R = [], free = [];
  labels.forEach((l, i) => { const p = pts && pts[i]; const o = { th: l.th, i, tw: Math.ceil(measure(l.th)), p }; if (!p) free.push(o); else (p[0] < 500 ? L : R).push(o); });
  /* labels with no place found go to the side with fewer, at the bottom, with no line */
  for (const o of free) (L.length <= R.length ? L : R).push(o);
  const colW = (c) => (c.length ? Math.max(...c.map((o) => o.tw)) + 30 : 0);
  const lw = colW(L), rw = colW(R), side = (lw ? lw + gap : 0) + (rw ? rw + gap : 0);
  const imgW = Math.round(clamp((opt.width || 760) - side, 220, opt.maxImg || 560)), imgH = Math.round(imgW * ar);
  const imgX = lw ? lw + gap : 0, rows = Math.max(L.length, R.length);
  const H = Math.max(imgH, rows * sp + 8), imgY = Math.round((H - imgH) / 2);
  const place = (col, left) => {
    const t = col.map((o) => (o.p ? imgY + o.p[1] / 1000 * imgH : H)).map((y, k) => ({ o: col[k], y }));
    t.sort((a, b) => a.y - b.y);
    let prev = -1e9; for (const r of t) { r.y = Math.max(r.y, prev + sp, sp / 2); prev = r.y; }
    let lim = H - sp / 2; for (let k = t.length - 1; k >= 0; k--) { if (t[k].y > lim) t[k].y = lim; lim = t[k].y - sp; }
    for (const r of t) {
      const o = r.o, w = o.tw + 30, ex = left ? imgX - gap : imgX + imgW + gap;
      o.cy = Math.round(r.y); o.w = w; o.ex = ex; o.side = left ? 'l' : 'r';
      o.x = left ? Math.round(ex - w + 6) : Math.round(ex - 4);
      o.y = Math.round(r.y - 6 - fs * 0.8);
      if (o.p) { o.px = Math.round(imgX + o.p[0] / 1000 * imgW); o.py = Math.round(imgY + o.p[1] / 1000 * imgH); }
    }
  };
  place(L, true); place(R, false);
  return { fs, W: imgX + imgW + (rw ? rw + gap : 0), H, imgX, imgY, imgW, imgH, labels: L.concat(R).sort((a, b) => a.i - b.i) };
}
function igLines(g) {
  let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + g.W + ' ' + g.H + '">';
  for (const o of g.labels) {
    if (o.px == null) continue;
    const kx = o.side === 'l' ? g.imgX - 8 : g.imgX + g.imgW + 8, d = 'M' + o.px + ' ' + o.py + 'L' + kx + ' ' + o.cy + 'L' + o.ex + ' ' + o.cy;
    s += '<path d="' + d + '" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round" opacity="0.9"/>'
      + '<path d="' + d + '" fill="none" stroke="#14181F" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>'
      + '<circle cx="' + o.px + '" cy="' + o.py + '" r="4.5" fill="#14181F" stroke="#FFFFFF" stroke-width="2"/>';
  }
  return s + '</svg>';
}
/* the width of a label on the page, in the font of the text boxes */
let igCv = null;
function igMeasure(fs) {
  if (!igCv) igCv = document.createElement('canvas');
  const c = igCv.getContext('2d'); c.font = fs + 'px Sarabun, sans-serif';
  return (t) => c.measureText(t).width;
}
const igMd = (t) => String(t).replace(/[\\`*_#$|<>[\]]/g, ' ').replace(/\s+/g, ' ').trim();

/* everything goes on the page as one step of undo: the drawing it replaces (if any) leaves, the picture, its lines and
   its labels come */
function igPlace(plan, asset, ar, pts) {
  const fs = 20, rep = plan.replaceId && (S.page.items || []).find((x) => x.id === plan.replaceId);
  const want = Math.round(Math.min(W - 2 * PAGE_M, 900));
  const g = igLayout(ar, plan.labels, pts, { fs, width: want, maxImg: 600, measure: igMeasure(fs) });
  let at;
  if (rep) at = [clamp(rep.x - g.imgX + (rep.w - g.imgW) / 2, PAGE_M, Math.max(PAGE_M, W - PAGE_M - g.W)), clamp(rep.y, PAGE_M, Math.max(PAGE_M, H - PAGE_M - g.H))];
  else { const box = plan.box || viewSpot(g.W, g.H).concat([0, 0]); const ps = placeNear(box, g.W, g.H, { side: true, noSnap: true }) || placeNear(box, g.W, g.H, { noSnap: true }) || freeSpot(g.W, g.H, [box[0], box[3] + 8], true) || freeSpot(g.W, g.H, null, false); at = ps || [clamp(box[0], PAGE_M, W - g.W - PAGE_M), clamp(box[3] + 10, PAGE_M, Math.max(PAGE_M, H - PAGE_M - g.H))]; if (!ps) toast('หน้านี้ไม่มีที่ว่าง ภาพจึงวางทับ ย้ายไปหน้าอื่นได้', 2600); }
  const x0 = Math.round(at[0]), y0 = Math.round(at[1]), id = 'i' + uid(), name = plan.labels.length ? plan.labels.map((l) => l.th).slice(0, 4).join(' ') : '';
  const before = clone(S.page.items || []), items = before.filter((x) => !rep || x.id !== rep.id);
  items.push({ id, by: DEV, type: 'img', asset, x: x0 + g.imgX, y: y0 + g.imgY, w: g.imgW, ar: Math.round(ar * 1000) / 1000, alt: ('ภาพประกอบ ' + name).trim(), ig: 1 });
  if (g.labels.some((o) => o.px != null)) items.push({ id: 'i' + uid(), by: DEV, type: 'svg', x: x0, y: y0, w: g.W, svg: igLines(g), igl: id });
  for (const o of g.labels) items.push({ id: 'i' + uid(), by: DEV, type: 'text', x: x0 + o.x, y: y0 + o.y, w: o.w, fs, md: igMd(o.th), igl: id });
  setItems(items, before);
  /* brought into view when it is not on the screen (the way search does) */
  try {
    const k = S.base * S.zoom, vh = vp.clientHeight, top = S.ty + y0 * k, bot = S.ty + (y0 + g.H) * k;
    if (top < 40 || bot > vh - 20) { S.ty = Math.max(vh * 0.12, (vh - g.H * k) / 2) - y0 * k; S.pull = 0; clampT(); applyT(); }
  } catch (e) { /* the view stays */ }
  return { id, g, at: [x0, y0] };
}

/* a painted picture is kept as JPEG no wider than 1600 (an image maker gives a large PNG) */
async function igJpeg(b) {
  let bmp = null; try { bmp = await createImageBitmap(b); } catch (e) { bmp = null; }
  if (!bmp) return prepImage(b);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const g = c.getContext('2d'); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  if (bmp.close) bmp.close();
  const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.88));
  if (!blob) return prepImage(b);
  return { blob, type: 'image/jpeg', ar: c.height / c.width };
}
/* the whole job after the offer is tapped */
async function igRun(plan, src, model, at) {
  if (IG.busy) { toast('กำลังวาดภาพอยู่ รอสักครู่', 2000); return; }
  const A = await getAssets(); if (!A) { toast('มุมมองนี้แทรกรูปไม่ได้', 3000); return; }
  try { await pdAIOk(src.kind === 'burin' ? 'burin' : 'key'); } catch (e) { return; }
  const ctl = new AbortController(), pid = S.pid; IG.busy = true;
  const FW = floatWait('AI กำลังวาดภาพประกอบ', ['วาดภาพ', 'หาตำแหน่งของป้าย', 'วางลงหน้า'], () => ctl.abort(), at);
  try {
    const raw = await igMake(plan, src, model, ctl.signal);
    if (FW.cancelled) return;
    const p = await igJpeg(raw);
    FW.step(1);
    const pts = await igLocate(p.blob, plan, ctl.signal);
    if (FW.cancelled) return;
    FW.step(2);
    if (S.pid !== pid) { toast('เปิดหน้าอื่นอยู่ ภาพจึงไม่ได้วาง', 3000); return; }
    const r = await A.upload(p.blob, { type: p.type });
    const done = igPlace(plan, r.id, p.ar, pts);
    const miss = plan.labels.length && (!pts || Object.keys(pts).length < plan.labels.length);
    toast((plan.replaceId ? 'เปลี่ยนเป็นภาพเหมือนจริงแล้ว ย้อนกลับได้' : 'วางภาพเหมือนจริงแล้ว ย้อนกลับได้')
      + (plan.labels.length ? (miss ? ' ป้ายที่หาตำแหน่งไม่ได้อยู่ข้างภาพโดยไม่มีเส้น' : ' ป้ายเป็นข้อความ แตะสองครั้งเพื่อแก้') : '') + ' ตรวจความถูกต้องก่อนใช้สอน', 4200);
    return done;
  } catch (e) {
    if (FW.cancelled || (e && e.code === 'cancelled')) return;
    toast(igErr(e), 5000);
  } finally { IG.busy = false; FW.close(); }
}
function igErr(e) {
  const c = e && e.code;
  if (c === 'ig_safety') return 'ตัวสร้างภาพไม่วาดภาพนี้ เพราะระบบกรองเนื้อหาของผู้ให้บริการ ลองเขียนสิ่งที่ต้องการให้ชัดขึ้น หรือใช้รูปวาดเดิม';
  if (c === 'ig_off') return 'AI ของ BURIN ยังวาดภาพแบบนี้ไม่ได้ ใช้รูปวาดเดิม หรือเชื่อมต่อบัญชี OpenAI Gemini หรือ OpenRouter ของคุณเองที่เมนู หัวข้อผู้ช่วย AI';
  if (c === 'ig_empty') return 'ตัวสร้างภาพไม่ได้ส่งภาพกลับมา ลองอีกครั้ง';
  if (c === 'bad_model') return 'บัญชี AI นี้ไม่มีโมเดลสร้างภาพ ใช้รูปวาดเดิมได้';
  return aiErr(e);
}

/* the offer: one plain button. Who pays is not said on it: AI เสริม is a monthly budget already paid, and a key of one's own
   is told the price once per provider on this device (tp-igseen), and again only when the model costs much more than usual */
const IG_LABEL = 'ทำเป็นภาพเหมือนจริง', IG_DEAR = 5;
function igOfferHtml() {
  return '<div class="igoffer"><button class="btn solid" type="button" data-ig="go">' + IG_LABEL + '</button><span class="igmeta"></span></div>';
}
function igStyle() {
  if (document.getElementById('igStyle')) return;
  const s = document.createElement('style'); s.id = 'igStyle';
  s.textContent = '.igoffer { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; }\n'
    + '.igoffer .igmeta { font-size: 13px; color: var(--muted); line-height: 1.45; flex: 1 1 200px; }\n.igoffer .igmeta:empty { display: none; }\n'
    + '.igpin { background: var(--surface); color: var(--fg); border: 1px solid var(--line); border-radius: 14px; box-shadow: var(--shadow); padding: 6px; width: max-content; max-width: min(380px, calc(86 * var(--vw, 1vw))); font-family: var(--ui); font-size: 14px; line-height: 1.45; display: flex; align-items: center; gap: 4px; pointer-events: auto; }\n'
    + '.igpin .igoffer { flex: 1; }\n'
    + '.igpin .igx { border: 0; background: none; color: var(--muted); width: 40px; height: 40px; flex: none; align-self: flex-start; border-radius: 10px; display: flex; align-items: center; justify-content: center; padding: 0; cursor: pointer; }\n'
    + '.igpin .btn, .igoffer .btn { min-height: 44px; }\n.igpin .igw, .igoffer .igw { white-space: nowrap; }';
  document.head.appendChild(s);
}
/* Thai lines break only at the spaces */
function igPh(el, t) { el.textContent = ''; String(t).split(' ').forEach((w, i) => { if (i) el.appendChild(document.createTextNode(' ')); const s = document.createElement('span'); s.className = 'igw'; s.textContent = w; el.appendChild(s); }); }
function igSeen() { try { return JSON.parse(store_ls.get('tp-igseen') || '{}') || {}; } catch (e) { return {}; } }
function igFill(el, run) {
  const src = igSource(), go = el.querySelector('[data-ig="go"]'), meta = el.querySelector('.igmeta');
  if (!src) { el.remove(); return; }
  const model = igModel(src).catch(() => IG_DEF[src.vendor] || '');
  go.onclick = async () => {
    if (src.kind === 'burin') { run(src, await model); return; }
    go.disabled = true;
    const m = await model; if (!el.isConnected) return;
    const b = igPrice(src, m), seen = igSeen(), dear = b > IG_DEAR;
    if (seen[src.vendor] && !dear) { run(src, m); return; }
    const who = src.vendor === 'openrouter' ? 'หักจากเครดิตในบัญชี OpenRouter ของคุณ' : 'คิดเงินกับบัญชี ' + src.name + ' ของคุณ';
    igPh(meta, (dear ? 'โมเดลที่ตั้งไว้แพงกว่าปกติ ' : '') + 'ภาพละประมาณ ' + igBaht(b) + ' บาท ' + who + (dear ? '' : ' บอกครั้งเดียว'));
    go.textContent = 'ตกลง ทำเลย'; go.disabled = false; go.dataset.ig = 'ok';
    go.onclick = () => { if (!dear) { seen[src.vendor] = 1; store_ls.set('tp-igseen', JSON.stringify(seen)); } run(src, m); };
  };
}
/* in the card of "วาดใหม่": under the new drawing */
function igCardOffer(card, plan) {
  if (!card || !card.isConnected || !igSource()) return;
  igStyle();
  const d = document.createElement('div'); d.style.marginTop = '8px';
  const t = document.createElement('div'); t.innerHTML = igOfferHtml(); d.appendChild(t);
  const row = card.querySelector('.row'); if (row) row.after(d); else card.appendChild(d);
  igFill(t.firstChild, (src, model) => { d.remove(); igRun(plan, src, model, plan.box); });
}
/* right by a figure just made by "สร้างรูป": goes by itself after a while, when tapped away or when the page changes */
function igPinOffer(plan) {
  const it = (S.page.items || []).find((x) => x.id === plan.replaceId); if (!it || !igSource()) return;
  igStyle();
  const box = [it.x, it.y, it.x + (it.w || 460), it.y + svgH(it.svg, it.w || 460, 0.82)];
  const el = document.createElement('div'); el.className = 'igpin';
  el.innerHTML = igOfferHtml() + '<button class="igx" type="button" aria-label="ปิด"><svg viewBox="0 0 22 22" width="18" height="18" aria-hidden="true"><path d="M6 6l10 10M16 6L6 16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>';
  const pin = pageWaitPin(box, el); if (!pin) return;
  pin.el.classList.add('igat');
  const end = () => { clearTimeout(t); pin.end(); }, t = setTimeout(end, 45000);
  el.querySelector('.igx').onclick = end;
  for (const ev of ['pointerdown', 'pointerup']) el.addEventListener(ev, (e) => e.stopPropagation());
  igFill(el.querySelector('.igoffer'), (src, model) => { end(); igRun(plan, src, model, box); });
}

