// Smart Summary Generator
// トピック・サービス別の要点まとめ＋試験トラップを生成

import Anthropic from '@anthropic-ai/sdk'
import { NextRequest } from 'next/server'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  const {
    domain,        // e.g. "Secure Architectures"
    services,      // e.g. ["IAM", "KMS", "SCP"]
    accuracyRate,  // number 0-100 (affects depth)
    skillLevel,    // "beginner" | "intermediate" | "advanced"
  } = await req.json()

  const depth = accuracyRate < 60
    ? '基礎から丁寧に、初心者向けに噛み砕いて'
    : accuracyRate > 80
    ? '上級者向けに、エッジケースや複合シナリオを重点的に'
    : '標準的な深さで、試験頻出箇所を中心に'

  const prompt = `You are an AWS exam coach. Create a smart study summary in JSON. All text in Japanese except AWS service names.

Domain: ${domain}
Key services: ${services.join(', ')}
Student skill level: ${skillLevel}
Summary depth: ${depth}

Return ONLY this JSON (no markdown):
{
  "title": "このサマリーのタイトル",
  "overview": "このドメインの概要（2文）",
  "keyPoints": [
    {
      "point": "重要ポイント（簡潔に）",
      "detail": "詳細説明（1-2文）",
      "services": ["関連サービス"]
    }
  ],
  "traps": [
    {
      "trap": "試験の罠・引っかかりやすいポイント",
      "correction": "正しい理解"
    }
  ],
  "highFrequencyTopics": [
    "試験に頻出のトピック（箇条書き）"
  ],
  "comparisonTable": [
    {
      "service": "サービス名",
      "useWhen": "使うべき状況",
      "notUseWhen": "使わない状況"
    }
  ],
  "oneLiners": [
    "1行で覚えられる記憶フック"
  ]
}

Requirements:
- keyPoints: exactly 5-7 items
- traps: exactly 3-5 items
- highFrequencyTopics: exactly 5-8 items
- comparisonTable: 2-4 services
- oneLiners: exactly 3-5 items`

  try {
    const message = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt }],
    })

    const raw = message.content[0].type === 'text' ? message.content[0].text : '{}'
    const jsonMatch = raw.match(/\{[\s\S]*\}/)
    if (!jsonMatch) throw new Error('No JSON in response')
    const summary = JSON.parse(jsonMatch[0])
    return Response.json(summary)
  } catch (err) {
    console.error('Generate-summary error:', err)
    return Response.json({ error: 'サマリー生成に失敗しました。ANTHROPIC_API_KEYを確認してください。' }, { status: 500 })
  }
}
