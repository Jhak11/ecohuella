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
  console.log('🔄 Initializing database with unified schema...');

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

  const levelExists = db.prepare('SELECT COUNT(*) as count FROM levels').get();
  if (levelExists.count === 0) {
    const insertLevel = db.prepare('INSERT INTO levels (level, experience_required, coins_reward) VALUES (?, ?, ?)');
    const levels = [
      [1, 0, 0], [2, 100, 50], [3, 250, 75], [4, 450, 100], [5, 700, 125],
      [6, 1000, 150], [7, 1350, 175], [8, 1750, 200], [9, 2200, 225], [10, 2700, 250],
      [15, 5000, 400], [20, 10000, 600], [25, 18000, 800], [30, 28000, 1000],
      [40, 50000, 1500], [50, 100000, 2500]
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
  // GAMIFICATION: CHALLENGES TABLE (UNIFIED)
  // ============================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category_id INTEGER NOT NULL,
      
      type TEXT DEFAULT 'real_action',
      difficulty TEXT DEFAULT 'easy',
      
      duration_days INTEGER DEFAULT 1,
      frequency TEXT DEFAULT 'daily',
      
      xp_reward INTEGER NOT NULL,
      coins_reward INTEGER NOT NULL,
      
      requires_proof BOOLEAN DEFAULT 0,
      auto_complete BOOLEAN DEFAULT 0,
      
      co2_impact REAL DEFAULT 0,
      
      -- Nueva columnas unificadas
      direct_benefits TEXT DEFAULT '{}',
      mission_type TEXT DEFAULT 'daily',
      
      is_active BOOLEAN DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      
      FOREIGN KEY (category_id) REFERENCES challenge_categories(id)
    )
  `);

  const chalExists = db.prepare('SELECT COUNT(*) as count FROM challenges').get();
  if (chalExists.count === 0) {
    const insertChal = db.prepare(`
      INSERT INTO challenges (title, description, category_id, type, difficulty, duration_days, xp_reward, coins_reward, co2_impact, direct_benefits, mission_type)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const challenges = [
      // ==============================================================================
      // CATEGORÍA 1: ENERGÍA (ID: 1)
      // Factor: ~0.225 kg CO2e/kWh (Gen + T&D)
      // ==============================================================================

      // --- DIARIAS ---
      ['Vampiros Eléctricos', 'Desconecta el microondas, TV y consolas de la pared si no los usas hoy.', 1, 'real_action', 'easy', 1, 10, 5, 0.25, JSON.stringify({
        economic: ['Reduce tu factura de luz hasta un 10% anual'],
        safety: ['Disminuye el riesgo de cortocircuitos por sobrecalentamiento']
      }), 'daily'],

      ['Lavado en Frío', 'Usa el ciclo de 30°C o "Eco" en tu lavadora hoy.', 1, 'real_action', 'medium', 1, 15, 10, 0.45, JSON.stringify({
        economic: ['El 90% de la energía de lavar es para calentar agua. Ahorras dinero'],
        comfort: ['Tu ropa dura más tiempo y los colores se conservan mejor']
      }), 'daily'],

      ['Secado Natural', 'No uses la secadora; tiende la ropa al aire libre o en un tendal.', 1, 'real_action', 'medium', 1, 20, 12, 1.10, JSON.stringify({
        economic: ['La secadora es el electrodoméstico que más gasta. Ahorro inmediato'],
        comfort: ['Evita que la ropa se encoja o se desgaste por fricción térmica']
      }), 'daily'],

      ['Cena a la Luz', 'Cena con luz natural o una sola bombilla tenue/vela, apagando las principales.', 1, 'real_action', 'easy', 1, 10, 5, 0.15, JSON.stringify({
        health: ['La luz tenue antes de dormir mejora la producción de melatonina (sueño)'],
        comfort: ['Crea un ambiente más relajado y acogedor']
      }), 'daily'],

      ['Tapa la Olla', 'Cocina siempre con las ollas tapadas para retener el calor.', 1, 'real_action', 'easy', 1, 10, 5, 0.15, JSON.stringify({
        time: ['Los alimentos se cocinan hasta un 30% más rápido'],
        safety: ['Menos vapor en la cocina reduce la humedad y riesgo de quemaduras']
      }), 'daily'],

      // --- SEMANALES ---
      ['Limpieza de Bobinas', 'Limpia el polvo de la parte trasera (bobinas) de tu refrigerador.', 1, 'real_action', 'hard', 7, 150, 80, 2.50, JSON.stringify({
        economic: ['Un refri limpio consume menos electricidad para enfriar'],
        safety: ['Extiende la vida útil de tu electrodoméstico más caro']
      }), 'weekly'],

      ['Semana LED', 'Reemplaza o asegúrate de que tus 5 bombillas más usadas sean LED.', 1, 'real_action', 'hard', 7, 200, 100, 5.00, JSON.stringify({
        economic: ['Las LED consumen 85% menos que las incandescentes'],
        time: ['Duran años, así que no perderás tiempo cambiándolas a menudo']
      }), 'weekly'],


      // ==============================================================================
      // CATEGORÍA 2: AGUA (ID: 2)
      // Factor: ~0.378 kg CO2e/m3 (Suministro + Tratamiento) + Energía térmica si aplica
      // ==============================================================================

      // --- DIARIAS ---
      ['Ducha Flash', 'Báñate en menos de 4 minutos (una canción favorita).', 2, 'real_action', 'medium', 1, 20, 15, 0.60, JSON.stringify({
        time: ['Ganas 10 minutos extra en tu rutina mañanera'],
        economic: ['Ahorras agua y, sobre todo, el gas/electricidad de calentarla']
      }), 'daily'],

      ['Cierra al Enjabonar', 'Cierra el grifo mientras te enjabonas las manos o lavas los platos.', 2, 'real_action', 'easy', 1, 10, 5, 0.12, JSON.stringify({
        economic: ['Evitas tirar hasta 12 litros de agua por minuto'],
        comfort: ['Menos salpicaduras y desorden en el lavabo/fregadero']
      }), 'daily'],

      ['Vaso Dental', 'Usa un vaso para enjuagarte los dientes en lugar del chorro continuo.', 2, 'real_action', 'easy', 1, 10, 5, 0.08, JSON.stringify({
        economic: ['Pequeño cambio, ahorro constante diario'],
        health: ['Puedes controlar mejor la limpieza de tu enjuague']
      }), 'daily'],

      ['Carga Completa', 'Solo enciende el lavavajillas o lavadora cuando estén totalmente llenos.', 2, 'real_action', 'medium', 1, 15, 10, 0.50, JSON.stringify({
        time: ['Menos ciclos de lavado significan menos tiempo cargando y descargando'],
        economic: ['Maximizas el uso de detergente y agua por prenda/plato']
      }), 'daily'],

      ['Agua de Cocción', 'Usa el agua de hervir huevos o verduras (fría) para regar plantas.', 2, 'real_action', 'easy', 1, 15, 8, 0.10, JSON.stringify({
        comfort: ['Tus plantas reciben nutrientes extra del agua de verduras'],
        economic: ['Doble uso por el precio de uno']
      }), 'daily'],

      // --- SEMANALES ---
      ['Detective de Fugas', 'Revisa todos los inodoros y grifos con la prueba del colorante/papel seco.', 2, 'real_action', 'hard', 7, 250, 120, 4.00, JSON.stringify({
        economic: ['Una fuga de inodoro puede costarte cientos de dólares al año'],
        safety: ['Evitas daños por humedad en paredes y pisos a largo plazo']
      }), 'weekly'],

      ['Lavado en Seco Auto', 'Lava tu bicicleta o auto usando cubetas, no manguera abierta.', 2, 'real_action', 'hard', 7, 180, 90, 1.50, JSON.stringify({
        economic: ['Ahorras cientos de litros de agua potable'],
        comfort: ['Es más detallado y evita manchas de agua dura en la pintura']
      }), 'weekly'],


      // ==============================================================================
      // CATEGORÍA 3: TRANSPORTE (ID: 3)
      // Factor: Coche ~0.17 kg/km vs Bus ~0.10 kg/km vs Pie 0 kg/km
      // ==============================================================================

      // --- DIARIAS ---
      ['Caminata de Poder', 'Camina a cualquier destino que esté a menos de 2km.', 3, 'real_action', 'medium', 1, 20, 15, 0.35, JSON.stringify({
        health: ['Mejora cardiovascular y reduce el estrés'],
        economic: ['Cero gasto en gasolina, estacionamiento o pasajes']
      }), 'daily'],

      ['Bici al Trabajo', 'Usa la bicicleta para un trayecto principal hoy.', 3, 'real_action', 'hard', 1, 30, 20, 1.20, JSON.stringify({
        health: ['Tonifica piernas y quema calorías activamente'],
        time: ['En horas pico, la bici suele ser más rápida que el coche']
      }), 'daily'],

      ['Conducción Zen', 'Evita acelerones bruscos y mantén velocidad constante hoy.', 3, 'real_action', 'easy', 1, 10, 5, 0.40, JSON.stringify({
        safety: ['Reduce drásticamente el riesgo de accidentes'],
        economic: ['Mejora el rendimiento de combustible hasta un 15%']
      }), 'daily'],

      ['Escaleras Saludables', 'Sube por las escaleras en lugar del ascensor.', 3, 'real_action', 'easy', 1, 15, 5, 0.05, JSON.stringify({
        health: ['Excelente ejercicio anaeróbico rápido'],
        time: ['A veces es más rápido que esperar el ascensor']
      }), 'daily'],

      ['Teletrabajo Real', 'Si puedes, trabaja desde casa hoy para evitar el desplazamiento.', 3, 'real_action', 'medium', 1, 20, 10, 2.50, JSON.stringify({
        time: ['Recuperas 1-2 horas que perderías en el tráfico'],
        comfort: ['Trabajas en tu propio entorno y con ropa cómoda']
      }), 'daily'],

      // --- SEMANALES ---
      ['Semana Sin Coche', 'Usa transporte público, bici o camina por 3 días seguidos.', 3, 'real_action', 'hard', 7, 350, 200, 15.00, JSON.stringify({
        economic: ['Ahorro masivo en gasolina y desgaste del vehículo'],
        time: ['Puedes leer, dormir o trabajar mientras vas en autobús/tren']
      }), 'weekly'],

      ['Presión de Llantas', 'Infla las llantas de tu vehículo a la presión correcta.', 3, 'real_action', 'medium', 7, 100, 50, 1.50, JSON.stringify({
        safety: ['Mejor agarre y frenado en caso de emergencia'],
        economic: ['Llantas bajas aumentan el consumo de gasolina un 3-5%']
      }), 'weekly'],


      // ==============================================================================
      // CATEGORÍA 4: ALIMENTACIÓN (ID: 4)
      // Factor: Basado en evitar desperdicio (Waste) y producción (proxy)
      // ==============================================================================

      // --- DIARIAS ---
      ['Lunes Sin Carne', 'Sustituye la carne por legumbres (lentejas, frijoles) hoy.', 4, 'real_action', 'medium', 1, 30, 20, 4.00, JSON.stringify({
        health: ['Aumentas la ingesta de fibra y reduces grasas saturadas'],
        economic: ['Las legumbres son mucho más baratas que la carne']
      }), 'daily'],

      ['Tupper de Cristal', 'Lleva tu almuerzo en recipiente reutilizable, no compres comida para llevar.', 4, 'real_action', 'medium', 1, 20, 15, 0.80, JSON.stringify({
        economic: ['Cocinar en casa es ~50% más barato que comer fuera'],
        health: ['Controlas los ingredientes, la sal y el aceite']
      }), 'daily'],

      ['Agua del Grifo/Filtro', 'No compres agua embotellada, usa tu botella reutilizable.', 4, 'real_action', 'easy', 1, 10, 5, 0.30, JSON.stringify({
        economic: ['El agua embotellada cuesta hasta 1000 veces más que la del grifo'],
        health: ['Evitas microplásticos que a menudo están en botellas PET']
      }), 'daily'],

      ['Cero Sobras', 'Planifica tu cena para usar ingredientes que están por vencer.', 4, 'real_action', 'medium', 1, 15, 10, 1.50, JSON.stringify({
        economic: ['Tirar comida es literalmente tirar dinero a la basura'],
        comfort: ['Mantienes tu refrigerador ordenado y sin malos olores']
      }), 'daily'],

      ['Snack Frutal', 'Come una fruta local en lugar de un snack procesado/empaquetado.', 4, 'real_action', 'easy', 1, 10, 5, 0.20, JSON.stringify({
        health: ['Vitaminas naturales vs azúcar procesada'],
        economic: ['La fruta de temporada suele ser muy económica']
      }), 'daily'],

      // --- SEMANALES ---
      ['Chef de Temporada', 'Compra y cocina solo frutas/verduras de estación esta semana.', 4, 'real_action', 'medium', 7, 150, 80, 2.00, JSON.stringify({
        health: ['Los productos de temporada tienen más nutrientes y sabor'],
        economic: ['Al haber abundancia, los precios bajan considerablemente']
      }), 'weekly'],

      ['Meal Prep Semanal', 'Dedica unas horas a preparar tus comidas de la semana.', 4, 'real_action', 'hard', 7, 200, 100, 3.50, JSON.stringify({
        time: ['Ahorras tiempo cocinando una vez en lugar de todos los días'],
        health: ['Evitas la tentación de comer comida rápida por falta de tiempo']
      }), 'weekly'],


      // ==============================================================================
      // CATEGORÍA 5: RESIDUOS (ID: 5)
      // Factor: Plastic film ~2.5 kg CO2e/kg
      // ==============================================================================

      // --- DIARIAS ---
      ['Bolsa Eterna', 'Lleva tu propia bolsa de tela a la compra hoy.', 5, 'real_action', 'easy', 1, 10, 5, 0.15, JSON.stringify({
        comfort: ['Las bolsas de tela son más resistentes y no se rompen camino a casa'],
        economic: ['Muchas tiendas ya cobran por las bolsas de plástico']
      }), 'daily'],

      ['Adiós Pajilla', 'Pide tu bebida "sin pajilla/popote" en el restaurante.', 5, 'real_action', 'easy', 1, 10, 5, 0.05, JSON.stringify({
        health: ['Menos contacto con plásticos de dudosa procedencia'],
        safety: ['Proteges la vida marina (que podrías terminar comiendo)']
      }), 'daily'],

      ['Factura Digital', 'Pide recibos digitales o revisa saldos online, no imprimas.', 5, 'real_action', 'easy', 1, 10, 5, 0.10, JSON.stringify({
        comfort: ['Menos papeles basura llenando tu cartera o escritorio'],
        time: ['Es más fácil buscar un email que un papel perdido']
      }), 'daily'],

      ['Botella Infinita', 'Usa la misma botella rellenable todo el día.', 5, 'real_action', 'easy', 1, 15, 10, 0.25, JSON.stringify({
        economic: ['No gastas en bebidas cada vez que tienes sed'],
        health: ['Te mantienes mejor hidratado al tener agua siempre a mano']
      }), 'daily'],

      ['Clasificación Perfecta', 'Separa todos tus residuos de hoy (Orgánico, Reciclable, Resto).', 5, 'real_action', 'medium', 1, 15, 10, 0.40, JSON.stringify({
        comfort: ['La basura orgánica separada reduce malos olores en el bote principal'],
        time: ['Sacas la basura "general" con menos frecuencia']
      }), 'daily'],

      // --- SEMANALES ---
      ['Compra a Granel', 'Compra legumbres, arroz o detergente a granel llevando tus envases.', 5, 'real_action', 'hard', 7, 200, 100, 1.50, JSON.stringify({
        economic: ['Suele ser más barato al no pagar por el marketing del empaque'],
        comfort: ['Compras la cantidad exacta que necesitas, ni más ni menos']
      }), 'weekly'],

      ['Reparar, no Tirar', 'Cose un botón, pega un zapato o arregla algo roto.', 5, 'real_action', 'hard', 7, 250, 150, 5.00, JSON.stringify({
        economic: ['Arreglar es casi siempre gratis comparado con comprar nuevo'],
        comfort: ['Conservas tus objetos favoritos y ya amoldados a ti']
      }), 'weekly']
    ];

    challenges.forEach(chal => insertChal.run(...chal));
    console.log('  ✓ Challenges data inserted with unified schema');
  }

  // ============================================
  // GAMIFICATION: USER MISSIONS TABLE (UNIFIED)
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
      
      -- Columnas Unificadas
      mission_type TEXT DEFAULT 'daily',
      is_mandatory BOOLEAN DEFAULT 0,
      pool_date DATE,
      accepted_at DATETIME,
      last_check_in DATE,
      
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (challenge_id) REFERENCES challenges(id)
    )
  `);

  // ============================================
  // GAMIFICATION: USER MISSION PREFERENCES (NEW)
  // ============================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_mission_preferences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      
      -- Personalización
      time_availability TEXT DEFAULT 'medium',
      zone_type TEXT DEFAULT 'urban',
      
      -- Estadísticas para decisiones
      total_missions_assigned INTEGER DEFAULT 0,
      total_missions_completed INTEGER DEFAULT 0,
      completion_rate REAL DEFAULT 0,
      
      -- Tracking por categoría (IDs: 1=Energía, 2=Agua, 3=Transporte, 4=Alimentación, 5=Residuos)
      energy_completed INTEGER DEFAULT 0,
      water_completed INTEGER DEFAULT 0,
      transport_completed INTEGER DEFAULT 0,
      food_completed INTEGER DEFAULT 0,
      waste_completed INTEGER DEFAULT 0,
      
      -- Preferencias
      preferred_difficulty TEXT DEFAULT 'easy',
      last_assigned_category INTEGER,
      
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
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

  // ============================================
  // EDUCATION: USER PROGRESS TABLE
  // ============================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_education_progress (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        topic_id TEXT NOT NULL,
        completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        brotos_earned INTEGER DEFAULT 0,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE(user_id, topic_id)
    )
  `);

  console.log('✅ Database initialized successfully with unified schema');
}

// Initialize on import
initializeDatabase();

export default db;
