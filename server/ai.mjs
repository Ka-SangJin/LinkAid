export async function analyzeMessage(message) {
  const apiKey = process.env.GROQ_API_KEY

  if (!apiKey) {
    throw new Error('GROQ_API_KEY 설정 필요')
  }

  const response = await fetch(
    'https://api.groq.com/openai/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-20b',
        messages: [
          {
            role: 'system',
            content: `
              재난 대응 서비스의 테스트 메시지를 분류한다.
              실제 구조 판단이나 의료 조언은 하지 않는다.

              category는 다음 중 하나다.
              urgent_review: 긴급 확인 권고
              manual_review: 관리자 직접 확인

              reason에는 분류 이유를 한국어로 간단히 작성한다.
              불확실한 경우 관리자 검토가 필요하다고 표시한다.
            `,
          },
          {
            role: 'user',
            content: message,
          },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'rescue_analysis',
            strict: true,
            schema: {
              type: 'object',
              properties: {
                category: {
                  type: 'string',
                  enum: ['urgent_review', 'manual_review'],
                },
                reason: {
                  type: 'string',
                },
              },
              required: ['category', 'reason'],
              additionalProperties: false,
            },
          },
        },
        reasoning_effort: 'low',
        max_completion_tokens: 700,
      }),
      signal: AbortSignal.timeout(15000),
    },
  )

  if (!response.ok) {
    throw new Error(`Groq API 오류: HTTP ${response.status}`)
  }

  const data = await response.json()

  return JSON.parse(data.choices[0].message.content)
}
