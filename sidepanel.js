const port = chrome.runtime.connect({ name: 'sidepanel' });

const statusEl    = document.getElementById('status');
const countEl     = document.getElementById('count');
const btnOpen     = document.getElementById('btn-open');
const btnStart    = document.getElementById('btn-start');
const btnStop     = document.getElementById('btn-stop');
const btnExport   = document.getElementById('btn-export');

let pollTimer  = null;
let scrapedData = null; // { contacts, groups, channels }

function setStatus(text) { statusEl.textContent = text; }

function showOpen() {
  btnOpen.classList.remove('hidden');
  btnStart.classList.add('hidden');
  btnStop.classList.add('hidden');
  btnExport.classList.add('hidden');
  countEl.classList.add('hidden');
}

function showStart() {
  btnStart.classList.remove('hidden');
  btnOpen.classList.add('hidden');
  btnStop.classList.add('hidden');
  btnExport.classList.add('hidden');
  countEl.classList.add('hidden');
}

function showScraping() {
  btnStop.classList.remove('hidden');
  countEl.classList.remove('hidden');
  btnStart.classList.add('hidden');
  btnOpen.classList.add('hidden');
  btnExport.classList.add('hidden');
}

function showDone(total) {
  countEl.textContent = `${total} chats scraped`;
  countEl.classList.remove('hidden');
  btnExport.classList.remove('hidden');
  btnStart.classList.remove('hidden');
  btnStop.classList.add('hidden');
  btnOpen.classList.add('hidden');
}

function hideButtons() {
  btnOpen.classList.add('hidden');
  btnStart.classList.add('hidden');
  btnStop.classList.add('hidden');
  btnExport.classList.add('hidden');
  countEl.classList.add('hidden');
}

function exportToExcel(data) {
  const wb = XLSX.utils.book_new();

  const contactRows = data.contacts.map(c => ({
    Name:           c.name,
    'Telegram ID':  c.telegram_id,
    Bio:            c.bio,
    Socials:        c.socials,
    'Common Groups': c.common_groups.join(', '),
  }));

  const groupRows = data.groups.map(g => ({
    Name:          g.name,
    'Joining Link': g.joining_link,
    Members:       g.members,
    Description:   g.description,
  }));

  const channelRows = data.channels.map(c => ({
    Name:           c.name,
    Subscribers:    c.subscriber,
    'Joining Link': c.joining_link,
    Description:    c.description,
  }));

  // Always create all three sheets even if empty
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(contactRows), 'Contacts');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(groupRows),   'Groups');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(channelRows), 'Channels');

  XLSX.writeFile(wb, 'telegram_export.xlsx');
}

async function checkStatus() {
  const tabs = await chrome.tabs.query({ url: 'https://web.telegram.org/k/*' });

  if (!tabs.length) {
    setStatus('Telegram is not open.');
    showOpen();
    return 'not-open';
  }

  let loginState;
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tabs[0].id },
      func: () => {
        if (document.querySelector('#main-columns')) return 'logged-in';
        if (document.querySelector('#auth-pages'))   return 'not-logged-in';
        return 'loading';
      }
    });
    loginState = results[0].result;
  } catch {
    setStatus('Cannot access Telegram tab.');
    hideButtons();
    return 'error';
  }

  if (loginState === 'loading') {
    setStatus('Telegram is loading…');
    hideButtons();
    return 'loading';
  }

  if (loginState === 'not-logged-in') {
    setStatus('Please log in to Telegram.');
    hideButtons();
    return 'not-logged-in';
  }

  setStatus('');
  showStart();
  return 'ready';
}

async function poll() {
  const state = await checkStatus();
  if (state !== 'ready') pollTimer = setTimeout(poll, 2000);
}

port.onMessage.addListener((msg) => {
  if (msg.type === 'PROGRESS') {
    countEl.textContent = `Scraped: ${msg.count}`;
  }
  if (msg.type === 'DONE') {
    scrapedData = msg.data;
    const total = scrapedData.contacts.length + scrapedData.groups.length + scrapedData.channels.length;
    setStatus('');
    showDone(total);
  }
});

btnOpen.addEventListener('click', () => {
  chrome.tabs.create({ url: 'https://web.telegram.org/k/' });
  setStatus('Opening Telegram…');
  hideButtons();
  clearTimeout(pollTimer);
  pollTimer = setTimeout(poll, 2000);
});

btnStart.addEventListener('click', () => {
  clearTimeout(pollTimer);
  scrapedData = null;
  setStatus('Scraping…');
  countEl.textContent = 'Scraped: 0';
  showScraping();
  port.postMessage({ type: 'START' });
});

btnStop.addEventListener('click', () => {
  port.postMessage({ type: 'STOP' });
});

btnExport.addEventListener('click', () => {
  if (scrapedData) exportToExcel(scrapedData);
});

poll();
