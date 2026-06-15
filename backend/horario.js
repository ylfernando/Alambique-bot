const db = require('./db');

async function lojaAberta() {
  const [rows] = await db.query(
    'SELECT chave, valor FROM configuracoes WHERE chave IN (?, ?, ?, ?)',
    ['loja_aberta', 'horario_abertura', 'horario_fechamento', 'dias_funcionamento']
  );

  const config = {};
  rows.forEach(r => config[r.chave] = r.valor);

  if (config.loja_aberta === '0') return false;

  const agora = new Date();
  const hora = agora.getHours();
  const dias = ['dom','seg','ter','qua','qui','sex','sab'];
  const diaAtual = dias[agora.getDay()];
  const diasFuncionamento = config.dias_funcionamento.split(',');

  if (!diasFuncionamento.includes(diaAtual)) return false;
  if (hora < parseInt(config.horario_abertura)) return false;
  if (hora >= parseInt(config.horario_fechamento)) return false;

  return true;
}

module.exports = { lojaAberta };