import db from './database.js';

/**
 * Migration script to enhance missions system
 * Adds: direct benefits, activity types, mission types, and user preferences
 */

console.log('🔄 Starting missions enhancement migration...');

try {
    // 1. Add new columns to challenges table
    console.log('  Adding columns to challenges table...');

    db.exec(`ALTER TABLE challenges ADD COLUMN direct_benefits TEXT DEFAULT '{}'`);
    db.exec(`ALTER TABLE challenges ADD COLUMN activity_type TEXT DEFAULT 'active'`);
    db.exec(`ALTER TABLE challenges ADD COLUMN mission_type TEXT DEFAULT 'daily'`);

    console.log('  ✓ Challenges table updated');

    // 2. Add new columns to user_missions table
    console.log('  Adding columns to user_missions table...');

    db.exec(`ALTER TABLE user_missions ADD COLUMN mission_type TEXT DEFAULT 'daily'`);
    db.exec(`ALTER TABLE user_missions ADD COLUMN is_mandatory BOOLEAN DEFAULT 0`);
    db.exec(`ALTER TABLE user_missions ADD COLUMN pool_date DATE`);
    db.exec(`ALTER TABLE user_missions ADD COLUMN accepted_at DATETIME`);

    console.log('  ✓ User missions table updated');

    // 3. Create user_mission_preferences table
    console.log('  Creating user_mission_preferences table...');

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

    console.log('  ✓ User mission preferences table created');

    // 4. Update existing challenges with direct benefits and activity types
    console.log('  Updating existing challenges with benefits...');

    const benefitsUpdates = [
        // Energía
        {
            title: 'Apaga las luces',
            benefits: JSON.stringify({
                economic: ['Ahorro en el recibo de luz'],
                safety: ['Casa más segura (menos sobrecargas)'],
                comfort: ['Mayor vida útil de los electrodomésticos']
            }),
            activity_type: 'active'
        },
        {
            title: 'Desconecta dispositivos',
            benefits: JSON.stringify({
                economic: ['Ahorro en el recibo de luz'],
                safety: ['Reduce riesgo de incendios'],
                comfort: ['Mayor durabilidad de equipos']
            }),
            activity_type: 'passive'
        },
        {
            title: 'Usa luz natural',
            benefits: JSON.stringify({
                economic: ['Ahorro en electricidad'],
                health: ['Mejor para la vista'],
                comfort: ['Ambiente más agradable']
            }),
            activity_type: 'active'
        },
        // Agua
        {
            title: 'Ducha corta',
            benefits: JSON.stringify({
                economic: ['Ahorro en el recibo de agua'],
                time: ['Duchas más eficientes'],
                environmental: ['Conserva recursos hídricos']
            }),
            activity_type: 'active'
        },
        {
            title: 'Cierra el grifo',
            benefits: JSON.stringify({
                economic: ['Ahorro en el recibo de agua'],
                environmental: ['Conserva agua potable']
            }),
            activity_type: 'active'
        },
        {
            title: 'Reutiliza agua',
            benefits: JSON.stringify({
                economic: ['Ahorro en el recibo de agua'],
                environmental: ['Uso eficiente de recursos'],
                comfort: ['Plantas más saludables']
            }),
            activity_type: 'active'
        },
        // Transporte
        {
            title: 'Camina o usa bici',
            benefits: JSON.stringify({
                economic: ['Menos gasto en combustible'],
                health: ['Mejor salud física', 'Ejercicio cardiovascular'],
                environmental: ['Cero emisiones']
            }),
            activity_type: 'active'
        },
        {
            title: 'Transporte público',
            benefits: JSON.stringify({
                economic: ['Menos gasto en combustible y mantenimiento'],
                time: ['Puedes leer o trabajar en el trayecto'],
                environmental: ['Reduce congestión vehicular']
            }),
            activity_type: 'active'
        },
        {
            title: 'Comparte viaje',
            benefits: JSON.stringify({
                economic: ['Ahorro en combustible compartido'],
                social: ['Conoce nuevas personas'],
                environmental: ['Reduce emisiones por persona']
            }),
            activity_type: 'active'
        },
        // Alimentación
        {
            title: 'Día sin carne',
            benefits: JSON.stringify({
                economic: ['Reduces gasto en comida'],
                health: ['Mejor digestión', 'Reduce colesterol'],
                environmental: ['Menor huella hídrica']
            }),
            activity_type: 'active'
        },
        {
            title: 'Compra local',
            benefits: JSON.stringify({
                economic: ['Productos más frescos duran más'],
                health: ['Alimentos más frescos y nutritivos'],
                social: ['Apoyas la economía local']
            }),
            activity_type: 'active'
        },
        {
            title: 'Reduce desperdicio',
            benefits: JSON.stringify({
                economic: ['Reduces gasto en comida'],
                time: ['Mejor organización'],
                environmental: ['Menos basura orgánica']
            }),
            activity_type: 'active'
        },
        // Residuos
        {
            title: 'Recoge plásticos',
            benefits: JSON.stringify({
                social: ['Contribuyes a tu comunidad'],
                environmental: ['Limpia espacios públicos'],
                health: ['Ejercicio ligero']
            }),
            activity_type: 'active'
        },
        {
            title: 'Separa residuos',
            benefits: JSON.stringify({
                environmental: ['Facilita el reciclaje'],
                social: ['Contribuyes al sistema de reciclaje'],
                comfort: ['Casa más organizada']
            }),
            activity_type: 'active'
        },
        {
            title: 'Usa bolsa reutilizable',
            benefits: JSON.stringify({
                economic: ['Menos gasto en productos desechables'],
                environmental: ['Menos bolsas y basura'],
                comfort: ['Bolsas más resistentes']
            }),
            activity_type: 'passive'
        }
    ];

    const updateStmt = db.prepare(`
    UPDATE challenges 
    SET direct_benefits = ?, activity_type = ?
    WHERE title = ?
  `);

    benefitsUpdates.forEach(update => {
        updateStmt.run(update.benefits, update.activity_type, update.title);
    });

    console.log('  ✓ Challenges updated with benefits and activity types');

    // 5. Create user preferences for existing users
    console.log('  Creating preferences for existing users...');

    const existingUsers = db.prepare('SELECT id FROM users').all();
    const insertPref = db.prepare(`
    INSERT OR IGNORE INTO user_mission_preferences (user_id)
    VALUES (?)
  `);

    existingUsers.forEach(user => {
        insertPref.run(user.id);
    });

    console.log(`  ✓ Created preferences for ${existingUsers.length} users`);

    console.log('✅ Migration completed successfully!');

} catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
}

export default db;
