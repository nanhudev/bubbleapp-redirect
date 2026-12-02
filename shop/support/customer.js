'use strict';

const storageKey = 'bubbleapp-support-v1';
const welcome = [{ id:'welcome',role:'assistant',text:'你好，我是 BubbleApp 自动客服。你可以问我如何提交凭证、查单或申请质保。' }];
const handoffButtons = [...document.querySelectorAll('[data-handoff]')];
let session;
let busy = false;
let pending;
let chat;

function newSession() {
  session = { id:randomHex(16), ticket:randomHex(28) };
  try { localStorage.setItem(storageKey, JSON.stringify(session)); } catch {}
}

try { session = JSON.parse(localStorage.getItem(storageKey)); } catch {}
if (!/^[a-f0-9]{32}$/.test(session?.id || '') || !/^[a-f0-9]{56}$/.test(session?.ticket || '')) newSession();

function display(next) {
  if (next && chat && next.updatedAt < chat.updatedAt) return;
  chat = next;
  renderChat(chat, welcome);
  const closed = chat?.status === 'closed';
  byId('new-chat').hidden = !closed;
  byId('message').disabled = closed;
  byId('send').disabled = closed || busy;
  document.querySelectorAll('[data-quick]').forEach(button => { button.disabled = closed || busy; });
  handoffButtons.forEach(button => {
    button.disabled = busy || Boolean(chat && chat.status !== 'assistant');
    button.textContent = chat?.status === 'waiting' ? '等待人工' : chat?.status === 'staff' ? '人工已接手' : '转人工';
  });
}

async function refresh() {
  if (busy) return;
  const current = session;
  try {
    const result = await callSupport({ action:'read', ...current });
    if (current === session && !busy && (result.chat || !chat)) {
      byId('error').textContent = '';
      display(result.chat);
    }
  } catch (error) {
    if (!chat && !busy) byId('error').textContent = error.message || '暂时连不上客服，请稍后再试。';
  }
}

async function submit(action, text = '') {
  if (busy || chat?.status === 'closed') return;
  if (!pending || pending.action !== action || pending.text !== text) pending = { action,text,messageId:randomHex(16) };
  busy = true;
  display(chat);
  byId('error').textContent = '';
  try {
    const result = await callSupport({ ...pending, ...session });
    pending = undefined;
    if (byId('message').value.trim() === text) byId('message').value = '';
    display(result.chat);
    byId('messages').scrollTop = byId('messages').scrollHeight;
  } catch (error) {
    byId('error').textContent = error.name === 'TimeoutError' ? '连接超时。请再次发送，系统会核对是否重复。' : error.message;
    if (action === 'send' && !byId('message').value) byId('message').value = text;
  } finally {
    busy = false;
    display(chat);
  }
}

byId('compose').addEventListener('submit', event => {
  event.preventDefault();
  const text = byId('message').value.trim();
  if (text) submit('send', text);
});
document.querySelectorAll('[data-quick]').forEach(button => button.addEventListener('click', () => submit('send', button.dataset.quick)));
handoffButtons.forEach(button => button.addEventListener('click', () => submit('request')));
byId('new-chat').addEventListener('click', () => {
  newSession();
  pending = undefined;
  byId('error').textContent = '';
  display(null);
  byId('message').focus();
});
display(null);
refresh();
setInterval(() => { if (!document.hidden) refresh(); }, 7000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
