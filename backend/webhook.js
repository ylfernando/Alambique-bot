const express = require('express');
const router = express.Router();
const { processarMensagem } = require('./bot');

router.post('/', async (req, res) => {
  try {
    const body = req.body;
    console.log('[WEBHOOK] evento recebido:', body.event, '| dados:', JSON.stringify(body.data)?.slice(0, 200));

    const evento = (body.event || '').toLowerCase().replace('_', '.');
    if (evento !== 'messages.upsert') return res.sendStatus(200);

    // Compatível com Evolution API v1 (messages[0]) e v2 (data direto)
    const msg = body.data?.messages?.[0] || body.data;
    if (!msg || msg.key?.fromMe) return res.sendStatus(200);

    const remoteJid = msg.key.remoteJid || '';
    if (remoteJid.endsWith('@g.us')) return res.sendStatus(200);

    const telefone = remoteJid.replace('@s.whatsapp.net', '');
    const texto = msg.message?.conversation ||
                  msg.message?.extendedTextMessage?.text || '';

    console.log('[WEBHOOK] telefone:', telefone, '| texto:', texto);
    if (!texto) return res.sendStatus(200);

    await processarMensagem(telefone, texto);
    res.sendStatus(200);
  } catch (err) {
    console.error('Erro webhook:', err);
    res.sendStatus(500);
  }
});

module.exports = router;