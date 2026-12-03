const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const executors = new Set();

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

wss.on('connection', (ws) => {
    const id = Math.random().toString(36).substring(2, 15);
    let name = `Unknown-${id}`;
    executors.add(ws);
    
    ws.send(JSON.stringify({ type: 'hello', id }));

    ws.on('message', (raw) => {
        try {
            const data = JSON.parse(raw);
            if (data.type === 'register') {
                name = data.name || name;
                broadcast({ type: 'executor_online', id, name }, ws);
            } else if (data.type === 'output') {
                broadcast({ type: 'executor_output', id, name, payload: data.payload, level: data.level }, ws);
            }
        } catch (e) {}
    });

    ws.on('close', () => {
        executors.delete(ws);
        broadcast({ type: 'executor_offline', id, name }, ws);
    });
});

function broadcast(data, exclude) {
    const json = JSON.stringify(data);
    for (const client of executors) {
        if (client !== exclude && client.readyState === 1) client.send(json);
    }
}

app.post('/api/execute', (req, res) => {
    const { code } = req.body;
    if (!code) return res.status(400).json({ error: 'No code' });
    
    let count = 0;
    for (const client of executors) {
        client.send(JSON.stringify({ type: 'execute', code }));
        count++;
    }
    res.json({ success: true, sentCount: count });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Running on ${PORT}`));