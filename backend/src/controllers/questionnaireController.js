import db from '../config/database.js';
import { questionnaireStructure, calculateCarbonFootprint } from '../utils/carbonCalculator.js';
import * as gamificationService from '../services/gamificationService.js';

// Get questionnaire structure
export function getQuestionnaire(req, res) {
    try {
        res.json({
            questions: questionnaireStructure,
            disclaimer: 'Este cuestionario se basa en las metodologías del IPCC (2006, 2019), el GHG Protocol, y factores regionales reportados por la CEPAL, FAO y ministerios ambientales de Latinoamérica. Los valores presentados son estimaciones educativas y comparativas.'
        });
    } catch (error) {
        console.error('Get questionnaire error:', error);
        res.status(500).json({ error: 'Error al obtener cuestionario' });
    }
}

// Submit questionnaire and calculate footprint
export function submitQuestionnaire(req, res) {
    try {
        const { answers } = req.body;
        const userId = req.user.userId;

        // Validate answers
        if (!answers || typeof answers !== 'object') {
            return res.status(400).json({ error: 'Respuestas inválidas' });
        }

        // Check all questions are answered
        const requiredQuestions = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10', 'P11'];
        const missingQuestions = requiredQuestions.filter(q => answers[q] === undefined);

        if (missingQuestions.length > 0) {
            return res.status(400).json({
                error: 'Faltan respuestas',
                missing: missingQuestions
            });
        }

        // Calculate carbon footprint
        const results = calculateCarbonFootprint(answers);

        // Save results to database
        const result = db.prepare(`
      INSERT INTO questionnaire_results 
      (user_id, transport_score, energy_score, food_score, waste_score, water_score, total_footprint, answers)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
            userId,
            results.transport,
            results.energy,
            results.food,
            results.waste,
            results.water,
            results.total,
            JSON.stringify(answers)
        );

        // Get user profile for comparison
        const profile = db.prepare('SELECT regional_footprint, base_footprint, current_footprint FROM user_profile WHERE user_id = ?').get(userId);

        // Update user profile with footprint
        const isFirstCalculation = !profile.base_footprint;

        if (isFirstCalculation) {
            // First calculation - set as base
            db.prepare(`
        UPDATE user_profile 
        SET base_footprint = ?, current_footprint = ?, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ?
      `).run(results.total, results.total, userId);
        } else {
            // Update current footprint
            db.prepare(`
        UPDATE user_profile 
        SET current_footprint = ?, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ?
      `).run(results.total, userId);
        }

        // Grant rewards for completing questionnaire
        const xpReward = 25;
        const coinsReward = 15;

        const xpResult = gamificationService.addExperience(userId, xpReward, 'questionnaire');
        gamificationService.addCoins(userId, coinsReward, 'questionnaire');

        // Check for badges
        const newBadges = gamificationService.checkAndUnlockBadges(userId);

        res.json({
            id: result.lastInsertRowid,
            results,
            comparison: {
                regional_baseline: profile.regional_footprint,
                difference: results.total - profile.regional_footprint,
                percentage: ((results.total / profile.regional_footprint - 1) * 100).toFixed(1),
                base_footprint: profile.base_footprint,
                is_first_calculation: isFirstCalculation
            },
            rewards: {
                xp: xpReward,
                coins: coinsReward,
                leveledUp: xpResult.leveledUp,
                newLevel: xpResult.newLevel,
                newBadges
            }
        });
    } catch (error) {
        console.error('Submit questionnaire error:', error);
        res.status(500).json({ error: 'Error al procesar cuestionario' });
    }
}

// Get questionnaire results history
export function getResults(req, res) {
    try {
        const userId = req.user.userId;
        const { limit = 10 } = req.query;

        const results = db.prepare(`
      SELECT id, transport_score, energy_score, food_score, waste_score, water_score, 
             total_footprint, created_at
      FROM questionnaire_results
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT ?
    `).all(userId, parseInt(limit));

        res.json(results);
    } catch (error) {
        console.error('Get results error:', error);
        res.status(500).json({ error: 'Error al obtener resultados' });
    }
}

// Get specific result details
export function getResultById(req, res) {
    try {
        const { id } = req.params;
        const userId = req.user.userId;

        const result = db.prepare(`
      SELECT * FROM questionnaire_results
      WHERE id = ? AND user_id = ?
    `).get(id, userId);

        if (!result) {
            return res.status(404).json({ error: 'Resultado no encontrado' });
        }

        // Parse answers JSON
        result.answers = JSON.parse(result.answers);

        res.json(result);
    } catch (error) {
        console.error('Get result error:', error);
        res.status(500).json({ error: 'Error al obtener resultado' });
    }
}
