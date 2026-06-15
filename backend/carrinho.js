const db = require('./db');

// Busca o carrinho atual da sessão
async function getCarrinho(telefone) {
  const [rows] = await db.query(
    'SELECT carrinho FROM sessoes WHERE telefone = ?', [telefone]
  );
  if (rows.length === 0) return { itens: [], total: 0 };
  return JSON.parse(rows[0].carrinho || '{"itens":[],"total":0}');
}

// Adiciona item ao carrinho
async function adicionarItem(telefone, produto, quantidade) {
  const carrinho = await getCarrinho(telefone);

  // Se produto já existe, soma a quantidade
  const existente = carrinho.itens.find(i => i.produto_id === produto.id);
  if (existente) {
    existente.quantidade += quantidade;
  } else {
    carrinho.itens.push({
      produto_id: produto.id,
      nome: produto.nome,
      preco: parseFloat(produto.preco),
      quantidade
    });
  }

  // Recalcula total
  carrinho.total = carrinho.itens.reduce(
    (acc, i) => acc + i.preco * i.quantidade, 0
  );

  await salvarCarrinho(telefone, carrinho);
  return carrinho;
}

// Remove um item do carrinho
async function removerItem(telefone, produto_id) {
  const carrinho = await getCarrinho(telefone);
  carrinho.itens = carrinho.itens.filter(i => i.produto_id !== produto_id);
  carrinho.total = carrinho.itens.reduce(
    (acc, i) => acc + i.preco * i.quantidade, 0
  );
  await salvarCarrinho(telefone, carrinho);
  return carrinho;
}

// Limpa o carrinho inteiro
async function limparCarrinho(telefone) {
  const vazio = { itens: [], total: 0 };
  await salvarCarrinho(telefone, vazio);
  return vazio;
}

// Salva carrinho no banco
async function salvarCarrinho(telefone, carrinho) {
  await db.query(
    'UPDATE sessoes SET carrinho = ? WHERE telefone = ?',
    [JSON.stringify(carrinho), telefone]
  );
}

// Formata o carrinho em texto para enviar no WhatsApp
function formatarCarrinho(carrinho) {
  if (carrinho.itens.length === 0) {
    return '🛒 Seu carrinho está vazio!';
  }

  let texto = '🛒 *Seu carrinho:*\n\n';
  carrinho.itens.forEach((item, i) => {
    const subtotal = (item.preco * item.quantidade).toFixed(2);
    texto += `${i + 1}. ${item.nome}\n`;
    texto += `   ${item.quantidade}x R$ ${item.preco.toFixed(2)} = R$ ${subtotal}\n\n`;
  });
  texto += `💰 *Total: R$ ${carrinho.total.toFixed(2)}*`;
  return texto;
}

module.exports = {
  getCarrinho,
  adicionarItem,
  removerItem,
  limparCarrinho,
  salvarCarrinho,
  formatarCarrinho
};