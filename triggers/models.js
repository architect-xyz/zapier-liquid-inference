'use strict'

const { BASE_URL } = require('../lib/api')

// The models that a dropdown offers, from `GET /v1/models?kind=<kind>`. The
// list keeps each router model and preset that buys the kind, such as
// `architect.auto`.
const NOUNS = {
  text: 'Text Model',
  image: 'Image Model',
  embedding: 'Embedding Model',
  transcription: 'Transcription Model',
}

const modelTrigger = (kind) => {
  const noun = NOUNS[kind]
  return {
    key: `${kind}_models`,
    noun,
    display: {
      label: `List ${noun}s`,
      description: `Lists the ${noun.toLowerCase()}s that sellers offer now.`,
      hidden: true,
    },
    operation: {
      perform: async (z, bundle) => {
        // The router returns the whole list in one page.
        if (bundle.meta.page) {
          return []
        }
        const response = await z.request({ url: `${BASE_URL}/models`, params: { kind } })
        return (response.data.data || []).map((card) => ({ id: card.id }))
      },
      sample: { id: kind === 'text' ? 'architect.auto' : 'model-name' },
      canPaginate: true,
    },
  }
}

module.exports = Object.fromEntries(
  Object.keys(NOUNS).map((kind) => {
    const trigger = modelTrigger(kind)
    return [trigger.key, trigger]
  })
)
