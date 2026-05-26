const DELAY_MS = 1000;

let scraping = false;
let contacts = [];
let groups   = [];
let channels = [];
const seen   = new Set();

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function waitFor(selector, timeout = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const el = document.querySelector(selector);
    if (el) return el;
    await sleep(200);
  }
  return null;
}

function getScrollContainer() {
  const chatlist = document.querySelector('.chatlist.virtual-chatlist');
  if (!chatlist) return null;
  let el = chatlist.parentElement;
  while (el && el !== document.body) {
    const ov = window.getComputedStyle(el).overflowY;
    if (ov === 'auto' || ov === 'scroll') return el;
    el = el.parentElement;
  }
  return chatlist;
}

function parseSocials(text) {
  const matches = text.match(/https?:\/\/\S+|t\.me\/\S+/g) || [];
  return matches.join(', ');
}

function pressEscape() {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true, cancelable: true }));
}

function simulateClick(el) {
  console.log("simulating click")
  const options = { bubbles: true, cancelable: true, view: window };
  el.dispatchEvent(new MouseEvent('mousedown', options));
  el.dispatchEvent(new MouseEvent('mouseup', options));
  el.dispatchEvent(new MouseEvent('click', options));
}

async function processItem(a, name) {
  console.log("=======processItem==========")

  // Find the <a> element fresh, scroll into view and fire full click sequence
  simulateClick(a);
  await sleep(1000);

  const sidebarTitleEl = document.querySelector('.sidebar-header__title');
  const sidebarTitle   = sidebarTitleEl ? sidebarTitleEl.textContent.trim() : '';
  const isForum        = sidebarTitle.slice(0, 5).toLowerCase() === name.slice(0, 5).toLowerCase();

  console.log(`sidebarTitle="${sidebarTitle}" name="${name}" isForum=${isForum}`);

  if (isForum) {
    console.log("=======forum group==========")
    const subtitleEl = document.querySelector('.sidebar-header__subtitle');
    const members = subtitleEl ? subtitleEl.textContent.trim() : '';
    console.log('forum members:', members);

    groups.push({ name, joining_link: '', members, description: '' });

    const closeBtn = document.querySelector('button.btn-icon.sidebar-close-button');
    if (closeBtn) { closeBtn.click(); await sleep(300); }
    return;
  }

  const bottom = document.querySelector('.chat-info .content .bottom');
  if (!bottom) return;

  const bottomText  = bottom.textContent.trim();
  console.log(bottomText);
  const bottomLower = bottomText.toLowerCase();

  const isGroup   = bottomLower.includes('members');
  const isChannel = bottomLower.includes('subscribers');
  console.log("====clicking bottom=====")

  bottom.click();
  const profile = await waitFor('.profile-content');
  if (!profile) return;

  if (isGroup || isChannel) {
    console.log("=======group==========")

    let joining_link = '';
    let description  = '';

    for (const row of profile.querySelectorAll('.row-title')) {
      const text = row.textContent.trim();
      if (!text) continue;
      if (text.includes('t.me')) {
        joining_link = text;
        console.log(joining_link);
      } else if (!description) {
        description = text;
        console.log(description);
      }
    }

    if (isChannel) {
      channels.push({ name, subscriber: bottomText, joining_link, description });
    } else {
      groups.push({ name, joining_link, members: bottomText, description });
    }
    console.log("====processed group======")

  } else {
    console.log("=======contact==========")

    let telegram_id = '';
    let bio         = '';
    let socials     = '';

    for (const div of profile.querySelectorAll('.sidebar-left-section-content > div')) {
      console.log("=======contact==========")

      const text = div.textContent.trim();
      if (!text) continue;
      if (text.startsWith('@') || /^\+\d/.test(text)) {
        if (!telegram_id) telegram_id = text;
      } else {
        bio     = text;
        console.log(bio);
        socials = parseSocials(text);
      }
    }

    contacts.push({ name, telegram_id, bio, socials, common_groups: [] });
    console.log("====processed contacts======")
  }

  pressEscape(); await sleep(500);
  pressEscape(); await sleep(500);
}

async function scrape() {
  scraping = true;
  contacts = [];
  groups   = [];
  channels = [];
  seen.clear();

  const scrollEl = getScrollContainer();

  while (scraping) {
    const chatlist = document.querySelector('.chatlist.virtual-chatlist');
    if (!chatlist) break;
    console.log("=======in while loop==========")

    // Snapshot href+name as plain strings before any navigation touches the DOM
    const batch = [];
    for (const a of chatlist.querySelectorAll('a')) {
      if (a.closest('[class*="archive"]')) continue;
      const titleEl = a.querySelector('.row-row.row-title-row.dialog-title');
      if (!titleEl) continue;
      const name = (titleEl.firstElementChild ?? titleEl).textContent.trim();

      console.log(name);
      if (name && !seen.has(name)) batch.push({ a, name });
    }

    for (const { a, name } of batch) {
      console.log("=======in for loop==========", name)

      if (!scraping) break;
      seen.add(name);

      try {
        await processItem(a, name);
      } catch (e) {
        console.error(`Skipped "${name}":`, e);
      }
      await sleep(300); // cooldown between items

      chrome.runtime.sendMessage({
        type: 'PROGRESS',
        count: contacts.length + groups.length + channels.length,
      });
    }

    if (!scraping || !scrollEl) break;

    const prevTop = scrollEl.scrollTop;
    scrollEl.scrollBy(0, 400);
    await sleep(600);
    if (scrollEl.scrollTop === prevTop) break; // reached the bottom
  }

  chrome.runtime.sendMessage({ type: 'DONE', data: { contacts, groups, channels } });
  scraping = false;
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'START' && !scraping) scrape();
  if (msg.type === 'STOP') scraping = false;
});
