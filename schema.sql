CREATE DATABASE IF NOT EXISTS alambique CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE alambique;

CREATE TABLE IF NOT EXISTS configuracoes (
  chave VARCHAR(100) PRIMARY KEY,
  valor TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessoes (
  telefone VARCHAR(30) PRIMARY KEY,
  etapa VARCHAR(50) NOT NULL DEFAULT 'inicio',
  carrinho TEXT NOT NULL DEFAULT ('{"itens":[],"total":0}'),
  dados_temp TEXT
);

CREATE TABLE IF NOT EXISTS categorias (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  emoji VARCHAR(10) DEFAULT '',
  ativo TINYINT(1) NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS produtos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  preco DECIMAL(10,2) NOT NULL,
  categoria_id INT NOT NULL,
  disponivel TINYINT(1) NOT NULL DEFAULT 1,
  FOREIGN KEY (categoria_id) REFERENCES categorias(id)
);

CREATE TABLE IF NOT EXISTS clientes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  telefone VARCHAR(30) NOT NULL UNIQUE,
  nome VARCHAR(150),
  endereco TEXT
);

CREATE TABLE IF NOT EXISTS pedidos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  cliente_id INT NOT NULL,
  total DECIMAL(10,2) NOT NULL,
  endereco_entrega TEXT,
  observacao TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'pendente',
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (cliente_id) REFERENCES clientes(id)
);

CREATE TABLE IF NOT EXISTS itens_pedido (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pedido_id INT NOT NULL,
  produto_id INT NOT NULL,
  quantidade INT NOT NULL,
  preco_unitario DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (pedido_id) REFERENCES pedidos(id),
  FOREIGN KEY (produto_id) REFERENCES produtos(id)
);

-- Configurações padrão
INSERT INTO configuracoes (chave, valor) VALUES
  ('loja_aberta',          '1'),
  ('horario_abertura',     '8'),
  ('horario_fechamento',   '22'),
  ('dias_funcionamento',   'seg,ter,qua,qui,sex,sab,dom'),
  ('telefone_dono',        '5551XXXXXXXXX'),
  ('msg_boas_vindas',      '👋 Olá! Bem-vindo ao Alambique Bot!\n\n1️⃣ Ver produtos\n2️⃣ Ver carrinho\n3️⃣ Falar com atendente'),
  ('msg_fechado',          '😴 Estamos fechados no momento. Nosso horário de atendimento é de seg a dom, das 8h às 22h.'),
  ('msg_pedido_confirmado','✅ Pedido confirmado! Em breve entraremos em contato.')
ON DUPLICATE KEY UPDATE chave = chave;

-- Categoria e produtos de exemplo
INSERT INTO categorias (nome, emoji, ativo) VALUES
  ('Bebidas', '🍺', 1),
  ('Petiscos', '🍟', 1)
ON DUPLICATE KEY UPDATE nome = nome;

INSERT INTO produtos (nome, preco, categoria_id, disponivel) VALUES
  ('Cerveja Long Neck',  8.00, 1, 1),
  ('Cachaça 51 600ml',  15.00, 1, 1),
  ('Porcão de Fritas',  18.00, 2, 1),
  ('Calabresa Acebolada',22.00, 2, 1)
ON DUPLICATE KEY UPDATE nome = nome;
