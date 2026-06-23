import express from 'express';
import http from 'http';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const server = http.createServer(app);

// Serves your browser UI folder
app.use(express.static(join(__dirname, 'public')));

app.get('*', (req, res) => {
    res.sendFile(join(__dirname, 'public', 'index.html'));
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`Tabbed proxy active on port ${PORT}`);
});