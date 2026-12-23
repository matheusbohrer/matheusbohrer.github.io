{
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (s) => document.querySelector(s);

  /* a change moving through the process: it goes back from review once, then ships */
  const work = $('#work'), token = work.querySelector('.token'), steps = [...work.querySelectorAll('li')];
  const X = [100, 350, 600, 850, 1100], ROUTE = [0, 1, 2, -1, 2, 3, 4];
  const loop = work.querySelector('.loop'), arc = loop.getTotalLength();
  let leg = 0, since = 0, going = false;
  const place = (x, y) => { token.setAttribute('cx', x); token.setAttribute('cy', y); };
  const light = (i) => steps.forEach((s, n) => s.classList.toggle('now', n === i));
  const HOLD = 2300, MOVE = 900;
  const move = (now) => {
    if (!going) return;
    since ||= now;
    const t = now - since, from = ROUTE[leg], to = ROUTE[leg + 1];
    const at = from === -1 ? 1 : from;
    if (t < HOLD) light(at);
    else {
      const k = Math.min(1, (t - HOLD) / MOVE), e = k * k * (3 - 2 * k);
      if (to === undefined) { leg = 0; since = now; place(X[0], 128); }
      else {
        if (to === -1) { const p = loop.getPointAtLength(e * arc); place(p.x, p.y); }
        else place(X[at] + (X[to] - X[at]) * e, 128);
        if (k === 1) { leg++; since = now; }
      }
    }
    requestAnimationFrame(move);
  };
  const watch = new IntersectionObserver(([e]) => {
    const on = e.isIntersecting && !still.matches;
    work.classList.toggle('live', on);
    if (on && !going) { going = true; since = 0; requestAnimationFrame(move); }
    if (!on) going = false;
  }, { threshold: .25 });
  watch.observe(work);

  /* the repair dial: same numbers and rules as the game, before and after the fix */
  const dial = $('#dial'), needle = $('#needle'), press = dial.querySelector('button');
  const SWEEP = 1.15, ZONE = 200, GREAT = ZONE + 16, GOOD = ZONE + 72;
  const deg = (seconds) => seconds / SWEEP * 360;
  const RULE = {
    old: { great: [ZONE - deg(.05), GREAT + deg(.045)], good: [ZONE - deg(.05), GOOD + deg(.05)] },
    new: { great: [ZONE - 3, GREAT + 6], good: [ZONE - 8, GOOD + 8] },
  };
  let at = ZONE - 12, turning = false, began = 0;
  const point = (d, r) => `${170 + r * Math.sin(d * Math.PI / 180)} ${170 - r * Math.cos(d * Math.PI / 180)}`;
  const within = ([a, b]) => at >= a && at <= b;
  const judge = () => {
    const rule = RULE[dial.querySelector('input:checked').value], [a, b] = rule.great;
    $('#counts').setAttribute('d', `M${point(a, 143)}A143 143 0 0 1 ${point(b, 143)}`);
    if (turning) return;
    const off = at < ZONE ? `${Math.max(1, Math.round(ZONE - at))} degrees before the mark` : at <= GREAT ? 'on the mark' : `${Math.max(1, Math.round(at - GREAT))} degrees after the mark`;
    dial.querySelector('strong').textContent = within(rule.great) ? 'PERFECT' : within(rule.good) ? 'GOOD' : 'MISS';
    dial.querySelector('.verdict span').textContent = `Pressed ${off}`;
  };
  const turnNeedle = () => { needle.style.transform = `rotate(${at}deg)`; };
  const turn = (now) => {
    if (!turning) return;
    began ||= now;
    at = deg((now - began) / 1000) % 360;
    turnNeedle();
    requestAnimationFrame(turn);
  };
  press.addEventListener('click', () => {
    turning = !turning;
    if (turning) {
      began = 0;
      dial.querySelector('strong').textContent = '…';
      dial.querySelector('.verdict span').textContent = 'Press when the needle meets the light mark';
      requestAnimationFrame(turn);
    } else judge();
    press.textContent = turning ? 'Press' : 'Try again';
  });
  dial.addEventListener('change', judge);
  judge();

  /* the route from Brazil draws itself once */
  const route = $('#route');
  if (!still.matches) new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting) return;
    o.disconnect();
    route.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 2200, easing: 'ease-in-out' });
  }, { threshold: .5 }).observe(route.ownerSVGElement);

  /* the boards: topics and light behaviour copied from the firmware */
  const TOPIC = { S1: 'FerroviaX/S1/led', S2: 'FerroviaX/S2/led', S3: 'FerroviaX/S3/led', TREM: 'FerroviaX/TREM/ponteH' };
  const form = $('#mqtt'), log = $('#log'), packet = $('#packet'), timers = {};
  const lamp = (id, on) => $('#b-' + id).classList.toggle('lit', on);
  const arrive = (id, msg) => {
    const flash = () => { lamp(id, true); clearTimeout(timers[id]); timers[id] = setTimeout(() => lamp(id, false), 1000); };
    if (id === 'S1') { flash(); return 'Station 1 lights its LED for one second, without stopping its main loop.'; }
    if (id === 'TREM') { flash(); return 'The train lights its LED for one second.'; }
    if (id === 'S2') { const on = !$('#b-S2').classList.contains('lit'); lamp('S2', on); return `Station 2 flips its LED ${on ? 'on' : 'off'}, whatever the message says.`; }
    if (msg === 'ON' || msg === 'OFF') { lamp('S3', msg === 'ON'); return `Station 3 turns its light ${msg.toLowerCase()}.`; }
    return 'Station 3 ignores it. It only answers to ON and OFF.';
  };
  let sending = 0;
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const id = form.elements.to.value, msg = form.elements.msg.value.trim() || 'ON', wire = $('#w-' + id), n = ++sending;
    log.textContent = `publish ${TOPIC[id]}\nmessage ${msg}`;
    document.querySelectorAll('.wire .on').forEach((w) => w.classList.remove('on'));
    wire.classList.add('on');
    const length = wire.getTotalLength(), time = still.matches ? 1 : 750;
    let start;
    const go = (now) => {
      if (n !== sending) return;
      start ??= now;
      const k = Math.min(1, (now - start) / time), p = wire.getPointAtLength(k * length);
      packet.setAttribute('cx', p.x);
      packet.setAttribute('cy', p.y);
      if (k < 1) return requestAnimationFrame(go);
      packet.setAttribute('cx', -20);
      wire.classList.remove('on');
      log.textContent += `\n\n${arrive(id, msg)}`;
    };
    requestAnimationFrame(go);
  });
}
