const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const db = require('./db');
const { adicionarItem } = require('./carrinho');
const { lojaAberta } = require('./horario');
const { notificarDono } = require('./notificacao');
const { enviarMensagem } = require('./evolution');

async function getMensagem(chave) {
  const [rows] = await db.query(
    'SELECT valor FROM configuracoes WHERE chave = ?', [chave]
  );
  return rows[0]?.valor || '';
}

async function getSessao(telefone) {
  const [rows] = await db.query(
    'SELECT * FROM sessoes WHERE telefone = ?', [telefone]
  );
  if (rows.length === 0) {
    await db.query(
      'INSERT INTO sessoes (telefone, etapa, carrinho) VALUES (?, ?, ?)',
      [telefone, 'inicio', JSON.stringify({ itens: [], total: 0 })]
    );
    return { telefone, etapa: 'inicio', carrinho: { itens: [], total: 0 } };
  }
  const raw = rows[0].carrinho;
  rows[0].carrinho = (raw && typeof raw === 'object') ? raw : JSON.parse(raw || '{"itens":[],"total":0}');
  return rows[0];
}

async function atualizarSessao(telefone, etapa, carrinho) {
  await db.query(
    'UPDATE sessoes SET etapa = ?, carrinho = ? WHERE telefone = ?',
    [etapa, JSON.stringify(carrinho), telefone]
  );
}

async function processarMensagem(telefone, mensagem) {
  const aberta = await lojaAberta();
  if (!aberta) {
    const msg = await getMensagem('msg_fechado');
    return enviarMensagem(telefone, msg);
  }

  const sessao = await getSessao(telefone);
  const texto = mensagem.trim().toLowerCase();

  // Etapa: início
  if (sessao.etapa === 'inicio' || texto === 'menu' || texto === 'oi' || texto === 'olá') {
    const msg = await getMensagem('msg_boas_vindas');
    await atualizarSessao(telefone, 'menu', sessao.carrinho);
    return enviarMensagem(telefone, msg);
  }

  // Etapa: menu principal
  if (sessao.etapa === 'menu') {
    if (texto === '1') {
      const [cats] = await db.query('SELECT * FROM categorias WHERE ativo = 1');
      let msg = '📦 *Categorias disponíveis:*\n\n';
      cats.forEach((c, i) => {
        msg += `${i + 1}️⃣ ${c.emoji} ${c.nome}\n`;
      });
      msg += '\nDigite o número da categoria:';
      await atualizarSessao(telefone, 'categoria', sessao.carrinho);
      return enviarMensagem(telefone, msg);
    }
    if (texto === '2') {
      const carrinho = sessao.carrinho;
      if (carrinho.itens.length === 0) {
        return enviarMensagem(telefone, '🛒 Seu carrinho está vazio!\n\nDigite *menu* para voltar.');
      }
      let msg = '🛒 *Seu pedido:*\n\n';
      carrinho.itens.forEach(item => {
        msg += `• ${item.nome} x${item.quantidade} — R$ ${(item.preco * item.quantidade).toFixed(2)}\n`;
      });
      msg += `\n💰 *Total: R$ ${carrinho.total.toFixed(2)}*\n\n`;
      msg += '1️⃣ Confirmar pedido\n2️⃣ Continuar comprando\n3️⃣ Limpar carrinho';
      await atualizarSessao(telefone, 'carrinho', carrinho);
      return enviarMensagem(telefone, msg);
    }
    if (texto === '3') {
      return enviarMensagem(telefone, '👨‍💼 Aguarde, um atendente entrará em contato em breve!');
    }
  }

  // Etapa: escolha de categoria
  if (sessao.etapa === 'categoria') {
    const [cats] = await db.query('SELECT * FROM categorias WHERE ativo = 1');
    const idx = parseInt(texto) - 1;
    if (isNaN(idx) || !cats[idx]) {
      return enviarMensagem(telefone, '❌ Opção inválida. Digite o número da categoria:');
    }
    const categoria = cats[idx];
    const [prods] = await db.query(
      'SELECT * FROM produtos WHERE categoria_id = ? AND disponivel = 1', [categoria.id]
    );
    let msg = `${categoria.emoji} *${categoria.nome}*\n\n`;
    prods.forEach((p, i) => {
      msg += `${i + 1}️⃣ ${p.nome} — R$ ${parseFloat(p.preco).toFixed(2)}\n`;
    });
    msg += '\nDigite o número do produto ou *menu* para voltar:';
    await db.query('UPDATE sessoes SET dados_temp = ? WHERE telefone = ?',
      [JSON.stringify({ categoria_id: categoria.id, produtos: prods }), telefone]
    );
    await atualizarSessao(telefone, 'produto', sessao.carrinho);
    return enviarMensagem(telefone, msg);
  }

  // Etapa: escolha de produto
  if (sessao.etapa === 'produto') {
    const [sessaoAtual] = await db.query('SELECT dados_temp FROM sessoes WHERE telefone = ?', [telefone]);
    const dados = JSON.parse(sessaoAtual[0].dados_temp);
    const idx = parseInt(texto) - 1;
    if (isNaN(idx) || !dados.produtos[idx]) {
      return enviarMensagem(telefone, '❌ Opção inválida. Digite o número do produto:');
    }
    const produto = dados.produtos[idx];
    await db.query('UPDATE sessoes SET dados_temp = ? WHERE telefone = ?',
      [JSON.stringify({ ...dados, produto_selecionado: produto }), telefone]
    );
    await atualizarSessao(telefone, 'quantidade', sessao.carrinho);
    return enviarMensagem(telefone, `✅ *${produto.nome}*\nR$ ${parseFloat(produto.preco).toFixed(2)}\n\nQuantas unidades?`);
  }

  // Etapa: quantidade
  if (sessao.etapa === 'quantidade') {
  const qtd = parseInt(texto);
  if (isNaN(qtd) || qtd <= 0) {
    return enviarMensagem(telefone, '❌ Quantidade inválida. Digite um número:');
  }

  const [sessaoAtual] = await db.query(
    'SELECT dados_temp FROM sessoes WHERE telefone = ?', [telefone]
  );
  const dados = JSON.parse(sessaoAtual[0].dados_temp);
  const produto = dados.produto_selecionado;

  // Usa o carrinho.js para adicionar
  const carrinho = await adicionarItem(telefone, produto, qtd);

  await atualizarSessao(telefone, 'menu', carrinho);
  return enviarMensagem(telefone,
    `✅ *${produto.nome} x${qtd}* adicionado!\n\n` +
    `🛒 Total atual: R$ ${carrinho.total.toFixed(2)}\n\n` +
    `1️⃣ Continuar comprando\n2️⃣ Ver carrinho e finalizar`
  );
}

  // Etapa: carrinho
  if (sessao.etapa === 'carrinho') {
    if (texto === '1') {
      await atualizarSessao(telefone, 'menu', sessao.carrinho);
      const msg = await getMensagem('msg_boas_vindas');
      return enviarMensagem(telefone, msg);
    }
    if (texto === '2') {
      await atualizarSessao(telefone, 'endereco', sessao.carrinho);
      return enviarMensagem(telefone, '📍 Qual o endereço de entrega?\n\nEx: Rua das Flores, 123 - Bairro');
    }
    if (texto === '3') {
      await atualizarSessao(telefone, 'menu', { itens: [], total: 0 });
      return enviarMensagem(telefone, '🗑️ Carrinho limpo!\n\nDigite *menu* para voltar.');
    }
  }

  // Etapa: endereço
  if (sessao.etapa === 'endereco') {
    await db.query('UPDATE sessoes SET dados_temp = ? WHERE telefone = ?',
      [JSON.stringify({ endereco: mensagem }), telefone]
    );
    await atualizarSessao(telefone, 'pagamento', sessao.carrinho);
    return enviarMensagem(telefone,
      '💳 *Forma de pagamento:*\n\n' +
      '1️⃣ Dinheiro\n2️⃣ PIX\n3️⃣ Cartão na entrega'
    );
  }

  // Etapa: pagamento e confirmação final
  if (sessao.etapa === 'pagamento') {
    const formas = { '1': 'Dinheiro', '2': 'PIX', '3': 'Cartão na entrega' };
    if (!formas[texto]) {
      return enviarMensagem(telefone, '❌ Opção inválida. Escolha 1, 2 ou 3:');
    }

    const [sessaoAtual] = await db.query('SELECT dados_temp FROM sessoes WHERE telefone = ?', [telefone]);
    const dados = JSON.parse(sessaoAtual[0].dados_temp);
    const carrinho = sessao.carrinho;

    // Busca ou cria cliente
    let [clientes] = await db.query('SELECT * FROM clientes WHERE telefone = ?', [telefone]);
    let clienteId;
    if (clientes.length === 0) {
      const [result] = await db.query(
        'INSERT INTO clientes (telefone, endereco) VALUES (?, ?)',
        [telefone, dados.endereco]
      );
      clienteId = result.insertId;
    } else {
      clienteId = clientes[0].id;
    }

    // Cria pedido
    const [pedidoResult] = await db.query(
      'INSERT INTO pedidos (cliente_id, total, endereco_entrega, observacao) VALUES (?, ?, ?, ?)',
      [clienteId, carrinho.total, dados.endereco, `Pagamento: ${formas[texto]}`]
    );
    const pedidoId = pedidoResult.insertId;

    // Insere itens
    for (const item of carrinho.itens) {
      await db.query(
        'INSERT INTO itens_pedido (pedido_id, produto_id, quantidade, preco_unitario) VALUES (?, ?, ?, ?)',
        [pedidoId, item.produto_id, item.quantidade, item.preco]
      );
    }

    // Notifica dono
    const itensTexto = carrinho.itens
      .map(i => `• ${i.nome} x${i.quantidade} — R$ ${(i.preco * i.quantidade).toFixed(2)}`)
      .join('\n');

    await notificarDono({
      id: pedidoId,
      cliente_nome: clientes[0]?.nome || 'Novo cliente',
      telefone,
      endereco: dados.endereco,
      itens: itensTexto,
      total: carrinho.total.toFixed(2)
    });

    // Limpa sessão
    await atualizarSessao(telefone, 'inicio', { itens: [], total: 0 });

    const msgConfirmado = await getMensagem('msg_pedido_confirmado');
    return enviarMensagem(telefone,
      `${msgConfirmado}\n\n` +
      `📋 *Pedido #${pedidoId}*\n` +
      `💰 Total: R$ ${carrinho.total.toFixed(2)}\n` +
      `💳 Pagamento: ${formas[texto]}\n` +
      `📍 Entrega: ${dados.endereco}`
    );
  }

  // Fallback
  return enviarMensagem(telefone, 'Digite *menu* para ver as opções disponíveis.');
}

module.exports = { processarMensagem };