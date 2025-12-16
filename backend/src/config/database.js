import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const db = new Database(join(__dirname, '../../database.sqlite'));

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Create tables
export function initializeDatabase() {
  console.log('🔄 Initializing database with gamification module...');

  // ============================================
  // USERS TABLE (Simplified - Only Authentication)
  // ============================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_login DATETIME,
      is_first_login BOOLEAN DEFAULT 1
    )
  `);

  // ============================================
  // USER PROFILE TABLE (Gamification Data)
  // ============================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_profile (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      
      -- Datos básicos
      name TEXT,
      avatar TEXT DEFAULT '🌱',
      age INTEGER,
      
      -- Huella de carbono
      regional_footprint REAL DEFAULT 4000,
      base_footprint REAL,
      current_footprint REAL,
      
      -- Sistema de progresión
      level INTEGER DEFAULT 1,
      experience INTEGER DEFAULT 0,
      coins INTEGER DEFAULT 0,
      
      -- Ranking
      rank TEXT DEFAULT 'Semilla',
      rank_icon TEXT DEFAULT '🌱',
      
      -- Estadísticas
      total_missions_completed INTEGER DEFAULT 0,
      streak_days INTEGER DEFAULT 0,
      last_activity_date DATE,
      
      -- Golemino Pet System
      golemino_phase TEXT DEFAULT 'baby',
      golemino_health INTEGER DEFAULT 100,
      golemino_status TEXT DEFAULT 'healthy',
      last_golemino_interaction DATETIME DEFAULT CURRENT_TIMESTAMP,
      golemino_fed_count INTEGER DEFAULT 0,
      
      -- Timestamps
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // ============================================
  // QUESTIONNAIRE RESULTS TABLE
  // ============================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS questionnaire_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      transport_score REAL,
      energy_score REAL,
      food_score REAL,
      waste_score REAL,
      water_score REAL,
      total_footprint REAL,
      answers TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // ============================================
  // GAMIFICATION: LEVELS TABLE
  // ============================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS levels (
      level INTEGER PRIMARY KEY,
      experience_required INTEGER NOT NULL,
      coins_reward INTEGER DEFAULT 0
    )
  `);

  // Insert initial levels data
  const levelExists = db.prepare('SELECT COUNT(*) as count FROM levels').get();
  if (levelExists.count === 0) {
    const insertLevel = db.prepare('INSERT INTO levels (level, experience_required, coins_reward) VALUES (?, ?, ?)');
    const levels = [
      [1, 0, 0],
      [2, 100, 50],
      [3, 250, 75],
      [4, 450, 100],
      [5, 700, 125],
      [6, 1000, 150],
      [7, 1350, 175],
      [8, 1750, 200],
      [9, 2200, 225],
      [10, 2700, 250],
      [15, 5000, 400],
      [20, 10000, 600],
      [25, 18000, 800],
      [30, 28000, 1000],
      [40, 50000, 1500],
      [50, 100000, 2500]
    ];
    levels.forEach(level => insertLevel.run(...level));
    console.log('  ✓ Levels data inserted');
  }

  // ============================================
  // GAMIFICATION: RANKS TABLE
  // ============================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS ranks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      icon TEXT NOT NULL,
      min_level INTEGER NOT NULL,
      min_missions INTEGER DEFAULT 0,
      color TEXT,
      description TEXT
    )
  `);

  // Insert initial ranks data
  const rankExists = db.prepare('SELECT COUNT(*) as count FROM ranks').get();
  if (rankExists.count === 0) {
    const insertRank = db.prepare('INSERT INTO ranks (name, icon, min_level, min_missions, color, description) VALUES (?, ?, ?, ?, ?, ?)');
    const ranks = [
      ['Semilla', '🌱', 1, 0, '#8BC34A', 'Estás comenzando tu viaje ecológico'],
      ['Brote', '🌿', 3, 5, '#4CAF50', 'Tus primeros hábitos están creciendo'],
      ['Planta', '🪴', 6, 15, '#2E7D32', 'Tus acciones están floreciendo'],
      ['Arbusto', '🌳', 10, 30, '#1B5E20', 'Tu impacto se está expandiendo'],
      ['Árbol', '🌲', 15, 60, '#004D40', 'Eres un pilar de cambio ambiental'],
      ['Bosque', '🌲🌲', 20, 100, '#00695C', 'Tu influencia es vasta como un bosque'],
      ['Guardián del Bosque', '🌲👑', 30, 200, '#00897B', 'Proteges y guías a otros en el camino verde'],
      ['Maestro Ecológico', '🌍✨', 40, 400, '#26A69A', 'Tu sabiduría ambiental inspira a muchos'],
      ['Leyenda Verde', '🌟🌿', 50, 1000, '#4DB6AC', 'Tu legado ecológico es legendario']
    ];
    ranks.forEach(rank => insertRank.run(...rank));
    console.log('  ✓ Ranks data inserted');
  }

  // ============================================
  // GAMIFICATION: CHALLENGE CATEGORIES
  // ============================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS challenge_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT,
      description TEXT
    )
  `);

  // Insert categories
  const catExists = db.prepare('SELECT COUNT(*) as count FROM challenge_categories').get();
  if (catExists.count === 0) {
    const insertCat = db.prepare('INSERT INTO challenge_categories (name, icon, color, description) VALUES (?, ?, ?, ?)');
    const categories = [
      ['Energía', '⚡', '#FF9800', 'Reduce tu consumo energético'],
      ['Agua', '💧', '#2196F3', 'Ahorra agua en tu día a día'],
      ['Transporte', '🚗', '#4CAF50', 'Movilidad sostenible'],
      ['Alimentación', '🍽️', '#8BC34A', 'Dieta consciente'],
      ['Residuos', '♻️', '#795548', 'Reduce, reutiliza, recicla']
    ];
    categories.forEach(cat => insertCat.run(...cat));
    console.log('  ✓ Challenge categories inserted');
  }

  // ============================================
  // GAMIFICATION: CHALLENGES TABLE
  // ============================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category_id INTEGER NOT NULL,
      
      type TEXT DEFAULT 'action',
      difficulty TEXT DEFAULT 'easy',
      
      duration_days INTEGER DEFAULT 1,
      frequency TEXT DEFAULT 'daily',
      
      xp_reward INTEGER NOT NULL,
      coins_reward INTEGER NOT NULL,
      
      requires_proof BOOLEAN DEFAULT 0,
      auto_complete BOOLEAN DEFAULT 0,
      
      co2_impact REAL DEFAULT 0,
      
      is_active BOOLEAN DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      
      FOREIGN KEY (category_id) REFERENCES challenge_categories(id)
    )
  `);

  // Insert initial challenges
  const chalExists = db.prepare('SELECT COUNT(*) as count FROM challenges').get();
  if (chalExists.count === 0) {
    const insertChal = db.prepare(`
      INSERT INTO challenges (title, description, category_id, type, difficulty, duration_days, xp_reward, coins_reward, co2_impact)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const challenges = [
      // Energía (category_id: 1)
      ['Apaga las luces', 'Apaga todas las luces antes de dormir durante 1 día', 1, 'action', 'easy', 1, 10, 5, 0.5],
      ['Desconecta dispositivos', 'Desconecta cargadores y dispositivos en standby', 1, 'action', 'easy', 1, 10, 5, 0.3],
      ['Usa luz natural', 'Trabaja con luz natural durante el día', 1, 'action', 'medium', 1, 15, 10, 0.8],

      // Agua (category_id: 2)
      ['Ducha corta', 'Reduce tu ducha a menos de 5 minutos', 2, 'action', 'medium', 1, 15, 10, 1.2],
      ['Cierra el grifo', 'Cierra el grifo mientras te cepillas los dientes', 2, 'action', 'easy', 1, 10, 5, 0.4],
      ['Reutiliza agua', 'Reutiliza agua de lavar verduras para regar plantas', 2, 'action', 'medium', 1, 20, 15, 0.6],

      // Transporte (category_id: 3)
      ['Camina o usa bici', 'Usa bicicleta o camina en lugar de auto para distancias cortas', 3, 'action', 'medium', 1, 25, 20, 2.5],
      ['Transporte público', 'Usa transporte público en lugar de auto particular', 3, 'action', 'medium', 1, 20, 15, 3.0],
      ['Comparte viaje', 'Comparte el auto con alguien más (carpooling)', 3, 'action', 'medium', 1, 20, 15, 1.5],

      // Alimentación (category_id: 4)
      ['Día sin carne', 'No consumas carne roja durante 1 día', 4, 'action', 'medium', 1, 30, 25, 4.0],
      ['Compra local', 'Compra alimentos producidos localmente', 4, 'action', 'easy', 1, 15, 10, 1.0],
      ['Reduce desperdicio', 'Planifica tus comidas y no desperdicies alimentos', 4, 'action', 'medium', 1, 20, 15, 2.0],

      // Residuos (category_id: 5)
      ['Recoge plásticos', 'Recoge 2 botellas de plástico de la calle y recíclalas', 5, 'action', 'easy', 1, 15, 10, 0.2],
      ['Separa residuos', 'Separa correctamente tus residuos (orgánico, reciclable, no reciclable)', 5, 'action', 'easy', 1, 10, 5, 0.3],
      ['Usa bolsa reutilizable', 'Usa bolsas reutilizables para tus compras', 5, 'action', 'easy', 1, 10, 5, 0.1]
    ];

    challenges.forEach(chal => insertChal.run(...chal));
    console.log('  ✓ Challenges data inserted');
  }

  // ============================================
  // GAMIFICATION: USER MISSIONS TABLE
  // ============================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_missions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      challenge_id INTEGER NOT NULL,
      
      status TEXT DEFAULT 'active',
      progress INTEGER DEFAULT 0,
      max_progress INTEGER DEFAULT 1,
      
      assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      started_at DATETIME,
      completed_at DATETIME,
      expires_at DATETIME,
      
      xp_earned INTEGER DEFAULT 0,
      coins_earned INTEGER DEFAULT 0,
      
      proof_url TEXT,
      validated BOOLEAN DEFAULT 0,
      
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (challenge_id) REFERENCES challenges(id)
    )
  `);

  // ============================================
  // GAMIFICATION: MISSION HISTORY TABLE
  // ============================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS mission_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      challenge_id INTEGER NOT NULL,
      completed_at DATETIME NOT NULL,
      xp_earned INTEGER,
      coins_earned INTEGER,
      co2_saved REAL,
      
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (challenge_id) REFERENCES challenges(id)
    )
  `);

  // ============================================
  // GAMIFICATION: BADGES TABLE
  // ============================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS badges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      icon TEXT NOT NULL,
      category TEXT,
      
      unlock_condition TEXT NOT NULL,
      
      xp_bonus INTEGER DEFAULT 0,
      coins_bonus INTEGER DEFAULT 0,
      
      rarity TEXT DEFAULT 'common',
      
      is_active BOOLEAN DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Insert badges
  const badgeExists = db.prepare('SELECT COUNT(*) as count FROM badges').get();
  if (badgeExists.count === 0) {
    const insertBadge = db.prepare(`
      INSERT INTO badges (name, description, icon, category, unlock_condition, xp_bonus, coins_bonus, rarity)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const badges = [
      ['Primera Misión', 'Completa tu primera misión', '🎯', 'inicio', '{"missions_completed": 1}', 10, 5, 'common'],
      ['Eco Guerrero', 'Completa 10 misiones', '⚔️', 'misiones', '{"missions_completed": 10}', 50, 25, 'rare'],
      ['Guardián Verde', 'Completa 50 misiones', '🛡️', 'misiones', '{"missions_completed": 50}', 200, 100, 'epic'],
      ['Maestro Ecológico', 'Completa 100 misiones', '👑', 'misiones', '{"missions_completed": 100}', 500, 250, 'legendary'],
      ['Racha de 7', 'Mantén una racha de 7 días', '🔥', 'racha', '{"streak_days": 7}', 100, 50, 'rare'],
      ['Racha de 30', 'Mantén una racha de 30 días', '⚡', 'racha', '{"streak_days": 30}', 500, 250, 'epic'],
      ['Nivel 5', 'Alcanza el nivel 5', '⭐', 'nivel', '{"level": 5}', 50, 25, 'common'],
      ['Nivel 10', 'Alcanza el nivel 10', '🌟', 'nivel', '{"level": 10}', 200, 100, 'rare'],
      ['Eco Calculador', 'Completa el cuestionario de huella', '📊', 'cuestionario', '{"questionnaire_completed": 1}', 25, 15, 'common'],
      ['Reducción 10%', 'Reduce tu huella en 10%', '📉', 'reduccion', '{"footprint_reduction": 10}', 100, 50, 'rare'],
      ['Reducción 25%', 'Reduce tu huella en 25%', '📊', 'reduccion', '{"footprint_reduction": 25}', 300, 150, 'epic']
    ];

    badges.forEach(badge => insertBadge.run(...badge));
    console.log('  ✓ Badges data inserted');
  }

  // ============================================
  // GAMIFICATION: USER BADGES TABLE
  // ============================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_badges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      badge_id INTEGER NOT NULL,
      unlocked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      is_equipped BOOLEAN DEFAULT 0,
      
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (badge_id) REFERENCES badges(id),
      UNIQUE(user_id, badge_id)
    )
  `);

  // ============================================
  // GAMIFICATION: REWARDS HISTORY TABLE
  // ============================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS rewards_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      
      reward_type TEXT NOT NULL,
      reward_source TEXT,
      
      amount INTEGER,
      description TEXT,
      
      reference_id INTEGER,
      
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // ============================================
  // GOLEMINO: EVOLUTION HISTORY TABLE
  // ============================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS golemino_evolution_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      from_phase TEXT NOT NULL,
      to_phase TEXT NOT NULL,
      brotos_spent INTEGER NOT NULL,
      evolved_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  console.log('✅ Database initialized successfully with gamification module');
}

// Initialize on import
initializeDatabase();

export default db;
