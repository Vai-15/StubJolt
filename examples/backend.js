import http from 'node:http';
http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ user: { name: 'Alex', avatar: 'https://example.com/avatar.png' }, data: { items: ['Notebook', 'Headphones', 'Coffee'] }, method: req.method, path: req.url })); }).listen(3000, '127.0.0.1', () => console.log('Demo backend: http://127.0.0.1:3000'));
