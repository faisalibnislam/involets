/* The popup's behaviour. Separate file because the manifest's content security
   policy forbids inline script in an extension page. */

const SITE = 'https://involets.vercel.app';
const main = document.getElementById('main');

function ask(msg) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(msg, (reply) => {
      if (chrome.runtime.lastError) return resolve(null);
      resolve(reply);
    });
  });
}

function clock(mins) {
  const m = Math.max(0, mins || 0);
  return m < 60 ? m + 'm' : Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm';
}

function el(tag, props, ...kids) {
  const n = Object.assign(document.createElement(tag), props || {});
  kids.flat().forEach((k) => k && n.append(k));
  return n;
}

function awayMinutes(since) {
  return Math.max(0, Math.round((Date.now() - since) / 60000));
}

async function render() {
  const s = await ask({ type: 'state' });

  if (!s) {
    main.replaceChildren(el('p', { textContent: 'The extension is not responding. Reload it from chrome://extensions.' }));
    return;
  }

  /* Never connected — the only thing worth showing is how to. */
  if (!s.connected) {
    const go = el('button', { className: 'action', textContent: 'Connect to Involets' });
    go.addEventListener('click', () => {
      chrome.tabs.create({ url: SITE + '/connect?ext=' + chrome.runtime.id });
      window.close();
    });
    main.replaceChildren(
      el('p', { textContent: 'Sign in on your desk once, and the timer lives here.' }),
      go,
    );
    return;
  }

  const kids = [];

  /* The away question comes first: it is about time already on the clock, and
     answering it changes what every figure below means. */
  if (s.awaySince && s.entry) {
    const mins = awayMinutes(s.awaySince);
    const box = el('div', { className: 'away' });
    box.append(el('p', {
      textContent: 'You were away for about ' + clock(mins) + (s.awayKind === 'locked' ? ' with the machine locked.' : '.')
        + ' The timer kept running. What were those minutes?',
    }));
    const keep = el('button', { className: 'action secondary', textContent: 'Keep them' });
    const trim = el('button', { className: 'action', textContent: 'Trim them' });
    keep.addEventListener('click', async () => { await ask({ type: 'clearAway' }); render(); });
    trim.addEventListener('click', async () => {
      await ask({ type: 'trim', body: { until: new Date(s.awaySince).toISOString() } });
      render();
    });
    box.append(el('div', { className: 'row' }, keep, trim));
    kids.push(box);
  }

  if (s.entry) {
    kids.push(
      el('div', { className: 'figure', textContent: clock(s.minutes) }),
      el('div', { className: 'what', textContent: s.entry.description || 'Untitled' }),
      el('div', { className: 'where', textContent: s.entry.project ? 'on ' + s.entry.project : 'no project' }),
    );
    const stop = el('button', { className: 'action', textContent: 'Stop the timer' });
    stop.addEventListener('click', async () => { stop.disabled = true; await ask({ type: 'stop' }); render(); });
    kids.push(stop);
  } else {
    const what = el('input', { type: 'text', placeholder: 'What are you working on?', id: 'what' });
    const start = el('button', { className: 'action', textContent: 'Start the timer' });
    const go = async () => {
      start.disabled = true;
      await ask({ type: 'start', body: { description: what.value.trim() } });
      render();
    };
    start.addEventListener('click', go);
    what.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    kids.push(el('p', { textContent: 'Nothing on the clock.' }), what, start);
  }

  main.replaceChildren(...kids);
}

document.getElementById('open').href = SITE;
render();

/* One minute is the resolution the product shows, so one minute is how often
   an open popup redraws. */
setInterval(render, 60000);
