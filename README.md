# 💬 ChatWave — Real-Time Chat App
> Algonive Web Development Internship — Task 1

A full-stack real-time chat application built with **HTML · CSS · JavaScript · PHP · MySQL**

---

## ✨ Features

| Feature | Details |
|---|---|
| **User Authentication** | Register & login with hashed passwords (bcrypt via PHP) |
| **Chat Rooms / Channels** | Multiple rooms, create your own, auto-join on register |
| **Instant Messaging** | Long-polling every 1.5s for near-real-time updates |
| **Typing Indicators** | Shows "User is typing…" with animated dots |
| **UI/UX** | Dark theme, message bubbles, date dividers, online presence |
| **Responsive** | Mobile sidebar with slide-in drawer |
| **Online Users** | Live list of active users in the sidebar |

---

## 📁 Project Structure

```
chat-app/
├── index.html          ← Main app (single-page)
├── database.sql        ← Run this first to create tables
├── css/
│   └── style.css       ← All styles (dark theme)
├── js/
│   └── app.js          ← Client-side logic (vanilla JS)
└── php/
    ├── config.php      ← DB credentials + helpers
    ├── auth.php        ← Register / Login / Logout / Check
    ├── messages.php    ← Fetch messages / Send message
    ├── rooms.php       ← List / Create / Join rooms
    └── typing.php      ← Typing indicator updates
```

---

## 🚀 Setup Instructions

### Requirements
- **XAMPP / WAMP / LAMP** or any PHP 8.0+ server with MySQL
- PHP extensions: `mysqli`, `session`

### Step 1 — Database
1. Open **phpMyAdmin** (http://localhost/phpmyadmin)
2. Create a new database called `chatapp` (or any name you choose)
3. Import the `database.sql` file — this creates all tables and default rooms

### Step 2 — Configure DB Credentials
Open `php/config.php` and update:
```php
define('DB_HOST', 'localhost');
define('DB_USER', 'root');      // your MySQL username
define('DB_PASS', '');          // your MySQL password
define('DB_NAME', 'chatapp');   // database name you created
```

### Step 3 — Deploy Files
Copy the entire `chat-app/` folder to your web server root:
- **XAMPP**: `C:/xampp/htdocs/chat-app/`
- **WAMP**: `C:/wamp/www/chat-app/`
- **Linux**: `/var/www/html/chat-app/`

### Step 4 — Open in Browser
Navigate to: `http://localhost/chat-app/`

---

## 🧑‍💻 How It Works

### Authentication
- Passwords stored as **bcrypt hashes** via `password_hash()` / `password_verify()`
- Sessions managed server-side with PHP sessions
- Each registered user is auto-joined to all default rooms

### Real-Time Messaging
Since PHP doesn't support native WebSockets without extensions, this app uses **short polling**:
- The client polls `messages.php?after={lastId}` every **1.5 seconds**
- Only new messages (ID > last seen) are returned — efficient & lightweight
- For production scale, consider upgrading to **WebSockets** with Ratchet or **Node.js + Socket.io**

### Typing Indicators
- Stored in a `typing_status` table with a timestamp
- Any entry older than 4 seconds is considered stale and ignored
- Cleared automatically when a message is sent or when idle for 3s

### Message Grouping
Consecutive messages from the same user are visually grouped together (like Slack/Discord), with only one avatar + header shown per group.

---

## 🔧 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3 (CSS Variables, Flexbox), Vanilla JS (ES2020) |
| Backend | PHP 8+ (procedural, no framework) |
| Database | MySQL 5.7+ / MariaDB |
| Fonts | Google Fonts (Space Mono + DM Sans) |

---

## 📸 Key Screens

- **Auth Screen** — Tabbed login/register with animated card
- **Chat Layout** — Sidebar with rooms & online users, main chat area
- **Message Bubbles** — Mine (right, indigo) vs others (left, dark)
- **Typing Dots** — Animated 3-dot indicator
- **Create Room Modal** — Accessible overlay with backdrop blur

---