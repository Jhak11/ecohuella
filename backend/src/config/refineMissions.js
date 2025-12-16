import db from './database.js';

/**
 * Migration script to refine missions system
 * 1. Simpify types to 'real_action' and 'educational'
 * 2. Add specific weekly missions
 * 3. Reset user missions to test new logic
 */

console.log('🔄 Starting missions refinement...');

try {
    // 1. Simplify types
    console.log('  Updating mission types...');

    // Update educational missions (previously defined loosely)
    db.prepare(`
    UPDATE challenges 
    SET type = 'educational' 
    WHERE title LIKE 'Lee%' OR title LIKE 'Aprende%' OR description LIKE '%aprende%'
  `).run();

    // Update all others to real_action
    db.prepare(`
    UPDATE challenges 
    SET type = 'real_action' 
    WHERE type != 'educational'
  `).run();

    console.log('  ✓ Mission types simplified');

    // 2. Add Weekly Missions
    console.log('  Adding specific weekly missions...');

    const weeklyMissions = [
        {
            title: 'Semana sin Standby',
            description: 'Reduce el consumo eléctrico evitando dejar aparatos en standby durante 7 días.',
            category_id: 1, // Energía
            type: 'real_action',
            mission_type: 'weekly',
            difficulty: 'medium',
            duration_days: 7,
            xp_reward: 200,
            coins_reward: 100,
            co2_impact: 5.0,
            direct_benefits: JSON.stringify({
                economic: ['Ahorro significativo en el recibo de luz'],
                comfort: ['Mayor vida útil de aparatos']
            }),
            activity_type: 'active'
        },
        {
            title: 'Transporte consciente',
            description: 'Usa transporte sostenible (caminar, bici, transporte público) al menos 4 días de la semana.',
            category_id: 3, // Transporte
            type: 'real_action',
            mission_type: 'weekly',
            difficulty: 'hard',
            duration_days: 7,
            xp_reward: 250,
            coins_reward: 150,
            co2_impact: 20.0,
            direct_benefits: JSON.stringify({
                economic: ['Ahorro en combustible/taxis'],
                health: ['Mejora cardiovascular', 'Menos estrés']
            }),
            activity_type: 'active'
        },
        {
            title: 'Separación de residuos semanal',
            description: 'Separa residuos organicos, plasticos y cartones correctamente durante toda la semana.',
            category_id: 5, // Residuos
            type: 'real_action',
            mission_type: 'weekly',
            difficulty: 'medium',
            duration_days: 7,
            xp_reward: 180,
            coins_reward: 80,
            co2_impact: 3.0,
            direct_benefits: JSON.stringify({
                environmental: ['Facilita reciclaje'],
                comfort: ['Hogar más limpio y organizado']
            }),
            activity_type: 'active'
        },
        {
            title: 'Semana sin plásticos',
            description: 'Evita bolsas, botellas y utensilios plásticos de un solo uso durante 7 días.',
            category_id: 5, // Residuos
            type: 'real_action',
            mission_type: 'weekly',
            difficulty: 'hard',
            duration_days: 7,
            xp_reward: 300,
            coins_reward: 200,
            co2_impact: 1.5,
            direct_benefits: JSON.stringify({
                economic: ['Menos gasto en desechables'],
                health: ['Menos microplásticos']
            }),
            activity_type: 'active'
        }
    ];

    const insertStmt = db.prepare(`
    INSERT INTO challenges (
      title, description, category_id, type, mission_type, difficulty, 
      duration_days, xp_reward, coins_reward, co2_impact, direct_benefits, activity_type
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

    weeklyMissions.forEach(m => {
        // Check if exists
        const exists = db.prepare('SELECT id FROM challenges WHERE title = ?').get(m.title);
        if (!exists) {
            insertStmt.run(
                m.title, m.description, m.category_id, m.type, m.mission_type, m.difficulty,
                m.duration_days, m.xp_reward, m.coins_reward, m.co2_impact, m.direct_benefits, m.activity_type
            );
        }
    });

    console.log('  ✓ Weekly missions added');

    // 3. Reset user missions to test
    console.log('  Resetting user missions assignments for fresh start...');
    db.prepare('DELETE FROM user_missions').run();
    db.prepare('UPDATE user_mission_preferences SET total_missions_assigned = 0, last_assigned_category = NULL').run();

    console.log('✅ Missions refinement completed!');

} catch (error) {
    console.error('❌ Refinement failed:', error);
    throw error;
}
