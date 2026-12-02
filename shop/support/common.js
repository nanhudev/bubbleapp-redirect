'use strict';

const supportApi = 'https://www.bubbleapp.cn/shop/api/support';
const states = { assistant:'自动客服', waiting:'等待人工接手', staff:'人工客服已接手', closed:'会话已结束' };
const roles = {customer:'访客',assistant:'自动客服',staff:'人工客服'};
const byId = id => document.getElementById(id);
const randomHex = length => Array.from(crypto.getRandomValues(new Uint8Array(length)), byte => byte.toString(16).padStart(2, '0')).join('');
const el = (tag, text, className) => {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
};

async function callSupport(data) {
  const response = await fetch(supportApi, {
    method:'POST',
    headers:{ 'Content-Type':'text/plain;charset=UTF-8' },
    body:JSON.stringify(data),
    credentials:'omit',
    cache:'no-store',
    signal:AbortSignal.timeout(11000)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || '暂时无法连接客服，请稍后再试。');
    error.status = response.status;
    throw error;
  }
  return result;
}

function renderChat(chat, welcome) {
  const status = chat?.status || 'assistant';
  byId('status').textContent = states[status];
  byId('status').dataset.state = status;
  const log = byId('messages');
  const messages = chat?.messages?.length ? chat.messages : welcome;
  const stamp = messages.map(message => message.id).join(',');
  if (log.dataset.stamp === stamp) return;
  const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 50;
  log.dataset.stamp = stamp;
  log.replaceChildren(...messages.map(message => {
    const item = el('li', '', 'message ' + message.role);
    if (roles[message.role]) item.append(el('small', roles[message.role]));
    item.append(el('p', message.text, 'bubble'));
    return item;
  }));
  if (atEnd) log.scrollTop = log.scrollHeight;
}
