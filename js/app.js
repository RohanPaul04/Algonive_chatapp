// js/app.js
'use strict';

/* ═══════════════════════════════════════════════════════════
   STATE
═══════════════════════════════════════════════════════════ */
const state = {
  user:         null,
  rooms:        [],
  activeRoom:   null,
  messages:     {},   // roomId -> []
  lastMsgId:    {},   // roomId -> lastId
  pollTimer:    null,
  typingTimer:  null,
  isTyping:     false,
  onlineUsers:  [],
};

/* ═══════════════════════════════════════════════════════════
   DOM REFS
═══════════════════════════════════════════════════════════ */
const dom = {
  authScreen:    document.getElementById('auth-screen'),
  app:           document.getElementById('app'),
  sidebar:       document.getElementById('sidebar'),
  sidebarOverlay:document.getElementById('sidebar-overlay'),
  roomsList:     document.getElementById('rooms-list'),
  messagesContainer: document.getElementById('messages-container'),
  msgInput:      document.getElementById('msg-input'),
  btnSend:       document.getElementById('btn-send'),
  btnLogout:     document.getElementById('btn-logout'),
  btnMenu:       document.getElementById('btn-menu'),
  btnNewRoom:    document.getElementById('btn-new-room'),
  typingBar:     document.getElementById('typing-bar'),
  roomTitleBar:  document.getElementById('room-title-bar'),
  roomMeta:      document.getElementById('room-meta'),
  onlineList:    document.getElementById('online-list'),
  toast:         document.getElementById('toast'),
  userAvatar:    document.getElementById('user-avatar'),
  userName:      document.getElementById('user-name'),
  // Auth
  loginTab:      document.getElementById('tab-login'),
  registerTab:   document.getElementById('tab-register'),
  loginForm:     document.getElementById('login-form'),
  registerForm:  document.getElementById('register-form'),
  loginError:    document.getElementById('login-error'),
  registerError: document.getElementById('register-error'),
  // Modal
  modalOverlay:  document.getElementById('modal-overlay'),
  modalRoomName: document.getElementById('modal-room-name'),
  modalRoomDesc: document.getElementById('modal-room-desc'),
  btnModalClose: document.getElementById('btn-modal-close'),
  btnModalCreate:document.getElementById('btn-modal-create'),
};

/* ═══════════════════════════════════════════════════════════
   UTILITIES
═══════════════════════════════════════════════════════════ */
function toast(msg, isError = false) {
  dom.toast.textContent = msg;
  dom.toast.className = 'show' + (isError ? ' error' : '');
  clearTimeout(dom.toast._t);
  dom.toast._t = setTimeout(() => dom.toast.className = '', 3000);
}

async function api(endpoint, method = 'GET', body = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(endpoint, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function initials(name) {
  return name.slice(0, 2).toUpperCase();
}

function avatarEl(user, size = 34) {
  const el = document.createElement('div');
  el.className = 'user-avatar';
  el.textContent = initials(user.username || user.name || '?');
  el.style.background = user.avatar_color || '#5b6af0';
  el.style.width = el.style.height = size + 'px';
  el.style.fontSize = Math.round(size * 0.38) + 'px';
  return el;
}

function formatTime(ts) {
  const d = new Date(ts.replace(' ', 'T') + 'Z');
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDate(ts) {
  const d = new Date(ts.replace(' ', 'T') + 'Z');
  const today = new Date();
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

/* ═══════════════════════════════════════════════════════════
   AUTH
═══════════════════════════════════════════════════════════ */
async function checkAuth() {
  try {
    const data = await api('php/auth.php?action=check');
    if (data.authenticated) showApp(data.user);
  } catch {}
}

function showAuth() {
  dom.authScreen.style.display = 'flex';
  dom.app.classList.remove('visible');
}

function showApp(user) {
  state.user = user;
  dom.authScreen.style.display = 'none';
  dom.app.classList.add('visible');

  dom.userAvatar.textContent = initials(user.username);
  dom.userAvatar.style.background = user.avatar_color;
  dom.userName.textContent = user.username;

  loadRooms();
}

// Auth tabs
dom.loginTab.addEventListener('click', () => {
  dom.loginTab.classList.add('active');
  dom.registerTab.classList.remove('active');
  dom.loginForm.classList.add('active');
  dom.registerForm.classList.remove('active');
  dom.loginError.textContent = '';
});
dom.registerTab.addEventListener('click', () => {
  dom.registerTab.classList.add('active');
  dom.loginTab.classList.remove('active');
  dom.registerForm.classList.add('active');
  dom.loginForm.classList.remove('active');
  dom.registerError.textContent = '';
});

// Login
document.getElementById('btn-login').addEventListener('click', async () => {
  const btn = document.getElementById('btn-login');
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  dom.loginError.textContent = '';
  if (!username || !password) { dom.loginError.textContent = 'Fill in all fields.'; return; }
  btn.disabled = true; btn.textContent = 'Signing in…';
  try {
    const data = await api('php/auth.php?action=login', 'POST', { username, password });
    showApp(data.user);
  } catch (e) {
    dom.loginError.textContent = e.message;
    btn.disabled = false; btn.textContent = 'Sign In';
  }
});

// Register
document.getElementById('btn-register').addEventListener('click', async () => {
  const btn = document.getElementById('btn-register');
  const username = document.getElementById('reg-username').value.trim();
  const email    = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  dom.registerError.textContent = '';
  if (!username || !email || !password) { dom.registerError.textContent = 'Fill in all fields.'; return; }
  btn.disabled = true; btn.textContent = 'Creating account…';
  try {
    const data = await api('php/auth.php?action=register', 'POST', { username, email, password });
    showApp(data.user);
  } catch (e) {
    dom.registerError.textContent = e.message;
    btn.disabled = false; btn.textContent = 'Create Account';
  }
});

// Logout
dom.btnLogout.addEventListener('click', async () => {
  clearInterval(state.pollTimer);
  try { await api('php/auth.php?action=logout', 'POST'); } catch {}
  state.user = null;
  state.activeRoom = null;
  state.messages = {};
  state.lastMsgId = {};
  dom.roomsList.innerHTML = '';
  dom.messagesContainer.innerHTML = '';
  showAuth();
});

// Enter key on input fields
['login-username','login-password'].forEach(id => {
  document.getElementById(id).addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('btn-login').click();
  });
});

/* ═══════════════════════════════════════════════════════════
   ROOMS
═══════════════════════════════════════════════════════════ */
async function loadRooms() {
  try {
    const data = await api('php/rooms.php?action=list');
    state.rooms = data.rooms;
    state.onlineUsers = data.online_users || [];
    renderRooms();
    renderOnlineUsers();
    if (!state.activeRoom && state.rooms.length > 0) {
      selectRoom(state.rooms[0]);
    }
  } catch (e) { toast(e.message, true); }
}

function renderRooms() {
  dom.roomsList.innerHTML = '';
  state.rooms.forEach(room => {
    const el = document.createElement('div');
    el.className = 'room-item' + (state.activeRoom?.id == room.id ? ' active' : '');
    el.dataset.roomId = room.id;

    const badge = room.unread > 0 ? `<span class="room-badge">${room.unread}</span>` : '';
    el.innerHTML = `
      <span class="room-hash">#</span>
      <div class="room-info">
        <div class="room-name">${escHtml(room.name)}</div>
        <div class="room-preview">${room.last_message ? escHtml(room.last_message.slice(0,40)) : 'No messages yet'}</div>
      </div>
      ${badge}
    `;
    el.addEventListener('click', () => {
      selectRoom(room);
      closeSidebar();
    });
    dom.roomsList.appendChild(el);
  });
}

function renderOnlineUsers() {
  dom.onlineList.innerHTML = '';
  if (!state.onlineUsers.length) return;
  state.onlineUsers.forEach(u => {
    const el = document.createElement('div');
    el.className = 'online-user';
    const av = avatarEl(u, 26);
    el.appendChild(av);
    el.innerHTML += `<span class="online-user-name">${escHtml(u.username)}</span><span class="status-dot"></span>`;
    el.insertBefore(av, el.firstChild);
    dom.onlineList.appendChild(el);
  });
}

function selectRoom(room) {
  state.activeRoom = room;
  dom.roomTitleBar.textContent = '#' + room.name;
  dom.roomMeta.textContent = room.description || '';

  // highlight sidebar
  document.querySelectorAll('.room-item').forEach(el => {
    el.classList.toggle('active', el.dataset.roomId == room.id);
  });

  // Clear and load messages
  dom.messagesContainer.innerHTML = '<div class="empty-state"><div class="icon">💬</div><span>Loading messages…</span></div>';
  dom.typingBar.innerHTML = '';

  if (!state.messages[room.id]) state.messages[room.id] = [];
  if (!state.lastMsgId[room.id]) state.lastMsgId[room.id] = 0;

  fetchMessages(room.id, false);
  startPolling(room.id);
}

/* ═══════════════════════════════════════════════════════════
   MESSAGES
═══════════════════════════════════════════════════════════ */
async function fetchMessages(roomId, isPolling = false) {
  try {
    const after = isPolling ? (state.lastMsgId[roomId] || 0) : 0;
    const data = await api(`php/messages.php?action=get&room_id=${roomId}&after=${after}`);

    if (!isPolling) {
      // Initial load
      state.messages[roomId] = data.messages;
      renderAllMessages(roomId);
      scrollToBottom();
    } else if (data.messages.length > 0) {
      // Append new messages
      data.messages.forEach(msg => {
        state.messages[roomId].push(msg);
        appendMessage(msg, roomId);
      });
      // Auto-scroll if near bottom
      const c = dom.messagesContainer;
      if (c.scrollHeight - c.scrollTop - c.clientHeight < 120) scrollToBottom();
    }

    // Update last id
    const msgs = state.messages[roomId];
    if (msgs.length > 0) {
      state.lastMsgId[roomId] = Math.max(...msgs.map(m => m.id));
    }

    // Typing
    renderTyping(data.typing || []);

    // Refresh sidebar room previews occasionally
    if (Math.random() < 0.1) loadRooms();

  } catch {}
}

function startPolling(roomId) {
  clearInterval(state.pollTimer);
  state.pollTimer = setInterval(() => {
    if (state.activeRoom?.id == roomId) fetchMessages(roomId, true);
  }, 1500);
}

function renderAllMessages(roomId) {
  const msgs = state.messages[roomId] || [];
  dom.messagesContainer.innerHTML = '';
  if (!msgs.length) {
    dom.messagesContainer.innerHTML = '<div class="empty-state"><div class="icon">✨</div><span>No messages yet. Say hello!</span></div>';
    return;
  }

  // Group consecutive messages by same author
  const groups = groupMessages(msgs);
  let lastDate = null;

  groups.forEach(group => {
    const msgDate = formatDate(group[0].created_at);
    if (msgDate !== lastDate) {
      const divider = document.createElement('div');
      divider.className = 'date-divider';
      divider.textContent = msgDate;
      dom.messagesContainer.appendChild(divider);
      lastDate = msgDate;
    }
    dom.messagesContainer.appendChild(buildGroupEl(group));
  });
}

function appendMessage(msg, roomId) {
  const msgs = state.messages[roomId];
  const prevMsgs = msgs.slice(0, -1);

  // Remove empty state
  const empty = dom.messagesContainer.querySelector('.empty-state');
  if (empty) empty.remove();

  // Check if we can append to last group
  const lastGroup = dom.messagesContainer.querySelector('.msg-group:last-child');
  const lastInPrev = prevMsgs.length > 0 ? prevMsgs[prevMsgs.length - 1] : null;

  if (lastGroup && lastInPrev && lastInPrev.user_id == msg.user_id) {
    // Same author — add bubble to existing group
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.textContent = msg.message;
    lastGroup.appendChild(bubble);
  } else {
    // New group
    const group = buildGroupEl([msg]);
    dom.messagesContainer.appendChild(group);
  }
}

function groupMessages(msgs) {
  const groups = [];
  let current = [];
  msgs.forEach((msg, i) => {
    if (i === 0 || msg.user_id !== msgs[i-1].user_id) {
      if (current.length) groups.push(current);
      current = [msg];
    } else {
      current.push(msg);
    }
  });
  if (current.length) groups.push(current);
  return groups;
}

function buildGroupEl(group) {
  const isMine = group[0].user_id == state.user.id;
  const el = document.createElement('div');
  el.className = 'msg-group ' + (isMine ? 'mine' : 'theirs');

  // Header
  const header = document.createElement('div');
  header.className = 'msg-header';
  const av = avatarEl({ username: group[0].username, avatar_color: group[0].avatar_color }, 26);
  const name = document.createElement('span');
  name.className = 'msg-username';
  name.textContent = group[0].username;
  const time = document.createElement('span');
  time.className = 'msg-time';
  time.textContent = formatTime(group[0].created_at);
  header.appendChild(av);
  header.appendChild(name);
  header.appendChild(time);
  el.appendChild(header);

  // Bubbles
  group.forEach(msg => {
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.textContent = msg.message;
    el.appendChild(bubble);
  });

  return el;
}

function renderTyping(users) {
  if (!users.length) { dom.typingBar.innerHTML = ''; return; }
  const names = users.join(', ');
  const verb  = users.length === 1 ? 'is' : 'are';
  dom.typingBar.innerHTML = `
    <div class="typing-dots"><span></span><span></span><span></span></div>
    <span>${escHtml(names)} ${verb} typing</span>
  `;
}

function scrollToBottom() {
  dom.messagesContainer.scrollTop = dom.messagesContainer.scrollHeight;
}

/* ═══════════════════════════════════════════════════════════
   SEND MESSAGE
═══════════════════════════════════════════════════════════ */
async function sendMessage() {
  const text = dom.msgInput.value.trim();
  if (!text || !state.activeRoom) return;
  dom.msgInput.value = '';
  autoResizeTextarea();
  sendTyping(false);

  try {
    const data = await api('php/messages.php?action=send', 'POST', {
      room_id: state.activeRoom.id,
      message: text
    });
    state.messages[state.activeRoom.id].push(data.message);
    appendMessage(data.message, state.activeRoom.id);
    state.lastMsgId[state.activeRoom.id] = data.message.id;
    scrollToBottom();
  } catch (e) {
    toast(e.message, true);
    dom.msgInput.value = text;
  }
}

dom.btnSend.addEventListener('click', sendMessage);
dom.msgInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
});

/* ═══════════════════════════════════════════════════════════
   TYPING INDICATOR
═══════════════════════════════════════════════════════════ */
function sendTyping(isTyping) {
  if (!state.activeRoom) return;
  if (state.isTyping === isTyping) return;
  state.isTyping = isTyping;
  fetch('php/typing.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ room_id: state.activeRoom.id, typing: isTyping })
  }).catch(() => {});
}

dom.msgInput.addEventListener('input', () => {
  autoResizeTextarea();
  sendTyping(true);
  clearTimeout(state.typingTimer);
  state.typingTimer = setTimeout(() => sendTyping(false), 3000);
});

function autoResizeTextarea() {
  dom.msgInput.style.height = 'auto';
  dom.msgInput.style.height = Math.min(dom.msgInput.scrollHeight, 140) + 'px';
}

/* ═══════════════════════════════════════════════════════════
   CREATE ROOM (MODAL)
═══════════════════════════════════════════════════════════ */
dom.btnNewRoom.addEventListener('click', () => dom.modalOverlay.classList.add('open'));
dom.btnModalClose.addEventListener('click', closeModal);
dom.modalOverlay.addEventListener('click', e => { if (e.target === dom.modalOverlay) closeModal(); });

function closeModal() {
  dom.modalOverlay.classList.remove('open');
  dom.modalRoomName.value = '';
  dom.modalRoomDesc.value = '';
}

dom.btnModalCreate.addEventListener('click', async () => {
  const name = dom.modalRoomName.value.trim();
  const desc = dom.modalRoomDesc.value.trim();
  if (!name) { toast('Room name is required.', true); return; }
  dom.btnModalCreate.disabled = true;
  try {
    await api('php/rooms.php?action=create', 'POST', { name, description: desc });
    closeModal();
    await loadRooms();
    toast('Room created!');
  } catch (e) {
    toast(e.message, true);
  } finally {
    dom.btnModalCreate.disabled = false;
  }
});

/* ═══════════════════════════════════════════════════════════
   MOBILE SIDEBAR
═══════════════════════════════════════════════════════════ */
dom.btnMenu.addEventListener('click', () => {
  dom.sidebar.classList.add('open');
  dom.sidebarOverlay.classList.add('open');
});
function closeSidebar() {
  dom.sidebar.classList.remove('open');
  dom.sidebarOverlay.classList.remove('open');
}
dom.sidebarOverlay.addEventListener('click', closeSidebar);

/* ═══════════════════════════════════════════════════════════
   HELPERS
═══════════════════════════════════════════════════════════ */
function escHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ═══════════════════════════════════════════════════════════
   HEARTBEAT (keep online status)
═══════════════════════════════════════════════════════════ */
setInterval(() => {
  if (state.user) {
    api('php/auth.php?action=check').catch(() => {});
  }
}, 20000);

/* ═══════════════════════════════════════════════════════════
   INIT
═══════════════════════════════════════════════════════════ */
checkAuth();
