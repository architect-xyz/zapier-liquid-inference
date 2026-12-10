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
  const { model, input } = bundle.inputData
  const response = await z.request({
    method: 'POST',
    url: `${BASE_URL}/embeddings`,
    body: { model, input, ...exchangeRules(bundle.inputData) },
  })
  const body = response.data
  const embedding = (body.data && body.data[0] && body.data[0].embedding) || []
  return {
    // Zapier shows an array as a list. A vector database step needs the
    // vector as one JSON value.
    embedding_json: JSON.stringify(embedding),
    dimensions: embedding.length,
    model: body.model || model,
    prompt_tokens: (body.usage && body.usage.prompt_tokens) ?? null,
    ...receipt(body, response),
  }
}

module.exports = {
  key: 'create_embedding',
  noun: 'Embedding',
  display: {
    label: 'Create Embedding',
    description: 'Creates a vector for a text, for search or to find similar texts.',
  },
  operation: {
    perform,
    inputFields: [
      {
        key: 'model',
        label: 'Model',
        required: true,
        dynamic: 'embedding_models.id.id',
      },
      {
        key: 'input',
        label: 'Text',
        type: 'text',
        required: true,
      },
      capField,
    ],
    sample: {
      embedding_json: '[0.0123,-0.0456,0.0789]',
      dimensions: 3,
      model: 'text-embedding-3-small',
      prompt_tokens: 5,
      ...receiptSample,
    },
    outputFields: [
      { key: 'embedding_json', label: 'Embedding (JSON)', type: 'string' },
      { key: 'dimensions', label: 'Dimensions', type: 'integer' },
      { key: 'model', label: 'Model', type: 'string' },
      { key: 'prompt_tokens', label: 'Input Tokens', type: 'integer' },
      ...receiptOutputFields,
    ],
  },
}
