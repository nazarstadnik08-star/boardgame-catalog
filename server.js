const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const ROOT = __dirname;
const BLOCKED_FILES = ['server.js', 'package.json', 'package-lock.json'];

const GAMES = [
    { id: 1, title: 'Катан', minPlayers: 3, maxPlayers: 4, genre: 'Стратегія', completed: true, owned: true, duration: 90, color: '4f46e5' },
    { id: 2, title: 'Каркассон', minPlayers: 2, maxPlayers: 5, genre: 'Сімейна', completed: false, owned: true, duration: 45, color: '7c3aed' },
    { id: 3, title: 'Манчкін', minPlayers: 3, maxPlayers: 6, genre: 'Паті-гейм', completed: true, owned: false, duration: 60, color: '38bdf8' },
    { id: 4, title: 'Диксит', minPlayers: 3, maxPlayers: 6, genre: 'Паті-гейм', completed: false, owned: true, duration: 30, color: 'f59e0b' },
    { id: 5, title: 'Скотланд-Ярд', minPlayers: 3, maxPlayers: 6, genre: 'Сімейна', completed: false, owned: false, duration: 45, color: '10b981' },
    { id: 6, title: 'Пандемія', minPlayers: 2, maxPlayers: 4, genre: 'Стратегія', completed: false, owned: false, duration: 45, color: '4f46e5' },
    { id: 7, title: 'Уно', minPlayers: 2, maxPlayers: 10, genre: 'Сімейна', completed: true, owned: true, duration: 20, color: '7c3aed' },
    { id: 8, title: 'Квитки на потяг', minPlayers: 2, maxPlayers: 5, genre: 'Сімейна', completed: true, owned: false, duration: 60, color: '38bdf8' },
    { id: 9, title: 'Концепт', minPlayers: 4, maxPlayers: 6, genre: 'Паті-гейм', completed: false, owned: false, duration: 45, color: 'f59e0b' },
    { id: 10, title: 'Азул', minPlayers: 2, maxPlayers: 4, genre: 'Стратегія', completed: false, owned: true, duration: 45, color: '10b981' }
];

const CONTENT_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

function sendJson(res, status, data) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(data));
}

function serveStatic(pathname, res) {
    const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
    const filePath = path.normalize(path.join(ROOT, relative));

    if (!filePath.startsWith(ROOT + path.sep) || BLOCKED_FILES.includes(path.basename(filePath))) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Не знайдено');
        return;
    }

    fs.readFile(filePath, (error, content) => {
        if (error) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Не знайдено');
            return;
        }
        const type = CONTENT_TYPES[path.extname(filePath)] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': type });
        res.end(content);
    });
}

const server = http.createServer((req, res) => {
    if (req.method !== 'GET') {
        sendJson(res, 405, { error: 'Метод не дозволено' });
        return;
    }

    const { pathname } = new URL(req.url, `http://localhost:${PORT}`);

    if (pathname === '/api/games') {
        sendJson(res, 200, GAMES);
        return;
    }

    if (pathname.startsWith('/api/games/')) {
        const id = Number(pathname.slice('/api/games/'.length));
        const game = GAMES.find(item => item.id === id);
        if (!game) {
            sendJson(res, 404, { error: 'Не знайдено' });
            return;
        }
        sendJson(res, 200, game);
        return;
    }

    if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { error: 'Не знайдено' });
        return;
    }

    serveStatic(pathname, res);
});

server.listen(PORT, () => console.log(`Сервер запущено на http://localhost:${PORT}`));