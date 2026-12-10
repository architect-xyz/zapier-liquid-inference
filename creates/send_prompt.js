'use strict'

const {
  BASE_URL,
  capField,
  exchangeRules,
  receipt,
  receiptOutputFields,
  receiptSample,
} = require('../lib/api')

const perform = async (z, bundle) => {
  const { model, prompt, system, max_tokens, temperature } = bundle.inputData
  const messages =
    system ?
      [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ]
    : [{ role: 'user', content: prompt }]
  const response = await z.request({
    method: 'POST',
    url: `${BASE_URL}/chat/completions`,
    body: {
      model,
      messages,
      ...(max_tokens ? { max_tokens: Number(max_tokens) } : {}),
      ...(temperature !== undefined && temperature !== '' ?
        { temperature: Number(temperature) }
      : {}),
      ...exchangeRules(bundle.inputData),
    },
  })
  const body = response.data
  const choice = (body.choices && body.choices[0]) || {}
  return {
    content: (choice.message && choice.message.content) || '',
    finish_reason: choice.finish_reason || null,
    model: body.model || model,
    prompt_tokens: (body.usage && body.usage.prompt_tokens) ?? null,
    completion_tokens: (body.usage && body.usage.completion_tokens) ?? null,
    ...receipt(body, response),
  }
}

module.exports = {
  key: 'send_prompt',
  noun: 'Response',
  display: {
    label: 'Send Prompt',
    description: 'Sends a prompt to a text model and returns the answer.',
  },
  operation: {
    perform,
    inputFields: [
      {
        key: 'model',
        label: 'Model',
        required: true,
        dynamic: 'text_models.id.id',
        default: 'architect.auto',
        helpText:
          'The model that answers. `architect.auto` picks a model for each prompt. ' +
          'See [Auto](https://liquidinference.ai/docs/auto).',
      },
      {
        key: 'prompt',
        label: 'Prompt',
        type: 'text',
        required: true,
      },
      {
        key: 'system',
        label: 'System Message',
        type: 'text',
        required: false,
        helpText: 'Instructions that apply to the whole answer, such as its tone or format.',
      },
      {
        key: 'max_tokens',
        label: 'Maximum Output Tokens',
        type: 'integer',
        required: false,
        helpText:
          'The most tokens that the answer can have. A lower limit also lowers the price cap.',
      },
      {
        key: 'temperature',
        label: 'Temperature',
        type: 'number',
        required: false,
        helpText: 'From 0 to 2. A higher value gives a more varied answer.',
      },
      capField,
    ],
    sample: {
      content: 'Zapier connects apps so that work moves between them with no code.',
      finish_reason: 'stop',
      model: 'gpt-oss-120b',
      prompt_tokens: 14,
      completion_tokens: 15,
      ...receiptSample,
    },
    outputFields: [
      { key: 'content', label: 'Answer', type: 'string' },
      { key: 'finish_reason', label: 'Finish Reason', type: 'string' },
      { key: 'model', label: 'Model', type: 'string' },
      { key: 'prompt_tokens', label: 'Input Tokens', type: 'integer' },
      { key: 'completion_tokens', label: 'Output Tokens', type: 'integer' },
      ...receiptOutputFields,
    ],
  },
}
