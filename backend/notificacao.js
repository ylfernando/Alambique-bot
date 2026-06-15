const db = require('./db');
const { enviarMensagem } = require('./evolution');

async function notificarDono(pedido) {
  const [config] = await db.query(
    'SELECT valor FROM configuracoes WHERE chave = ?',
    ['telefone_dono']
  );

  const telefoneDono = config[0].valor;

  const mensagem =
    `🛒 *NOVO PEDIDO #${pedido.id}*\n\n` +
    `👤 Cliente: ${pedido.cliente_nome}\n` +
    `📞 Telefone: ${pedido.telefone}\n` +
    `📍 Endereço: ${pedido.endereco}\n\n` +
    `*Itens:*\n${pedido.itens}\n\n` +
    `💰 *Total: R$ ${pedido.total}*`;

  await enviarMensagem(telefoneDono, mensagem);
}

module.exports = { notificarDono };