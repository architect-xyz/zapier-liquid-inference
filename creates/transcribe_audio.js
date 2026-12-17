'use strict'

const {
  BASE_URL,
  capField,
  exchangeRules,
  receipt,
  receiptOutputFields,
  receiptSample,
} = require('../lib/api')

const LANGUAGES = [
  ['af', 'Afrikaans'],
  ['ar', 'Arabic'],
  ['hy', 'Armenian'],
  ['az', 'Azerbaijani'],
  ['be', 'Belarusian'],
  ['bs', 'Bosnian'],
  ['bg', 'Bulgarian'],
  ['ca', 'Catalan'],
  ['zh', 'Chinese'],
  ['hr', 'Croatian'],
  ['cs', 'Czech'],
  ['da', 'Danish'],
  ['nl', 'Dutch'],
  ['en', 'English'],
  ['et', 'Estonian'],
  ['fi', 'Finnish'],
  ['fr', 'French'],
  ['gl', 'Galician'],
  ['de', 'German'],
  ['el', 'Greek'],
  ['he', 'Hebrew'],
  ['hi', 'Hindi'],
  ['hu', 'Hungarian'],
  ['is', 'Icelandic'],
  ['id', 'Indonesian'],
  ['it', 'Italian'],
  ['ja', 'Japanese'],
  ['kn', 'Kannada'],
  ['kk', 'Kazakh'],
  ['ko', 'Korean'],
  ['lv', 'Latvian'],
  ['lt', 'Lithuanian'],
  ['mk', 'Macedonian'],
  ['ms', 'Malay'],
  ['mi', 'Maori'],
  ['mr', 'Marathi'],
  ['ne', 'Nepali'],
  ['no', 'Norwegian'],
  ['fa', 'Persian'],
  ['pl', 'Polish'],
  ['pt', 'Portuguese'],
  ['ro', 'Romanian'],
  ['ru', 'Russian'],
  ['sr', 'Serbian'],
  ['sk', 'Slovak'],
  ['sl', 'Slovenian'],
  ['es', 'Spanish'],
  ['sw', 'Swahili'],
  ['sv', 'Swedish'],
  ['tl', 'Tagalog'],
  ['ta', 'Tamil'],
  ['th', 'Thai'],
  ['tr', 'Turkish'],
  ['uk', 'Ukrainian'],
  ['ur', 'Urdu'],
  ['vi', 'Vietnamese'],
  ['cy', 'Welsh'],
].map(([value, label]) => ({ value, label, sample: value }))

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
          'A .wav, .flac, .mp3, .ogg, .webm, .m4a or .aac file, at most 25 MB and two hours. ' +
          'A link must be a public `https` address.',
      },
      {
        key: 'language',
        label: 'Language',
        required: false,
        choices: LANGUAGES,
        helpText: 'The language of the speech. Leave it empty if you do not know it.',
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
