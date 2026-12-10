'use strict'

const authentication = require('./authentication')
const { addApiKey, handleErrors } = require('./lib/api')
const models = require('./triggers/models')
const sendPrompt = require('./creates/send_prompt')
const generateImage = require('./creates/generate_image')
const createEmbedding = require('./creates/create_embedding')
const transcribeAudio = require('./creates/transcribe_audio')

const creates = [sendPrompt, generateImage, createEmbedding, transcribeAudio]

module.exports = {
  version: require('./package.json').version,
  platformVersion: require('zapier-platform-core').version,
  authentication,
  // An empty optional field arrives as an empty string, and each step leaves
  // it out of the request.
  flags: { cleanInputData: false },
  beforeRequest: [addApiKey],
  afterResponse: [handleErrors],
  triggers: models,
  creates: Object.fromEntries(creates.map((create) => [create.key, create])),
}
