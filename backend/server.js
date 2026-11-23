require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.use('/api/v1', routes);
app.use('/api', routes); // alias

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 8001;
app.listen(PORT, '0.0.0.0', () => console.log(`LegalLens API listening on ${PORT}`));
