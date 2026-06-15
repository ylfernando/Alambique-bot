const express = require('express');
const router = express.Router();
const db = require('./db');
const {
  criarInstancia,
  statusInstancia,
  obterQRCode,
  configurarWebhook
} = require('./evolution');

// --- Configurações ---

router.get('/config/:chave', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT valor FROM configuracoes WHERE chave = ?', [req.params.chave]
    );
    if (!rows[0]) return res.status(404).json({ erro: 'Chave não encontrada' });
    res.json({ valor: rows[0].valor });
  } catch (e) {
    res.status(500).json({ erro: e.message });
  }
});

router.put('/config/:chave', async (req, res) => {
  try {
    const { valor } = req.body;
    await db.query(
      'INSERT INTO configuracoes (chave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = ?',
      [req.params.chave, valor, valor]
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ erro: e.message });
  }
});

// --- Setup Evolution API ---

function errMsg(e) {
  return e?.message || String(e) || 'Erro interno';
}

router.post('/setup/instancia', async (_req, res) => {
  try {
    const data = await criarInstancia();
    res.json({ ok: true, data });
  } catch (e) {
    res.status(500).json({ erro: errMsg(e) });
  }
});

router.get('/setup/status', async (_req, res) => {
  try {
    const data = await statusInstancia();
    res.json(data);
  } catch (e) {
    res.status(500).json({ erro: errMsg(e) });
  }
});

router.get('/setup/qrcode', async (_req, res) => {
  try {
    const data = await obterQRCode();
    res.json(data);
  } catch (e) {
    res.status(500).json({ erro: errMsg(e) });
  }
});

router.post('/setup/webhook', async (req, res) => {
  try {
    const webhookUrl = process.env.WEBHOOK_URL ||
      `${req.protocol}://${req.get('host')}/webhook`;
    const data = await configurarWebhook(webhookUrl);
    res.json({ ok: true, webhookUrl, data });
  } catch (e) {
    res.status(500).json({ erro: errMsg(e) });
  }
});

// --- Status geral ---

router.get('/status', async (_req, res) => {
  try {
    await db.query('SELECT 1');
    const whatsapp = await statusInstancia().catch(() => null);
    res.json({
      db: 'ok',
      whatsapp: whatsapp?.instance?.state || 'desconhecido'
    });
  } catch (e) {
    res.status(500).json({ erro: errMsg(e) });
  }
});

module.exports = router;
