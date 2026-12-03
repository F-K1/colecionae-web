const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env.local') });

const crypto = require('crypto');
const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

const app = express();
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false
});

const allowedOrigins = (process.env.FRONTEND_URLS || 'https://f-k1.github.io')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && (allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production')) {
    res.header('Access-Control-Allow-Origin', origin);
    res.header('Vary', 'Origin');
    res.header('Access-Control-Allow-Credentials', 'true');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use(express.static(path.resolve(__dirname, '../public')));

const games = new Set(['pokemon', 'magic', 'yugioh']);

async function currentUser(req) {
  const token = req.cookies.colecionae_session;
  if (!token) return null;
  const result = await pool.query(`
    SELECT u.id, u.name, u.email
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = $1 AND s.expires_at > NOW()
  `, [token]);
  return result.rows[0] || null;
}

async function requireUser(req, res, next) {
  try {
    req.user = await currentUser(req);
    if (!req.user) return res.status(401).json({ error: 'Faça login para continuar.' });
    next();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro ao acessar o banco de dados.' });
  }
}

app.post('/api/auth/signup', async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 100);
  const email = String(req.body.email || '').trim().toLowerCase().slice(0, 254);
  const password = String(req.body.password || '');
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) {
    return res.status(400).json({ error: 'Informe nome, e-mail válido e uma senha com pelo menos 6 caracteres.' });
  }
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const created = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
      [name, email, passwordHash]
    );
    const user = created.rows[0];
    const token = crypto.randomBytes(32).toString('hex');
    await pool.query('INSERT INTO sessions (token, user_id) VALUES ($1, $2)', [token, user.id]);
    const secure = process.env.NODE_ENV === 'production';
    const cookieOptions = { httpOnly: true, sameSite: secure ? 'none' : 'lax', secure, maxAge: 7 * 24 * 60 * 60 * 1000 };
    res.cookie('colecionae_session', token, cookieOptions);
    res.status(201).json({ user });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'Este e-mail já está cadastrado.' });
    console.error(error);
    res.status(500).json({ error: 'Não foi possível criar a conta.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase().slice(0, 254);
  const password = String(req.body.password || '');
  try {
    const result = await pool.query('SELECT id, name, email, password_hash FROM users WHERE email = $1', [email]);
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'E-mail ou senha inválidos.' });
    }
    const token = crypto.randomBytes(32).toString('hex');
    await pool.query('INSERT INTO sessions (token, user_id) VALUES ($1, $2)', [token, user.id]);
    const secure = process.env.NODE_ENV === 'production';
    const cookieOptions = { httpOnly: true, sameSite: secure ? 'none' : 'lax', secure, maxAge: 7 * 24 * 60 * 60 * 1000 };
    res.cookie('colecionae_session', token, cookieOptions);
    res.json({ user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Não foi possível entrar.' });
  }
});

app.post('/api/auth/logout', requireUser, async (req, res) => {
  await pool.query('DELETE FROM sessions WHERE token = $1', [req.cookies.colecionae_session]);
  const secure = process.env.NODE_ENV === 'production';
  res.clearCookie('colecionae_session', { httpOnly: true, sameSite: secure ? 'none' : 'lax', secure });
  res.json({ ok: true });
});

app.get('/api/auth/me', requireUser, (req, res) => res.json({ user: req.user }));

app.get('/api/collections/:game', requireUser, async (req, res) => {
  const game = req.params.game;
  if (!games.has(game)) return res.status(400).json({ error: 'Coleção inválida.' });
  try {
    const collection = await pool.query('SELECT id FROM collections WHERE user_id = $1 AND game = $2', [req.user.id, game]);
    if (!collection.rows.length) return res.json({ pages: ['Página 01'], cards: [] });
    const collectionId = collection.rows[0].id;
    const pages = await pool.query('SELECT name FROM pages WHERE collection_id = $1 ORDER BY position ASC', [collectionId]);
    const cards = await pool.query('SELECT id, page_name, name, collection_name, number, rarity, condition, quantity, image_url, extras FROM cards WHERE collection_id = $1', [collectionId]);
    res.json({
      pages: pages.rows.map((row) => row.name),
      cards: cards.rows.map((row) => ({
        id: row.id,
        pagina: row.page_name,
        nome: row.name,
        colecao: row.collection_name,
        numero: row.number,
        raridade: row.rarity,
        condicao: row.condition,
        qtd: row.quantity,
        imagem: row.image_url,
        extras: row.extras || {}
      }))
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Não foi possível carregar a coleção.' });
  }
});

app.put('/api/collections/:game', requireUser, async (req, res) => {
  const game = req.params.game;
  if (!games.has(game)) return res.status(400).json({ error: 'Coleção inválida.' });
  const pages = Array.isArray(req.body.pages) ? req.body.pages.map((name) => String(name).trim().slice(0, 80)).filter(Boolean) : ['Página 01'];
  const cards = Array.isArray(req.body.cards) ? req.body.cards : [];
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const collectionResult = await client.query(`
      INSERT INTO collections (user_id, game)
      VALUES ($1, $2)
      ON CONFLICT (user_id, game) DO UPDATE SET updated_at = NOW()
      RETURNING id
    `, [req.user.id, game]);
    const collectionId = collectionResult.rows[0].id;
    await client.query('DELETE FROM cards WHERE collection_id = $1', [collectionId]);
    await client.query('DELETE FROM pages WHERE collection_id = $1', [collectionId]);
    for (let index = 0; index < pages.length; index++) {
      await client.query('INSERT INTO pages (collection_id, name, position) VALUES ($1, $2, $3)', [collectionId, pages[index], index]);
    }
    for (const card of cards) {
      const quantity = Math.max(0, Math.min(999, parseInt(card.qtd, 10) || 0));
      await client.query(`
        INSERT INTO cards (id, collection_id, page_name, name, collection_name, number, rarity, condition, quantity, image_url, extras)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      `, [
        String(card.id).slice(0, 100), collectionId, String(card.pagina || pages[0]).slice(0, 80),
        String(card.nome || '').trim().slice(0, 80), String(card.colecao || '').trim().slice(0, 60),
        String(card.numero || '').trim().slice(0, 20), String(card.raridade || '').trim().slice(0, 40),
        String(card.condicao || '').trim().slice(0, 30), quantity,
        String(card.imagem || '').trim().slice(0, 500), card.extras && typeof card.extras === 'object' ? card.extras : {}
      ]);
    }
    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(error);
    res.status(500).json({ error: 'Não foi possível salvar a coleção.' });
  } finally {
    client.release();
  }
});

app.use((req, res, next) => {
  if (req.method !== 'GET') return next();
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Rota não encontrada.' });
  res.sendFile(path.resolve(__dirname, '../public/index.html'));
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Colecionaê disponível em http://localhost:${port}`));
