// F08: AI深掘りチャット
// アナロジー + 1行記憶フック + 別出題パターン予告 を返す

import Anthropic from '@anthropic-ai/sdk'
import { NextRequest } from 'next/server'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  const { question, scenario, correct, correctText, services, domain } = await req.json()

  const prompt = `You are an AWS exam coach. Respond ENTIRELY in Japanese.

The student just answered this question:

Domain: ${domain}
Services: ${services.join(', ')}
Scenario: ${scenario}
Question: ${question}
Correct answer concept: ${correctText}

Provide a deep-dive explanation in this EXACT JSON format (no markdown, pure JSON):
{
  "analogy": "日常生活のアナロジーで説明（2〜3文。例：S3はコンビニのロッカーのようなもの...）",
  "hook": "1行で覚えられる記憶フック（例：「Multi-AZ = 同期ミラーリング、Read Replica = 非同期コピー」）",
  "nextPatterns": [
    "このコンセプトが別の形で出題されるパターン（1文）",
    "よくある引っかけ問題のパターン（1文）",
    "応用シナリオ（1文）"
  ],
  "flashcardFront": "フラッシュカードの表面（サービス名または概念名、10文字以内）",
  "flashcardBack": "フラッシュカードの裏面（記憶フックを使った簡潔な説明、50文字以内）"
}

Rules:
- All values must be in Japanese
- AWS service names stay in English (S3, RDS, Lambda, etc.)
- Be concrete and exam-focused, no vague explanations
- The analogy must be something relatable in daily Japanese life`

  try {
    const message = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 800,
      messages: [{ role: 'user', content: prompt }],
    })

    const raw = message.content[0].type === 'text' ? message.content[0].text : '{}'
    // Extract JSON from response
    const jsonMatch = raw.match(/\{[\s\S]*\}/)
    if (!jsonMatch) throw new Error('No JSON in response')
    const data = JSON.parse(jsonMatch[0])
    return Response.json(data)
  } catch (err) {
    console.error('Deep-dive API error:', err)
    return Response.json({
      analogy: 'AI深掘りを利用するには .env.local に ANTHROPIC_API_KEY を設定してください。',
      hook: '—',
      nextPatterns: ['—', '—', '—'],
      flashcardFront: services[0] ?? domain,
      flashcardBack: correctText,
    }, { status: 500 })
  }
}
