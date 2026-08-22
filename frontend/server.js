const express = require('express');
const path = require('path');
const app = express();
const PUBLIC = path.join(__dirname, 'public');
app.use(express.static(PUBLIC));
// SPA fallback (non-/api routes)
app.get('*', (req, res) => res.sendFile(path.join(PUBLIC, 'index.html')));
const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => console.log(`LegalLens frontend on ${PORT}`));
