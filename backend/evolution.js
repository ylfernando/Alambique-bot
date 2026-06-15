const path = require('path');
const axios = require('axios');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const BASE_URL = process.env.EVOLUTION_URL;
const API_KEY = process.env.EVOLUTION_KEY;
const INSTANCE = process.env.EVOLUTION_INSTANCE;

const api = axios.create({
  baseURL: BASE_URL,
  headers: { apikey: API_KEY }
});

function extractError(e) {
  if (e.response) {
    const d = e.response.data;
    const msg = (typeof d === 'string' ? d : d?.message || d?.error || d?.reason || JSON.stringify(d));
    throw new Error(`[${e.response.status}] ${msg}`);
  }
  throw new Error(e.message || 'Erro de conexão com Evolution API');
}

async function enviarMensagem(telefone, texto) {
  await api.post(`/message/sendText/${INSTANCE}`, {
    number: telefone,
    text: texto
  });
}

async function criarInstancia() {
  const { data } = await api.post('/instance/create', {
    instanceName: INSTANCE,
    qrcode: true,
    integration: 'WHATSAPP-BAILEYS'
  }).catch(extractError);
  return data;
}

async function statusInstancia() {
  const { data } = await api.get(`/instance/connectionState/${INSTANCE}`).catch(extractError);
  return data;
}

async function obterQRCode() {
  const { data } = await api.get(`/instance/connect/${INSTANCE}`).catch(extractError);
  return data;
}

async function configurarWebhook(webhookUrl) {
  const { data } = await api.post(`/webhook/set/${INSTANCE}`, {
    webhook: {
      url: webhookUrl,
      enabled: true,
      webhookByEvents: false,
      webhookBase64: false,
      events: ['MESSAGES_UPSERT']
    }
  }).catch(extractError);
  return data;
}

async function deletarInstancia() {
  const { data } = await api.delete(`/instance/delete/${INSTANCE}`).catch(extractError);
  return data;
}

async function listarInstancias() {
  const { data } = await api.get('/instance/fetchInstances').catch(extractError);
  return data;
}

module.exports = {
  enviarMensagem,
  criarInstancia,
  statusInstancia,
  obterQRCode,
  configurarWebhook,
  deletarInstancia,
  listarInstancias
};
