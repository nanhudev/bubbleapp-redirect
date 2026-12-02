'use strict';

const storageKey = 'bubbleapp-support-staff-v1';
const selection = /^#[a-f0-9]{32}$/.test(location.hash) ? location.hash.slice(1) : null;
const empty = [{ id:'choose',role:'system',text:'请选择一条会话。' }];
let key = '';
let selected = selection;
let chat = null;
let busy = false;
let pollInFlight = false;
let pending;

try { key = sessionStorage.getItem(storageKey) || ''; } catch {}

function syncChat(next) {
  if (next && chat?.id === next.id && next.updatedAt < chat.updatedAt) return;
  chat = next;
  renderChat(chat, empty);
  byId('status').hidden = !chat;
  byId('take').hidden = chat?.status !== 'waiting';
  byId('close').hidden = chat?.status !== 'staff';
  byId('take').disabled = busy;
  byId('close').disabled = busy;
  byId('message').disabled = busy || chat?.status !== 'staff';
  byId('send').disabled = byId('message').disabled;
}

function renderQueue(chats) {
  const order = list => list.sort((a,b) => b.updatedAt - a.updatedAt);
  const waiting = order(chats.filter(item => item.status === 'waiting'));
  const active = order(chats.filter(item => item.status === 'staff'));
  const label = waiting.length + ' 条待接手 · ' + active.length + ' 条处理中';
  if (byId('queue-label').textContent !== label) byId('queue-label').textContent = label;
  document.title = (waiting.length ? '(' + waiting.length + ') ' : '') + '客服工作台 · BubbleApp';
  const container = byId('queue');
  const items = [...waiting,...active];
  container.replaceChildren(...items.map(item => {
    const button = el('button', states[item.status] + ' · ' + item.id.slice(-6), 'ticket');
    button.type = 'button';
    button.dataset.id = item.id;
    button.setAttribute('aria-pressed', String(selected === item.id));
    button.append(el('time', new Date(item.updatedAt).toLocaleString('zh-CN')));
    return button;
  }));
}

function logout() {
  key = '';
  chat = null;
  pending = null;
  try { sessionStorage.removeItem(storageKey); } catch {}
  byId('message').value = '';
  byId('key').value = '';
  byId('login-pane').hidden = false;
  byId('workspace').hidden = true;
  byId('logout').hidden = true;
  byId('queue').replaceChildren();
  syncChat(null);
}

async function readSelected(id, token) {
  if (!id) return;
  const result = await callSupport({ action:'staff-read',id,key:token });
  if (token === key && id === selected && !busy) syncChat(result.chat);
}

async function refresh() {
  if (!key || busy || pollInFlight) return;
  const token = key;
  const id = selected;
  pollInFlight = true;
  try {
    const result = await callSupport({ action:'list',key:token });
    if (key !== token) return;
    renderQueue(result.chats);
    await readSelected(id, token);
  } catch (error) {
    if (key !== token) return;
    if (error.status === 401) {
      logout();
      byId('login-error').textContent = error.message;
    } else byId('error').textContent = error.message || '暂时无法更新会话。';
  } finally { pollInFlight = false; }
}

async function login(token) {
  const result = await callSupport({ action:'list',key:token });
  key = token;
  try { sessionStorage.setItem(storageKey, key); } catch {}
  byId('login-error').textContent = '';
  byId('login-pane').hidden = true;
  byId('workspace').hidden = false;
  byId('logout').hidden = false;
  renderQueue(result.chats);
  try { await readSelected(selected, key); }
  catch (error) { byId('error').textContent = error.message; }
}

async function write(action, text = '') {
  if (busy || !selected) return;
  const id = selected;
  const token = key;
  if (!pending || pending.action !== action || pending.text !== text || pending.id !== id) {
    pending = { action,text,id,messageId:randomHex(16) };
  }
  busy = true;
  syncChat(chat);
  byId('error').textContent = '';
  try {
    const result = await callSupport({ ...pending,key:token });
    if (token !== key || id !== selected) return;
    pending = undefined;
    if (action === 'reply') byId('message').value = '';
    syncChat(result.chat);
    byId('messages').scrollTop = byId('messages').scrollHeight;
  } catch (error) {
    if (key === token && id === selected) byId('error').textContent = error.message || '操作失败，请重试。';
  } finally {
    busy = false;
    syncChat(chat);
    refresh();
  }
}

byId('login').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button');
  button.disabled = true;
  try { await login(byId('key').value.trim()); }
  catch (error) { byId('login-error').textContent = error.message || '暂时无法打开工作台。'; }
  finally { button.disabled = false; }
});
byId('queue').addEventListener('click', async event => {
  const button = event.target.closest('button[data-id]');
  if (!button || busy) return;
  selected = button.dataset.id;
  history.replaceState(null, '', '#' + selected);
  byId('queue').querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  byId('message').value = '';
  byId('error').textContent = '';
  syncChat(null);
  try { await readSelected(selected, key); }
  catch (error) { byId('error').textContent = error.message; }
});
byId('logout').addEventListener('click', logout);
byId('take').addEventListener('click', () => write('take'));
byId('close').addEventListener('click', () => write('close'));
byId('compose').addEventListener('submit', event => {
  event.preventDefault();
  const text = byId('message').value.trim();
  if (text) write('reply', text);
});
syncChat(null);
if (key) login(key).catch(error => { logout(); byId('login-error').textContent = error.message; });
setInterval(() => { if (!document.hidden) refresh(); }, 6000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
