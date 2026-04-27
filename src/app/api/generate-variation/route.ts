// F04: 間違い問題の変形再出題
// 同じ概念・サービスで全く異なるシナリオの新問題を生成して返す

import Anthropic from '@anthropic-ai/sdk'
import { NextRequest } from 'next/server'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  const { originalQuestion, originalScenario, services, domain, correctConcept } = await req.json()

  const prompt = `You are an AWS SAA-C03 exam question writer. Respond ENTIRELY in JSON.

Original question that the student got WRONG:
Domain: ${domain}
Services: ${services.join(', ')}
Scenario: ${originalScenario}
Question: ${originalQuestion}
Correct concept: ${correctConcept}

Write a NEW question that tests the SAME underlying concept but with a COMPLETELY DIFFERENT scenario.
- Different industry (e.g., if original was e-commerce, use healthcare or fintech)
- Different problem framing
- Same AWS services and correct answer concept
- Must be a realistic SAA-C03 style question with 4 options
- All text in Japanese except AWS service names

Return ONLY this JSON (no markdown):
{
  "scenario": "新しいシナリオの説明（2〜3文）",
  "question": "質問文（「〜する場合、最も適切な選択肢はどれですか？」形式）",
  "options": [
    { "key": "A", "text": "選択肢A" },
    { "key": "B", "text": "選択肢B" },
    { "key": "C", "text": "選択肢C" },
    { "key": "D", "text": "選択肢D" }
  ],
  "correct": "正解のkey（A/B/C/Dのどれか）",
  "explanation": "なぜその選択肢が正解か（2〜3文）",
  "wrongExplanations": {
    "A": "なぜAが不正解か（正解でない場合）",
    "B": "なぜBが不正解か（正解でない場合）",
    "C": "なぜCが不正解か（正解でない場合）",
    "D": "なぜDが不正解か（正解でない場合）"
  },
  "examTrap": "試験でよく引っかかるポイント（1文）"
}`

  try {
    const message = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }],
    })

    const raw = message.content[0].type === 'text' ? message.content[0].text : '{}'
    const jsonMatch = raw.match(/\{[\s\S]*\}/)
    if (!jsonMatch) throw new Error('No JSON in response')
    const data = JSON.parse(jsonMatch[0])
    return Response.json(data)
  } catch (err) {
    console.error('Generate-variation API error:', err)
    return Response.json({ error: 'AI変形問題の生成に失敗しました。ANTHROPIC_API_KEYを確認してください。' }, { status: 500 })
  }
}
