const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'data.json');
const CONFIG_FILE = path.join(__dirname, 'config.json');

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Helper to read config
const readConfig = () => {
    try {
        const data = fs.readFileSync(CONFIG_FILE, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        console.error('Error reading config file:', err);
        return { ticketCount: 0, gifts: [] };
    }
};

// Helper to read data (winners)
const readData = () => {
    try {
        if (!fs.existsSync(DATA_FILE)) {
            return { winners: {} };
        }
        const fileContent = fs.readFileSync(DATA_FILE, 'utf8');
        if (!fileContent.trim()) return { winners: {} };
        
        const data = JSON.parse(fileContent);
        if (!data.winners) data.winners = {};
        return data;
    } catch (err) {
        console.error('Error reading data file:', err);
        return { winners: {} };
    }
};

// Helper to write data (winners)
const writeData = (data) => {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
    } catch (err) {
        console.error('Error writing data file:', err);
    }
};

// GET /api/state
app.get('/api/state', (req, res) => {
    const config = readConfig();
    const data = readData();

    // Combine config and data
    const gifts = config.gifts.map(g => ({
        ...g,
        winner: data.winners[g.id] || null
    }));

    const currentGift = gifts.find(g => g.winner === null);
    const takenTickets = gifts
        .filter(g => g.winner !== null)
        .map(g => g.winner);
    
    // Check if all gifts are drawn
    const isFinished = !currentGift;

    res.json({
        ticketCount: config.ticketCount,
        currentGift: currentGift || null,
        takenTickets,
        isFinished,
        allGifts: gifts // Return all gifts for the summary page
    });
});

// POST /api/draw
app.post('/api/draw', (req, res) => {
    const config = readConfig();
    const data = readData();

    // Combine config and data to find current state
    const gifts = config.gifts.map(g => ({
        ...g,
        winner: data.winners[g.id] || null
    }));

    const currentGiftIndex = gifts.findIndex(g => g.winner === null);

    if (currentGiftIndex === -1) {
        return res.status(400).json({ error: 'No more gifts to draw' });
    }

    const currentGift = gifts[currentGiftIndex];
    const takenTickets = gifts
        .filter(g => g.winner !== null)
        .map(g => g.winner);

    // Generate available tickets pool
    const availableTickets = [];
    for (let i = 1; i <= config.ticketCount; i++) {
        if (!takenTickets.includes(i)) {
            availableTickets.push(i);
        }
    }

    if (availableTickets.length === 0) {
        return res.status(400).json({ error: 'No more tickets available' });
    }

    // Randomly pick one
    const randomIndex = Math.floor(Math.random() * availableTickets.length);
    const winningTicket = availableTickets[randomIndex];

    // Update data
    data.winners[currentGift.id] = winningTicket;
    writeData(data);

    res.json({
        winner: winningTicket,
        gift: { ...currentGift, winner: winningTicket }
    });
});

// POST /api/reset (Hidden feature)
app.post('/api/reset', (req, res) => {
    const data = readData();
    data.winners = {};
    writeData(data);
    res.json({ message: 'Reset successful' });
});

const server = app.listen(PORT, () => {
    console.log(`Wedding Lottery Server running at http://localhost:${PORT}`);
});

server.on('error', (err) => {
    console.error('Server error:', err);
});

process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
