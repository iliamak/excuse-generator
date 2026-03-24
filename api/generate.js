export default async function handler(req, res) {
  console.log('[api/generate] Получен запрос, метод:', req.method);

  // Только POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Метод не поддерживается' });
  }

  const { action, categoryLabel, excuseText, liked } = req.body || {};

  // === Обработка фидбека ===
  if (action === 'feedback') {
    console.log('[api/generate] Фидбек получен:', {
      категория: categoryLabel,
      оценка: liked ? '👍' : '👎',
      текст: excuseText?.substring(0, 50) + '...',
    });
    return res.status(200).json({ ok: true });
  }

  // === Генерация отмазки ===
  if (action !== 'generate') {
    return res.status(400).json({ error: 'Неизвестное действие' });
  }

  if (!categoryLabel) {
    console.error('[api/generate] Не указана категория');
    return res.status(400).json({ error: 'Не указана категория' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('[api/generate] GEMINI_API_KEY не задан');
    return res.status(500).json({ error: 'API ключ не настроен' });
  }

  console.log('[api/generate] Генерация отмазки для категории:', categoryLabel);

  const prompt = `Ты — мастер отмазок, гений импровизации. Твоя задача — придумать креативную, убедительную и слегка абсурдную отмазку на русском языке.

Ситуация: ${categoryLabel}

Придумай одну креативную отмазку для этой ситуации. Отмазка должна быть смешной, но при этом звучать почти правдоподобно. Используй неожиданные повороты и детали, чтобы отмазка звучала как реальная история. Длина: 2-4 предложения.

Ответь строго в формате JSON (без markdown, без code fences):
{"excuse": "текст отмазки", "rating": число_от_1_до_10}

Где rating — это насколько правдоподобна отмазка (1 = никто не поверит, 10 = железобетонная отмазка).`;

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.0-flash:generateContent?key=${apiKey}`;

    console.log('[api/generate] Отправляем запрос к Gemini');
    const geminiRes = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 1.0,
          maxOutputTokens: 300,
        },
      }),
    });

    if (!geminiRes.ok) {
      const errBody = await geminiRes.text();
      console.error('[api/generate] Gemini вернул ошибку:', geminiRes.status, errBody);
      return res.status(502).json({ error: 'Ошибка генерации. Попробуйте ещё раз.' });
    }

    const geminiData = await geminiRes.json();
    console.log('[api/generate] Ответ Gemini получен');

    const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || '';
    console.log('[api/generate] Сырой текст ответа:', rawText.substring(0, 100));

    // Парсим JSON из ответа (убираем возможные code fences)
    const jsonStr = rawText
      .replace(/```json\s*/g, '')
      .replace(/```\s*/g, '')
      .trim();

    let parsed;
    try {
      parsed = JSON.parse(jsonStr);
    } catch (parseErr) {
      console.error('[api/generate] Ошибка парсинга JSON:', parseErr.message, 'Текст:', jsonStr);
      // Пытаемся извлечь regex-ом
      const excuseMatch = jsonStr.match(/"excuse"\s*:\s*"([^"]+)"/);
      const ratingMatch = jsonStr.match(/"rating"\s*:\s*(\d+)/);
      if (excuseMatch) {
        parsed = {
          excuse: excuseMatch[1],
          rating: ratingMatch ? parseInt(ratingMatch[1]) : 5,
        };
      } else {
        return res.status(502).json({ error: 'Не удалось разобрать ответ. Попробуйте ещё раз.' });
      }
    }

    const result = {
      excuse: parsed.excuse || 'Отмазка не сгенерировалась',
      rating: Math.min(10, Math.max(1, parseInt(parsed.rating) || 5)),
    };

    console.log('[api/generate] Отмазка готова, рейтинг:', result.rating);
    return res.status(200).json(result);
  } catch (err) {
    console.error('[api/generate] Неожиданная ошибка:', err.message);
    return res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
}
