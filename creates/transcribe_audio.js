'use strict'

const {
  BASE_URL,
  capField,
  exchangeRules,
  receipt,
  receiptOutputFields,
  receiptSample,
} = require('../lib/api')

// Zapier gives a file as a public `https` link. The exchange fetches the
// audio from the link, so the audio does not pass through this step.
const perform = async (z, bundle) => {
  const { model, file, language, prompt } = bundle.inputData
  const response = await z.request({
    method: 'POST',
    url: `${BASE_URL}/audio/transcriptions`,
    body: {
      model,
      input_references: [{ type: 'audio', url: file }],
      ...(language ? { language } : {}),
      ...(prompt ? { prompt } : {}),
      ...exchangeRules(bundle.inputData),
    },
  })
  const body = response.data
  return {
    text: body.text || '',
    seconds: (body.usage && body.usage.seconds) ?? null,
    ...receipt(body, response),
  }
}

module.exports = {
  key: 'transcribe_audio',
  noun: 'Transcript',
  display: {
    label: 'Transcribe Audio',
    description: 'Converts the speech in an audio file to text.',
  },
  operation: {
    perform,
    inputFields: [
      {
        key: 'model',
        label: 'Model',
        required: true,
        dynamic: 'transcription_models.id.id',
      },
      {
        key: 'file',
        label: 'Audio File',
        type: 'file',
        required: true,
        helpText:
          'WAV, FLAC, MP3, Ogg, WebM, M4A or AAC, at most 25 MB and two hours. ' +
          'A link must be a public `https` address.',
      },
      {
        key: 'language',
        label: 'Language',
        required: false,
        helpText: 'The language of the speech, as an ISO 639-1 code such as `en`.',
      },
      {
        key: 'prompt',
        label: 'Vocabulary Hint',
        type: 'text',
        required: false,
        helpText: 'Names and words that the audio has, so the transcript spells them correctly.',
      },
      capField,
    ],
    sample: {
      text: 'Welcome to the meeting.',
      seconds: 4,
      ...receiptSample,
    },
    outputFields: [
      { key: 'text', label: 'Transcript', type: 'string' },
      { key: 'seconds', label: 'Audio Seconds', type: 'number' },
      ...receiptOutputFields,
    ],
  },
}
