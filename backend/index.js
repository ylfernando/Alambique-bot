const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const app = express();

app.use(express.json());
app.use(express.static('admin'));

// Webhook do bot
app.use('/webhook', require('./webhook'));

// Rotas da API do painel admin
app.use('/api', require('./admin-api'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Bot rodando na porta ${PORT}`);
});