import Anthropic from '@anthropic-ai/sdk'
import { NextRequest } from 'next/server'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  const { question, scenario, options, correct, selected } = await req.json()

  const optionText = options.map((o: { key: string; text: string }) => `${o.key}. ${o.text}`).join('\n')
  const wrongs = selected && selected !== correct ? `The student selected ${selected}, which is wrong.` : ''

  const prompt = `You are an expert AWS Solutions Architect exam tutor.

Scenario: ${scenario}

Question: ${question}

Options:
${optionText}

Correct answer: ${correct}
${wrongs}

In 3-4 concise paragraphs:
1. Explain WHY ${correct} is correct — cite specific AWS behavior, limits, or pricing
2. Clarify why the other options are wrong (briefly)
3. Give a 1-sentence memory tip or key fact to remember

Be concrete and specific. No fluff.`

  try {
    const message = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 600,
      messages: [{ role: 'user', content: prompt }],
    })

    const text = message.content[0].type === 'text' ? message.content[0].text : ''
    return Response.json({ explanation: text })
  } catch (err) {
    console.error('Anthropic API error:', err)
    return Response.json({ explanation: 'AI explanation unavailable. Set ANTHROPIC_API_KEY in .env.local to enable this feature.' }, { status: 500 })
  }
}
