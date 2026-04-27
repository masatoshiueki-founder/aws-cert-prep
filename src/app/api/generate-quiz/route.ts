// Adaptive Quiz Generator
// 弱点トピックに特化した5〜10問をAIが生成する

import Anthropic from '@anthropic-ai/sdk'
import { NextRequest } from 'next/server'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  const {
    weakDomains,      // string[]  (e.g. ["Secure Architectures", "Cost-Optimized Architectures"])
    weakServices,     // string[]  (e.g. ["IAM", "S3", "VPC"])
    skillLevel,       // "beginner" | "intermediate" | "advanced"
    accuracyRate,     // number 0-100
    count,            // 5 | 10
  } = await req.json()

  const difficulty =
    accuracyRate < 60 ? 'easy to medium' :
    accuracyRate > 80 ? 'medium to hard, including multi-service scenario questions' :
    'medium'

  const prompt = `You are an AWS SAA-C03 exam question writer. Generate exactly ${count} exam-style questions in JSON.

Target weak areas: ${weakDomains.join(', ')}
Key services to focus on: ${weakServices.join(', ')}
Skill level: ${skillLevel}
Question difficulty: ${difficulty}

Rules:
- ALL text must be in Japanese (except AWS service names, which stay in English)
- Questions must be realistic SAA-C03 exam style
- Each question tests ONE core concept
- Wrong options must be plausible (not obviously wrong)
- Scenarios must be business-realistic

Return ONLY this JSON array (no markdown, no explanation):
[
  {
    "id": "ai-q-001",
    "domain": "domain name in English",
    "difficulty": "easy|medium|hard",
    "services": ["service1", "service2"],
    "scenario": "2-3文のビジネスシナリオ",
    "question": "質問文（〜する場合、最も適切な選択肢はどれですか？形式）",
    "options": [
      { "key": "A", "text": "選択肢A" },
      { "key": "B", "text": "選択肢B" },
      { "key": "C", "text": "選択肢C" },
      { "key": "D", "text": "選択肢D" }
    ],
    "correct": "A",
    "explanation": "正解の理由（2-3文）",
    "wrongExplanations": {
      "B": "Bが不正解な理由",
      "C": "Cが不正解な理由",
      "D": "Dが不正解な理由"
    },
    "examTrap": "試験でよく引っかかるポイント（1文）"
  }
]

Generate exactly ${count} questions covering different aspects of the weak areas.`

  try {
    const message = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 4000,
      messages: [{ role: 'user', content: prompt }],
    })

    const raw = message.content[0].type === 'text' ? message.content[0].text : '[]'
    const jsonMatch = raw.match(/\[[\s\S]*\]/)
    if (!jsonMatch) throw new Error('No JSON array in response')
    const questions = JSON.parse(jsonMatch[0])
    return Response.json({ questions })
  } catch (err) {
    console.error('Generate-quiz error:', err)
    return Response.json({ error: 'クイズ生成に失敗しました。ANTHROPIC_API_KEYを確認してください。' }, { status: 500 })
  }
}
