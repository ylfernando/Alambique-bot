const db = require('./db');
const { limparCarrinho } = require('./carrinho');
const { notificarDono } = require('./notificacao');

// Cria ou busca cliente pelo telefone
async function buscarOuCriarCliente(telefone, endereco) {
  const [rows] = await db.query(
    'SELECT * FROM clientes WHERE telefone = ?', [telefone]
  );

  if (rows.length > 0) {
    // Atualiza endereço se mudou
    await db.query(
      'UPDATE clientes SET endereco = ? WHERE telefone = ?',
      [endereco, telefone]
    );
    return rows[0];
  }

  // Cria novo cliente
  const [result] = await db.query(
    'INSERT INTO clientes (telefone, endereco) VALUES (?, ?)',
    [telefone, endereco]
  );
  return { id: result.insertId, telefone, endereco };
}

// Cria o pedido no banco
async function criarPedido(telefone, carrinho, endereco, formaPagamento) {
  // Busca ou cria cliente
  const cliente = await buscarOuCriarCliente(telefone, endereco);

  // Insere o pedido
  const [pedidoResult] = await db.query(
    `INSERT INTO pedidos 
     (cliente_id, total, endereco_entrega, observacao, status) 
     VALUES (?, ?, ?, ?, 'aguardando')`,
    [
      cliente.id,
      carrinho.total,
      endereco,
      `Pagamento: ${formaPagamento}`
    ]
  );
  const pedidoId = pedidoResult.insertId;

  // Insere cada item do pedido
  for (const item of carrinho.itens) {
    await db.query(
      `INSERT INTO itens_pedido 
       (pedido_id, produto_id, quantidade, preco_unitario) 
       VALUES (?, ?, ?, ?)`,
      [pedidoId, item.produto_id, item.quantidade, item.preco]
    );
  }

  // Monta texto dos itens para notificação
  const itensTexto = carrinho.itens
    .map(i =>
      `• ${i.nome} x${i.quantidade} — R$ ${(i.preco * i.quantidade).toFixed(2)}`
    )
    .join('\n');

  // Notifica o dono no WhatsApp
  await notificarDono({
    id: pedidoId,
    cliente_nome: cliente.nome || 'Cliente',
    telefone,
    endereco,
    itens: itensTexto,
    total: carrinho.total.toFixed(2),
    pagamento: formaPagamento
  });

  // Limpa o carrinho do cliente
  await limparCarrinho(telefone);

  return { pedidoId, cliente };
}

// Busca pedidos recentes de um cliente
async function pedidosCliente(telefone) {
  const [rows] = await db.query(
    `SELECT p.id, p.status, p.total, p.criado_em
     FROM pedidos p
     JOIN clientes c ON p.cliente_id = c.id
     WHERE c.telefone = ?
     ORDER BY p.criado_em DESC
     LIMIT 5`,
    [telefone]
  );
  return rows;
}

// Atualiza status do pedido (usado pelo painel admin)
async function atualizarStatus(pedidoId, status) {
  await db.query(
    'UPDATE pedidos SET status = ? WHERE id = ?',
    [status, pedidoId]
  );
}

// Formata status em emoji para o WhatsApp
function formatarStatus(status) {
  const statusMap = {
    aguardando:  '⏳ Aguardando confirmação',
    confirmado:  '✅ Confirmado',
    preparo:     '👨‍🍳 Em preparo',
    entrega:     '🛵 Saiu para entrega',
    entregue:    '🎉 Entregue',
    cancelado:   '❌ Cancelado'
  };
  return statusMap[status] || status;
}

module.exports = {
  criarPedido,
  pedidosCliente,
  atualizarStatus,
  formatarStatus,
  buscarOuCriarCliente
};